"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { Session, User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import { useNavigate, useLocation } from "@tanstack/react-router"
import { sileo } from "@/lib/custom-toast"

type AuthContextType = {
    user: User | null
    session: Session | null
    isLoading: boolean
    signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [session, setSession] = useState<Session | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const navigate = useNavigate()
    const location = useLocation()

    useEffect(() => {
        // Initial fetch
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setUser(session?.user ?? null)
            setIsLoading(false)
        })

        // Check for hash fragment from implicit flow (e.g. cross-browser verification)
        if (typeof window !== 'undefined' && window.location.hash.includes('=')) {
            const hashParams = new URLSearchParams(window.location.hash.substring(1));
            
            // Handle auth errors (e.g., expired OTP links)
            if (hashParams.has('error')) {
                const errorDesc = hashParams.get('error_description') || hashParams.get('error') || 'Authentication failed.';
                // Replace + with spaces since URLSearchParams might not fully decode some Supabase error strings depending on format
                const formattedError = decodeURIComponent(errorDesc.replace(/\+/g, ' '));
                
                sileo.error({ title: "Verification Error", description: formattedError });
                
                // Clean the URL
                window.history.replaceState(null, '', window.location.pathname);
            } 
            // Handle successful session tokens
            else if (hashParams.has('access_token') && hashParams.has('refresh_token')) {
                const access_token = hashParams.get('access_token')!;
                const refresh_token = hashParams.get('refresh_token')!;
                
                if (hashParams.get('type') === 'recovery') {
                    localStorage.setItem('password_recovery_mode', 'true');
                }

                // Forcefully set the new session, overriding any existing one
                supabase.auth.setSession({ access_token, refresh_token }).then(() => {
                    // Clean the URL and reload to ensure all server components/cookies sync to the new user
                    window.history.replaceState(null, '', window.location.pathname);
                    window.location.reload();
                });
            }
        }

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                if (session?.user) {
                    setUser(session.user)
                } else {
                    setUser(null)
                }
                setSession(session)
                setIsLoading(false)

                // Handle Auth State Changes
                if (event === 'SIGNED_OUT') {
                    navigate({ to: '/' })
                }
            }
        )

        // 2. INSTANT EXPIRATION ON OFFLINE
        const handleOffline = async () => {
            console.warn("Network offline. Terminating session for security.")
            const { data: { session } } = await supabase.auth.getSession()
            if (session?.access_token) {
                try {
                    fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/user/sync-session`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${session.access_token}`
                        },
                        keepalive: true,
                        body: JSON.stringify({
                            action_type: 'OFFLINE',
                            description: 'User went offline (Network/Tab Close)',
                            metadata: { reason: 'network_offline_or_unload' }
                        })
                    }).catch(() => { })

                    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/auth/logout`, {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${session.access_token}` },
                        keepalive: true
                    })
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                } catch (e) { }
            }
            await supabase.auth.signOut()
            navigate({ to: '/' })
        }

        const handleUnload = () => {
            // Best effort to capture tab close
            // We use standard local storage / session token without react state here
            supabase.auth.getSession().then(({ data: { session } }) => {
                if (session?.access_token) {
                    fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/user/sync-session`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${session.access_token}`
                        },
                        body: JSON.stringify({
                            action_type: 'OFFLINE',
                            description: 'Tab closed',
                            metadata: { reason: 'unload' }
                        }),
                        keepalive: true
                    }).catch(() => { })
                }
            })
        }

        window.addEventListener('offline', handleOffline)
        window.addEventListener('beforeunload', handleUnload)

        return () => {
            subscription.unsubscribe()
            window.removeEventListener('offline', handleOffline)
            window.removeEventListener('beforeunload', handleUnload)
        }
    }, [])

    // Global Recovery Guard
    useEffect(() => {
        if (!isLoading && session && typeof window !== 'undefined') {
            const isRecoveryMode = localStorage.getItem('password_recovery_mode') === 'true';
            if (isRecoveryMode && location.pathname !== '/auth/update-password') {
                navigate({ to: '/auth/update-password' });
            }
        }
    }, [location.pathname, session, isLoading, navigate]);

    const signOut = async () => {
        // Notify backend to revoke session (Fire and Forget with timeout to prevent hangs)
        const performBackendLogout = async () => {
            const { data: { session } } = await supabase.auth.getSession()
            if (session?.access_token) {
                try {
                    fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/user/sync-session`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${session.access_token}`
                        },
                        keepalive: true,
                        body: JSON.stringify({
                            action_type: 'OFFLINE',
                            description: 'User logged out',
                            metadata: { type: 'explicit_logout' }
                        })
                    }).catch(() => { })

                    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/auth/logout`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${session.access_token}`
                        },
                        keepalive: true
                    })
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                } catch (e) { }
            }
        };

        // Don't wait more than 1s for backend to process logout
        Promise.race([
            performBackendLogout(),
            new Promise(resolve => setTimeout(resolve, 1000))
        ]).finally(async () => {
            if (typeof window !== 'undefined') localStorage.removeItem('password_recovery_mode');
            await supabase.auth.signOut()
            navigate({ to: '/' })
        });
    }

    return (
        <AuthContext.Provider value={{ user, session, isLoading, signOut }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => {
    const context = useContext(AuthContext)
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider")
    }
    return context
}
