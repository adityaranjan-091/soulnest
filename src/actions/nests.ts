"use server";

import { z } from "zod";
import { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";
import { FALLBACK_STORIES } from "@/data/fallback-content";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";
import { getHiddenUserIds } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";
import { slugify } from "@/lib/utils/content";

const DEFAULT_NESTS = [
  {
    name: "Mindful Solitude",
    slug: "mindful-solitude",
    description: "Reflections on being comfortable in stillness, gentle silence, and finding home within oneself.",
    iconUrl: "🌱",
  },
  {
    name: "Quiet Ambition",
    slug: "quiet-ambition",
    description: "Cultivating purpose and deep work without the frantic noise of modern hustle culture.",
    iconUrl: "🕯️",
  },
  {
    name: "Digital Gardens",
    slug: "digital-gardens",
    description: "Evergreen thinking, interlinked notes, and slow ideas tended with patience over years.",
    iconUrl: "🌿",
  },
  {
    name: "Vulnerable Truths",
    slug: "vulnerable-truths",
    description: "Unfiltered human narratives, raw grief, gentle healing, and the courage to remain tender.",
    iconUrl: "🍂",
  },
];

const createNestSchema = z.object({
  name: z.string().trim().min(3, "Community name must be at least 3 characters").max(60),
  description: z.string().trim().min(10, "Add a short description").max(300),
  iconUrl: z.string().trim().max(4).optional().default("🌿"),
});

const discussionSchema = z.object({
  nestId: z.string().min(1, "Community ID is required"),
  title: z.string().trim().max(140).optional().nullable(),
  body: z.string().trim().min(3, "Message is too short").max(3000),
  parentId: z.string().min(1).optional().nullable(),
});

export async function ensureDefaultNests() {
  try {
    for (const nest of DEFAULT_NESTS) {
      await db.nest.upsert({
        where: { slug: nest.slug },
        update: {
          name: nest.name,
          description: nest.description,
          iconUrl: nest.iconUrl,
        },
        create: nest,
      });
    }
  } catch (error) {
    console.error("[ensureDefaultNests] Error seeding nests:", error);
  }
}

export async function getNests() {
  try {
    let nests = await db.nest.findMany({
      include: {
        _count: {
          select: {
            posts: { where: { status: "PUBLISHED" } },
            members: true,
            discussions: { where: { parentId: null } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    if (nests.length === 0) {
      await ensureDefaultNests();
      nests = await db.nest.findMany({
        include: {
          _count: {
            select: {
              posts: { where: { status: "PUBLISHED" } },
              members: true,
              discussions: { where: { parentId: null } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      });
    }

    return nests;
  } catch (error) {
    console.error("[getNests] Error:", error);
    return DEFAULT_NESTS.map((n, i) => ({
      id: `fallback-${i}`,
      name: n.name,
      slug: n.slug,
      description: n.description,
      iconUrl: n.iconUrl,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { posts: 0, members: 0, discussions: 0 },
    }));
  }
}

export async function createNestAction(input: z.infer<typeof createNestSchema>) {
  const parsed = createNestSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid community details" };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to create a community." };
  }

  try {
    const baseSlug = parsed.data.name
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const existing = await db.nest.findFirst({
      where: { OR: [{ name: { equals: parsed.data.name, mode: "insensitive" } }, { slug: baseSlug }] },
      select: { id: true },
    });
    const slug = existing ? slugify(parsed.data.name) : baseSlug || slugify("nest");

    const nest = await db.nest.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        iconUrl: parsed.data.iconUrl || "🌿",
        members: { connect: { id: userId } },
      },
    });

    return { success: true, nest };
  } catch (error) {
    console.error("[createNestAction] Error:", error);
    return { success: false, error: "Unable to create community. That name may already exist." };
  }
}

export async function toggleJoinNestAction(nestId: string) {
  if (!nestId || nestId.startsWith("fallback-") || nestId.startsWith("nest-")) {
    return { success: false, error: "Community joining is available once the database is seeded." };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to join communities." };
  }

  try {
    const nest = await db.nest.findUnique({
      where: { id: nestId },
      select: {
        id: true,
        members: { where: { id: userId }, select: { id: true } },
      },
    });

    if (!nest) return { success: false, error: "Community not found." };

    const isMember = nest.members.length > 0;
    await db.nest.update({
      where: { id: nestId },
      data: {
        members: isMember
          ? { disconnect: { id: userId } }
          : { connect: { id: userId } },
      },
    });

    return { success: true, joined: !isMember };
  } catch (error) {
    console.error("[toggleJoinNestAction] Error:", error);
    return { success: false, error: "Unable to update membership." };
  }
}

export async function createNestDiscussionAction(input: z.infer<typeof discussionSchema>) {
  const parsed = discussionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid discussion message" };
  }

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to participate in discussions." };
  }

  if (parsed.data.nestId.startsWith("fallback-") || parsed.data.nestId.startsWith("nest-")) {
    return { success: false, error: "Discussions require a live database connection." };
  }

  try {
    const nest = await db.nest.findUnique({
      where: { id: parsed.data.nestId },
      select: { id: true, slug: true, name: true },
    });
    if (!nest) return { success: false, error: "Community not found." };

    const discussion = await db.nestDiscussion.create({
      data: {
        nestId: parsed.data.nestId,
        authorId,
        title: parsed.data.parentId ? null : parsed.data.title || null,
        body: parsed.data.body,
        parentId: parsed.data.parentId || null,
      },
      include: {
        author: {
          select: { id: true, displayName: true, username: true, avatarUrl: true },
        },
        replies: {
          include: {
            author: {
              select: { id: true, displayName: true, username: true, avatarUrl: true },
            },
          },
        },
      },
    });

    if (parsed.data.parentId) {
      const parent = await db.nestDiscussion.findUnique({
        where: { id: parsed.data.parentId },
        select: { authorId: true, title: true },
      });
      if (parent) {
        await createNotification({
          recipientId: parent.authorId,
          actorId: authorId,
          type: NotificationType.NEST_DISCUSSION,
          title: `New reply in ${nest.name}`,
          message: `${discussion.author.displayName} replied to "${parent.title || "your thread"}".`,
          href: `/nests/${nest.slug}`,
        });
      }
    }

    return { success: true, discussion };
  } catch (error) {
    console.error("[createNestDiscussionAction] Error:", error);
    return { success: false, error: "Unable to post discussion message." };
  }
}

export async function deleteNestDiscussionAction(discussionId: string) {
  const parsed = z.string().min(1).safeParse(discussionId);
  if (!parsed.success) return { success: false, error: "Invalid ID" };

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    const result = await db.nestDiscussion.deleteMany({
      where: { id: parsed.data, authorId },
    });
    if (result.count === 0) return { success: false, error: "Message not found or not permitted." };
    return { success: true };
  } catch (error) {
    console.error("[deleteNestDiscussionAction] Error:", error);
    return { success: false, error: "Unable to delete message." };
  }
}

const slugSchema = z.string().min(1);

export async function getNestBySlug(slug: string) {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return null;

  const viewerId = await getCurrentDbUserId().catch(() => null);
  const hiddenIds = await getHiddenUserIds(viewerId);

  try {
    const nest = await db.nest.findUnique({
      where: { slug: parsed.data },
      include: {
        posts: {
          where: {
            status: "PUBLISHED",
            ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
          },
          orderBy: { publishedAt: "desc" },
          include: {
            author: {
              select: { id: true, displayName: true, username: true, avatarUrl: true },
            },
            _count: {
              select: { reactions: true, comments: true, highlights: true, reposts: true },
            },
          },
        },
        discussions: {
          where: {
            parentId: null,
            ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            author: {
              select: { id: true, displayName: true, username: true, avatarUrl: true },
            },
            replies: {
              where: hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : undefined,
              orderBy: { createdAt: "asc" },
              include: {
                author: {
                  select: { id: true, displayName: true, username: true, avatarUrl: true },
                },
              },
            },
          },
        },
        members: viewerId ? { where: { id: viewerId }, select: { id: true } } : false,
        _count: {
          select: { members: true },
        },
      },
    });

    if (nest) {
      return {
        ...nest,
        isMember: Array.isArray(nest.members) ? nest.members.length > 0 : false,
      };
    }
  } catch (error) {
    console.warn(
      `[getNestBySlug] DB query fallback for "${parsed.data}":`,
      error instanceof Error ? error.message : "Database unavailable"
    );
  }

  const fallbackNest = DEFAULT_NESTS.find((n) => n.slug === parsed.data);
  if (fallbackNest) {
    const matchingPosts = FALLBACK_STORIES.filter((s) => s.nest.slug === parsed.data).map((s) => ({
      id: s.id,
      title: s.title,
      slug: s.slug,
      excerpt: s.excerpt,
      readingTime: s.readingTime,
      moodTag: s.moodTag,
      author: {
        id: s.author.id,
        displayName: s.author.displayName,
        username: s.author.username,
        avatarUrl: s.author.avatarUrl,
      },
      _count: {
        reactions: s.reactions.length,
        comments: s.comments.length,
        highlights: s.highlights.length,
        reposts: 0,
      },
    }));

    return {
      id: `nest-${fallbackNest.slug}`,
      name: fallbackNest.name,
      slug: fallbackNest.slug,
      description: fallbackNest.description,
      iconUrl: fallbackNest.iconUrl,
      createdAt: new Date(),
      updatedAt: new Date(),
      posts: matchingPosts,
      discussions: [],
      isMember: false,
      _count: { members: 0 },
    };
  }

  return null;
}
