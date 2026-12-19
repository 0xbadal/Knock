"use client"

import React from "react"
import { get_userSidbarData } from "../_lib/nodejs/data"
import { SidebarPage } from "@/components/types/interfaces"

type SidebarDataContextValue = {
    loading: boolean
    error: string | null
    data: SidebarPage | undefined
    refresh: () => void
}

const SidebarDataContext = React.createContext<SidebarDataContextValue | null>(null)

/**
 * @dev Shared sidebar conversation list. One fetch feeds the sidebar, and
 * realtime events can refresh it from anywhere in the app shell.
 */
export function SidebarDataProvider({ children }: { children: React.ReactNode }) {
    const [data, setData] = React.useState<SidebarPage>()
    const [loading, setLoading] = React.useState(true)
    const [attempt, setAttempt] = React.useState(0)
    const [error, setError] = React.useState<string | null>(null)

    React.useEffect(() => {
        let alive = true

        const fetchSidebarData = async () => {
            // Clear the previous failure so a successful retry does not keep
            // showing a stale error.
            setError(null)

            try {
                const result = await get_userSidbarData()
                if (!alive) return

                // A 500 still resolves with an object, so `result` alone is not
                // a success signal.
                if (!result.ok) {
                    setError(result.error ?? `Could not load sidebar data (HTTP ${result.status})`)
                    return
                }

                setData({
                    fromUsername: result.data?.fromUsername ?? "",
                    sidebarData: result.data?.sidebarData ?? []
                })
            } catch (err) {
                if (alive) setError(err instanceof Error ? err.message : String(err))
            } finally {
                if (alive) setLoading(false)
            }
        }

        fetchSidebarData()
        return () => {
            alive = false
        }
    }, [attempt])

    const refresh = React.useCallback(() => {
        // Keep the existing list on screen while the event-driven refresh is
        // in flight instead of flashing the loading spinner.
        setAttempt((n) => n + 1)
    }, [])

    const value = React.useMemo(
        () => ({ loading, error, data, refresh }),
        [loading, error, data, refresh],
    )

    return (
        <SidebarDataContext.Provider value={value}>
            {children}
        </SidebarDataContext.Provider>
    )
}

export function useSidebarDataProvider() {
    const value = React.useContext(SidebarDataContext)
    if (!value) throw new Error("useSidebarDataProvider must be used inside <SidebarDataProvider>")
    return value
}
