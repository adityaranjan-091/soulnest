import { PostStatus } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Promotes any SCHEDULED posts whose scheduledFor timestamp has passed to PUBLISHED.
 * Safe to invoke lazily on reads and via /api/cron/publish-scheduled.
 */
export async function promoteDueScheduledPosts(): Promise<number> {
  try {
    const now = new Date();
    const duePosts = await db.post.findMany({
      where: {
        status: PostStatus.SCHEDULED,
        scheduledFor: { lte: now },
      },
      select: { id: true, scheduledFor: true },
      take: 25,
    });

    if (duePosts.length === 0) return 0;

    await db.post.updateMany({
      where: {
        id: { in: duePosts.map((p) => p.id) },
      },
      data: {
        status: PostStatus.PUBLISHED,
        publishedAt: now,
      },
    });

    return duePosts.length;
  } catch (error) {
    console.warn(
      "[promoteDueScheduledPosts] Warning:",
      error instanceof Error ? error.message : "Unable to check scheduled posts"
    );
    return 0;
  }
}
