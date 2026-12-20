"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Feather,
  Clock,
  Send,
  Eye,
  FileText,
  Columns2,
  AlertCircle,
  Loader2,
  Lock,
  Bold,
  Italic,
  Heading2,
  Heading3,
  Quote,
  List,
  ListOrdered,
  Code,
  FileCode2,
  Link2,
  ImagePlus,
  Minus,
  CalendarClock,
  Hash,
  X,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createPostAction } from "@/actions/posts";
import { MOOD_OPTIONS, type MoodTagValue } from "@/lib/constants";
import { MarkdownRenderer } from "@/components/story/MarkdownRenderer";

interface NestOption {
  id: string;
  name: string;
  slug: string;
  iconUrl?: string | null;
}

interface InitialPostData {
  id: string;
  title: string;
  contentHtml: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  hashtags: string[];
  moodTag: string;
  nestId: string | null;
  status: string;
  scheduledFor: Date | string | null;
}

interface StoryEditorProps {
  nests: NestOption[];
  initialPost?: InitialPostData | null;
}

type EditorMode = "write" | "split" | "preview";

const AUTOSAVE_STORAGE_KEY = "soulnest_draft_backup";

function toDatetimeLocalValue(input: Date | string | null | undefined): string {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StoryEditor({ nests, initialPost = null }: StoryEditorProps) {
  const router = useRouter();
  const { user, dbUser, loading } = useAuth();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [postId, setPostId] = useState<string | undefined>(initialPost?.id);
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [content, setContent] = useState(initialPost?.contentHtml ?? "");
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? "");
  const [coverImageUrl, setCoverImageUrl] = useState(initialPost?.coverImageUrl ?? "");
  const [moodTag, setMoodTag] = useState<MoodTagValue>(
    (initialPost?.moodTag as MoodTagValue) || "REFLECTIVE"
  );
  const [nestId, setNestId] = useState<string>(
    initialPost?.nestId ?? nests[0]?.id ?? ""
  );
  const [hashtags, setHashtags] = useState<string[]>(initialPost?.hashtags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [scheduledFor, setScheduledFor] = useState(
    toDatetimeLocalValue(initialPost?.scheduledFor)
  );
  const [showScheduler, setShowScheduler] = useState(Boolean(initialPost?.scheduledFor));
  const [mode, setMode] = useState<EditorMode>("write");
  const [codeLang, setCodeLang] = useState("typescript");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [restorableDraft, setRestorableDraft] = useState<Partial<{
    title: string;
    content: string;
    excerpt: string;
    coverImageUrl: string;
    moodTag: MoodTagValue;
    nestId: string;
    hashtags: string[];
  }> | null>(null);
  const lastSavedSnapshotRef = useRef<string>(
    JSON.stringify({
      title: initialPost?.title ?? "",
      content: initialPost?.contentHtml ?? "",
      excerpt: initialPost?.excerpt ?? "",
      coverImageUrl: initialPost?.coverImageUrl ?? "",
      moodTag: initialPost?.moodTag ?? "REFLECTIVE",
      nestId: initialPost?.nestId ?? nests[0]?.id ?? "",
      hashtags: initialPost?.hashtags ?? [],
    })
  );

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  // Persist local backup for safety
  useEffect(() => {
    if (initialPost) return;
    if (!title && !content) return;
    try {
      localStorage.setItem(
        AUTOSAVE_STORAGE_KEY,
        JSON.stringify({ title, content, excerpt, coverImageUrl, moodTag, nestId, hashtags })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [initialPost, title, content, excerpt, coverImageUrl, moodTag, nestId, hashtags]);

  // Check local backup when starting fresh
  useEffect(() => {
    if (initialPost) return;
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<{
          title: string;
          content: string;
          excerpt: string;
          coverImageUrl: string;
          moodTag: MoodTagValue;
          nestId: string;
          hashtags: string[];
        }>;
        if (saved.title || saved.content) {
          setRestorableDraft(saved);
        }
      } catch {
        // Ignore malformed JSON
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initialPost]);

  const applyRestoredDraft = () => {
    if (!restorableDraft) return;
    setTitle(restorableDraft.title || "");
    setContent(restorableDraft.content || "");
    setExcerpt(restorableDraft.excerpt || "");
    setCoverImageUrl(restorableDraft.coverImageUrl || "");
    if (restorableDraft.moodTag) setMoodTag(restorableDraft.moodTag);
    if (restorableDraft.nestId) setNestId(restorableDraft.nestId);
    if (Array.isArray(restorableDraft.hashtags)) setHashtags(restorableDraft.hashtags);
    setRestorableDraft(null);
    setAutosaveStatus("Restored local draft");
  };

  // Debounced DB autosave (only for drafts / new stories)
  const performAutosave = useCallback(async () => {
    if (!user || !dbUser) return;
    if (initialPost?.status === "PUBLISHED") return;
    if (title.trim().length < 3 || content.trim().length < 10) return;

    const snapshot = JSON.stringify({
      title,
      content,
      excerpt,
      coverImageUrl,
      moodTag,
      nestId,
      hashtags,
    });
    if (snapshot === lastSavedSnapshotRef.current) return;

    setAutosaveStatus("Saving...");
    const result = await createPostAction({
      id: postId,
      title: title.trim(),
      content: content.trim(),
      excerpt: excerpt.trim() || undefined,
      coverImageUrl: coverImageUrl.trim() || undefined,
      hashtags,
      moodTag,
      nestId: nestId || undefined,
      status: "DRAFT",
      isAutosave: true,
    });

    if (result.success && result.post) {
      setPostId(result.post.id);
      lastSavedSnapshotRef.current = snapshot;
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setAutosaveStatus(`Autosaved at ${time}`);
    } else {
      setAutosaveStatus("Draft saved locally");
    }
  }, [user, dbUser, initialPost?.status, title, content, excerpt, coverImageUrl, moodTag, nestId, hashtags, postId]);

  useEffect(() => {
    if (!user || !dbUser) return;
    if (title.trim().length < 3 || content.trim().length < 10) return;
    const timer = setTimeout(() => {
      void performAutosave();
    }, 3500);
    return () => clearTimeout(timer);
  }, [user, dbUser, title, content, excerpt, coverImageUrl, moodTag, nestId, hashtags, performAutosave]);

  const insertFormatting = (prefix: string, suffix = "", placeholder = "text") => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = `${content.slice(0, start)}${prefix}${selected}${suffix}${content.slice(end)}`;
    setContent(next);

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const addHashtag = (raw: string) => {
    const clean = raw.trim().toLowerCase().replace(/^#+/, "").replace(/[^a-z0-9-_]/g, "");
    if (clean.length < 2 || clean.length > 32) return;
    if (!hashtags.includes(clean) && hashtags.length < 10) {
      setHashtags((prev) => [...prev, clean]);
    }
    setTagInput("");
  };

  const handleSave = async (status: "DRAFT" | "SCHEDULED" | "PUBLISHED") => {
    if (!user || !dbUser) {
      setErrorMessage("Please sign in to save or publish your story.");
      return;
    }

    if (title.trim().length < 3) {
      setErrorMessage("Every story deserves a title (at least 3 characters).");
      return;
    }

    if (content.trim().length < 10) {
      setErrorMessage("Please write a bit more before saving (at least 10 characters).");
      return;
    }

    let isoSchedule: string | null = null;
    if (status === "SCHEDULED") {
      if (!scheduledFor) {
        setErrorMessage("Choose a date and time to schedule your story.");
        return;
      }
      const d = new Date(scheduledFor);
      if (Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) {
        setErrorMessage("Scheduled time must be in the future.");
        return;
      }
      isoSchedule = d.toISOString();
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const result = await createPostAction({
      id: postId,
      title: title.trim(),
      content: content.trim(),
      excerpt: excerpt.trim() || undefined,
      coverImageUrl: coverImageUrl.trim() || undefined,
      hashtags,
      moodTag,
      nestId: nestId || undefined,
      status,
      scheduledFor: isoSchedule,
    });

    setIsSubmitting(false);

    if (!result.success || !result.post) {
      setErrorMessage(result.error || "Failed to save your story.");
      return;
    }

    try {
      localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    } catch {
      // ignore
    }

    if (status === "PUBLISHED") {
      router.push(`/story/${result.post.slug}`);
    } else {
      router.push("/soulbook?tab=my-stories");
    }
  };

  if (!loading && !user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] border border-[var(--border-subtle)] text-[var(--accent-sage)] mx-auto flex items-center justify-center mb-5">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
          Enter the Sanctuary to Write
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
          Craft rich essays with Markdown, images, code blocks, autosave drafts, and scheduled publishing.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/login?next=/write"
            className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] shadow-xs"
          >
            Sign In
          </Link>
          <Link
            href="/register?next=/write"
            className="px-5 py-2.5 rounded-full text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
          >
            Create an Account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)] mb-6">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
            <Feather className="w-4 h-4 text-[var(--accent-sage)]" />
            {postId ? "Editing Story" : "Writing Sanctuary"}
          </span>
          <span>•</span>
          <span>{wordCount} words</span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {readingTime} min read
          </span>
          {autosaveStatus && (
            <>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-[var(--accent-sage)]">
                <CheckCircle2 className="w-3 h-3" />
                {autosaveStatus}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center p-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
            {[
              { id: "write" as const, icon: FileText, label: "Write" },
              { id: "split" as const, icon: Columns2, label: "Split" },
              { id: "preview" as const, icon: Eye, label: "Preview" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    mode === item.id
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setShowScheduler((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              showScheduler
                ? "border-[var(--accent-sage)] bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSave("DRAFT")}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            Save Draft
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSave("PUBLISHED")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Publish</span>
          </button>
        </div>
      </div>

      {/* Scheduler Drawer */}
      {showScheduler && (
        <div className="mb-6 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <CalendarClock className="w-4 h-4 text-[var(--accent-sage)]" />
            <span>Schedule publishing for a future date and time:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              aria-label="Scheduled publish date and time"
              className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              disabled={isSubmitting || !scheduledFor}
              onClick={() => void handleSave("SCHEDULED")}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent-terracotta)] text-white hover:bg-[var(--accent-terracotta-hover)] cursor-pointer disabled:opacity-50"
            >
              Schedule Story
            </button>
          </div>
        </div>
      )}

      {restorableDraft && (
        <div className="mb-6 p-3.5 rounded-2xl border border-[var(--accent-sage)]/30 bg-[var(--accent-sage-subtle)]/50 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[var(--text-primary)]">
            Found an unsaved local draft{restorableDraft.title ? `: "${restorableDraft.title}"` : ""}.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyRestoredDraft}
              className="px-3 py-1 rounded-full bg-[var(--accent-sage)] text-white font-semibold cursor-pointer"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => {
                setRestorableDraft(null);
                try {
                  localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
                } catch {
                  // ignore
                }
              }}
              className="px-3 py-1 rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl bg-[var(--accent-terracotta-subtle)] p-4 text-xs text-[var(--text-primary)] border border-[var(--accent-terracotta)]/25"
        >
          <AlertCircle className="w-4 h-4 text-[var(--accent-terracotta)] shrink-0 mt-0.5" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Title */}
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title of your story..."
        aria-label="Story title"
        className="w-full font-serif text-3xl sm:text-4xl font-semibold bg-transparent border-none placeholder-[var(--text-muted)] focus:outline-none text-[var(--text-primary)] mb-5"
      />

      {/* Metadata Controls */}
      <div className="flex flex-wrap items-center gap-4 py-3 border-y border-[var(--border-subtle)] text-xs mb-5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[var(--text-muted)] font-medium mr-1">Mood:</span>
          {MOOD_OPTIONS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMoodTag(m.value)}
              className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer ${
                moodTag === m.value
                  ? "bg-[var(--accent-sage)] text-white shadow-xs"
                  : "bg-[var(--bg-secondary)]/60 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {nests.length > 0 && (
          <div className="flex items-center gap-2 ml-auto">
            <label htmlFor="nest-select" className="text-[var(--text-muted)] font-medium">
              Community:
            </label>
            <select
              id="nest-select"
              value={nestId}
              onChange={(e) => setNestId(e.target.value)}
              className="px-3 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-xs text-[var(--text-primary)] focus:outline-none"
            >
              {nests.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.iconUrl} {n.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Cover, Excerpt & Hashtags */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
        <input
          type="url"
          value={coverImageUrl}
          onChange={(e) => setCoverImageUrl(e.target.value)}
          placeholder="Cover image URL (https://...)"
          aria-label="Cover image URL"
          className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-sage)]"
        />
        <input
          type="text"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Short excerpt or hook (optional)"
          aria-label="Story excerpt"
          className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-sage)]"
        />
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30">
          <Hash className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addHashtag(tagInput);
              }
            }}
            placeholder="Add hashtag & Enter"
            aria-label="Add hashtag"
            className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
          />
        </div>
      </div>

      {hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-5">
          {hashtags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] font-medium"
            >
              #{tag}
              <button
                type="button"
                onClick={() => setHashtags((prev) => prev.filter((t) => t !== tag))}
                aria-label={`Remove ${tag}`}
                className="hover:text-[var(--accent-terracotta)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Rich Markdown Toolbar */}
      {mode !== "preview" && (
        <div className="flex flex-wrap items-center gap-1 p-2 mb-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] sticky top-[4.25rem] z-20">
          {[
            { icon: Heading2, label: "Heading 2", prefix: "\n## ", suffix: "\n", placeholder: "Section heading" },
            { icon: Heading3, label: "Heading 3", prefix: "\n### ", suffix: "\n", placeholder: "Subheading" },
            { icon: Bold, label: "Bold", prefix: "**", suffix: "**", placeholder: "bold text" },
            { icon: Italic, label: "Italic", prefix: "*", suffix: "*", placeholder: "italic text" },
            { icon: Quote, label: "Quote", prefix: "\n> ", suffix: "\n", placeholder: "A reflective quote" },
            { icon: List, label: "Bullet list", prefix: "\n- ", suffix: "\n", placeholder: "List item" },
            { icon: ListOrdered, label: "Numbered list", prefix: "\n1. ", suffix: "\n", placeholder: "First item" },
            { icon: Code, label: "Inline code", prefix: "`", suffix: "`", placeholder: "code" },
            { icon: Link2, label: "Link", prefix: "[", suffix: "](https://example.com)", placeholder: "link label" },
            { icon: ImagePlus, label: "Image", prefix: "\n![", suffix: "](https://images.unsplash.com/...)\n", placeholder: "Image caption" },
            { icon: Minus, label: "Divider", prefix: "\n\n---\n\n", suffix: "", placeholder: "" },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={() => insertFormatting(btn.prefix, btn.suffix, btn.placeholder)}
                title={btn.label}
                aria-label={btn.label}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-[var(--border-subtle)]">
            <select
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              aria-label="Code block language"
              className="text-[11px] px-2 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
            >
              {["typescript", "javascript", "python", "sql", "bash", "json", "html", "css"].map(
                (lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                )
              )}
            </select>
            <button
              type="button"
              onClick={() =>
                insertFormatting(`\n\`\`\`${codeLang}\n`, "\n\`\`\`\n", "// Your code here")
              }
              title="Insert code block"
              aria-label="Insert code block"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <FileCode2 className="w-4 h-4" />
              <span className="hidden sm:inline">Code Block</span>
            </button>
          </div>
        </div>
      )}

      {/* Editor / Split / Preview Panes */}
      <div
        className={`grid gap-6 ${
          mode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {mode !== "preview" && (
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-5">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={20}
              aria-label="Story markdown body"
              placeholder="Write in Markdown or use the toolbar above. Use #tags, ```code blocks```, > quotes, and ![alt](url) images..."
              className="w-full font-serif text-base sm:text-lg leading-relaxed bg-transparent border-none placeholder-[var(--text-muted)] focus:outline-none text-[var(--text-primary)] resize-y min-h-[420px]"
            />
          </div>
        )}

        {mode !== "write" && (
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 min-h-[420px]">
            {coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverImageUrl}
                alt={title || "Cover preview"}
                className="w-full max-h-72 object-cover rounded-2xl mb-6 border border-[var(--border-subtle)]"
              />
            )}
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mb-4">
              {title || "Untitled Story"}
            </h2>
            {content.trim() ? (
              <MarkdownRenderer content={content} />
            ) : (
              <p className="font-serif italic text-[var(--text-muted)]">
                Switch to Write or Split mode to see your live preview.
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
