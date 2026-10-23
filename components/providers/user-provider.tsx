"use client"

import * as React from "react"
import { useUserData } from "@/app/api/handlers/data-handlers"
import type { UserInfo } from "@/components/types/interfaces"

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
  const { error, handleUserData } = useUserData()
  const [data, setData] = React.useState<UserInfo>()
  const [loading, setLoading] = React.useState(true)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    let alive = true

    handleUserData().then((result) => {
      if (!alive) return
      if (result) setData(result)
      setLoading(false)
    });

    return () => {
      alive = false
    }

    // `handleUserData` is re-created on every render of useUserData, so it is
    // deliberately not a dependency: refetch only happens on an explicit retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt])

  const refresh = React.useCallback(() => {
    setLoading(true)
    setAttempt((n) => n + 1)
  }, [])

  const value = React.useMemo(
    () => ({ data, loading, error: error ?? "", refresh }),
    [data, loading, error, refresh],
  )

  return (
    <UserContext.Provider value={value}>
      {error && !data && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={refresh}
            className="rounded-md border border-destructive/40 px-2 py-0.5 text-xs font-medium hover:bg-destructive/10"
          >
            Retry
          </button>
        </div>
      )}
      {children}
    </UserContext.Provider>
  )
}
