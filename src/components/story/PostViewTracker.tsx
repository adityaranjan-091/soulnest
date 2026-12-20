"use client";

import { useEffect } from "react";
import { recordPostViewAction } from "@/actions/posts";

export function PostViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    if (!postId || postId.startsWith("sample-")) return;
    const key = `soulnest_viewed_${postId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Proceed even if sessionStorage is unavailable
    }
    void recordPostViewAction(postId);
  }, [postId]);

  return null;
}
