"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { MoodTag, NotificationType, PostStatus } from "@prisma/client";
import { FALLBACK_STORIES } from "@/data/fallback-content";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";
import { getHiddenUserIds, isBlockedBetween } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";
import { promoteDueScheduledPosts } from "@/lib/scheduled";
import { hashtagSchema, safeOptionalUrlSchema } from "@/lib/validation";
import {
  calculateReadingTime,
  extractExcerpt,
  extractHashtagsFromText,
  slugify,
} from "@/lib/utils/content";

const savePostSchema = z.object({
  id: z.string().min(1).optional(),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(180, "Title is too long"),
  content: z.string().trim().min(10, "Story content is too brief"),
  excerpt: z.string().trim().max(400).optional(),
  moodTag: z.nativeEnum(MoodTag).default(MoodTag.REFLECTIVE),
  nestId: z.string().min(1).optional().nullable(),
  coverImageUrl: safeOptionalUrlSchema,
  hashtags: z.array(hashtagSchema).max(10).optional(),
  status: z.nativeEnum(PostStatus).default(PostStatus.PUBLISHED),
  scheduledFor: z.string().datetime().optional().nullable(),
  isAutosave: z.boolean().optional(),
});

export type CreatePostInput = z.infer<typeof savePostSchema>;

function normalizeHashtags(content: string, manual?: string[]): string[] {
  const fromContent = extractHashtagsFromText(content);
  const combined = [...(manual ?? []), ...fromContent]
    .map((t) => t.trim().toLowerCase().replace(/^#+/, ""))
    .filter((t) => t.length >= 2 && t.length <= 32);
  return Array.from(new Set(combined)).slice(0, 10);
}

/**
 * Creates, updates, autosaves, schedules, or publishes a story for the authenticated user.
 */
export async function createPostAction(input: CreatePostInput) {
  const parsed = savePostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid story parameters",
    };
  }

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return {
      success: false,
      error: "Please sign in to publish your story.",
    };
  }

  const data = parsed.data;

  // Validate scheduling timestamp
  let scheduledDate: Date | null = null;
  if (data.status === PostStatus.SCHEDULED) {
    if (!data.scheduledFor) {
      return { success: false, error: "Please choose a date and time to schedule your story." };
    }
    scheduledDate = new Date(data.scheduledFor);
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      return { success: false, error: "Scheduled time must be in the future." };
    }
  }

  const readingTime = calculateReadingTime(data.content);
  const excerpt = data.excerpt || extractExcerpt(data.content);
  const hashtags = normalizeHashtags(data.content, data.hashtags);
  const safeNestId = data.nestId && !data.nestId.startsWith("fallback-") ? data.nestId : null;
  const now = new Date();

  try {
    // Update existing story if id is provided
    if (data.id) {
      const existing = await db.post.findUnique({
        where: { id: data.id },
        select: { id: true, authorId: true, publishedAt: true },
      });

      if (!existing || existing.authorId !== authorId) {
        return { success: false, error: "Story not found or not permitted." };
      }

      const post = await db.post.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          content: { markdown: data.content, version: 2 },
          contentHtml: data.content,
          excerpt,
          coverImageUrl: data.coverImageUrl || null,
          hashtags,
          readingTime,
          status: data.status,
          moodTag: data.moodTag,
          nestId: safeNestId,
          scheduledFor: data.status === PostStatus.SCHEDULED ? scheduledDate : null,
          lastAutosavedAt: data.isAutosave ? now : undefined,
          publishedAt:
            data.status === PostStatus.PUBLISHED ? existing.publishedAt ?? now : null,
        },
        include: {
          author: { select: { displayName: true, username: true } },
          nest: { select: { name: true, slug: true } },
        },
      });

      return { success: true, post };
    }

    const slug = slugify(data.title);
    const post = await db.post.create({
      data: {
        title: data.title,
        slug,
        content: { markdown: data.content, version: 2 },
        contentHtml: data.content,
        excerpt,
        coverImageUrl: data.coverImageUrl || null,
        hashtags,
        readingTime,
        status: data.status,
        moodTag: data.moodTag,
        nestId: safeNestId,
        authorId,
        scheduledFor: data.status === PostStatus.SCHEDULED ? scheduledDate : null,
        lastAutosavedAt: data.isAutosave ? now : null,
        publishedAt: data.status === PostStatus.PUBLISHED ? now : null,
      },
      include: {
        author: { select: { displayName: true, username: true } },
        nest: { select: { name: true, slug: true } },
      },
    });

    return { success: true, post };
  } catch (error) {
    console.error("[createPostAction] Error:", error);
    return {
      success: false,
      error: "Failed to save story to sanctuary. Please try again.",
    };
  }
}

