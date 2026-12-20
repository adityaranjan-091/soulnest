import { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";
import { getHiddenUserIds } from "./moderation";

interface CreateNotificationParams {
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  href: string;
}

/**
 * Creates a notification row (which triggers Supabase Realtime updates when enabled).
 * Safely skips self-notifications and blocked/muted actors.
 */
export async function createNotification({
  recipientId,
  actorId = null,
  type,
  title,
  message,
  href,
}: CreateNotificationParams) {
  if (!recipientId || recipientId === actorId) return;

  try {
    if (actorId) {
      const hidden = await getHiddenUserIds(recipientId);
      if (hidden.includes(actorId)) return;
    }

    await db.notification.create({
      data: {
        recipientId,
        actorId,
        type,
        title: title.slice(0, 120),
        message: message.slice(0, 240),
        href,
      },
    });
  } catch (error) {
    // Notifications should never break the primary user mutation
    console.warn(
      "[createNotification] Warning:",
      error instanceof Error ? error.message : "Notification write failed"
    );
  }
}
