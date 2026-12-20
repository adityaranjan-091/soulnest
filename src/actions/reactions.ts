"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { NotificationType, ReactionType } from "@prisma/client";
import { REACTION_TYPES } from "@/lib/constants";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";
import { createNotification } from "@/lib/notifications";

const toggleReactionSchema = z.object({
  postId: z.string().min(1, "Post ID is required"),
  type: z.enum(REACTION_TYPES),
});

export type ToggleReactionInput = z.infer<typeof toggleReactionSchema>;

/**
 * Toggles a soulful reaction on a story for the authenticated user.
 */
export async function toggleReactionAction(input: ToggleReactionInput) {
  const parsed = toggleReactionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid reaction input" };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to share a soulful reaction." };
  }

  const { postId, type } = parsed.data;

  if (postId.startsWith("sample-")) {
    return { success: false, error: "Reactions are enabled on published sanctuary stories." };
  }

  try {
    const existing = await db.reaction.findUnique({
      where: {
        userId_postId_type: {
          userId,
          postId,
          type,
        },
      },
    });

    if (existing) {
      await db.reaction.delete({
        where: { id: existing.id },
      });
      return { success: true, active: false, type };
    }

    await db.reaction.create({
      data: {
        userId,
        postId,
        type,
      },
    });

    const [post, actor] = await Promise.all([
      db.post.findUnique({
        where: { id: postId },
        select: { authorId: true, title: true, slug: true },
      }),
      db.user.findUnique({
        where: { id: userId },
        select: { displayName: true },
      }),
    ]);

    if (post && actor) {
      const label =
        type === ReactionType.TOUCHED_SOUL
          ? "felt touched by"
          : type === ReactionType.MADE_ME_THINK
            ? "found thought in"
            : "bookmarked";
      await createNotification({
        recipientId: post.authorId,
        actorId: userId,
        type: NotificationType.REACTION,
        title: "New reaction on your story",
        message: `${actor.displayName} ${label} "${post.title}".`,
        href: `/story/${post.slug}`,
      });
    }

    return { success: true, active: true, type };
  } catch (error) {
    console.error("[toggleReactionAction] Error:", error);
    return {
      success: false,
      error: "Failed to record reaction. Please try again.",
    };
  }
}

/**
 * Fetches all stories bookmarked as RAINY_DAY_BOOKMARK by the authenticated reader.
 */
export async function getUserBookmarks() {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];

    const reactions = await db.reaction.findMany({
      where: {
        userId,
        type: ReactionType.RAINY_DAY_BOOKMARK,
      },
      include: {
        post: {
          include: {
            author: {
              select: {
                displayName: true,
                username: true,
                avatarUrl: true,
              },
            },
            nest: {
              select: {
                name: true,
                slug: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return reactions.map((r) => r.post);
  } catch (error) {
    console.error("[getUserBookmarks] Error:", error);
    return [];
  }
}
