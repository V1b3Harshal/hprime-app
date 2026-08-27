"use client"

import { memo } from "react"
import { MovieMetadata } from "@/types/movie"
import { useMediaModal } from "@/components/media-modal-provider"
import { useKillSwitch } from "@/hooks/use-kill-switch"
import { MediaPosterCard } from "@/components/molecules/media-poster-card"
import { cn } from "@/lib/utils"

export interface MediaCardProps {
    data?: MovieMetadata
    className?: string
    onClick?: () => void
    showTypeBadge?: boolean
    priority?: boolean
    isLoading?: boolean
    aspectRatio?: string
    isActive?: boolean
}

/**
 * MediaCard — High-level container composing the presentational MediaPosterCard molecule.
 */
export const MediaCard = memo(function MediaCard({
    data,
    className,
    onClick,
    showTypeBadge = false,
    priority = false,
    isLoading = false,
    aspectRatio = "2/3",
    isActive = false,
}: MediaCardProps) {
    const modal = useMediaModal()
    const { isBanned } = useKillSwitch()

    if (isLoading) {
        return (
            <div
                className={cn(
                    "w-full aspect-[2/3] bg-zinc-900 animate-pulse relative overflow-hidden rounded-2xl border border-white/5",
                    className
                )}
            />
        )
    }

    if (!data) return null

    const rawData = data as unknown as Record<string, unknown> | undefined
    const type = data.type || (rawData?.media_type as string) || "movie"

    const handleClick = () => {
        if (onClick) {
            onClick()
            return
        }
        if (isBanned(data.id)) return
        modal.openModal(data.id, type as any)
    }

    return (
        <MediaPosterCard
            data={data}
            type={type}
            className={className}
            priority={priority}
            aspectRatio={aspectRatio}
            isActive={isActive}
            showTypeBadge={showTypeBadge}
            onClick={handleClick}
        />
    )
})
