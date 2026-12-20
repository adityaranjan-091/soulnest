"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  BookOpen,
  Users,
  Hash,
  Sparkles,
  Clock,
  Heart,
  Loader2,
  X,
} from "lucide-react";
import { searchSanctuary } from "@/actions/search";
import { formatMoodLabel } from "@/lib/constants";

type ExploreTab = "all" | "stories" | "users" | "hashtags" | "nests";

interface ExploreResults {
  posts: Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    hashtags: string[];
    readingTime: number;
    moodTag: string;
    author: { id: string; displayName: string; username: string; avatarUrl: string | null };
    nest: { id: string; name: string; slug: string; iconUrl: string | null } | null;
    _count: { reactions: number; comments: number; highlights: number; reposts: number };
  }>;
  users: Array<{
    id: string;
    username: string;
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    interests: string[];
    _count: { followers: number; posts: number };
  }>;
  nests: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    iconUrl: string | null;
    _count: { posts: number; members: number; discussions: number };
  }>;
  hashtags: Array<{ name: string; count: number }>;
}

export function ExploreClient({
  initialQuery = "",
  initialTag = "",
  initialResults,
}: {
  initialQuery?: string;
  initialTag?: string;
  initialResults: ExploreResults;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [activeTag, setActiveTag] = useState(initialTag);
  const [tab, setTab] = useState<ExploreTab>(initialTag ? "stories" : "all");
  const [results, setResults] = useState<ExploreResults>(initialResults);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchSanctuary(query, activeTag);
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, activeTag]);

  const tabs: Array<{ id: ExploreTab; label: string; icon: typeof Search; count: number }> = [
    {
      id: "all",
      label: "All",
      icon: Search,
      count: results.posts.length + results.users.length + results.nests.length,
    },
    { id: "stories", label: "Stories", icon: BookOpen, count: results.posts.length },
    { id: "users", label: "Writers", icon: Users, count: results.users.length },
    { id: "hashtags", label: "Hashtags", icon: Hash, count: results.hashtags.length },
    { id: "nests", label: "Communities", icon: Sparkles, count: results.nests.length },
  ];

  return (
    <div className="space-y-8">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (activeTag) setActiveTag("");
          }}
          placeholder="Search stories, writers, #hashtags, or topics..."
          aria-label="Search SoulNest"
          className="w-full py-3.5 pl-12 pr-12 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-sage)]/30 focus:border-[var(--accent-sage)] shadow-xs"
        />
        {loading && (
          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-sage)] absolute right-4 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {activeTag && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Filtering by hashtag:</span>
          <button
            type="button"
            onClick={() => setActiveTag("")}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--accent-sage)] text-white font-medium cursor-pointer"
          >
            #{activeTag}
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-[var(--accent-sage)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  active ? "bg-white/20" : "bg-[var(--border-subtle)]"
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Hashtags */}
      {(tab === "all" || tab === "hashtags") && results.hashtags.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Trending Hashtags
          </h2>
          <div className="flex flex-wrap gap-2">
            {results.hashtags.map((h) => (
              <button
                key={h.name}
                type="button"
                onClick={() => {
                  setActiveTag(h.name);
                  setTab("stories");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-sage)] text-[var(--text-secondary)] hover:text-[var(--accent-sage)] cursor-pointer transition-colors"
              >
                <Hash className="w-3 h-3" />
                <span>{h.name}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{h.count}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Stories */}
      {(tab === "all" || tab === "stories") && (
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Stories
          </h2>
          {results.posts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] font-serif italic py-6">
              No stories matched your search.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {results.posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/story/${post.slug}`}
                  className="group p-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30 hover:shadow-sm transition-all block"
                >
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
                    <span>{post.author.displayName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] font-semibold uppercase text-[10px]">
                      {formatMoodLabel(post.moodTag)}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-sage)] leading-snug">
                    {post.title}
                  </h3>
                  {post.excerpt && (
                    <p className="mt-2 text-xs text-[var(--text-secondary)] line-clamp-2">
                      {post.excerpt}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-4 pt-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {post.readingTime} min
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="w-3 h-3 text-[var(--accent-terracotta)]" />
                      {post._count.reactions}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Writers */}
      {(tab === "all" || tab === "users") && (
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Writers
          </h2>
          {results.users.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] font-serif italic py-6">
              No writers matched your search.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {results.users.map((u) => (
                <Link
                  key={u.id}
                  href={`/u/${u.username}`}
                  className="p-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30 transition-all flex items-start gap-3.5"
                >
                  {u.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={u.avatarUrl}
                      alt={u.displayName}
                      className="w-11 h-11 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center font-semibold shrink-0">
                      {u.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-serif font-semibold text-[var(--text-primary)] truncate">
                      {u.displayName}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">@{u.username}</p>
                    {u.bio && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1">
                        {u.bio}
                      </p>
                    )}
                    <p className="text-[11px] text-[var(--text-muted)] mt-2">
                      {u._count.followers} followers • {u._count.posts} stories
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Communities */}
      {(tab === "all" || tab === "nests") && (
        <section className="space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Communities
          </h2>
          {results.nests.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] font-serif italic py-6">
              No communities matched your search.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {results.nests.map((n) => (
                <Link
                  key={n.id}
                  href={`/nests/${n.slug}`}
                  className="p-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30 transition-all block"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{n.iconUrl || "🌿"}</span>
                    <div>
                      <h3 className="font-serif font-semibold text-[var(--text-primary)]">
                        {n.name}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {n._count.members} members • {n._count.posts} stories •{" "}
                        {n._count.discussions} discussions
                      </p>
                    </div>
                  </div>
                  {n.description && (
                    <p className="text-xs text-[var(--text-secondary)] mt-3 line-clamp-2">
                      {n.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
