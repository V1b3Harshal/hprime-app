"use client"

import React, { useState } from "react"
import { Bookmark, Loader2 as CircleNotch } from "lucide-react"
import { useUserContent } from "@/hooks/use-user-content"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"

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
        <AppleSquirclePanel
            radius={14}
            bgColor={active ? "rgba(59, 130, 246, 0.25)" : "rgba(255, 255, 255, 0.1)"}
            strokeWidth={0}
            className={cn(
                "h-11 w-11 flex items-center justify-center backdrop-blur-md text-white cursor-pointer select-none transition-transform duration-100 ease-out hover:bg-white/20 active:scale-[0.95] shadow-md shrink-0",
                active && "text-blue-400",
                className
            )}
        >
            <button
                type="button"
                onClick={handleToggle}
                disabled={isMutating}
                className="w-full h-full flex items-center justify-center cursor-pointer"
                title={active ? "Remove from My List" : "Add to My List"}
            >
                {isMutating ? (
                    <CircleNotch className="size-5 text-blue-400 animate-spin" />
                ) : active ? (
                    <Bookmark className="size-5 fill-blue-400 text-blue-400 animate-in zoom-in-75 duration-200" />
                ) : (
                    <Bookmark className="size-5 text-white/90" />
                )}
                <span className="sr-only">Bookmark</span>
            </button>
        </AppleSquirclePanel>
    )
}
