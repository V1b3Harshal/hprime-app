/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { AlertTriangle, Play } from "lucide-react"
import { VideoPlayer } from "@/components/video-player"
import { PlayerErrorBoundary } from "@/components/ui/error-boundary"
import { CinemaPlayerHud } from "@/components/organisms/cinema-player-hud"
import { ScreenOrientation } from "@capacitor/screen-orientation"
import { StatusBar, Style } from "@capacitor/status-bar"
import { Button } from "@/components/atoms/button"
import { haptics } from "@/lib/haptics"
import { trackEvent } from "@/lib/analytics"
import { api } from "@/lib/api"
import { getDeviceIdSync, isPhoneDevice } from "@/lib/device"
import { usePlayerEngine, engineSetAutoEnabled, engineSetActive } from "@/lib/engine/player-engine-store"
import { probeAllProviders, ProviderProbeResult } from "@/lib/engine/provider-prober"
import { sileo } from "@/lib/custom-toast"
export interface MediaDetailPlayerProps {
  media: any
  mediaType: "movie" | "tv"
  isMovie: boolean
  title: string
  selectedSeason: number
  playingEpisode: any
  handleClosePlayer: () => void
  onNextEpisode?: () => void
  provider: string
  setProvider: (id: string) => void
  setRefreshKey: React.Dispatch<React.SetStateAction<number>>
  handleFixStream: () => void
  refreshKey: number
  refreshCount: number
  checking: boolean
  conflict: Record<string, any> | null
  handleTakeOver: () => void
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
  const [isMounted, setIsMounted] = useState(false)
  const [probedServers, setProbedServers] = useState<ProviderProbeResult[]>([])

  const hideTimerRef = useRef<NodeJS.Timeout | null>(null)
  const seekTimerRef = useRef<NodeJS.Timeout | null>(null)
  const lastTapTimeRef = useRef<number>(0)
  const lastTapXRef = useRef<number>(0)

  const engine = usePlayerEngine()

  useEffect(() => {
    setIsMounted(true)
    return () => setIsMounted(false)
  }, [])

  // Lock landscape & hide system bars on launch
  useEffect(() => {
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
    StatusBar.hide().catch(() => {})

    if (isPhoneDevice()) {
      ScreenOrientation.lock({ orientation: "sensor-landscape" as any }).catch(() => {
        ScreenOrientation.lock({ orientation: "landscape" }).catch(() => {})
      })
    }

    return () => {
      StatusBar.show().catch(() => {})
      if (isPhoneDevice()) {
        ScreenOrientation.lock({ orientation: "portrait" }).catch(() => {})
      } else {
        ScreenOrientation.unlock().catch(() => {})
      }
    }
  }, [])

  // Parallel Background Probe for available streaming mirrors
  useEffect(() => {
    if (!media?.id) return
    let isCurrent = true

    probeAllProviders({
      tmdbId: media.id,
      type: mediaType,
      season: selectedSeason,
      episode: playingEpisode?.episode_number || playingEpisode?.episodeNumber || 1,
      title,
    }).then((results) => {
      if (isCurrent) {
        setProbedServers(results)
      }
    }).catch(() => {})

    return () => {
      isCurrent = false
    }
  }, [media?.id, mediaType, selectedSeason, playingEpisode, title])

  // Native OS Media Session API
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
      ? (media?.tagline || "HPRIME Cinema")
      : (episodeTitle || `Season ${selectedSeason} Episode ${playingEpisode?.episode_number || 1}`)

    try {
      (navigator as any).mediaSession.metadata = new (window as any).MediaMetadata({
        title: title || "HPRIME Video",
        artist: subTitle,
        album: "HPRIME",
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
      console.warn("MediaSession error:", e)
    }

    return () => {
      try {
        navigator.mediaSession.setActionHandler("play", null)
        navigator.mediaSession.setActionHandler("pause", null)
        navigator.mediaSession.setActionHandler("nexttrack", null)
      } catch {}
    }
  }, [media, title, isMovie, selectedSeason, playingEpisode, onNextEpisode])

