import { randomBytes } from "crypto";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { db } from "@/lib/db";
import { getAuthenticatedUser } from "./server";

export interface DbUserProfile {
  id: string;
  username: string;
  displayName: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  interests: string[];
}

const PROFILE_SELECT = {
  id: true,
  username: true,
  displayName: true,
  email: true,
  bio: true,
  avatarUrl: true,
  interests: true,
} as const;

const USERNAME_SANITIZE_RE = /[^a-z0-9_]/g;

function normalizeBaseUsername(preferred: string, email: string): string {
  const fromPreferred = preferred.trim().toLowerCase().replace(USERNAME_SANITIZE_RE, "");
  if (fromPreferred.length >= 3) return fromPreferred.slice(0, 24);

  const fromEmail = email.split("@")[0]?.toLowerCase().replace(USERNAME_SANITIZE_RE, "") || "";
  if (fromEmail.length >= 3) return fromEmail.slice(0, 24);

  return "soul";
}

/**
 * Generates a unique username handle with a bounded retry loop.
 */
async function generateUniqueUsername(preferred: string, email: string): Promise<string> {
  const base = normalizeBaseUsername(preferred, email);

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = attempt === 0 ? base : `${base}${attempt}`;
    const existing = await db.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  return `${base.slice(0, 20)}_${randomBytes(3).toString("hex")}`;
}

function getMetadataString(user: SupabaseUser, keys: string[]): string | null {
  const meta = user.user_metadata;
  if (!meta || typeof meta !== "object") return null;
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function isSafeAvatarUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/**
 * Finds the Prisma profile corresponding to a verified Supabase Auth user.
 */
export async function findDbUserForAuthUser(authUser: SupabaseUser): Promise<DbUserProfile | null> {
  const byId = await db.user.findUnique({
    where: { id: authUser.id },
    select: PROFILE_SELECT,
  });

  if (byId) return byId;

  // Only match legacy records by email when Supabase confirms email ownership.
  if (authUser.email && authUser.email_confirmed_at) {
    return db.user.findUnique({
      where: { email: authUser.email.toLowerCase() },
      select: PROFILE_SELECT,
    });
  }

  return null;
}

/**
 * Synchronizes a verified Supabase Auth user into the PostgreSQL database via Prisma.
 * Never accepts unverified client-supplied uid or email values.
 */
export async function syncAuthUserWithDb(
  authUser: SupabaseUser,
  overrides?: { displayName?: string | null; username?: string | null }
): Promise<{ success: true; user: DbUserProfile } | { success: false; error: string }> {
  const email = authUser.email?.trim().toLowerCase();
  if (!email) {
    return { success: false, error: "Authenticated account is missing an email address." };
  }

  const metaDisplayName = getMetadataString(authUser, ["display_name", "full_name", "name"]);
  const metaUsername = getMetadataString(authUser, ["username", "preferred_username"]);
  const metaAvatarUrl = isSafeAvatarUrl(getMetadataString(authUser, ["avatar_url", "picture"]));

  const desiredDisplayName = overrides?.displayName?.trim() || metaDisplayName || null;
  const desiredUsername = overrides?.username?.trim().toLowerCase() || metaUsername || "";

  const existing = await findDbUserForAuthUser(authUser);
  if (existing) {
    const updated = await db.user.update({
      where: { id: existing.id },
      data: {
        displayName: desiredDisplayName || existing.displayName,
        avatarUrl: metaAvatarUrl || existing.avatarUrl,
      },
      select: PROFILE_SELECT,
    });
    return { success: true, user: updated };
  }

  // Create new profile with retry on concurrent username collision (P2002)
  for (let attempt = 0; attempt < 3; attempt++) {
    const preferred = attempt === 0 ? desiredUsername : `${desiredUsername || "soul"}_${randomBytes(2).toString("hex")}`;
    const finalUsername = await generateUniqueUsername(preferred, email);
    const fallbackDisplayName = desiredDisplayName || finalUsername;

    try {
      const created = await db.user.create({
        data: {
          id: authUser.id,
          email,
          username: finalUsername,
          displayName: fallbackDisplayName,
          avatarUrl: metaAvatarUrl,
        },
        select: PROFILE_SELECT,
      });
      return { success: true, user: created };
    } catch (error) {
      if (isPrismaUniqueError(error) && attempt < 2) {
        continue;
      }
      throw error;
    }
  }

  return { success: false, error: "Unable to create your profile. Please try again." };
}

/**
 * Resolves the verified Prisma user ID for the current Supabase session, or null if signed out.
 */
export async function getCurrentDbUserId(): Promise<string | null> {
  const authUser = await getAuthenticatedUser();
  if (!authUser) return null;

  const existing = await findDbUserForAuthUser(authUser);
  if (existing) return existing.id;

  const synced = await syncAuthUserWithDb(authUser);
  return synced.success ? synced.user.id : null;
}

/**
 * Resolves the verified Prisma user ID for the current Supabase session, or throws UNAUTHORIZED.
 */
export async function requireDbUserId(): Promise<string> {
  const userId = await getCurrentDbUserId();
  if (!userId) {
    throw new Error("UNAUTHORIZED");
  }
  return userId;
}
