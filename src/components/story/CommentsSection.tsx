"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageSquare, Send, Reply, Loader2, Trash2, AlertCircle } from "lucide-react";
import { createCommentAction, deleteCommentAction } from "@/actions/comments";
import { useAuth } from "@/context/AuthContext";
import { formatRelativeTime } from "@/lib/utils/content";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";

interface Author {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
}

interface CommentReply {
  id: string;
  body: string;
  createdAt: Date | string;
  author: Author;
}

interface CommentItem {
  id: string;
  body: string;
  createdAt: Date | string;
  author: Author;
  replies?: CommentReply[];
}

interface CommentsSectionProps {
  postId: string;
  initialComments: CommentItem[];
}

function AvatarBadge({ author, size = "md" }: { author: Author; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "w-5 h-5 text-[10px]" : "w-7 h-7 text-xs";
  if (author.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={author.avatarUrl}
        alt={author.displayName}
        className={`${cls} rounded-full object-cover border border-[var(--border-subtle)]`}
      />
    );
  }
  return (
    <div
      className={`${cls} rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center font-semibold shrink-0`}
    >
      {author.displayName.charAt(0).toUpperCase()}
    </div>
  );
}

export function CommentsSection({ postId, initialComments }: CommentsSectionProps) {
  const { user, dbUser } = useAuth();

  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalCount = comments.reduce(
    (sum, c) => sum + 1 + (c.replies?.length ?? 0),
    0
  );

  const handleSubmit = async (parentId?: string) => {
    setErrorMessage(null);
    if (!user || !dbUser) {
      setErrorMessage("Please sign in to share your reflection.");
      return;
    }

    const body = parentId ? replyBody.trim() : newComment.trim();
    if (body.length < 2) {
      setErrorMessage("Please write at least 2 characters.");
      return;
    }

    setIsSubmitting(true);
    const res = await createCommentAction({
      postId,
      body,
      parentId: parentId || null,
    });
    setIsSubmitting(false);

    if (!res.success || !res.comment) {
      setErrorMessage(res.error || "Unable to post reflection.");
      return;
    }

    if (parentId) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: [...(c.replies || []), res.comment as CommentReply] }
            : c
        )
      );
      setReplyingTo(null);
      setReplyBody("");
    } else {
      setComments((prev) => [{ ...(res.comment as CommentItem), replies: [] }, ...prev]);
      setNewComment("");
    }
  };

  const handleDelete = async (commentId: string, parentId?: string) => {
    setErrorMessage(null);
    const res = await deleteCommentAction(commentId);
    if (!res.success) {
      setErrorMessage(res.error || "Unable to remove reflection.");
      return;
    }

    if (parentId) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: (c.replies || []).filter((r) => r.id !== commentId) }
            : c
        )
      );
    } else {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  };

  return (
    <section className="mt-14 pt-10 border-t border-[var(--border-subtle)]">
      <div className="flex items-center gap-2 mb-8">
        <MessageSquare className="w-5 h-5 text-[var(--accent-sage)]" />
        <h2 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
          Reflections ({totalCount})
        </h2>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-2xl border border-[var(--accent-terracotta)]/30 bg-[var(--accent-terracotta-subtle)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          <AlertCircle className="w-4 h-4 text-[var(--accent-terracotta)] shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {user ? (
        <div className="mb-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-4 shadow-xs">
          <textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            aria-label="Write a reflection"
            placeholder="Offer a kind thought, a resonance, or a gentle question..."
            className="w-full text-sm bg-transparent border-none placeholder-[var(--text-muted)] focus:outline-none text-[var(--text-primary)] resize-none"
          />
          <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
            <span className="text-[11px] text-[var(--text-muted)] font-serif italic">
              Speak with care and presence.
            </span>
            <button
              type="button"
              disabled={isSubmitting || !newComment.trim()}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Share Reflection</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-10 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-center text-xs text-[var(--text-secondary)]">
          <Link href="/login" className="font-semibold text-[var(--accent-sage)] hover:underline">
            Sign In
          </Link>{" "}
          to share a reflection with the author.
        </div>
      )}

      <div className="space-y-6">
        {comments.map((comment) => {
          const isOwn = dbUser?.id === comment.author.id;
          return (
            <div
              key={comment.id}
              className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Link href={`/u/${comment.author.username}`} className="flex items-center gap-2.5 group">
                  <AvatarBadge author={comment.author} />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-sage)]">
                      {comment.author.displayName}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      @{comment.author.username} • {formatRelativeTime(comment.createdAt)}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                    className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-sage)] transition-colors cursor-pointer"
                  >
                    <Reply className="w-3 h-3" />
                    <span>Reply</span>
                  </button>
                  {isOwn ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(comment.id)}
                      aria-label="Delete comment"
                      className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <ModerationMenu
                      targetType="COMMENT"
                      targetId={comment.id}
                      targetUserId={comment.author.id}
                      targetUserLabel={`@${comment.author.username}`}
                      compact
                    />
                  )}
                </div>
              </div>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap pl-9">
                {comment.body}
              </p>

              {replyingTo === comment.id && (
                <div className="ml-9 pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <textarea
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    rows={2}
                    aria-label={`Reply to ${comment.author.displayName}`}
                    placeholder={`Reply to ${comment.author.displayName}...`}
                    className="w-full text-xs p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 focus:outline-none focus:border-[var(--accent-sage)]"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || !replyBody.trim()}
                      onClick={() => void handleSubmit(comment.id)}
                      className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer disabled:opacity-50"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              )}

              {comment.replies && comment.replies.length > 0 && (
                <div className="ml-9 mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                  {comment.replies.map((reply) => {
                    const isOwnReply = dbUser?.id === reply.author.id;
                    return (
                      <div key={reply.id} className="text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/u/${reply.author.username}`}
                            className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)] hover:text-[var(--accent-sage)]"
                          >
                            <AvatarBadge author={reply.author} size="sm" />
                            <span>{reply.author.displayName}</span>
                            <span className="text-[10px] text-[var(--text-muted)] font-normal">
                              • {formatRelativeTime(reply.createdAt)}
                            </span>
                          </Link>
                          {isOwnReply && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(reply.id, comment.id)}
                              aria-label="Delete reply"
                              className="p-0.5 text-[var(--text-muted)] hover:text-[var(--accent-terracotta)] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed pl-6">
                          {reply.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
