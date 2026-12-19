"use client"

import React, { ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { ContactInfo } from '../../../components/types/interfaces';
import { UserContactInfoContext } from '@/components/types/providerTypes';
import { get_userContactInfo } from '../_lib/nodejs/data';

const userContactContext = React.createContext<UserContactInfoContext | null>(null);

export function useUserContactInfo(): UserContactInfoContext {
    const value = useContext(userContactContext);
    if (!value) throw new Error("useUserContactInfo must be used inside <ContactProvider>")
    return value;
}

export function ContactProvider({ children }: { children: ReactNode }) {

    const [error, setError] = useState<string | null>(null);
    // `connection` here means "the contact list loaded", not a socket state.
    const [connection, setConnection] = useState(false);
    const [userContactInfo, setUserContactInfo] = useState<ContactInfo[] | undefined>(undefined);

    const [loading, setLoading] = useState(true)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        let alive = true;

        const fetchData = async () => {
            setError(null);
            setConnection(false);

            try {
                const result = await get_userContactInfo();
                if (!alive) return;

                // 401s already redirect to /login?next=… via authFetch, so only
                // non-auth failures need to surface here.
                if (!result.ok) {
                    setError(result.error ?? `Could not load contacts (HTTP ${result.status})`);
                    return;
                }

                setUserContactInfo(result.data ?? []);
                setConnection(true);
            } catch (err) {
                if (!alive) return;
                setError(err instanceof Error ? err.message : String(err));
            } finally {
                // Always release the spinner, including on failure, otherwise
                // every consumer of `loading` waits forever.
                if (alive) setLoading(false);
            }
        };

        fetchData();

        // Cleanup function: runs before the effect re-runs or on unmount
        return () => {
            alive = false;
        };
    }, [attempt]);

    const refresh = React.useCallback(
        () => {
            setLoading(true)
            setAttempt((n) => n + 1)
        }, [])

    const value = useMemo(() => (
        { userContactInfo, connection, loading, error: error ?? "", refresh }
    ), [userContactInfo, connection, loading, error, refresh]);

    return (
        <userContactContext.Provider value={value}>
            {children}
        </userContactContext.Provider>
    );
}
