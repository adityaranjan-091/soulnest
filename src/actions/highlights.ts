"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";

const createHighlightSchema = z.object({
  postId: z.string().min(1, "Post ID is required"),
  text: z.string().trim().min(3, "Highlighted text must be at least 3 characters").max(2000),
  note: z.string().trim().max(1000).optional().nullable(),
  startOffset: z.number().int().nonnegative().default(0),
  endOffset: z.number().int().nonnegative().default(0),
});

const highlightIdSchema = z.string().min(1, "Highlight ID is required");

export type CreateHighlightInput = z.infer<typeof createHighlightSchema>;

/**
 * Saves a passage highlight and personal reflection into the authenticated reader's Soulbook.
 */
export async function saveHighlightAction(input: CreateHighlightInput) {
  const parsed = createHighlightSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid highlight" };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to save highlights." };
  }

  const { postId, text, note, startOffset, endOffset } = parsed.data;

  try {
    const highlight = await db.highlight.create({
      data: {
        postId,
        userId,
        text,
        note: note || null,
        startOffset,
        endOffset,
      },
    });

    return { success: true, highlight };
  } catch (error) {
    console.error("[saveHighlightAction] Error:", error);
    return {
      success: false,
      error: "Failed to preserve highlight. Please try again.",
    };
  }
}

/**
 * Removes a highlight owned by the currently authenticated reader.
 */
export async function deleteHighlightAction(highlightId: string) {
  const parsed = highlightIdSchema.safeParse(highlightId);
  if (!parsed.success) {
    return { success: false, error: "Invalid highlight ID" };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    const result = await db.highlight.deleteMany({
      where: {
        id: parsed.data,
        userId,
      },
    });

    if (result.count === 0) {
      return { success: false, error: "Highlight not found or not permitted." };
    }

    return { success: true };
  } catch (error) {
    console.error("[deleteHighlightAction] Error:", error);
    return { success: false, error: "Failed to remove highlight" };
  }
}

/**
 * Fetches all highlights saved by the currently authenticated user.
 */
export async function getUserHighlights() {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];

    return await db.highlight.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        post: {
          select: {
            id: true,
            title: true,
            slug: true,
            moodTag: true,
            author: {
              select: {
                displayName: true,
                username: true,
              },
            },
          },
        },
      },
    });
  } catch (error) {
    console.error("[getUserHighlights] Error:", error);
    return [];
  }
}
