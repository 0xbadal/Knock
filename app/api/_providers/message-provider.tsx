"use client"

import { MessageContext } from "@/components/types/interfaces"
import React, { useState } from "react";
import { get_userHistoryMessages } from "../_lib/nodejs/data";

export interface HistoryMessagesProps {
  messages: MessageContext[];
  nextCursor: number | null;
}

/**
 * @dev Pages a conversation's history over HTTP.
 */
export function useHistoryMessages(userId: string | null, refreshKey = 0) {
  const [error, setError] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(!!userId);
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [historyMessages, setHistoryMessages] = useState<HistoryMessagesProps | undefined>(undefined);
  const [hasMore, setHasMore] = useState(false);

  // Cursor of the page already loaded. A ref, not state: switching contacts
  // (or refreshing the same conversation after clear/delete) must reset it
  // without scheduling another render, and the fetch should never re-run just
  // because the cursor moved.
  const cursorRef = React.useRef<number | null>(null);
  const loadedForRef = React.useRef<string | null>(null);
  // Guards synchronous double-triggering (e.g. rapid scroll events) before
  // React commits `loadingMore`/`loadingHistory` state.
  const loadingRef = React.useRef(false);

  // Identify the loaded conversation *and* its refresh generation. Bumping
  // `refreshKey` reuses the reset path so the old page is dropped immediately
  // and the newest page is fetched again.
  const streamKey = `${userId ?? ""}:${refreshKey}`;

  // Switching conversations resets the paging state during render (the
  // "adjust state when a prop changes" pattern) rather than from an effect:
  // an effect would first paint the previous conversation's messages.
  const [trackedStream, setTrackedStream] = useState(streamKey);
  if (trackedStream !== streamKey) {
    setTrackedStream(streamKey);
    setHistoryMessages(undefined);
    setHasMore(false);
    setLoadingMore(false);
    setError(null);
    setLoadingHistory(!!userId);
  }

  React.useEffect(() => {
    if (!userId) {
      loadedForRef.current = null;
      cursorRef.current = null;
      loadingRef.current = false;
      return;
    }

    let alive = true;
    const limit = 50;

    // First run after a switch/reset: no cursor, so start from the newest page.
    // Refs are only touched inside the effect (never during render).
    const isInitial = loadedForRef.current !== streamKey;
    if (isInitial) {
      loadedForRef.current = streamKey;
      cursorRef.current = null;
      loadingRef.current = false;
    }
    const beforeSeq = cursorRef.current;
    loadingRef.current = true;

    const fetchMessages = async () => {
      try {
        const result = await get_userHistoryMessages(beforeSeq, limit, userId);

        // 401s are handled centrally by authFetch (redirect to /login?next=…),
        // so this hook only reports non-auth failures.
        if (!result.ok) throw new Error(result.error ?? `HTTP ${result.status}`);
        if (!alive) return;

        const page = result.data;
        const rows = page?.messages ?? [];

        setHistoryMessages((prev) => {
          // The first page replaces (the state was cleared during the
          // render-phase reset above); older pages prepend. Dedupe by id so a
          // live message that also landed in history cannot duplicate.
          const byId = new Map<string, MessageContext>();
          for (const row of rows) byId.set(row.id, row);
          if (!isInitial) {
            for (const row of prev?.messages ?? []) {
              if (!byId.has(row.id)) byId.set(row.id, row);
            }
          }
          return {
            messages: [...byId.values()],
            nextCursor: page?.nextCursor ?? null,
          };
        });
        const nextCursor = page?.nextCursor ?? null;
        // Guard against a server that ignores `beforeSeq` (or returns the same
        // cursor): stop paginating instead of letting scroll events loop.
        const madeProgress =
          isInitial ||
          (rows.length > 0 &&
            (nextCursor === null || beforeSeq === null || nextCursor < beforeSeq));
        cursorRef.current = nextCursor;
        setHasMore(!!nextCursor && madeProgress);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (alive) {
          loadingRef.current = false;
          setLoadingHistory(false);
          setLoadingMore(false);
        }
      }
    };

    fetchMessages();
    return () => { alive = false };
  }, [attempt, userId, streamKey]);

  const loadMore = React.useCallback(() => {
    if (!userId || !hasMore || loadingHistory || loadingMore || loadingRef.current) return;
    loadingRef.current = true;
    setError(null);
    setLoadingMore(true);
    setAttempt((n) => n + 1);
  }, [userId, hasMore, loadingHistory, loadingMore]);

  return { loadingHistory, loadingMore, error, historyMessages, hasMore, loadMore };
}
