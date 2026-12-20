import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getNestBySlug } from "@/actions/nests";
import { NestCommunityClient } from "@/components/nests/NestCommunityClient";

interface NestPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: NestPageProps) {
  const { slug } = await params;
  const nest = await getNestBySlug(slug);
  if (!nest) return { title: "Community Not Found — SoulNest" };
  return {
    title: `${nest.name} — SoulNest`,
    description: nest.description || `Stories and discussions in ${nest.name}.`,
  };
}

export default async function NestDetailPage({ params }: NestPageProps) {
  const { slug } = await params;
  const nest = await getNestBySlug(slug);

  if (!nest) {
    notFound();
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/nests"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>All Communities</span>
      </Link>

      <NestCommunityClient nest={nest} />
    </main>
  );
}
