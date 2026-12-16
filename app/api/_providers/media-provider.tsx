"use client"

import { useCallback, useEffect, useState } from "react";
import { getContactMediaMetaData, type ContactMediaItem } from "../_lib/nodejs/profile";

export type { ContactMediaItem };

/**
 * @dev Get all the media (images, videos, docs, etc) shared with a contact.
 *
 * The server returns one row per file. `thumbUrl` is the generated thumbnail
 * and `fileUrl` is the real file, which is only fetched when the user opens an
 * item.
 */
export function useContactMediaData(userId?: string) {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0)
  const [userContactMediaData, setUserContactMediaData] = useState<ContactMediaItem[] | undefined>(undefined);

  // `undefined` means "not loaded yet"; an empty array is a completed load
  // with no media.
  const loading = Boolean(userId) && userContactMediaData === undefined;

  useEffect(() => {
    let alive = true;

    const fetchMediaData = async () => {
      // Yield once so the resets below do not run synchronously inside the
      // effect body (React's set-state-in-effect rule).
      await Promise.resolve();
      if (!alive) return;

      if (!userId) {
        setUserContactMediaData(undefined);
        setError(null);
        return;
      }

      setUserContactMediaData(undefined);
      setError(null);

      try {
        const result = await getContactMediaMetaData(userId);
        if (!alive) return;

        if (result.ok && result.data) {
          setUserContactMediaData(result.data.files ?? []);
          setError(null);
        } else {
          setUserContactMediaData([]);
          setError(result.error ?? "Could not load media");
        }
      } catch (err) {
        if (!alive) return;
        setUserContactMediaData([]);
        setError(err instanceof Error ? err.message : String(err));
      }
    }

    fetchMediaData();
    // Cleanup function: runs before the effect re-runs or on unmount
    return () => {
      alive = false;
    };
  }, [userId, attempt]);

  const load = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return { error, loading, load, userContactMediaData };
}
