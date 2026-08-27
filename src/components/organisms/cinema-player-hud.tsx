"use client"

import React, { useState } from "react"
import { Server, RefreshCw, RotateCcw as ArrowCounterClockwise, RotateCw as ArrowClockwise } from "lucide-react"
import { CinemaBackButton } from "@/components/atoms/cinema-back-button"
import { PlayerTitleInfo } from "@/components/molecules/player-title-info"
import { ServerSwitcherModal } from "@/components/molecules/smart-server-switcher"
import { Button } from "@/components/atoms/button"
import { Badge } from "@/components/atoms/badge"
import { haptics } from "@/lib/haptics"
import { cn } from "@/lib/utils"
import { ProviderProbeResult } from "@/lib/engine/provider-prober"

export interface CinemaPlayerHudProps {
  title: string
  isMovie?: boolean
  season?: number
  episode?: number
  episodeName?: string
  currentProviderId: string
  probedProviders: ProviderProbeResult[]
  showOverlay: boolean
  refreshKey: number
  refreshCount: number
  seekFeedback: { side: "left" | "right"; seconds: number } | null
  onClose: () => void
  onSelectServer: (providerId: string) => void
  onFixStream: () => void
}

/**
 * CinemaPlayerHud — Presentational Organism for Web Iframe Player Controls
 * Manual Server Switching with real-time mirror telemetry.
 */
export function CinemaPlayerHud({
  title,
  isMovie,
  season,
  episode,
  episodeName,
  currentProviderId,
  probedProviders,
  showOverlay,
  refreshKey,
  refreshCount,
  seekFeedback,
  onClose,
  onSelectServer,
  onFixStream,
}: CinemaPlayerHudProps) {
  const [showServerModal, setShowServerModal] = useState(false)

  const activeServer = probedProviders.find(p => p.id === currentProviderId)
  const activeServerName = activeServer?.name || currentProviderId.toUpperCase()
  const activeQuality = activeServer?.quality || "1080p"

  return (
    <>
      {/* 1. Double-Tap Rewind Minimalist Feedback Indicator */}
      {seekFeedback?.side === "left" && (
        <div className="absolute left-12 bottom-16 z-30 pointer-events-none animate-in fade-in zoom-in-90 duration-150 flex flex-col items-center gap-1 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/15 text-red-500">
            <ArrowCounterClockwise className="w-5 h-5 stroke-[2.5] animate-pulse" />
          </div>
          <span className="text-xs font-black tracking-wider text-white font-mono drop-shadow">
            -{seekFeedback.seconds}s
          </span>
        </div>
      )}

      {/* 2. Double-Tap Fast-Forward Minimalist Feedback Indicator */}
      {seekFeedback?.side === "right" && (
        <div className="absolute right-12 bottom-16 z-30 pointer-events-none animate-in fade-in zoom-in-90 duration-150 flex flex-col items-center gap-1 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
          <div className="w-11 h-11 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/15 text-red-500">
            <ArrowClockwise className="w-5 h-5 stroke-[2.5] animate-pulse" />
          </div>
          <span className="text-xs font-black tracking-wider text-white font-mono drop-shadow">
            +{seekFeedback.seconds}s
          </span>
        </div>
      )}

      {/* 3. Top Header Control Bar */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 z-50 pointer-events-none transition-all duration-250 ease-out will-change-[opacity,transform] transform-gpu",
          "pt-[max(14px,env(safe-area-inset-top,0px))] pb-4 px-4 sm:px-8 flex items-center justify-between",
          "bg-gradient-to-b from-black/95 via-black/60 to-transparent",
          showOverlay || showServerModal ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"
        )}
      >
        {/* Left: Back Button & Media Info */}
        <div className="pointer-events-auto flex items-center gap-3">
          <CinemaBackButton onBack={onClose} label="Close Player" />
          <PlayerTitleInfo
            title={title}
            isMovie={isMovie}
            season={season}
            episode={episode}
            episodeName={episodeName}
          />
        </div>

        {/* Right: Manual Server Selector + Fix Stream */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
          {/* Manual Server Switcher Button */}
          <Button
            variant="glass"
            size="md"
            onClick={(e) => {
              e.stopPropagation()
              haptics.medium()
              setShowServerModal(true)
            }}
            leftIcon={<Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
            className="bg-black/75 hover:bg-black/90 border-white/15 backdrop-blur-xl shadow-xl text-xs font-bold tracking-tight text-white/90"
          >
            {activeServerName} • {activeQuality}
          </Button>

          {/* Fix Stream One-Tap Reload Button */}
          <Button
            variant="glass"
            size="md"
            onClick={(e) => {
              e.stopPropagation()
              haptics.medium()
              onFixStream()
            }}
            leftIcon={
              <RefreshCw className={cn(
                "w-3.5 h-3.5",
                refreshKey > 0 && "text-emerald-400 animate-spin"
              )} />
            }
            rightIcon={refreshCount > 0 ? <Badge variant="primary" size="sm">{refreshCount}</Badge> : undefined}
            className="bg-black/75 hover:bg-black/90 border-white/15 backdrop-blur-xl shadow-xl text-xs font-semibold"
          >
            Fix Stream
          </Button>
        </div>
      </div>

      {/* 4. Manual Server Switcher Modal */}
      {showServerModal && (
        <ServerSwitcherModal
          currentProviderId={currentProviderId}
          probedProviders={probedProviders}
          onSelectServer={onSelectServer}
          onClose={() => setShowServerModal(false)}
        />
      )}
    </>
  )
}
