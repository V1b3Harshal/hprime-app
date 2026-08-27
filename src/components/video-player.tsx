/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { ExoPlayerNative, canUseNativePlayer } from "@/lib/exo-native"
import { NativeHlsPlayer } from "./NativeHlsPlayer"
import { getAdapter } from "@/lib/engine/provider-registry"
import { getDirectResolver, isDirectSource } from "@/lib/engine/direct-resolvers"
import { api, getApiBaseUrl } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { AnimatedHPrimeLogo } from "@/components/animated-hprime-logo"
import { traceAction } from "@/components/activity-tracker"
import { useUserContent } from "@/components/user-content-provider"
import { isPhoneDevice, getDeviceIdSync } from "@/lib/device"
import posthog from "posthog-js"

// --- 1. SEPARATE PARSING LAYER ---
export interface PlaybackStats {
    currentTime?: number
    duration?: number
    isEnded?: boolean
    episodeChange?: { season: number; episode: number }
    genericError?: string
}

export function parseProviderMessage(origin: string, rawData: any, tmdbId: number): PlaybackStats | null {
    if (!rawData) return null

    const isShielded = rawData?.source === 'hprime_player_shield'
    const trueOrigin = isShielded ? rawData.origin : origin
    const rawPayload = isShielded ? rawData.data : rawData

    if (!trueOrigin || !rawPayload) return null

    let payload = rawPayload
    if (typeof rawPayload === 'string') {
        if (!rawPayload.startsWith('{') && !rawPayload.startsWith('[')) return null
        try { payload = JSON.parse(rawPayload) } catch { return null }
    }

    const stats: PlaybackStats = {}
    let extractedTime: number | undefined
    let extractedDuration: number | undefined

    if (trueOrigin === 'https://peachify.top' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime
        extractedDuration = payload.data.duration
    } else if (trueOrigin && trueOrigin.includes('vidking.net') && payload?.type === 'PLAYER_EVENT' && payload?.data) {
        extractedTime = payload.data.currentTime
        extractedDuration = payload.data.duration
    } else if (trueOrigin === 'https://vidlink.pro' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime
        extractedDuration = payload.data.duration
    } else if (trueOrigin === 'https://player.videasy.net' && payload) {
        extractedTime = payload.timestamp
        extractedDuration = payload.duration
    } else if (trueOrigin === 'https://player.vidzee.wtf' && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime
        extractedDuration = payload.data.duration
    } else if (trueOrigin === 'https://vidnest.fun') {
        extractedTime = payload?.type === 'PLAYER_EVENT' ? payload.data?.currentTime : payload?.currentTime
        extractedDuration = payload?.type === 'PLAYER_EVENT' ? payload.data?.duration : payload?.duration
    } else if (trueOrigin && trueOrigin.includes('vidrock.ru') && payload?.type === 'PLAYER_EVENT' && payload.data) {
        extractedTime = payload.data.currentTime
        extractedDuration = payload.data.duration
    } else if (trueOrigin === 'https://cinesrc.st' && payload) {
        if (payload.type === 'cinesrc:timeupdate' || payload.type === 'cinesrc:seeking' || payload.type === 'cinesrc:seeked') {
            extractedTime = payload.currentTime
            extractedDuration = payload.duration
        } else if (payload.type === 'cinesrc:loadedmetadata') {
            extractedDuration = payload.duration
        }
    } else if ((trueOrigin === 'https://player.zxcstream.xyz' || trueOrigin === 'https://zxcstream.xyz') && payload) {
        if (payload.type === 'PLAYER_EVENT' && payload.data) {
            extractedTime = payload.data.currentTime
            extractedDuration = payload.data.duration
        } else {
            extractedTime = payload.currentTime
            extractedDuration = payload.duration
        }
    } else if ((trueOrigin === 'https://player.vidlove.cc' || trueOrigin === 'https://vidlove.cc') && payload) {
        if (payload.type === 'timeupdate' || payload.type === 'PLAYER_EVENT') {
            extractedTime = payload.currentTime || payload.data?.currentTime
            extractedDuration = payload.duration || payload.data?.duration
        } else {
            extractedTime = payload.currentTime
            extractedDuration = payload.duration
        }
    } else if ((trueOrigin === 'https://player.cinezo.live' || trueOrigin === 'https://cinezo.live') && payload) {
        if (payload.type === 'PLAYER_EVENT' && payload.data) {
            extractedTime = payload.data.currentTime
            extractedDuration = payload.data.duration
        } else if (payload.type === 'timeupdate' || payload.currentTime !== undefined) {
            extractedTime = payload.currentTime
            extractedDuration = payload.duration
        }
    } else if ((trueOrigin === 'https://screenscape.me' || trueOrigin === 'https://embed.screenscape.me') && payload) {
        if (payload.type === 'PLAYER_EVENT' && payload.data) {
            extractedTime = payload.data.currentTime
            extractedDuration = payload.data.duration
        } else if (payload.type === 'timeupdate' || payload.currentTime !== undefined) {
            extractedTime = payload.currentTime
            extractedDuration = payload.duration
        }
    }

    if (typeof extractedTime === 'number' && !isNaN(extractedTime)) stats.currentTime = extractedTime
    if (typeof extractedDuration === 'number' && !isNaN(extractedDuration)) stats.duration = extractedDuration

    const genericEventName = payload?.type === 'PLAYER_EVENT' ? payload?.data?.event : payload?.event
    const genericErrorStr = payload?.type === 'PLAYER_EVENT' ? (payload?.data?.error || payload?.data?.message) : (payload?.error || payload?.message)
    if (genericEventName === 'error' || payload?.type === 'error' || genericEventName === 'Error') {
        stats.genericError = typeof genericErrorStr === 'string' ? genericErrorStr : JSON.stringify(genericErrorStr || payload)
    }

    if (genericEventName === 'ended' || payload?.type === 'ended') stats.isEnded = true

    if (trueOrigin === 'https://peachify.top') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId]
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        }
    } else if (trueOrigin === 'https://vidcore.net') {
        if (payload?.mediaId && payload.mediaType === 'tv') {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) }
        }
    } else if (trueOrigin && trueOrigin.includes('vidking.net')) {
        if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) }
        }
    } else if (trueOrigin === 'https://vidlink.pro') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId]
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) }
        }
    } else if (trueOrigin === 'https://player.videasy.net') {
        if (payload?.type === 'tv' && payload.season && payload.episode) {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) }
        }
    } else if (trueOrigin === 'https://player.vidzee.wtf') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId]
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) }
        }
    } else if (trueOrigin === 'https://vidnest.fun') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId]
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        }
    } else if (trueOrigin && trueOrigin.includes('vidrock.ru')) {
        if (payload?.type === 'MEDIA_DATA' && Array.isArray(payload.data)) {
            const item = payload.data.find((i: any) => i.id === tmdbId)
            if (item) stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) }
        }
    } else if (trueOrigin === 'https://cinesrc.st') {
        if (payload?.type === 'cinesrc:nextepisode' && payload.season && payload.episode) {
            stats.episodeChange = { season: parseInt(payload.season), episode: parseInt(payload.episode) }
        } else if (payload?.type === 'cinesrc:ended') {
            stats.isEnded = true
        } else if (payload?.type === 'cinesrc:error') {
            stats.genericError = typeof payload.error === 'string' ? payload.error : 'CineSrc stream error'
        }
    } else if (trueOrigin === 'https://player.zxcstream.xyz' || trueOrigin === 'https://zxcstream.xyz') {
        if (payload?.type === 'MEDIA_DATA' && payload.data?.[tmdbId]) {
            const item = payload.data[tmdbId]
            stats.episodeChange = { season: parseInt(item.last_season_watched), episode: parseInt(item.last_episode_watched) }
        } else if (payload?.type === 'PLAYER_EVENT' && payload.data?.mediaType === 'tv' && payload.data.season && payload.data.episode) {
            stats.episodeChange = { season: parseInt(payload.data.season), episode: parseInt(payload.data.episode) }
        }
    }

    return stats
}

