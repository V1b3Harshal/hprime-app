"use client"

import * as React from "react"
import { MediaCard } from "@/components/media-card"
import { TVShow } from "@/types/tv"
import { Movie } from "@/types/movie"
import { cn } from "@/lib/utils"
import { RowSkeleton } from "@/components/skeletons/row-skeleton"
import { MovieMetadata } from "@/types/movie"
import { useMediaModal } from "@/components/media-modal-provider"
import { trackEvent } from "@/lib/analytics"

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

export function SwiperRow({
    title,
    items,
    type = "movie",
    className,
    isLoading,
    limit = 100,
    onItemClick,
    noPadding = false,
    isPriorityRow = false,
}: SwiperRowProps) {
    const modal = useMediaModal()

    const displayItems = React.useMemo(() => {
        if (!items || items.length === 0) return []
        return items.slice(0, limit)
    }, [items, limit])

    if (isLoading) {
        return <RowSkeleton className={className} noPadding={noPadding} />
    }

    if (!items || items.length === 0) return null

    return (
        <div
            className={cn(
                "w-full max-w-[1920px] mx-auto my-0 overflow-hidden",
                !noPadding ? "px-2 sm:px-4 md:px-6 lg:px-8" : "px-1 sm:px-2 md:px-4"
            )}
        >
            <div className={cn("relative w-full flex flex-col gap-0.5 md:gap-1 py-0 group/slider overflow-hidden", className)}>
                {/* Title - Bold Prominent Typography */}
                <div className="w-full px-1 relative z-10">
                    <h2 className="text-white flex items-center gap-2 group/title cursor-pointer w-fit leading-tight text-base sm:text-lg md:text-xl font-bold tracking-tight font-sans">
                        {title}
                    </h2>
                </div>

                {/* Slider Container */}
                <div className="relative w-full font-sans z-10">
                    {/* Viewport container */}
                    <div className="mx-auto w-full relative overflow-hidden">
                        {/* GPU Compositor-Native CSS Scroll Snap List */}
                        <div
                            className="w-full flex overflow-x-auto pb-3 md:pb-6 scrollbar-none snap-x snap-mandatory scroll-smooth overscroll-x-contain [transform:translateZ(0)] [contain:content] px-[0.25rem] gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem]"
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
                                        className="snap-start snap-always flex-shrink-0 w-[calc((100%-0.75rem)/2.3)] max-w-[9.25rem] sm:w-[calc((100%-1.5rem)/3.3)] sm:max-w-[10.5rem] md:w-[calc((100%-2.5rem)/4.5)] md:max-w-[12rem] lg:w-[calc((100%-4rem)/6)] lg:max-w-[12.5rem] landscape:w-[calc((100%-3rem)/4.8)] landscape:max-w-[10.5rem] h-auto aspect-[2/3] relative overflow-visible font-sans pt-0.5 pb-1.5"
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
