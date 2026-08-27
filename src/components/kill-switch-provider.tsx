"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/useUserStore'
import { BannedScreen } from '@/components/screens/banned-screen'
import { MaintenanceScreen } from '@/components/screens/maintenance-screen'
import { getDeviceIdSync } from '@/lib/device'

interface KillSwitchContextType {
    isBanned: (tmdbId: number) => boolean
    getProviderStatus: (providerId: string) => { isDisabled: boolean; message?: string }
}

export const KillSwitchContext = createContext<KillSwitchContextType | undefined>(undefined)

/**
 * KillSwitchProvider — Real-time enforcement gateway for Content Bans, User Bans, and Maintenance.
 * Listens to Supabase broadcast channel 'global-updates' for sub-second admin execution.
 */
export function KillSwitchProvider({ children }: { children: ReactNode }) {
    const user = useUserStore((s) => s.user)
    const logout = useUserStore((s) => s.logout)

    const [blacklistedItems, setBlacklistedItems] = useState<Set<number>>(new Set())
    const [disabledProviders, setDisabledProviders] = useState<Map<string, string>>(new Map())
    const [isUserBanned, setIsUserBanned] = useState(false)
    const [banReason, setBanReason] = useState<string | undefined>(undefined)
    const [isMaintenanceMode, setIsMaintenanceMode] = useState(false)
    const [maintenanceMessage, setMaintenanceMessage] = useState<string | undefined>(undefined)

    useEffect(() => {
        // Initial Fetch
        const fetchInitialState = async () => {
            try {
                const [{ data: blData }, { data: prData }] = await Promise.all([
                    supabase.from('blacklisted_content').select('tmdb_id'),
                    supabase.from('provider_status').select('*')
                ])

                if (blData) {
                    setBlacklistedItems(new Set(blData.map((i: any) => Number(i.tmdb_id))))
                }
                if (prData) {
                    const disabled = new Map<string, string>()
                    prData.forEach((p: any) => {
                        if (!p.is_enabled) {
                            disabled.set(p.provider_id, p.status_message || 'This provider is currently disabled by admin.')
                        }
                    })
                    setDisabledProviders(disabled)
                }
            } catch {
                // Ignore initial offline errors
            }
        }

        fetchInitialState()

        // Subscribe to real-time admin broadcast channel
        const channel = supabase.channel('global-updates')
            // 1. Content Banned in Real-time
            .on('broadcast', { event: 'content-banned' }, (payload: any) => {
                const tmdbId = Number(payload.payload?.tmdb_id)
                if (tmdbId) {
                    setBlacklistedItems(prev => new Set([...prev, tmdbId]))
                    // If video player is currently playing this banned title, kill it immediately
                    if (typeof window !== 'undefined' && typeof (window as any).__hprimeActiveVideoCloseHandler === 'function') {
                        (window as any).__hprimeActiveVideoCloseHandler()
                    }
                }
            })
            // 2. Content Unbanned in Real-time
            .on('broadcast', { event: 'content-unbanned' }, (payload: any) => {
                const tmdbId = Number(payload.payload?.tmdb_id)
                if (tmdbId) {
                    setBlacklistedItems(prev => {
                        const next = new Set(prev)
                        next.delete(tmdbId)
                        return next
                    })
                }
            })
            // 3. Provider Kill-Switch in Real-time
            .on('broadcast', { event: 'provider-updated' }, (payload: any) => {
                const p = payload.payload
                if (p?.provider_id) {
                    setDisabledProviders(prev => {
                        const next = new Map(prev)
                        if (p.is_enabled) {
                            next.delete(p.provider_id)
                        } else {
                            next.set(p.provider_id, p.status_message || 'This provider is currently disabled by admin.')
                        }
                        return next
                    })
                }
            })
            // 4. Live User Ban Enforcement
            .on('broadcast', { event: 'user-banned' }, (payload: any) => {
                const targetUserId = payload.payload?.user_id
                const targetDeviceId = payload.payload?.device_id
                const currentDeviceId = getDeviceIdSync()

                if ((user && user.id === targetUserId) || (currentDeviceId && currentDeviceId === targetDeviceId)) {
                    // Instantly kill active video stream
                    if (typeof window !== 'undefined' && typeof (window as any).__hprimeActiveVideoCloseHandler === 'function') {
                        (window as any).__hprimeActiveVideoCloseHandler()
                    }
                    setIsUserBanned(true)
                    setBanReason(payload.payload?.reason || "Your account has been suspended by administration.")
                    logout()
                }
            })
            // 5. Emergency Maintenance Mode in Real-time
            .on('broadcast', { event: 'maintenance-updated' }, (payload: any) => {
                if (payload.payload?.enabled) {
                    // Instantly kill active video stream
                    if (typeof window !== 'undefined' && typeof (window as any).__hprimeActiveVideoCloseHandler === 'function') {
                        (window as any).__hprimeActiveVideoCloseHandler()
                    }
                    setIsMaintenanceMode(true)
                    setMaintenanceMessage(payload.payload?.message)
                } else {
                    setIsMaintenanceMode(false)
                }
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [user, logout])

    const isBanned = (tmdbId: number) => blacklistedItems.has(Number(tmdbId))
    const getProviderStatus = (providerId: string) => ({
        isDisabled: disabledProviders.has(providerId),
        message: disabledProviders.get(providerId)
    })

    if (isUserBanned) {
        return <BannedScreen reason={banReason} />
    }

    if (isMaintenanceMode) {
        return <MaintenanceScreen message={maintenanceMessage} />
    }

    return (
        <KillSwitchContext.Provider value={{ isBanned, getProviderStatus }}>
            {children}
        </KillSwitchContext.Provider>
    )
}

export function useKillSwitch() {
    const context = useContext(KillSwitchContext)
    if (!context) {
        return {
            isBanned: () => false,
            getProviderStatus: () => ({ isDisabled: false })
        }
    }
    return context
}
