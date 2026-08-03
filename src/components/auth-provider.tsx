"use client"

import { createContext, useContext, useEffect, useState, useRef } from "react"
import { Session, User } from "@supabase/supabase-js"
import { supabase } from "@/lib/supabase"
import { useNavigate, useLocation } from "@tanstack/react-router"
import { sileo } from "@/lib/custom-toast"
import { useUserStore } from "@/stores/useUserStore"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { signOutFromGoogle } from "@/lib/auth-helper"
import { checkAndApplyUpdates } from "@/lib/auto-updater"
import { api, API_BASE_URL } from "@/lib/api"

import { getDeviceId, getDeviceInfo } from "@/lib/device"

type AuthContextType = {
    user: User | null
    session: Session | null
    isLoading: boolean
    signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Cross-tab broadcast channel for instantaneous multi-tab sync (Zero network overhead)
const AUTH_SYNC_CHANNEL = "hprime_auth_sync_channel"

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [session, setSession] = useState<Session | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const navigate = useNavigate()
    const location = useLocation()
    const { setSession: setStoreSession, setLoading: setStoreLoading, logout: storeLogout } = useUserStore()
    const isHandlingSuperseded = useRef(false)

    // Helper to synchronize local React state + Zustand store in one atomic call
    const updateLocalAuthState = (newSession: Session | null) => {
        setSession(newSession)
        setUser(newSession?.user ?? null)
        setIsLoading(false)
        setStoreSession(newSession)
        setStoreLoading(false)
    }

    // Handles single active device logout when superseded by another device
    const handleSessionSuperseded = (reason?: string) => {
        if (isHandlingSuperseded.current) return
        isHandlingSuperseded.current = true

        storeLogout()
        updateLocalAuthState(null)
        if (typeof window !== 'undefined') {
            localStorage.removeItem('password_recovery_mode')
        }

        sileo.error({
            title: "Signed Out",
            description: reason || "Your account was logged in from another device."
        })

        supabase.auth.signOut().finally(() => {
            navigate({ to: '/' })
            setTimeout(() => {
                isHandlingSuperseded.current = false
            }, 2000)
        })
    }

    useEffect(() => {
        // Trigger secure background auto-updater check
        checkAndApplyUpdates().catch(() => {})

        // Initial session hydration
        supabase.auth.getSession().then(({ data: { session: initSession } }) => {
            updateLocalAuthState(initSession)
        })

        // 1. Check for hash fragment from implicit flow (e.g. cross-browser / email link verification)
        if (typeof window !== 'undefined' && window.location.hash.includes('=')) {
            const hashParams = new URLSearchParams(window.location.hash.substring(1))
            
            if (hashParams.has('error')) {
                const errorDesc = hashParams.get('error_description') || hashParams.get('error') || 'Authentication failed.'
                const formattedError = decodeURIComponent(errorDesc.replace(/\+/g, ' '))
                
                sileo.error({ title: "Verification Error", description: formattedError })
                window.history.replaceState(null, '', window.location.pathname)
            } else if (hashParams.has('access_token') && hashParams.has('refresh_token')) {
                const access_token = hashParams.get('access_token')!
                const refresh_token = hashParams.get('refresh_token')!
                
                if (hashParams.get('type') === 'recovery') {
                    localStorage.setItem('password_recovery_mode', 'true')
                }

                // Set session from URL parameters
                supabase.auth.setSession({ access_token, refresh_token }).then(({ data, error }) => {
                    if (error) {
                        sileo.error({ title: "Session Error", description: error.message })
                    } else if (data.session) {
                        updateLocalAuthState(data.session)
                    }
                    window.history.replaceState(null, '', window.location.pathname)
                })
            }
        }

        // 2. Primary Supabase Auth Listener for local tab & token refresh events
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, currentSession) => {
                // If session is revoked or user signed out remotely / on another device
                if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !currentSession)) {
                    updateLocalAuthState(null)
                    if (typeof window !== 'undefined') {
                        localStorage.removeItem('password_recovery_mode')
                    }
                    navigate({ to: '/' })
                    return
                }

                // If user logged in or token refreshed successfully
                if (currentSession) {
                    updateLocalAuthState(currentSession)
                    useAuthModalStore.getState().closeModal()
                    if (event === 'SIGNED_IN') {
                        sileo.success({ title: "Welcome back!", description: `Signed in as ${currentSession.user?.email || 'User'}` })
                        getDeviceId().then(async (deviceId) => {
                            const { name: deviceName, platform } = await getDeviceInfo()
                            api.post('/v1/auth/register-device', { deviceId, deviceName, platform }).catch(() => {})
                        }).catch(() => {})
                    }
                } else {
                    updateLocalAuthState(null)
                }
            }
        )

        // 3. Multi-Tab Cross-Tab Sync via BroadcastChannel (Native browser API — 0 network requests)
        let broadcastChannel: BroadcastChannel | null = null
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            broadcastChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL)
            broadcastChannel.onmessage = (event) => {
                const { type, action } = event.data || {}
                if (type === 'AUTH_EVENT') {
                    if (action === 'LOGOUT') {
                        storeLogout()
                        updateLocalAuthState(null)
                        localStorage.removeItem('password_recovery_mode')
                        navigate({ to: '/' })
                    } else if (action === 'LOGIN_OR_SWITCH') {
                        supabase.auth.getSession().then(({ data: { session: freshSession } }) => {
                            updateLocalAuthState(freshSession)
                        })
                    }
                }
            }
        }

        // 4. Handle 401 SESSION_DISPLACED custom event from api.ts
        const handleSupersededEvent = (e: Event) => {
            const customEvt = e as CustomEvent<{ reason?: string }>
            handleSessionSuperseded(customEvt.detail?.reason)
        }
        window.addEventListener('hprime:session-displaced', handleSupersededEvent)

        // Fallback for multi-tab storage listener
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === 'supabase.auth.token' || e.key?.includes('auth-token')) {
                supabase.auth.getSession().then(({ data: { session: freshSession } }) => {
                    updateLocalAuthState(freshSession)
                })
            }
        }
        window.addEventListener('storage', handleStorageChange)

        return () => {
            subscription.unsubscribe()
            window.removeEventListener('storage', handleStorageChange)
            window.removeEventListener('hprime:session_superseded', handleSupersededEvent)
            if (broadcastChannel) broadcastChannel.close()
        }
    }, [navigate, setStoreLoading, setStoreSession, storeLogout])

    // Lightweight & Free-Tier Safe Visibility/Focus Check (Zero idle WebSocket quota drain)
    useEffect(() => {
        if (!session?.access_token) return

        const checkSessionActiveStatus = async () => {
            try {
                // Lightweight ping to backend auth-protected endpoint
                await api.get('/v1/user/watchlist', { _skipCache: true } as any)
            } catch (err: any) {
                const resData = err?.response?.data
                const isDisplaced = err?.response?.status === 401 && (resData?.code === 'SESSION_DISPLACED' || resData?.code === 'SESSION_SUPERSEDED')
                if (isDisplaced) {
                    handleSessionSuperseded(resData?.message || "Your account was logged in from another device.")
                }
            }
        }

        // Check only when user switches back to the tab/window
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                checkSessionActiveStatus()
            }
        }

        window.addEventListener('visibilitychange', handleVisibilityChange)
        window.addEventListener('focus', checkSessionActiveStatus)

        return () => {
            window.removeEventListener('visibilitychange', handleVisibilityChange)
            window.removeEventListener('focus', checkSessionActiveStatus)
        }
    }, [session?.access_token])

    // Global Password Recovery Guard
    useEffect(() => {
        if (!isLoading && session && typeof window !== 'undefined') {
            const isRecoveryMode = localStorage.getItem('password_recovery_mode') === 'true'
            if (isRecoveryMode && (location.pathname as string) !== '/auth/update-password') {
                navigate({ to: '/auth/update-password' as any })
            }
        }
    }, [location.pathname, session, isLoading, navigate])

    const signOut = async () => {
        // Broadcast LOGOUT signal to all other tabs instantly before firing local signout
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            try {
                const bc = new BroadcastChannel(AUTH_SYNC_CHANNEL)
                bc.postMessage({ type: 'AUTH_EVENT', action: 'LOGOUT' })
                bc.close()
            } catch (e) {
                console.warn('Failed to broadcast auth logout signal:', e)
            }
        }

        // Notify backend service to revoke session (fire-and-forget with 1s safety limit)
        const performBackendLogout = async () => {
            const { data: { session: curSession } } = await supabase.auth.getSession()
            if (curSession?.access_token) {
                try {
                    await fetch(`${API_BASE_URL}/v1/auth/logout`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${curSession.access_token}`
                        },
                        keepalive: true
                    }).catch(() => {})
                } catch (e) {
                    console.warn('Backend logout call error:', e)
                }
            }
        }

        Promise.race([
            performBackendLogout(),
            new Promise(resolve => setTimeout(resolve, 1000))
        ]).finally(async () => {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('password_recovery_mode')
            }
            storeLogout()
            updateLocalAuthState(null)
            await signOutFromGoogle()
            await supabase.auth.signOut()
            navigate({ to: '/' })
        })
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
        return {
            user: null,
            session: null,
            loading: false,
            isAuthModalOpen: false,
            openAuthModal: () => {},
            closeAuthModal: () => {},
            signInWithGoogle: async () => {},
            signOut: async () => {}
        }
    }
    return context
}
