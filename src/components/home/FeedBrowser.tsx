"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Users,
  Flame,
  Heart,
  MessageSquare,
  Repeat2,
  Clock,
  ArrowRight,
  Loader2,
  Hash,
} from "lucide-react";
import type { MoodTag } from "@prisma/client";
import { getPersonalizedFeed, type FeedMode, type FeedStoryItem } from "@/actions/feed";
import { MOOD_OPTIONS, formatMoodLabel } from "@/lib/constants";

interface FeedBrowserProps {
  initialStories: FeedStoryItem[];
  initialMode?: FeedMode;
}

export function FeedBrowser({ initialStories, initialMode = "recommended" }: FeedBrowserProps) {
  const [mode, setMode] = useState<FeedMode>(initialMode);
  const [selectedMood, setSelectedMood] = useState<MoodTag | "">("");
  const [stories, setStories] = useState<FeedStoryItem[]>(initialStories);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadFeed = async (nextMode: FeedMode, nextMood: MoodTag | "") => {
    setMode(nextMode);
    setSelectedMood(nextMood);
    setLoading(true);
    try {
      const res = await getPersonalizedFeed(nextMode, nextMood || undefined);
      setStories(res.stories);
      setRequiresAuth(res.requiresAuth);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="featured" className="space-y-6">
      {/* Feed Mode Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div role="tablist" aria-label="Feed tabs" className="flex items-center gap-2 overflow-x-auto">
          {[
            { id: "recommended" as const, label: "Recommended", icon: Sparkles },
            { id: "following" as const, label: "Following", icon: Users },
            { id: "trending" as const, label: "Trending", icon: Flame },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => void loadFeed(tab.id, selectedMood)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[var(--accent-sage)] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mood filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => void loadFeed(mode, "")}
            className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
              selectedMood === ""
                ? "bg-[var(--bg-card)] border border-[var(--border-strong)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-secondary)]"
            }`}
          >
            All Moods
          </button>
          {MOOD_OPTIONS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => void loadFeed(mode, m.value as MoodTag)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                selectedMood === m.value
                  ? "bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/30"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-secondary)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stories List */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-[var(--accent-sage)]">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : requiresAuth ? (
        <div className="text-center py-16 px-4 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
          <Users className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
          <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            Your Following feed awaits
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-sm mx-auto">
            Sign in with your email to follow thoughtful writers and read their newest essays here.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
          >
            Sign In
          </Link>
        </div>
      ) : stories.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
          <Sparkles className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
          <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            {mode === "following" ? "No stories from followed writers yet" : "No stories match this filter"}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-sm mx-auto">
            {mode === "following"
              ? "Explore the sanctuary to discover writers and communities you resonate with."
              : "Try clearing the mood filter or browse all stories."}
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
          >
            Explore Writers &amp; Topics
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {stories.map((story) => (
            <article
              key={story.id}
              className="group p-6 sm:p-8 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-sage)]/30 shadow-xs hover:shadow-md transition-all duration-300"
            >
              {/* Meta Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)] mb-4">
                <div className="flex items-center gap-2.5">
                  <Link href={`/u/${story.author.username}`} className="flex items-center gap-2 hover:text-[var(--accent-sage)]">
                    {story.author.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={story.author.avatarUrl}
                        alt={story.author.displayName}
                        className="w-7 h-7 rounded-full object-cover border border-[var(--border-subtle)]"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center text-xs font-semibold">
                        {story.author.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="font-medium text-[var(--text-secondary)]">
                      {story.author.displayName}
                    </span>
                  </Link>
                  {story.nest && (
                    <>
                      <span>•</span>
                      <Link
                        href={`/nests/${story.nest.slug}`}
                        className="px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--accent-sage)] text-[11px]"
                      >
                        {story.nest.name}
                      </Link>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]">
                    {formatMoodLabel(story.moodTag)}
                  </span>
                  <span className="flex items-center gap-1 font-sans text-[11px]">
                    <Clock className="w-3 h-3" />
                    {story.readingTime} min
                  </span>
                </div>
              </div>

              <Link href={`/story/${story.slug}`} className="block">
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-sage)] transition-colors mb-3 leading-snug">
                  {story.title}
                </h3>
                {story.excerpt && (
                  <p className="font-serif text-[15px] sm:text-base text-[var(--text-secondary)] leading-relaxed mb-4 line-clamp-3">
                    {story.excerpt}
                  </p>
                )}
              </Link>

              {story.hashtags && story.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {story.hashtags.slice(0, 4).map((tag) => (
                    <Link
                      key={tag}
                      href={`/explore?tag=${encodeURIComponent(tag)}`}
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--accent-sage)]"
                    >
                      <Hash className="w-2.5 h-2.5" />
                      {tag}
                    </Link>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                  <span className="flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                    {story._count.reactions}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
                    {story._count.comments}
                  </span>
                  <span className="flex items-center gap-1">
                    <Repeat2 className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                    {story._count.reposts}
                  </span>
                </div>

                <Link
                  href={`/story/${story.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-sage)] group-hover:translate-x-0.5 transition-transform"
                >
                  <span>Read Story</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
