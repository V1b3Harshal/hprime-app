import React from "react"
import { Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatShortDate } from "@/lib/date-utils"

export interface EpisodeCardProps {
    episode: any
    released: boolean
    episodeThumb: string | null
    isLastWatched: boolean
    historyItem: any
    onClick: () => void
}

export function EpisodeCard({ episode, released, episodeThumb, isLastWatched, historyItem, onClick }: EpisodeCardProps) {
    return (
        <div
            onClick={onClick}
            className={cn(
                "group flex flex-col gap-3 cursor-pointer w-full h-full text-left",
                isLastWatched ? "opacity-100" : (released ? "opacity-100 hover:opacity-80 transition-opacity" : "opacity-50 cursor-not-allowed")
            )}
        >
            {/* Episode Thumbnail Wrapper with Squircle Rounded Corners */}
            <div 
                className={cn(
                    "relative w-full aspect-video shrink-0 bg-[#161616] overflow-hidden rounded-xl border-none transition-all duration-300",
                    isLastWatched && "ring-2 ring-red-650 shadow-[0_0_15px_rgba(229,9,20,0.3)]"
                )}
            >
                {episodeThumb ? (
                    <img
                        src={episodeThumb}
                        alt={episode.name || `Episode ${episode.episodeNumber}`}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                ) : (
                    <div className="absolute inset-0 bg-[#1e1e1e] flex items-center justify-center">
                        <span className="text-zinc-600 text-2xl font-bold font-sans">E{episode.episodeNumber}</span>
                    </div>
                )}

                {/* Hover Play Button Overlay */}
                {released && (
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10">
                        <div className="w-12 h-12 rounded-full bg-red-650 flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                            <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                        </div>
                    </div>
                )}

                {/* Continue Watching / Last Watched Badge */}
                {isLastWatched && (
                    <div className="absolute top-2 left-2 z-10 bg-red-650 text-white text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shadow">
                        Resume S{historyItem?.seasonNumber} E{historyItem?.episodeNumber}
                    </div>
                )}
            </div>

            {/* Episode Meta Info */}
            <div className="flex flex-col gap-1 px-0.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-red-650 font-sans tracking-wide">
                        E{episode.episodeNumber}
                    </span>
                    {episode.runtime && (
                        <span className="text-[11px] text-zinc-400 font-sans">
                            {episode.runtime}m
                        </span>
                    )}
                </div>

                <h4 className="text-sm font-bold text-white font-sans line-clamp-1 group-hover:text-red-500 transition-colors">
                    {episode.name || `Episode ${episode.episodeNumber}`}
                </h4>

                {episode.overview && (
                    <p className="text-xs text-zinc-400 font-sans line-clamp-2 leading-normal mt-0.5">
                        {episode.overview}
                    </p>
                )}

                {episode.airDate && (
                    <span className="text-[11px] text-zinc-500 font-sans mt-1">
                        {formatShortDate(episode.airDate)}
                    </span>
                )}
            </div>
        </div>
    )
}

export function EpisodeSkeletonCard() {
    return (
        <div className="w-full flex flex-col gap-2.5 select-none">
            {/* 16:9 Video Thumbnail Frame */}
            <div className="relative w-full aspect-video rounded-xl border-none bg-zinc-900/90 overflow-hidden shadow-lg flex items-center justify-center skeleton-box">
                {/* Play Button Icon Placeholder */}
                <div className="w-10 h-10 rounded-full bg-white/15 border-none skeleton-box" />
                
                {/* Episode Badge Placeholder */}
                <div className="absolute top-2.5 left-2.5 w-14 h-5 rounded-md bg-white/15 border-none skeleton-box" />
            </div>

            {/* Episode Title & Metadata Text Lines */}
            <div className="flex flex-col gap-1.5 px-1">
                <div className="w-4/5 h-4 bg-zinc-800 rounded-sm skeleton-box" />
                <div className="w-1/2 h-3 bg-zinc-800/70 rounded-sm skeleton-box" />
            </div>
        </div>
    )
}
