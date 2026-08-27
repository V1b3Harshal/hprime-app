"use client"

import * as React from "react"
import { MediaPosterCard } from "@/components/molecules/media-poster-card"
import { TVShow } from "@/types/tv"
import { Movie, MovieMetadata } from "@/types/movie"
import { cn } from "@/lib/utils"
import { RowSkeleton } from "@/components/skeletons/row-skeleton"
import { useMediaModal } from "@/components/media-modal-provider"
import { trackEvent } from "@/lib/analytics"
import { SectionHeader } from "@/components/atoms/section-header"
import type { MediaItemDetail } from "@/components/media-detail-modal"

export interface SwiperRowProps {
    title: string
    items: (TVShow | Movie)[]
    type?: "movie" | "tv" | "all"
    className?: string
    isLoading?: boolean
    limit?: number
    badge?: string
    onItemClick?: (item: TVShow | Movie) => void
    noPadding?: boolean
    isPriorityRow?: boolean
}

/**
 * SwiperRow Organism
 * Optical horizontal alignment, smooth momentum snap-scrolling, and responsive card geometry.
 */
export function SwiperRow({
    title,
    items,
    type = "movie",
    className,
    isLoading,
    limit = 100,
    badge,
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
        <section className={cn("w-full max-w-[1920px] mx-auto py-1", className)}>
            {/* Section Header Atom */}
            <SectionHeader
                title={title}
                badge={badge}
                className={noPadding ? "px-2 sm:px-4" : undefined}
            />

            {/* Horizontal Momentum Scroll Track */}
            <div className="relative w-full overflow-hidden">
                <div
                    className={cn(
                        "w-full flex overflow-x-auto pb-4 scrollbar-none snap-x snap-mandatory scroll-smooth overscroll-x-contain [transform:translateZ(0)]",
                        "gap-3 sm:gap-4 md:gap-5",
                        noPadding ? "px-2 sm:px-4" : "px-4 sm:px-6 md:px-8",
                        "scroll-pl-4 sm:scroll-pl-6 md:scroll-pl-8"
                    )}
                >
                    {displayItems.map((item, index) => {
                        const rawType = ((item as unknown) as Record<string, string>).type
                        const rawMediaType = ((item as unknown) as Record<string, string>).media_type || ((item as unknown) as Record<string, string>).mediaType
                        const resolvedType: "movie" | "tv" = (rawType === "movie" || rawType === "tv")
                            ? rawType
                            : (rawMediaType === "movie" || rawMediaType === "tv")
                                ? rawMediaType
                                : ((item as TVShow).firstAirDate || (item as any).first_air_date || ((item as TVShow).name && !(item as Movie).title))
                                    ? "tv"
                                    : (type === "tv" ? "tv" : "movie")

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
                            type: resolvedType,
                            adult: ((item as unknown) as Record<string, boolean>).adult || false,
                            genres: item.genres || []
                        } as MovieMetadata

                        return (
                            <div
                                key={`${item.id}-${index}`}
                                className={cn(
                                    "snap-start snap-always shrink-0 h-auto aspect-[2/3] relative",
                                    "w-[114px] xs:w-[124px] sm:w-[138px] md:w-[155px] lg:w-[172px] xl:w-[185px]",
                                    "landscape:w-[130px] sm:landscape:w-[145px] md:landscape:w-[160px]"
                                )}
                            >
                                <MediaPosterCard
                                    data={dataObj}
                                    className="w-full h-full"
                                    priority={isPriorityRow && index < 6}
                                    onClick={() => {
                                        trackEvent('Clicked Media in Category', {
                                            media_title: dataObj.title,
                                            category_name: title,
                                            media_type: resolvedType,
                                            tmdb_id: item.id
                                        })
                                        if (onItemClick) {
                                            onItemClick(item)
                                        } else if (modal) {
                                            modal.openModal(item.id, resolvedType, dataObj as unknown as MediaItemDetail)
                                        }
                                    }}
                                />
                            </div>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}
