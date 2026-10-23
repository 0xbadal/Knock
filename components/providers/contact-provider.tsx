"use client"

import { useContactInfo } from '@/app/api/handlers/data-handlers';
import React, { ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { UserInfo } from '../types/interfaces';

type ContactInfo = UserInfo;
type UserContactInfoContext = {
    userContactInfo: ContactInfo | undefined;
    connection: boolean;
    loading: boolean;
    error: string;
    refresh: () => void;
}

const userContactContext = React.createContext<UserContactInfoContext | null>(null);

export function useUserContactInfo(): UserContactInfoContext {
    const value = useContext(userContactContext);
    if (!value) throw new Error("useUserContactInfo must be used inside <ContactProvider>")
    return value;
}

function ContactProvider({ children }: { children: ReactNode }) {

    const { error: contactError, handleUserContacInfo } = useContactInfo();
    const [error, setError] = useState<string | null>('');
    const [connection, setConnection] = useState(false);
    const [userContactInfo, setUserContactInfo] = useState<ContactInfo | undefined>(undefined);

    const [loading, setLoading] = React.useState(true)
    const [attempt, setAttempt] = React.useState(0)

    useEffect(() => {
        let alive = true;

        const fetchData = async () => {
            setConnection(false);
            setError('');

            try {
                const result = await handleUserContacInfo();

                // Only update state if the component is still mounted and the request was successful
                if (alive && result) {
                    setUserContactInfo(result?.data);
                    setConnection(true);
                }
            } catch (error) {
                if (alive) {
                    setError(contactError);
                }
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
        <>
            <userContactContext.Provider value={value}>
                {children}
            </userContactContext.Provider>
        </>
    );
}

export default ContactProvider;