/**
 * Fetches an editable post owned by the current authenticated user.
 */
export async function getEditablePost(postId: string) {
  if (!postId) return null;
  const userId = await getCurrentDbUserId().catch(() => null);
  if (!userId) return null;

  try {
    const post = await db.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        title: true,
        slug: true,
        contentHtml: true,
        excerpt: true,
        coverImageUrl: true,
        hashtags: true,
        moodTag: true,
        nestId: true,
        status: true,
        scheduledFor: true,
        lastAutosavedAt: true,
        authorId: true,
      },
    });

    if (!post || post.authorId !== userId) return null;
    return post;
  } catch (error) {
    console.error("[getEditablePost] Error:", error);
    return null;
  }
}

/**
 * Deletes a post owned by the current authenticated user.
 */
export async function deletePostAction(postId: string) {
  const parsed = z.string().min(1).safeParse(postId);
  if (!parsed.success) {
    return { success: false, error: "Invalid story ID" };
  }

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    const result = await db.post.deleteMany({
      where: { id: parsed.data, authorId },
    });

    if (result.count === 0) {
      return { success: false, error: "Story not found or not permitted." };
    }

    return { success: true };
  } catch (error) {
    console.error("[deletePostAction] Error:", error);
    return { success: false, error: "Unable to delete story." };
  }
}

/**
 * Records a view on a published post for the analytics dashboard.
 */
export async function recordPostViewAction(postId: string) {
  if (!postId || postId.startsWith("sample-")) return { success: false };

  try {
    const viewerId = await getCurrentDbUserId().catch(() => null);
    await db.$transaction([
      db.postView.create({ data: { postId, viewerId } }),
      db.post.update({
        where: { id: postId },
        data: { viewsCount: { increment: 1 } },
      }),
    ]);
    return { success: true };
  } catch {
    return { success: false };
  }
}

/**
 * Increments the share counter on a story.
 */
export async function incrementShareAction(postId: string) {
  if (!postId || postId.startsWith("sample-")) return { success: true };

  try {
    await db.post.update({
      where: { id: postId },
      data: { sharesCount: { increment: 1 } },
    });
    return { success: true };
  } catch {
    return { success: false };
  }
}

/**
 * Toggles a repost (with optional reflection note) on a published story.
 */
export async function toggleRepostAction(postId: string, note?: string | null) {
  if (!postId || postId.startsWith("sample-")) {
    return { success: false, error: "Reposting is only available on published stories." };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to repost stories." };
  }

  const cleanNote = note?.trim().slice(0, 280) || null;

  try {
    const post = await db.post.findUnique({
      where: { id: postId },
      select: { id: true, title: true, slug: true, authorId: true, status: true },
    });

    if (!post || post.status !== PostStatus.PUBLISHED) {
      return { success: false, error: "Story not found." };
    }

    if (await isBlockedBetween(userId, post.authorId)) {
      return { success: false, error: "Action unavailable for this story." };
    }

    const existing = await db.repost.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existing) {
      await db.$transaction([
        db.repost.delete({ where: { id: existing.id } }),
        db.post.update({
          where: { id: postId },
          data: { repostsCount: { decrement: 1 } },
        }),
      ]);
      return { success: true, reposted: false };
    }

    await db.$transaction([
      db.repost.create({
        data: { userId, postId, note: cleanNote },
      }),
      db.post.update({
        where: { id: postId },
        data: { repostsCount: { increment: 1 } },
      }),
    ]);

    const actor = await db.user.findUnique({
      where: { id: userId },
      select: { displayName: true, username: true },
    });

    if (actor) {
      await createNotification({
        recipientId: post.authorId,
        actorId: userId,
        type: NotificationType.REPOST,
        title: "Your story was reposted",
        message: `${actor.displayName} reposted "${post.title}".`,
        href: `/story/${post.slug}`,
      });
    }

    return { success: true, reposted: true };
  } catch (error) {
    console.error("[toggleRepostAction] Error:", error);
    return { success: false, error: "Unable to repost right now." };
  }
}

/**
 * Fetches a single post by slug. Draft/Scheduled posts are visible only to their author.
 */
