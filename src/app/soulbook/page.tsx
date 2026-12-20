"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookMarked,
  Highlighter,
  Feather,
  Clock,
  Trash2,
  Lock,
  ArrowRight,
  Loader2,
  PenLine,
  FolderOpen,
  Plus,
  CalendarClock,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { SoulNestLogo } from "@/components/brand/SoulNestLogo";
import { getUserBookmarks } from "@/actions/reactions";
import { getUserHighlights, deleteHighlightAction } from "@/actions/highlights";
import { deletePostAction, getUserStories } from "@/actions/posts";
import {
  createCollectionAction,
  deleteCollectionAction,
  getUserCollections,
  togglePostInCollectionAction,
} from "@/actions/collections";

type SoulbookTab = "bookmarks" | "collections" | "highlights" | "my-stories";

interface SavedPost {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  readingTime: number;
  moodTag: string;
  author: {
    displayName: string;
    username: string;
  };
  nest?: {
    name: string;
    slug: string;
  } | null;
}

interface CollectionRow {
  id: string;
  name: string;
  description: string | null;
  items: Array<{
    id: string;
    post: SavedPost;
  }>;
}

interface SavedHighlight {
  id: string;
  text: string;
  note?: string | null;
  createdAt: Date | string;
  post: {
    id: string;
    title: string;
    slug: string;
    author: {
      displayName: string;
      username: string;
    };
  };
}

interface MyStory {
  id: string;
  title: string;
  slug: string;
  status: string;
  readingTime: number;
  moodTag: string;
  scheduledFor?: Date | string | null;
  createdAt: Date | string;
  nest?: {
    name: string;
  } | null;
}

