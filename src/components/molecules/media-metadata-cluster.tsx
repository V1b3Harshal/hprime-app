"use client"

import * as React from "react"
import { Badge } from "@/components/atoms/badge"
import { cn } from "@/lib/utils"

export interface MediaMetadataClusterProps {
    year?: string | number | null
    rating?: string | number | null
    quality?: string
    isLive?: boolean
    className?: string
}

export function MediaMetadataCluster({
    year,
    rating,
    quality = "4K HDR",
    isLive = false,
    className,
}: MediaMetadataClusterProps) {
    return (
        <div className={cn("flex flex-row items-center gap-2 select-none", className)}>
            {isLive && (
                <Badge variant="live" size="md">
                    LIVE
                </Badge>
            )}

            {year && (
                <Badge variant="glass" size="md" className="font-mono">
                    {year}
                </Badge>
            )}

            {rating && (
                <Badge variant="rating" size="md">
                    <svg className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" viewBox="0 0 24 24">
                        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                    </svg>
                    <span>{rating}</span>
                </Badge>
            )}

            {quality && (
                <Badge variant="quality" size="md">
                    {quality}
                </Badge>
            )}
        </div>
    )
}
