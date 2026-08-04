"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api"
import { useAuth } from "@/components/auth-provider"
import { usePanel } from "@/components/panel-provider"
import { panelEvents, notificationEmitter } from "@/lib/notification-store"

export interface Notification {
    id: string
    title: string
    body: string
    type: 'info' | 'warning' | 'update' | 'announcement' | 'personal' | 'celebration' | 'promotion' | 'error' | 'other'
    created_at: string
    is_personal?: boolean
}

interface NotificationsContextType {
    notifications: Notification[]
    readIds: Set<string>
    unreadCount: number
    loading: boolean
    activeId: string | null
    setActiveId: (id: string | null) => void
    clickedNotification: Notification | null
    setClickedNotification: (n: Notification | null) => void
    markAsRead: (id: string) => void
    markMultipleAsRead: (ids: string[]) => void
    fetchNotifications: () => void
}

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined)

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth()
    const { openPanel } = usePanel()
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [readIds, setReadIds] = useState<Set<string>>(new Set())
    const [unreadCount, setUnreadCount] = useState(0)
    const [loading, setLoading] = useState(true)
    const [activeId, setActiveId] = useState<string | null>(null)
    const [clickedNotification, setClickedNotification] = useState<Notification | null>(null)

    useEffect(() => {
        try {
            const saved = localStorage.getItem('hprime_read_notifications')
            if (saved) setReadIds(new Set(JSON.parse(saved)))
        } catch { /* ignore */ }
    }, [])

    const userId = user?.id
    const isFetchingRef = useRef(false)
    const lastFetchErrorTimeRef = useRef(0)

    const fetchNotifications = useCallback(async () => {
        if (isFetchingRef.current || (Date.now() - lastFetchErrorTimeRef.current < 10000)) {
            setLoading(false)
            return
        }
        isFetchingRef.current = true
        try {
            const endpoint = userId ? '/v1/notifications/me' : '/v1/notifications/public'
            const response = await api.get(`${endpoint}?limit=12`)
            if (response.data.success) {
                const data = response.data.data || []
                setNotifications(data)
                const savedStr = localStorage.getItem('hprime_read_notifications')
                const savedSet = savedStr ? new Set<string>(JSON.parse(savedStr)) : new Set<string>()
                setUnreadCount(data.filter((n: Notification) => !savedSet.has(n.id)).length)
            }
        } catch (err) {
            lastFetchErrorTimeRef.current = Date.now()
            console.error(err)
        } finally {
            isFetchingRef.current = false
            setLoading(false)
        }
    }, [userId])

    useEffect(() => {
        fetchNotifications()
        const interval = setInterval(fetchNotifications, 5 * 60 * 1000)
        return () => clearInterval(interval)
    }, [fetchNotifications])

    const markAsRead = useCallback((id: string) => {
        setReadIds(prev => {
            if (prev.has(id)) return prev
            const next = new Set(prev).add(id)
            localStorage.setItem('hprime_read_notifications', JSON.stringify(Array.from(next)))
            setUnreadCount(c => Math.max(0, c - 1))
            return next
        })
    }, [])

    const markMultipleAsRead = useCallback((ids: string[]) => {
        setReadIds(prev => {
            const next = new Set(prev)
            let addedCount = 0
            ids.forEach(id => {
                if (!next.has(id)) {
                    next.add(id)
                    addedCount++
                }
            })
            if (addedCount === 0) return prev
            localStorage.setItem('hprime_read_notifications', JSON.stringify(Array.from(next)))
            setUnreadCount(c => Math.max(0, c - addedCount))
            return next
        })
    }, [])

    useEffect(() => {
        const unsubscribe = panelEvents.subscribe((targetId, payload) => {
            openPanel('notifications')
            if (targetId) {
                setActiveId(targetId)
                markAsRead(targetId)
                if (payload) {
                    setClickedNotification({
                        ...payload,
                        created_at: new Date().toISOString(),
                        type: payload.type as Notification['type']
                    } as Notification)
                }
            }
            fetchNotifications()
        })
        return unsubscribe
    }, [fetchNotifications, markAsRead, openPanel])

    useEffect(() => {
        const unsubscribe = notificationEmitter.subscribe((payload) => {
            console.log("[NotificationsProvider] Realtime notification received:", payload)
            
            const newNotif: Notification = {
                id: payload.id,
                title: payload.title,
                body: payload.body,
                type: payload.type as Notification['type'],
                created_at: new Date().toISOString(),
            }

            setNotifications(prev => {
                if (prev.some(n => String(n.id) === String(newNotif.id))) return prev
                return [newNotif, ...prev]
            })

            setReadIds(prevRead => {
                if (!prevRead.has(payload.id)) {
                    setUnreadCount(c => c + 1)
                }
                return prevRead
            })
        })

        return unsubscribe
    }, [])

    return (
        <NotificationsContext.Provider value={{
            notifications,
            readIds,
            unreadCount,
            loading,
            activeId,
            setActiveId,
            clickedNotification,
            setClickedNotification,
            markAsRead,
            markMultipleAsRead,
            fetchNotifications
        }}>
            {children}
        </NotificationsContext.Provider>
    )
}

export function useNotifications(): NotificationsContextType {
    const context = useContext(NotificationsContext)
    if (context === undefined) {
        return {
            notifications: [],
            readIds: new Set<string>(),
            unreadCount: 0,
            loading: false,
            activeId: null,
            setActiveId: () => {},
            clickedNotification: null,
            setClickedNotification: () => {},
            markAsRead: () => {},
            markMultipleAsRead: () => {},
            fetchNotifications: () => {}
        }
    }
    return context
}
