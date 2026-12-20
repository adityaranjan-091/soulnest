import { randomBytes } from "crypto";

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const suffix = randomBytes(3).toString("hex");
  return `${base || "story"}-${suffix}`;
}

export function calculateReadingTime(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 1;
  const wordCount = cleaned.split(/\s+/).length;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function extractExcerpt(markdown: string): string {
  const plainText = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return plainText.length > 200 ? `${plainText.substring(0, 197)}...` : plainText;
}

export function extractHashtagsFromText(text: string): string[] {
  const matches = text.match(/(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{1,31})\b/g) || [];
  const tags = matches
    .map((m) => m.trim().slice(1).toLowerCase())
    .filter((t) => t.length >= 2 && t.length <= 32);
  return Array.from(new Set(tags)).slice(0, 10);
}

export function formatRelativeTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
