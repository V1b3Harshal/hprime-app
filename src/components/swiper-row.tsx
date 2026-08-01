"use client"

import * as React from "react"
import { MediaCard } from "@/components/media-card"
import { TVShow } from "@/types/tv"
import { Movie } from "@/types/movie"
import { cn } from "@/lib/utils"
import { RowSkeleton } from "@/components/skeletons/row-skeleton"
import { MovieMetadata } from "@/types/movie"
import { useMediaModal } from "@/components/media-modal-provider"
import { haptics } from "@/lib/haptics"
import { trackEvent } from "@/lib/analytics"
import { BlueprintFrame } from "@/components/ui/decor-icon"

interface SwiperRowProps {
    title: string
    items: (TVShow | Movie)[]
    type?: "movie" | "tv" | "all"
    className?: string
    isLoading?: boolean
    limit?: number
    onItemClick?: (item: TVShow | Movie) => void
    noPadding?: boolean
    isPriorityRow?: boolean
    enableLoop?: boolean
}

function getBrandGlow(title: string): string {
    const lower = title.toLowerCase()
    if (lower.includes("netflix")) {
        return "from-red-600/20 via-red-950/10 to-transparent"
    }
    if (lower.includes("amazon") || lower.includes("prime")) {
        return "from-cyan-500/20 via-blue-950/10 to-transparent"
    }
    if (lower.includes("apple")) {
        return "from-sky-300/18 via-indigo-950/10 to-transparent"
    }
    if (lower.includes("hbo") || lower.includes("max")) {
        return "from-purple-600/20 via-violet-950/10 to-transparent"
    }
    if (lower.includes("disney")) {
        return "from-blue-600/20 via-blue-950/10 to-transparent"
    }
    if (lower.includes("trending") || lower.includes("top 10") || lower.includes("popular")) {
        return "from-amber-500/20 via-orange-950/10 to-transparent"
    }
    return "from-white/[0.04] via-zinc-900/10 to-transparent"
}

