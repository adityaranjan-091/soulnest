"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  User,
  Shield,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Ban,
  VolumeX,
  Flag,
  Plus,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { updateProfileAction } from "@/actions/profiles";
import {
  getModerationOverview,
  toggleBlockUserAction,
  toggleMuteUserAction,
} from "@/actions/moderation";
import { CURATED_INTERESTS } from "@/lib/constants";

interface SimpleUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

interface ReportRow {
  id: string;
  targetType: string;
  reason: string;
  status: string;
  createdAt: Date | string;
}

export default function SettingsPage() {
  const { user, dbUser, loading, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[] | null>(null);
  const [customInterest, setCustomInterest] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [blocked, setBlocked] = useState<SimpleUser[]>([]);
  const [muted, setMuted] = useState<SimpleUser[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);

  const effectiveDisplayName = displayName ?? dbUser?.displayName ?? "";
  const effectiveBio = bio ?? dbUser?.bio ?? "";
  const effectiveAvatarUrl = avatarUrl ?? dbUser?.avatarUrl ?? "";
  const effectiveInterests = interests ?? dbUser?.interests ?? [];

  useEffect(() => {
    if (!dbUser) return;

    let cancelled = false;
    void getModerationOverview().then((res) => {
      if (!cancelled) {
        setBlocked(res.blocked);
        setMuted(res.muted);
        setReports(res.reports);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [dbUser]);

  if (!loading && !user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] mx-auto flex items-center justify-center mb-5">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
          Sign in to manage settings
        </h1>
        <Link
          href="/login?next=/settings"
          className="mt-6 inline-block px-6 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
        >
          Sign In
        </Link>
      </main>
    );
  }

  const toggleInterest = (tag: string) => {
    setInterests((prev) => {
      const current = prev ?? dbUser?.interests ?? [];
      return current.includes(tag)
        ? current.filter((t) => t !== tag)
        : current.length < 12
          ? [...current, tag]
          : current;
    });
  };

  const handleAddCustomInterest = () => {
    const clean = customInterest.trim();
    if (clean.length < 2 || clean.length > 32) return;
    setInterests((prev) => {
      const current = prev ?? dbUser?.interests ?? [];
      return !current.includes(clean) && current.length < 12
        ? [...current, clean]
        : current;
    });
    setCustomInterest("");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    const res = await updateProfileAction({
      displayName: effectiveDisplayName,
      bio: effectiveBio || null,
      avatarUrl: effectiveAvatarUrl || "",
      interests: effectiveInterests,
    });
    setSaving(false);
    if (res.success) {
      setStatusMsg({ type: "ok", text: "Profile saved successfully." });
      await refreshProfile();
    } else {
      setStatusMsg({ type: "err", text: res.error || "Unable to save profile." });
    }
  };

  const handleUnblock = async (id: string) => {
    const res = await toggleBlockUserAction(id);
    if (res.success && !res.blocked) {
      setBlocked((prev) => prev.filter((u) => u.id !== id));
    }
  };

  const handleUnmute = async (id: string) => {
    const res = await toggleMuteUserAction(id);
    if (res.success && !res.muted) {
      setMuted((prev) => prev.filter((u) => u.id !== id));
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
          Profile &amp; Safety
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Personalize your bio and interests for better recommendations, and manage blocked/muted accounts.
        </p>
      </div>

      {/* Profile Form */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <User className="w-5 h-5 text-[var(--accent-sage)]" />
            <span>Writer Profile</span>
          </h2>
          {dbUser?.username && (
            <Link
              href={`/u/${dbUser.username}`}
              className="text-xs font-medium text-[var(--accent-sage)] hover:underline"
            >
              View public profile →
            </Link>
          )}
        </div>

        {statusMsg && (
          <div
            className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs border ${
              statusMsg.type === "ok"
                ? "bg-[var(--accent-sage-subtle)] border-[var(--accent-sage)]/30 text-[var(--text-primary)]"
                : "bg-[var(--accent-terracotta-subtle)] border-[var(--accent-terracotta)]/30 text-[var(--text-primary)]"
            }`}
          >
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-sage)]" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[var(--accent-terracotta)]" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={effectiveDisplayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Bio
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={effectiveBio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell fellow readers what moves you..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Avatar URL (optional)
            </label>
            <input
              type="url"
              value={effectiveAvatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Interests ({effectiveInterests.length}/12)
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {CURATED_INTERESTS.map((tag) => {
                const selected = effectiveInterests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      selected
                        ? "bg-[var(--accent-sage)] text-white"
                        : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            {effectiveInterests.filter((i) => !(CURATED_INTERESTS as readonly string[]).includes(i)).length >
              0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {effectiveInterests
                  .filter((i) => !(CURATED_INTERESTS as readonly string[]).includes(i))
                  .map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className="cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomInterest();
                  }
                }}
                placeholder="Add custom interest..."
                className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomInterest}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--border-strong)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-secondary)]"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Profile</span>
          </button>
        </form>
      </section>

      {/* Moderation */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 space-y-6">
        <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <Shield className="w-5 h-5 text-[var(--accent-terracotta)]" />
          <span>Safety &amp; Moderation</span>
        </h2>

        {/* Blocked Users */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Ban className="w-3.5 h-3.5" /> Blocked Accounts ({blocked.length})
          </h3>
          {blocked.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] italic">No blocked accounts.</p>
          ) : (
            blocked.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]/40 text-xs"
              >
                <span>
                  <strong>{u.displayName}</strong> @{u.username}
                </span>
                <button
                  type="button"
                  onClick={() => void handleUnblock(u.id)}
                  className="px-3 py-1 rounded-full border border-[var(--border-strong)] hover:bg-[var(--bg-card)] cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>

        {/* Muted Users */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <VolumeX className="w-3.5 h-3.5" /> Muted Accounts ({muted.length})
          </h3>
          {muted.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] italic">No muted accounts.</p>
          ) : (
            muted.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]/40 text-xs"
              >
                <span>
                  <strong>{u.displayName}</strong> @{u.username}
                </span>
                <button
                  type="button"
                  onClick={() => void handleUnmute(u.id)}
                  className="px-3 py-1 rounded-full border border-[var(--border-strong)] hover:bg-[var(--bg-card)] cursor-pointer"
                >
                  Unmute
                </button>
              </div>
            ))
          )}
        </div>

        {/* Submitted Reports */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5" /> Your Reports ({reports.length})
          </h3>
          {reports.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] italic">No reports submitted.</p>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]/40 text-xs"
              >
                <span>
                  <strong>{r.targetType}</strong> — {r.reason}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                  {r.status}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
