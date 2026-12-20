"use server";

import { z } from "zod";
import { NotificationType, PostStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentDbUserId, requireDbUserId } from "@/lib/supabase/profile";
import { isBlockedBetween } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";
import { interestSchema, safeOptionalUrlSchema, usernameSchema } from "@/lib/validation";

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(80),
  bio: z.string().trim().max(400).optional().nullable(),
  avatarUrl: safeOptionalUrlSchema,
  interests: z.array(interestSchema).max(12, "You can choose up to 12 interests"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export async function getProfileByUsername(username: string) {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return null;

  const viewerId = await getCurrentDbUserId().catch(() => null);

  try {
    const user = await db.user.findUnique({
      where: { username: parsed.data.toLowerCase() },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        interests: true,
        createdAt: true,
        _count: {
          select: {
            posts: { where: { status: PostStatus.PUBLISHED } },
            followers: true,
            following: true,
          },
        },
        posts: {
          where: { status: PostStatus.PUBLISHED },
          orderBy: { publishedAt: "desc" },
          take: 20,
          include: {
            nest: { select: { name: true, slug: true, iconUrl: true } },
            _count: {
              select: { reactions: true, comments: true, highlights: true, reposts: true },
            },
          },
        },
      },
    });

    if (!user) return null;

    const isOwner = viewerId === user.id;
    const blocked = viewerId && !isOwner ? await isBlockedBetween(viewerId, user.id) : false;

    let isFollowing = false;
    let isBlockedByViewer = false;
    let isMutedByViewer = false;

    if (viewerId && !isOwner) {
      const [follow, blockRow, muteRow] = await Promise.all([
        db.follow.findUnique({
          where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
          select: { id: true },
        }),
        db.userBlock.findUnique({
          where: { blockerId_blockedId: { blockerId: viewerId, blockedId: user.id } },
          select: { id: true },
        }),
        db.userMute.findUnique({
          where: { muterId_mutedId: { muterId: viewerId, mutedId: user.id } },
          select: { id: true },
        }),
      ]);
      isFollowing = Boolean(follow);
      isBlockedByViewer = Boolean(blockRow);
      isMutedByViewer = Boolean(muteRow);
    }

    // Fetch reposts made by this user
    const reposts = blocked
      ? []
      : await db.repost.findMany({
          where: {
            userId: user.id,
            post: { status: PostStatus.PUBLISHED },
          },
          orderBy: { createdAt: "desc" },
          take: 15,
          include: {
            post: {
              include: {
                author: {
                  select: { id: true, displayName: true, username: true, avatarUrl: true },
                },
                nest: { select: { name: true, slug: true, iconUrl: true } },
                _count: {
                  select: { reactions: true, comments: true, highlights: true, reposts: true },
                },
              },
            },
          },
        });

    return {
      ...user,
      posts: blocked ? [] : user.posts,
      reposts,
      isOwner,
      isFollowing,
      isBlocked: blocked,
      isBlockedByViewer,
      isMutedByViewer,
    };
  } catch (error) {
    console.error("[getProfileByUsername] Error:", error);
    return null;
  }
}

export async function updateProfileAction(input: UpdateProfileInput) {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid profile details",
    };
  }

  let userId: string;
  try {
    userId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to update your profile." };
  }

  try {
    const cleanInterests = Array.from(
      new Set(parsed.data.interests.map((i) => i.trim()).filter(Boolean))
    );

    const updated = await db.user.update({
      where: { id: userId },
      data: {
        displayName: parsed.data.displayName,
        bio: parsed.data.bio || null,
        avatarUrl: parsed.data.avatarUrl || null,
        interests: cleanInterests,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        bio: true,
        avatarUrl: true,
        interests: true,
      },
    });

    return { success: true, user: updated };
  } catch (error) {
    console.error("[updateProfileAction] Error:", error);
    return { success: false, error: "Unable to save your profile changes." };
  }
}

export async function toggleFollowAction(targetUserId: string) {
  if (!targetUserId) {
    return { success: false, error: "Target user is required." };
  }

  let followerId: string;
  try {
    followerId = await requireDbUserId();
  } catch {
    return { success: false, error: "Please sign in to follow writers." };
  }

  if (followerId === targetUserId) {
    return { success: false, error: "You cannot follow yourself." };
  }

  try {
    const blocked = await isBlockedBetween(followerId, targetUserId);
    if (blocked) {
      return { success: false, error: "Action unavailable for this account." };
    }

    const existing = await db.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUserId,
        },
      },
    });

    if (existing) {
      await db.follow.delete({ where: { id: existing.id } });
      return { success: true, following: false };
    }

    await db.follow.create({
      data: {
        followerId,
        followingId: targetUserId,
      },
    });

    const actor = await db.user.findUnique({
      where: { id: followerId },
      select: { displayName: true, username: true },
    });

    if (actor) {
      await createNotification({
        recipientId: targetUserId,
        actorId: followerId,
        type: NotificationType.FOLLOW,
        title: "New follower",
        message: `${actor.displayName} (@${actor.username}) started following your garden.`,
        href: `/u/${actor.username}`,
      });
    }

    return { success: true, following: true };
  } catch (error) {
    console.error("[toggleFollowAction] Error:", error);
    return { success: false, error: "Unable to update follow status." };
  }
}

export async function getProfileConnections(username: string, kind: "followers" | "following") {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return [];

  try {
    const target = await db.user.findUnique({
      where: { username: parsed.data.toLowerCase() },
      select: { id: true },
    });
    if (!target) return [];

    if (kind === "followers") {
      const rows = await db.follow.findMany({
        where: { followingId: target.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          follower: {
            select: {
              id: true,
              username: true,
              displayName: true,
              bio: true,
              avatarUrl: true,
            },
          },
        },
      });
      return rows.map((r) => r.follower);
    }

    const rows = await db.follow.findMany({
      where: { followerId: target.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        following: {
          select: {
            id: true,
            username: true,
            displayName: true,
            bio: true,
            avatarUrl: true,
          },
        },
      },
    });
    return rows.map((r) => r.following);
  } catch (error) {
    console.error("[getProfileConnections] Error:", error);
    return [];
  }
}
