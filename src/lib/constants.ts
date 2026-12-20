export const MOOD_OPTIONS = [
  { value: "REFLECTIVE", label: "Reflective" },
  { value: "UPLIFTING", label: "Uplifting" },
  { value: "VULNERABLE", label: "Vulnerable" },
  { value: "DEEP_DIVE", label: "Deep Dive" },
] as const;

export type MoodTagValue = (typeof MOOD_OPTIONS)[number]["value"];

export const POST_STATUS_VALUES = ["DRAFT", "SCHEDULED", "PUBLISHED"] as const;
export type PostStatusValue = (typeof POST_STATUS_VALUES)[number];

export const REACTION_TYPES = [
  "TOUCHED_SOUL",
  "MADE_ME_THINK",
  "RAINY_DAY_BOOKMARK",
] as const;
export type ReactionTypeValue = (typeof REACTION_TYPES)[number];

export const CURATED_INTERESTS = [
  "Slow Living",
  "Mindfulness",
  "Digital Gardens",
  "Technology",
  "Design",
  "Philosophy",
  "Writing",
  "Psychology",
  "Poetry",
  "Creativity",
  "Nature",
  "Books",
] as const;

export const REPORT_REASONS = [
  "Harassment or bullying",
  "Spam or self-promotion",
  "Hate speech or harmful content",
  "Misinformation",
  "Impersonation",
  "Other",
] as const;

export function formatMoodLabel(tag: string): string {
  return MOOD_OPTIONS.find((m) => m.value === tag)?.label ?? tag.replace(/_/g, " ");
}
