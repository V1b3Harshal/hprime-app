"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api"
import { useAuth } from "@/components/auth-provider"

export interface UserMediaItem {
    id: string
    content_id: string
    title: string
    posterPath?: string
    backdropPath?: string
    type: "movie" | "tv"
    progress?: number
    watched_duration?: number
    total_duration?: number
    completion_percentage?: number
    last_watched?: string
    season?: number
    episode?: number
}

interface UserContentContextType {
    myList: UserMediaItem[]
    continueWatching: UserMediaItem[]
    loadingMyList: boolean
    loadingCW: boolean
    isInMyList: (id: string | number) => boolean
    toggleMyList: (item: { id: string | number; type: "movie" | "tv"; title: string; posterPath?: string }) => Promise<void>
    addToContinueWatching: (item: { 
        id: string | number
        type: "movie" | "tv"
        title?: string
        posterPath?: string
        backdropPath?: string
        season?: number
        episode?: number
        watched_duration?: number
        total_duration?: number
        completion_percentage?: number
    }) => void
    refetch: () => void
}

const UserContentContext = createContext<UserContentContextType | undefined>(undefined)

// Helper: Smart Resume Cutoff calculation
const calculateSmartProgress = (watched?: number, total?: number, rawPct?: number) => {
    const w = watched || 0
    const t = total || 0
    let pct = rawPct !== undefined ? rawPct : (t > 0 ? Math.min((w / t) * 100, 100) : 0)

    // 1. Started < 60s or < 1% -> Treat as 0% (Start from beginning)
    if (w < 60 || pct < 1) {
        return { watched_duration: 0, total_duration: t, completion_percentage: 0 }
    }
    // 2. Stopped with < 3% remaining or >= 97% completion (credits) -> Mark 100% completed
    if (pct >= 97 || (t > 0 && t - w <= 30)) {
        return { watched_duration: 0, total_duration: t, completion_percentage: 100 }
    }

    return { watched_duration: w, total_duration: t, completion_percentage: Math.round(pct) }
}

function normalizeItem(raw: Record<string, unknown>): UserMediaItem {
    const contentId = String(raw.content_id || raw.contentId || raw.id || "")
    const type = (raw.content_type || raw.contentType || raw.media_type || raw.type || "movie") as "movie" | "tv"
    
    // Parse season and episode from content_id if TV show
    let rootId = contentId
    let season: number | undefined
    let episode: number | undefined
    
    if (type === "tv" && contentId.includes("-")) {
        const parts = contentId.split("-")
        rootId = parts[0]
        season = parseInt(parts[1], 10)
        episode = parseInt(parts[2], 10)
    }
    
    const rawPct = typeof raw.completion_percentage === "number"
        ? raw.completion_percentage
        : typeof raw.progress === "number"
            ? raw.progress
            : 0

    const watched = typeof raw.watched_duration === "number" ? raw.watched_duration : 0
    const total = typeof raw.total_duration === "number" ? raw.total_duration : 0

    const smart = calculateSmartProgress(watched, total, rawPct)

    return {
        id: rootId,
        content_id: contentId,
        title: (raw.title || raw.name || "Untitled") as string,
        posterPath: (raw.posterPath || raw.poster_path) as string | undefined,
        backdropPath: (raw.backdropPath || raw.backdrop_path) as string | undefined,
        type,
        progress: smart.completion_percentage,
        watched_duration: smart.watched_duration,
        total_duration: smart.total_duration,
        completion_percentage: smart.completion_percentage,
        last_watched: (raw.last_watched || raw.updated_at || new Date().toISOString()) as string,
        season,
        episode,
    }
}

const getTimestamp = (isoOrDbString?: string) => {
    if (!isoOrDbString) return 0
    const parsed = Date.parse(isoOrDbString)
    return isNaN(parsed) ? 0 : parsed
}

