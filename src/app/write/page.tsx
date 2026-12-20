import React from "react";
import { getNests } from "@/actions/nests";
import { getEditablePost } from "@/actions/posts";
import { StoryEditor } from "@/components/write/StoryEditor";

interface WritePageProps {
  searchParams: Promise<{ id?: string }>;
}

export const metadata = {
  title: "Write — SoulNest",
  description: "Craft rich Markdown stories with images, code blocks, autosave, and scheduling.",
};

export default async function WritePage({ searchParams }: WritePageProps) {
  const { id } = await searchParams;
  const [nests, initialPost] = await Promise.all([
    getNests(),
    id ? getEditablePost(id) : Promise.resolve(null),
  ]);

  return (
    <StoryEditor
      nests={nests.map((n) => ({
        id: n.id,
        name: n.name,
        slug: n.slug,
        iconUrl: n.iconUrl,
      }))}
      initialPost={initialPost}
    />
  );
}
