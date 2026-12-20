"use server";

import { db } from "@/lib/db";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";

export async function getNotifications(limit = 40) {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];

    return await db.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: "desc" },
      take: Math.min(limit, 100),
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });
  } catch (error) {
    console.warn("[getNotifications] Error:", error instanceof Error ? error.message : "DB error");
    return [];
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return 0;

    return await db.notification.count({
      where: { recipientId: userId, read: false },
    });
  } catch {
    return 0;
  }
}

export async function markNotificationReadAction(notificationId: string) {
  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    await db.notification.updateMany({
      where: { id: notificationId, recipientId: userId },
      data: { read: true },
    });
    return { success: true };
  } catch {
    return { success: false, error: "Unable to update notification." };
  }
}

export async function markAllNotificationsReadAction() {
  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    await db.notification.updateMany({
      where: { recipientId: userId, read: false },
      data: { read: true },
    });
    return { success: true };
  } catch {
    return { success: false, error: "Unable to update notifications." };
  }
}
