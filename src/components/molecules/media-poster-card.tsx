"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { getTmdbImage } from "@/lib/image-utils"
import { MovieMetadata } from "@/types/movie"
import { Badge } from "@/components/atoms/badge"

export interface MediaPosterCardProps {
    data: MovieMetadata
    className?: string
    onClick?: () => void
    priority?: boolean
    aspectRatio?: string
    isActive?: boolean
    showTypeBadge?: boolean
    type?: string
}

/**
 * MediaPosterCard Molecule — Swiggy/Blinkit tactile 2:3 movie/show squircle card.
 * Elevated shadow, 1px border highlight, rating/type badge, and touch-down scale physics.
 */
export function MediaPosterCard({
    data,
    className,
    onClick,
    priority = false,
    aspectRatio = "2/3",
    isActive = false,
    showTypeBadge = false,
    type,
}: MediaPosterCardProps) {
    const [imgLoaded, setImgLoaded] = React.useState(false)
    const [imgError, setImgError] = React.useState(false)

    const title = data.title || data.originalTitle || "Untitled"
    const rawData = data as unknown as Record<string, unknown> | undefined
    const posterPath = data.posterPath || (rawData?.poster_path as string) || data.backdropPath || (rawData?.backdrop_path as string)
    const cleanPosterPath = posterPath ? (posterPath.startsWith('/') ? posterPath : `/${posterPath}`) : ""

    const posterUrl = React.useMemo(() => {
        if (!cleanPosterPath) return null
        if (cleanPosterPath.startsWith("http")) return cleanPosterPath
        return getTmdbImage(cleanPosterPath, "w342")
    }, [cleanPosterPath])

    const mediaType = type || data.type || (rawData?.media_type as string) || "movie"

    const handleClick = () => {
        haptics.light()
        onClick?.()
    }

    return (
        <div
            onClick={handleClick}
            style={{ aspectRatio }}
            className={cn(
                "group/card relative w-full cursor-pointer select-none",
                "rounded-[18px] bg-[#141418] border border-white/[0.08]",
                "overflow-hidden transform-gpu transition-[transform,border-color,box-shadow] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] will-change-transform",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:border-white/[0.20] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-xl [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-black/60",
                "active:scale-[0.96]",
                isActive && "ring-2 ring-red-600 ring-offset-2 ring-offset-black",
                className
            )}
        >
            {/* Poster Image */}
            {posterUrl && !imgError ? (
                <img
                    src={posterUrl}
                    alt={title}
                    loading={priority ? "eager" : "lazy"}
                    decoding="async"
                    onLoad={() => setImgLoaded(true)}
                    onError={() => setImgError(true)}
                    className={cn(
                        "w-full h-full object-cover object-center select-none pointer-events-none transition-[opacity,transform] duration-150 ease-out",
                        imgLoaded ? "opacity-100 scale-100" : "opacity-0 scale-105",
                        "[@media(hover:hover)_and_(pointer:fine)]:group-hover/card:scale-105"
                    )}
                />
            ) : (
                // Fallback Thumbnail
                <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-[#18181f] to-[#121216]">
                    <span className="text-white/40 text-xs font-bold line-clamp-3">
                        {title}
                    </span>
                </div>
            )}

            {/* Type Badge Overlay */}
            {showTypeBadge && mediaType && (
                <div className="absolute top-2.5 left-2.5 z-20">
                    <Badge variant="glass" size="sm" className="uppercase font-black text-[9px] px-1.5 py-0.5">
                        {mediaType}
                    </Badge>
                </div>
            )}
        </div>
    )
}