export async function getPostBySlug(slug: string) {
  await promoteDueScheduledPosts();
  const viewerId = await getCurrentDbUserId().catch(() => null);
  const hiddenIds = await getHiddenUserIds(viewerId);

  try {
    const post = await db.post.findUnique({
      where: { slug },
      include: {
        author: {
          select: {
            id: true,
            displayName: true,
            username: true,
            avatarUrl: true,
            bio: true,
          },
        },
        nest: {
          select: {
            id: true,
            name: true,
            slug: true,
            iconUrl: true,
          },
        },
        reactions: {
          select: {
            type: true,
            userId: true,
          },
        },
        highlights: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            text: true,
            note: true,
            userId: true,
            startOffset: true,
            endOffset: true,
          },
        },
        comments: {
          where: {
            parentId: null,
            ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
          },
          orderBy: { createdAt: "desc" },
          include: {
            author: {
              select: {
                id: true,
                displayName: true,
                username: true,
                avatarUrl: true,
              },
            },
            replies: {
              where: hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : undefined,
              orderBy: { createdAt: "asc" },
              include: {
                author: {
                  select: {
                    id: true,
                    displayName: true,
                    username: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (post) {
      if (post.status !== PostStatus.PUBLISHED) {
        if (!viewerId || viewerId !== post.authorId) {
          return null;
        }
      } else if (viewerId && viewerId !== post.authorId && (await isBlockedBetween(viewerId, post.authorId))) {
        return null;
      }

      const [repostRow, followRow] = viewerId
        ? await Promise.all([
            db.repost.findUnique({
              where: { userId_postId: { userId: viewerId, postId: post.id } },
              select: { id: true },
            }),
            db.follow.findUnique({
              where: {
                followerId_followingId: {
                  followerId: viewerId,
                  followingId: post.authorId,
                },
              },
              select: { id: true },
            }),
          ])
        : [null, null];

      return {
        ...post,
        hasReposted: Boolean(repostRow),
        isFollowingAuthor: Boolean(followRow),
        isAuthor: viewerId === post.authorId,
      };
    }
  } catch (error) {
    console.warn(
      `[getPostBySlug] DB query fallback for "${slug}":`,
      error instanceof Error ? error.message : "Database unavailable"
    );
  }

  const fallback = FALLBACK_STORIES.find((s) => s.slug === slug);
  if (!fallback) return null;

  return {
    ...fallback,
    hashtags: ["slow-living", fallback.nest.slug],
    viewsCount: 0,
    sharesCount: 0,
    repostsCount: 0,
    scheduledFor: null,
    lastAutosavedAt: null,
    hasReposted: false,
    isFollowingAuthor: false,
    isAuthor: false,
  };
}

/**
 * Fetches published stories for the explore page or feed with optional mood filter.
 */
export async function getFeedPosts(mood?: MoodTag) {
  await promoteDueScheduledPosts();
  const viewerId = await getCurrentDbUserId().catch(() => null);
  const hiddenIds = await getHiddenUserIds(viewerId);

  try {
    const posts = await db.post.findMany({
      where: {
        status: PostStatus.PUBLISHED,
        ...(mood ? { moodTag: mood } : {}),
        ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 20,
      include: {
        author: {
          select: {
            id: true,
            displayName: true,
            username: true,
            avatarUrl: true,
          },
        },
        nest: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        _count: {
          select: {
            reactions: true,
            comments: true,
            highlights: true,
            reposts: true,
          },
        },
      },
    });

    if (posts.length > 0) return posts;
  } catch (error) {
    console.warn(
      "[getFeedPosts] DB query fallback:",
      error instanceof Error ? error.message : "Database unavailable"
    );
  }

  const filteredFallbacks = mood
    ? FALLBACK_STORIES.filter((s) => s.moodTag === mood)
    : FALLBACK_STORIES;

  return filteredFallbacks.map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    excerpt: s.excerpt,
    hashtags: ["slow-living", s.nest.slug],
    readingTime: s.readingTime,
    status: s.status,
    moodTag: s.moodTag,
    featured: s.featured,
    publishedAt: s.publishedAt,
    coverImageUrl: s.coverImageUrl,
    viewsCount: 0,
    sharesCount: 0,
    repostsCount: 0,
    author: {
      id: s.author.id,
      displayName: s.author.displayName,
      username: s.author.username,
      avatarUrl: s.author.avatarUrl,
    },
    nest: {
      id: s.nest.id,
      name: s.nest.name,
      slug: s.nest.slug,
    },
    _count: {
      reactions: s.reactions.length,
      comments: s.comments.length,
      highlights: s.highlights.length,
      reposts: 0,
    },
  }));
}

/**
 * Fetches stories created by the currently authenticated user (drafts, scheduled, published).
 */
export async function getUserStories() {
  await promoteDueScheduledPosts();
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];

    return await db.post.findMany({
      where: { authorId: userId },
      orderBy: { updatedAt: "desc" },
      include: {
        nest: {
          select: { name: true, slug: true },
        },
        _count: {
          select: { reactions: true, comments: true, highlights: true, reposts: true },
        },
      },
    });
  } catch (error) {
    console.warn(
      "[getUserStories] DB query fallback:",
      error instanceof Error ? error.message : "Database unavailable"
    );
    return [];
  }
}
