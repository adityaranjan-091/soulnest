import React from "react";
import Link from "next/link";
import { BarChart3, Eye, Heart, MessageSquare, Users, Lock, TrendingUp, Repeat2 } from "lucide-react";
import { getAuthorAnalytics } from "@/actions/analytics";
import { getCurrentDbUserId } from "@/lib/supabase/profile";

export const metadata = {
  title: "Analytics — SoulNest",
  description: "Understand how your essays resonate: views, engagement, and audience growth.",
};

function MiniBarChart({
  data,
  colorVar,
  unit,
}: {
  data: Array<{ date: string; label: string; count: number }>;
  colorVar: string;
  unit: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="flex items-end gap-1.5 h-36 pt-4">
      {data.map((point) => {
        const pct = Math.max(point.count > 0 ? 10 : 3, Math.round((point.count / max) * 100));
        return (
          <div
            key={point.date}
            className="flex-1 flex flex-col items-center justify-end gap-1.5 group h-full"
            title={`${point.label}: ${point.count} ${unit}`}
          >
            <div className="w-full flex-1 flex items-end">
              <div
                style={{ height: `${pct}%`, backgroundColor: point.count > 0 ? colorVar : "var(--border-subtle)" }}
                className="w-full rounded-t-md transition-all group-hover:opacity-80"
              />
            </div>
            <span className="text-[9px] text-[var(--text-muted)] hidden sm:block truncate max-w-full">
              {point.label.split(" ")[1]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default async function AnalyticsPage() {
  const userId = await getCurrentDbUserId().catch(() => null);

  if (!userId) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] border border-[var(--border-subtle)] text-[var(--accent-sage)] mx-auto flex items-center justify-center mb-5">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
          Sign in to view your Analytics
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Track views, reader engagement, and audience growth across all your stories.
        </p>
        <Link
          href="/login?next=/analytics"
          className="mt-6 inline-block px-6 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
        >
          Sign In
        </Link>
      </main>
    );
  }

  const data = await getAuthorAnalytics();

  if (!data) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[var(--text-muted)]">
        Analytics are temporarily unavailable. Please ensure the database is migrated and connected.
      </main>
    );
  }

  const kpis = [
    { label: "Total Views", value: data.totals.views, icon: Eye, color: "text-[var(--accent-sage)]" },
    { label: "Reactions", value: data.totals.reactions, icon: Heart, color: "text-[var(--accent-terracotta)]" },
    { label: "Reflections", value: data.totals.comments, icon: MessageSquare, color: "text-[var(--accent-sage)]" },
    { label: "Reposts", value: data.totals.reposts, icon: Repeat2, color: "text-[var(--accent-amber)]" },
    {
      label: "Followers",
      value: `${data.totals.followers}${data.totals.newFollowers30d > 0 ? ` (+${data.totals.newFollowers30d})` : ""}`,
      icon: Users,
      color: "text-[var(--accent-sage)]",
    },
    {
      label: "Engagement Rate",
      value: `${data.totals.engagementRate}%`,
      icon: TrendingUp,
      color: "text-[var(--accent-terracotta)]",
    },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-sage)] mb-2">
            <BarChart3 className="w-4 h-4" />
            <span>Creator Insights</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            Analytics Dashboard
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
            {data.totals.published} published • {data.totals.scheduled} scheduled • {data.totals.drafts} drafts
          </p>
        </div>
        <Link
          href="/write"
          className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white self-start sm:self-auto"
        >
          Write New Story
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-2">
                <Icon className={`w-3.5 h-3.5 ${k.color}`} />
                <span className="truncate">{k.label}</span>
              </div>
              <p className="font-serif text-2xl font-bold text-[var(--text-primary)]">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Story Views (Last 14 Days)
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">Daily reader visits across your published essays</p>
          <MiniBarChart data={data.dailyViews} colorVar="var(--accent-sage)" unit="views" />
        </div>

        <div className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Audience Growth (Last 14 Days)
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">New readers who followed your sanctuary</p>
          <MiniBarChart data={data.dailyFollowers} colorVar="var(--accent-terracotta)" unit="followers" />
        </div>
      </div>

      {/* Top Stories Table */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Story Performance
          </h2>
        </div>

        {data.topStories.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--text-muted)] font-serif italic">
            Publish your first story to start gathering insights.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-secondary)]/50 text-[var(--text-muted)] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3">Story</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Views</th>
                  <th className="px-4 py-3 text-right">Reactions</th>
                  <th className="px-4 py-3 text-right">Comments</th>
                  <th className="px-4 py-3 text-right">Shares</th>
                  <th className="px-4 py-3 text-right">Reposts</th>
                  <th className="px-6 py-3 text-right">Eng. Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.topStories.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-secondary)]/30">
                    <td className="px-6 py-3 font-medium text-[var(--text-primary)] max-w-xs truncate">
                      <Link href={`/story/${s.slug}`} className="hover:text-[var(--accent-sage)]">
                        {s.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.views}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.reactions}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.comments}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.shares}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.reposts}</td>
                    <td className="px-6 py-3 text-right font-semibold text-[var(--accent-sage)] tabular-nums">
                      {s.engagementRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
