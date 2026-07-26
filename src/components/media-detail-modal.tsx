/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import { Play, X, Star, Calendar, Clock, Tv, ChevronDown, Video as Youtube, Users, Clapperboard, PenTool, ArrowLeft, RefreshCw, AlertTriangle, PlayCircle, XCircle, Info, Download, Zap, Server, Crown, Link, Sparkles, Rocket, Flame, Activity, Globe, HelpCircle } from "lucide-react"
import { trackEvent } from "@/lib/analytics"
import { PlayerTourBeacon, TourStep } from "@/components/ui/player-tour-beacon"

import { api } from "@/lib/api"
import axios from 'axios'
import { getTmdbImage } from "@/lib/image-utils"
import { cn } from "@/lib/utils"
import { formatShortDate, isReleased } from "@/lib/date-utils"
import { useUserContent, UserMediaItem } from "@/components/user-content-provider"
import { useAuth } from "@/components/auth-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { SwiperRow } from "@/components/swiper-row"
import { EpisodeSwiperRow } from "@/components/episodes/episode-swiper-row"
import { MovieMetadata } from "@/types/movie"
import { HeroMyListButton } from "@/components/hero-my-list-button"
import { HeroShareButton } from "@/components/hero-share-button"
import { haptics } from "@/lib/haptics"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { BlueprintFrame } from "@/components/ui/decor-icon"

import { createPortal } from "react-dom"
import { EpisodeCard, EpisodeSkeletonCard } from "@/components/episodes/episode-card"
import { VideoPlayer } from "@/components/video-player"
import { getTabId } from "@/lib/tab-id"
import { useKillSwitch } from "@/hooks/use-kill-switch"
import { supabase } from "@/lib/supabase"

const PROVIDERS = [
    {
        id: 'peachify',
        label: 'Peachify',
        badge: 'Fast',
        icon: Zap,
    },
    {
        id: 'vidcore',
        label: 'VidCore',
        badge: 'Stable',
        icon: Server,
    },
    {
        id: 'vidking',
        label: 'VidKing',
        badge: 'New',
        icon: Crown,
    },
    {
        id: 'vidlink',
        label: 'VidLink',
        badge: 'JW',
        icon: Link,
    },
    {
        id: 'videasy',
        label: 'Videasy',
        badge: 'Smart',
        icon: Sparkles,
    },
    {
        id: 'vidzee',
        label: 'VidZee',
        badge: 'V2',
        icon: Tv,
    },
    {
        id: 'vidnest',
        label: 'VidNest',
        badge: 'Fun',
        icon: Rocket,
    },
    {
        id: 'vidpro',
        label: 'VidPro',
        badge: 'Premium',
        icon: Flame,
    },
    {
        id: 'embedmaster',
        label: 'EmbedMaster',
        badge: 'Alt',
        icon: Activity,
    },
    {
        id: 'vidsrc',
        label: 'VidSrc',
        badge: 'Free',
        icon: PlayCircle,
    },
    {
        id: 'vidrock',
        label: 'VidRock',
        badge: 'Sync',
        icon: PlayCircle,
    },
    {
        id: '111movies',
        label: '111Movies',
        badge: 'Alt',
        icon: Globe,
    },
]

const PLAYER_TOUR_STEPS: TourStep[] = [
    {
        id: "provider_selector",
        title: "Switch Streaming Server",
        body: "If the stream is buffering or failing to load, tap here to switch to another server provider.",
        align: "bottom",
        iconType: "provider"
    },
    {
        id: "fix_stream",
        title: "Fix Stream Helper",
        body: "Click 'Fix Stream' anytime to clear cache, refresh sources, or force reload the stream.",
        align: "bottom",
        iconType: "fix"
    },
    {
        id: "play_ad_instruction",
        title: "Play & Pop-up Ad Guide",
        body: "",
        align: "center",
        iconType: "play_ad"
    },
    {
        id: "fullscreen_back_instruction",
        title: "Fullscreen & Back Gesture",
        body: "",
        align: "top-right",
        iconType: "fullscreen_back"
    }
]

export interface Genre {
    id: number
    name: string
}

export interface CastMember {
    id: number
    name: string
    character?: string
}

export interface CrewMember {
    id: number
    name: string
    job: string
}

export interface Video {
    id: string
    iso_639_1: string
    iso_3166_1: string
    key: string
    name: string
    site: string
    size: number
    type: string
}

export interface Episode {
    id: number
    name: string
    overview: string
    stillPath?: string
    runtime?: number
    airDate?: string
    episodeNumber: number
}

export interface SeasonDetails {
    id: number
    name: string
    overview: string
    seasonNumber: number
    episodes: Episode[]
}

export interface TmdbImage {
    file_path: string
    iso_639_1?: string | null
    aspect_ratio?: number
    height?: number
    width?: number
}

export interface MediaItemDetail {
    id: number
    title?: string
    name?: string
    originalName?: string
    overview?: string
    posterPath?: string | null
    backdropPath?: string | null
    logoPath?: string | null
    voteAverage?: number
    releaseDate?: string
    firstAirDate?: string
    runtime?: number
    numberOfSeasons?: number
    genres?: Genre[]
    credits?: {
        cast?: CastMember[]
        crew?: CrewMember[]
    }
    videos?: {
        results?: Video[]
    }
    images?: {
        logos?: TmdbImage[]
        backdrops?: TmdbImage[]
        posters?: TmdbImage[]
    }
    createdBy?: Array<{ name: string }>
}

interface MediaDetailModalProps {
    isOpen: boolean
    onClose: () => void
    mediaId: number | null
    mediaType: "movie" | "tv" | null
    initialData?: MediaItemDetail | null
}



