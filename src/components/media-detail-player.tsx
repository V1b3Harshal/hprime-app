/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, RefreshCw, AlertTriangle, XCircle, PlayCircle, X, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react"
import { VideoPlayer } from "@/components/video-player"
import { BackButton } from "@/components/ui/back-button"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { StatusBar, Style } from "@capacitor/status-bar"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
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
    onNextEpisode?: () => void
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
    isClosing?: boolean
}

export function MediaDetailPlayer({
    media,
    mediaType,
    isMovie,
    title,
    selectedSeason,
    playingEpisode,
    handleClosePlayer,
    onNextEpisode,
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
    isClosing = false,
}: MediaDetailPlayerProps) {
    const [showOverlay, setShowOverlay] = useState(true)
    const [seekFeedback, setSeekFeedback] = useState<{ side: "left" | "right"; seconds: number } | null>(null)
    const [showBingeCard, setShowBingeCard] = useState(false)
    const [bingeCountdown, setBingeCountdown] = useState(5)
    const [isMounted, setIsMounted] = useState(false)
    const [isMuted, setIsMuted] = useState(false)
    const hideTimerRef = useRef<NodeJS.Timeout | null>(null)
    const seekTimerRef = useRef<NodeJS.Timeout | null>(null)
    const bingeTimerRef = useRef<NodeJS.Timeout | null>(null)
    const lastTapTimeRef = useRef<number>(0)
    const lastTapXRef = useRef<number>(0)
    const bingeDismissedRef = useRef(false)

    useEffect(() => {
        const timer = setTimeout(() => setIsMounted(true), 25)
        return () => clearTimeout(timer)
    }, [])

    // Force Native Android 180° Sensor-Landscape orientation & transparent status bar defaults
    useEffect(() => {
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {})

        ScreenOrientation.lock({ orientation: "sensor-landscape" as any }).catch(() => {
            ScreenOrientation.lock({ orientation: "landscape" }).catch(() => {
                if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                    (window.screen.orientation as any).lock("landscape").catch(() => {})
                }
            })
        })

        return () => {
            ScreenOrientation.lock({ orientation: "portrait" }).catch(() => {
                ScreenOrientation.unlock().catch(() => {})
            })

            if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                try {
                    (window.screen.orientation as any).lock("portrait").catch(() => {
                        window.screen.orientation.unlock()
                    })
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

    // Native OS Media Session API (Android Lockscreen, Notification Shade & Bluetooth Earbud Controls)
    useEffect(() => {
        if (typeof window === "undefined" || !("mediaSession" in navigator)) return

        const posterUrl = media?.posterPath 
            ? (media.posterPath.startsWith('http') ? media.posterPath : `https://image.tmdb.org/t/p/w500${media.posterPath.startsWith('/') ? media.posterPath : '/' + media.posterPath}`)
            : "https://hprime.xyz/logo.png"

        const backdropUrl = media?.backdropPath
            ? (media.backdropPath.startsWith('http') ? media.backdropPath : `https://image.tmdb.org/t/p/w1280${media.backdropPath.startsWith('/') ? media.backdropPath : '/' + media.backdropPath}`)
            : posterUrl

        const episodeTitle = playingEpisode?.name ? `S${selectedSeason} E${playingEpisode.episode_number}: ${playingEpisode.name}` : undefined
        const subTitle = isMovie 
            ? (media?.tagline || "HPrime Cinema") 
            : (episodeTitle || `Season ${selectedSeason} Episode ${playingEpisode?.episode_number || 1}`)

        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: title || "HPrime Video",
                artist: subTitle,
                album: "HPrime",
                artwork: [
                    { src: posterUrl, sizes: "512x512", type: "image/png" },
                    { src: backdropUrl, sizes: "1280x720", type: "image/png" },
                ],
            })

            navigator.mediaSession.setActionHandler("play", () => {
                const iframe = document.querySelector("iframe")
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage({ type: "play" }, "*")
                }
            })

            navigator.mediaSession.setActionHandler("pause", () => {
                const iframe = document.querySelector("iframe")
                if (iframe?.contentWindow) {
                    iframe.contentWindow.postMessage({ type: "pause" }, "*")
                }
            })

            if (onNextEpisode) {
                navigator.mediaSession.setActionHandler("nexttrack", () => {
                    onNextEpisode()
                })
            }
        } catch (e) {
            console.warn("[MediaSession] Failed to set native OS metadata:", e)
        }

        return () => {
            if (typeof window !== "undefined" && "mediaSession" in navigator) {
                try {
                    navigator.mediaSession.metadata = null
                    navigator.mediaSession.setActionHandler("play", null)
                    navigator.mediaSession.setActionHandler("pause", null)
                    navigator.mediaSession.setActionHandler("nexttrack", null)
                } catch {}
            }
        }
    }, [media, title, isMovie, selectedSeason, playingEpisode, onNextEpisode])

    // Synchronize Android System Bars with Header Overlay state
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

    // Tap-to-Toggle (Show / Hide) Gesture Handler
    const toggleOverlay = useCallback(() => {
        if (showProviderDropdown) {
            setShowProviderDropdown(false)
            resetHideTimer()
            return
        }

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
    }, [showProviderDropdown, resetHideTimer])

    // Double-Tap 10s Rewind & Fast-Forward Gesture Handler
    const handleGestureTouch = useCallback((clientX: number) => {
        const width = typeof window !== "undefined" ? window.innerWidth : 800
        const now = Date.now()
        const timeDiff = now - lastTapTimeRef.current
        const isDoubleTap = timeDiff < 350 && Math.abs(clientX - lastTapXRef.current) < 140

        lastTapTimeRef.current = now
        lastTapXRef.current = clientX

        if (isDoubleTap) {
            haptics.medium()

            if (clientX < width * 0.38) {
                setSeekFeedback(prev => {
                    const currentSec = prev?.side === "left" ? prev.seconds + 10 : 10
                    return { side: "left", seconds: currentSec }
                })

                if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("hprime-seek-delta", { detail: { delta: -10 } }))
                }
            } else if (clientX > width * 0.62) {
                setSeekFeedback(prev => {
                    const currentSec = prev?.side === "right" ? prev.seconds + 10 : 10
                    return { side: "right", seconds: currentSec }
                })

                if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("hprime-seek-delta", { detail: { delta: 10 } }))
                }
            } else {
                toggleOverlay()
            }

            if (seekTimerRef.current) clearTimeout(seekTimerRef.current)
            seekTimerRef.current = setTimeout(() => {
                setSeekFeedback(null)
            }, 800)

            return
        }

        toggleOverlay()
    }, [toggleOverlay])

    useEffect(() => {
        resetHideTimer()

        let lastEventTime = 0
        const handleNativeTouch = (e: Event) => {
            const now = Date.now()
            if (now - lastEventTime < 100) return
            lastEventTime = now

            const customEvt = e as CustomEvent
            const clientX = customEvt.detail?.x || (typeof window !== "undefined" ? window.innerWidth / 2 : 400)
            handleGestureTouch(clientX)
        }

        window.addEventListener("native-screen-touch", handleNativeTouch)
        window.addEventListener("hprime-player-interact", handleNativeTouch)

        return () => {
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
            if (seekTimerRef.current) clearTimeout(seekTimerRef.current)
            window.removeEventListener("native-screen-touch", handleNativeTouch)
            window.removeEventListener("hprime-player-interact", handleNativeTouch)
        }
    }, [resetHideTimer, handleGestureTouch])

    // Listen for watch progress for Auto-Next Binge Card trigger
    useEffect(() => {
        if (isMovie || !onNextEpisode) return

        const handleProgressUpdate = (e: Event) => {
            const customEvt = e as CustomEvent
            const { completionPercentage, duration, progress } = customEvt.detail || {}
            
            if (bingeDismissedRef.current) return

            const isNearEnd = (completionPercentage && completionPercentage >= 90) || (duration > 0 && progress > 0 && duration - progress <= 45)
            
            if (isNearEnd && !showBingeCard) {
                setShowBingeCard(true)
                setBingeCountdown(5)
            }
        }

        window.addEventListener("watch-progress-updated", handleProgressUpdate)
        return () => window.removeEventListener("watch-progress-updated", handleProgressUpdate)
    }, [isMovie, onNextEpisode, showBingeCard])

    // Auto-Next 5-second countdown timer
    useEffect(() => {
        if (!showBingeCard) return

        if (bingeCountdown > 0) {
            bingeTimerRef.current = setTimeout(() => {
                setBingeCountdown(c => c - 1)
            }, 1000)
        } else if (bingeCountdown === 0) {
            haptics.success()
            setShowBingeCard(false)
            if (onNextEpisode) {
                onNextEpisode()
            }
        }

        return () => {
            if (bingeTimerRef.current) clearTimeout(bingeTimerRef.current)
        }
    }, [showBingeCard, bingeCountdown, onNextEpisode])

    if (typeof document === "undefined") return null

    return createPortal(
        <div
            className={cn(
                "fixed inset-0 z-[99999] w-screen h-screen bg-black overflow-hidden flex items-center justify-center select-none m-0 p-0 cursor-pointer transition-opacity duration-200 ease-out will-change-transform transform-gpu",
                isMounted && !isClosing ? "opacity-100" : "opacity-0 pointer-events-none"
            )}
            onClick={(e) => {
                if ((e.target as HTMLElement).closest(".pointer-events-auto")) return
                handleGestureTouch(e.clientX)
            }}
        >
            {/* 100% Full-Bleed Video iFrame Container */}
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

            {/* Double-Tap Rewind (-10s) Apple Squircle Ripple Indicator (Left Side) */}
            {seekFeedback?.side === "left" && (
                <div className="absolute left-10 top-1/2 -translate-y-1/2 z-30 pointer-events-none animate-in fade-in zoom-in-75 duration-150">
                    <AppleSquirclePanel
                        radius={24}
                        bgColor="rgba(10,10,12,0.92)"
                        strokeWidth={0}
                        className="px-6 py-4 flex flex-col items-center justify-center gap-1.5 backdrop-blur-3xl text-white shadow-2xl scale-110"
                    >
                        <div className="flex items-center gap-1 text-red-500 animate-pulse">
                            <RotateCcw className="w-7 h-7 stroke-[2.5]" />
                        </div>
                        <span className="text-xs font-black tracking-wider text-white uppercase font-mono">-{seekFeedback.seconds}s</span>
                    </AppleSquirclePanel>
                </div>
            )}

            {/* Double-Tap Fast-Forward (+10s) Apple Squircle Ripple Indicator (Right Side) */}
            {seekFeedback?.side === "right" && (
                <div className="absolute right-10 top-1/2 -translate-y-1/2 z-30 pointer-events-none animate-in fade-in zoom-in-75 duration-150">
                    <AppleSquirclePanel
                        radius={24}
                        bgColor="rgba(10,10,12,0.92)"
                        strokeWidth={0}
                        className="px-6 py-4 flex flex-col items-center justify-center gap-1.5 backdrop-blur-3xl text-white shadow-2xl scale-110"
                    >
                        <div className="flex items-center gap-1 text-red-500 animate-pulse">
                            <RotateCw className="w-7 h-7 stroke-[2.5]" />
                        </div>
                        <span className="text-xs font-black tracking-wider text-white uppercase font-mono">+{seekFeedback.seconds}s</span>
                    </AppleSquirclePanel>
                </div>
            )}

            {/* Auto-Next Episode Floating Apple Squircle Binge Card (Bottom-Right) */}
            {showBingeCard && !isMovie && onNextEpisode && (
                <div className="fixed bottom-6 right-6 z-[220] pointer-events-auto animate-in fade-in slide-in-from-bottom-5 duration-200">
                    <AppleSquirclePanel
                        radius={22}
                        bgColor="rgba(10,10,12,0.94)"
                        strokeWidth={0}
                        className="p-4 w-[280px] sm:w-[320px] backdrop-blur-3xl text-white shadow-2xl flex flex-col gap-3"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                <span className="text-[10px] text-white/50 uppercase tracking-widest font-black">Up Next</span>
                            </div>
                            <button
                                onClick={() => {
                                    haptics.light()
                                    bingeDismissedRef.current = true
                                    setShowBingeCard(false)
                                }}
                                className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-white/60 hover:text-white flex items-center justify-center text-xs transition-all"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>

                        <div className="space-y-1">
                            <h4 className="text-xs font-bold text-white truncate">Episode {(playingEpisode?.episodeNumber || 1) + 1}</h4>
                            <p className="text-[11px] text-white/60 truncate font-mono">Next Episode in {bingeCountdown}s...</p>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <AppleSquirclePanel
                                radius={12}
                                bgColor="#dc2626"
                                strokeWidth={0}
                                className="flex-1 h-9 transition-all hover:bg-red-700 active:scale-95 shadow-lg shadow-red-600/30 cursor-pointer"
                            >
                                <button
                                    onClick={() => {
                                        haptics.success()
                                        setShowBingeCard(false)
                                        onNextEpisode()
                                    }}
                                    className="w-full h-full flex items-center justify-center gap-2 text-xs font-black text-white"
                                >
                                    <PlayCircle className="w-4 h-4 fill-white text-red-600" />
                                    Play Now
                                </button>
                            </AppleSquirclePanel>
                        </div>
                    </AppleSquirclePanel>
                </div>
            )}

            {/* Apple Squircle Borderless Floating Controls (Top Center) */}
            {!checking && !conflict && (
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 z-20 pointer-events-none transition-all duration-300 ease-out pt-[max(14px,env(safe-area-inset-top,0px))] pb-3 px-8 sm:px-16 flex items-center justify-center bg-gradient-to-b from-black/90 via-black/40 to-transparent",
                        showOverlay || showProviderDropdown ? "opacity-100 translate-y-0 scale-100" : "opacity-0 -translate-y-4 scale-95 pointer-events-none"
                    )}
                >
                    {/* Floating Controls Row */}
                    <div className="pointer-events-auto flex items-center gap-2.5">
                        {/* 1. Borderless Apple Squircle Back Button */}
                        <AppleSquirclePanel
                            radius={16}
                            bgColor="rgba(12,12,14,0.9)"
                            strokeWidth={0}
                            className="h-8 px-3.5 flex items-center justify-center backdrop-blur-2xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer"
                        >
                            <BackButton
                                onClick={() => handleClosePlayer()}
                                className="relative top-auto left-auto h-full px-0 bg-transparent hover:bg-transparent border-none text-white text-xs font-bold shadow-none"
                            />
                        </AppleSquirclePanel>

                        {/* 2. Borderless Apple Squircle Provider Selector Button */}
                        <div className="relative" ref={providerDropdownRef}>
                            <AppleSquirclePanel
                                radius={16}
                                bgColor="rgba(12,12,14,0.9)"
                                strokeWidth={0}
                                className="h-8 px-4 flex items-center justify-center backdrop-blur-2xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer"
                            >
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        haptics.medium()
                                        setShowProviderDropdown((v) => !v)
                                        resetHideTimer()
                                    }}
                                    className="flex items-center gap-2 h-full text-xs font-bold"
                                >
                                    <activeProvider.icon className="w-4 h-4 text-red-400 shrink-0" />
                                    <span className="font-bold text-[12px] tracking-tight">{activeProvider.label}</span>
                                    <ChevronDown className={cn("w-3.5 h-3.5 text-white/60 transition-transform shrink-0", showProviderDropdown && "rotate-180")} />
                                </button>
                            </AppleSquirclePanel>

                            {/* Apple Squircle Provider Selector Server Modal (Borderless 4-Column Side-by-Side Grid, Fits 100% in Landscape Viewport) */}
                            {showProviderDropdown && (
                                <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[250] w-[95vw] max-w-[560px] max-h-[72vh] shadow-2xl pointer-events-auto">
                                    <AppleSquirclePanel
                                        radius={22}
                                        bgColor="rgba(8,8,10,0.95)"
                                        strokeWidth={0}
                                        className="backdrop-blur-3xl p-3 overflow-y-auto scrollbar-none animate-in fade-in zoom-in-95 duration-150"
                                    >
                                        <div onClick={(e) => e.stopPropagation()} className="w-full">
                                            {/* Modal Header Row with Squircle Close Cross Icon */}
                                            <div className="flex items-center justify-between pb-2 mb-2 px-1">
                                                <span className="text-[10px] text-white/50 uppercase tracking-widest font-black">Select Server</span>
                                                <AppleSquirclePanel
                                                    radius={8}
                                                    bgColor="rgba(255,255,255,0.1)"
                                                    strokeWidth={0}
                                                    className="w-6 h-6 flex items-center justify-center hover:bg-white/20 text-white/80 hover:text-white transition-all cursor-pointer"
                                                >
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            haptics.light()
                                                            setShowProviderDropdown(false)
                                                            resetHideTimer()
                                                        }}
                                                        className="w-full h-full flex items-center justify-center"
                                                        title="Close"
                                                    >
                                                        <X className="w-3.5 h-3.5" />
                                                    </button>
                                                </AppleSquirclePanel>
                                            </div>

                                            {/* 4-Column Side-by-Side Grid (Ultra-compact vertical height for Landscape) */}
                                            <div className="grid grid-cols-4 gap-2">
                                                {availableProviders.map((p) => (
                                                    <AppleSquirclePanel
                                                        key={p.id}
                                                        radius={12}
                                                        bgColor={provider === p.id ? "#dc2626" : "rgba(255, 255, 255, 0.08)"}
                                                        strokeWidth={0}
                                                        className={cn(
                                                            "h-9 transition-all select-none",
                                                            provider === p.id ? "shadow-lg shadow-red-600/40 scale-105" : "hover:bg-white/15 active:scale-95",
                                                            p.disabled && "opacity-40 cursor-not-allowed"
                                                        )}
                                                    >
                                                        <button
                                                            disabled={p.disabled}
                                                            onClick={() => {
                                                                haptics.medium()
                                                                if (provider === p.id) {
                                                                    setShowProviderDropdown(false)
                                                                    resetHideTimer()
                                                                    return
                                                                }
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
                                                            className="w-full h-full flex items-center justify-center gap-1.5 px-2 text-center text-xs font-bold text-white select-none"
                                                        >
                                                            <p.icon className={cn("w-3.5 h-3.5 shrink-0", provider === p.id ? "text-white" : "text-white/60")} />
                                                            <span className="truncate text-[11px] font-bold">{p.label}</span>
                                                        </button>
                                                    </AppleSquirclePanel>
                                                ))}
                                            </div>
                                        </div>
                                    </AppleSquirclePanel>
                                </div>
                            )}
                        </div>

                        {/* 3. Borderless Apple Squircle Fix Stream Button with Label */}
                        <AppleSquirclePanel
                            radius={16}
                            bgColor="rgba(12,12,14,0.9)"
                            strokeWidth={0}
                            className="h-8 px-3.5 flex items-center justify-center backdrop-blur-2xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer"
                        >
                            <button
                                onClick={(e) => {
                                    e.stopPropagation()
                                    haptics.medium()
                                    handleFixStream()
                                    resetHideTimer()
                                }}
                                className="flex items-center gap-1.5 h-full text-xs font-bold relative"
                                title="Fix Stream"
                            >
                                <RefreshCw className={cn("w-3.5 h-3.5", refreshKey > 0 && "text-emerald-400 animate-spin")} />
                                <span className="font-bold text-[11px] tracking-tight">Refresh</span>
                                {refreshCount > 0 && (
                                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-red-500 text-[9px] text-white font-black">
                                        {refreshCount}
                                    </span>
                                )}
                            </button>
                        </AppleSquirclePanel>

                        {/* 4. Borderless Apple Squircle Unmute / Sound Control Button */}
                        <AppleSquirclePanel
                            radius={16}
                            bgColor="rgba(12,12,14,0.9)"
                            strokeWidth={0}
                            className="h-8 px-3.5 flex items-center justify-center backdrop-blur-2xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer"
                        >
                            <button
                                onClick={(e) => {
                                    e.stopPropagation()
                                    haptics.medium()
                                    setIsMuted(prev => {
                                        const next = !prev
                                        if (typeof window !== "undefined") {
                                            window.dispatchEvent(new CustomEvent("hprime-audio-toggle", { detail: { muted: next } }))
                                        }
                                        return next
                                    })
                                    resetHideTimer()
                                }}
                                className="flex items-center gap-1.5 h-full text-xs font-bold relative"
                                title={isMuted ? "Unmute Sound" : "Mute Sound"}
                            >
                                {isMuted ? (
                                    <VolumeX className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                                ) : (
                                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                                )}
                                <span className="font-bold text-[11px] tracking-tight">{isMuted ? "Unmute" : "Sound"}</span>
                            </button>
                        </AppleSquirclePanel>
                    </div>
                </div>
            )}
        </div>,
        document.body
    )
}
