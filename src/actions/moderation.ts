"use server";

import { z } from "zod";
import { ReportTargetType } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";

const reportSchema = z.object({
  targetType: z.nativeEnum(ReportTargetType),
  targetId: z.string().min(1, "Target ID is required"),
  reason: z.string().trim().min(3, "Please choose a reason").max(120),
  details: z.string().trim().max(1000).optional().nullable(),
});

export type ReportTargetInput = z.infer<typeof reportSchema>;

export async function reportTargetAction(input: ReportTargetInput) {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid report" };
  }

  let reporterId: string;
  try {
    reporterId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to submit a report." };
  }

  try {
    await db.report.create({
      data: {
        reporterId,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
      },
    });

    return { success: true };
  } catch (error) {
    console.error("[reportTargetAction] Error:", error);
    return { success: false, error: "Unable to submit your report. Please try again." };
  }
}

export async function toggleBlockUserAction(targetUserId: string) {
  if (!targetUserId) {
    return { success: false, error: "Target user is required." };
  }

  let blockerId: string;
  try {
    blockerId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to block users." };
  }

  if (blockerId === targetUserId) {
    return { success: false, error: "You cannot block yourself." };
  }

  try {
    const existing = await db.userBlock.findUnique({
      where: { blockerId_blockedId: { blockerId, blockedId: targetUserId } },
    });

    if (existing) {
      await db.userBlock.delete({ where: { id: existing.id } });
      return { success: true, blocked: false };
    }

    await db.$transaction([
      db.userBlock.create({ data: { blockerId, blockedId: targetUserId } }),
      db.follow.deleteMany({
        where: {
          OR: [
            { followerId: blockerId, followingId: targetUserId },
            { followerId: targetUserId, followingId: blockerId },
          ],
        },
      }),
    ]);

    return { success: true, blocked: true };
  } catch (error) {
    console.error("[toggleBlockUserAction] Error:", error);
    return { success: false, error: "Unable to update block setting." };
  }
}

export async function toggleMuteUserAction(targetUserId: string) {
  if (!targetUserId) {
    return { success: false, error: "Target user is required." };
  }

  let muterId: string;
  try {
    muterId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to mute users." };
  }

  if (muterId === targetUserId) {
    return { success: false, error: "You cannot mute yourself." };
  }

  try {
    const existing = await db.userMute.findUnique({
      where: { muterId_mutedId: { muterId, mutedId: targetUserId } },
    });

    if (existing) {
      await db.userMute.delete({ where: { id: existing.id } });
      return { success: true, muted: false };
    }

    await db.userMute.create({ data: { muterId, mutedId: targetUserId } });
    return { success: true, muted: true };
  } catch (error) {
    console.error("[toggleMuteUserAction] Error:", error);
    return { success: false, error: "Unable to update mute setting." };
  }
}

export async function getModerationOverview() {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return { blocked: [], muted: [], reports: [] };

    const [blocked, muted, reports] = await Promise.all([
      db.userBlock.findMany({
        where: { blockerId: userId },
        orderBy: { createdAt: "desc" },
        include: {
          blocked: {
            select: { id: true, username: true, displayName: true, avatarUrl: true },
          },
        },
      }),
      db.userMute.findMany({
        where: { muterId: userId },
        orderBy: { createdAt: "desc" },
        include: {
          muted: {
            select: { id: true, username: true, displayName: true, avatarUrl: true },
          },
        },
      }),
      db.report.findMany({
        where: { reporterId: userId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return {
      blocked: blocked.map((b) => b.blocked),
      muted: muted.map((m) => m.muted),
      reports,
    };
  } catch (error) {
    console.error("[getModerationOverview] Error:", error);
    return { blocked: [], muted: [], reports: [] };
  }
}
