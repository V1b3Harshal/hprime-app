/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { useSmoothCorners } from '@lisse/react'
import { Play, X, Star, Calendar, Clock, Tv, ChevronDown, Users, Clapperboard, PenTool, ArrowLeft, RefreshCw, AlertTriangle, XCircle, Info, Download, Zap, Server, Crown, Link, Sparkles, Rocket, Flame, Activity, Globe, HelpCircle, Heart } from "lucide-react"
import { trackEvent } from "@/lib/analytics"

import { api, API_BASE_URL } from "@/lib/api"
import axios from 'axios'
import { getTmdbImage, getContentWorkerUrl } from "@/lib/image-utils"
import { cn } from "@/lib/utils"
import { formatShortDate, formatReleaseDate, isReleased, getAvailabilityDate } from "@/lib/date-utils"
import { useUserContent, UserMediaItem } from "@/components/user-content-provider"
import { useAuth } from "@/components/auth-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { SwiperRow } from "@/components/swiper-row"
import { EpisodeSwiperRow } from "@/components/episodes/episode-swiper-row"
import { MovieMetadata } from "@/types/movie"
import { HeroMyListButton } from "@/components/hero-my-list-button"
import { HeroShareButton } from "@/components/hero-share-button"
import { MediaDetailSkeleton } from "@/components/skeletons/media-detail-skeleton"
import { MediaDetailPlayer } from "@/components/media-detail-player"
import { haptics } from "@/lib/haptics"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { isPhoneDevice } from "@/lib/device"
import { preconnectTopProviders } from "@/lib/provider-preconnector"

import { BlueprintFrame } from "@/components/ui/decor-icon"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"

import { createPortal } from "react-dom"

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
        id: 'cinezo',
        label: 'Cinezo',
        badge: 'LIVE',
        icon: Sparkles,
    },
    {
        id: 'screenscape',
        label: 'ScreenScape',
        badge: 'NEW',
        icon: Globe,
    },
    {
        id: 'vidlove',
        label: 'VidLove',
        badge: 'Red',
        icon: Heart,
    },
    {
        id: 'cinesrc',
        label: 'CineSrc',
        badge: 'HDP',
        icon: Sparkles,
    },
    {
        id: 'zxcstream',
        label: 'ZXCStream',
        badge: 'HLS',
        icon: Play,
    },
    {
        id: 'autoembed',
        label: 'AutoEmbed',
        badge: 'Multi',
        icon: Globe,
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
        id: 'embedmaster',
        label: 'EmbedMaster',
        badge: 'Alt',
        icon: Activity,
    },
    {
        id: 'vidsrc',
        label: 'VidSrc',
        badge: 'Free',
        icon: Play,
    },
    {
        id: 'vidrock',
        label: 'VidRock',
        badge: 'Sync',
        icon: Play,
    },
    {
        id: '111movies',
        label: '111Movies',
        badge: 'Alt',
        icon: Globe,
    },
    {
        id: 'vixsrc',
        label: 'VixSrc',
        badge: 'NextGen',
        icon: Sparkles,
    },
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

interface SeasonPickerProps {
    numberOfSeasons: number
    selectedSeason: number
    onSelectSeason: (season: number) => void
}

