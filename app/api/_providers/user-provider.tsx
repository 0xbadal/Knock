"use client"

import * as React from "react"
import type { UserInfo } from "@/components/types/interfaces"
import { get_userdata } from "../_lib/data"
import { useRouter } from "next/navigation"
import { loginPathForCurrentPage } from "../helper"

type UserContextValue = {
  data: UserInfo | undefined
  loading: boolean
  error: string
  refresh: () => void
}

const UserContext = React.createContext<UserContextValue | null>(null)

export function useUser(): UserContextValue {
  const value = React.useContext(UserContext)
  if (!value) throw new Error("useUser must be used inside <UserProvider>")
  return value
}

// Fetches the signed-in account once for the whole app shell and shares the
// result (plus loading/error/refresh) with every consumer, so the sidebar and
// the chat view no longer each fire their own `/userdata` request on every
// route. 401 handling (redirect to /login?next=…) still lives in useUserData.
export function UserProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<UserInfo>()
  const [loading, setLoading] = React.useState(true)
  const [attempt, setAttempt] = React.useState(0)
  const [error, setError] = React.useState<string | null>(null);
  const redirected = React.useRef(false);
  const router = useRouter();

  React.useEffect(() => {
    let alive = true

    const fetchUserData = async () => {
      try {
        setError(null);
        const result = await get_userdata();
        if (!alive) return
        if (!result.ok) throw new Error(`HTTP ${result.status}`);
        if (result.status === 401) {
          if (redirected.current) return;
          redirected.current = true;
          setError("Session expired, please log in again");
          router.replace(loginPathForCurrentPage());
          return;
        }
        if (result) setData(result.data)
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    }

    fetchUserData();
    return () => {
      alive = false
    }
  }, [attempt])

  const refresh = React.useCallback(() => {
    setLoading(true)
    setAttempt((n) => n + 1)
  }, [])

  const value = React.useMemo(
    () => ({ data, loading, error: error ?? "", refresh }),
    [data, loading, error, refresh],
  );

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
}
