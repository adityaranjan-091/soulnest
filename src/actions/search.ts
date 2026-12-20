"use server";

import { PostStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentDbUserId } from "@/lib/supabase/profile";
import { getHiddenUserIds } from "@/lib/moderation";
import { promoteDueScheduledPosts } from "@/lib/scheduled";

export async function searchSanctuary(rawQuery: string, tag?: string) {
  await promoteDueScheduledPosts();
  const query = rawQuery.trim().slice(0, 80);
  const cleanTag = tag?.trim().toLowerCase().replace(/^#+/, "") || "";
  const viewerId = await getCurrentDbUserId().catch(() => null);
  const hiddenIds = await getHiddenUserIds(viewerId);

  try {
    const [posts, users, nests, allPublishedTags] = await Promise.all([
      db.post.findMany({
        where: {
          status: PostStatus.PUBLISHED,
          ...(hiddenIds.length > 0 ? { authorId: { notIn: hiddenIds } } : {}),
          ...(cleanTag
            ? { hashtags: { has: cleanTag } }
            : query
              ? {
                  OR: [
                    { title: { contains: query, mode: "insensitive" } },
                    { excerpt: { contains: query, mode: "insensitive" } },
                    { contentHtml: { contains: query, mode: "insensitive" } },
                    { hashtags: { has: query.toLowerCase().replace(/^#+/, "") } },
                  ],
                }
              : {}),
        },
        orderBy: [{ viewsCount: "desc" }, { publishedAt: "desc" }],
        take: 24,
        include: {
          author: {
            select: { id: true, displayName: true, username: true, avatarUrl: true },
          },
          nest: { select: { id: true, name: true, slug: true, iconUrl: true } },
          _count: {
            select: { reactions: true, comments: true, highlights: true, reposts: true },
          },
        },
      }),
      db.user.findMany({
        where: {
          ...(hiddenIds.length > 0 ? { id: { notIn: hiddenIds } } : {}),
          ...(query
            ? {
                OR: [
                  { username: { contains: query, mode: "insensitive" } },
                  { displayName: { contains: query, mode: "insensitive" } },
                  { bio: { contains: query, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 16,
        select: {
          id: true,
          username: true,
          displayName: true,
          bio: true,
          avatarUrl: true,
          interests: true,
          _count: {
            select: {
              followers: true,
              posts: { where: { status: PostStatus.PUBLISHED } },
            },
          },
        },
      }),
      db.nest.findMany({
        where: query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { description: { contains: query, mode: "insensitive" } },
              ],
            }
          : undefined,
        orderBy: { name: "asc" },
        take: 16,
        include: {
          _count: {
            select: {
              posts: { where: { status: PostStatus.PUBLISHED } },
              members: true,
              discussions: { where: { parentId: null } },
            },
          },
        },
      }),
      db.post.findMany({
        where: { status: PostStatus.PUBLISHED },
        select: { hashtags: true },
        take: 100,
      }),
    ]);

    const tagCounts = new Map<string, number>();
    for (const p of allPublishedTags) {
      for (const h of p.hashtags) {
        if (!query || h.includes(query.toLowerCase().replace(/^#+/, ""))) {
          tagCounts.set(h, (tagCounts.get(h) ?? 0) + 1);
        }
      }
    }

    const hashtags = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 24);

    return { posts, users, nests, hashtags };
  } catch (error) {
    console.warn(
      "[searchSanctuary] DB fallback:",
      error instanceof Error ? error.message : "Database unavailable"
    );
    return { posts: [], users: [], nests: [], hashtags: [] };
  }
}
