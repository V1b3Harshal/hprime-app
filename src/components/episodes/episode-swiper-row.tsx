"use client"

import React, { useRef, useState, useEffect, useCallback, useMemo } from "react"
import { Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatShortDate, isReleased as checkIsReleased, getAvailabilityDate } from "@/lib/date-utils"
import { haptics } from "@/lib/haptics"
import { SectionHeader } from "@/components/atoms/section-header"
interface EpisodeSwiperRowProps {
    title: string
    episodes: any[]
    selectedSeason: number
    onEpisodeClick: (episode: any) => void
    historyItem: any
    isLoadingSeason?: boolean
    noPadding?: boolean
}

export function EpisodeSwiperRow({
    title,
    episodes,
    selectedSeason,
    onEpisodeClick,
    historyItem,
    isLoadingSeason,
    noPadding = false
}: EpisodeSwiperRowProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const lastWatchedRef = useRef<HTMLDivElement>(null)
    const [isBeginning, setIsBeginning] = useState(true)
    const [isEnd, setIsEnd] = useState(false)

    const checkScroll = useCallback(() => {
        const el = containerRef.current
        if (!el) return
        setIsBeginning(el.scrollLeft <= 8)
        setIsEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8)
    }, [])

    useEffect(() => {
        const el = containerRef.current
        if (!el) return

        checkScroll()
        setTimeout(checkScroll, 150)

        window.addEventListener("resize", checkScroll)

        return () => {
            el.removeEventListener("scroll", checkScroll)
            window.removeEventListener("resize", checkScroll)
        }
    }, [episodes, checkScroll])

    // Auto-scroll to last watched episode smoothly
    useEffect(() => {
        if (historyItem && historyItem.season === selectedSeason && lastWatchedRef.current && containerRef.current) {
            const timer = setTimeout(() => {
                lastWatchedRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
            }, 350)
            return () => clearTimeout(timer)
        }
    }, [historyItem, selectedSeason, episodes])

    const handleScrollClick = (direction: "left" | "right") => {
        haptics.soft()
        const el = containerRef.current
        if (!el) return
        const firstCard = el.firstElementChild as HTMLElement
        const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 0
        const gap = 8
        const scrollAmount = (window.innerWidth < 768 && cardWidth > 0) ? (cardWidth + gap) : (el.clientWidth * 0.75)
        el.scrollBy({
            left: direction === "left" ? -scrollAmount : scrollAmount,
            behavior: "smooth"
        })
    }
    return (
        <div className="w-full mx-auto flex flex-col gap-1.5 md:gap-2 group/slider">
            {/* Title section - Matches SwiperRow design */}
            {title && (
                <SectionHeader
                    title={title}
                    className={noPadding ? "px-4 sm:px-6 md:px-8 lg:px-12" : undefined}
                />
            )}

            {/* Slider Container */}
            <div className="relative w-full font-sans mx-auto">
                {/* Viewport wrapper: matches standard page layout and margins exactly */}
                <div className="mx-auto w-full relative overflow-hidden">
                    {/* Native Free Horizontal Scroll List */}
                    <div
                        ref={containerRef}
                        className={cn(
                            "w-full flex overflow-x-auto pb-3 md:pb-6 scrollbar-none snap-x snap-mandatory overscroll-x-contain [transform:translateZ(0)]",
                            "gap-3 sm:gap-4 md:gap-5",
                            "px-4 sm:px-6 md:px-8 lg:px-12",
                            "scroll-pl-4 sm:scroll-pl-6 md:scroll-pl-8 lg:scroll-pl-12"
                        )}
                        onScroll={checkScroll}
                    >
                        {isLoadingSeason ? (
                            Array.from({ length: 8 }).map((_, i) => (
                                <div
                                    key={i}
                                    className="flex-shrink-0 w-[calc((100%-0.125rem)/1.125)] max-w-[18.66rem] md:w-[calc((100%-0.875rem)/1.875)] md:max-w-[23.33rem] lg:w-[calc((100%-1.625rem)/2.625)] lg:max-w-[30rem] snap-start relative overflow-visible py-2"
                                >
                                    <EpisodeSkeletonCard />
                                </div>
                            ))
                        ) : episodes && episodes.length > 0 ? (
                            episodes.map((episode) => {
                                const isLastWatched = !!(historyItem &&
                                    historyItem.season === selectedSeason &&
                                    historyItem.episode === episode.episodeNumber)

                                return (
                                    <div
                                        key={episode.id}
                                        ref={isLastWatched ? lastWatchedRef : undefined}
                                        className="flex-shrink-0 w-[calc((100%-0.125rem)/1.125)] max-w-[18.66rem] md:w-[calc((100%-0.875rem)/1.875)] md:max-w-[23.33rem] lg:w-[calc((100%-1.625rem)/2.625)] lg:max-w-[30rem] snap-start relative overflow-visible py-2"
                                    >
                                        <EpisodeCardWrapper
                                            episode={episode}
                                            isLastWatched={isLastWatched}
                                            historyItem={historyItem}
                                            selectedSeason={selectedSeason}
                                            onClick={() => onEpisodeClick(episode)}
                                        />
                                    </div>
                                )
                            })
                        ) : (
                            <div className="w-full flex items-center gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem] opacity-40 py-2">
                                {[...Array(3)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="flex-shrink-0 w-[calc((100%-0.125rem)/1.125)] max-w-[18.66rem] md:w-[calc((100%-0.875rem)/1.875)] md:max-w-[23.33rem] lg:w-[calc((100%-1.625rem)/2.625)] lg:max-w-[30rem] aspect-video rounded-none border-none bg-zinc-900/60 flex items-center justify-center text-white/40 text-xs font-medium"
                                    >
                                        {i === 0 ? "No episodes available" : ""}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

interface EpisodeCardWrapperProps {
    episode: any
    isLastWatched: boolean
    historyItem: any
    selectedSeason: number
    onClick: () => void
}

function EpisodeCardWrapper({ episode, isLastWatched, historyItem, selectedSeason, onClick }: EpisodeCardWrapperProps) {
    const released = checkIsReleased(episode.airDate)

    const cleanEpPath = episode.stillPath ? (episode.stillPath.startsWith('/') ? episode.stillPath : `/${episode.stillPath}`) : ""

    const epCandidateUrls = useMemo(() => {
        if (!cleanEpPath) return []
        if (cleanEpPath.startsWith('http')) return [cleanEpPath]

        const WORKER_URL = (import.meta.env.VITE_CONTENT_WORKER_URL as string) || 'https://content.hprime.xyz'
        return [
            `${WORKER_URL}/image/t/p/w342${cleanEpPath}`,
            `https://image.tmdb.org/t/p/w342${cleanEpPath}`,
            `https://image.tmdb.org/t/p/w500${cleanEpPath}`,
            `https://image.tmdb.org/t/p/original${cleanEpPath}`,
        ]
    }, [cleanEpPath])

    const [epImgIdx, setEpImgIdx] = useState(0)
    const episodeThumb = epCandidateUrls[epImgIdx] || epCandidateUrls[0] || null

    return (
        <div
            onClick={released ? onClick : undefined}
            className={cn(
                "group relative w-full aspect-video transition-[opacity,transform] duration-150 ease-out cursor-pointer overflow-visible select-none active:scale-[0.98] transform-gpu",
                released ? "opacity-100" : "opacity-50 cursor-not-allowed"
            )}
        >
            {/* Episode Thumbnail Container with Hardware-Accelerated Curves */}
            <div className="relative w-full h-full rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-md select-none transform-gpu [@media(hover:hover)_and_(pointer:fine)]:group-hover:border-white/20 transition-[border-color,box-shadow] duration-150 ease-out">
                {episodeThumb ? (
                    <img
                        src={episodeThumb}
                        alt={episode.name}
                        className="w-full h-full object-cover select-none pointer-events-none"
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                            if (epImgIdx < epCandidateUrls.length - 1) {
                                setEpImgIdx(prev => prev + 1)
                            }
                        }}
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#1e1e1e] to-[#2a2a2a]" />
                )}
                {!released && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                        <span className="text-white/60 text-xs font-semibold px-2 py-1 bg-black/40 rounded-md">Unreleased</span>
                    </div>
                )}
                {/* Vignette Gradient for Readable Text */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />
            </div>
            {/* Info Overlay (Positioned in bottom-left corner) */}
            <div className="absolute bottom-5 left-4 right-8 z-30 flex flex-col gap-0.5 text-left pointer-events-none">
                <h4 className="font-bold text-xs sm:text-sm md:text-base line-clamp-1 [text-shadow:_0_1px_8px_rgb(0_0_0_/_90%)] tracking-wide text-white">
                    {episode.episodeNumber}. {episode.name}
                </h4>

                {episode.airDate && (
                    <span className="text-xs sm:text-sm text-white/90 font-medium tracking-wide [text-shadow:_0_1px_8px_rgb(0_0_0_/_90%)]">
                        {formatShortDate(episode.airDate)}
                    </span>
                )}
            </div>

            {/* Simple Runtime Overlay (No Chip) */}
            {episode.runtime && (
                <span className="absolute top-3 right-3 z-30 text-xs sm:text-sm text-white/90 font-medium tracking-wide [text-shadow:_0_1px_8px_rgb(0_0_0_/_90%)]">
                    {episode.runtime}m
                </span>
            )}

            {/* Watch Progress Bar */}
            {isLastWatched && (
                <div className="absolute bottom-2 left-6 right-6 h-[2px] bg-white/15 z-30 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-red-600/80 rounded-full"
                        style={{ width: `${Math.max(historyItem?.completion_percentage ?? 0, 8)}%` }}
                    />
                </div>
            )}

            {/* Upcoming Overlay Badge */}
            {!released && (
                <div className="absolute inset-0 z-40 flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold text-orange-400 uppercase tracking-wider bg-black/65 backdrop-blur-xs px-2 text-center pointer-events-none">
                    Available {getAvailabilityDate(episode.airDate)}
                </div>
            )}

            {/* Play Button Hover Overlay (No darkening) */}
            {released && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                    <Play className="w-8 h-8 text-white fill-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] scale-90 group-hover:scale-100 transition-transform duration-300" />
                </div>
            )}
        </div>
    )
}

function EpisodeSkeletonCard() {
    return (
        <div className="relative w-full aspect-video transition-all duration-300 skeleton-box rounded-[14px] sm:rounded-[18px]">
            {/* Mobile SVG Skeleton */}
            <svg viewBox="0 0 299 168" className="block md:hidden w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id="skeleton-clip-mobile">
                        <path d="M 269.4 0 c 12.77 0 19.15 0 23.51 3.43 a 16 16 0 0 1 2.66 2.66 c 3.43 4.36 3.43 10.74 3.43 23.51 L 299 138.4 c 0 12.77 0 19.15 -3.43 23.51 a 16 16 0 0 1 -2.66 2.66 c -4.36 3.43 -10.74 3.43 -23.51 3.43 L 29.6 168 c -12.77 0 -19.15 0 -23.51 -3.43 a 16 16 0 0 1 -2.66 -2.66 c -3.43 -4.36 -3.43 -10.74 -3.43 -23.51 L 0 29.6 c 0 -12.77 0 -19.15 3.43 -23.51 a 16 16 0 0 1 2.66 -2.66 c 4.36 -3.43 10.74 -3.43 23.51 -3.43 Z" />
                    </clipPath>
                </defs>
                <rect width="299" height="168" fill="#18181b" clipPath="url(#skeleton-clip-mobile)" />
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 269.4 0 c 12.77 0 19.15 0 23.51 3.43 a 16 16 0 0 1 2.66 2.66 c 3.43 4.36 3.43 10.74 3.43 23.51 L 299 138.4 c 0 12.77 0 19.15 -3.43 23.51 a 16 16 0 0 1 -2.66 2.66 c -4.36 3.43 -10.74 3.43 -23.51 3.43 L 29.6 168 c -12.77 0 -19.15 0 -23.51 -3.43 a 16 16 0 0 1 -2.66 -2.66 c -3.43 -4.36 -3.43 -10.74 -3.43 -23.51 L 0 29.6 c 0 -12.77 0 -19.15 3.43 -23.51 a 16 16 0 0 1 2.66 -2.66 c 4.36 -3.43 10.74 -3.43 23.51 -3.43 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            {/* Tablet SVG Skeleton */}
            <svg viewBox="0 0 398 224" className="hidden md:block lg:hidden w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id="skeleton-clip-tablet">
                        <path d="M 361 0 c 15.96 0 23.94 0 29.38 4.29 a 20 20 0 0 1 3.32 3.32 c 4.29 5.45 4.29 13.42 4.29 29.38 L 398 187 c 0 15.96 0 23.94 -4.29 29.38 a 20 20 0 0 1 -3.32 3.32 c -5.45 4.29 -13.42 4.29 -29.38 4.29 L 37 224 c -15.96 0 -23.94 0 -29.38 -4.29 a 20 20 0 0 1 -3.32 -3.32 c -4.29 -5.45 -4.29 -13.42 -4.29 -29.38 L 0 37 c 0 -15.96 0 -23.94 4.29 -29.38 a 20 20 0 0 1 3.32 -3.32 c 5.45 -4.29 13.42 -4.29 29.38 -4.29 Z" />
                    </clipPath>
                </defs>
                <rect width="398" height="224" fill="#18181b" clipPath="url(#skeleton-clip-tablet)" />
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 361 0 c 15.96 0 23.94 0 29.38 4.29 a 20 20 0 0 1 3.32 3.32 c 4.29 5.45 4.29 13.42 4.29 29.38 L 398 187 c 0 15.96 0 23.94 -4.29 29.38 a 20 20 0 0 1 -3.32 3.32 c -5.45 4.29 -13.42 4.29 -29.38 4.29 L 37 224 c -15.96 0 -23.94 0 -29.38 -4.29 a 20 20 0 0 1 -3.32 -3.32 c -4.29 -5.45 -4.29 -13.42 -4.29 -29.38 L 0 37 c 0 -15.96 0 -23.94 4.29 -29.38 a 20 20 0 0 1 3.32 -3.32 c 5.45 -4.29 13.42 -4.29 29.38 -4.29 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            {/* Desktop SVG Skeleton */}
            <svg viewBox="0 0 498 280" className="hidden lg:block w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id="skeleton-clip-desktop">
                        <path d="M 449.9 0 c 20.74 0 31.12 0 38.2 5.58 a 26 26 0 0 1 4.32 4.32 c 5.58 7.08 5.58 17.45 5.58 38.2 L 498 231.9 c 0 20.74 0 31.12 -5.58 38.2 a 26 26 0 0 1 -4.32 4.32 c -7.08 5.58 -17.45 5.58 -38.2 5.58 L 48.1 280 c -20.74 0 -31.12 0 -38.2 -5.58 a 26 26 0 0 1 -4.32 -4.32 c -5.58 -7.08 -5.58 -17.45 -5.58 -38.2 L 0 48.1 c 0 -20.74 0 -31.12 5.58 -38.2 a 26 26 0 0 1 4.32 -4.32 c 7.08 -5.58 17.45 -5.58 38.2 -5.58 Z" />
                    </clipPath>
                </defs>
                <rect width="498" height="280" fill="#18181b" clipPath="url(#skeleton-clip-desktop)" />
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 449.9 0 c 20.74 0 31.12 0 38.2 5.58 a 26 26 0 0 1 4.32 4.32 c 5.58 7.08 5.58 17.45 5.58 38.2 L 498 231.9 c 0 20.74 0 31.12 -5.58 38.2 a 26 26 0 0 1 -4.32 4.32 c -7.08 5.58 -17.45 5.58 -38.2 5.58 L 48.1 280 c -20.74 0 -31.12 0 -38.2 -5.58 a 26 26 0 0 1 -4.32 -4.32 c -5.58 -7.08 -5.58 -17.45 -5.58 -38.2 L 0 48.1 c 0 -20.74 0 -31.12 5.58 -38.2 a 26 26 0 0 1 4.32 -4.32 c 7.08 -5.58 17.45 -5.58 38.2 -5.58 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            {/* Info Overlay Skeleton Placeholder (Matches live title + date placement with shimmer) */}
            <div className="absolute bottom-5 left-4 right-8 z-30 flex flex-col gap-1.5 text-left pointer-events-none">
                <div className="w-[75%] h-4 bg-white/20 rounded skeleton-box" />
                <div className="w-[45%] h-3 bg-white/15 rounded skeleton-box" />
            </div>

            {/* Runtime Overlay Skeleton Placeholder (Matches live top-right placement with shimmer) */}
            <div className="absolute top-3 right-3 z-30 w-10 h-3.5 bg-white/20 rounded skeleton-box" />
        </div>
    )
}
