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
  // Which contact the current data belongs to. Without this, switching from
  // contact A to B keeps A's files in state for one paint, so the viewer shows
  // the wrong conversation's media and `loading` reads false.
  const [loadedFor, setLoadedFor] = useState<string | undefined>(undefined);

  if (loadedFor !== userId) {
    // Render-phase reset: React re-renders immediately, so the stale list never
    // reaches the DOM. Doing this in an effect would flash it for a frame.
    setLoadedFor(userId);
    setUserContactMediaData(undefined);
    setError(null);
  }

  // `undefined` means "not loaded yet"; an empty array is a completed load
  // with no media.
  const loading = Boolean(userId) && userContactMediaData === undefined;

  useEffect(() => {
    // Nothing to fetch until a contact is selected; the render-phase reset
    // above already cleared any previous contact's data.
    if (!userId) return;

    let alive = true;

    const fetchMediaData = async () => {
      try {
        const result = await getContactMediaMetaData(userId);
        if (!alive) return;

        if (result.ok && result.data) {
          setUserContactMediaData(result.data.files ?? []);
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
    if (!userId) return;
    // Clear first so a retry shows the spinner instead of the old list.
    setUserContactMediaData(undefined);
    setError(null);
    setAttempt((n) => n + 1);
  }, [userId]);

  return { error, loading, load, userContactMediaData };
}