  // HUD Auto-Hide Timer (4.5s)
  const resetHideTimer = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    hideTimerRef.current = setTimeout(() => {
      setShowOverlay(false)
    }, 4500)
  }, [])

  // Tap-to-Toggle Overlay
  const toggleOverlay = useCallback(() => {
    setShowOverlay((prev) => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
      const next = !prev
      if (next) {
        hideTimerRef.current = setTimeout(() => {
          setShowOverlay(false)
        }, 4500)
      }
      return next
    })
  }, [])

  // Double-Tap Seek Gestures (-10s / +10s)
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

  // Native touch listeners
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

  // Concurrency Heartbeat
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
      {/* Tap layer for gestures */}
      <div
        className="absolute inset-0 w-full h-full z-20 flex items-center justify-center cursor-pointer"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest(".pointer-events-auto")) return
          handleGestureTouch(e.clientX)
        }}
      >
        {/* Full-Bleed Video Iframe Container */}
        <div className="absolute inset-0 w-full h-full z-0 flex items-center justify-center p-0 m-0 overflow-hidden">
          {checking ? null : conflict ? (
            <div className="flex flex-col items-center gap-5 max-w-sm text-center p-6 bg-zinc-950/90 backdrop-blur-xl border border-white/10 rounded-2xl z-10 shadow-2xl">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                <AlertTriangle className="w-7 h-7 text-amber-500" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-white tracking-tight">Active Stream Detected</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  Your account is actively streaming on <span className="text-amber-400 font-semibold">{conflict.deviceName as string || 'another device'}</span>.
                </p>
              </div>
              <div className="flex items-center gap-3 w-full">
                <Button
                  variant="outline"
                  size="md"
                  onClick={handleClosePlayer}
                  className="flex-1 border-white/10 text-white/70 hover:bg-white/5"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleTakeOver}
                  className="flex-1 bg-white text-black hover:bg-white/90 border-white/20"
                >
                  Play Here
                </Button>
              </div>
            </div>
          ) : (
            <PlayerErrorBoundary>
              <VideoPlayer
                tmdbId={media.id}
                type={mediaType as "movie" | "tv"}
                season={isMovie ? undefined : selectedSeason}
                episode={isMovie ? undefined : (playingEpisode?.episode_number || playingEpisode?.episodeNumber || 1)}
                provider={provider}
                refreshKey={refreshKey}
                mediaTitle={title}
                onClose={handleClosePlayer}
              />
            </PlayerErrorBoundary>
          )}
        </div>

        {/* Unified Atomic Cinema Player HUD */}
        {!checking && !conflict && (
          <CinemaPlayerHud
            title={title}
            isMovie={isMovie}
            season={selectedSeason}
            episode={playingEpisode?.episode_number || playingEpisode?.episodeNumber || 1}
            episodeName={playingEpisode?.name}
            currentProviderId={provider}
            probedProviders={probedServers}
            showOverlay={showOverlay}
            refreshKey={refreshKey}
            refreshCount={refreshCount}
            seekFeedback={seekFeedback}
            onClose={handleClosePlayer}
            onSelectServer={(pId) => {
              haptics.heavy()
              setProvider(pId)
              setRefreshKey((k) => k + 1)
              const chosenServer = probedServers.find((s) => s.id === pId)
              const serverName = chosenServer?.name || pId.toUpperCase()
              sileo.info({
                title: "Connecting to Server",
                description: `Switched stream mirror to ${serverName}.`,
              })
              trackEvent("Switched Provider", {
                previous_provider: provider,
                new_provider: pId,
                media_title: media?.title || media?.name || "Media",
                reason: "manual_hud",
                tmdb_id: media?.id,
                media_type: mediaType,
              })
            }}
            onFixStream={() => {
              handleFixStream()
              resetHideTimer()
            }}
          />
        )}
      </div>
    </div>,
    document.body
  )
}
