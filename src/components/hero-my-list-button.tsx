"use client"

import React, { useState } from "react"
import { Bookmark, Loader2 as CircleNotch } from "lucide-react"
import { useUserContent } from "@/hooks/use-user-content"
import { cn } from "@/lib/utils"
import { Button } from "@/components/atoms/button"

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
        setIsMutating(true)
        try {
            await toggleMyList({ id, type, title, posterPath })
        } finally {
            setIsMutating(false)
        }
    }

    return (
        <Button
            variant="glass"
            size="icon"
            onClick={handleToggle}
            disabled={isMutating}
            className={cn(
                "h-11 w-11 shrink-0 rounded-xl transition-colors",
                active && "bg-blue-500/25 border-blue-500/30 text-blue-400",
                className
            )}
            title={active ? "Remove from My List" : "Add to My List"}
        >
            {isMutating ? (
                <CircleNotch className="size-5 text-blue-400 animate-spin" />
            ) : active ? (
                <Bookmark className="size-5 fill-blue-400 text-blue-400 animate-in fade-in zoom-in-95 duration-150 ease-out" />
            ) : (
                <Bookmark className="size-5 text-white/90" />
            )}
        </Button>
    )
}
