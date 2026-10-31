"use client"

import React from "react"
import { get_userSidbarData } from "../_lib/data"
import { SidebarPage } from "@/components/types/interfaces"

export function useSidebarDataProvider() {
    const [data, setData] = React.useState<SidebarPage>()
    const [loading, setLoading] = React.useState(true)
    const [attempt, setAttempt] = React.useState(0)
    const [error, setError] = React.useState<string | null>(null)

    React.useEffect(() => {
        let alive = true

        const fetchSidebarData = async () => {
            await get_userSidbarData().then((result) => {
                if (!alive) return
                if (result) setData({
                    fromUsername: result.data?.fromUsername ?? "",
                    sidebarData: result.data?.sidebarData ?? []
                })
                setLoading(false)
            }).catch((error) => {
                if (alive) setError(error);
            }).finally(() => {
                setLoading(false);
            });

        }
        fetchSidebarData();
        return () => {
            alive = false
        }
    }, [attempt]);

    const refresh = React.useCallback(() => {
        setLoading(true)
        setAttempt((n) => n + 1)
        console.log("sidebar data: ", data);
    }, []);

    return ({ loading, error, data, refresh });
}
