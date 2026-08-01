"use client"

import React, { useState } from "react"
import { Bookmark, Loader2 as CircleNotch } from "lucide-react"
import { useUserContent } from "@/hooks/use-user-content"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { BlueprintFrame } from "@/components/ui/decor-icon"

interface HeroMyListButtonProps {
    id: string | number
    type: "movie" | "tv"
    title: string
    posterPath?: string
    className?: string
}

export function HeroMyListButton({ id, type, title, posterPath, className }: HeroMyListButtonProps) {
    const { isInMyList, toggleMyList } = useUserContent()
    const [isMutating, setIsMutating] = useState(false)
    
    const active = isInMyList(id)

    const handleToggle = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        active ? haptics.light() : haptics.success()
        setIsMutating(true)
        try {
            await toggleMyList({ id, type, title, posterPath })
        } finally {
            setIsMutating(false)
        }
    }

    return (
        <BlueprintFrame offsetPx={14} linesColor="bg-blue-500/40" className={className}>
            <button
                type="button"
                onClick={handleToggle}
                disabled={isMutating}
                className={cn(
                    "relative z-10 h-11 w-11 flex items-center justify-center bg-blue-950/30 text-blue-300 cursor-pointer rounded-none outline-none select-none overflow-hidden active:scale-95 transition-transform duration-150 ease-out active:opacity-90"
                )}
                title={active ? "Remove from My List" : "Add to My List"}
            >
                {/* Subtle static Electric Cyan glow */}
                <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-14 rounded-full bg-cyan-500/15 blur-xl" />

                {isMutating ? (
                    <CircleNotch className="size-5 text-blue-400 animate-spin opacity-60" />
                ) : active ? (
                    <Bookmark className="size-5 fill-blue-500 text-blue-400 animate-in zoom-in-75 duration-200" />
                ) : (
                    <Bookmark className="size-5 text-blue-300/80" />
                )}
                <span className="sr-only">Bookmark</span>
            </button>
        </BlueprintFrame>
    )
}
