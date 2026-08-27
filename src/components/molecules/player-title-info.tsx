"use client"

import React from "react"
import { cn } from "@/lib/utils"

export interface PlayerTitleInfoProps {
  title: string
  isMovie?: boolean
  season?: number
  episode?: number
  episodeName?: string
  className?: string
}

/**
 * PlayerTitleInfo — Molecule for Top Bar Media Metadata Display
 */
export const PlayerTitleInfo: React.FC<PlayerTitleInfoProps> = ({
  title,
  isMovie = false,
  season,
  episode,
  episodeName,
  className,
}) => {
  return (
    <div className={cn("hidden sm:flex flex-col select-none", className)}>
      <span className="text-white text-xs font-bold max-w-[240px] md:max-w-[320px] truncate drop-shadow">
        {title}
      </span>
      {!isMovie && season !== undefined && episode !== undefined && (
        <span className="text-white/60 text-[10px] font-medium truncate drop-shadow mt-0.5">
          S{season}:E{episode} • {episodeName || "Episode"}
        </span>
      )}
    </div>
  )
}
