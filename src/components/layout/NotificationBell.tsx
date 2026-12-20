"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { formatRelativeTime } from "@/lib/utils/content";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  href: string;
  read: boolean;
  createdAt: Date | string;
}

export function NotificationBell() {
  const { user, dbUser } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !dbUser) return;

    let cancelled = false;

    const refresh = async () => {
      const [count, list] = await Promise.all([
        getUnreadNotificationCount(),
        getNotifications(8),
      ]);
      if (!cancelled) {
        setUnread(count);
        setItems(list);
      }
    };

    void refresh();

    // Real-time activity subscription via Supabase Realtime
    const channel = supabase
      .channel(`notifications:${dbUser.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipientId=eq.${dbUser.id}`,
        },
        (payload) => {
          const row = payload.new as NotificationRow | undefined;
          if (!row || cancelled) return;
          setUnread((c) => c + 1);
          setItems((prev) => [row, ...prev].slice(0, 8));
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      void supabase.removeChannel(channel);
    };
  }, [user, dbUser, supabase]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!user) return null;

  const handleMarkAll = async () => {
    const res = await markAllNotificationsReadAction();
    if (res.success) {
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const handleClickItem = async (item: NotificationRow) => {
    setOpen(false);
    if (!item.read) {
      setUnread((c) => Math.max(0, c - 1));
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      await markNotificationReadAction(item.id);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative p-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--accent-terracotta)] text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Activity
            </h4>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAll()}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-sage)] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {items.length === 0 ? (
              <p className="py-8 px-4 text-center text-xs text-[var(--text-muted)] font-serif italic">
                All is quiet here.
              </p>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => void handleClickItem(item)}
                  className={`block px-4 py-3 hover:bg-[var(--bg-secondary)]/60 transition-colors ${
                    item.read ? "" : "bg-[var(--accent-sage-subtle)]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {item.title}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                    {item.message}
                  </p>
                </Link>
              ))
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block py-2.5 text-center text-xs font-semibold text-[var(--accent-sage)] border-t border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)]/50"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
