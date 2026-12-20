"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Lock, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import {
  getNotifications,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { formatRelativeTime } from "@/lib/utils/content";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  href: string;
  read: boolean;
  createdAt: Date | string;
}

export default function NotificationsPage() {
  const { user, dbUser, loading } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!user || !dbUser) return;

    let cancelled = false;
    async function load() {
      setIsLoading(true);
      const list = await getNotifications(60);
      if (!cancelled) {
        setItems(list);
        setIsLoading(false);
      }
    }
    void load();

    const channel = supabase
      .channel(`notifications-page:${dbUser.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipientId=eq.${dbUser.id}`,
        },
        (payload) => {
          const row = payload.new as NotificationItem | undefined;
          if (row && !cancelled) {
            setItems((prev) => [row, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [user, dbUser, supabase]);

  if (!loading && !user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-sage-subtle)] text-[var(--accent-sage)] mx-auto flex items-center justify-center mb-5">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text-primary)]">
          Sign in to view notifications
        </h1>
        <Link
          href="/login?next=/notifications"
          className="mt-6 inline-block px-6 py-2.5 rounded-full text-xs font-semibold bg-[var(--accent-sage)] text-white"
        >
          Sign In
        </Link>
      </main>
    );
  }

  const unreadCount = items.filter((i) => !i.read).length;

  const handleMarkAll = async () => {
    const res = await markAllNotificationsReadAction();
    if (res.success) {
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const handleOpen = async (item: NotificationItem) => {
    if (!item.read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      await markNotificationReadAction(item.id);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[var(--accent-sage)]" />
            <span>Notifications</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Real-time updates for followers, reactions, reflections, reposts, and community threads.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-[var(--border-strong)] hover:bg-[var(--bg-secondary)] cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
            <span>Mark all read ({unreadCount})</span>
          </button>
        )}
      </div>

      {loading || (dbUser && isLoading) ? (
        <div className="flex justify-center py-20 text-[var(--accent-sage)]">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-secondary)]/30">
          <Bell className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-60" />
          <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            All quiet in your sanctuary
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Activity from followers, readers, and discussions will appear here live.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] divide-y divide-[var(--border-subtle)] overflow-hidden">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => void handleOpen(item)}
              className={`block p-5 hover:bg-[var(--bg-secondary)]/50 transition-colors ${
                item.read ? "" : "bg-[var(--accent-sage-subtle)]/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!item.read && (
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-terracotta)] shrink-0" />
                  )}
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h2>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                {item.message}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
