import React from "react";
import { searchSanctuary } from "@/actions/search";
import { ExploreClient } from "@/components/explore/ExploreClient";

interface ExplorePageProps {
  searchParams: Promise<{ q?: string; tag?: string }>;
}

export const metadata = {
  title: "Search & Explore — SoulNest",
  description: "Discover thoughtful writers, essays, hashtags, and topic communities.",
};

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const { q = "", tag = "" } = await searchParams;
  const initialResults = await searchSanctuary(q, tag);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="mb-8">
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
          Search &amp; Explore
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Find essays, writers, hashtags, and communities across the sanctuary.
        </p>
      </div>

      <ExploreClient initialQuery={q} initialTag={tag} initialResults={initialResults} />
    </main>
  );
}
