"use client"

import { MessagePage } from "@/components/types/interfaces"
import React, { useState } from "react";
import { get_userHistoryMessages } from "../_lib/nodejs/data";
import { useRouter } from "next/navigation";
import { loginPathForCurrentPage } from "../helper";

export function useMessages() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [historyMessages, setHistoryMessages] = useState<MessagePage | undefined>(undefined);
  const [hasMore, setHasMore] = useState(true);
  const [cursor, setCursor] = useState<number | null>(null);
  const router = useRouter();

  React.useEffect(() => {
    let alive = true;
    const limit = 50;

    const fetchMessages = async () => {
      try {
        setError(null);
        const result = await get_userHistoryMessages(cursor ?? 0, limit);
        if (!result.ok) throw new Error(`HTTP ${result.status}`);
        if (result.status === 401) {
          router.replace(loginPathForCurrentPage());
          return; 
        }
        if (result && alive) {
          const newMessages = result.data?.messages ?? [];
          setHistoryMessages(prev => ({
            messages: attempt === 0 ? newMessages : [...(prev?.messages ?? []), ...newMessages],
            nextCursor: result.data?.nextCursor ?? null,
          }));
          setCursor(result.data?.nextCursor ?? null);
          setHasMore(!!result.data?.nextCursor);
        }
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (alive) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    fetchMessages();
    return () => { alive = false };
  }, [attempt]);

  const loadMore = React.useCallback(() => {
    if (!hasMore || loading || loadingMore) return;
    setLoadingMore(true);
    setAttempt(n => n + 1);
  }, [hasMore, loading, loadingMore]);

  return { loading, loadingMore, error, historyMessages, hasMore, loadMore };
}