export function MediaDetailModal({ isOpen, onClose, mediaId, mediaType, initialData }: MediaDetailModalProps) {
    const [mediaState, setMediaState] = useState<MediaItemDetail | null>(null)
    const media = mediaState || initialData

    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // TV-specific TV states
    const [selectedSeason, setSelectedSeason] = useState(1)
    const [seasonDetails, setSeasonDetails] = useState<SeasonDetails | null>(null)
    const [isLoadingSeason, setIsLoadingSeason] = useState(true)

    // Playback state
    const [isPlaying, setIsPlaying] = useState(false)
    const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null)

    // Player Toolbar & State Integration
    const [provider, setProvider] = useState(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('v1b3_provider') || 'peachify'
        }
        return 'peachify'
    })
    const [refreshKey, setRefreshKey] = useState(0)
    const [refreshCount, setRefreshCount] = useState(0)
    const [showProviderDropdown, setShowProviderDropdown] = useState(false)
    const [showProviderInfo, setShowProviderInfo] = useState(false)
    const [downloadOverlayUrl, setDownloadOverlayUrl] = useState<string | null>(null)
    const [isResolvingDownload, setIsResolvingDownload] = useState(false)
    const providerDropdownRef = useRef<HTMLDivElement>(null)
    const providerInfoRef = useRef<HTMLDivElement>(null)

    // Video Player Guided Tour State
    const [tourStepIndex, setTourStepIndex] = useState<number | null>(null)

    const isCurrentlyPlaying = isPlaying || !!playingEpisode

    useEffect(() => {
        if (isCurrentlyPlaying) {
            const tourSeen = localStorage.getItem("hprime_player_tour_seen")
            if (!tourSeen) {
                setTourStepIndex(0)
            }
        } else {
            setTourStepIndex(null)
        }
    }, [isCurrentlyPlaying])

    useEffect(() => {
        if (tourStepIndex === null) return
        const timer = setTimeout(() => {
            if (tourStepIndex + 1 < PLAYER_TOUR_STEPS.length) {
                setTourStepIndex(tourStepIndex + 1)
            } else {
                handleCompleteTour()
            }
        }, 10000)
        return () => clearTimeout(timer)
    }, [tourStepIndex])

    const handleGotIt = () => {
        haptics.medium()
        if (tourStepIndex !== null && tourStepIndex + 1 < PLAYER_TOUR_STEPS.length) {
            setTourStepIndex(tourStepIndex + 1)
        } else {
            handleCompleteTour()
        }
    }

    const handleCompleteTour = () => {
        setTourStepIndex(null)
        localStorage.setItem("hprime_player_tour_seen", "true")
    }

    const handleReplayTour = () => {
        haptics.medium()
        setShowProviderDropdown(false)
        setShowProviderInfo(false)
        setTourStepIndex(0)
    }

    // Concurrency control states
    const [checking, setChecking] = useState(true)
    const [conflict, setConflict] = useState<Record<string, unknown> | null>(null)

    // Responsive height offsets for vertical player alignment
    const [playerOffset, setPlayerOffset] = useState(132)

    useEffect(() => {
        const handleResize = () => {
            setPlayerOffset(window.innerWidth >= 768 ? 160 : 132)
        }
        handleResize()
        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    const { getProviderStatus } = useKillSwitch()

    const availableProviders = PROVIDERS.map(p => {
        const status = getProviderStatus(p.id)
        return { ...p, disabled: status.isDisabled, disabledMessage: status.message }
    })

    const activeProvider = availableProviders.find(p => p.id === provider) || availableProviders[0]

    // Episode Snap Scroll State



    

    
    const { user } = useAuth()
    const openAuthModal = useAuthModalStore((s) => s.openModal)
    const { continueWatching, addToContinueWatching, refetch } = useUserContent()

    const modalRef = useRef<HTMLDivElement>(null)
    const lastWatchedRef = useRef<HTMLDivElement>(null)

    // Find history for this TV show
    const historyItem = mediaType === "tv"
        ? continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "tv")
        : null

    // Find history for this Movie
    const movieHistoryItem = mediaType === "movie"
        ? continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "movie")
        : null

    // Auto-select season of last watched episode
    useEffect(() => {
        if (isOpen && mediaId && mediaType === "tv" && continueWatching.length > 0) {
            const hist = continueWatching.find(item => String(item.id) === String(mediaId) && item.type === "tv")
            if (hist && hist.season) {
                setSelectedSeason(hist.season)
            }
        }
    }, [isOpen, mediaId, mediaType, continueWatching])

    const recommendationsOrSimilar = useMemo(() => {
        if (!media) return []
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = (media as any).recommendations?.results || (media as any).similar?.results || []
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return raw.map((item: any) => ({
            id: item.id,
            title: item.title || item.name || 'Untitled',
            originalTitle: item.original_title || item.original_name || '',
            overview: item.overview || '',
            posterPath: item.poster_path || item.posterPath || null,
            backdropPath: item.backdrop_path || item.backdropPath || null,
            type: (item.media_type || mediaType || 'movie') === 'tv' ? 'tv' : 'movie',
            releaseDate: item.release_date || item.first_air_date || '',
            voteAverage: item.vote_average || 0,
            voteCount: item.vote_count || 0,
            popularity: item.popularity || 0,
            genres: [],
            adult: false
        }))
    }, [media, mediaType])

    // Concurrency Check Effect
    useEffect(() => {
        const isPlayingMedia = isPlaying || !!playingEpisode
        if (!isPlayingMedia) return

        const checkConcurrency = async () => {
            setChecking(true)
            const tabId = getTabId()
            try {
                const token = (await supabase.auth.getSession()).data.session?.access_token
                if (!token) { setChecking(false); return }

                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/user/concurrency?tabId=${tabId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                })
                const data = await res.json()
                setConflict(data.conflict ? data.activeSessions[0] : null)
            } catch (e) {
                setConflict(null)
            } finally {
                setChecking(false)
            }
        }
        checkConcurrency()
    }, [isPlaying, playingEpisode])

    // Dropdowns click outside closer
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (providerDropdownRef.current && !providerDropdownRef.current.contains(e.target as Node)) {
                setShowProviderDropdown(false)
            }
            if (providerInfoRef.current && !providerInfoRef.current.contains(e.target as Node)) {
                setShowProviderInfo(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    // Persist provider selection
    useEffect(() => {
        localStorage.setItem('v1b3_provider', provider)
    }, [provider])

    // Player action analytics events
    useEffect(() => {
        const isPlayingMedia = isPlaying || !!playingEpisode
        if (!isPlayingMedia || !media) return

        const currSeason = isMovie ? undefined : selectedSeason
        const currEpisode = isMovie ? undefined : playingEpisode?.episodeNumber

        trackEvent('Player Modal Opened', { 
            tmdb_id: media.id, 
            media_type: mediaType, 
            season_number: currSeason, 
            episode_number: currEpisode,
            media_title: title,
            initial_provider: provider
        })

        return () => {
            trackEvent('Player Modal Closed', {
                tmdb_id: media.id,
                media_title: title
            })
        }
    }, [isPlaying, playingEpisode, media])

    // Escape listener to exit playback or close modal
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
    }, [isOpen, isPlaying, playingEpisode, onClose])



    // Tracking: Viewed Media Modal
    const hasTrackedModalRef = useRef(false)
    useEffect(() => {
        if (!isOpen) {
            hasTrackedModalRef.current = false
            return
        }

        const title = media?.title || media?.name || media?.originalName
        if (isOpen && media?.id && title && !hasTrackedModalRef.current) {
            trackEvent('Viewed Media Modal', {
                media_title: title,
                media_type: mediaType,
                tmdb_id: media.id
            })
            hasTrackedModalRef.current = true
        }
    }, [isOpen, media?.id, media?.title, media?.name, media?.originalName, mediaType])

    // Tracking: Changed Season
    const previousSeasonRef = useRef(selectedSeason)
    useEffect(() => {
        if (isOpen && mediaType === 'tv' && media && previousSeasonRef.current !== selectedSeason) {
            trackEvent('Changed Season', {
                media_title: media.title || media.name || media.originalName,
                new_season_number: selectedSeason,
                tmdb_id: media.id,
                media_type: mediaType
            })
            previousSeasonRef.current = selectedSeason
        }
    }, [selectedSeason, isOpen, mediaType, media])

    useEffect(() => {
        if (!isLoadingSeason && seasonDetails && lastWatchedRef.current && historyItem && historyItem.episode && historyItem.episode > 1) {
            const timer = setTimeout(() => {
                lastWatchedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
            }, 100)
            return () => clearTimeout(timer)
        }
    }, [isLoadingSeason, seasonDetails, historyItem])

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden"
        } else {
            document.body.style.overflow = ""
        }
        return () => {
            document.body.style.overflow = ""
        }
    }, [isOpen])



    // Reset states when modal is closed or mediaId changes
    useEffect(() => {
        setMediaState(null)
        setSeasonDetails(null)
        setIsPlaying(false)
        setPlayingEpisode(null)
        setSelectedSeason(1)
        setError(null)
        setIsLoadingSeason(mediaType === "tv")
    }, [isOpen, mediaId, mediaType])

    // Sync Video Player with Android / Mobile Hardware Back Button
    useEffect(() => {
        const isPlayerActive = isPlaying || playingEpisode !== null
        if (!isPlayerActive || typeof window === 'undefined') return

        window.history.pushState({ hprimeVideoPlayer: true }, '')

        const handlePopState = () => {
            setIsPlaying(false)
            setPlayingEpisode(null)
        }

        window.addEventListener('popstate', handlePopState)
        return () => window.removeEventListener('popstate', handlePopState)
    }, [isPlaying, playingEpisode])

    // Fetch full supplementary media details (genres, runtime, cast, crew, creators)
    useEffect(() => {
        if (!isOpen || !mediaId || !mediaType) return

        const controller = new AbortController()

        const fetchDetails = async () => {
            setIsLoading(true)
            setError(null)
            try {
                const response = await api.get(`/${mediaType}/${mediaId}`, {
                    signal: controller.signal
                })
                const responseData = response.data
                const data = responseData?.data || responseData
                if (data) {
                    setMediaState((prev) => {
                        const current = prev && prev.id === mediaId ? prev : initialData;
                        if (current) {
                            return { ...current, ...data }
                        }
                        return data
                    })
                } else if (responseData && responseData.success === false) {
                    if (!initialData) {
                        setError(responseData.message || "Failed to load details.")
                    }
                }
            } catch (err) {
                if (axios.isCancel(err)) return
                console.error("Failed to fetch media details:", err)
                if (!initialData) {
                    setError("Failed to load details. Please try again.")
                }
            } finally {
                setIsLoading(false)
            }
        }

        fetchDetails()

        return () => {
            controller.abort()
        }
    }, [isOpen, mediaId, mediaType, initialData])

    // Fetch TV season details (episodes)
    useEffect(() => {
        if (!isOpen || mediaType !== "tv" || !mediaId || !media || media.id !== mediaId) return

        const controller = new AbortController()

        const fetchSeason = async () => {
            setIsLoadingSeason(true)
            try {
                const response = await api.get(`/tv-series/${mediaId}/season/${selectedSeason}`, {
                    signal: controller.signal
                })
                const responseData = response.data
                const data = responseData?.data || responseData
                if (data) {
                    setSeasonDetails(data)
                }
            } catch (err) {
                if (axios.isCancel(err)) return
                console.error("Failed to fetch season details:", err)
            } finally {
                setIsLoadingSeason(false)
            }
        }

        fetchSeason()

        return () => {
            controller.abort()
        }
    }, [isOpen, mediaId, mediaType, selectedSeason, media])

    const logoUrl = useMemo(() => {
        if (!media) return null
        
        const logos = media.images?.logos || []
        if (logos.length > 0) {
            const enLogo = logos.find((img: any) => img.iso_639_1 === 'en') || logos[0]
            if (enLogo && enLogo.file_path) {
                return getTmdbImage(enLogo.file_path, 'w500')
            }
        }
        
        const path = media.logoPath
        if (path) {
            return getTmdbImage(path, 'w500')
        }
        
        return null
    }, [media])

    const handleTakeOver = async () => {
        try {
            const token = (await supabase.auth.getSession()).data.session?.access_token
            if (!token) return
            await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/user/revoke-others`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            })
            setConflict(null)
        } catch (e) {
            alert("Failed to stop other session. Please close it manually.")
        }
    }

    const handleFixStream = () => {
        if (!media) return
        trackEvent('Stream Fixed', {
            provider: provider,
            media_title: title,
            tmdb_id: media.id,
            media_type: mediaType
        })
        setRefreshKey(k => k + 1)
        setRefreshCount(c => c + 1)
    }

    const handleClosePlayer = () => {
        haptics.rigid()
        setIsPlaying(false)
        setPlayingEpisode(null)
        refetch()
        setTimeout(refetch, 1000)
    }

    const handleEpisodeChange = (newSeason: number, newEpisode: number) => {
        setSelectedSeason(newSeason)
        const matchedEpisode = seasonDetails?.episodes?.find((e: any) => e.episodeNumber === newEpisode)
        const finalEp: Episode = matchedEpisode || {
            id: 0,
            name: `Episode ${newEpisode}`,
            overview: '',
            episodeNumber: newEpisode
        }
        setPlayingEpisode(finalEp)
        
        if (media) {
            addToContinueWatching({
                id: media.id,
                type: "tv",
                title: title,
                posterPath: media.posterPath || undefined,
                backdropPath: media.backdropPath || undefined,
                season: newSeason,
                episode: newEpisode,
            })
        }
    }

    const isDetailsLoading = useMemo(() => {
        return isLoading || !mediaState || mediaState.id !== mediaId
    }, [isLoading, mediaState, mediaId])

    if (!isOpen) return null

    const backdropPath = media?.backdropPath || media?.posterPath
    const imageUrl = getTmdbImage(backdropPath, "w1280")
    const title = media ? (media.title || media.name || media.originalName || "Untitled") : ""
    const isMovie = mediaType === "movie"
    const trailer = media?.videos?.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube')

    const renderTitle = () => {
        if (logoUrl) {
            return (
                <div className="relative mb-2 w-full h-[28px] sm:h-[45px] md:h-[55px] lg:h-[65px] select-none animate-in fade-in duration-300">
                    <div className="absolute bottom-0 left-0 w-full h-[150%] flex items-end justify-start overflow-hidden">
                        <img
                            src={logoUrl}
                            alt={`${title} logo`}
                            className="w-auto max-h-full object-contain object-left-bottom drop-shadow-lg"
                        />
                    </div>
                </div>
            )
        }

        if (isDetailsLoading) {
            return (
                <div className="w-[50%] max-w-[250px] h-[35px] sm:h-[45px] md:h-[55px] lg:h-[65px] bg-white/10 animate-pulse rounded-md mb-2" />
            )
        }

        return (
            <h2 className="text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-white drop-shadow-2xl tracking-tighter leading-none select-none line-clamp-1 text-left w-full">
                {title}
            </h2>
        )
    }

    const target = typeof document !== 'undefined' ? document.getElementById('hprime-drawer-content') : null
    if (!target) return null

    return createPortal(
        <div ref={modalRef} className="w-full h-full flex flex-col relative overflow-hidden bg-transparent">
            {isCurrentlyPlaying && media ? (
                // ── Player Mode (Rendered Inline in Same Panel Container) ──
                <div className="w-full h-full flex flex-col bg-transparent relative">
                    {/* Unified Header / Action Toolbar */}
                    <div className="w-full flex items-center justify-between gap-3 px-4 py-3 sm:px-6 md:px-8 border-b border-white/10 bg-black/60 relative z-[100] shrink-0">
                        {/* Left Side: Back button + Divider + Provider Selector + Fix Stream */}
                        <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                            <BackButton 
                                onClick={handleClosePlayer} 
                                className="relative top-auto left-auto h-8 px-3" 
                            />
                            
                            {!checking && !conflict && (
                                <>
                                    <div className="w-px h-5 bg-white/10 shrink-0" />
                                    
                                    {/* Provider Dropdown */}
                                    <div className="relative" ref={providerDropdownRef}>
                                        {tourStepIndex === 0 && (
                                            <PlayerTourBeacon
                                                currentStepIndex={tourStepIndex}
                                                stepId="provider_selector"
                                                step={PLAYER_TOUR_STEPS[0]}
                                                totalSteps={PLAYER_TOUR_STEPS.length}
                                                onGotIt={handleGotIt}
                                                onSkipAll={handleCompleteTour}
                                                className="-bottom-1 left-2"
                                            />
                                        )}

                                        <button
                                            onClick={() => { 
                                                haptics.medium()
                                                setShowProviderDropdown(v => !v); 
                                                setShowProviderInfo(false) 
                                            }}
                                            className="flex items-center gap-1.5 h-8 pl-2.5 pr-2 rounded-full bg-black/40 border border-white/10 hover:border-white/20 text-white text-xs font-medium transition-all"
                                        >
                                            <activeProvider.icon className="w-3.5 h-3.5 text-white/60 shrink-0" />
                                            <span className="hidden sm:inline">{activeProvider.label}</span>
                                            <span className="inline sm:hidden text-[10px] text-white/60">{activeProvider.badge}</span>
                                            <ChevronDown className={cn("w-3 h-3 text-white/40 transition-transform shrink-0", showProviderDropdown && "rotate-180")} />
                                        </button>

                                        {showProviderDropdown && (
                                            <div className="absolute top-full left-0 mt-2 w-[280px] sm:w-[420px] bg-[#141414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[110] animate-in fade-in zoom-in-95 duration-150 flex flex-col">
                                                <div className="px-3 py-2 border-b border-white/5 shrink-0">
                                                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-semibold">Select Provider</p>
                                                </div>
                                                <div className="flex-1 max-h-[300px] overflow-y-auto scrollbar-thin grid grid-cols-2 gap-1 p-1.5 bg-zinc-950/20">
                                                    {availableProviders.map(p => (
                                                        <button
                                                            key={p.id}
                                                            disabled={p.disabled}
                                                            onClick={() => { 
                                                                haptics.medium()
                                                                setProvider(p.id); 
                                                                setShowProviderDropdown(false); 
                                                                setRefreshKey(k => k + 1) 
                                                                trackEvent('Switched Provider', { 
                                                                    previous_provider: provider, 
                                                                    new_provider: p.id, 
                                                                    media_title: title,
                                                                    reason: 'manual',
                                                                    tmdb_id: media.id,
                                                                    media_type: mediaType
                                                                })
                                                            }}
                                                            className={cn(
                                                                "flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors",
                                                                provider === p.id ? "bg-white/10" : "hover:bg-white/5",
                                                                p.disabled && "opacity-50 cursor-not-allowed"
                                                            )}
                                                        >
                                                            <p.icon className={cn(
                                                                "w-4 h-4 shrink-0",
                                                                provider === p.id ? "text-white" : "text-white/40"
                                                            )} />
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <span className="text-sm font-medium text-white truncate">{p.label}</span>
                                                                    <span className={cn(
                                                                        "text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wide shrink-0",
                                                                        p.id === 'peachify' ? "bg-green-500/20 text-green-400" :
                                                                        p.id === 'vidcore' ? "bg-blue-500/20 text-blue-400" :
                                                                        "bg-orange-500/20 text-orange-400"
                                                                    )}>{p.badge}</span>
                                                                </div>
                                                                {p.disabled && (
                                                                    <p className="text-[10px] mt-0.5 text-red-400">
                                                                        {p.disabledMessage || 'Disabled by admin'}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="px-3 py-2 border-t border-white/5 bg-white/[0.02] shrink-0">
                                                    <p className="text-[10px] text-white/30">Switching provider reloads the stream.</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Fix Stream + Info */}
                                    <div className="relative" ref={providerInfoRef}>
                                        {tourStepIndex === 1 && (
                                            <PlayerTourBeacon
                                                currentStepIndex={tourStepIndex}
                                                stepId="fix_stream"
                                                step={PLAYER_TOUR_STEPS[1]}
                                                totalSteps={PLAYER_TOUR_STEPS.length}
                                                onGotIt={handleGotIt}
                                                onSkipAll={handleCompleteTour}
                                                className="-bottom-1 left-2"
                                            />
                                        )}

                                        <div className="flex items-center rounded-full border border-white/10 bg-black/40 overflow-hidden">
                                            <button
                                                onClick={handleFixStream}
                                                className="flex items-center gap-1.5 px-2.5 h-8 text-gray-400 hover:text-white hover:bg-white/5 text-xs font-medium transition-all"
                                                title="Force reload stream with a new cache-buster to bypass limits"
                                            >
                                                <RefreshCw className={cn("w-3.5 h-3.5", refreshKey > 0 && "text-green-400")} />
                                                <span className="hidden sm:inline">Fix Stream</span>
                                                {refreshCount > 0 && (
                                                    <span className="hidden sm:flex items-center justify-center w-4 h-4 rounded-full bg-white/10 text-[9px] text-white/60 font-bold">
                                                        {refreshCount}
                                                    </span>
                                                )}
                                            </button>
                                            <button
                                                onClick={() => { 
                                                    haptics.medium()
                                                    setShowProviderInfo(v => !v); 
                                                    setShowProviderDropdown(false) 
                                                }}
                                                className="flex items-center justify-center w-7 h-8 border-l border-white/10 text-white/30 hover:text-white/70 transition-colors"
                                                title="Stream Support Info"
                                            >
                                                <Info className="w-3 h-3" />
                                            </button>
                                            <button
                                                onClick={handleReplayTour}
                                                className="flex items-center justify-center w-7 h-8 border-l border-white/10 text-white/30 hover:text-white/80 transition-colors"
                                                title="Replay Video Player Tour Hints"
                                            >
                                                <HelpCircle className="w-3 h-3" />
                                            </button>
                                        </div>

                                        {showProviderInfo && (
                                            <div className="absolute top-full left-0 mt-2 w-72 bg-[#141414] border border-white/10 rounded-2xl shadow-2xl p-4 z-[110] animate-in fade-in zoom-in-95 duration-150">
                                                <div className="flex items-center gap-2 mb-3">
                                                    <Zap className="w-4 h-4 text-yellow-400" />
                                                    <span className="text-sm font-semibold text-white">Stream Support</span>
                                                </div>
                                                <p className="text-xs text-white/50 leading-relaxed mb-3">
                                                    Fixes the stream if it&apos;s buffering, stuck, or shows an error. If buffering persists, try switching to a different provider for better performance.
                                                </p>
                                                <div className="text-[11px] text-white/30 border-t border-white/5 pt-3 space-y-1">
                                                    <p>• Works for all providers</p>
                                                    <p>• Use if video stalls or buffers endlessly</p>
                                                    <p>• Switching providers also resets the stream</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Right Side: Download + Info Badge */}
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                disabled={isResolvingDownload}
                                onClick={async () => {
                                    haptics.medium()
                                    setIsResolvingDownload(true)
                                    const currSeason = isMovie ? undefined : selectedSeason
                                    const currEpisode = isMovie ? undefined : playingEpisode?.episodeNumber
                                    trackEvent('Download Clicked', {
                                        tmdb_id: media.id,
                                        media_type: mediaType,
                                        season_number: currSeason,
                                        episode_number: currEpisode,
                                        media_title: title,
                                        provider: 'vidvault'
                                    });
                                    try {
                                        const tokenResp = await api.post('/api/player/token', {
                                            tmdbId: media.id,
                                            type: mediaType,
                                            season: currSeason,
                                            episode: currEpisode,
                                            provider: 'download'
                                        });
                                        if (tokenResp.data?.success && tokenResp.data?.token) {
                                            trackEvent('Download Token Resolved', {
                                                tmdb_id: media.id,
                                                media_type: mediaType,
                                                season_number: currSeason,
                                                episode_number: currEpisode,
                                                media_title: title
                                            });
                                            setDownloadOverlayUrl(`/api/download?token=${tokenResp.data.token}`);
                                        } else {
                                            alert(tokenResp.data?.error || "Failed to generate secure download link");
                                        }
                                    } catch (e: unknown) {
                                        alert("Failed to resolve download URL. Please try again.");
                                    } finally {
                                        setIsResolvingDownload(false)
                                    }
                                }}
                                className={cn(
                                    "flex items-center justify-center w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/5 text-white/60 hover:text-white transition-all",
                                    isResolvingDownload && "opacity-50 cursor-not-allowed"
                                )}
                                title="Download Media"
                            >
                                {isResolvingDownload ? (
                                    <RefreshCw className="w-4 h-4 animate-spin text-white/60" />
                                ) : (
                                    <Download className="w-4 h-4" />
                                )}
                            </button>

                            <div className="px-3 h-8 flex items-center rounded-full bg-white/5 border border-white/5 text-white/60 text-xs font-medium truncate max-w-[120px] sm:max-w-none">
                                {isMovie ? title : `S${selectedSeason} · E${playingEpisode?.episodeNumber || ''}`}
                            </div>
                        </div>
                    </div>

                    {/* Player Main Area */}
                    <div className="w-full flex-1 bg-black relative flex items-center justify-center overflow-hidden p-4 sm:p-6 md:p-8">
                        {checking ? (
                            <div className="flex flex-col items-center gap-3">
                                <RefreshCw className="w-7 h-7 text-white/20 animate-spin" />
                                <div className="text-white/30 text-xs font-medium uppercase tracking-widest">Verifying Session...</div>
                            </div>
                        ) : conflict ? (
                            <div className="flex flex-col items-center gap-5 max-w-sm text-center p-6">
                                <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                                    <AlertTriangle className="w-7 h-7 text-amber-500" />
                                </div>
                                <div className="space-y-1.5">
                                    <h3 className="text-lg font-bold text-white">Concurrent Stream Detected</h3>
                                    <p className="text-white/40 text-sm">
                                        Active on another device:<br />
                                        <span className="text-amber-400 font-mono text-xs">{(conflict.device as string) || 'Unknown Device'}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 w-full">
                                    <button
                                        onClick={handleClosePlayer}
                                        className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/60 text-sm font-medium transition-colors flex items-center justify-center gap-2"
                                    >
                                        <XCircle className="w-4 h-4" />
                                        Cancel
                                    </button>
                                    <button
                                        onClick={() => {
                                            haptics.success()
                                            handleTakeOver()
                                        }}
                                        className="flex-1 py-2.5 rounded-xl bg-white text-black hover:bg-white/90 text-sm font-bold transition-all flex items-center justify-center gap-2"
                                    >
                                        <PlayCircle className="w-4 h-4" />
                                        Play Here
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div 
                                className="w-full aspect-video relative flex items-center justify-center"
                                style={{
                                    maxWidth: `min(100%, calc((100dvh - ${playerOffset}px) * 16 / 9))`
                                }}
                            >
                                <VideoPlayer
                                    tmdbId={media.id}
                                    type={mediaType as 'movie' | 'tv'}
                                    season={isMovie ? undefined : selectedSeason}
                                    episode={isMovie ? undefined : playingEpisode?.episodeNumber}
                                    onEpisodeChange={isMovie ? undefined : handleEpisodeChange}
                                    provider={provider}
                                    refreshKey={refreshKey}
                                    mediaTitle={isMovie ? title : `${title} - S${selectedSeason}E${playingEpisode?.episodeNumber || ''}`}
                                    posterPath={media.posterPath || undefined}
                                    backdropPath={media.backdropPath || undefined}
                                />

                                {/* Tour Step 3: Center Play & Pop-up Ad Hint */}
                                {tourStepIndex === 2 && (
                                    <PlayerTourBeacon
                                        currentStepIndex={tourStepIndex}
                                        stepId="play_ad_instruction"
                                        step={PLAYER_TOUR_STEPS[2]}
                                        totalSteps={PLAYER_TOUR_STEPS.length}
                                        onGotIt={handleGotIt}
                                        onSkipAll={handleCompleteTour}
                                        className="inset-0 flex items-center justify-center pointer-events-none z-[160]"
                                    />
                                )}

                                {/* Tour Step 4: Bottom-Right Fullscreen & Back Gesture Hint */}
                                {tourStepIndex === 3 && (
                                    <PlayerTourBeacon
                                        currentStepIndex={tourStepIndex}
                                        stepId="fullscreen_back_instruction"
                                        step={PLAYER_TOUR_STEPS[3]}
                                        totalSteps={PLAYER_TOUR_STEPS.length}
                                        onGotIt={handleGotIt}
                                        onSkipAll={handleCompleteTour}
                                        className="bottom-4 right-4 z-[160]"
                                    />
                                )}
                            </div>
                        )}

                        {/* In-App Download Overlay */}
                        {downloadOverlayUrl && (
                            <div className="absolute inset-0 z-[200] bg-[#0a0a0a] flex flex-col">
                                <div className="flex items-center justify-between p-3 md:p-4 bg-zinc-900 border-b border-white/10 gap-4">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Download className="w-4 h-4 text-white/70 shrink-0" />
                                        <span className="text-xs md:text-sm font-semibold text-white/80 truncate">
                                            Download Menu (vidvault.ru)
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            onClick={() => {
                                                haptics.success();
                                                alert("Thanks for your feedback!");
                                            }}
                                            className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-200 hover:text-white px-2.5 py-1.5 rounded-full text-xs font-medium transition-all"
                                        >
                                            👍 Yes
                                        </button>
                                        <button
                                            onClick={() => {
                                                haptics.medium();
                                                alert("Thank you. We will report this issue to our admins.");
                                            }}
                                            className="bg-rose-600/20 hover:bg-rose-600 text-rose-200 hover:text-white px-2.5 py-1.5 rounded-full text-xs font-medium transition-all"
                                        >
                                            👎 No
                                        </button>
                                        <button
                                            onClick={() => setDownloadOverlayUrl(null)}
                                            className="flex items-center gap-1.5 bg-red-600/20 hover:bg-red-600 text-red-200 hover:text-white px-3 py-1.5 rounded-full text-xs font-bold transition-all"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                            Close
                                        </button>
                                    </div>
                                </div>
                                <iframe
                                    src={downloadOverlayUrl}
                                    className="w-full flex-1 border-none bg-zinc-950"
                                    sandbox="allow-scripts allow-downloads allow-same-origin allow-popups allow-forms"
                                />
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                // ── Default Media Details Mode ──
                <>
                    <BackButton onClick={onClose} />

                    {isLoading && !media && (
                        <div className="w-full h-full flex flex-col relative overflow-hidden">
                            {/* Backdrop skeleton */}
                            <div className="absolute inset-0 bg-zinc-900 animate-pulse" />
                            {/* Left-side gradient mask */}
                            <div className="absolute inset-0 w-[80%]"
                                style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 40%, transparent 100%)' }}
                            />

                            {/* Content skeleton — mirrors real layout */}
                            <div className="relative z-20 flex flex-col h-full w-full pl-4 pr-4 md:pl-8 md:pr-8 lg:pl-[7.25rem] lg:pr-[7.25rem] pb-4 pt-4 md:pt-6">
                                <div className="flex-1 min-h-[10px]" />

                                <div className="w-full max-w-[95%] sm:max-w-[500px] lg:max-w-[700px] flex flex-col gap-3 md:gap-4">
                                    {/* Title */}
                                    <div className="space-y-2">
                                        <div className="h-8 md:h-10 w-64 md:w-96 bg-white/10 rounded-lg animate-pulse" />
                                        <div className="h-4 w-32 bg-white/6 rounded animate-pulse" />
                                    </div>

                                    {/* Badge pills */}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="h-5 sm:h-6 w-16 bg-white/10 rounded-md animate-pulse" />
                                        <div className="h-5 sm:h-6 w-12 bg-white/10 rounded-md animate-pulse" />
                                        <div className="h-5 sm:h-6 w-20 bg-white/10 rounded-md animate-pulse" />
                                        <div className="h-5 sm:h-6 w-14 bg-white/10 rounded-md animate-pulse" />
                                    </div>

                                    {/* Description lines */}
                                    <div className="space-y-2">
                                        <div className="h-3 sm:h-3.5 w-full bg-white/6 rounded animate-pulse" />
                                        <div className="h-3 sm:h-3.5 w-[95%] bg-white/6 rounded animate-pulse" />
                                        <div className="h-3 sm:h-3.5 w-[80%] bg-white/6 rounded animate-pulse" />
                                    </div>

                                    {/* Action buttons */}
                                    <div className="flex items-center gap-2 md:gap-3 mt-1">
                                        <div className="h-9 md:h-11 w-32 md:w-40 bg-white/15 rounded-xl animate-pulse" />
                                        <div className="h-9 md:h-11 w-9 md:w-11 bg-white/10 rounded-xl animate-pulse" />
                                        <div className="h-9 md:h-11 w-9 md:w-11 bg-white/10 rounded-xl animate-pulse" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {error && !media && (
                        <div className="flex flex-col items-center justify-center p-8 space-y-4 text-center">
                            <p className="text-red-500 font-semibold">{error}</p>
                            <button 
                                onClick={onClose}
                                className="bg-white/10 hover:bg-white/20 text-white text-xs px-4 py-2 rounded-xl border border-white/10 transition-all"
                            >
                                Close
                            </button>
                        </div>
                    )}

                    {media && (
                        <div className="w-full h-full flex flex-col relative overflow-hidden bg-transparent rounded-none">
                            {/* Background Layer */}
                            <div 
                                className="absolute inset-0 z-0"
                                style={{
                                    WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 70%, transparent 100%)',
                                    maskImage: 'linear-gradient(to bottom, #000 0%, #000 70%, transparent 100%)'
                                }}
                            >
                                {backdropPath && imageUrl ? (
                                    <div
                                        className="absolute inset-0 w-full h-full bg-cover bg-center md:bg-top animate-in fade-in duration-1000"
                                        style={{ backgroundImage: `url(${imageUrl})` }}
                                    />
                                ) : (
                                    <div className="absolute inset-0 bg-transparent" />
                                )}
                                
                                {/* Cinematic Gradient Masks */}
                                
                                <div className="absolute inset-0 w-[80%] pointer-events-none z-10"
                                    style={{
                                        background: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.9) 20%, rgba(0,0,0,0.4) 60%, transparent 100%)'
                                    }}
                                />
                            </div>

                            {/* Foreground Layer */}
                            <div className="relative z-20 flex flex-col h-full w-full pl-4 pr-4 md:pl-8 md:pr-8 lg:pl-[7.25rem] lg:pr-[7.25rem] pb-4 pt-4 md:pt-6 overflow-hidden select-none text-left">
                                
                                {/* Flex spacer pushes content to the bottom */}
                                <div className="flex-1 min-h-[10px]" />

                                {/* Main Content Area */}
                                <div className="w-full max-w-[95%] sm:max-w-[500px] lg:max-w-[700px] flex flex-col gap-1 md:gap-2.5 z-20">
                                    {renderTitle()}
                                    
                                    {/* Quick Badges */}
                                    <div className="flex flex-wrap items-center gap-1.5 md:gap-2.5 text-[11px] sm:text-xs text-white/80">
                                        {isDetailsLoading ? (
                                            <>
                                                <div className="w-16 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                <div className="w-12 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                <div className="w-20 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                <div className="w-16 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                            </>
                                        ) : (
                                            <>
                                                 {media.genres && media.genres.length > 0 && (
                                                     <BlueprintFrame offsetPx={10}>
                                                         <span className="bg-zinc-950/80 text-white/90 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-none border-none font-bold text-[10px] uppercase tracking-wider select-none">
                                                             {media.genres[0].name}
                                                         </span>
                                                     </BlueprintFrame>
                                                 )}
                                                 
                                                 {media.voteAverage ? (
                                                     <BlueprintFrame offsetPx={10} linesColor="bg-amber-500/40" decorColor="stroke-amber-500 text-amber-500">
                                                         <span className="flex items-center gap-1 sm:gap-1.5 bg-amber-500/10 text-yellow-400 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-none border-none font-bold select-none">
                                                             <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-yellow-400" />
                                                             <span>{media.voteAverage?.toFixed(1)}</span>
                                                         </span>
                                                     </BlueprintFrame>
                                                 ) : null}

                                                 {isMovie ? (
                                                     media.runtime ? (
                                                         <BlueprintFrame offsetPx={10}>
                                                             <span className="flex items-center gap-1 sm:gap-1.5 bg-zinc-950/80 text-white/80 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-none border-none select-none font-medium">
                                                                 <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                                 <span>
                                                                     {Math.floor(media.runtime / 60)}h {media.runtime % 60}m
                                                                 </span>
                                                             </span>
                                                         </BlueprintFrame>
                                                     ) : null
                                                 ) : (
                                                     media.numberOfSeasons ? (
                                                         <BlueprintFrame offsetPx={10}>
                                                             <span className="flex items-center gap-1 sm:gap-1.5 bg-zinc-950/80 text-white/80 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-none border-none select-none font-medium">
                                                                 <Tv className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                                 <span>{media.numberOfSeasons} {media.numberOfSeasons === 1 ? 'Season' : 'Seasons'}</span>
                                                             </span>
                                                         </BlueprintFrame>
                                                     ) : null
                                                 )}

                                                 {(isMovie ? media.releaseDate : media.firstAirDate) ? (
                                                     <BlueprintFrame offsetPx={10}>
                                                         <span className="flex items-center gap-1 sm:gap-1.5 bg-zinc-950/80 text-white/80 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-none border-none select-none font-mono font-medium">
                                                             <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                             <span>
                                                                 {isMovie 
                                                                     ? new Date(media.releaseDate!).getFullYear()
                                                                     : new Date(media.firstAirDate!).getFullYear()}
                                                             </span>
                                                         </span>
                                                     </BlueprintFrame>
                                                 ) : null}
                                            </>
                                        )}
                                    </div>

                                    {/* Plot & Cast Grid */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:gap-6 mt-1 md:mt-2">
                                        <div className="col-span-1 sm:col-span-2">
                                            {/* Plot Description */}
                                            {isDetailsLoading ? (
                                                <div className="space-y-2 sm:space-y-2.5">
                                                    <div className="w-full h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                                    <div className="w-[95%] h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                                    <div className="w-[90%] h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                                </div>
                                            ) : (
                                                <p className="text-white/80 text-[12px] sm:text-sm leading-relaxed font-normal line-clamp-2 md:line-clamp-3 text-shadow-sm text-left">
                                                    {media.overview || "No overview details are currently available for this title."}
                                                </p>
                                            )}
                                        </div>
                                        <div className="hidden sm:flex sm:col-span-1 flex-col gap-2 md:gap-3 text-[10px] sm:text-xs">
                                            {/* Cast & Creators */}
                                            {isDetailsLoading ? (
                                                <div className="flex flex-row sm:flex-col gap-3 sm:gap-2 flex-wrap">
                                                    <div className="flex gap-2 items-start shrink-0 w-full">
                                                        <div className="w-3.5 h-3.5 rounded bg-white/10 animate-pulse shrink-0 mt-0.5"></div>
                                                        <div className="space-y-1.5 w-[80%]">
                                                            <div className="w-full h-2.5 sm:h-3 bg-white/10 animate-pulse rounded"></div>
                                                            <div className="w-2/3 h-2.5 sm:h-3 bg-white/10 animate-pulse rounded"></div>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2 items-start shrink-0 w-full">
                                                        <div className="w-3.5 h-3.5 rounded bg-white/10 animate-pulse shrink-0 mt-0.5"></div>
                                                        <div className="w-1/2 h-2.5 sm:h-3 bg-white/10 animate-pulse rounded mt-0.5"></div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-row sm:flex-col gap-3 sm:gap-2 flex-wrap text-left">
                                                    {media.credits?.cast && media.credits.cast.length > 0 && (
                                                        <div className="flex gap-2 items-start shrink-0 max-w-full">
                                                            <Users className="w-3.5 h-3.5 text-white/50 shrink-0 mt-0.5" />
                                                            <span className="text-white/90 leading-tight line-clamp-2 drop-shadow-sm">
                                                                {media.credits.cast.slice(0, 4).map(c => c.name).join(", ")}
                                                            </span>
                                                        </div>
                                                    )}
                                                    {isMovie ? (
                                                        media.credits?.crew?.find(c => c.job === 'Director') && (
                                                            <div className="flex gap-2 items-start shrink-0">
                                                                <Clapperboard className="w-3.5 h-3.5 text-white/50 shrink-0 mt-0.5" />
                                                                <span className="text-white/90 leading-tight line-clamp-1 drop-shadow-sm">
                                                                    {media.credits.crew.find(c => c.job === 'Director')?.name}
                                                                </span>
                                                            </div>
                                                        )
                                                    ) : (
                                                        media.createdBy && media.createdBy.length > 0 && (
                                                            <div className="flex gap-2 items-start shrink-0">
                                                                <PenTool className="w-3.5 h-3.5 text-white/50 shrink-0 mt-0.5" />
                                                                <span className="text-white/90 leading-tight line-clamp-2 drop-shadow-sm">
                                                                    {media.createdBy.map((c) => c.name).join(", ")}
                                                                </span>
                                                            </div>
                                                        )
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {/* Action Buttons */}
                                    <div className="flex flex-wrap items-center gap-2 pt-1 md:pt-2">
                                        {isMovie ? (
                                            <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        haptics.soft()
                                                        if (!user) {
                                                            openAuthModal()
                                                            return
                                                        }
                                                        setIsPlaying(true)
                                                        if (media) {
                                                            addToContinueWatching({
                                                                id: media.id,
                                                                type: "movie",
                                                                title: title,
                                                                posterPath: media.posterPath || undefined,
                                                                backdropPath: media.backdropPath || undefined,
                                                            })
                                                        }
                                                    }}
                                                    className="relative z-10 h-11 px-5 sm:px-6 flex items-center justify-center gap-2.5 bg-red-950/30 text-red-100 font-semibold rounded-none outline-none select-none cursor-pointer overflow-hidden"
                                                >
                                                    {/* Subtle static Cinema Red glow */}
                                                    <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-20 rounded-full bg-red-500/15 blur-xl" />

                                                    <Play className="w-4 h-4 fill-red-500 text-red-500" />
                                                    <span className="font-extrabold tracking-wide uppercase text-xs sm:text-sm text-red-100">{movieHistoryItem ? "Resume" : "Play Now"}</span>
                                                </button>
                                            </BlueprintFrame>
                                        ) : (
                                            <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        haptics.soft()
                                                        if (!user) {
                                                            openAuthModal()
                                                            return
                                                        }
                                                        if (historyItem && historyItem.season && historyItem.episode) {
                                                            const targetSeason = historyItem.season
                                                            const targetEpisode = historyItem.episode
                                                            
                                                            setSelectedSeason(targetSeason)
                                                            
                                                            const ep = seasonDetails?.seasonNumber === targetSeason && seasonDetails?.episodes?.length
                                                                ? seasonDetails.episodes.find(e => e.episodeNumber === targetEpisode)
                                                                : null
                                                                
                                                            const finalEp = ep || {
                                                                id: 0,
                                                                name: `Episode ${targetEpisode}`,
                                                                overview: "",
                                                                episodeNumber: targetEpisode
                                                            }
                                                            
                                                            setPlayingEpisode(finalEp)
                                                            
                                                            if (media) {
                                                                addToContinueWatching({
                                                                    id: media.id,
                                                                    type: "tv",
                                                                    title: title,
                                                                    posterPath: media.posterPath || undefined,
                                                                    backdropPath: media.backdropPath || undefined,
                                                                    season: targetSeason,
                                                                    episode: targetEpisode,
                                                                })
                                                            }
                                                        } else if (seasonDetails?.episodes?.length) {
                                                            const ep = seasonDetails.episodes[0]
                                                            setPlayingEpisode(ep)
                                                            if (media) {
                                                                addToContinueWatching({
                                                                    id: media.id,
                                                                    type: "tv",
                                                                    title: title,
                                                                    posterPath: media.posterPath || undefined,
                                                                    backdropPath: media.backdropPath || undefined,
                                                                    season: selectedSeason,
                                                                    episode: ep.episodeNumber,
                                                                })
                                                            }
                                                        } else {
                                                            setSelectedSeason(1)
                                                        }
                                                    }}
                                                    className="relative z-10 h-11 px-5 sm:px-6 flex items-center justify-center gap-2.5 bg-red-950/30 text-red-100 font-semibold rounded-none outline-none select-none cursor-pointer overflow-hidden"
                                                >
                                                    {/* Subtle static Cinema Red glow */}
                                                    <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-20 rounded-full bg-red-500/15 blur-xl" />

                                                    <Play className="w-4 h-4 fill-red-500 text-red-500" />
                                                    <span className="font-extrabold tracking-wide uppercase text-xs sm:text-sm text-red-100">
                                                        {historyItem && historyItem.season && historyItem.episode
                                                            ? `Resume S${historyItem.season}:E${historyItem.episode}`
                                                            : `Play S${selectedSeason}`}
                                                    </span>
                                                </button>
                                            </BlueprintFrame>
                                        )}

                                        <div className="flex items-center gap-3.5">
                                            <BlueprintFrame offsetPx={14} linesColor="bg-amber-500/40">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (trailer) {
                                                            haptics.soft()
                                                            window.open(`https://www.youtube.com/watch?v=${trailer.key}`, '_blank')
                                                        }
                                                    }}
                                                    disabled={!trailer}
                                                    title="Watch Trailer"
                                                    className={cn(
                                                        "relative z-10 h-11 w-11 flex items-center justify-center bg-amber-950/30 text-amber-100 rounded-none outline-none select-none overflow-hidden border-none",
                                                        trailer ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                                                    )}
                                                >
                                                     {/* Subtle static Sunset Amber glow */}
                                                     <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-14 rounded-full bg-amber-500/15 blur-xl" />

                                                     <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                                                         <path fill="#FF0000" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
                                                         <path fill="#FFFFFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                                                     </svg>
                                                </button>
                                            </BlueprintFrame>
                                            <HeroMyListButton
                                                id={String(media.id)}
                                                type={mediaType || "movie"}
                                                title={title}
                                                posterPath={media.posterPath || undefined}
                                            />
                                            <HeroShareButton
                                                id={String(media.id)}
                                                type={mediaType || "movie"}
                                                title={title}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* TV Episodes List Section */}
                                {!isMovie && (
                                    <div className="mt-4 w-full shrink-0 z-20">
                                        <div className="-mx-4 sm:-mx-8 md:-mx-[5vw]">
                                            {/* Header Row - Matches movie slider title styling with inline dropdown */}
                                            <div className="flex flex-row items-center justify-between gap-4 mb-2.5 px-[1.75rem] md:px-[2.25rem] lg:px-[2.5rem]">
                                                <h2 className="text-white flex items-center gap-3 font-semibold leading-tight text-base md:text-lg lg:text-xl tracking-wide font-sans">
                                                    Episodes
                                                </h2>
                                                
                                                <div className="relative">
                                                    <select
                                                        value={selectedSeason}
                                                        onChange={(e) => setSelectedSeason(Number(e.target.value))}
                                                        className={cn(
                                                            "appearance-none cursor-pointer transition-colors duration-200",
                                                            "bg-[#141414]/80 hover:bg-[#202020]/90 backdrop-blur-md",
                                                            "border border-white/10",
                                                            "text-white text-xs md:text-sm font-semibold",
                                                            "py-1.5 pl-3 pr-8 rounded-[8px]",
                                                            "focus:outline-none focus:ring-1 focus:ring-red-600"
                                                        )}
                                                    >
                                                        {Array.from({ length: media.numberOfSeasons || 1 }, (_, i) => i + 1).map((season) => (
                                                            <option key={season} value={season} className="bg-[#141414] text-white">
                                                                Season {season}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/70 pointer-events-none" />
                                                </div>
                                            </div>

                                            {/* Reusable Slider Component */}
                                            <EpisodeSwiperRow
                                                title=""
                                                episodes={seasonDetails?.episodes || []}
                                                selectedSeason={selectedSeason}
                                                isLoadingSeason={isLoadingSeason}
                                                noPadding={true}
                                                onEpisodeClick={(episode) => {
                                                    haptics.soft()
                                                    if (!user) {
                                                        openAuthModal({ title: title ? `Sign in to watch ${title}` : "Sign in to continue" })
                                                        return
                                                    }
                                                    setPlayingEpisode(episode)
                                                    if (media) {
                                                        addToContinueWatching({
                                                            id: media.id,
                                                            type: "tv",
                                                            title: title,
                                                            posterPath: media.posterPath || undefined,
                                                            backdropPath: media.backdropPath || undefined,
                                                            season: selectedSeason,
                                                            episode: episode.episodeNumber,
                                                        })
                                                    }
                                                }}
                                                historyItem={historyItem}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Bottom Section: Movies Only (Continue Watching or More Like This Recommendations + Zero-Shift Skeleton) */}
                                {isMovie && (
                                    <div className="mt-4 w-full shrink-0 z-20">
                                        <div className="-mx-4 sm:-mx-8 md:-mx-[5vw]">
                                            {isLoading ? (
                                                <SwiperRow
                                                    title="🔥 More Like This"
                                                    items={[]}
                                                    type="movie"
                                                    isLoading={true}
                                                    noPadding={true}
                                                />
                                            ) : user && continueWatching && continueWatching.length > 0 ? (
                                                <SwiperRow
                                                    title="Continue Watching"
                                                    items={continueWatching.map(toSwiperItem)}
                                                    type="all"
                                                    limit={20}
                                                    noPadding={true}
                                                />
                                            ) : recommendationsOrSimilar.length > 0 ? (
                                                <SwiperRow
                                                    title="🔥 More Like This"
                                                    items={recommendationsOrSimilar}
                                                    type="movie"
                                                    limit={20}
                                                    noPadding={true}
                                                />
                                            ) : null}
                                        </div>
                                    </div>
                                )}


                            </div>
                        </div>
                    )}
                </>
            )}
        </div>,
        target
    )
}

function toSwiperItem(item: UserMediaItem): MovieMetadata {
    return {
        id: parseInt(item.id, 10) || 0,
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
