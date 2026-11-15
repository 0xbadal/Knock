"use client"

import { useCallback, useEffect, useState } from "react";

type ContactMediaData = {

}

export function useContactMediaData() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0)
  const [userContactMediaData, setUserContactMediaData] = useState<ContactMediaData[] | undefined>(undefined);
  

  useEffect(()=>{
    let alive = true;
    setError('');

    const fetchMediaData = async () => {
    try {
        const result = await get_userMediaData();
        if (result && alive) setUserContactMediaData(result.data);
        if (!result && !alive) setError(result.error)
    } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (alive) {
          setLoading(false);
        }
    }
    }
    
    fetchMediaData();
    // Cleanup function: runs before the effect re-runs or on unmount
        return () => {
            alive = false;
        };
  }, [attempt]);

  const load = useCallback(()=>{
    setLoading(true);
    setAttempt((n)=>n+1);
  },[loading, attempt]);

  return { error, load, userContactMediaData };
}
