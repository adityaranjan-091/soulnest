"use server";

import { db } from "@/lib/db";
import { getCurrentDbUserId } from "@/lib/supabase/profile";

function getLastNDaysKeys(days: number): string[] {
  const keys: string[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export async function getAuthorAnalytics() {
  const userId = await getCurrentDbUserId().catch(() => null);
  if (!userId) return null;

  try {
    const since14 = new Date();
    since14.setUTCHours(0, 0, 0, 0);
    since14.setUTCDate(since14.getUTCDate() - 13);

    const since30 = new Date(Date.now() - 30 * 86_400_000);

    const [posts, totalFollowers, newFollowers30d, recentViews, recentFollows] =
      await Promise.all([
        db.post.findMany({
          where: { authorId: userId },
          orderBy: { viewsCount: "desc" },
          include: {
            _count: {
              select: {
                reactions: true,
                comments: true,
                highlights: true,
                reposts: true,
              },
            },
          },
        }),
        db.follow.count({ where: { followingId: userId } }),
        db.follow.count({
          where: { followingId: userId, createdAt: { gte: since30 } },
        }),
        db.postView.findMany({
          where: {
            post: { authorId: userId },
            createdAt: { gte: since14 },
          },
          select: { createdAt: true },
        }),
        db.follow.findMany({
          where: {
            followingId: userId,
            createdAt: { gte: since14 },
          },
          select: { createdAt: true },
        }),
      ]);

    const totals = posts.reduce(
      (acc, p) => {
        acc.views += p.viewsCount;
        acc.reactions += p._count.reactions;
        acc.comments += p._count.comments;
        acc.highlights += p._count.highlights;
        acc.shares += p.sharesCount;
        acc.reposts += p.repostsCount;
        if (p.status === "PUBLISHED") acc.published += 1;
        if (p.status === "DRAFT") acc.drafts += 1;
        if (p.status === "SCHEDULED") acc.scheduled += 1;
        return acc;
      },
      {
        views: 0,
        reactions: 0,
        comments: 0,
        highlights: 0,
        shares: 0,
        reposts: 0,
        published: 0,
        drafts: 0,
        scheduled: 0,
      }
    );

    const totalEngagement =
      totals.reactions + totals.comments + totals.highlights + totals.shares + totals.reposts;
    const engagementRate =
      totals.views > 0 ? Number(((totalEngagement / totals.views) * 100).toFixed(1)) : 0;

    const dayKeys = getLastNDaysKeys(14);
    const viewsByDay = new Map<string, number>(dayKeys.map((k) => [k, 0]));
    const followsByDay = new Map<string, number>(dayKeys.map((k) => [k, 0]));

    for (const v of recentViews) {
      const key = v.createdAt.toISOString().slice(0, 10);
      if (viewsByDay.has(key)) viewsByDay.set(key, (viewsByDay.get(key) ?? 0) + 1);
    }
    for (const f of recentFollows) {
      const key = f.createdAt.toISOString().slice(0, 10);
      if (followsByDay.has(key)) followsByDay.set(key, (followsByDay.get(key) ?? 0) + 1);
    }

    const dailyViews = dayKeys.map((date) => ({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      count: viewsByDay.get(date) ?? 0,
    }));

    const dailyFollowers = dayKeys.map((date) => ({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      count: followsByDay.get(date) ?? 0,
    }));

    const topStories = posts.slice(0, 10).map((p) => {
      const eng =
        p._count.reactions + p._count.comments + p._count.highlights + p.sharesCount + p.repostsCount;
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        status: p.status,
        views: p.viewsCount,
        reactions: p._count.reactions,
        comments: p._count.comments,
        shares: p.sharesCount,
        reposts: p.repostsCount,
        engagementRate: p.viewsCount > 0 ? Number(((eng / p.viewsCount) * 100).toFixed(1)) : 0,
      };
    });

    return {
      totals: {
        ...totals,
        followers: totalFollowers,
        newFollowers30d,
        engagementRate,
      },
      dailyViews,
      dailyFollowers,
      topStories,
    };
  } catch (error) {
    console.error("[getAuthorAnalytics] Error:", error);
    return null;
  }
}
