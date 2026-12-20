import { db } from "@/lib/db";

/**
 * Returns user IDs hidden from the viewer due to blocks (either direction) or mutes.
 */
export async function getHiddenUserIds(viewerId: string | null): Promise<string[]> {
  if (!viewerId) return [];

  try {
    const [blocksInitiated, blocksReceived, mutesInitiated] = await Promise.all([
      db.userBlock.findMany({
        where: { blockerId: viewerId },
        select: { blockedId: true },
      }),
      db.userBlock.findMany({
        where: { blockedId: viewerId },
        select: { blockerId: true },
      }),
      db.userMute.findMany({
        where: { muterId: viewerId },
        select: { mutedId: true },
      }),
    ]);

    const ids = new Set<string>();
    for (const b of blocksInitiated) ids.add(b.blockedId);
    for (const b of blocksReceived) ids.add(b.blockerId);
    for (const m of mutesInitiated) ids.add(m.mutedId);
    return Array.from(ids);
  } catch (error) {
    console.warn("[getHiddenUserIds] fallback:", error instanceof Error ? error.message : "DB error");
    return [];
  }
}

/**
 * Checks whether either user has blocked the other.
 */
export async function isBlockedBetween(userA: string | null, userB: string | null): Promise<boolean> {
  if (!userA || !userB || userA === userB) return false;

  try {
    const block = await db.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userA, blockedId: userB },
          { blockerId: userB, blockedId: userA },
        ],
      },
      select: { id: true },
    });
    return Boolean(block);
  } catch {
    return false;
  }
}