function SeasonPicker({ numberOfSeasons, selectedSeason, onSelectSeason }: SeasonPickerProps) {
    const [isOpen, setIsOpen] = useState(false)
    const buttonRef = useRef<HTMLDivElement>(null)
    const [layout, setLayout] = useState<{ openDown: boolean; style: React.CSSProperties } | null>(null)

    const updatePosition = useCallback(() => {
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect()
            const right = Math.max(12, window.innerWidth - rect.right)
            const spaceBelow = window.innerHeight - rect.bottom - 12
            const spaceAbove = rect.top - 12

            // Smart direction choice: prefer opening downwards if space below >= 160px or space below >= space above
            const openDown = spaceBelow >= 160 || spaceBelow >= spaceAbove
            const availableSpace = openDown ? spaceBelow : spaceAbove
            const maxH = Math.min(220, Math.max(120, availableSpace))

            const style: React.CSSProperties = {
                position: "fixed",
                right: `${right}px`,
                maxHeight: `${maxH}px`,
                zIndex: 999999,
            }

            if (openDown) {
                style.top = `${rect.bottom + 6}px`
            } else {
                style.bottom = `${window.innerHeight - rect.top + 6}px`
            }

            setLayout({ openDown, style })
        }
    }, [])

    const handleToggle = () => {
        haptics.soft()
        if (!isOpen) {
            updatePosition()
        }
        setIsOpen((prev) => !prev)
    }

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
                setIsOpen(false)
            }
        }
        const handleScrollOrResize = () => {
            if (isOpen) {
                updatePosition()
            }
        }
        if (isOpen) {
            window.addEventListener("click", handleClickOutside)
            window.addEventListener("scroll", handleScrollOrResize, true)
            window.addEventListener("resize", handleScrollOrResize)
        }
        return () => {
            window.removeEventListener("click", handleClickOutside)
            window.removeEventListener("scroll", handleScrollOrResize, true)
            window.removeEventListener("resize", handleScrollOrResize)
        }
    }, [isOpen, updatePosition])

    const totalSeasons = Math.max(1, numberOfSeasons || 1)

    return (
        <div ref={buttonRef} className="relative select-none shrink-0">
            <AppleSquirclePanel
                radius={12}
                bgColor="rgba(255, 255, 255, 0.08)"
                strokeWidth={0}
                className="transition-all hover:bg-white/15 active:scale-95 cursor-pointer"
            >
                <button
                    type="button"
                    onClick={handleToggle}
                    className="flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-white tracking-wide cursor-pointer"
                >
                    <span>Season {selectedSeason}</span>
                    <ChevronDown className={cn("w-3.5 h-3.5 text-white/70 transition-transform duration-200", isOpen && "rotate-180 text-white")} />
                </button>
            </AppleSquirclePanel>

            {isOpen && layout && typeof document !== 'undefined' && createPortal(
                <div
                    style={layout.style}
                    className="w-48 flex flex-col animate-in fade-in zoom-in-95 duration-150 select-none touch-pan-y"
                    onClick={(e) => e.stopPropagation()}
                >
                    <AppleSquirclePanel
                        radius={16}
                        bgColor="rgba(18, 18, 24, 0.98)"
                        strokeWidth={0}
                        className="p-1.5 shadow-2xl backdrop-blur-3xl border border-white/15 flex flex-col overflow-hidden"
                    >
                        <div className="flex flex-col gap-1 overflow-y-auto scrollbar-none overscroll-contain max-h-[200px]">
                            {Array.from({ length: totalSeasons }, (_, i) => i + 1).map((season) => {
                                const isSelected = season === selectedSeason
                                return (
                                    <button
                                        key={season}
                                        type="button"
                                        onClick={() => {
                                            haptics.medium()
                                            onSelectSeason(season)
                                            setIsOpen(false)
                                        }}
                                        className={cn(
                                            "w-full h-11 px-4 text-xs sm:text-sm font-bold text-left rounded-xl transition-all cursor-pointer flex items-center justify-between shrink-0 select-none",
                                            isSelected
                                                ? "bg-red-600 text-white shadow-md shadow-red-600/30"
                                                : "text-white/85 hover:bg-white/10 active:bg-white/20 hover:text-white"
                                        )}
                                    >
                                        <span>Season {season}</span>
                                        {isSelected && (
                                            <span className="w-2 h-2 rounded-full bg-white shadow-sm shrink-0" />
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </AppleSquirclePanel>
                </div>,
                document.body
            )}
        </div>
    )
}



export function MediaDetailModal({ isOpen, onClose, mediaId, mediaType, initialData }: MediaDetailModalProps) {
    const [mediaState, setMediaState] = useState<MediaItemDetail | null>(null)
    const media = mediaState || initialData

    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isOverviewExpanded, setIsOverviewExpanded] = useState(false)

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
    const providerDropdownRef = useRef<HTMLDivElement>(null)

    const isCurrentlyPlaying = isPlaying || !!playingEpisode



    // Concurrency control states
    const [checking, setChecking] = useState(true)
    const [conflict, setConflict] = useState<Record<string, unknown> | null>(null)

    // Responsive height offsets for vertical player alignment
    const [playerOffset, setPlayerOffset] = useState(132)

    useEffect(() => {
        const handleResize = () => {
            const isMobileLandscape = window.innerHeight < 500 && window.innerWidth > window.innerHeight
            if (isMobileLandscape) {
                setPlayerOffset(80)
            } else {
                setPlayerOffset(window.innerWidth >= 768 ? 160 : 132)
            }
        }
        handleResize()
        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    useEffect(() => {
        if (isOpen) {
            const cleanup = preconnectTopProviders()
            return () => cleanup()
        }
    }, [isOpen])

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

                const res = await fetch(`${API_BASE_URL}/v1/user/concurrency?tabId=${tabId}`, {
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

    // Dropdowns click outside closer (guarded against opening tap event)
    useEffect(() => {
        if (!showProviderDropdown) return

        const handleClickOutside = (e: Event) => {
            if (providerDropdownRef.current && !providerDropdownRef.current.contains(e.target as Node)) {
                setShowProviderDropdown(false)
            }
        }

        const timer = setTimeout(() => {
            document.addEventListener('pointerdown', handleClickOutside)
            document.addEventListener('mousedown', handleClickOutside)
            document.addEventListener('touchstart', handleClickOutside)
        }, 150)

        return () => {
            clearTimeout(timer)
            document.removeEventListener('pointerdown', handleClickOutside)
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('touchstart', handleClickOutside)
        }
    }, [showProviderDropdown])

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
        setIsOverviewExpanded(false)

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

    const rawLogoPath = useMemo(() => {
        if (!media) return null
        const logos = media.images?.logos || []
        if (logos.length > 0) {
            const enLogo = logos.find((img: any) => img.iso_639_1 === 'en') || logos[0]
            if (enLogo && enLogo.file_path) return enLogo.file_path
        }
        return media.logoPath || (media as unknown as Record<string, unknown>)?.logo_path as string || null
    }, [media])

    const activeLogoUrl = useMemo(() => {
        if (!rawLogoPath) return null
        if (rawLogoPath.startsWith('http')) return rawLogoPath
        const clean = rawLogoPath.startsWith('/') ? rawLogoPath : `/${rawLogoPath}`
        const WORKER_URL = getContentWorkerUrl()
        return `${WORKER_URL}/image/t/p/w500${clean}`
    }, [rawLogoPath])

    const handleTakeOver = async () => {
        try {
            const token = (await supabase.auth.getSession()).data.session?.access_token
            if (!token) return
            await fetch(`${API_BASE_URL}/v1/user/revoke-others`, {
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

    const [isClosingPlayer, setIsClosingPlayer] = useState(false)

    const handleClosePlayer = useCallback(async () => {
        haptics.heavy()
        setIsClosingPlayer(true)

        // Step 1: Wait 150ms for inner content to fade to opacity-0 (black wall stays solid)
        setTimeout(async () => {
            if (isPhoneDevice()) {
                try {
                    await ScreenOrientation.lock({ orientation: "portrait" })
                } catch {
                    try {
                        ScreenOrientation.unlock()
                    } catch { }
                }
            } else {
                try {
                    ScreenOrientation.unlock()
                } catch { }
            }

            // Step 2: Wait 250ms for native screen rotation to complete behind the solid black wall
            setTimeout(() => {
                setIsPlaying(false)
                setPlayingEpisode(null)
                setIsClosingPlayer(false)
                refetch()
            }, 250)
        }, 150)
    }, [refetch])

    // Intercept native back gesture / browser back button when video is playing
    useEffect(() => {
        if (isPlaying && typeof window !== 'undefined') {
            (window as any).__hprimeActiveVideoCloseHandler = handleClosePlayer
            window.history.pushState({ hprimeVideoPlayer: true }, '')

            const handleVideoPopState = () => {
                handleClosePlayer()
            }

            window.addEventListener('popstate', handleVideoPopState)
            return () => {
                (window as any).__hprimeActiveVideoCloseHandler = null
                window.removeEventListener('popstate', handleVideoPopState)
            }
        }
    }, [isPlaying, handleClosePlayer])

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

    const backdropPath = media?.backdropPath || media?.posterPath
    const cleanModalPath = backdropPath ? (backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`) : ""

    const activeModalBackdropUrl = useMemo(() => {
        if (!cleanModalPath) return ""
        if (cleanModalPath.startsWith('http')) return cleanModalPath
        const WORKER_URL = getContentWorkerUrl()
        return `${WORKER_URL}/image/t/p/w1280${cleanModalPath}`
    }, [cleanModalPath])

    const title = media ? (media.title || media.name || media.originalName || "Untitled") : ""
    const isMovie = mediaType === "movie"

    const handleNextEpisode = useCallback(() => {
        if (isMovie || !seasonDetails?.episodes) return
        const currentEpNum = playingEpisode?.episodeNumber || 1
        const nextEp = seasonDetails.episodes.find(e => e.episodeNumber === currentEpNum + 1)
        if (nextEp) {
            setPlayingEpisode(nextEp)
            setRefreshKey(k => k + 1)
            if (media) {
                addToContinueWatching({
                    id: media.id,
                    type: "tv",
                    title: title,
                    posterPath: media.posterPath || undefined,
                    backdropPath: media.backdropPath || undefined,
                    season: selectedSeason,
                    episode: nextEp.episodeNumber
                })
            }
        }
    }, [isMovie, seasonDetails, playingEpisode, media, title, selectedSeason, addToContinueWatching])

    if (!isOpen) return null

    const trailer = media?.videos?.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube')

    const renderTitle = () => {
        return (
            <div
                onClick={() => haptics.soft()}
                className="relative min-h-[40px] sm:min-h-[54px] md:min-h-[70px] lg:min-h-[86px] flex items-end w-full mb-2 cursor-pointer active:scale-[0.97] transition-transform duration-150 ease-out active:opacity-90 select-none"
            >
                {activeLogoUrl ? (
                    <img
                        key={activeLogoUrl}
                        src={activeLogoUrl}
                        alt={`${title} logo`}
                        className="object-contain object-left drop-shadow-2xl w-auto max-w-[200px] sm:max-w-[260px] md:max-w-[340px] lg:max-w-[400px] h-[40px] sm:h-[54px] md:h-[70px] lg:h-[86px] pointer-events-none"
                    />
                ) : null}
            </div>
        )
    }

    const target = typeof document !== 'undefined' ? document.getElementById('hprime-drawer-content') : null
    if (!target) return null

    return createPortal(
        <div ref={modalRef} className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
            {isCurrentlyPlaying && media ? (
                <MediaDetailPlayer
                    media={media}
                    mediaType={mediaType as 'movie' | 'tv'}
                    isMovie={isMovie}
                    title={title}
                    selectedSeason={selectedSeason}
                    playingEpisode={playingEpisode}
                    handleClosePlayer={handleClosePlayer}
                    onNextEpisode={handleNextEpisode}
                    providerDropdownRef={providerDropdownRef}
                    showProviderDropdown={showProviderDropdown}
                    setShowProviderDropdown={setShowProviderDropdown}
                    activeProvider={activeProvider}
                    availableProviders={availableProviders}
                    provider={provider}
                    setProvider={setProvider}
                    setRefreshKey={setRefreshKey}
                    handleFixStream={handleFixStream}
                    refreshKey={refreshKey}
                    refreshCount={refreshCount}
                    checking={checking}
                    conflict={conflict}
                    handleTakeOver={handleTakeOver}
                    playerOffset={playerOffset}
                    isClosing={isClosingPlayer}
                />
            ) : (
                // ── Default Media Details Mode ──
                <>
                    {isLoading && !media && <MediaDetailSkeleton />}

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
                        <div
                            className="flex-1 flex flex-col relative overflow-y-auto overflow-x-hidden scrollbar-none overscroll-contain font-sans bg-[#000000]"
                            onTouchStart={(e) => e.stopPropagation()}
                            onTouchMove={(e) => e.stopPropagation()}
                        >
                            {/* Unified Single-Screen Backdrop Background */}
                            <div className="relative w-full min-h-[480px] sm:min-h-[540px] md:min-h-[600px] landscape:min-h-[300px] shrink-0 pt-12 sm:pt-16 md:pt-24 landscape:pt-6 pb-5 sm:pb-6 px-4 md:px-8 lg:px-12 flex flex-col justify-end text-left overflow-hidden">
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
                                        className="absolute inset-0 w-full h-full object-cover object-center md:object-top select-none pointer-events-none"
                                        style={{
                                            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 60%, rgba(0,0,0,0.5) 85%, transparent 100%)',
                                            maskImage: 'linear-gradient(to bottom, black 0%, black 60%, rgba(0,0,0,0.5) 85%, transparent 100%)',
                                        }}
                                    />
                                ) : (
                                    <div className="absolute inset-0 bg-[#000000]" />
                                )}

                                {/* Single Seamless Atmosphere Overlays (Zero Seams) */}
                                <div className="absolute inset-0 pointer-events-none z-10 bg-gradient-to-b from-black/40 via-[#000000]/35 to-[#000000]" />
                                <div className="absolute inset-0 w-[85%] pointer-events-none z-10 bg-gradient-to-r from-[#000000]/75 via-[#000000]/20 to-transparent" />

                                {/* Hero Info Content Layer */}
                                <div className="relative z-20 flex flex-col justify-end w-full text-left">
                                    <div className="w-full max-w-[95%] sm:max-w-[500px] lg:max-w-[700px] flex flex-col gap-2.5 z-20">
                                        {renderTitle()}

                                        {/* Quick Badges */}
                                        <div className="flex flex-wrap items-center gap-1.5 md:gap-2.5 text-[11px] sm:text-xs text-white/80">
                                            {isDetailsLoading ? (
                                                <>
                                                    <div className="w-16 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                    <div className="w-12 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                    <div className="w-20 h-5 sm:h-6 bg-white/10 animate-pulse rounded-md"></div>
                                                </>
                                            ) : (
                                                <>
                                                    {media.genres && media.genres.length > 0 && (
                                                        <AppleSquirclePanel
                                                            radius={10}
                                                            bgColor="rgba(255, 255, 255, 0.1)"
                                                            strokeWidth={0}
                                                            className="backdrop-blur-md select-none shrink-0"
                                                        >
                                                            <div className="px-3 py-1 text-white/90 font-bold text-[10px] uppercase tracking-wider">
                                                                {media.genres[0].name}
                                                            </div>
                                                        </AppleSquirclePanel>
                                                    )}

                                                    {media.voteAverage ? (
                                                        <AppleSquirclePanel
                                                            radius={10}
                                                            bgColor="rgba(245, 158, 11, 0.15)"
                                                            strokeWidth={0}
                                                            className="backdrop-blur-md select-none shrink-0"
                                                        >
                                                            <div className="flex flex-row items-center gap-1.5 px-3 py-1 text-amber-400 font-bold text-xs">
                                                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                                                                <span>{media.voteAverage?.toFixed(1)}</span>
                                                            </div>
                                                        </AppleSquirclePanel>
                                                    ) : null}

                                                    {isMovie ? (
                                                        media.runtime ? (
                                                            <AppleSquirclePanel
                                                                radius={10}
                                                                bgColor="rgba(255, 255, 255, 0.1)"
                                                                strokeWidth={0}
                                                                className="backdrop-blur-md select-none shrink-0"
                                                            >
                                                                <div className="flex flex-row items-center gap-1.5 px-3 py-1 text-white/80 font-medium text-xs">
                                                                    <Clock className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                                                    <span>
                                                                        {Math.floor(media.runtime / 60)}h {media.runtime % 60}m
                                                                    </span>
                                                                </div>
                                                            </AppleSquirclePanel>
                                                        ) : null
                                                    ) : (
                                                        media.numberOfSeasons ? (
                                                            <AppleSquirclePanel
                                                                radius={10}
                                                                bgColor="rgba(255, 255, 255, 0.1)"
                                                                strokeWidth={0}
                                                                className="backdrop-blur-md select-none shrink-0"
                                                            >
                                                                <div className="flex flex-row items-center gap-1.5 px-3 py-1 text-white/80 font-medium text-xs">
                                                                    <Tv className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                                                    <span>{media.numberOfSeasons} {media.numberOfSeasons === 1 ? 'Season' : 'Seasons'}</span>
                                                                </div>
                                                            </AppleSquirclePanel>
                                                        ) : null
                                                    )}

                                                    {(isMovie ? media.releaseDate : media.firstAirDate) ? (
                                                        <AppleSquirclePanel
                                                            radius={10}
                                                            bgColor="rgba(255, 255, 255, 0.1)"
                                                            strokeWidth={0}
                                                            className="backdrop-blur-md select-none shrink-0"
                                                        >
                                                            <div className="flex flex-row items-center gap-1.5 px-3 py-1 text-white/80 font-medium font-mono text-xs">
                                                                <Calendar className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                                                <span>
                                                                    {formatReleaseDate(isMovie ? media.releaseDate : media.firstAirDate)}
                                                                </span>
                                                            </div>
                                                        </AppleSquirclePanel>
                                                    ) : null}
                                                </>
                                            )}
                                        </div>

                                        {/* Play & Action Buttons */}
                                        <div className="flex flex-wrap items-center gap-2 pt-2">
                                            {isMovie ? (() => {
                                                const releaseDateRaw = media?.releaseDate
                                                const isMediaAvailable = isReleased(releaseDateRaw)
                                                const availDateStr = getAvailabilityDate(releaseDateRaw)

                                                return (
                                                    <AppleSquirclePanel
                                                        radius={16}
                                                        bgColor={isMediaAvailable ? "#dc2626" : "rgba(67, 20, 7, 0.6)"}
                                                        strokeWidth={0}
                                                        className={cn(
                                                            "h-11 px-6 flex items-center justify-center gap-2.5 transition-all select-none shadow-lg shrink-0",
                                                            isMediaAvailable
                                                                ? "hover:bg-red-500 shadow-red-600/30 cursor-pointer active:scale-95"
                                                                : "cursor-not-allowed opacity-75"
                                                        )}
                                                    >
                                                        <button
                                                            type="button"
                                                            disabled={!isMediaAvailable}
                                                            onClick={() => {
                                                                if (!isMediaAvailable) return
                                                                haptics.heavy()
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
                                                            className="w-full h-full flex items-center justify-center gap-2.5 cursor-pointer"
                                                        >
                                                            <Play className={cn("w-4 h-4", isMediaAvailable ? "fill-white text-white" : "fill-orange-400 text-orange-400")} />
                                                            <span className="font-extrabold tracking-wide uppercase text-xs sm:text-sm text-white">
                                                                {isMediaAvailable ? (movieHistoryItem ? "Resume" : "Play Now") : `Available ${availDateStr}`}
                                                            </span>
                                                        </button>
                                                    </AppleSquirclePanel>
                                                )
                                            })() : (
                                                <AppleSquirclePanel
                                                    radius={16}
                                                    bgColor="#dc2626"
                                                    strokeWidth={0}
                                                    className="h-11 px-6 flex items-center justify-center gap-2.5 transition-all hover:bg-red-500 active:scale-95 shadow-lg shadow-red-600/30 cursor-pointer select-none shrink-0"
                                                >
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
                                                                const finalEp = ep || { id: 0, name: `Episode ${targetEpisode}`, overview: "", episodeNumber: targetEpisode }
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
                                                            } else {
                                                                // Auto-play S1:E1 when no watch history
                                                                const targetSeason = 1
                                                                const targetEpisode = 1
                                                                setSelectedSeason(targetSeason)
                                                                const ep = seasonDetails?.seasonNumber === targetSeason && seasonDetails?.episodes?.length
                                                                    ? seasonDetails.episodes.find(e => e.episodeNumber === targetEpisode) || seasonDetails.episodes[0]
                                                                    : null
                                                                const finalEp = ep || { id: 0, name: `Episode ${targetEpisode}`, overview: "", episodeNumber: targetEpisode }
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
                                                            }
                                                        }}
                                                        className="w-full h-full flex items-center justify-center gap-2.5 cursor-pointer"
                                                    >
                                                        <Play className="w-4 h-4 fill-white text-white" />
                                                        <span className="font-extrabold tracking-wide uppercase text-xs sm:text-sm text-white">
                                                            {historyItem && historyItem.season && historyItem.episode
                                                                ? `Resume S${historyItem.season}:E${historyItem.episode}`
                                                                : "Play S1:E1"}
                                                        </span>
                                                    </button>
                                                </AppleSquirclePanel>
                                            )}

                                            <div className="flex items-center gap-3">
                                                <AppleSquirclePanel
                                                    radius={14}
                                                    bgColor="rgba(255, 255, 255, 0.1)"
                                                    strokeWidth={0}
                                                    className="h-11 w-11 flex items-center justify-center backdrop-blur-md text-white cursor-pointer select-none transition-all duration-200 hover:bg-white/20 active:scale-95 shadow-md shrink-0"
                                                >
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
                                                            "w-full h-full flex items-center justify-center",
                                                            trailer ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                                                        )}
                                                    >
                                                        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                                                            <path fill="#FF0000" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z" />
                                                            <path fill="#FFFFFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                                                        </svg>
                                                    </button>
                                                </AppleSquirclePanel>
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
                                </div>
                            </div>

                            {/* Compact Info Section */}
                            <div className="w-full flex flex-col gap-3 px-4 md:px-8 lg:px-12 py-4 text-left relative z-20">
                                {/* Plot & Cast Grid */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="col-span-1 sm:col-span-2">
                                        {isDetailsLoading ? (
                                            <div className="space-y-2 sm:space-y-2.5">
                                                <div className="w-full h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                                <div className="w-[95%] h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                                <div className="w-[90%] h-3 sm:h-4 bg-white/5 rounded animate-pulse"></div>
                                            </div>
                                        ) : (
                                            <div>
                                                <p className={cn(
                                                    "text-white/80 text-sm leading-relaxed font-normal transition-all duration-300",
                                                    !isOverviewExpanded && "line-clamp-2 md:line-clamp-3"
                                                )}>
                                                    {media.overview || "No overview details are currently available for this title."}
                                                </p>
                                                {media.overview && media.overview.length > 130 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            haptics.soft()
                                                            setIsOverviewExpanded(!isOverviewExpanded)
                                                        }}
                                                        className="mt-1 text-xs font-bold text-red-400 hover:text-red-300 uppercase tracking-wider focus:outline-none cursor-pointer"
                                                    >
                                                        {isOverviewExpanded ? "Show Less" : "Read More"}
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="col-span-1 flex flex-col gap-2.5 text-[13px]">
                                        {isDetailsLoading ? (
                                            <div className="space-y-2">
                                                <div className="w-full h-3 bg-white/10 animate-pulse rounded"></div>
                                                <div className="w-2/3 h-3 bg-white/10 animate-pulse rounded"></div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col gap-2">
                                                {media.credits?.cast && media.credits.cast.length > 0 && (
                                                    <div className="flex gap-2 items-start shrink-0">
                                                        <Users className="w-4 h-4 text-white/50 shrink-0 mt-0.5" />
                                                        <span className="text-white/90 leading-tight line-clamp-3">
                                                            {media.credits.cast.slice(0, 6).map(c => c.name).join(", ")}
                                                        </span>
                                                    </div>
                                                )}
                                                {isMovie ? (
                                                    media.credits?.crew?.find(c => c.job === 'Director') && (
                                                        <div className="flex gap-2 items-start shrink-0">
                                                            <Clapperboard className="w-4 h-4 text-white/50 shrink-0 mt-0.5" />
                                                            <span className="text-white/90 leading-tight">
                                                                Director: {media.credits.crew.find(c => c.job === 'Director')?.name}
                                                            </span>
                                                        </div>
                                                    )
                                                ) : (
                                                    media.createdBy && media.createdBy.length > 0 && (
                                                        <div className="flex gap-2 items-start shrink-0">
                                                            <PenTool className="w-4 h-4 text-white/50 shrink-0 mt-0.5" />
                                                            <span className="text-white/90 leading-tight">
                                                                Creator: {media.createdBy.map((c) => c.name).join(", ")}
                                                            </span>
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Content Sheet — Netflix-style elevated layer with Apple squircle top corners */}
                            <AppleSquirclePanel
                                topOnly={true}
                                radius={24}
                                bgColor="#0c0c0e"
                                strokeWidth={0}
                                className="relative w-full min-h-[40vh]"
                                style={{ marginTop: '10px' }}
                            >
                                {/* Sheet Notch Handle */}
                                <div className="flex items-center justify-center pt-2.5 pb-1.5">
                                    <div className="w-9 h-[3.5px] rounded-full bg-white/[0.18]" />
                                </div>

                                {/* TV Episodes Section */}
                                {!isMovie && (
                                    <div className="w-full shrink-0 pt-2 px-4 md:px-8 lg:px-12">
                                        <div className="flex flex-row items-center justify-between gap-4 mb-3">
                                            <h2 className="text-white font-bold text-base md:text-lg lg:text-xl tracking-wide font-sans">
                                                Episodes
                                            </h2>
                                            <SeasonPicker
                                                numberOfSeasons={media.numberOfSeasons || 1}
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
                                            onEpisodeClick={(episode) => {
                                                haptics.heavy()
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
                                )}

                                {/* Continue Watching Row (if user has watch progress) */}
                                {user && continueWatching && continueWatching.length > 0 && (
                                    <div className="w-full shrink-0 pt-2">
                                        <SwiperRow
                                            title="Continue Watching"
                                            items={continueWatching.map(toSwiperItem)}
                                            type="all"
                                            limit={15}
                                            noPadding={true}
                                        />
                                    </div>
                                )}

                                {/* More Like This Recommendations Row */}
                                {recommendationsOrSimilar.length > 0 && (
                                    <div className="w-full shrink-0 pt-2 pb-6">
                                        <SwiperRow
                                            title="🔥 More Like This"
                                            items={recommendationsOrSimilar}
                                            type={mediaType || "movie"}
                                            limit={20}
                                            noPadding={true}
                                        />
                                    </div>
                                )}
                            </AppleSquirclePanel>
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