export default function SoulbookPage() {
  const { user, dbUser, loading, profileError, refreshProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<SoulbookTab>("bookmarks");
  const [bookmarks, setBookmarks] = useState<SavedPost[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [highlights, setHighlights] = useState<SavedHighlight[]>([]);
  const [myStories, setMyStories] = useState<MyStory[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");
  const [colBusy, setColBusy] = useState(false);

  useEffect(() => {
    if (!dbUser) return;

    let cancelled = false;

    async function loadData() {
      setIsLoadingData(true);
      try {
        const [savedB, savedC, savedH, stories] = await Promise.all([
          getUserBookmarks(),
          getUserCollections(),
          getUserHighlights(),
          getUserStories(),
        ]);
        if (!cancelled) {
          setBookmarks(savedB as SavedPost[]);
          setCollections(savedC as CollectionRow[]);
          setHighlights(savedH as SavedHighlight[]);
          setMyStories(stories as MyStory[]);
        }
      } catch (err) {
        console.error("Failed to load soulbook data:", err);
      } finally {
        if (!cancelled) {
          setIsLoadingData(false);
        }
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [dbUser]);

  const handleDeleteHighlight = async (highlightId: string) => {
    if (!dbUser) return;
    const res = await deleteHighlightAction(highlightId);
    if (res.success) {
      setHighlights((prev) => prev.filter((h) => h.id !== highlightId));
    }
  };

  const handleDeleteStory = async (postId: string) => {
    const res = await deletePostAction(postId);
    if (res.success) {
      setMyStories((prev) => prev.filter((s) => s.id !== postId));
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    setColBusy(true);
    const res = await createCollectionAction({
      name: newColName.trim(),
      description: newColDesc.trim() || null,
    });
    setColBusy(false);
    if (res.success && res.collection) {
      setCollections((prev) => [res.collection as CollectionRow, ...prev]);
      setNewColName("");
      setNewColDesc("");
    }
  };

  const handleDeleteCollection = async (collectionId: string) => {
    const res = await deleteCollectionAction(collectionId);
    if (res.success) {
      setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    }
  };

  const handleToggleInCollection = async (collectionId: string, post: SavedPost) => {
    const res = await togglePostInCollectionAction(collectionId, post.id);
    if (res.success) {
      setCollections((prev) =>
        prev.map((c) => {
          if (c.id !== collectionId) return c;
          if (res.saved) {
            return { ...c, items: [{ id: `${collectionId}-${post.id}`, post }, ...c.items] };
          }
          return { ...c, items: c.items.filter((item) => item.post.id !== post.id) };
        })
      );
    }
  };

  if (!loading && !user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] border border-[var(--border-subtle)] text-[var(--accent-sage)] mx-auto flex items-center justify-center mb-5">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
          Open Your Personal Soulbook
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
          Organize bookmarks into collections, review saved highlights, and manage drafts and scheduled essays.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/login?next=/soulbook"
            className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)]"
          >
            Sign In
          </Link>
          <Link
            href="/register?next=/soulbook"
            className="px-5 py-2.5 rounded-full text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
          >
            Create an Account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="text-center sm:text-left mb-10">
        <div className="flex items-center justify-center sm:justify-start gap-2.5 mb-3">
          <SoulNestLogo className="w-8 h-8 rounded-xl shadow-xs" />
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-sage)] uppercase tracking-wider">
            <BookMarked className="w-3.5 h-3.5" />
            <span>Personal Sanctuary</span>
          </div>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[var(--text-primary)]">
          {dbUser?.displayName || "My"} Soulbook
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
          Bookmarks, curated collections, saved passages, drafts, and scheduled essays.
        </p>
      </div>

      {/* Tabs */}
      <div role="tablist" className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-8 overflow-x-auto">
        {[
          { id: "bookmarks" as const, label: "Saved", count: bookmarks.length, icon: BookMarked },
          { id: "collections" as const, label: "Collections", count: collections.length, icon: FolderOpen },
          { id: "highlights" as const, label: "Highlights", count: highlights.length, icon: Highlighter },
          { id: "my-stories" as const, label: "My Stories", count: myStories.length, icon: Feather },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-[var(--accent-sage)] text-white shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  isActive ? "bg-white/20" : "bg-[var(--border-subtle)]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {!loading && user && !dbUser && profileError ? (
        <div className="text-center py-16 px-4 rounded-3xl border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-subtle)]/40">
          <p className="text-sm text-[var(--text-primary)]">{profileError}</p>
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="mt-4 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : loading || (dbUser && isLoadingData) ? (
        <div className="flex items-center justify-center py-20 text-[var(--accent-sage)]">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      ) : (
        <>
          {activeTab === "bookmarks" && (
            <div className="space-y-4">
              {bookmarks.length === 0 ? (
                <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
                  <BookMarked className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    No saved stories yet
                  </h3>
                  <Link
                    href="/"
                    className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
                  >
                    <span>Explore Stories</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ) : (
                bookmarks.map((story) => (
                  <div
                    key={story.id}
                    className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{story.author.displayName}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {story.readingTime} min
                      </span>
                    </div>
                    <Link
                      href={`/story/${story.slug}`}
                      className="font-serif text-xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent-sage)] block"
                    >
                      {story.title}
                    </Link>
                    {story.excerpt && (
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2">
                        {story.excerpt}
                      </p>
                    )}
                    {collections.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                        <span className="text-[10px] text-[var(--text-muted)] mr-1">Collections:</span>
                        {collections.map((c) => {
                          const inCol = c.items.some((item) => item.post.id === story.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => void handleToggleInCollection(c.id, story)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer border ${
                                inCol
                                  ? "bg-[var(--accent-sage-subtle)] border-[var(--accent-sage)]/40 text-[var(--accent-sage)]"
                                  : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-secondary)]"
                              }`}
                            >
                              {inCol ? "✓ " : "+ "}
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "collections" && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleCreateCollection(e)}
                className="p-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="New collection name (e.g. Sunday Reads)"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-xs"
                />
                <input
                  type="text"
                  value={newColDesc}
                  onChange={(e) => setNewColDesc(e.target.value)}
                  placeholder="Short note (optional)"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-xs"
                />
                <button
                  type="submit"
                  disabled={colBusy}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Create
                </button>
              </form>

              {collections.length === 0 ? (
                <div className="text-center py-14 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
                  <FolderOpen className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
                  <p className="text-sm text-[var(--text-secondary)]">
                    Create collections to organize your saved stories by theme or mood.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {collections.map((c) => (
                    <div
                      key={c.id}
                      className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                            {c.name}
                          </h3>
                          {c.description && (
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                              {c.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCollection(c.id)}
                          aria-label={`Delete ${c.name}`}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {c.items.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] italic">
                          No stories added yet. Save articles from any story page or your Saved tab.
                        </p>
                      ) : (
                        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                          {c.items.map(({ post }) => (
                            <div
                              key={post.id}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <Link
                                href={`/story/${post.slug}`}
                                className="font-serif text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-sage)] truncate"
                              >
                                {post.title}{" "}
                                <span className="font-sans text-[11px] text-[var(--text-muted)]">
                                  by {post.author.displayName}
                                </span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => void handleToggleInCollection(c.id, post)}
                                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer shrink-0"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "highlights" && (
            <div className="space-y-4">
              {highlights.length === 0 ? (
                <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
                  <Highlighter className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    No passages highlighted yet
                  </h3>
                </div>
              ) : (
                highlights.map((highlight) => (
                  <div
                    key={highlight.id}
                    className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80"
                  >
                    <blockquote className="font-serif text-base sm:text-lg italic text-[var(--text-primary)] border-l-2 border-[var(--accent-amber)] pl-4 leading-relaxed">
                      &ldquo;{highlight.text}&rdquo;
                    </blockquote>
                    <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border-subtle)]">
                      <Link
                        href={`/story/${highlight.post.slug}`}
                        className="hover:text-[var(--accent-sage)] font-medium"
                      >
                        From {highlight.post.title} by {highlight.post.author.displayName}
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleDeleteHighlight(highlight.id)}
                        className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                        aria-label="Remove highlight"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "my-stories" && (
            <div className="space-y-4">
              <div className="flex justify-end mb-2">
                <Link
                  href="/write"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Write New Story</span>
                </Link>
              </div>

              {myStories.length === 0 ? (
                <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
                  <Feather className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    You haven&apos;t planted a story yet
                  </h3>
                </div>
              ) : (
                myStories.map((story) => (
                  <div
                    key={story.id}
                    className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            story.status === "PUBLISHED"
                              ? "bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]"
                              : story.status === "SCHEDULED"
                                ? "bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]"
                                : "bg-[var(--bg-secondary)] text-[var(--text-muted)]"
                          }`}
                        >
                          {story.status}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {story.readingTime} min read
                        </span>
                        {story.status === "SCHEDULED" && story.scheduledFor && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-amber)]">
                            <CalendarClock className="w-3 h-3" />
                            {new Date(story.scheduledFor).toLocaleString()}
                          </span>
                        )}
                      </div>
                      <Link
                        href={story.status === "PUBLISHED" ? `/story/${story.slug}` : `/write?id=${story.id}`}
                        className="font-serif text-lg font-semibold text-[var(--text-primary)] hover:text-[var(--accent-sage)] block truncate"
                      >
                        {story.title}
                      </Link>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/write?id=${story.id}`}
                        className="px-3 py-1.5 rounded-full border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleDeleteStory(story.id)}
                        aria-label="Delete story"
                        className="p-2 rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
