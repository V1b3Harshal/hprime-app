"use client"

import { useEffect, useRef, useCallback, useState } from "react"
import { useLocation } from "@tanstack/react-router"
import { supabase } from "@/lib/supabase"
import { api, API_BASE_URL } from "@/lib/api"
import { useAuth } from "@/components/auth-provider"
import { initAnalytics, trackEvent, identifyUser } from "@/lib/analytics"

// Initialize Analytics immediately on module load if in browser
if (typeof window !== 'undefined') {
    initAnalytics()
}

import { getTabId } from "@/lib/tab-id"

export function GlobalActivityTracker() {
    const { user, isLoading: loading } = useAuth()
    const location = useLocation()
    const pathname = location.pathname
    const searchParams = new URLSearchParams(location.search)
    const lastTrackedPath = useRef<string | null>(null)
    const lastTrackedParams = useRef<string>("")

    // 3. TAB CONFLICT DETECTION (Top Level)
    const [tabId] = useState(() => getTabId())

    // STATE DETECTION (Hoisted state)
    const activityStateRef = useRef('active')

    // Function: Send SyncSession API (Hoisted)
    const sendSyncSession = useCallback(async (action?: string, metadata: Record<string, unknown> = {}) => {
        let currentAction = action || (pathname === '/' ? 'Browsing Home' : `Browsing ${pathname}`)
        // Clean Logic
        if (pathname.includes('/watch/')) currentAction = 'Watching Content'
        else if (pathname.includes('/admin')) currentAction = 'Managing Console'

        const pageTitle = document.title.split(' - ')[0] || pathname
        const provider = searchParams.get('provider')
        const season = searchParams.get('s')
        const episode = searchParams.get('e')
        const mediaId = searchParams.get('mediaId') || searchParams.get('id')
        const mediaType = searchParams.get('mediaType') || searchParams.get('type')

        if (provider) {
            if (season && episode) currentAction = `Watching ${pageTitle} S${season}:E${episode} on ${provider}`
            else currentAction = `Watching ${pageTitle} on ${provider}`
        } else if (pathname.includes('/watch/') || pathname.includes('/movie/') || pathname.includes('/tv/')) {
            if (pageTitle && pageTitle !== 'Hprime') currentAction = `Browsing ${pageTitle}`
        } else if (mediaId && mediaType) {
            if (pageTitle && pageTitle !== 'Hprime') currentAction = `Browsing ${pageTitle}`
            else currentAction = `Browsing ${mediaType === 'tv' ? 'TV Show' : 'Movie'} Details`
        }

        try {
            // We no longer check vibe_session_token because tab isolation is removed

            const token = (await supabase.auth.getSession()).data.session?.access_token
            if (!token) return

            const response = await fetch(`${API_BASE_URL}/v1/user/sync-session`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({
                    path: pathname,
                    action: currentAction,
                    metadata: {
                        ...metadata,
                        title: pageTitle,
                        status: activityStateRef.current,
                        tabId,
                        provider,
                        season,
                        episode
                    }
                })
            })

            if (response.status === 401 || response.status === 409) {
                const resData = await response.json().catch(() => ({}))
                if (resData?.code === 'SESSION_DISPLACED' || resData?.code === 'SESSION_SUPERSEDED') {
                    const detail = {
                        activeDeviceName: resData?.activeDeviceName || 'Another Device',
                        message: resData?.message || 'Your account was accessed on another device.'
                    }
                    if (typeof window !== 'undefined') {
                        (window as any).__hprime_displaced_info = detail
                        window.dispatchEvent(new CustomEvent('hprime:session-displaced', { detail }))
                    }
                    return
                }
                // Genuine session expiration/revocation (e.g. invalid JWT grant)
                console.warn("Session expired/revoked. Force logout.")
                await supabase.auth.signOut().catch(() => {})
                window.location.href = '/login?error=session_expired'
                return
            }
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (_e) { }

        trackEvent('$pageview', { path: pathname, action: currentAction })
    }, [pathname, searchParams, tabId])

        // We no longer forcibly log out users based on concurrent tabs. 
        // Supabase native auth and backend rules will govern concurrent usage limit without abrupt kicks here.

    useEffect(() => {
        // Wait for auth to load before tracking
        if (loading) return
        if (!user) return
        // Doing this client side via aggressive polling and real-time channels was redundant and resource-heavy.

        // 1. Identify User in PostHog
        identifyUser(user.id, {
            name: user.user_metadata?.display_name || 'User',
            username: user.user_metadata?.username,
            avatar: user.user_metadata?.avatar
        })

        // 2. SCALABLE ACTIVITY TRACKING (SyncSession vs Presence)
        // For < 500 users, Presence is fine. For 10k+, we use API SyncSessions.
        // We will default to SyncSessions for non-admins to save connections.

        const isAdmin = user?.user_metadata?.role === 'admin' || user?.app_metadata?.role === 'admin'

        // 2. STATE DETECTION (Idle/Active/Background)
        let idleTimer: ReturnType<typeof setTimeout>

        const resetIdle = () => {
            if (activityStateRef.current === 'idle') {
                activityStateRef.current = 'active'
                // Trigger immediate sync-session on waking up
                sendSyncSession()
            }
            clearTimeout(idleTimer)
            idleTimer = setTimeout(() => {
                activityStateRef.current = 'idle'
                // Trigger sync-session on going idle
                sendSyncSession()
            }, 60000) // 1 minute idle threshold
        }

        const onVisibilityChange = () => {
            if (document.hidden) {
                activityStateRef.current = 'background'
            } else {
                activityStateRef.current = 'active'
                resetIdle()
            }
            sendSyncSession()
        }

        // Attach Listeners
        if (typeof window !== 'undefined') {
            window.addEventListener('mousemove', resetIdle)
            window.addEventListener('keydown', resetIdle)
            window.addEventListener('scroll', resetIdle)
            window.addEventListener('click', resetIdle)
            document.addEventListener('visibilitychange', onVisibilityChange)
            resetIdle() // Start timer
        }



        let cleanup = () => { }

        if (isAdmin) {
            // ADMINS: Join Presence Channel (so they can see each other, or for debug)
            // But they mainly consume data via API now.
            const channel = supabase.channel('global-activity', {
                config: { presence: { key: user.id } },
            })
            channel.subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    await channel.track({
                        user_id: user.id,
                        online_at: new Date().toISOString()
                    })
                }
            })
            cleanup = () => { channel.unsubscribe() }
        } else {
            // REGULAR USERS: SyncSession Interval (5 mins)
            // Initial sync-session
            sendSyncSession()
            const syncSessionInterval = setInterval(() => sendSyncSession(), 300000)
            cleanup = () => { clearInterval(syncSessionInterval) }
        }

        // 3. Listen for Custom Trace Events (Trigger immediate sync-session update)
        const handleTrace = (e: Event) => {
            const customEvent = e as CustomEvent
            const { action, metadata } = customEvent.detail
            sendSyncSession(action, metadata)
        }
        window.addEventListener('app-trace', handleTrace)

        // Update on path or search params change
        const currentParamsStr = searchParams.toString()
        if (lastTrackedPath.current !== pathname || lastTrackedParams.current !== currentParamsStr) {
            sendSyncSession()
            lastTrackedPath.current = pathname
            lastTrackedParams.current = currentParamsStr
        }

        return () => {
            cleanup()
            window.removeEventListener('app-trace', handleTrace)
            // Cleanup Activity Listeners
            clearTimeout(idleTimer)
            window.removeEventListener('mousemove', resetIdle)
            window.removeEventListener('keydown', resetIdle)
            window.removeEventListener('scroll', resetIdle)
            window.removeEventListener('click', resetIdle)
            document.removeEventListener('visibilitychange', onVisibilityChange)
        }
    }, [user?.id, pathname, searchParams, loading, sendSyncSession])

    return null // Invisible component
}

/**
 * Utility to trigger a tracking event from anywhere
 */
export const traceAction = (action: string, metadata: Record<string, unknown> = {}) => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app-trace', { detail: { action, metadata } }))
    }
}
