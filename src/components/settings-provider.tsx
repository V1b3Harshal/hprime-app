"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api"
import { useAuth } from "@/components/auth-provider"

interface SettingsContextType {
    preferences: Record<string, any>
    setPreferences: React.Dispatch<React.SetStateAction<Record<string, any>>>
    displayName: string
    setDisplayName: (val: string) => void
    username: string
    setUsername: (val: string) => void
    avatar: string | null
    setAvatar: (val: string | null) => void
    isLoading: boolean
    setIsLoading: (val: boolean) => void
    notifications: boolean
    setNotifications: (val: boolean) => void
    notificationSupported: boolean
    setNotificationSupported: (val: boolean) => void
    notificationPermission: NotificationPermission
    setNotificationPermission: (val: NotificationPermission) => void
    isTogglingNotifications: boolean
    setIsTogglingNotifications: (val: boolean) => void
    contentRegion: string
    setContentRegion: (val: string) => void
    isTogglingRegion: boolean
    setIsTogglingRegion: (val: boolean) => void
    fetchSettings: () => void
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined)

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth()
    const [preferences, setPreferences] = useState<Record<string, any>>({})
    const [displayName, setDisplayName] = useState("")
    const [username, setUsername] = useState("")
    const [avatar, setAvatar] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [notifications, setNotifications] = useState(true)
    const [notificationSupported, setNotificationSupported] = useState(true)
    const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default')
    const [isTogglingNotifications, setIsTogglingNotifications] = useState(false)
    const [contentRegion, setContentRegion] = useState<string>(() => {
        if (typeof document !== 'undefined') {
            const match = document.cookie.match(/(^| )hprime_region_override=([^;]+)/)
            return match ? match[2] : 'GLOBAL'
        }
        return 'GLOBAL'
    })
    const [isTogglingRegion, setIsTogglingRegion] = useState(false)

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const supported = 'Notification' in window && 'serviceWorker' in navigator
            setNotificationSupported(supported)
            if (supported) {
                setNotificationPermission(Notification.permission)
                setNotifications(Notification.permission === 'granted')
            } else {
                setNotifications(false)
            }

            const match = document.cookie.match(/(^| )hprime_region_override=([^;]+)/)
            if (match && (match[2] === 'IN' || match[2] === 'GLOBAL')) {
                setContentRegion(match[2])
            }
        }
    }, [])

    const userId = user?.id
    const isFetchingRef = useRef(false)
    const lastFetchErrorTimeRef = useRef(0)

    const fetchSettings = useCallback(async () => {
        if (!userId) {
            setIsLoading(false)
            return
        }

        if (isFetchingRef.current || (Date.now() - lastFetchErrorTimeRef.current < 10000)) {
            setIsLoading(false)
            return
        }

        isFetchingRef.current = true
        setIsLoading(true)
        try {
            const profileRes = await api.get('/v1/user/profile')
            if (profileRes.data.success) {
                const prefs = profileRes.data.data.preferences
                const dbPushPrefs = prefs?.pushNotifications ?? true
                setPreferences({
                    ghostMode: prefs?.ghostMode ?? false,
                    pushNotifications: dbPushPrefs
                })
                if (profileRes.data.data.displayName) setDisplayName(profileRes.data.data.displayName)
                if (profileRes.data.data.username) setUsername(profileRes.data.data.username)
                else if (user?.user_metadata?.username) setUsername(user.user_metadata.username)
                if (profileRes.data.data.avatar) setAvatar(profileRes.data.data.avatar)

                if (typeof window !== 'undefined' && 'Notification' in window) {
                    if (Notification.permission === 'granted') {
                        setNotifications(dbPushPrefs)
                    } else {
                        setNotifications(false)
                    }
                }

                const dbRegion = prefs?.contentRegion
                if (dbRegion && (dbRegion === 'IN' || dbRegion === 'GLOBAL')) {
                    setContentRegion(dbRegion)
                    if (typeof document !== 'undefined') {
                        document.cookie = `hprime_region_override=${dbRegion}; path=/; max-age=31536000; SameSite=Lax`
                    }
                } else if (typeof document !== 'undefined') {
                    const match = document.cookie.match(new RegExp('(^| )hprime_region_override=([^;]+)'))
                    if (match && (match[2] === 'IN' || match[2] === 'GLOBAL')) {
                        setContentRegion(match[2])
                    }
                }
            }
        } catch (e: unknown) {
            lastFetchErrorTimeRef.current = Date.now()
            console.error("Failed to fetch settings:", e)
        } finally {
            isFetchingRef.current = false
            setIsLoading(false)
        }
    }, [userId, user])

    useEffect(() => {
        if (userId) {
            const googleDisplayName = user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || ""
            const googleAvatar = user?.user_metadata?.avatar || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null
            setDisplayName(googleDisplayName)
            setAvatar(googleAvatar)
            fetchSettings()
        } else {
            setIsLoading(false)
        }
    }, [userId, fetchSettings, user])

    return (
        <SettingsContext.Provider value={{
            preferences,
            setPreferences,
            displayName,
            setDisplayName,
            username,
            setUsername,
            avatar,
            setAvatar,
            isLoading,
            setIsLoading,
            notifications,
            setNotifications,
            notificationSupported,
            setNotificationSupported,
            notificationPermission,
            setNotificationPermission,
            isTogglingNotifications,
            setIsTogglingNotifications,
            contentRegion,
            setContentRegion,
            isTogglingRegion,
            setIsTogglingRegion,
            fetchSettings
        }}>
            {children}
        </SettingsContext.Provider>
    )
}

export function useSettings() {
    const context = useContext(SettingsContext)
    if (context === undefined) {
        return {
            contentRegion: 'GLOBAL',
            setContentRegion: () => {},
            settings: {
                theme: 'dark',
                autoPlayTrailers: true,
                preferredQuality: '1080p',
                subtitlesEnabled: true,
                preferredLanguage: 'en',
                hapticsEnabled: true,
                adultContent: false
            },
            updateSetting: () => {},
            resetSettings: () => {}
        }
    }
    return context
}