export function SwiperRow({ title, items, type = "movie", className, isLoading, limit = 100, onItemClick, noPadding = false, isPriorityRow = false, enableLoop = true }: SwiperRowProps) {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const modal = useMediaModal()
    const lastCardIndexRef = React.useRef(-1);
    const isAdjustingRef = React.useRef(false);

    const displayItems = React.useMemo(() => {
        if (!items || items.length === 0) return []
        const sliced = items.slice(0, limit)
        // Enable 3x loop buffer if enableLoop is true and items >= 5
        if (enableLoop && sliced.length >= 5) {
            return [...sliced, ...sliced, ...sliced]
        }
        return sliced
    }, [items, limit, enableLoop])

    const isLooping = enableLoop && items && items.length >= 5

    // Synchronously initialize scroll position to middle set B on initial render
    React.useLayoutEffect(() => {
        if (!isLooping) return
        const el = containerRef.current
        if (!el) return

        const setInitialScroll = () => {
            const singleSetWidth = el.scrollWidth / 3
            if (singleSetWidth > 0) {
                el.scrollLeft = singleSetWidth
            }
        }

        setInitialScroll()
        
        // Double rAF fallback for initial layout rendering
        const rafId = requestAnimationFrame(() => {
            requestAnimationFrame(setInitialScroll)
        })

        return () => cancelAnimationFrame(rafId)
    }, [isLooping, displayItems])

    const checkScroll = React.useCallback(() => {
        const el = containerRef.current
        if (!el || isAdjustingRef.current) return

        const scrollLeft = el.scrollLeft

        if (isLooping) {
            const singleSetWidth = el.scrollWidth / 3
            if (singleSetWidth > 0) {
                if (scrollLeft <= singleSetWidth * 0.5) {
                    isAdjustingRef.current = true
                    el.scrollLeft += singleSetWidth
                    requestAnimationFrame(() => { isAdjustingRef.current = false })
                } else if (scrollLeft >= singleSetWidth * 1.5) {
                    isAdjustingRef.current = true
                    el.scrollLeft -= singleSetWidth
                    requestAnimationFrame(() => { isAdjustingRef.current = false })
                }
            }
        }

        // Trigger subtle haptic tick as user scrolls past each card in row
        const cardWidth = el.firstElementChild?.clientWidth || 140
        const currentIndex = Math.round(scrollLeft / (cardWidth + 8))
        if (currentIndex !== lastCardIndexRef.current && lastCardIndexRef.current !== -1) {
            lastCardIndexRef.current = currentIndex
            haptics.soft()
        } else if (lastCardIndexRef.current === -1) {
            lastCardIndexRef.current = currentIndex
        }
    }, [isLooping])

    React.useEffect(() => {
        const el = containerRef.current
        if (!el) return
        el.addEventListener("scroll", checkScroll, { passive: true })
        
        // Initial check after paint
        setTimeout(checkScroll, 150)

        window.addEventListener("resize", checkScroll)

        return () => {
            el.removeEventListener("scroll", checkScroll)
            window.removeEventListener("resize", checkScroll)
        }
    }, [displayItems, checkScroll])

    if (isLoading) {
        return <RowSkeleton className={className} noPadding={noPadding} />
    }

    if (!items || items.length === 0) return null

    return (
        <div className={cn(
            "w-full max-w-[1920px] mx-auto my-0 overflow-hidden",
            !noPadding ? "px-2 sm:px-4 md:px-8 lg:px-[9.25rem]" : "px-1 sm:px-2 md:px-4"
        )}>
            <div className={cn("relative w-full flex flex-col gap-0.5 md:gap-1 py-0 group/slider overflow-hidden", className)}>
                {/* Title - Bold Prominent Typography */}
                <div className="w-full px-1 relative z-10">
                    <h2 className="text-white flex items-center gap-2 group/title cursor-pointer w-fit leading-tight text-base sm:text-lg md:text-xl font-bold tracking-tight font-sans">
                        {title}
                    </h2>
                </div>

                {/* Slider Container */}
                <div className="relative w-full font-sans z-10">
                    <style dangerouslySetInnerHTML={{ __html: `
                        .swiper-mask {
                            -webkit-mask-image: linear-gradient(to right, transparent 0px, black 6px, black calc(100% - 6px), transparent 100%);
                            mask-image: linear-gradient(to right, transparent 0px, black 6px, black calc(100% - 6px), transparent 100%);
                        }
                        @media (min-width: 768px) {
                            .swiper-mask {
                                -webkit-mask-image: linear-gradient(to right, transparent 0px, black 8px, black calc(100% - 8px), transparent 100%);
                                mask-image: linear-gradient(to right, transparent 0px, black 8px, black calc(100% - 8px), transparent 100%);
                            }
                        }
                    `}} />
                    
                    {/* Viewport container */}
                    <div className="mx-auto w-full relative overflow-hidden">
                        {/* Native Smooth Free Horizontal Scroll List */}
                        <div
                            ref={containerRef}
                            className="swiper-mask w-full flex overflow-x-auto pb-3 md:pb-6 scrollbar-none [transform:translateZ(0)] px-[0.25rem] gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem]"
                            onScroll={checkScroll}
                        >
                            {displayItems.map((item, index) => {
                                const dataObj = {
                                    id: item.id,
                                    title: (item as TVShow).name || (item as Movie).title || "Untitled",
                                    originalTitle: (item as TVShow).originalName || (item as Movie).originalTitle || "",
                                    overview: item.overview || "",
                                    posterPath: item.posterPath,
                                    backdropPath: item.backdropPath,
                                    releaseDate: (item as TVShow).firstAirDate || (item as Movie).releaseDate || "",
                                    voteAverage: item.voteAverage || 0,
                                    voteCount: item.voteCount || 0,
                                    popularity: item.popularity || 0,
                                    type: ((item as unknown) as Record<string, string>).type as "movie" | "tv" | "person" || type,
                                    adult: ((item as unknown) as Record<string, boolean>).adult || false,
                                    genres: item.genres || []
                                } as MovieMetadata

                                return (
                                    <div
                                        key={`${item.id}-${index}`}
                                        className="flex-shrink-0 w-[calc((100%-0.75rem)/2.3)] max-w-[9.25rem] sm:w-[calc((100%-1.5rem)/3.3)] sm:max-w-[10.5rem] md:w-[calc((100%-2.5rem)/4.5)] md:max-w-[12rem] lg:w-[calc((100%-4rem)/6)] lg:max-w-[12.5rem] landscape:w-[calc((100%-3rem)/4.8)] landscape:max-w-[10.5rem] h-auto aspect-[2/3] relative overflow-visible font-sans pt-0.5 pb-1.5"
                                    >
                                        <div className="h-full">
                                            <MediaCard
                                                data={dataObj}
                                                className="w-full h-full"
                                                onClick={() => {
                                                    trackEvent('Clicked Media in Category', {
                                                        media_title: dataObj.title,
                                                        category_name: title,
                                                        media_type: dataObj.type,
                                                        tmdb_id: item.id
                                                    })
                                                    if (onItemClick) {
                                                        onItemClick(item)
                                                    } else if (modal) {
                                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                                        modal.openModal(item.id, (dataObj.type as "movie" | "tv") || type, item as any)
                                                    }
                                                }}
                                                priority={isPriorityRow && index < 6}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
