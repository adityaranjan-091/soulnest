"use client";

import React, { useState, useRef, useEffect } from "react";
import { Flag, Ban, VolumeX, MoreHorizontal, X, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  reportTargetAction,
  toggleBlockUserAction,
  toggleMuteUserAction,
} from "@/actions/moderation";
import { REPORT_REASONS } from "@/lib/constants";

interface ModerationMenuProps {
  targetType: "USER" | "POST" | "COMMENT";
  targetId: string;
  targetUserId?: string;
  targetUserLabel?: string;
  initialBlocked?: boolean;
  initialMuted?: boolean;
  compact?: boolean;
}

export function ModerationMenu({
  targetType,
  targetId,
  targetUserId,
  targetUserLabel = "this user",
  initialBlocked = false,
  initialMuted = false,
  compact = false,
}: ModerationMenuProps) {
  const { user, dbUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [blocked, setBlocked] = useState(initialBlocked);
  const [muted, setMuted] = useState(initialMuted);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!user || !dbUser) return null;
  if (targetUserId && dbUser.id === targetUserId) return null;

  const canModerateUser = Boolean(targetUserId && !targetUserId.startsWith("author-"));

  const handleToggleBlock = async () => {
    if (!targetUserId) return;
    setBusy(true);
    const res = await toggleBlockUserAction(targetUserId);
    setBusy(false);
    setOpen(false);
    if (res.success) {
      setBlocked(Boolean(res.blocked));
      setFeedback(res.blocked ? "User blocked" : "User unblocked");
      setTimeout(() => setFeedback(null), 2500);
    } else {
      setFeedback(res.error || "Action failed");
    }
  };

  const handleToggleMute = async () => {
    if (!targetUserId) return;
    setBusy(true);
    const res = await toggleMuteUserAction(targetUserId);
    setBusy(false);
    setOpen(false);
    if (res.success) {
      setMuted(Boolean(res.muted));
      setFeedback(res.muted ? "User muted" : "User unmuted");
      setTimeout(() => setFeedback(null), 2500);
    } else {
      setFeedback(res.error || "Action failed");
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await reportTargetAction({
      targetType,
      targetId,
      reason,
      details: details.trim() || undefined,
    });
    setBusy(false);
    if (res.success) {
      setShowReportModal(false);
      setDetails("");
      setFeedback("Report submitted. Thank you.");
      setTimeout(() => setFeedback(null), 3000);
    } else {
      setFeedback(res.error || "Unable to submit report.");
    }
  };

  return (
    <div className="relative inline-flex items-center gap-1.5" ref={menuRef}>
      {feedback && (
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-sage)]">
          <Check className="w-3 h-3" />
          {feedback}
        </span>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Safety and moderation options"
        className={`inline-flex items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer ${
          compact ? "p-1" : "p-1.5"
        }`}
      >
        <MoreHorizontal className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-1.5 shadow-xl z-40">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowReportModal(true);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--accent-terracotta)] hover:bg-[var(--accent-terracotta-subtle)] cursor-pointer text-left"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Report {targetType.toLowerCase()}</span>
          </button>

          {canModerateUser && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleMute()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer text-left"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>{muted ? "Unmute user" : "Mute user"}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleBlock()}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--accent-terracotta)] hover:bg-[var(--accent-terracotta-subtle)] cursor-pointer text-left"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{blocked ? "Unblock user" : "Block user"}</span>
              </button>
            </>
          )}
        </div>
      )}

      {showReportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit report"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Report {targetType === "USER" ? targetUserLabel : targetType.toLowerCase()}
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1 rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                aria-label="Close report dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleReportSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Reason
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-xs text-[var(--text-primary)]"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Additional context (optional)
                </label>
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Share any details that help moderators review..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-xs text-[var(--text-primary)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 rounded-full text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-terracotta)] text-white hover:bg-[var(--accent-terracotta-hover)] cursor-pointer disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Submit Report</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
