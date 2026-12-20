"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { findDbUserForAuthUser, syncAuthUserWithDb } from "@/lib/supabase/profile";

const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores");

const syncProfileOverridesSchema = z
  .object({
    displayName: z.string().trim().min(1).max(100).optional().nullable(),
    username: usernameSchema.optional().nullable(),
  })
  .optional();

export type SyncUserInput = z.infer<typeof syncProfileOverridesSchema>;

/**
 * Synchronizes the currently authenticated Supabase Auth user into PostgreSQL via Prisma.
 * Identity (id, email, avatar) is always derived from the verified Supabase session cookie.
 */
export async function syncUserWithDb(input?: SyncUserInput) {
  const parsed = syncProfileOverridesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid profile data",
    };
  }

  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) {
      return { success: false as const, error: "Please sign in to continue." };
    }

    return await syncAuthUserWithDb(authUser, {
      displayName: parsed.data?.displayName,
      username: parsed.data?.username,
    });
  } catch (error) {
    console.error("[syncUserWithDb] Error:", error);
    return {
      success: false as const,
      error: "Failed to sync your profile. Please try again.",
    };
  }
}

/**
 * Check if a username is available in the PostgreSQL database.
 */
export async function checkUsernameAvailability(username: string) {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    return {
      available: false,
      error: false,
      message: "Username must be 3-30 letters, numbers, or underscores.",
    };
  }

  try {
    const existing = await db.user.findUnique({
      where: { username: parsed.data.toLowerCase() },
      select: { id: true },
    });

    return { available: !existing, error: false };
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "UNKNOWN";
    console.error(`[checkUsernameAvailability] DB Error (${code}):`, err);

    const message =
      code === "P1000"
        ? "Database authentication failed. Please check DATABASE_URL credentials in .env."
        : code === "P1001"
          ? "Cannot reach the database server. Check your Supabase project status and DATABASE_URL."
          : code === "P2021"
            ? "Database tables are not initialized yet. Run npx prisma db push."
            : "Unable to verify username availability right now. Please try again.";

    return {
      available: false,
      error: true,
      message,
    };
  }
}

/**
 * Fetches the Prisma user profile for the currently authenticated Supabase session.
 */
export async function getDbUserProfile() {
  try {
    const authUser = await getAuthenticatedUser();
    if (!authUser) return null;
    return await findDbUserForAuthUser(authUser);
  } catch (error) {
    console.error("[getDbUserProfile] Error:", error);
    return null;
  }
}
