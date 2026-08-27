/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { Play, Star, Calendar, Clock, Tv, ChevronDown, Users, Clapperboard, PenTool, ArrowLeft } from "lucide-react"
import { trackEvent } from "@/lib/analytics"
import { api } from "@/lib/api"
import { formatReleaseDate, isReleased, getAvailabilityDate } from "@/lib/date-utils"
import { getTmdbImage, getContentWorkerUrl } from "@/lib/image-utils"
import { haptics } from "@/lib/haptics"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { isPhoneDevice } from "@/lib/device"
import { MediaDetailPlayer } from "@/components/media-detail-player"
import { useAuth } from "@/components/auth-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { useUserStore } from "@/stores/useUserStore"
import { useUserContent, UserMediaItem } from "@/components/user-content-provider"
import { SwiperRow } from "@/components/swiper-row"
import { EpisodeSwiperRow } from "@/components/episodes/episode-swiper-row"
import { MovieMetadata } from "@/types/movie"
import { useMediaModal } from "@/components/media-modal-provider"
import { HeroMyListButton } from "@/components/hero-my-list-button"
import { HeroShareButton } from "@/components/hero-share-button"
import { preconnectTopProviders } from "@/lib/provider-preconnector"
import { Badge } from "@/components/atoms/badge"
import { Button } from "@/components/atoms/button"
import { SeasonPicker } from "@/components/molecules/season-picker"
import { ModalCloseButton } from "@/components/atoms/modal-close-button"
import { createPortal } from "react-dom"
import { getTabId } from "@/lib/tab-id"
import { useKillSwitch } from "@/hooks/use-kill-switch"
import { supabase } from "@/lib/supabase"
import { canUseNativePlayer, ExoPlayerNative } from "@/lib/exo-native"
import { getDirectResolver, isDirectSource } from "@/lib/engine/direct-resolvers"
import { AnimatedHPrimeLogo } from "@/components/animated-hprime-logo"
import { StreamPreloaderDialog } from "@/components/stream-preloader-dialog"
import { scheduleNextEpisodePrefetch } from "@/lib/services/speculative-prefetch"
import { absorbGhostClicks } from "@/lib/ghost-click-preventer"
import { sileo } from "@/lib/custom-toast"
import { encodeStreamToken } from "@/lib/obfuscation"

const TMDB_GENRE_MAP: Record<number, string> = {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Sci-Fi",
    10770: "TV Movie",
    53: "Thriller",
    10752: "War",
    37: "Western",
    10759: "Action & Adventure",
    10762: "Kids",
    10763: "News",
    10764: "Reality",
    10765: "Sci-Fi & Fantasy",
    10766: "Soap",
    10767: "Talk",
    10768: "War & Politics",
}

const PROVIDERS = [
    { id: 'mapple', label: 'Mapple', badge: 'HLS', icon: Play },
    { id: 'peachify', label: 'Peachify', badge: 'HD', icon: Play },
    { id: 'vidlink', label: 'VidLink', badge: 'HD', icon: Play },
    { id: 'screenscape', label: 'ScreenScape', badge: 'HD', icon: Play },
]

export interface MediaDetailModalProps {
    isOpen: boolean
    onClose: () => void
    mediaId: number | null
    mediaType: "movie" | "tv" | null
    initialData?: MediaItemDetail | null
}

export interface Episode {
    id: number
    name: string
    overview: string
    stillPath?: string | null
    still_path?: string | null
    airDate?: string
    air_date?: string
    episodeNumber: number
    episode_number?: number
    runtime?: number
}

export interface SeasonDetails {
    id: number
    name: string
    overview: string
    posterPath?: string | null
    seasonNumber: number
    episodes: Episode[]
}

export interface TmdbImage {
    aspectRatio?: number
    aspect_ratio?: number
    filePath?: string
    file_path?: string
    height: number
    width: number
    iso6391?: string | null
    iso_639_1?: string | null
    voteAverage?: number
    voteCount?: number
}

