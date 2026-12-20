"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Users,
  BookOpen,
  MessageSquare,
  Clock,
  Heart,
  PenLine,
  Send,
  Reply,
  Trash2,
  Loader2,
  Feather,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  createNestDiscussionAction,
  deleteNestDiscussionAction,
  toggleJoinNestAction,
} from "@/actions/nests";
import { formatMoodLabel } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/utils/content";

interface DiscussionAuthor {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
}

interface DiscussionItem {
  id: string;
  title: string | null;
  body: string;
  createdAt: Date | string;
  author: DiscussionAuthor;
  replies: Array<{
    id: string;
    body: string;
    createdAt: Date | string;
    author: DiscussionAuthor;
  }>;
}

interface NestPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  readingTime: number;
  moodTag: string;
  author: DiscussionAuthor;
  _count: { reactions: number; comments: number; highlights: number; reposts: number };
}

interface NestCommunityClientProps {
  nest: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    iconUrl: string | null;
    isMember: boolean;
    _count: { members: number };
    posts: NestPost[];
    discussions: DiscussionItem[];
  };
}

export function NestCommunityClient({ nest }: NestCommunityClientProps) {
  const { user, dbUser } = useAuth();
  const [tab, setTab] = useState<"stories" | "discussions">("stories");
  const [joined, setJoined] = useState(nest.isMember);
  const [memberCount, setMemberCount] = useState(nest._count.members);
  const [discussions, setDiscussions] = useState<DiscussionItem[]>(nest.discussions);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggleJoin = async () => {
    setErrorMsg(null);
    if (!user) {
      setErrorMsg("Please sign in to join this community.");
      return;
    }
    setBusy(true);
    const res = await toggleJoinNestAction(nest.id);
    setBusy(false);
    if (res.success) {
      setJoined(Boolean(res.joined));
      setMemberCount((c) => Math.max(0, c + (res.joined ? 1 : -1)));
    } else {
      setErrorMsg(res.error || "Unable to update membership.");
    }
  };

  const handleCreateDiscussion = async (parentId?: string) => {
    setErrorMsg(null);
    if (!user) {
      setErrorMsg("Please sign in to start a discussion.");
      return;
    }
    const text = parentId ? replyBody.trim() : body.trim();
    if (text.length < 3) {
      setErrorMsg("Please write a bit more before posting.");
      return;
    }

    setBusy(true);
    const res = await createNestDiscussionAction({
      nestId: nest.id,
      title: parentId ? null : title.trim() || null,
      body: text,
      parentId: parentId || null,
    });
    setBusy(false);

    if (!res.success || !res.discussion) {
      setErrorMsg(res.error || "Unable to post message.");
      return;
    }

    if (parentId) {
      setDiscussions((prev) =>
        prev.map((d) =>
          d.id === parentId
            ? { ...d, replies: [...d.replies, res.discussion!] }
            : d
        )
      );
      setReplyingTo(null);
      setReplyBody("");
    } else {
      setDiscussions((prev) => [res.discussion!, ...prev]);
      setTitle("");
      setBody("");
    }
  };

  const handleDelete = async (id: string, parentId?: string) => {
    const res = await deleteNestDiscussionAction(id);
    if (!res.success) return;
    if (parentId) {
      setDiscussions((prev) =>
        prev.map((d) =>
          d.id === parentId ? { ...d, replies: d.replies.filter((r) => r.id !== id) } : d
        )
      );
    } else {
      setDiscussions((prev) => prev.filter((d) => d.id !== id));
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner */}
      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 p-6 sm:p-10 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-3xl">
              {nest.iconUrl || "🌿"}
            </div>
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
                {nest.name}
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-1 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> {memberCount} members
                </span>
                <span>•</span>
                <span>{nest.posts.length} stories</span>
                <span>•</span>
                <span>{discussions.length} discussions</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleJoin()}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                joined
                  ? "border border-[var(--border-strong)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)]"
              }`}
            >
              {joined ? "Joined" : "Join Community"}
            </button>
            <Link
              href="/write"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Write Story</span>
            </Link>
          </div>
        </div>

        {nest.description && (
          <p className="mt-6 text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-4">
            {nest.description}
          </p>
        )}

        {errorMsg && <p className="mt-3 text-xs text-[var(--accent-terracotta)]">{errorMsg}</p>}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
        <button
          type="button"
          onClick={() => setTab("stories")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            tab === "stories"
              ? "bg-[var(--accent-sage)] text-white"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Stories ({nest.posts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("discussions")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            tab === "discussions"
              ? "bg-[var(--accent-sage)] text-white"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Discussions ({discussions.length})</span>
        </button>
      </div>

      {/* Stories Tab */}
      {tab === "stories" && (
        <div className="space-y-4">
          {nest.posts.length === 0 ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
              <Feather className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
              <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                The nest is quiet for now
              </p>
              <Link
                href="/write"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
              >
                <PenLine className="w-3.5 h-3.5" /> Plant the first story
              </Link>
            </div>
          ) : (
            nest.posts.map((post) => (
              <Link
                key={post.id}
                href={`/story/${post.slug}`}
                className="block p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30 transition-all"
              >
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                  <span>
                    {post.author.displayName} • <Clock className="w-3 h-3 inline" /> {post.readingTime} min
                  </span>
                  <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]">
                    {formatMoodLabel(post.moodTag)}
                  </span>
                </div>
                <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                  {post.title}
                </h3>
                {post.excerpt && (
                  <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)] line-clamp-2">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <span className="flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-[var(--accent-terracotta)]" />
                    {post._count.reactions} reactions
                  </span>
                  <span>{post._count.comments} reflections</span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {/* Discussions Tab */}
      {tab === "discussions" && (
        <div className="space-y-6">
          {user ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Discussion topic (optional)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm font-medium"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={3}
                placeholder="Start a thoughtful conversation with this community..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy || !body.trim()}
                  onClick={() => void handleCreateDiscussion()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Post Thread</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-center text-xs text-[var(--text-secondary)]">
              <Link href="/login" className="text-[var(--accent-sage)] font-semibold hover:underline">
                Sign in
              </Link>{" "}
              to start or reply to community discussions.
            </div>
          )}

          {discussions.length === 0 ? (
            <p className="text-center py-12 text-sm text-[var(--text-muted)] font-serif italic">
              No discussions yet. Start the first thread above.
            </p>
          ) : (
            discussions.map((d) => (
              <div
                key={d.id}
                className="p-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/u/${d.author.username}`} className="text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">{d.author.displayName}</span>
                    <span className="text-[var(--text-muted)]">
                      {" "}
                      @{d.author.username} • {formatRelativeTime(d.createdAt)}
                    </span>
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReplyingTo(replyingTo === d.id ? null : d.id)}
                      className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-sage)] cursor-pointer"
                    >
                      <Reply className="w-3 h-3" /> Reply
                    </button>
                    {dbUser?.id === d.author.id && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(d.id)}
                        className="text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                        aria-label="Delete thread"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {d.title && (
                  <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                    {d.title}
                  </h3>
                )}
                <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                  {d.body}
                </p>

                {replyingTo === d.id && (
                  <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                    <textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={2}
                      placeholder="Write a reply..."
                      className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        className="text-xs text-[var(--text-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy || !replyBody.trim()}
                        onClick={() => void handleCreateDiscussion(d.id)}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                )}

                {d.replies.length > 0 && (
                  <div className="pl-5 mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                    {d.replies.map((r) => (
                      <div key={r.id} className="text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <Link href={`/u/${r.author.username}`} className="font-semibold text-[var(--text-primary)]">
                            {r.author.displayName}{" "}
                            <span className="font-normal text-[var(--text-muted)]">
                              • {formatRelativeTime(r.createdAt)}
                            </span>
                          </Link>
                          {dbUser?.id === r.author.id && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(r.id, d.id)}
                              className="text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[var(--text-secondary)] whitespace-pre-wrap">{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
