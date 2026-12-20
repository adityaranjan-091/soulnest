"use client";

import React, { useState } from "react";
import {
  Repeat2,
  Share2,
  FolderPlus,
  Check,
  Loader2,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { incrementShareAction, toggleRepostAction } from "@/actions/posts";
import { toggleFollowAction } from "@/actions/profiles";
import { togglePostInCollectionAction } from "@/actions/collections";

interface CollectionOption {
  id: string;
  name: string;
}

interface StorySocialActionsProps {
  postId: string;
  slug: string;
  title: string;
  authorId: string;
  isAuthor: boolean;
  initialRepostsCount: number;
  initialSharesCount: number;
  initialHasReposted: boolean;
  initialIsFollowing: boolean;
  collections: CollectionOption[];
  initialCollectionIds: string[];
}

export function StorySocialActions({
  postId,
  slug,
  title,
  authorId,
  isAuthor,
  initialRepostsCount,
  initialSharesCount,
  initialHasReposted,
  initialIsFollowing,
  collections,
  initialCollectionIds,
}: StorySocialActionsProps) {
  const { user, dbUser } = useAuth();

  const [repostsCount, setRepostsCount] = useState(initialRepostsCount);
  const [hasReposted, setHasReposted] = useState(initialHasReposted);
  const [sharesCount, setSharesCount] = useState(initialSharesCount);
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [savedCollections, setSavedCollections] = useState<string[]>(initialCollectionIds);
  const [showCollections, setShowCollections] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2200);
  };

  const handleRepost = async () => {
    if (!user || !dbUser) {
      flash("Sign in to repost stories.");
      return;
    }
    setBusy("repost");
    const res = await toggleRepostAction(postId);
    setBusy(null);
    if (res.success) {
      const next = Boolean(res.reposted);
      setHasReposted(next);
      setRepostsCount((c) => Math.max(0, c + (next ? 1 : -1)));
      flash(next ? "Reposted to your profile" : "Repost removed");
    } else {
      flash(res.error || "Unable to repost");
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/story/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        flash("Link copied to clipboard");
      }
      await incrementShareAction(postId);
      setSharesCount((c) => c + 1);
    } catch {
      // User cancelled share sheet
    }
  };

  const handleFollow = async () => {
    if (!user || !dbUser) {
      flash("Sign in to follow writers.");
      return;
    }
    setBusy("follow");
    const res = await toggleFollowAction(authorId);
    setBusy(null);
    if (res.success) {
      setIsFollowing(Boolean(res.following));
      flash(res.following ? "Now following writer" : "Unfollowed writer");
    } else {
      flash(res.error || "Unable to update follow");
    }
  };

  const handleToggleCollection = async (collectionId: string) => {
    if (!user || !dbUser) {
      flash("Sign in to organize collections.");
      return;
    }
    setBusy(collectionId);
    const res = await togglePostInCollectionAction(collectionId, postId);
    setBusy(null);
    if (res.success) {
      setSavedCollections((prev) =>
        res.saved ? [...prev, collectionId] : prev.filter((id) => id !== collectionId)
      );
    } else {
      flash(res.error || "Unable to update collection");
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {!isAuthor && !authorId.startsWith("author-") && (
          <button
            type="button"
            disabled={busy === "follow"}
            onClick={() => void handleFollow()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              isFollowing
                ? "bg-[var(--bg-secondary)] border-[var(--border-strong)] text-[var(--text-primary)]"
                : "bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)]"
            }`}
          >
            {busy === "follow" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isFollowing ? (
              <UserCheck className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" />
            )}
            <span>{isFollowing ? "Following" : "Follow Author"}</span>
          </button>
        )}

        <button
          type="button"
          disabled={busy === "repost"}
          onClick={() => void handleRepost()}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
            hasReposted
              ? "bg-[var(--accent-sage-subtle)] border-[var(--accent-sage)]/40 text-[var(--accent-sage)]"
              : "bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Repeat2 className="w-3.5 h-3.5" />
          <span>Repost</span>
          <span className="opacity-75">{repostsCount}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share</span>
          {sharesCount > 0 && <span className="opacity-75">{sharesCount}</span>}
        </button>

        {user && collections.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCollections((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Save to Collection</span>
            </button>

            {showCollections && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-2 shadow-xl z-40">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Your Collections
                </p>
                {collections.map((c) => {
                  const isSaved = savedCollections.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={busy === c.id}
                      onClick={() => void handleToggleCollection(c.id)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs text-left hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                    >
                      <span className="truncate text-[var(--text-primary)]">{c.name}</span>
                      {isSaved && <Check className="w-3.5 h-3.5 text-[var(--accent-sage)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <p role="status" className="text-[11px] text-[var(--accent-sage)] font-medium">
          {feedback}
        </p>
      )}
    </div>
  );
}