export interface MediaItemDetail {
    id: number
    title?: string
    name?: string
    originalName?: string
    originalTitle?: string
    overview?: string
    posterPath?: string | null
    backdropPath?: string | null
    logoPath?: string | null
    voteAverage?: number
    releaseDate?: string
    firstAirDate?: string
    runtime?: number
    numberOfSeasons?: number
    numberOfEpisodes?: number
    genres?: Array<{ id: number; name: string }>
    credits?: {
        cast?: Array<{ id: number; name: string; character: string; profilePath?: string | null }>
        crew?: Array<{ id: number; name: string; job: string }>
    }
    images?: {
        logos?: TmdbImage[]
        backdrops?: TmdbImage[]
        posters?: TmdbImage[]
    }
    createdBy?: Array<{ name: string }>
    videos?: {
        results?: Array<{ id: string; key: string; name: string; site: string; type: string }>
    }
}
export function MediaDetailModal({ isOpen, onClose, mediaId, mediaType, initialData }: MediaDetailModalProps) {
    const modal = useMediaModal()
    const [mediaState, setMediaState] = useState<MediaItemDetail | null>(null)
    const [extraRecommendations, setExtraRecommendations] = useState<any[]>([])
    const media = mediaState || initialData
    const sanitizedPropType = (mediaType === "movie" || mediaType === "tv") ? mediaType : null
    const isTvShow = sanitizedPropType
        ? sanitizedPropType === "tv"
        : Boolean(
            (media as any)?.type === "tv" ||
            (media as any)?.media_type === "tv" ||
            !!media?.numberOfSeasons ||
            !!(media as any)?.number_of_seasons ||
            !!media?.firstAirDate ||
            !!(media as any)?.first_air_date ||
            (!!(media as any)?.name && !(media as any)?.title)
        )
    const isMovie = !isTvShow
    const title = media ? (media.title || media.name || media.originalName || "Untitled") : ""
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isOverviewExpanded, setIsOverviewExpanded] = useState(false)
    // TV-specific states
    const [selectedSeason, setSelectedSeason] = useState(1)
    const [seasonDetails, setSeasonDetails] = useState<SeasonDetails | null>(null)
    const [isLoadingSeason, setIsLoadingSeason] = useState(true)

    // Playback state
    const [isPlaying, setIsPlaying] = useState(false)
    const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null)
    const [isResolvingStream, setIsResolvingStream] = useState(false)
    const [resolveProgress, setResolveProgress] = useState(15)
    const [resolveMessage, setResolveMessage] = useState("Locating stream...")
    const cancelResolveRef = useRef(false)
    const [isClosingPlayer] = useState(false)
    const [provider, setProvider] = useState(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('v1b3_provider') || 'mapple'
        }
        return 'mapple'
    })
    const [refreshKey, setRefreshKey] = useState(0)
    const [refreshCount, setRefreshCount] = useState(0)
    const [showProviderDropdown, setShowProviderDropdown] = useState(false)
    const providerDropdownRef = useRef<HTMLDivElement>(null)
    const [isFallbackMode, setIsFallbackMode] = useState(false)
    const isNativeMapple = canUseNativePlayer() && (provider === 'mapple' || isDirectSource(provider)) && !isFallbackMode
    const isCurrentlyPlaying = (isPlaying || !!playingEpisode) && (!isNativeMapple || isFallbackMode)
    const [checking, setChecking] = useState(true)
    const [conflict, setConflict] = useState<Record<string, unknown> | null>(null)
    const [playerOffset, setPlayerOffset] = useState(132)

    useEffect(() => {
        const handleResize = () => {
            const isMobileLandscape = window.innerHeight < 500 && window.innerWidth > window.innerHeight
            setPlayerOffset(isMobileLandscape ? 80 : (window.innerWidth >= 768 ? 160 : 132))
        }
        handleResize()
        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    useEffect(() => {
        if (isOpen) {
            preconnectTopProviders()
        }
    }, [isOpen])

    const { getProviderStatus } = useKillSwitch()

    const availableProviders = PROVIDERS.map(p => {
        const status = getProviderStatus(p.id)
        return { ...p, disabled: status.isDisabled, disabledMessage: status.message }
    })

    const activeProvider = availableProviders.find(p => p.id === provider) || availableProviders[0]

    const { user } = useAuth()
    const openAuthModal = useAuthModalStore((s) => s.openModal)
    const { continueWatching, addToContinueWatching, refetch } = useUserContent()

    const modalRef = useRef<HTMLDivElement>(null)

    const historyItem = isTvShow
        ? continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "tv")
        : null

    const movieHistoryItem = isMovie
        ? continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "movie")
        : null

    useEffect(() => {
        if (isOpen && mediaId && isTvShow && continueWatching.length > 0) {
            const hist = continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "tv")
            if (hist && hist.season) {
                setSelectedSeason(hist.season)
            }
        }
    }, [isOpen, mediaId, isTvShow, continueWatching])

    const resolvedGenres = useMemo(() => {
        if (media?.genres && media.genres.length > 0) {
            return media.genres.map(g => g.name)
        }
        const rawIds = (media as any)?.genreIds || (media as any)?.genre_ids || []
        if (Array.isArray(rawIds) && rawIds.length > 0) {
            return rawIds.map((id: number) => TMDB_GENRE_MAP[id]).filter(Boolean)
        }
        return []
    }, [media])

    const recommendationsOrSimilar = useMemo(() => {
        const raw = (media as any)?.recommendations?.results || (media as any)?.similar?.results || extraRecommendations || []
        if (!raw || !Array.isArray(raw) || raw.length === 0) return []
        return raw.map((item: any) => {
            const itemMediaType: "movie" | "tv" = (item.media_type === "tv" || item.type === "tv")
                ? "tv"
                : (item.media_type === "movie" || item.type === "movie")
                    ? "movie"
                    : (isMovie ? "movie" : "tv")
            return {
                id: Number(item.id),
                title: item.title || item.name || item.original_title || item.original_name || 'Untitled',
                originalTitle: item.original_title || item.original_name || '',
                overview: item.overview || '',
                posterPath: item.poster_path || item.posterPath || null,
                backdropPath: item.backdrop_path || item.backdropPath || null,
                type: itemMediaType,
                releaseDate: item.release_date || item.first_air_date || '',
                voteAverage: Number(item.vote_average) || 0,
                voteCount: Number(item.vote_count) || 0,
                popularity: Number(item.popularity) || 0,
                genres: [],
                adult: false
            }
        })
    }, [media, extraRecommendations, isMovie])
    // Concurrency check
    useEffect(() => {
        const isPlayingMedia = isPlaying || !!playingEpisode
        if (!isPlayingMedia) return

        const checkConcurrency = async () => {
            try {
                const tabId = getTabId()
                const { data, error: sbErr } = await supabase
                    .from('user_playback_sessions')
                    .select('*')
                    .eq('user_id', user?.id)
                    .neq('tab_id', tabId)
                    .gt('last_active_at', new Date(Date.now() - 30000).toISOString())
                    .limit(1)

                if (sbErr) return
                if (data && data.length > 0) {
                    setConflict(data[0])
                }
            } catch {
                // Ignore network check failure
            } finally {
                setChecking(false)
            }
        }

        checkConcurrency()
    }, [isPlaying, playingEpisode, user?.id])

    const handleTakeOver = () => {
        setConflict(null)
    }

    const handleFixStream = () => {
        haptics.medium()
        setRefreshKey(k => k + 1)
        setRefreshCount(c => c + 1)
    }

    const handleClosePlayer = useCallback(async () => {
        haptics.heavy()
        if (isPhoneDevice()) {
            try {
                await ScreenOrientation.lock({ orientation: "portrait" })
            } catch {
                try { ScreenOrientation.unlock() } catch { }
            }
        } else {
            try { ScreenOrientation.unlock() } catch { }
        }
        setIsPlaying(false)
        setPlayingEpisode(null)
        setIsResolvingStream(false)
        setIsFallbackMode(false)
        refetch()
    }, [refetch])

    const startPlayback = useCallback(async (targetSeason?: number, targetEpisode?: Episode | null) => {
        if (!media) return
        const seasonNum = isMovie ? undefined : (targetSeason || selectedSeason || 1)
        const epNum = isMovie ? undefined : (targetEpisode?.episodeNumber || targetEpisode?.episode_number || 1)
        const displayTitle = isMovie ? title : `${title} • S${seasonNum}:E${epNum}`

        // 0. Guest User Lockout: Require authentication to stream video
        const currentUser = useUserStore.getState().user
        if (!currentUser) {
            haptics.medium()
            useAuthModalStore.getState().openModal({
                title: "Sign in to Stream in 4K",
                description: `Create an account or sign in to watch "${title}" with high-bitrate 4K streaming and resume progress.`
            })
            return
        }


        // 1. Direct Native Mapple Resolution (Single Native Player Flow)
        if (canUseNativePlayer() && provider === 'mapple') {
            // Ensure web iframe player is never mounted during native playback
            setIsPlaying(false)
            cancelResolveRef.current = false
            setResolveProgress(15)
            setResolveMessage("Locating stream...")
            setIsResolvingStream(true)
            try {
                const resolver = getDirectResolver('mapple')
                if (resolver) {
                    const res = await resolver.resolve({
                        tmdbId: media.id,
                        type: isMovie ? 'movie' : 'tv',
                        season: seasonNum,
                        episode: epNum,
                        title: title,
                        onProgress: (p: number, msg: string) => {
                            if (!cancelResolveRef.current) {
                                setResolveProgress(p)
                                setResolveMessage(msg)
                            }
                        }
                    } as any)

                    if (cancelResolveRef.current) {
                        setIsResolvingStream(false)
                        return
                    }
                    if (res?.url) {
                        if (cancelResolveRef.current) {
                            setIsResolvingStream(false)
                            return
                        }
                        setResolveProgress(100)
                        setResolveMessage("Ready • Starting player...")
                        const targetUrl = res.url
                            ? `hprime://stream/${encodeStreamToken(res.url)}`
                            : res.url
                        
                        // Compute verified next episode payload
                        let nextEpisodePayload: { season: number; episode: number; title: string; overview?: string } | null = null
                        if (!isMovie && seasonDetails?.episodes && seasonDetails.episodes.length > 0) {
                            const currentEpNum = epNum || 1
                            const currentSeasonNum = seasonNum || 1
                            const epIdx = seasonDetails.episodes.findIndex(e => (e.episodeNumber || (e as any).episode_number) === currentEpNum)
                            if (epIdx !== -1 && epIdx + 1 < seasonDetails.episodes.length) {
                                const nextEp = seasonDetails.episodes[epIdx + 1]
                                nextEpisodePayload = {
                                    season: currentSeasonNum,
                                    episode: nextEp.episodeNumber || (nextEp as any).episode_number || (currentEpNum + 1),
                                    title: nextEp.name || `Episode ${currentEpNum + 1}`,
                                    overview: nextEp.overview || '',
                                }
                            } else if (media.numberOfSeasons && currentSeasonNum < media.numberOfSeasons) {
                                nextEpisodePayload = {
                                    season: currentSeasonNum + 1,
                                    episode: 1,
                                    title: `Season ${currentSeasonNum + 1} Premiere`,
                                    overview: '',
                                }
                            }
                        }

                        // Compute top recommendations payload with real posterPaths
                        const recommendationsPayload = recommendationsOrSimilar.slice(0, 10).map(r => ({
                            id: r.id,
                            title: r.title,
                            posterPath: r.posterPath || null,
                            type: r.type,
                            voteAverage: r.voteAverage,
                        }))

                        if (!isMovie && playingEpisode) {
                            scheduleNextEpisodePrefetch({
                                tmdbId: media.id,
                                season: selectedSeason || 1,
                                episode: playingEpisode.episode_number || 1,
                                totalEpisodes: seasonDetails?.episodes?.length,
                                delayMs: 25000
                            })
                        }
                        const resumeSec = isMovie ? (movieHistoryItem?.watched_duration || 0) : (historyItem?.watched_duration || 0)
                        
                        // Start server session in background to persist to database
                        const derivedContentId = isMovie ? `${media.id}` : `${media.id}-${seasonNum}-${epNum}`;
                        let activeSessionId: string | null = null;
                        try {
                            const sessResp = await api.post('/v1/user/session/start', {
                                contentId: derivedContentId,
                                contentType: isMovie ? 'movie' : 'tv',
                                initialProgress: resumeSec,
                                title: title,
                                posterPath: media.posterPath || undefined,
                                backdropPath: media.backdropPath || undefined,
                            });
                            if (sessResp.data?.success && sessResp.data?.data?.id) {
                                activeSessionId = sessResp.data.data.id;
                            }
                        } catch (err) {
                            console.warn("Failed to start session on backend:", err);
                        }

                        const playRes = (await ExoPlayerNative.play({
                            url: targetUrl,
                            referer: 'https://mapple.rip/',
                            origin: 'https://mapple.rip',
                            cookie: res.cookie || undefined,
                            title: displayTitle,
                            sourceName: res.sourceName || "Mapple 4K",
                            resume: resumeSec,
                            subtitles: res.subtitles || undefined,
                            availableServers: (res.availableServers || []).map(s => ({
                                id: s.id,
                                name: s.name,
                                url: s.url ? `hprime://stream/${encodeStreamToken(s.url)}` : s.url
                            })),
                            nextEpisode: nextEpisodePayload,
                            recommendations: recommendationsPayload,
                            isMovie: isMovie,
                        })) as any
                        setIsResolvingStream(false)

                        // Synchronize watched duration to backend database
                        if (activeSessionId && playRes?.watchedSec !== undefined && playRes.watchedSec > 0) {
                            api.post(`/v1/user/session/${activeSessionId}/progress`, {
                                currentTime: Math.floor(playRes.watchedSec),
                                totalDuration: Math.floor(playRes.totalSec || 0),
                            }).catch(() => {});
                        }

                        if (playRes?.watchedSec !== undefined && playRes.watchedSec > 0) {
                            addToContinueWatching({
                                id: media.id,
                                type: isMovie ? "movie" : "tv",
                                title: title,
                                posterPath: media.posterPath || undefined,
                                backdropPath: media.backdropPath || undefined,
                                season: seasonNum,
                                episode: epNum,
                                watched_duration: playRes.watchedSec,
                                total_duration: playRes.totalSec,
                                last_watched: new Date().toISOString()
                            });
                        }
                        refetch()
                        if (playRes?.result === 'next_episode' && playRes.season && playRes.episode) {
                            const nextEpObj: Episode = {
                                id: 0,
                                name: nextEpisodePayload?.title || `Episode ${playRes.episode}`,
                                overview: nextEpisodePayload?.overview || '',
                                episodeNumber: playRes.episode,
                                seasonNumber: playRes.season,
                            }
                            setSelectedSeason(playRes.season)
                            startPlayback(playRes.season, nextEpObj)
                        } else if (playRes?.result === 'open_media' && playRes.mediaId && playRes.mediaType) {
                            modal?.openModal(playRes.mediaId, playRes.mediaType)
                        }
                        return
                    }
                }
            } catch (err) {
                console.warn('[media-detail-modal] Mapple resolution fallback to web embed:', err)
                sileo.warning({
                    title: "Primary 4K Server Unavailable",
                    description: "Switched to backup streaming engine for this title.",
                })
                setProvider('peachify')
                setIsFallbackMode(true)
                if (targetEpisode !== undefined) {
                    setPlayingEpisode(targetEpisode)
                }
                if (targetSeason !== undefined) {
                    setSelectedSeason(targetSeason)
                }
                setIsPlaying(true)
            }
            setIsResolvingStream(false)
        }
        // 2. Web Embed Fallback (Only for Desktop/Web or non-native iframe providers)
        if (!isNativeMapple) {
            if (targetEpisode !== undefined) {
                setPlayingEpisode(targetEpisode)
            }
            if (targetSeason !== undefined) {
                setSelectedSeason(targetSeason)
            }
            setIsPlaying(true)
        }
    }, [media, isMovie, selectedSeason, title, provider, movieHistoryItem, historyItem, addToContinueWatching, refetch, playingEpisode, seasonDetails?.episodes?.length, isNativeMapple, modal])
    // Hardware back listener for active video player and stream resolving
    const handleCancelResolving = useCallback(() => {
        haptics.soft()
        cancelResolveRef.current = true
        setIsResolvingStream(false)
    }, [])

    useEffect(() => {
        if (isResolvingStream && typeof window !== 'undefined') {
            (window as any).__hprimeActiveVideoCloseHandler = handleCancelResolving
            return () => {
                (window as any).__hprimeActiveVideoCloseHandler = null
            }
        } else if (isPlaying && typeof window !== 'undefined') {
            (window as any).__hprimeActiveVideoCloseHandler = handleClosePlayer
            return () => {
                (window as any).__hprimeActiveVideoCloseHandler = null
            }
        }
    }, [isResolvingStream, isPlaying, handleCancelResolving, handleClosePlayer])

    // Global Native ExoPlayer Event Listeners (Continuous playback & recommendation exploration)
    useEffect(() => {
        if (!canUseNativePlayer()) return

        let isMounted = true
        const nextSub = (ExoPlayerNative as any).addListener('nextEpisode', (data: { season: number; episode: number }) => {
            const nextEp: Episode = {
                id: 0,
                name: `Episode ${data.episode}`,
                overview: '',
                episodeNumber: data.episode,
                seasonNumber: data.season,
            }
            setSelectedSeason(data.season)
            startPlayback(data.season, nextEp)
        })

        const openSub = (ExoPlayerNative as any).addListener('openMedia', (data: { mediaId: number; mediaType: 'movie' | 'tv' }) => {
            if (!isMounted || !data?.mediaId || !data?.mediaType) return
            modal?.openModal(data.mediaId, data.mediaType)
        })

        return () => {
            isMounted = false
            nextSub.then((h: any) => h.remove()).catch(() => {})
            openSub.then((h: any) => h.remove()).catch(() => {})
        }
    }, [startPlayback, modal])
    // Reset transient states on media navigation
    useEffect(() => {
        setMediaState(null)
        setExtraRecommendations([])
        setIsOverviewExpanded(false)
        setSelectedSeason(1)
        setSeasonDetails(null)
        setIsPlaying(false)
        setPlayingEpisode(null)
        setError(null)
    }, [mediaId, mediaType])

    // Fetch supplementary media details & recommendations
    useEffect(() => {
        if (!isOpen || !mediaId) return
        const controller = new AbortController()
        const fetchDetails = async () => {
            setIsLoading(true)
            setError(null)
            try {
                const endpoint = isMovie ? `/movie/${mediaId}` : `/tv/${mediaId}`
                const res = await api.get<any>(endpoint, {
                    params: { append_to_response: 'credits,videos,images,recommendations,similar' },
                    signal: controller.signal
                })
                const rawData = res?.data?.data ? res.data.data : (res?.data?.id ? res.data : (res?.data || res))
                if (!controller.signal.aborted && rawData) {
                    setMediaState(rawData)
                }

                // If recommendations missing, fetch directly
                const recs = rawData?.recommendations?.results || rawData?.similar?.results
                if (!recs || recs.length === 0) {
                    const recEndpoint = isMovie ? `/movie/${mediaId}/recommendations` : `/tv/${mediaId}/recommendations`
                    const recRes = await api.get<any>(recEndpoint, { signal: controller.signal }).catch(() => null)
                    const recData = recRes?.data?.results || recRes?.results || []
                    if (!controller.signal.aborted && recData.length > 0) {
                        setExtraRecommendations(recData)
                    }
                }
            } catch (err: any) {
                if (err?.name !== 'AbortError' && !controller.signal.aborted) {
                    setError('Failed to load media details.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false)
                }
            }
        }

        fetchDetails()
        return () => controller.abort()
    }, [isOpen, mediaId, isMovie])

    // Fetch TV season details
    useEffect(() => {
        if (!isOpen || !isTvShow || !mediaId) return

        const controller = new AbortController()
        const fetchSeason = async () => {
            setIsLoadingSeason(true)
            try {
                const res = await api.get<any>(`/tv/${mediaId}/season/${selectedSeason}`, {
                    signal: controller.signal
                })
                const rawSeason = res?.data?.data?.episodes ? res.data.data : (res?.data?.episodes ? res.data : (res?.data || res))
                if (!controller.signal.aborted && rawSeason) {
                    setSeasonDetails(rawSeason)
                }
            } catch {
                if (!controller.signal.aborted) {
                    setSeasonDetails(null)
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoadingSeason(false)
                }
            }
        }

        fetchSeason()
        return () => controller.abort()
    }, [isOpen, mediaId, isTvShow, selectedSeason])

    // Escape listener
    useEffect(() => {
        if (!isOpen) return
        const isPlayingMedia = isPlaying || !!playingEpisode
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (isPlayingMedia) {
                    handleClosePlayer()
                } else {
                    onClose()
                }
            }
        }
        window.addEventListener("keydown", handleEsc)
        return () => window.removeEventListener("keydown", handleEsc)
    }, [isOpen, isPlaying, playingEpisode, onClose, handleClosePlayer])

    const backdropPath = media?.backdropPath || media?.posterPath
    const cleanModalPath = backdropPath ? (backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`) : ""

    const activeModalBackdropUrl = useMemo(() => {
        if (!cleanModalPath) return ""
        if (cleanModalPath.startsWith('http')) return cleanModalPath
        const WORKER_URL = getContentWorkerUrl()
        return `${WORKER_URL}/image/t/p/w1280${cleanModalPath}`
    }, [cleanModalPath])

    const activeLogoUrl = useMemo(() => {
        if (!media) return null
        if (media.logoPath) {
            return getTmdbImage(media.logoPath, 'w500')
        }
        const logos = (media as any)?.images?.logos || []
        if (logos.length > 0) {
            const enLogos = logos.filter((l: any) => l.iso_639_1 === 'en' || l.iso6391 === 'en' || !l.iso_639_1)
            const bestLogo = (enLogos.length > 0 ? enLogos : logos).sort((a: any, b: any) => (b.vote_average || 0) - (a.vote_average || 0))[0]
            const path = bestLogo?.file_path || bestLogo?.filePath
            if (path) {
                return getTmdbImage(path, 'w500')
            }
        }
        return null
    }, [media])

    const trailer = media?.videos?.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube')

    if (!isOpen) return null
    if (typeof document === 'undefined') return null

    return createPortal(
        <div
            ref={modalRef}
            className="fixed inset-0 z-[160] w-full h-full bg-[#09090b] text-white overflow-y-auto overflow-x-hidden scrollbar-none [touch-action:pan-y] [-webkit-overflow-scrolling:touch]"
        >
            {/* Real-time Cinematic Stream Preloader Dialog */}
            <StreamPreloaderDialog
                isOpen={isResolvingStream}
                progress={resolveProgress}
                statusMessage={resolveMessage}
                onCancel={handleCancelResolving}
            />
            {/* Video Player Mode */}
            {isCurrentlyPlaying && media ? (
                <MediaDetailPlayer
                    media={media}
                    mediaType={mediaType as 'movie' | 'tv'}
                    isMovie={isMovie}
                    title={title}
                    selectedSeason={selectedSeason}
                    playingEpisode={playingEpisode}
                    handleClosePlayer={handleClosePlayer}
                    provider={provider}
                    setProvider={setProvider}
                    setRefreshKey={setRefreshKey}
                    handleFixStream={handleFixStream}
                    refreshKey={refreshKey}
                    refreshCount={refreshCount}
                    checking={checking}
                    conflict={conflict}
                    handleTakeOver={handleTakeOver}
                    isClosing={isClosingPlayer}
                />
            ) : !media && isLoading ? (
                /* Skeleton Loading State */
                <div className="w-full min-h-screen flex flex-col bg-[#09090b]">
                    {/* Floating Back Button */}
                    <div className="fixed top-0 left-0 right-0 z-[170] pointer-events-auto flex items-center justify-between px-4 sm:px-6 pt-[max(14px,env(safe-area-inset-top,14px))] pb-3">
                        <Button
                            variant="glass"
                            size="icon"
                            onClick={(e) => {
                                e.stopPropagation()
                                haptics.soft()
                                absorbGhostClicks(350)
                                onClose()
                            }}
                            aria-label="Go Back"
                            className="w-10 h-10 rounded-full bg-black/70 hover:bg-black/90 border-white/20 text-white shadow-2xl backdrop-blur-2xl"
                        >
                            <ArrowLeft className="w-5 h-5 text-white" />
                        </Button>
                    </div>

                    {/* Skeleton Backdrop */}
                    <div className="relative w-full aspect-video sm:aspect-[21/9] max-h-[460px] bg-zinc-900/80 animate-pulse overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/40 to-transparent z-10" />
                    </div>

                    {/* Skeleton Details Body */}
                    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-8 -mt-8 sm:-mt-12 relative z-20 flex flex-col gap-4 animate-pulse">
                        <div className="w-48 h-8 rounded-lg bg-white/10" />
                        <div className="flex gap-2">
                            <div className="w-16 h-6 rounded-md bg-white/10" />
                            <div className="w-20 h-6 rounded-md bg-white/10" />
                            <div className="w-16 h-6 rounded-md bg-white/10" />
                        </div>
                        <div className="flex gap-3 pt-2">
                            <div className="w-32 h-11 rounded-xl bg-white/20" />
                            <div className="w-11 h-11 rounded-xl bg-white/10" />
                        </div>
                        <div className="space-y-2 pt-2">
                            <div className="w-full h-3.5 rounded bg-white/10" />
                            <div className="w-5/6 h-3.5 rounded bg-white/10" />
                            <div className="w-2/3 h-3.5 rounded bg-white/10" />
                        </div>
                    </div>
                </div>
            ) : (
                /* Media Details Mode */
                <div className="w-full min-h-screen flex flex-col bg-[#09090b]">
                    {/* Floating Top-Left Back Button */}
                    <div className="fixed top-0 left-0 right-0 z-[170] pointer-events-auto flex items-center justify-between px-4 sm:px-6 pt-[max(14px,env(safe-area-inset-top,14px))] pb-3">
                        <Button
                            variant="glass"
                            size="icon"
                            onClick={(e) => {
                                e.stopPropagation()
                                haptics.soft()
                                absorbGhostClicks(350)
                                onClose()
                            }}
                            aria-label="Go Back"
                            className="w-10 h-10 rounded-full bg-black/70 hover:bg-black/90 border-white/20 text-white shadow-2xl backdrop-blur-2xl"
                        >
                            <ArrowLeft className="w-5 h-5 text-white" />
                        </Button>
                    </div>
                    {/* 1. Full-Bleed 0px Top Hero Backdrop */}
                    <div className="relative w-full aspect-video sm:aspect-[21/9] max-h-[460px] bg-[#09090b] overflow-hidden select-none">
                        {activeModalBackdropUrl ? (
                            <img
                                key={activeModalBackdropUrl}
                                src={activeModalBackdropUrl}
                                alt={title || "Backdrop"}
                                onError={(e) => {
                                    if (backdropPath && !e.currentTarget.src.includes("image.tmdb.org")) {
                                        const clean = backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`
                                        e.currentTarget.src = `https://image.tmdb.org/t/p/w1280${clean}`
                                    }
                                }}
                                className="w-full h-full object-cover object-top select-none pointer-events-none"
                            />
                        ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#18181f] via-[#121216] to-[#09090b]" />
                        )}

                        {/* Bottom & Side Atmosphere Vignettes */}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/40 to-transparent pointer-events-none z-10" />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#09090b]/80 via-transparent to-transparent pointer-events-none z-10" />
                    </div>

                    {/* 2. Main Media Details & Actions Layer */}
                    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-8 -mt-8 sm:-mt-12 relative z-20 flex flex-col gap-4">
                        {/* Title Logo (PNG) with Typography Fallback */}
                        <div className="w-full flex items-center min-h-[48px]">
                            {activeLogoUrl ? (
                                <img
                                    src={activeLogoUrl}
                                    alt={title}
                                    className="object-contain object-left drop-shadow-2xl w-auto max-w-[240px] sm:max-w-[320px] md:max-w-[400px] max-h-[70px] sm:max-h-[85px] pointer-events-none select-none"
                                />
                            ) : (
                                <h1 className="text-white font-extrabold text-2xl sm:text-3xl md:text-4xl tracking-tight leading-tight">
                                    {title}
                                </h1>
                            )}
                        </div>

                        {/* Metadata Pills */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                            {/* Rating */}
                            {media?.voteAverage && media.voteAverage > 0 ? (
                                <Badge variant="rating" size="md">
                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                                    <span>{media.voteAverage.toFixed(1)}</span>
                                </Badge>
                            ) : null}

                            {/* Release Date */}
                            {(isMovie ? (media?.releaseDate || (media as any)?.release_date) : (media?.firstAirDate || (media as any)?.first_air_date)) ? (
                                <Badge variant="glass" size="md" className="font-mono">
                                    <Calendar className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                    <span>{formatReleaseDate(isMovie ? (media?.releaseDate || (media as any)?.release_date) : (media?.firstAirDate || (media as any)?.first_air_date))}</span>
                                </Badge>
                            ) : null}

                            {/* Duration / Season Count */}
                            {isMovie ? (
                                media?.runtime ? (
                                    <Badge variant="glass" size="md">
                                        <Clock className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                        <span>{Math.floor(media.runtime / 60)}h {media.runtime % 60}m</span>
                                    </Badge>
                                ) : null
                            ) : (
                                <Badge variant="glass" size="md">
                                    <Tv className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                    <span>{media?.numberOfSeasons ? `${media.numberOfSeasons} ${media.numberOfSeasons === 1 ? 'Season' : 'Seasons'}` : 'TV Series'}</span>
                                </Badge>
                            )}

                            {/* Genre Badges */}
                            {resolvedGenres.slice(0, 3).map((genreName) => (
                                <Badge key={genreName} variant="glass" size="md" className="uppercase tracking-wider font-bold text-[10px]">
                                    {genreName}
                                </Badge>
                            ))}
                        </div>

                        {/* Primary Action Row */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            {/* Play / Resume CTA */}
                            {isMovie ? (() => {
                                const releaseDateRaw = media?.releaseDate
                                const isMediaAvailable = isReleased(releaseDateRaw)
                                const availDateStr = getAvailabilityDate(releaseDateRaw)

                                return (
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        isLoading={isResolvingStream}
                                        disabled={!isMediaAvailable}
                                        enableHaptics={false}
                                        leftIcon={<Play className={`w-4 h-4 ${isMediaAvailable ? "fill-white text-white" : "fill-orange-400 text-orange-400"}`} />}
                                        className={`flex-1 sm:flex-none sm:min-w-[200px] h-12 uppercase tracking-wide font-extrabold text-xs sm:text-sm shadow-xl shadow-red-950/50 ${
                                            isMediaAvailable ? "" : "opacity-60 cursor-not-allowed"
                                        }`}
                                        onClick={() => {
                                            if (!isMediaAvailable) return
                                            haptics.heavy()
                                            if (!user) {
                                                openAuthModal({ title: `Sign in to watch ${title}` })
                                                return
                                            }
                                            startPlayback()
                                        }}
                                    >
                                        {isMediaAvailable ? (movieHistoryItem ? "Resume" : "Play Now") : `Available ${availDateStr}`}
                                    </Button>
                                )
                            })() : (
                                <Button
                                    variant="primary"
                                    size="lg"
                                    isLoading={isResolvingStream}
                                    enableHaptics={false}
                                    leftIcon={<Play className="w-4 h-4 fill-white text-white" />}
                                    className="flex-1 sm:flex-none sm:min-w-[200px] h-12 uppercase tracking-wide font-extrabold text-xs sm:text-sm shadow-xl shadow-red-950/50"
                                    onClick={() => {
                                        haptics.soft()
                                        if (!user) {
                                            openAuthModal({ title: `Sign in to watch ${title}` })
                                            return
                                        }
                                        if (historyItem && historyItem.season && historyItem.episode) {
                                            const ep = seasonDetails?.seasonNumber === historyItem.season && seasonDetails?.episodes?.length
                                                ? seasonDetails.episodes.find(e => e.episodeNumber === historyItem.episode)
                                                : null
                                            const finalEp = ep || { id: 0, name: `Episode ${historyItem.episode}`, overview: "", episodeNumber: historyItem.episode }
                                            startPlayback(historyItem.season, finalEp)
                                        } else {
                                            const finalEp = seasonDetails?.episodes?.[0] || { id: 0, name: "Episode 1", overview: "", episodeNumber: 1 }
                                            startPlayback(1, finalEp)
                                        }
                                    }}
                                >
                                    {historyItem && historyItem.season && historyItem.episode
                                        ? `Resume S${historyItem.season}:E${historyItem.episode}`
                                        : "Play S1:E1"}
                                </Button>
                            )}

                            {/* Trailer Action */}
                            {trailer && (
                                <Button
                                    variant="glass"
                                    size="icon"
                                    title="Watch Trailer"
                                    className="h-12 w-12 rounded-xl"
                                    onClick={() => {
                                        haptics.soft()
                                        window.open(`https://www.youtube.com/watch?v=${trailer.key}`, '_blank')
                                    }}
                                >
                                    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                                        <path fill="#FF0000" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z" />
                                        <path fill="#FFFFFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                                    </svg>
                                </Button>
                            )}

                            {/* Bookmark Action */}
                            {media && (
                                <>
                                    <HeroMyListButton
                                        id={String(media.id)}
                                        type={isMovie ? "movie" : "tv"}
                                        title={title}
                                        posterPath={media.posterPath || undefined}
                                    />
                                    <HeroShareButton
                                        id={String(media.id)}
                                        type={isMovie ? "movie" : "tv"}
                                        title={title}
                                    />
                                </>
                            )}
                        </div>

                        {/* Synopsis */}
                        {isLoading ? (
                            <div className="space-y-2 pt-2">
                                <div className="w-full h-4 bg-white/10 rounded animate-pulse" />
                                <div className="w-4/5 h-4 bg-white/10 rounded animate-pulse" />
                            </div>
                        ) : media?.overview ? (
                            <div className="pt-2">
                                <p className={`text-white/80 text-sm sm:text-base leading-relaxed font-normal transition-opacity duration-150 ${
                                    !isOverviewExpanded ? "line-clamp-3" : ""
                                }`}>
                                    {media.overview}
                                </p>
                                {media.overview.length > 180 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            haptics.soft()
                                            setIsOverviewExpanded(!isOverviewExpanded)
                                        }}
                                        className="mt-1 text-xs font-bold text-red-400 hover:text-red-300 uppercase tracking-wider cursor-pointer"
                                    >
                                        {isOverviewExpanded ? "Show Less" : "Read More"}
                                    </button>
                                )}
                            </div>
                        ) : null}

                        {/* Cast & Crew Line */}
                        {media?.credits?.cast && media.credits.cast.length > 0 && (
                            <div className="flex items-start gap-2 pt-1 text-xs sm:text-sm text-white/60">
                                <Users className="w-4 h-4 text-white/40 shrink-0 mt-0.5" />
                                <span className="line-clamp-2">
                                    <strong className="text-white/80">Starring:</strong> {media.credits.cast.slice(0, 6).map(c => c.name).join(", ")}
                                </span>
                            </div>
                        )}

                        {isMovie ? (
                            media?.credits?.crew?.find(c => c.job === 'Director') && (
                                <div className="flex items-center gap-2 text-xs sm:text-sm text-white/60">
                                    <Clapperboard className="w-4 h-4 text-white/40 shrink-0" />
                                    <span>
                                        <strong className="text-white/80">Director:</strong> {media.credits.crew.find(c => c.job === 'Director')?.name}
                                    </span>
                                </div>
                            )
                        ) : (
                            media?.createdBy && media.createdBy.length > 0 && (
                                <div className="flex items-center gap-2 text-xs sm:text-sm text-white/60">
                                    <PenTool className="w-4 h-4 text-white/40 shrink-0" />
                                    <span>
                                        <strong className="text-white/80">Creator:</strong> {media.createdBy.map((c) => c.name).join(", ")}
                                    </span>
                                </div>
                            )
                        )}

                        {/* 3. TV Episodes Section (For TV Shows) */}
                        {isTvShow && (
                            <div className="w-full flex flex-col gap-3 pt-4 border-t border-white/[0.08]">
                                <div className="flex items-center justify-between gap-4">
                                    <h2 className="text-white font-extrabold text-lg sm:text-xl tracking-tight">
                                        Episodes
                                    </h2>
                                    <SeasonPicker
                                        totalSeasons={media?.numberOfSeasons || 1}
                                        selectedSeason={selectedSeason}
                                        onSelectSeason={(season) => setSelectedSeason(season)}
                                    />
                                </div>

                                <EpisodeSwiperRow
                                    title=""
                                    episodes={seasonDetails?.episodes || []}
                                    selectedSeason={selectedSeason}
                                    isLoadingSeason={isLoadingSeason}
                                    noPadding={true}
                                    historyItem={historyItem}
                                    onEpisodeClick={(episode) => {
                                        haptics.heavy()
                                        if (!user) {
                                            openAuthModal({ title: `Sign in to watch ${title}` })
                                            return
                                        }
                                        startPlayback(selectedSeason, episode)
                                    }}
                                />
                            </div>
                        )}

                        {/* 4. Continue Watching Row */}
                        {continueWatching && continueWatching.length > 0 && (
                            <div className="w-full pt-4 border-t border-white/[0.08]">
                                <SwiperRow
                                    title="Continue Watching"
                                    items={continueWatching.map(toSwiperItem)}
                                    type="all"
                                    limit={15}
                                    noPadding={true}
                                />
                            </div>
                        )}

                        {/* 5. More Like This Recommendations Section */}
                        {recommendationsOrSimilar.length > 0 && (
                            <div className="w-full pt-4 border-t border-white/[0.08]">
                                <SwiperRow
                                    title="More Like This"
                                    items={recommendationsOrSimilar}
                                    type={isMovie ? "movie" : "tv"}
                                    limit={20}
                                    noPadding={true}
                                    onItemClick={(item) => {
                                        haptics.light()
                                        if (!user) {
                                            openAuthModal({
                                                title: `Sign in to explore ${item.title || (item as any).name}`,
                                                description: 'Create a free account or sign in to explore unlimited titles, recommendations, and 4K streaming.'
                                            })
                                            return
                                        }
                                        const targetType: "movie" | "tv" = (item.type === "movie" || item.type === "tv")
                                            ? item.type
                                            : (isMovie ? "movie" : "tv")
                                        modal?.openModal(Number(item.id), targetType, item as unknown as MediaItemDetail)
                                    }}
                                />
                            </div>
                        )}
                        {/* Bottom Safe Area Spacer */}
                        <div className="w-full h-8" />
                    </div>
                </div>
            )}
        </div>,
        document.body
    )
}

function toSwiperItem(item: UserMediaItem): MovieMetadata {
    return {
        id: parseInt(String(item.id), 10) || 0,
        title: item.title || 'Untitled',
        originalTitle: '',
        overview: '',
        posterPath: item.posterPath || null,
        backdropPath: item.backdropPath || null,
        type: item.type === 'tv' ? 'tv' : 'movie',
        releaseDate: '',
        voteAverage: 0,
        voteCount: 0,
        popularity: 0,
        genres: [],
        adult: false
    }
}
