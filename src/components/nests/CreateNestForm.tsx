"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createNestAction } from "@/actions/nests";

const ICON_CHOICES = ["🌿", "🌱", "🕯️", "🍂", "📚", "🌙", "☕", "🎨", "💻", "🌊"];

export function CreateNestForm() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [iconUrl, setIconUrl] = useState("🌿");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await createNestAction({ name, description, iconUrl });
    setBusy(false);
    if (!res.success || !res.nest) {
      setError(res.error || "Unable to create community.");
      return;
    }
    setOpen(false);
    setName("");
    setDescription("");
    router.push(`/nests/${res.nest.slug}`);
  };

  return (
    <div className="mb-8 flex justify-center">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white hover:bg-[var(--accent-sage-hover)] shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Start a Community</span>
        </button>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="w-full max-w-xl rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
              Create a Topic Community
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && <p className="text-xs text-[var(--accent-terracotta)]">{error}</p>}

          <div className="flex flex-wrap gap-2">
            {ICON_CHOICES.map((icon) => (
              <button
                key={icon}
                type="button"
                onClick={() => setIconUrl(icon)}
                className={`w-9 h-9 rounded-xl border text-lg cursor-pointer ${
                  iconUrl === icon
                    ? "border-[var(--accent-sage)] bg-[var(--accent-sage-subtle)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50"
                }`}
              >
                {icon}
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Community name (e.g. Evening Essays)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm"
          />

          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What brings people together in this space?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-sm resize-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-full text-xs text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white cursor-pointer disabled:opacity-50"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Community</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
