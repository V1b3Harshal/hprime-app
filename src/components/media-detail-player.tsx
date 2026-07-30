/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, RefreshCw, AlertTriangle, XCircle, PlayCircle } from "lucide-react"
import { VideoPlayer } from "@/components/video-player"
import { BackButton } from "@/components/ui/back-button"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { StatusBar } from "@capacitor/status-bar"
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
}: MediaDetailPlayerProps) {
    const [showOverlay, setShowOverlay] = useState(true)
    const hideTimerRef = useRef<NodeJS.Timeout | null>(null)

    // Force Native Android 180° Sensor-Landscape orientation & system UI defaults
    useEffect(() => {
        ScreenOrientation.lock({ orientation: "sensor-landscape" as any }).catch(() => {
            ScreenOrientation.lock({ orientation: "landscape" }).catch(() => {
                if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                    (window.screen.orientation as any).lock("landscape").catch(() => {})
                }
            })
        })

        return () => {
            ScreenOrientation.unlock().catch(() => {})

            if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                try {
                    window.screen.orientation.unlock()
                } catch {}
            }

            StatusBar.show().catch(() => {})

            if (typeof window !== "undefined" && (window as any).AndroidNativeUI?.setImmersiveMode) {
                (window as any).AndroidNativeUI.setImmersiveMode(false)
            }

            if (typeof document !== "undefined" && document.fullscreenElement) {
                document.exitFullscreen().catch(() => {})
            }
        }
    }, [])

    // Synchronize Android System Bars (Top Notification Bar & Bottom Navigation Bar) with Header Overlay state
    useEffect(() => {
        if (showOverlay) {
            StatusBar.show().catch(() => {})
            if (typeof window !== "undefined" && (window as any).AndroidNativeUI?.setImmersiveMode) {
                (window as any).AndroidNativeUI.setImmersiveMode(false)
            }
            if (typeof document !== "undefined" && document.exitFullscreen && document.fullscreenElement) {
                document.exitFullscreen().catch(() => {})
            }
        } else {
            StatusBar.hide().catch(() => {})
            if (typeof window !== "undefined" && (window as any).AndroidNativeUI?.setImmersiveMode) {
                (window as any).AndroidNativeUI.setImmersiveMode(true)
            }
            if (typeof document !== "undefined" && document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {})
            }
        }
    }, [showOverlay])

    // Extended timer stay duration to 6.5s
    const resetHideTimer = useCallback(() => {
        setShowOverlay(true)
        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current)
        }
        hideTimerRef.current = setTimeout(() => {
            if (!showProviderDropdown) {
                setShowOverlay(false)
            }
        }, 6500)
    }, [showProviderDropdown])

    // Touch ALWAYS keeps header & iframe options active together (no race condition toggling off while using!)
    const handleUserInteraction = useCallback(() => {
        setShowOverlay(true)
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
        hideTimerRef.current = setTimeout(() => {
            if (!showProviderDropdown) {
                setShowOverlay(false)
            }
        }, 6500)
    }, [showProviderDropdown])

    const toggleBackdropClick = useCallback(() => {
        setShowOverlay((prev) => {
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
            const next = !prev
            if (next) {
                hideTimerRef.current = setTimeout(() => {
                    if (!showProviderDropdown) {
                        setShowOverlay(false)
                    }
                }, 6500)
            }
            return next
        })
    }, [showProviderDropdown])

    useEffect(() => {
        resetHideTimer()

        const handleTouchOrInteract = () => {
            handleUserInteraction()
        }

        window.addEventListener("native-screen-touch", handleTouchOrInteract)
        window.addEventListener("hprime-player-interact", handleTouchOrInteract)

        return () => {
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
            window.removeEventListener("native-screen-touch", handleTouchOrInteract)
            window.removeEventListener("hprime-player-interact", handleTouchOrInteract)
        }
    }, [resetHideTimer, handleUserInteraction])

    if (typeof document === "undefined") return null

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] w-screen h-screen bg-black overflow-hidden flex items-center justify-center select-none m-0 p-0 cursor-pointer"
            onClick={(e) => {
                if ((e.target as HTMLElement).closest(".pointer-events-auto")) return
                toggleBackdropClick()
            }}
        >
            {/* 100% Full-Bleed Video iFrame Container (Zero Padding / Full Screen Fit) */}
            <div className="absolute inset-0 w-full h-full w-[100vw] h-[100vh] z-0 flex items-center justify-center p-0 m-0 overflow-hidden">
                {checking ? (
                    <div className="flex flex-col items-center gap-3 z-10">
                        <RefreshCw className="w-8 h-8 text-red-500 animate-spin" />
                        <div className="text-white/40 text-xs font-semibold uppercase tracking-widest">Verifying Stream...</div>
                    </div>
                ) : conflict ? (
                    <div className="flex flex-col items-center gap-5 max-w-sm text-center p-6 bg-zinc-950/90 backdrop-blur-xl border border-white/10 rounded-2xl z-10 shadow-2xl">
                        <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                            <AlertTriangle className="w-7 h-7 text-amber-500" />
                        </div>
                        <div className="space-y-1.5">
                            <h3 className="text-lg font-bold text-white">Concurrent Stream Detected</h3>
                            <p className="text-white/40 text-sm">
                                Active on another device:<br />
                                <span className="text-amber-400 font-mono text-xs">{(conflict.device as string) || "Unknown Device"}</span>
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
                    <VideoPlayer
                        tmdbId={media.id}
                        type={mediaType as "movie" | "tv"}
                        season={isMovie ? undefined : selectedSeason}
                        episode={isMovie ? undefined : (playingEpisode?.episodeNumber || 1)}
                        provider={provider}
                        refreshKey={refreshKey}
                    />
                )}
            </div>

            {/* Hero Header Style Floating Action Pills (Top Center) */}
            {!checking && !conflict && (
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 z-20 pointer-events-none transition-all duration-300 ease-out pt-[max(16px,env(safe-area-inset-top,0px))] pb-3 px-12 sm:px-20 flex items-center justify-center bg-gradient-to-b from-black/90 via-black/40 to-transparent",
                        showOverlay || showProviderDropdown ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"
                    )}
                >
                    {/* Floating Controls Bar (No Outer Box - Clean Crossing Lines) */}
                    <div className="pointer-events-auto flex items-center gap-3">
                        {/* 1. Floating Hero Back Button */}
                        <BackButton
                            onClick={() => handleClosePlayer()}
                            className="relative top-auto left-auto h-8 px-3.5 bg-black/75 hover:bg-white/15 backdrop-blur-2xl border border-white/20 text-white rounded-full transition-all text-xs font-bold shadow-xl hover:scale-105 active:scale-95"
                        />

                        {/* Subtle Vertical Divider Line */}
                        <div className="h-5 w-px bg-white/20 shadow-sm" />

                        {/* 2. Floating Hero Provider Selector Button */}
                        <div className="relative" ref={providerDropdownRef}>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation()
                                    haptics.medium()
                                    setShowProviderDropdown((v) => !v)
                                    resetHideTimer()
                                }}
                                className="flex items-center gap-2 h-8 px-4 rounded-full bg-black/75 hover:bg-white/15 backdrop-blur-2xl border border-white/20 text-white text-xs font-bold transition-all shadow-xl hover:scale-105 active:scale-95"
                            >
                                <activeProvider.icon className="w-4 h-4 text-red-400 shrink-0" />
                                <span className="font-bold text-[12px] tracking-tight">{activeProvider.label}</span>
                                <ChevronDown className={cn("w-3.5 h-3.5 text-white/60 transition-transform shrink-0", showProviderDropdown && "rotate-180")} />
                            </button>

                            {/* 3-Column Grid Provider Selector Modal (Easy to click, 3 lined providers, zero scrolling!) */}
                            {showProviderDropdown && (
                                <div
                                    className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-[340px] sm:w-[420px] bg-[#121214]/95 backdrop-blur-3xl border border-white/20 rounded-2xl shadow-2xl overflow-hidden z-[110] animate-in fade-in zoom-in-95 duration-150 p-3"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="px-2 pb-2 mb-2.5 border-b border-white/10 flex items-center justify-between">
                                        <span className="text-[10px] text-white/50 uppercase tracking-widest font-black">Select Server</span>
                                        <span className="text-[10px] text-red-400 font-mono font-bold">{availableProviders.length} Servers</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        {availableProviders.map((p) => (
                                            <button
                                                key={p.id}
                                                disabled={p.disabled}
                                                onClick={() => {
                                                    haptics.medium()
                                                    setProvider(p.id)
                                                    setShowProviderDropdown(false)
                                                    setRefreshKey((k) => k + 1)
                                                    resetHideTimer()
                                                    trackEvent("Switched Provider", {
                                                        previous_provider: provider,
                                                        new_provider: p.id,
                                                        media_title: media?.title || media?.name || "Media",
                                                        reason: "manual",
                                                        tmdb_id: media?.id,
                                                        media_type: mediaType,
                                                    })
                                                }}
                                                className={cn(
                                                    "flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl text-center transition-all border text-xs font-semibold h-[64px]",
                                                    provider === p.id
                                                        ? "bg-red-500/25 border-red-500/70 text-white font-extrabold shadow-lg shadow-red-500/10 scale-105"
                                                        : "bg-white/[0.04] border-white/10 hover:bg-white/15 text-white/80 hover:scale-102",
                                                    p.disabled && "opacity-40 cursor-not-allowed"
                                                )}
                                            >
                                                <p.icon className={cn("w-4 h-4 shrink-0", provider === p.id ? "text-red-400" : "text-white/60")} />
                                                <span className="truncate text-[10px] w-full">{p.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Subtle Vertical Divider Line */}
                        <div className="h-5 w-px bg-white/20 shadow-sm" />

                        {/* 3. Floating Hero Fix Stream Button */}
                        <button
                            onClick={(e) => {
                                e.stopPropagation()
                                haptics.medium()
                                handleFixStream()
                                resetHideTimer()
                            }}
                            className="w-8 h-8 rounded-full bg-black/75 hover:bg-white/15 backdrop-blur-2xl border border-white/20 flex items-center justify-center text-white transition-all shadow-xl hover:scale-105 active:scale-95 relative"
                            title="Fix Stream"
                        >
                            <RefreshCw className={cn("w-3.5 h-3.5", refreshKey > 0 && "text-emerald-400 animate-spin")} />
                            {refreshCount > 0 && (
                                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-[8px] text-white font-black flex items-center justify-center">
                                    {refreshCount}
                                </span>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>,
        document.body
    )
}
