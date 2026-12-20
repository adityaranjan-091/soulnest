import { z } from "zod";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(USERNAME_REGEX, "Username can only contain letters, numbers, and underscores");

export const safeOptionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(""))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must be a valid http(s) link" }
  );

export function isSafeHttpUrl(raw: string | undefined | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const hashtagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((val) => val.replace(/^#+/, "").replace(/[^a-z0-9-_]/g, ""))
  .refine((val) => val.length >= 2 && val.length <= 32, {
    message: "Hashtags must be 2-32 characters",
  });

export const interestSchema = z
  .string()
  .trim()
  .min(2)
  .max(32);