export function UserContentProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth()
    const userId = user?.id
    const [myList, setMyList] = useState<UserMediaItem[]>([])
    const [continueWatching, setContinueWatching] = useState<UserMediaItem[]>([])
    const [loadingMyList, setLoadingMyList] = useState(true)
    const [loadingCW, setLoadingCW] = useState(true)
    const myListIdSet = useRef<Set<string>>(new Set())
    const fetchCount = useRef(0)

    // Load local storage items on initial mount for 0ms Instant Loading
    useEffect(() => {
        if (typeof window !== "undefined") {
            try {
                const saved = localStorage.getItem("hprime_cw_list_v2")
                if (saved) {
                    const parsed: UserMediaItem[] = JSON.parse(saved)
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setContinueWatching(parsed)
                        setLoadingCW(false)
                    }
                }
            } catch {}
        }
    }, [])

    // State updater helper that automatically persists to localStorage
    const updateContinueWatchingState = useCallback((updater: (prev: UserMediaItem[]) => UserMediaItem[]) => {
        setContinueWatching(prev => {
            const next = updater(prev)
            if (typeof window !== "undefined") {
                try {
                    localStorage.setItem("hprime_cw_list_v2", JSON.stringify(next))
                } catch {}
            }
            return next
        })
    }, [])

    const fetchData = useCallback(async () => {
        if (!userId) {
            setLoadingMyList(false)
            setLoadingCW(false)
            return
        }

        const tick = ++fetchCount.current

        // Fetch My List (Watchlist)
        try {
            const resp = await api.get("/v1/user/watchlist")
            if (tick !== fetchCount.current) return
            const raw: Record<string, unknown>[] = resp.data?.data || resp.data || []
            const items = Array.isArray(raw) ? raw.map(normalizeItem) : []
            setMyList(items)
            myListIdSet.current = new Set(items.map(i => String(i.id)))
        } catch (err) {
            console.warn("Failed to fetch watchlist, keeping existing data:", err)
        } finally {
            if (tick === fetchCount.current) setLoadingMyList(false)
        }

        // Fetch continue-watching (limit 30)
        try {
            const resp = await api.get("/v1/user/continue-watching?limit=30")
            if (tick !== fetchCount.current) return
            const raw: Record<string, unknown>[] = resp.data?.data || resp.data || []
            
            // Normalize all items
            const normalized = Array.isArray(raw) ? raw.map(normalizeItem) : []
            
            // Dedupe by root TMDB ID — keep the most recently watched episode per show
            const uniqueItems: UserMediaItem[] = []
            const seenRootIds = new Set<string>()
            for (const item of normalized) {
                const rootId = String(item.id)
                if (!seenRootIds.has(rootId)) {
                    seenRootIds.add(rootId)
                    uniqueItems.push(item)
                }
            }
            
            // Reconcile function to merge optimistic updates with server responses
            const reconcile = (serverList: UserMediaItem[], localList: UserMediaItem[]): UserMediaItem[] => {
                const reconciled = serverList.map(serverItem => {
                    const localItem = localList.find(i => String(i.id) === String(serverItem.id))
                    if (localItem) {
                        const localTime = getTimestamp(localItem.last_watched)
                        const serverTime = getTimestamp(serverItem.last_watched)
                        if (localTime > serverTime) {
                            return localItem
                        }
                    }
                    return serverItem
                })

                const serverIds = new Set(reconciled.map(i => String(i.id)))
                const justStarted = localList.filter(i => !serverIds.has(String(i.id)))

                return [...justStarted, ...reconciled]
                    .sort((a, b) => getTimestamp(b.last_watched) - getTimestamp(a.last_watched))
                    .slice(0, 30)
            }

            updateContinueWatchingState(prev => reconcile(uniqueItems, prev))
            setLoadingCW(false)

            // Perform enrichment for legacy items missing posters in background
            const legacyItems = uniqueItems.filter(item => !item.posterPath)
            if (legacyItems.length > 0) {
                Promise.allSettled(
                    legacyItems.map(async (item) => {
                        try {
                            const detailsResp = await api.get(`/${item.type}/${item.id}`)
                            const details = detailsResp.data?.data || detailsResp.data
                            if (details) {
                                return {
                                    id: item.id,
                                    posterPath: details.posterPath || details.poster_path || undefined,
                                    backdropPath: details.backdropPath || details.backdrop_path || undefined,
                                    title: details.title || details.name || item.title
                                }
                            }
                        } catch (e) {
                            console.warn(`Failed to enrich legacy content details for ${item.type} ${item.id}:`, e)
                        }
                        return null
                    })
                ).then((results) => {
                    if (tick !== fetchCount.current) return
                    const enrichedMap = new Map<string, { posterPath?: string; backdropPath?: string; title?: string }>()
                    
                    for (const res of results) {
                        if (res.status === "fulfilled" && res.value && res.value.id) {
                            enrichedMap.set(res.value.id, {
                                posterPath: res.value.posterPath,
                                backdropPath: res.value.backdropPath,
                                title: res.value.title
                            })
                        }
                    }

                    if (enrichedMap.size > 0) {
                        updateContinueWatchingState(prev => prev.map(item => {
                            const enriched = enrichedMap.get(String(item.id))
                            if (enriched) {
                                return {
                                    ...item,
                                    posterPath: item.posterPath || enriched.posterPath,
                                    backdropPath: item.backdropPath || enriched.backdropPath,
                                    title: item.title === "Untitled" && enriched.title ? enriched.title : item.title
                                }
                            }
                            return item
                        }))
                    }
                })
            }
        } catch (err) {
            console.warn("Failed to fetch continue watching, keeping existing data:", err)
        } finally {
            if (tick === fetchCount.current) setLoadingCW(false)
        }
    }, [userId, updateContinueWatchingState])

    useEffect(() => {
        fetchData()
    }, [fetchData])

    const isInMyList = useCallback((id: string | number) => {
        return myListIdSet.current.has(String(id))
    }, [])

    const toggleMyList = useCallback(async (item: {
        id: string | number
        type: "movie" | "tv"
        title: string
        posterPath?: string
    }) => {
        const id = String(item.id)
        const inList = myListIdSet.current.has(id)

        // Optimistic UI Update
        if (inList) {
            myListIdSet.current.delete(id)
            setMyList(prev => prev.filter(f => String(f.id) !== id))
        } else {
            myListIdSet.current.add(id)
            setMyList(prev => [...prev, {
                id,
                content_id: id,
                title: item.title,
                type: item.type,
                posterPath: item.posterPath
            }])
        }

        try {
            await api.post("/v1/user/watchlist/toggle", {
                contentId: id,
                contentType: item.type,
                title: item.title,
                posterPath: item.posterPath
            })
        } catch (err) {
            console.error("Failed to toggle watchlist:", err)
            if (inList) {
                myListIdSet.current.add(id)
                setMyList(prev => [...prev, {
                    id,
                    content_id: id,
                    title: item.title,
                    type: item.type,
                    posterPath: item.posterPath
                }])
            } else {
                myListIdSet.current.delete(id)
                setMyList(prev => prev.filter(f => String(f.id) !== id))
            }
        }
    }, [])

    // Optimistic: instantly push a just-watched item to Continue Watching with Local-First & Smart Cutoff
    const addToContinueWatching = useCallback((item: {
        id: string | number
        type: "movie" | "tv"
        title?: string
        posterPath?: string
        backdropPath?: string
        season?: number
        episode?: number
        watched_duration?: number
        total_duration?: number
        completion_percentage?: number
    }) => {
        const id = String(item.id)
        const contentId = item.type === "tv" && item.season && item.episode
            ? `${id}-${item.season}-${item.episode}`
            : id

        updateContinueWatchingState(prev => {
            const existing = prev.find(i => String(i.id) === id)
            
            const watched = item.watched_duration !== undefined ? item.watched_duration : existing?.watched_duration
            const total = item.total_duration !== undefined ? item.total_duration : existing?.total_duration
            const rawPct = item.completion_percentage !== undefined ? item.completion_percentage : existing?.completion_percentage

            const smart = calculateSmartProgress(watched, total, rawPct)

            const mergedItem: UserMediaItem = {
                id,
                content_id: contentId,
                title: item.title || existing?.title || "Untitled",
                posterPath: item.posterPath || existing?.posterPath,
                backdropPath: item.backdropPath || existing?.backdropPath,
                type: item.type,
                watched_duration: smart.watched_duration,
                total_duration: smart.total_duration,
                completion_percentage: smart.completion_percentage,
                progress: smart.completion_percentage,
                last_watched: new Date().toISOString(),
                season: item.season !== undefined ? item.season : existing?.season,
                episode: item.episode !== undefined ? item.episode : existing?.episode,
            }

            // Remove any existing entry for this root ID, then prepend to top
            const filtered = prev.filter(i => String(i.id) !== id)
            return [mergedItem, ...filtered].slice(0, 30)
        })
    }, [updateContinueWatchingState])

    return (
        <UserContentContext.Provider value={{
            myList,
            continueWatching,
            loadingMyList,
            loadingCW,
            isInMyList,
            toggleMyList,
            addToContinueWatching,
            refetch: fetchData
        }}>
            {children}
        </UserContentContext.Provider>
    )
}

export function useUserContent() {
    const context = useContext(UserContentContext)
    if (context === undefined) {
        return {
            watchlist: [],
            favorites: [],
            history: [],
            ratings: {},
            isLoading: false,
            isInWatchlist: () => false,
            isInFavorites: () => false,
            getRating: () => 0,
            addToWatchlist: async () => {},
            removeFromWatchlist: async () => {},
            toggleWatchlist: async () => {},
            addToFavorites: async () => {},
            removeFromFavorites: async () => {},
            toggleFavorites: async () => {},
            addToHistory: async () => {},
            removeFromHistory: async () => {},
            clearHistory: async () => {},
            setRating: async () => {},
            removeRating: async () => {},
            refreshAll: async () => {}
        }
    }
    return context
}
