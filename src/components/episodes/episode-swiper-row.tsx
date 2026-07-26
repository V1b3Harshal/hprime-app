"use client"

import React, { useRef, useState, useEffect, useCallback } from "react"
import { Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { getTmdbImage } from "@/lib/image-utils"
import { formatShortDate } from "@/lib/date-utils"
import { haptics } from "@/lib/haptics"
import { BlueprintFrame } from "@/components/ui/decor-icon"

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
        setIsEnd(el.scrollWidth - el.clientWidth - el.scrollLeft <= 8)
    }, [])

    useEffect(() => {
        const el = containerRef.current
        if (!el) return
        el.addEventListener("scroll", checkScroll, { passive: true })
        
        setTimeout(checkScroll, 150)
        window.addEventListener("resize", checkScroll)

        return () => {
            el.removeEventListener("scroll", checkScroll)
            window.removeEventListener("resize", checkScroll)
        }
    }, [episodes, checkScroll])

    // Scroll last watched episode into view safely inside container without scrolling main window
    useEffect(() => {
        const activeEpisode = historyItem && historyItem.season === selectedSeason ? historyItem.episode : null
        if (activeEpisode && activeEpisode > 1 && lastWatchedRef.current && containerRef.current) {
            const timer = setTimeout(() => {
                const container = containerRef.current
                const card = lastWatchedRef.current
                if (container && card) {
                    const cardLeft = card.offsetLeft
                    const cardWidth = card.offsetWidth
                    const containerWidth = container.offsetWidth
                    const targetScroll = cardLeft - (containerWidth / 2) + (cardWidth / 2)
                    container.scrollTo({ left: Math.max(0, targetScroll), behavior: 'smooth' })
                }
            }, 150)
            return () => clearTimeout(timer)
        }
    }, [episodes, historyItem, selectedSeason])

    const scroll = (direction: "left" | "right") => {
        haptics.light()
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
                <div className={cn(
                    "w-full",
                    !noPadding ? "px-6 md:px-16 lg:px-[9.25rem]" : "px-[1.75rem] md:px-[2.25rem] lg:px-[2.5rem]"
                )}>
                    <h2 className="text-white flex items-center gap-3 group/title cursor-pointer w-fit leading-tight mb-0.5 text-base md:text-lg lg:text-xl font-semibold tracking-wide font-sans">
                        {title}
                    </h2>
                </div>
            )}

            {/* Slider Container */}
            <div className="relative w-full font-sans mx-auto">
                <style dangerouslySetInnerHTML={{ __html: `
                    .episode-swiper-mask {
                        --left-mask: rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 1.0rem, rgba(0, 0, 0, 1) 2.5rem;
                        --right-mask: rgba(0, 0, 0, 1) calc(100% - 2.5rem), rgba(0, 0, 0, 0) calc(100% - 1.0rem), rgba(0, 0, 0, 0) 100%;
                        -webkit-mask-image: linear-gradient(to right, var(--left-mask), var(--right-mask));
                        mask-image: linear-gradient(to right, var(--left-mask), var(--right-mask));
                    }
                    .episode-swiper-mask.is-beginning {
                        --left-mask: rgba(0, 0, 0, 1) 0px;
                    }
                    .episode-swiper-mask.is-end {
                        --right-mask: rgba(0, 0, 0, 1) 100%;
                    }
                    @media (min-width: 768px) {
                        .episode-swiper-mask {
                            --left-mask: rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 1.5rem, rgba(0, 0, 0, 1) 3.6rem;
                            --right-mask: rgba(0, 0, 0, 1) calc(100% - 3.6rem), rgba(0, 0, 0, 0) calc(100% - 1.5rem), rgba(0, 0, 0, 0) 100%;
                        }
                    }
                    @media (min-width: 1024px) {
                        .episode-swiper-mask {
                            --left-mask: rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 1.75rem, rgba(0, 0, 0, 1) 4.5rem;
                            --right-mask: rgba(0, 0, 0, 1) calc(100% - 4.5rem), rgba(0, 0, 0, 0) calc(100% - 1.75rem), rgba(0, 0, 0, 0) 100%;
                        }
                    }
                `}} />

                {/* Viewport wrapper: matches standard page layout and margins exactly */}
                <div className={cn(
                    "mx-auto w-full relative overflow-hidden",
                    !noPadding ? "max-w-[calc(100%-3rem)] md:max-w-[calc(100%-8rem)] lg:max-w-[calc(100%-18.5rem)]" : "max-w-full"
                )}>
                    {/* Native Snap Horizontal Scroll List */}
                    <div
                        ref={containerRef}
                        className={cn(
                            "episode-swiper-mask w-full flex overflow-x-auto pb-3 md:pb-6 scroll-smooth snap-x snap-mandatory scrollbar-none [transform:translateZ(0)] pl-[0.5rem] pr-[1.75rem] md:pr-[2.25rem] lg:pr-[2.5rem] scroll-pl-[0.5rem] gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem]",
                            isBeginning && "is-beginning",
                            isEnd && "is-end"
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

                    {/* Left Navigation Button & Mask Overlay */}
                    <div 
                        className={cn(
                            "absolute z-30",
                            "top-2 bottom-[1.25rem] md:top-2 md:bottom-[2rem]",
                            "left-0",
                            "w-[2.25rem] md:w-[2.75rem] lg:w-[3.25rem]",
                            "bg-transparent",
                            "flex items-center justify-start pl-1 md:pl-2",
                            "transition-opacity duration-300 ease-in-out pointer-events-none",
                            isBeginning ? "opacity-0" : "opacity-100"
                        )}
                    >
                        <BlueprintFrame offsetPx={10} showDecorIcons={true}>
                            <button
                                onClick={() => scroll("left")}
                                className="flex w-[1.75rem] md:w-[2.25rem] h-[6.5rem] md:h-[7.5rem] max-h-full rounded-none bg-zinc-950/80 text-white/80 items-center justify-center pointer-events-auto cursor-pointer border-none outline-none select-none"
                                disabled={isBeginning}
                                aria-label="Previous episodes"
                            >
                                <svg className="w-5 h-5 md:w-7 md:h-7 block" fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path clipRule="evenodd" d="m8.414 12 7.293 7.293-1.414 1.414-8-8a1 1 0 0 1 0-1.414l8-8 1.414 1.414z" fill="currentColor" fillRule="evenodd" />
                                </svg>
                            </button>
                        </BlueprintFrame>
                    </div>

                    {/* Right Navigation Button & Mask Overlay */}
                    <div 
                        className={cn(
                            "absolute z-30",
                            "top-2 bottom-[1.25rem] md:top-2 md:bottom-[2rem]",
                            "right-0",
                            "w-[2.25rem] md:w-[2.75rem] lg:w-[3.25rem]",
                            "bg-transparent",
                            "flex items-center justify-end pr-1 md:pr-2",
                            "transition-opacity duration-300 ease-in-out pointer-events-none",
                            isEnd ? "opacity-0" : "opacity-100"
                        )}
                    >
                        <BlueprintFrame offsetPx={10} showDecorIcons={true}>
                            <button
                                onClick={() => scroll("right")}
                                className="flex w-[1.75rem] md:w-[2.25rem] h-[6.5rem] md:h-[7.5rem] max-h-full rounded-none bg-zinc-950/80 text-white/80 items-center justify-center pointer-events-auto cursor-pointer border-none outline-none select-none"
                                disabled={isEnd}
                                aria-label="Next episodes"
                            >
                                <svg className="w-5 h-5 md:w-7 md:h-7 block" fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path clipRule="evenodd" d="m15.586 12-7.293 7.293 1.414 1.414 8-8a1 1 0 0 0 0-1.414l-8-8-1.414 1.414z" fill="currentColor" fillRule="evenodd" />
                                </svg>
                            </button>
                        </BlueprintFrame>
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
    const isReleased = (dateStr: string) => {
        if (!dateStr) return true
        const air = new Date(dateStr)
        const now = new Date()
        return air <= now
    }

    const released = isReleased(episode.airDate)
    const episodeThumb = getTmdbImage(episode.stillPath, 'w342')

    return (
        <div
            onClick={released ? onClick : undefined}
            className={cn(
                "group relative w-full aspect-video transition-all duration-300 cursor-pointer overflow-visible select-none",
                released ? "opacity-100" : "opacity-50 cursor-not-allowed"
            )}
        >
            {/* Fallback Linear Gradient defined once */}
            <svg className="absolute w-0 h-0" aria-hidden="true">
                <defs>
                    <linearGradient id="fallback-grad-episode" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#1e1e1e" />
                        <stop offset="100%" stopColor="#2a2a2a" />
                    </linearGradient>
                </defs>
            </svg>

            {/* Mobile SVG Image with Landscape Squircle Clip (299x168) */}
            <svg viewBox="0 0 299 168" className="block md:hidden w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id={`clip-mobile-${episode.id}`}>
                        <path d="M 269.4 0 c 12.77 0 19.15 0 23.51 3.43 a 16 16 0 0 1 2.66 2.66 c 3.43 4.36 3.43 10.74 3.43 23.51 L 299 138.4 c 0 12.77 0 19.15 -3.43 23.51 a 16 16 0 0 1 -2.66 2.66 c -4.36 3.43 -10.74 3.43 -23.51 3.43 L 29.6 168 c -12.77 0 -19.15 0 -23.51 -3.43 a 16 16 0 0 1 -2.66 -2.66 c -3.43 -4.36 -3.43 -10.74 -3.43 -23.51 L 0 29.6 c 0 -12.77 0 -19.15 3.43 -23.51 a 16 16 0 0 1 2.66 -2.66 c 4.36 -3.43 10.74 -3.43 23.51 -3.43 Z" />
                    </clipPath>
                </defs>
                {episodeThumb ? (
                    <image
                        href={episodeThumb}
                        width="299"
                        height="168"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#clip-mobile-${episode.id})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                ) : (
                    <rect width="299" height="168" fill="url(#fallback-grad-episode)" clipPath={`url(#clip-mobile-${episode.id})`} />
                )}
                {!released && (
                    <rect width="299" height="168" fill="rgba(0, 0, 0, 0.65)" clipPath={`url(#clip-mobile-${episode.id})`} />
                )}
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 269.4 0 c 12.77 0 19.15 0 23.51 3.43 a 16 16 0 0 1 2.66 2.66 c 3.43 4.36 3.43 10.74 3.43 23.51 L 299 138.4 c 0 12.77 0 19.15 -3.43 23.51 a 16 16 0 0 1 -2.66 2.66 c -4.36 3.43 -10.74 3.43 -23.51 3.43 L 29.6 168 c -12.77 0 -19.15 0 -23.51 -3.43 a 16 16 0 0 1 -2.66 -2.66 c -3.43 -4.36 -3.43 -10.74 -3.43 -23.51 L 0 29.6 c 0 -12.77 0 -19.15 3.43 -23.51 a 16 16 0 0 1 2.66 -2.66 c 4.36 -3.43 10.74 -3.43 23.51 -3.43 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            {/* Tablet SVG Image with Landscape Squircle Clip (398x224) */}
            <svg viewBox="0 0 398 224" className="hidden md:block lg:hidden w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id={`clip-tablet-${episode.id}`}>
                        <path d="M 361 0 c 15.96 0 23.94 0 29.38 4.29 a 20 20 0 0 1 3.32 3.32 c 4.29 5.45 4.29 13.42 4.29 29.38 L 398 187 c 0 15.96 0 23.94 -4.29 29.38 a 20 20 0 0 1 -3.32 3.32 c -5.45 4.29 -13.42 4.29 -29.38 4.29 L 37 224 c -15.96 0 -23.94 0 -29.38 -4.29 a 20 20 0 0 1 -3.32 -3.32 c -4.29 -5.45 -4.29 -13.42 -4.29 -29.38 L 0 37 c 0 -15.96 0 -23.94 4.29 -29.38 a 20 20 0 0 1 3.32 -3.32 c 5.45 -4.29 13.42 -4.29 29.38 -4.29 Z" />
                    </clipPath>
                </defs>
                {episodeThumb ? (
                    <image
                        href={episodeThumb}
                        width="398"
                        height="224"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#clip-tablet-${episode.id})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                ) : (
                    <rect width="398" height="224" fill="url(#fallback-grad-episode)" clipPath={`url(#clip-tablet-${episode.id})`} />
                )}
                {!released && (
                    <rect width="398" height="224" fill="rgba(0, 0, 0, 0.65)" clipPath={`url(#clip-tablet-${episode.id})`} />
                )}
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 361 0 c 15.96 0 23.94 0 29.38 4.29 a 20 20 0 0 1 3.32 3.32 c 4.29 5.45 4.29 13.42 4.29 29.38 L 398 187 c 0 15.96 0 23.94 -4.29 29.38 a 20 20 0 0 1 -3.32 3.32 c -5.45 4.29 -13.42 4.29 -29.38 4.29 L 37 224 c -15.96 0 -23.94 0 -29.38 -4.29 a 20 20 0 0 1 -3.32 -3.32 c -4.29 -5.45 -4.29 -13.42 -4.29 -29.38 L 0 37 c 0 -15.96 0 -23.94 4.29 -29.38 a 20 20 0 0 1 3.32 -3.32 c 5.45 -4.29 13.42 -4.29 29.38 -4.29 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

            {/* Desktop SVG Image with Landscape Squircle Clip (498x280) */}
            <svg viewBox="0 0 498 280" className="hidden lg:block w-full h-full select-none pointer-events-none absolute inset-0">
                <defs>
                    <clipPath id={`clip-desktop-${episode.id}`}>
                        <path d="M 449.9 0 c 20.74 0 31.12 0 38.2 5.58 a 26 26 0 0 1 4.32 4.32 c 5.58 7.08 5.58 17.45 5.58 38.2 L 498 231.9 c 0 20.74 0 31.12 -5.58 38.2 a 26 26 0 0 1 -4.32 4.32 c -7.08 5.58 -17.45 5.58 -38.2 5.58 L 48.1 280 c -20.74 0 -31.12 0 -38.2 -5.58 a 26 26 0 0 1 -4.32 -4.32 c -5.58 -7.08 -5.58 -17.45 -5.58 -38.2 L 0 48.1 c 0 -20.74 0 -31.12 5.58 -38.2 a 26 26 0 0 1 4.32 -4.32 c 7.08 -5.58 17.45 -5.58 38.2 -5.58 Z" />
                    </clipPath>
                </defs>
                {episodeThumb ? (
                    <image
                        href={episodeThumb}
                        width="498"
                        height="280"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#clip-desktop-${episode.id})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                ) : (
                    <rect width="498" height="280" fill="url(#fallback-grad-episode)" clipPath={`url(#clip-desktop-${episode.id})`} />
                )}
                {!released && (
                    <rect width="498" height="280" fill="rgba(0, 0, 0, 0.65)" clipPath={`url(#clip-desktop-${episode.id})`} />
                )}
                <path
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.08)"
                    strokeWidth="4" 
                    d="M 449.9 0 c 20.74 0 31.12 0 38.2 5.58 a 26 26 0 0 1 4.32 4.32 c 5.58 7.08 5.58 17.45 5.58 38.2 L 498 231.9 c 0 20.74 0 31.12 -5.58 38.2 a 26 26 0 0 1 -4.32 4.32 c -7.08 5.58 -17.45 5.58 -38.2 5.58 L 48.1 280 c -20.74 0 -31.12 0 -38.2 -5.58 a 26 26 0 0 1 -4.32 -4.32 c -5.58 -7.08 -5.58 -17.45 -5.58 -38.2 L 0 48.1 c 0 -20.74 0 -31.12 5.58 -38.2 a 26 26 0 0 1 4.32 -4.32 c 7.08 -5.58 17.45 -5.58 38.2 -5.58 Z"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>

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
                <div className="absolute inset-0 z-40 flex items-center justify-center text-[10px] font-bold text-orange-500 uppercase tracking-widest pointer-events-none">
                    Upcoming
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
