"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  UserPlus,
  UserCheck,
  Repeat2,
  Heart,
  MessageSquare,
  Clock,
  Settings,
  Loader2,
  BookOpen,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getProfileConnections, toggleFollowAction } from "@/actions/profiles";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";
import { formatMoodLabel } from "@/lib/constants";

interface ProfilePost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  readingTime: number;
  moodTag: string;
  nest: { name: string; slug: string; iconUrl: string | null } | null;
  _count: { reactions: number; comments: number; highlights: number; reposts: number };
}

interface ProfileRepost {
  id: string;
  note: string | null;
  post: ProfilePost & {
    author: { id: string; displayName: string; username: string; avatarUrl: string | null };
  };
}

interface ConnectionUser {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
}

interface ProfileClientProps {
  profile: {
    id: string;
    username: string;
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    interests: string[];
    isOwner: boolean;
    isFollowing: boolean;
    isBlocked: boolean;
    isBlockedByViewer: boolean;
    isMutedByViewer: boolean;
    _count: { posts: number; followers: number; following: number };
    posts: ProfilePost[];
    reposts: ProfileRepost[];
  };
}

type ProfileTab = "posts" | "reposts" | "followers" | "following";

export function ProfileClient({ profile }: ProfileClientProps) {
  const { user } = useAuth();
  const [isFollowing, setIsFollowing] = useState(profile.isFollowing);
  const [followersCount, setFollowersCount] = useState(profile._count.followers);
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [connections, setConnections] = useState<ConnectionUser[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFollow = async () => {
    if (!user) {
      setErrorMsg("Please sign in to follow writers.");
      return;
    }
    setBusyFollow(true);
    setErrorMsg(null);
    const res = await toggleFollowAction(profile.id);
    setBusyFollow(false);
    if (res.success) {
      setIsFollowing(Boolean(res.following));
      setFollowersCount((c) => Math.max(0, c + (res.following ? 1 : -1)));
    } else {
      setErrorMsg(res.error || "Unable to update follow status.");
    }
  };

  const handleTabChange = async (next: ProfileTab) => {
    setTab(next);
    if (next === "followers" || next === "following") {
      setLoadingConnections(true);
      try {
        const list = await getProfileConnections(profile.username, next);
        setConnections(list);
      } finally {
        setLoadingConnections(false);
      }
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Header Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-10 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="w-20 h-20 rounded-full object-cover border border-[var(--border-strong)] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center font-serif text-3xl font-bold shrink-0">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                {profile.displayName}
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">@{profile.username}</p>
              <p className="text-sm text-[var(--text-secondary)] mt-3 max-w-xl leading-relaxed">
                {profile.bio || "Tending quiet thoughts and slow essays in SoulNest."}
              </p>

              {profile.interests.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-4">
                  {profile.interests.map((interest) => (
                    <Link
                      key={interest}
                      href={`/explore?q=${encodeURIComponent(interest)}`}
                      className="px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] font-medium hover:underline"
                    >
                      {interest}
                    </Link>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-center sm:justify-start gap-5 mt-5 text-xs text-[var(--text-secondary)]">
                <span>
                  <strong className="text-[var(--text-primary)]">{profile._count.posts}</strong>{" "}
                  stories
                </span>
                <button
                  type="button"
                  onClick={() => void handleTabChange("followers")}
                  className="hover:text-[var(--accent-sage)] cursor-pointer"
                >
                  <strong className="text-[var(--text-primary)]">{followersCount}</strong> followers
                </button>
                <button
                  type="button"
                  onClick={() => void handleTabChange("following")}
                  className="hover:text-[var(--accent-sage)] cursor-pointer"
                >
                  <strong className="text-[var(--text-primary)]">{profile._count.following}</strong>{" "}
                  following
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 shrink-0">
            {profile.isOwner ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </Link>
            ) : (
              <>
                {!profile.isBlocked && (
                  <button
                    type="button"
                    disabled={busyFollow}
                    onClick={() => void handleFollow()}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      isFollowing
                        ? "border border-[var(--border-strong)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                        : "bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)]"
                    }`}
                  >
                    {busyFollow ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isFollowing ? (
                      <UserCheck className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>{isFollowing ? "Following" : "Follow"}</span>
                  </button>
                )}
                <ModerationMenu
                  targetType="USER"
                  targetId={profile.id}
                  targetUserId={profile.id}
                  targetUserLabel={`@${profile.username}`}
                  initialBlocked={profile.isBlockedByViewer}
                  initialMuted={profile.isMutedByViewer}
                />
              </>
            )}
          </div>
        </div>

        {errorMsg && (
          <p className="mt-4 text-xs text-[var(--accent-terracotta)] text-center sm:text-left">
            {errorMsg}
          </p>
        )}
      </section>

      {profile.isBlocked && !profile.isOwner ? (
        <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] text-sm text-[var(--text-muted)]">
          Content from this account is hidden due to block settings.
        </div>
      ) : (
        <>
          {/* Profile Tabs */}
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 overflow-x-auto">
            {[
              { id: "posts" as const, label: "Stories", count: profile.posts.length },
              { id: "reposts" as const, label: "Reposts", count: profile.reposts.length },
              { id: "followers" as const, label: "Followers", count: followersCount },
              { id: "following" as const, label: "Following", count: profile._count.following },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => void handleTabChange(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? "bg-[var(--accent-sage)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {tab === "posts" && (
            <div className="space-y-4">
              {profile.posts.length === 0 ? (
                <div className="text-center py-14 rounded-3xl border border-dashed border-[var(--border-strong)] text-sm text-[var(--text-muted)]">
                  <BookOpen className="w-6 h-6 mx-auto mb-2 opacity-60" />
                  No published stories yet.
                </div>
              ) : (
                profile.posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/story/${post.slug}`}
                    className="block p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30 transition-all"
                  >
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                      <span>{post.nest?.name || "Sanctuary"}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] text-[10px] font-bold uppercase">
                        {formatMoodLabel(post.moodTag)}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)] hover:text-[var(--accent-sage)]">
                      {post.title}
                    </h3>
                    {post.excerpt && (
                      <p className="text-sm text-[var(--text-secondary)] mt-2 line-clamp-2">
                        {post.excerpt}
                      </p>
                    )}
                    <div className="flex items-center gap-4 mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {post.readingTime} min
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="w-3 h-3 text-[var(--accent-terracotta)]" />
                        {post._count.reactions}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 text-[var(--accent-sage)]" />
                        {post._count.comments}
                      </span>
                      <span className="flex items-center gap-1">
                        <Repeat2 className="w-3 h-3 text-[var(--accent-amber)]" />
                        {post._count.reposts}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}

          {tab === "reposts" && (
            <div className="space-y-4">
              {profile.reposts.length === 0 ? (
                <p className="text-center py-14 text-sm text-[var(--text-muted)] font-serif italic">
                  No reposts yet.
                </p>
              ) : (
                profile.reposts.map((r) => (
                  <Link
                    key={r.id}
                    href={`/story/${r.post.slug}`}
                    className="block p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] text-[var(--accent-sage)] font-medium mb-2">
                      <Repeat2 className="w-3.5 h-3.5" />
                      Reposted from @{r.post.author.username}
                    </p>
                    {r.note && (
                      <p className="text-xs italic text-[var(--text-secondary)] mb-2">&ldquo;{r.note}&rdquo;</p>
                    )}
                    <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                      {r.post.title}
                    </h3>
                  </Link>
                ))
              )}
            </div>
          )}

          {(tab === "followers" || tab === "following") && (
            <div className="space-y-3">
              {loadingConnections ? (
                <div className="flex justify-center py-12 text-[var(--accent-sage)]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : connections.length === 0 ? (
                <p className="text-center py-12 text-sm text-[var(--text-muted)] font-serif italic">
                  No {tab} yet.
                </p>
              ) : (
                connections.map((c) => (
                  <Link
                    key={c.id}
                    href={`/u/${c.username}`}
                    className="flex items-center gap-3 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)]/30"
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center font-semibold shrink-0">
                      {c.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[var(--text-primary)] truncate">
                        {c.displayName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        @{c.username} {c.bio ? `• ${c.bio}` : ""}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
