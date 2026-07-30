/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react"
import { ChevronDown, RefreshCw, AlertTriangle, XCircle, PlayCircle } from "lucide-react"
import { BackButton } from "@/components/ui/back-button"
import { VideoPlayer } from "@/components/video-player"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { trackEvent } from "@/lib/analytics"

export interface MediaDetailPlayerProps {
    media: any
    mediaType: "movie" | "tv"
    isMovie: boolean
    title: string
    selectedSeason: number
    playingEpisode: any
    handleClosePlayer: () => void
    providerDropdownRef: React.RefObject<HTMLDivElement | null>
    showProviderDropdown: boolean
    setShowProviderDropdown: React.Dispatch<React.SetStateAction<boolean>>
    activeProvider: any
    availableProviders: any[]
    provider: string
    setProvider: (id: string) => void
    setRefreshKey: React.Dispatch<React.SetStateAction<number>>
    handleFixStream: () => void
    refreshKey: number
    refreshCount: number
    checking: boolean
    conflict: Record<string, any> | null
    handleTakeOver: () => void
    playerOffset: number
}

export function MediaDetailPlayer({
    media,
    mediaType,
    isMovie,
    title,
    selectedSeason,
    playingEpisode,
    handleClosePlayer,
    providerDropdownRef,
    showProviderDropdown,
    setShowProviderDropdown,
    activeProvider,
    availableProviders,
    provider,
    setProvider,
    setRefreshKey,
    handleFixStream,
    refreshKey,
    refreshCount,
    checking,
    conflict,
    handleTakeOver,
    playerOffset
}: MediaDetailPlayerProps) {
    return (
        <div className="w-full h-full flex flex-col relative bg-transparent">
            {/* Action Header: Back Button + Media Title + Provider Dropdown + Fix Stream */}
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 sm:px-6 md:px-8 bg-black/60 relative z-[100] shrink-0 border-b border-white/5">
                {/* Layer 1: Top Bar (Back Button + Media Title) */}
                <div className="flex items-center justify-between min-w-0 w-full sm:w-auto gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <BackButton 
                            onClick={handleClosePlayer} 
                            className="relative top-auto left-auto h-8 px-3 shrink-0" 
                        />
                        <div className="text-white text-xs sm:text-sm font-semibold truncate">
                            {isMovie ? title : `${title} · S${selectedSeason}E${playingEpisode?.episodeNumber || ''}`}
                        </div>
                    </div>
                </div>

                {/* Layer 2: Provider Selector + Fix Stream */}
                {!checking && !conflict && (
                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0 pt-1 sm:pt-0 border-t border-white/5 sm:border-t-0">
                        {/* Provider Dropdown */}
                        <div className="relative" ref={providerDropdownRef}>
                            <button
                                onClick={() => { 
                                    haptics.medium()
                                    setShowProviderDropdown(v => !v) 
                                }}
                                className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/5 hover:bg-white/10 text-white text-xs font-medium transition-all"
                            >
                                <activeProvider.icon className="w-3.5 h-3.5 text-white/70 shrink-0" />
                                <span>{activeProvider.label}</span>
                                <ChevronDown className={cn("w-3 h-3 text-white/40 transition-transform shrink-0", showProviderDropdown && "rotate-180")} />
                            </button>

                            {showProviderDropdown && (
                                <div className="absolute top-full left-0 sm:left-auto sm:right-0 mt-2 w-[340px] sm:w-[420px] bg-[#121214] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[110] animate-in fade-in zoom-in-95 duration-150 flex flex-col">
                                    <div className="px-4 py-2.5 border-b border-white/5 shrink-0 flex items-center justify-between">
                                        <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Select Streaming Server ({availableProviders.length})</p>
                                        <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">100% Online</span>
                                    </div>
                                    <div className="flex-1 max-h-[360px] overflow-y-auto scrollbar-thin grid grid-cols-4 gap-1.5 p-2 bg-zinc-950/40">
                                        {availableProviders.map(p => (
                                            <button
                                                key={p.id}
                                                disabled={p.disabled}
                                                onClick={() => { 
                                                    haptics.medium()
                                                    setProvider(p.id) 
                                                    setShowProviderDropdown(false) 
                                                    setRefreshKey(k => k + 1) 
                                                    trackEvent('Switched Provider', { 
                                                        previous_provider: provider, 
                                                        new_provider: p.id, 
                                                        media_title: title,
                                                        reason: 'manual',
                                                        tmdb_id: media.id,
                                                        media_type: mediaType
                                                    })
                                                }}
                                                className={cn(
                                                    "flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-center transition-all border",
                                                    provider === p.id 
                                                        ? "bg-red-500/15 border-red-500/40 text-white shadow-lg shadow-red-950/20" 
                                                        : "bg-white/[0.03] border-white/5 hover:bg-white/[0.08] hover:border-white/15 text-white/70",
                                                    p.disabled && "opacity-50 cursor-not-allowed"
                                                )}
                                            >
                                                <div className="flex items-center justify-center gap-1 w-full min-w-0">
                                                    <p.icon className={cn(
                                                        "w-3.5 h-3.5 shrink-0",
                                                        provider === p.id ? "text-red-400" : "text-white/50"
                                                    )} />
                                                    <span className="text-[11px] font-bold text-white tracking-tight truncate">{p.label}</span>
                                                </div>
                                                <span className={cn(
                                                    "text-[7.5px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider shrink-0",
                                                    provider === p.id ? "bg-red-500/30 text-red-200" :
                                                    p.id === 'peachify' ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/20" :
                                                    "bg-white/10 text-white/60"
                                                )}>{p.badge}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Fix Stream Button */}
                        <div className="relative">
                            <button
                                onClick={handleFixStream}
                                className="flex items-center gap-1.5 px-3 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-xs font-medium transition-all"
                                title="Force reload stream to bypass buffering"
                            >
                                <RefreshCw className={cn("w-3.5 h-3.5", refreshKey > 0 && "text-emerald-400 animate-spin")} />
                                <span>Fix Stream</span>
                                {refreshCount > 0 && (
                                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-white/10 text-[9px] text-white/60 font-bold">
                                        {refreshCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Player Main Area */}
            <div className="w-full flex-1 bg-black relative flex items-center justify-center overflow-hidden p-4 sm:p-6 md:p-8">
                {checking ? (
                    <div className="flex flex-col items-center gap-3">
                        <RefreshCw className="w-7 h-7 text-white/20 animate-spin" />
                        <div className="text-white/30 text-xs font-medium uppercase tracking-widest">Verifying Session...</div>
                    </div>
                ) : conflict ? (
                    <div className="flex flex-col items-center gap-5 max-w-sm text-center p-6">
                        <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                            <AlertTriangle className="w-7 h-7 text-amber-500" />
                        </div>
                        <div className="space-y-1.5">
                            <h3 className="text-lg font-bold text-white">Concurrent Stream Detected</h3>
                            <p className="text-white/40 text-sm">
                                Active on another device:<br />
                                <span className="text-amber-400 font-mono text-xs">{(conflict.device as string) || 'Unknown Device'}</span>
                            </p>
                        </div>
                        <div className="flex items-center gap-3 w-full">
                            <button
                                onClick={handleClosePlayer}
                                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/60 text-sm font-medium transition-colors flex items-center justify-center gap-2"
                            >
                                <XCircle className="w-4 h-4" />
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    haptics.success()
                                    handleTakeOver()
                                }}
                                className="flex-1 py-2.5 rounded-xl bg-white text-black hover:bg-white/90 text-sm font-bold transition-all flex items-center justify-center gap-2"
                            >
                                <PlayCircle className="w-4 h-4" />
                                Play Here
                            </button>
                        </div>
                    </div>
                ) : (
                    <div 
                        className="w-full aspect-video relative flex items-center justify-center"
                        style={{
                            maxWidth: `min(100%, calc((100dvh - ${playerOffset}px) * 16 / 9))`
                        }}
                    >
                        <VideoPlayer
                            tmdbId={media.id}
                            type={mediaType as 'movie' | 'tv'}
                            season={isMovie ? undefined : selectedSeason}
                            episode={isMovie ? undefined : (playingEpisode?.episodeNumber || 1)}
                            provider={provider}
                            refreshKey={refreshKey}
                        />
                    </div>
                )}
            </div>
        </div>
    )
}
