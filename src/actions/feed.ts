"use server";

import { MoodTag, PostStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { FALLBACK_STORIES } from "@/data/fallback-content";
import { getCurrentDbUserId } from "@/lib/supabase/profile";
import { getHiddenUserIds } from "@/lib/moderation";
import { promoteDueScheduledPosts } from "@/lib/scheduled";

export type FeedMode = "recommended" | "following" | "trending";

export interface FeedStoryItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  hashtags: string[];
  readingTime: number;
  moodTag: string;
  publishedAt: Date | null;
  coverImageUrl: string | null;
  viewsCount: number;
  sharesCount: number;
  repostsCount: number;
  author: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
  nest: {
    id: string;
    name: string;
    slug: string;
  } | null;
  _count: {
    reactions: number;
    comments: number;
    highlights: number;
    reposts: number;
  };
}

function mapFallbackStories(mood?: MoodTag): FeedStoryItem[] {
  const list = mood ? FALLBACK_STORIES.filter((s) => s.moodTag === mood) : FALLBACK_STORIES;
  return list.map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    excerpt: s.excerpt,
    hashtags: ["slow-living", s.nest.slug],
    readingTime: s.readingTime,
    moodTag: s.moodTag,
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

export async function getPersonalizedFeed(
  mode: FeedMode = "recommended",
  mood?: MoodTag
): Promise<{ stories: FeedStoryItem[]; requiresAuth: boolean; isFallback: boolean }> {
  await promoteDueScheduledPosts();
  const viewerId = await getCurrentDbUserId().catch(() => null);
  const hiddenIds = await getHiddenUserIds(viewerId);

  if (mode === "following" && !viewerId) {
    return { stories: [], requiresAuth: true, isFallback: false };
  }

  try {
    let followedIds: string[] = [];
    let viewerInterests: string[] = [];
    let joinedNestIds: string[] = [];

    if (viewerId) {
      const [follows, viewerProfile] = await Promise.all([
        db.follow.findMany({
          where: { followerId: viewerId },
          select: { followingId: true },
        }),
        db.user.findUnique({
          where: { id: viewerId },
          select: {
            interests: true,
            nests: { select: { id: true } },
          },
        }),
      ]);
      followedIds = follows.map((f) => f.followingId).filter((id) => !hiddenIds.includes(id));
      viewerInterests = (viewerProfile?.interests ?? []).map((i) => i.toLowerCase());
      joinedNestIds = (viewerProfile?.nests ?? []).map((n) => n.id);
    }

    if (mode === "following") {
      if (followedIds.length === 0) {
        return { stories: [], requiresAuth: false, isFallback: false };
      }

      const posts = await db.post.findMany({
        where: {
          status: PostStatus.PUBLISHED,
          authorId: { in: followedIds },
          ...(mood ? { moodTag: mood } : {}),
        },
        orderBy: { publishedAt: "desc" },
        take: 30,
        include: {
          author: {
            select: { id: true, displayName: true, username: true, avatarUrl: true },
          },
          nest: { select: { id: true, name: true, slug: true } },
          _count: {
            select: { reactions: true, comments: true, highlights: true, reposts: true },
          },
        },
      });
      return { stories: posts, requiresAuth: false, isFallback: false };
    }

    const candidates = await db.post.findMany({
      where: {
        status: PostStatus.PUBLISHED,
        ...(mood ? { moodTag: mood } : {}),
        ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 60,
      include: {
        author: {
          select: { id: true, displayName: true, username: true, avatarUrl: true },
        },
        nest: { select: { id: true, name: true, slug: true } },
        _count: {
          select: { reactions: true, comments: true, highlights: true, reposts: true },
        },
      },
    });

    if (candidates.length === 0) {
      return {
        stories: mode === "recommended" || mode === "trending" ? mapFallbackStories(mood) : [],
        requiresAuth: false,
        isFallback: true,
      };
    }

    const now = Date.now();
    const scored = candidates.map((post) => {
      const ageHours = post.publishedAt
        ? Math.max(1, (now - new Date(post.publishedAt).getTime()) / 3_600_000)
        : 720;

      const engagement =
        post._count.reactions * 3 +
        post._count.comments * 4 +
        post._count.reposts * 5 +
        post.sharesCount * 2 +
        post.viewsCount * 0.15;

      if (mode === "trending") {
        return { post, score: (engagement + 1) / Math.pow(ageHours + 2, 0.7) };
      }

      // Recommended: combine affinity (interests, joined nests, followed authors) + engagement + freshness
      let affinity = 0;
      if (followedIds.includes(post.author.id)) affinity += 6;
      if (post.nest && joinedNestIds.includes(post.nest.id)) affinity += 5;

      const searchableText = `${post.title} ${post.excerpt ?? ""} ${post.hashtags.join(" ")} ${post.nest?.name ?? ""}`.toLowerCase();
      for (const interest of viewerInterests) {
        if (searchableText.includes(interest)) affinity += 3;
      }

      const freshness = Math.max(0, 10 - ageHours / 48);
      return { post, score: affinity + Math.min(15, engagement * 0.5) + freshness };
    });

    scored.sort((a, b) => b.score - a.score);
    return {
      stories: scored.slice(0, 25).map((item) => item.post),
      requiresAuth: false,
      isFallback: false,
    };
  } catch (error) {
    console.warn(
      "[getPersonalizedFeed] DB fallback:",
      error instanceof Error ? error.message : "Database unavailable"
    );
    return {
      stories: mapFallbackStories(mood),
      requiresAuth: false,
      isFallback: true,
    };
  }
}
