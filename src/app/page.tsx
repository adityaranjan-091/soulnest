import React from "react";
import Link from "next/link";
import { Sparkles, Feather, Compass, ArrowRight } from "lucide-react";
import { getPersonalizedFeed } from "@/actions/feed";
import { getNests } from "@/actions/nests";
import { FeedBrowser } from "@/components/home/FeedBrowser";

export default async function Home() {
  const [feedRes, dbNests] = await Promise.all([
    getPersonalizedFeed("recommended"),
    getNests(),
  ]);

  return (
    <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      {/* Hero Sanctuary Intro */}
      <section className="text-center space-y-6 pt-4 pb-8 border-b border-[var(--border-subtle)]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-sage-subtle)] border border-[var(--border-subtle)] text-[var(--accent-sage)] text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>A Sanctuary for Mindful Writing</span>
        </div>

        <h1 className="font-serif text-4xl sm:text-6xl font-bold tracking-tight text-[var(--text-primary)] max-w-3xl mx-auto leading-tight">
          Where deep stories find a quiet home.
        </h1>

        <p className="font-serif text-lg sm:text-xl text-[var(--text-secondary)] max-w-2xl mx-auto italic leading-relaxed">
          Write in rich Markdown with code blocks and images, follow thoughtful voices, join topic communities, and organize resonant passages in your Soulbook.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/write"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] shadow-sm transition-all cursor-pointer"
          >
            <Feather className="w-4 h-4" />
            <span>Begin Writing</span>
          </Link>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] transition-all cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[var(--text-muted)]" />
            <span>Search &amp; Explore</span>
          </Link>
        </div>
      </section>

      {/* Topic Communities Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider uppercase text-[var(--text-muted)] font-sans">
            Topic Communities
          </h3>
          <Link
            href="/nests"
            className="text-xs text-[var(--accent-sage)] hover:underline inline-flex items-center gap-1"
          >
            <span>View All Nests</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {dbNests.slice(0, 4).map((nest) => (
            <Link
              key={nest.slug}
              href={`/nests/${nest.slug}`}
              className="group p-3.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-sage)]/30 hover:shadow-xs transition-all block"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{nest.iconUrl || "🌿"}</span>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-sage)] truncate">
                    {nest.name}
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] font-sans">
                    {nest._count?.posts || 0} stories • {nest._count?.members || 0} members
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Personalized Feed Browser */}
      <FeedBrowser initialStories={feedRes.stories} />
    </main>
  );
}
