import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Calendar, Eye, PenLine, Hash } from "lucide-react";
import { ReactionType } from "@prisma/client";
import { getPostBySlug } from "@/actions/posts";
import { getPostCollectionIds, getUserCollections } from "@/actions/collections";
import { getCurrentDbUserId } from "@/lib/supabase/profile";
import { formatMoodLabel } from "@/lib/constants";
import { ReactionsBar } from "@/components/story/ReactionsBar";
import { HighlightPopover } from "@/components/story/HighlightPopover";
import { CommentsSection } from "@/components/story/CommentsSection";
import { MarkdownRenderer } from "@/components/story/MarkdownRenderer";
import { StorySocialActions } from "@/components/story/StorySocialActions";
import { PostViewTracker } from "@/components/story/PostViewTracker";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";

interface StoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: StoryPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Story Not Found — SoulNest" };
  return {
    title: `${post.title} — SoulNest`,
    description: post.excerpt || `Read "${post.title}" by ${post.author.displayName} on SoulNest.`,
  };
}

export default async function StoryPage({ params }: StoryPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const currentUserId = await getCurrentDbUserId().catch(() => null);
  const [collections, initialCollectionIds] = currentUserId
    ? await Promise.all([
        getUserCollections(),
        getPostCollectionIds(post.id),
      ])
    : [[], []];

  const reactionCounts = {
    touched: post.reactions.filter((r) => r.type === ReactionType.TOUCHED_SOUL).length,
    think: post.reactions.filter((r) => r.type === ReactionType.MADE_ME_THINK).length,
    bookmark: post.reactions.filter((r) => r.type === ReactionType.RAINY_DAY_BOOKMARK).length,
  };

  const initialUserReactions = {
    touched: Boolean(
      currentUserId &&
        post.reactions.some(
          (r) => r.userId === currentUserId && r.type === ReactionType.TOUCHED_SOUL
        )
    ),
    think: Boolean(
      currentUserId &&
        post.reactions.some(
          (r) => r.userId === currentUserId && r.type === ReactionType.MADE_ME_THINK
        )
    ),
    bookmark: Boolean(
      currentUserId &&
        post.reactions.some(
          (r) => r.userId === currentUserId && r.type === ReactionType.RAINY_DAY_BOOKMARK
        )
    ),
  };

  const formattedDate = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : post.status === "SCHEDULED" && post.scheduledFor
      ? `Scheduled for ${new Date(post.scheduledFor).toLocaleString("en-US")}`
      : "Unpublished draft";

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <PostViewTracker postId={post.id} />
      <HighlightPopover postId={post.id} />

      <div className="flex items-center justify-between gap-4 mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Feed</span>
        </Link>

        <div className="flex items-center gap-2">
          {post.isAuthor && (
            <Link
              href={`/write?id=${post.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Edit</span>
            </Link>
          )}
          <ModerationMenu
            targetType="POST"
            targetId={post.id}
            targetUserId={post.author.id}
            targetUserLabel={`@${post.author.username}`}
          />
        </div>
      </div>

      {/* Story Header */}
      <header className="mb-10 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-4">
          {post.nest && (
            <Link
              href={`/nests/${post.nest.slug}`}
              className="text-xs font-semibold px-3 py-1 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--border-subtle)] transition-colors flex items-center gap-1.5"
            >
              <span>{post.nest.iconUrl || "🌿"}</span>
              <span>{post.nest.name}</span>
            </Link>
          )}
          <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)]">
            {formatMoodLabel(post.moodTag)}
          </span>
          {post.status !== "PUBLISHED" && (
            <span className="text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]">
              {post.status}
            </span>
          )}
        </div>

        <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.15]">
          {post.title}
        </h1>

        <div className="flex items-center justify-center sm:justify-start gap-3.5 mt-6 pt-6 border-t border-[var(--border-subtle)]">
          <Link href={`/u/${post.author.username}`} className="shrink-0">
            {post.author.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.author.avatarUrl}
                alt={post.author.displayName}
                className="w-10 h-10 rounded-full object-cover border border-[var(--border-subtle)]"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center text-sm font-semibold">
                {post.author.displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </Link>
          <div className="text-left text-xs">
            <Link
              href={`/u/${post.author.username}`}
              className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-sage)]"
            >
              {post.author.displayName}
            </Link>
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-muted)] mt-0.5">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {formattedDate}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {post.readingTime} min read
              </span>
              {post.viewsCount > 0 && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    {post.viewsCount} views
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {post.coverImageUrl && (
        <div className="mb-10 rounded-3xl overflow-hidden border border-[var(--border-subtle)] shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.coverImageUrl}
            alt={post.title}
            className="w-full max-h-[420px] object-cover"
          />
        </div>
      )}

      {/* Markdown Story Body */}
      <article className="select-text">
        <MarkdownRenderer content={post.contentHtml} />
      </article>

      {/* Hashtags */}
      {post.hashtags && post.hashtags.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-8">
          {post.hashtags.map((tag) => (
            <Link
              key={tag}
              href={`/explore?tag=${encodeURIComponent(tag)}`}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--accent-sage)] hover:bg-[var(--accent-sage-subtle)] transition-colors"
            >
              <Hash className="w-3 h-3" />
              {tag}
            </Link>
          ))}
        </div>
      )}

      {/* Soulful Reactions Bar */}
      <ReactionsBar
        postId={post.id}
        initialCounts={reactionCounts}
        initialUserReactions={initialUserReactions}
      />

      {/* Social Actions: Follow, Repost, Share, Collections */}
      <div className="mb-10">
        <StorySocialActions
          postId={post.id}
          slug={post.slug}
          title={post.title}
          authorId={post.author.id}
          isAuthor={Boolean(post.isAuthor)}
          initialRepostsCount={post.repostsCount ?? 0}
          initialSharesCount={post.sharesCount ?? 0}
          initialHasReposted={Boolean(post.hasReposted)}
          initialIsFollowing={Boolean(post.isFollowingAuthor)}
          collections={collections.map((c) => ({ id: c.id, name: c.name }))}
          initialCollectionIds={initialCollectionIds}
        />
      </div>

      {/* Author Card */}
      <Link
        href={`/u/${post.author.username}`}
        className="p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 hover:bg-[var(--bg-secondary)]/50 transition-colors flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left block"
      >
        {post.author.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.author.avatarUrl}
            alt={post.author.displayName}
            className="w-14 h-14 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
          />
        ) : (
          <div className="w-14 h-14 rounded-full bg-[var(--accent-sage)] text-white flex items-center justify-center text-xl font-serif font-bold shrink-0">
            {post.author.displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex-1">
          <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Written by {post.author.displayName}
          </p>
          <p className="text-xs text-[var(--text-muted)]">@{post.author.username}</p>
          <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {post.author.bio ||
              "A quiet observer and fellow traveler tending words in the SoulNest digital garden."}
          </p>
        </div>
      </Link>

      {/* Mindful Comments / Reflections */}
      <CommentsSection postId={post.id} initialComments={post.comments} />
    </main>
  );
}