// --- 2. EMBED URL BUILDER ---
function getProviderUrl(provider: string, tmdbId: number, type: string, season?: number, episode?: number, cb = 0, progress = 0): string {
    const isTv = type === 'tv'
    const s = season || 1
    const e = episode || 1
    const progressInt = Math.floor(progress)
    const p = provider.toLowerCase()

    const adapter = getAdapter(p)
    if (adapter) {
        return adapter.buildUrl({ tmdbId, type: type as any, season: s, episode: e }, progressInt, cb)
    }

    const embedPath = isTv ? `/embed/tv/${tmdbId}/${s}/${e}` : `/embed/movie/${tmdbId}`
    return `https://peachify.top${embedPath}?cb=${cb}&autoPlay=true&accent=e50914`
}

interface VideoPlayerProps {
    tmdbId: number
    type?: "movie" | "tv"
    season?: number
    episode?: number
    onEpisodeChange?: (season: number, episode: number) => void
    provider?: string
    refreshKey?: number
    mediaTitle?: string
    posterPath?: string
    backdropPath?: string
    onClose?: () => void
}

export function VideoPlayer({
    tmdbId,
    type = "movie",
    season,
    episode,
    onEpisodeChange,
    provider = "peachify",
    refreshKey = 0,
    mediaTitle,
    posterPath,
    backdropPath,
    onClose,
}: VideoPlayerProps) {
    const [embedUrl, setEmbedUrl] = useState<string | null>(null)
    const [edgeUrl, setEdgeUrl] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [sessionId, setSessionId] = useState<string | null>(null)
    const [mappleCookie, setMappleCookie] = useState<string>('')
    const [resumeTime, setResumeTime] = useState(0)
    const [resolvedSubtitles, setResolvedSubtitles] = useState<{ url: string; lang: string; label: string }[]>([])
    const [resolvedServers, setResolvedServers] = useState<{ id: string; name: string; url: string }[]>([])
    const sessionResumedRef = useRef(false)
    const containerRef = useRef<HTMLDivElement>(null)

    const stateRef = useRef({
        sessionId: null as string | null,
        currentTime: 0,
        duration: 0,
        lastProgressUpdate: 0,
        hasConfirmedPlayback: false,
        nativeEpisodeAdvance: false,
    })

    const { addToContinueWatching } = useUserContent()

    useEffect(() => {
        stateRef.current.sessionId = sessionId
    }, [sessionId])

    useEffect(() => {
        stateRef.current.hasConfirmedPlayback = false
        stateRef.current.currentTime = 0
        stateRef.current.duration = 0
        stateRef.current.lastProgressUpdate = 0
    }, [provider, refreshKey, season, episode])

    const isHls = useMemo(() => isDirectSource(provider), [provider])
    const nativeAvailable = useMemo(() => canUseNativePlayer(), [])
    const launchedForRef = useRef<string | null>(null)
    const urlResolvedAtRef = useRef<number>(0)

    const finalUrl = useMemo(() => {
        if (!embedUrl) return ""
        if (isHls) return embedUrl
        const p = Math.floor(resumeTime)
        if (p > 0 && !embedUrl.includes('startAt=') && !embedUrl.includes('progress=')) {
            const sep = embedUrl.includes('?') ? '&' : '?'
            return `${embedUrl}${sep}startAt=${p}&progress=${p}`
        }
        return embedUrl
    }, [embedUrl, isHls, resumeTime])

    // Progress Synchronization with Debouncing
    const syncProgress = useCallback((currentTime: number, duration: number) => {
        if (!stateRef.current.sessionId) return

        addToContinueWatching({
            id: tmdbId,
            type,
            title: mediaTitle,
            posterPath,
            backdropPath,
            season,
            episode,
            watched_duration: Math.floor(currentTime),
            total_duration: Math.floor(duration),
            last_watched: new Date().toISOString()
        })

        const payload = JSON.stringify({
            currentTime: Math.floor(currentTime),
            totalDuration: Math.floor(duration)
        })

        const deviceId = getDeviceIdSync()
        const endpointUrl = `${getApiBaseUrl()}/v1/user/session/${stateRef.current.sessionId}/progress`

        supabase.auth.getSession().then(({ data }) => {
            const token = data.session?.access_token
            fetch(endpointUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
                    ...(deviceId ? { 'x-hp-device-id': deviceId } : {})
                },
                body: payload,
                keepalive: true
            }).catch(() => {})
        }).catch(() => {})
    }, [addToContinueWatching, tmdbId, type, mediaTitle, posterPath, backdropPath, season, episode])

    // Global Window Message Handler
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            const parsed = parseProviderMessage(event.origin, event.data, tmdbId)
            if (!parsed) return

            if (typeof parsed.currentTime === 'number' && !isNaN(parsed.currentTime)) {
                stateRef.current.currentTime = parsed.currentTime

                if (parsed.currentTime > 0 && !stateRef.current.hasConfirmedPlayback) {
                    stateRef.current.hasConfirmedPlayback = true
                    if (import.meta.env.VITE_POSTHOG_KEY && typeof window !== 'undefined') {
                        posthog.capture('Playback Confirmed', {
                            provider,
                            media_title: mediaTitle,
                            tmdb_id: tmdbId,
                            media_type: type,
                            season,
                            episode,
                        })
                    }
                }
            }

            if (typeof parsed.duration === 'number' && !isNaN(parsed.duration)) {
                stateRef.current.duration = parsed.duration
            }

            if (parsed.genericError) {
                console.error(`Provider error caught via postMessage:`, parsed.genericError)
                setError(typeof parsed.genericError === 'string' ? parsed.genericError : 'Stream error')
                if (import.meta.env.VITE_POSTHOG_KEY && typeof window !== 'undefined') {
                    posthog.capture('Playback Error', {
                        error_message: parsed.genericError,
                        provider,
                        media_title: mediaTitle,
                        tmdb_id: tmdbId,
                        season,
                        episode,
                        type,
                        source: 'provider_postmessage'
                    })
                }
            }

            if (parsed.currentTime && parsed.duration && stateRef.current.sessionId) {
                const now = Date.now()
                if (now - stateRef.current.lastProgressUpdate > 10000) {
                    stateRef.current.lastProgressUpdate = now
                    syncProgress(parsed.currentTime, parsed.duration)
                }
            }
        }

        window.addEventListener('message', handleMessage)
        return () => {
            window.removeEventListener('message', handleMessage)
        }
    }, [season, episode, onEpisodeChange, tmdbId, type, provider, mediaTitle, syncProgress])

    // Load media & start server session
    useEffect(() => {
        let isMounted = true
        setEmbedUrl(null)
        setEdgeUrl(null)
        setError(null)
        launchedForRef.current = null

        const loadMedia = async () => {
            if (type === 'tv' && (!season || !episode)) {
                setError("Season and episode required")
                setIsLoading(false)
                return
            }

            setError(null)
            const resolver = getDirectResolver(provider)

            if (resolver) {
                setIsLoading(true)
                resolver.resolve({
                    tmdbId,
                    type,
                    season,
                    episode,
                    title: mediaTitle,
                }).then(res => {
                    if (isMounted) {
                        setEmbedUrl(res.url)
                        urlResolvedAtRef.current = Date.now()
                        if (res.cookie) setMappleCookie(res.cookie)
                        if (res.edgeUrl) setEdgeUrl(res.edgeUrl)
                        if (res.subtitles) setResolvedSubtitles(res.subtitles)
                        if (res.availableServers) setResolvedServers(res.availableServers)
                        setIsLoading(false)
                    }
                }).catch(err => {
                    console.warn(`${resolver.name} stream resolution failed:`, err)
                    if (!isMounted) return
                    const errMsg = (err && (err.message || err.error)) || `${resolver.name} unavailable`
                    setError(errMsg)
                    setIsLoading(false)
                })
            } else {
                const cb = Math.floor(Math.random() * 10000000)
                const streamUrl = getProviderUrl(provider, tmdbId, type, season, episode, cb, 0)
                setEmbedUrl(streamUrl)
                setIsLoading(false)
            }

            // Start backend user session
            const derivedContentId = type === 'tv' ? `${tmdbId}-${season}-${episode}` : `${tmdbId}`
            api.post('/v1/user/session/start', {
                contentId: derivedContentId,
                contentType: type,
                initialProgress: 0,
                title: mediaTitle,
                posterPath,
                backdropPath,
            }).then(sessResp => {
                if (sessResp.data?.success && isMounted) {
                    setSessionId(sessResp.data.data.id)
                }
            }).catch(() => {})
        }

        loadMedia()

        // Telemetry
        if (import.meta.env.VITE_POSTHOG_KEY && typeof window !== 'undefined') {
            posthog.capture('Playback Started', {
                provider,
                media_title: mediaTitle,
                tmdb_id: tmdbId,
                media_type: type,
                season,
                episode,
                is_direct_hls: isHls,
            })
        }

        return () => {
            isMounted = false
        }
    }, [tmdbId, type, season, episode, provider, refreshKey, mediaTitle, posterPath, backdropPath, isHls])

    if (isLoading) {
        return (
            <div className="relative w-full h-full bg-black flex flex-col items-center justify-center overflow-hidden p-6 select-none">
                <AnimatedHPrimeLogo className="h-12 w-auto animate-pulse" />
                <p className="text-white/60 text-xs font-medium mt-3">Connecting to {provider.toUpperCase()}...</p>
            </div>
        )
    }

    if (error || !embedUrl) {
        return (
            <div className="relative w-full h-full bg-black flex flex-col items-center justify-center overflow-hidden p-6 select-none">
                {posterPath && (
                    <img
                        src={posterPath}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-2xl scale-110 pointer-events-none"
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/95 pointer-events-none" />

                <div className="relative z-10 flex flex-col items-center gap-4 max-w-sm text-center animate-in fade-in zoom-in-95 duration-200">
                    <AnimatedHPrimeLogo className="h-10 w-auto opacity-70" />

                    <div className="flex flex-col items-center gap-1">
                        <h3 className="text-white font-bold text-base">Stream Unavailable on {provider.toUpperCase()}</h3>
                        <p className="text-white/50 text-xs leading-relaxed">
                            {error || "The selected mirror could not deliver this stream. Please tap the Server button above to switch mirrors."}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 mt-2">
                        {onClose && (
                            <button
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 hover:text-white text-xs font-semibold border border-white/10 transition-transform active:scale-95 cursor-pointer"
                            >
                                Close
                            </button>
                        )}
                    </div>
                </div>
            </div>
        )
    }

    if (isHls) {
        return (
            <div
                ref={containerRef}
                className="group absolute inset-0 bg-black flex items-center justify-center m-0 p-0 overflow-hidden w-full h-full"
                style={{ contain: 'strict', transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
            >
                {nativeAvailable ? null : (
                    <NativeHlsPlayer
                        src={finalUrl}
                        cookie={mappleCookie}
                        edgeUrl={edgeUrl || undefined}
                        title={mediaTitle}
                        poster={posterPath}
                        initialTime={resumeTime}
                        onFatalError={(reason) => setError(reason)}
                        onPlaybackConfirmed={() => {
                            if (stateRef.current.hasConfirmedPlayback) return
                            stateRef.current.hasConfirmedPlayback = true
                        }}
                    />
                )}
            </div>
        )
    }

    return (
        <div
            ref={containerRef}
            className="group absolute inset-0 bg-black flex items-center justify-center m-0 p-0 overflow-hidden w-full h-full"
            style={{ contain: 'strict', transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
        >
            <iframe
                key={`${refreshKey}-${provider}`}
                src={finalUrl}
                className="w-full h-full border-0 border-none outline-none ring-0 shadow-none transform-gpu m-0 p-0 absolute inset-0 object-cover scale-[1.035] origin-center"
                allow="accelerometer; autoplay *; clipboard-write; encrypted-media *; gyroscope; picture-in-picture; share *"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
            />
        </div>
    )
}
