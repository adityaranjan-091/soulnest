"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";

const createCollectionSchema = z.object({
  name: z.string().trim().min(2, "Collection name must be at least 2 characters").max(60),
  description: z.string().trim().max(240).optional().nullable(),
});

export async function getUserCollections() {
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];

    return await db.bookmarkCollection.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          orderBy: { createdAt: "desc" },
          include: {
            post: {
              select: {
                id: true,
                title: true,
                slug: true,
                excerpt: true,
                readingTime: true,
                moodTag: true,
                author: {
                  select: { displayName: true, username: true },
                },
                nest: { select: { name: true, slug: true } },
              },
            },
          },
        },
      },
    });
  } catch (error) {
    console.error("[getUserCollections] Error:", error);
    return [];
  }
}

export async function createCollectionAction(input: z.infer<typeof createCollectionSchema>) {
  const parsed = createCollectionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid collection" };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to create collections." };
  }

  try {
    const collection = await db.bookmarkCollection.create({
      data: {
        userId,
        name: parsed.data.name,
        description: parsed.data.description || null,
      },
      include: {
        items: {
          include: {
            post: {
              select: {
                id: true,
                title: true,
                slug: true,
                excerpt: true,
                readingTime: true,
                moodTag: true,
                author: { select: { displayName: true, username: true } },
                nest: { select: { name: true, slug: true } },
              },
            },
          },
        },
      },
    });

    return { success: true, collection };
  } catch (error) {
    console.error("[createCollectionAction] Error:", error);
    return {
      success: false,
      error: "Unable to create collection. You may already have one with that name.",
    };
  }
}

export async function deleteCollectionAction(collectionId: string) {
  const parsed = z.string().min(1).safeParse(collectionId);
  if (!parsed.success) return { success: false, error: "Invalid collection ID" };

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to continue." };
  }

  try {
    const result = await db.bookmarkCollection.deleteMany({
      where: { id: parsed.data, userId },
    });
    if (result.count === 0) {
      return { success: false, error: "Collection not found or not permitted." };
    }
    return { success: true };
  } catch (error) {
    console.error("[deleteCollectionAction] Error:", error);
    return { success: false, error: "Unable to delete collection." };
  }
}

export async function togglePostInCollectionAction(collectionId: string, postId: string) {
  if (!collectionId || !postId || postId.startsWith("sample-")) {
    return { success: false, error: "Collections work with published sanctuary stories." };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to organize bookmarks." };
  }

  try {
    const collection = await db.bookmarkCollection.findFirst({
      where: { id: collectionId, userId },
      select: { id: true },
    });
    if (!collection) {
      return { success: false, error: "Collection not found." };
    }

    const existing = await db.bookmarkItem.findUnique({
      where: { collectionId_postId: { collectionId, postId } },
    });

    if (existing) {
      await db.bookmarkItem.delete({ where: { id: existing.id } });
      return { success: true, saved: false };
    }

    await db.bookmarkItem.create({
      data: { collectionId, postId, userId },
    });
    return { success: true, saved: true };
  } catch (error) {
    console.error("[togglePostInCollectionAction] Error:", error);
    return { success: false, error: "Unable to update collection." };
  }
}

export async function getPostCollectionIds(postId: string): Promise<string[]> {
  if (!postId || postId.startsWith("sample-")) return [];
  try {
    const userId = await getCurrentDbUserId();
    if (!userId) return [];
    const items = await db.bookmarkItem.findMany({
      where: { userId, postId },
      select: { collectionId: true },
    });
    return items.map((i) => i.collectionId);
  } catch {
    return [];
  }
}
