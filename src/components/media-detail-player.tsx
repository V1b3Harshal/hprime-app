/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { ChevronDown as CaretDown, RefreshCw, RefreshCw as ArrowsClockwise, AlertTriangle, AlertTriangle as Warning, XCircle, Play, X, RotateCcw as ArrowCounterClockwise, RotateCw as ArrowClockwise } from "lucide-react"
import { VideoPlayer } from "@/components/video-player"
import { PlayerErrorBoundary } from "@/components/ui/error-boundary"
import { BackButton } from "@/components/ui/back-button"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { StatusBar, Style } from "@capacitor/status-bar"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { trackEvent } from "@/lib/analytics"
import { api } from "@/lib/api"
import { getDeviceIdSync, isPhoneDevice } from "@/lib/device"
import { SmartPlayerHud } from "@/components/smart-player-hud"
import { getAdapter } from "@/lib/engine/provider-registry"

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
    playerOffset,
    isClosing = false,
}: MediaDetailPlayerProps) {
    const [showOverlay, setShowOverlay] = useState(true)
    const [seekFeedback, setSeekFeedback] = useState<{ side: "left" | "right"; seconds: number } | null>(null)
    const [isLandscapeReady, setIsLandscapeReady] = useState(false)
    const [isMounted, setIsMounted] = useState(false)
    const hideTimerRef = useRef<NodeJS.Timeout | null>(null)
    const seekTimerRef = useRef<NodeJS.Timeout | null>(null)
    const lastTapTimeRef = useRef<number>(0)
    const lastTapXRef = useRef<number>(0)

    // Three-phase player entry:
    // Phase 1: Portal mounts as solid black wall (portrait) — no logo, just darkness
    // Phase 2: After rotation → show branded logo loader in landscape while iframe loads behind
    // Phase 3: After loading delay → fade out logo, reveal player content
    useEffect(() => {
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
        const enableImmersive = () => {
            StatusBar.hide().catch(() => {})
            if (typeof window !== "undefined" && (window as any).AndroidNativeUI?.setImmersiveMode) {
                (window as any).AndroidNativeUI.setImmersiveMode(true)
            }
        }

        enableImmersive()
        const timerId = setTimeout(enableImmersive, 300)

        // Wait 2 animation frames for black wall to paint, then rotate in darkness (only on mobile phones)
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                if (isPhoneDevice()) {
                    ScreenOrientation.lock({ orientation: "sensor-landscape" as any }).catch(() => {
                        ScreenOrientation.lock({ orientation: "landscape" }).catch(() => {
                            if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                                (window.screen.orientation as any).lock("landscape").catch(() => {})
                            }
                        })
                    })
                } else {
                    ScreenOrientation.unlock().catch(() => {})
                }
            })
        })

        // Phase 2: After 450ms (rotation done) → show branded logo in landscape
        const landscapeTimer = setTimeout(() => setIsLandscapeReady(true), 450)

        // Phase 3: After 1800ms total → hide logo, reveal player content (iframe has had time to load)
        const mountTimer = setTimeout(() => setIsMounted(true), 1800)

        return () => {
            clearTimeout(timerId)
            clearTimeout(landscapeTimer)
            clearTimeout(mountTimer)

            StatusBar.show().catch(() => {})

            if (typeof window !== "undefined" && (window as any).AndroidNativeUI?.setImmersiveMode) {
                (window as any).AndroidNativeUI.setImmersiveMode(false)
            }

            if (typeof document !== "undefined" && document.fullscreenElement) {
                document.exitFullscreen().catch(() => {})
            }

            // UNMOUNT CLEANUP: Lock back to portrait on phone, unlock on tablet/desktop
            if (isPhoneDevice()) {
                ScreenOrientation.lock({ orientation: "portrait" }).catch(() => {
                    if (typeof window !== "undefined" && window.screen && window.screen.orientation) {
                        (window.screen.orientation as any).lock("portrait").catch(() => {})
                    }
                })
            } else {
                ScreenOrientation.unlock().catch(() => {})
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

    // Maintain clean edge-to-edge video canvas without triggering OS window re-layouts
    useEffect(() => {
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
    }, [showOverlay])

    // Lock overlay active and clear hide timer whenever provider dropdown is open
    useEffect(() => {
        if (showProviderDropdown) {
            if (hideTimerRef.current) {
                clearTimeout(hideTimerRef.current)
                hideTimerRef.current = null
            }
            setShowOverlay(true)
        }
    }, [showProviderDropdown])

    // Extended timer stay duration to 6.5s (only runs when dropdown is closed)
    const resetHideTimer = useCallback(() => {
        setShowOverlay(true)
        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current)
        }
        if (!showProviderDropdown) {
            hideTimerRef.current = setTimeout(() => {
                setShowOverlay(false)
            }, 6500)
        }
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
        if (showProviderDropdown) return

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
    }, [showProviderDropdown, toggleOverlay])

    useEffect(() => {
        resetHideTimer()

        let lastEventTime = 0
        const handleNativeTouch = (e: Event) => {
            if (showProviderDropdown) return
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
    }, [resetHideTimer, handleGestureTouch, showProviderDropdown])

    // 5-second Real-Time Stream Concurrency Heartbeat
    useEffect(() => {
        if (!isMounted || isClosing) return

        const sendHeartbeat = async () => {
            try {
                const deviceId = getDeviceIdSync()
                await api.post('/v1/user/playback-heartbeat', { deviceId })
            } catch (err: any) {
                const resData = err.response?.data
                const isDisplaced = (err.response?.status === 409 || err.response?.status === 401 || err.response?.status === 403) &&
                    (resData?.code === 'SESSION_DISPLACED' || resData?.code === 'SESSION_SUPERSEDED')
                if (isDisplaced) {
                    haptics.error()
                    handleClosePlayer()
                    if (typeof window !== "undefined") {
                        window.dispatchEvent(new CustomEvent("hprime:session-displaced", {
                            detail: {
                                activeDeviceName: resData?.activeDeviceName || "Another Device",
                                message: resData?.message
                            }
                        }))
                    }
                }
            }
        }

        sendHeartbeat()
        const interval = setInterval(sendHeartbeat, 5000)

        return () => clearInterval(interval)
    }, [isMounted, isClosing, handleClosePlayer])

    if (typeof document === "undefined") return null

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] w-full h-full bg-black overflow-hidden select-none m-0 p-0 will-change-transform transform-gpu"
            style={{ transform: "translateZ(0)", backfaceVisibility: "hidden" }}
        >
            {/* Unified Branded Loader — logo + spinner, covers rotation + stream check + iframe load */}
            <div
                className={cn(
                    "absolute inset-0 z-10 flex flex-col items-center justify-center gap-8 pointer-events-none transition-opacity duration-300 ease-out",
                    (!isClosing && isLandscapeReady && (!isMounted || checking)) ? "opacity-100" : "opacity-0"
                )}
            >
                <img
                    src="/logo3.svg"
                    alt="HPrime"
                    className="w-44 h-auto opacity-80 select-none shrink-0"
                    draggable={false}
                />
                <RefreshCw className="w-5 h-5 text-white/30 animate-spin" />
            </div>

            {/* Inner content layer — fades in after rotation, fades out on close */}
            <div
                className={cn(
                    "absolute inset-0 w-full h-full z-20 flex items-center justify-center cursor-pointer transition-opacity duration-200 ease-out",
                    isMounted && !isClosing ? "opacity-100" : "opacity-0"
                )}
                onClick={(e) => {
                    if ((e.target as HTMLElement).closest(".pointer-events-auto")) return
                    handleGestureTouch(e.clientX)
                }}
            >
            {/* 100% Full-Bleed Video iFrame Container */}
            <div className="absolute inset-0 w-full h-full z-0 flex items-center justify-center p-0 m-0 overflow-hidden">
                {checking ? (
                    null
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
                                <Play className="w-4 h-4 font-bold" />
                                Play Here
                            </button>
                        </div>
                    </div>
                ) : (
                    <PlayerErrorBoundary>
                        <VideoPlayer
                            tmdbId={media.id}
                            type={mediaType as "movie" | "tv"}
                            season={isMovie ? undefined : selectedSeason}
                            episode={isMovie ? undefined : (playingEpisode?.episodeNumber || 1)}
                            provider={provider}
                            refreshKey={refreshKey}
                        />
                    </PlayerErrorBoundary>
                )}
            </div>

            {/* Double-Tap Rewind (-10s) Minimalist Indicator (Lower Left) */}
            {seekFeedback?.side === "left" && (
                <div className="absolute left-14 bottom-16 z-30 pointer-events-none animate-in fade-in zoom-in-90 duration-150 flex flex-col items-center gap-1 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
                    <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 text-red-500">
                        <ArrowCounterClockwise className="w-5 h-5 stroke-[2.5] animate-pulse" />
                    </div>
                    <span className="text-xs font-black tracking-wider text-white font-mono drop-shadow">-{seekFeedback.seconds}s</span>
                </div>
            )}

            {/* Double-Tap Fast-Forward (+10s) Minimalist Indicator (Lower Right) */}
            {seekFeedback?.side === "right" && (
                <div className="absolute right-14 bottom-16 z-30 pointer-events-none animate-in fade-in zoom-in-90 duration-150 flex flex-col items-center gap-1 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
                    <div className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 text-red-500">
                        <ArrowClockwise className="w-5 h-5 stroke-[2.5] animate-pulse" />
                    </div>
                    <span className="text-xs font-black tracking-wider text-white font-mono drop-shadow">+{seekFeedback.seconds}s</span>
                </div>
            )}

            {/* Apple Squircle Borderless Floating Controls (Top Center) */}
            {!checking && !conflict && (
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 z-20 pointer-events-none transition-all duration-300 ease-in-out will-change-[opacity,transform] transform-gpu pt-[max(16px,env(safe-area-inset-top,0px))] pb-4 px-6 sm:px-12 flex items-center justify-center bg-gradient-to-b from-black/95 via-black/50 to-transparent",
                        showOverlay || showProviderDropdown ? "opacity-100 translate-y-0 scale-100" : "opacity-0 -translate-y-3 scale-98"
                    )}
                >
                    {/* Floating Controls Row */}
                    <div className="pointer-events-auto flex items-center gap-3">
                        {/* 1. Borderless Apple Squircle Back Button */}
                        <AppleSquirclePanel
                            radius={18}
                            bgColor="rgba(14,14,18,0.92)"
                            strokeWidth={0}
                            className="h-11 px-4 flex items-center justify-center backdrop-blur-3xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer border border-white/10"
                        >
                            <BackButton
                                onClick={() => handleClosePlayer()}
                                className="relative top-auto left-auto h-full px-0 bg-transparent hover:bg-transparent border-none text-white text-xs sm:text-sm font-black shadow-none tracking-wider"
                            />
                        </AppleSquirclePanel>

                        {/* 2. Smart Player Adaptive Engine Badge HUD */}
                        <SmartPlayerHud
                            activeProvider={getAdapter(provider) || { id: provider, name: activeProvider.label, capabilities: { maxQuality: '1080p' } } as any}
                            isAutoEngine={true}
                            healthScore={98}
                            onToggleAutoEngine={() => {}}
                            onManualSelectProvider={(pId) => setProvider(pId)}
                        />

                        {/* 3. Borderless Apple Squircle Provider Selector Button */}
                        <div className="relative" ref={providerDropdownRef}>
                            <AppleSquirclePanel
                                radius={18}
                                bgColor="rgba(14,14,18,0.92)"
                                strokeWidth={0}
                                className="h-11 px-5 flex items-center justify-center backdrop-blur-3xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer border border-white/10"
                            >
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        haptics.medium()
                                        setShowProviderDropdown((v) => !v)
                                        resetHideTimer()
                                    }}
                                    className="flex items-center gap-2.5 h-full text-xs sm:text-sm font-black"
                                >
                                    <activeProvider.icon className="w-4.5 h-4.5 text-red-500 shrink-0" />
                                    <span className="font-extrabold text-xs sm:text-sm tracking-tight">{activeProvider.label}</span>
                                    <CaretDown className={cn("w-4 h-4 text-white/70 transition-transform shrink-0", showProviderDropdown && "rotate-180")} />
                                </button>
                            </AppleSquirclePanel>

                            {/* Apple Squircle Provider Selector Server Modal */}
                            {showProviderDropdown && (
                                <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[250] w-[92vw] max-w-[580px] max-h-[75vh] shadow-2xl pointer-events-auto">
                                    <AppleSquirclePanel
                                        radius={24}
                                        bgColor="rgba(10,10,14,0.96)"
                                        strokeWidth={0}
                                        className="backdrop-blur-3xl p-4 sm:p-5 overflow-y-auto scrollbar-none animate-in fade-in zoom-in-95 duration-150 border border-white/15 shadow-red-950/20"
                                    >
                                        <div onClick={(e) => e.stopPropagation()} className="w-full">
                                            {/* Modal Header Row with Squircle Close Cross Icon */}
                                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 px-1">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                                    <span className="text-xs text-white/60 uppercase tracking-widest font-black">Select Server Source</span>
                                                </div>
                                                <AppleSquirclePanel
                                                    radius={12}
                                                    bgColor="rgba(255,255,255,0.12)"
                                                    strokeWidth={0}
                                                    className="w-9 h-9 flex items-center justify-center hover:bg-white/25 active:scale-90 text-white/90 hover:text-white transition-all cursor-pointer border border-white/10"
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
                                                        <X className="w-4.5 h-4.5" />
                                                    </button>
                                                </AppleSquirclePanel>
                                            </div>

                                            {/* Responsive Touch-Friendly Grid */}
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                                                {availableProviders.map((p) => (
                                                    <AppleSquirclePanel
                                                        key={p.id}
                                                        radius={14}
                                                        bgColor={provider === p.id ? "#dc2626" : "rgba(255, 255, 255, 0.08)"}
                                                        strokeWidth={0}
                                                        className={cn(
                                                            "h-12 transition-all select-none border",
                                                            provider === p.id
                                                                ? "shadow-lg shadow-red-600/40 border-red-400/40 scale-102 font-black"
                                                                : "border-white/5 hover:bg-white/20 active:scale-95",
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
                                                            className="w-full h-full flex items-center justify-center gap-2 px-3 text-center text-xs sm:text-sm font-extrabold text-white select-none"
                                                        >
                                                            <p.icon className={cn("w-4 h-4 shrink-0", provider === p.id ? "text-white" : "text-white/60")} />
                                                            <span className="truncate text-xs sm:text-sm font-bold tracking-tight">{p.label}</span>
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
                            radius={18}
                            bgColor="rgba(14,14,18,0.92)"
                            strokeWidth={0}
                            className="h-11 px-4 flex items-center justify-center backdrop-blur-3xl text-white shadow-2xl hover:scale-105 active:scale-95 transition-all w-auto cursor-pointer border border-white/10"
                        >
                            <button
                                onClick={(e) => {
                                    e.stopPropagation()
                                    haptics.medium()
                                    handleFixStream()
                                    resetHideTimer()
                                }}
                                className="flex items-center gap-2 h-full text-xs sm:text-sm font-black relative"
                                title="Fix Stream"
                            >
                                <ArrowsClockwise className={cn("w-4 h-4", refreshKey > 0 && "text-emerald-400 animate-spin")} />
                                <span className="font-extrabold text-xs sm:text-sm tracking-tight">Refresh</span>
                                {refreshCount > 0 && (
                                    <span className="ml-1 px-2 py-0.5 rounded-full bg-red-600 text-[10px] text-white font-black shadow-md">
                                        {refreshCount}
                                    </span>
                                )}
                            </button>
                        </AppleSquirclePanel>
                    </div>
                </div>
            )}
            {/* Close inner content layer */}
            </div>
        </div>,
        document.body
    )
}
