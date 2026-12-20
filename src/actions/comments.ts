"use server";

import { z } from "zod";
import { NotificationType } from "@prisma/client";
import { db } from "@/lib/db";
import { requireDbUserId } from "@/lib/supabase/profile";
import { isBlockedBetween } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";

const commentSchema = z.object({
  postId: z.string().min(1, "Post ID is required"),
  body: z.string().trim().min(2, "Comment is too short").max(2000, "Comment cannot exceed 2000 characters"),
  parentId: z.string().min(1).optional().nullable(),
});

const commentIdSchema = z.string().min(1, "Comment ID is required");

export type CreateCommentInput = z.infer<typeof commentSchema>;

/**
 * Adds a thoughtful comment or nested reply to a story as the authenticated user.
 */
export async function createCommentAction(input: CreateCommentInput) {
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid comment" };
  }

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to share your reflection." };
  }

  const { postId, body, parentId } = parsed.data;

  if (postId.startsWith("sample-")) {
    return { success: false, error: "Comments are enabled on published sanctuary stories." };
  }

  try {
    const post = await db.post.findUnique({
      where: { id: postId },
      select: { id: true, title: true, slug: true, authorId: true },
    });

    if (!post) {
      return { success: false, error: "Story not found." };
    }

    if (await isBlockedBetween(authorId, post.authorId)) {
      return { success: false, error: "Unable to comment on this story." };
    }

    const comment = await db.comment.create({
      data: {
        postId,
        authorId,
        body,
        parentId: parentId || null,
      },
      include: {
        author: {
          select: {
            id: true,
            displayName: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (parentId) {
      const parent = await db.comment.findUnique({
        where: { id: parentId },
        select: { authorId: true },
      });
      if (parent) {
        await createNotification({
          recipientId: parent.authorId,
          actorId: authorId,
          type: NotificationType.REPLY,
          title: "New reply to your reflection",
          message: `${comment.author.displayName} replied on "${post.title}".`,
          href: `/story/${post.slug}`,
        });
      }
    } else {
      await createNotification({
        recipientId: post.authorId,
        actorId: authorId,
        type: NotificationType.COMMENT,
        title: "New reflection on your story",
        message: `${comment.author.displayName} commented on "${post.title}".`,
        href: `/story/${post.slug}`,
      });
    }

    return { success: true, comment };
  } catch (error) {
    console.error("[createCommentAction] Error:", error);
    return {
      success: false,
      error: "Failed to post reflection. Please try again.",
    };
  }
}

/**
 * Deletes a comment owned by the currently authenticated user.
 */
export async function deleteCommentAction(commentId: string) {
  const parsed = commentIdSchema.safeParse(commentId);
  if (!parsed.success) {
    return { success: false, error: "Invalid comment ID" };
  }

  let authorId: string;
  try {
    authorId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    const result = await db.comment.deleteMany({
      where: {
        id: parsed.data,
        authorId,
      },
    });

    if (result.count === 0) {
      return { success: false, error: "Reflection not found or not permitted." };
    }

    return { success: true };
  } catch (error) {
    console.error("[deleteCommentAction] Error:", error);
    return { success: false, error: "Failed to remove reflection" };
  }
}
