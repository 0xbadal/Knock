"use client"

import React, { createContext, useContext, useEffect, useState } from 'react'
import { User, onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/config/firebase';

/**
 * @dev Auth provider is helper function to authanticate the users via firebase services.
 * Currently used in google auth, phone verification. See firebase docs for more info.
 */

type AuthContextProps = {
    user: User | null;
}

const AuthContext = createContext<AuthContextProps>({ user: null })

export const useAuth = () => useContext(AuthContext)

function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);

    useEffect(() => {
        const unSubscribe = onAuthStateChanged(auth, (user) => {
            if (user) setUser(user);
        });
        return () => unSubscribe();
    }, [auth])

    return (
        <AuthContext.Provider value={{ user }}>
            {children}
        </AuthContext.Provider>
    );
}

export default AuthProvider
