import React from "react";
import { notFound } from "next/navigation";
import { getProfileByUsername } from "@/actions/profiles";
import { ProfileClient } from "@/components/profile/ProfileClient";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Writer Not Found — SoulNest" };
  return {
    title: `${profile.displayName} (@${profile.username}) — SoulNest`,
    description: profile.bio || `Stories and reflections by ${profile.displayName}.`,
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfileByUsername(username);

  if (!profile) {
    notFound();
  }

  return <ProfileClient profile={profile} />;
}
