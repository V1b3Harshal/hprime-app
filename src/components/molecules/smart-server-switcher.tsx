"use client"

import React from "react"
import { Server, Check, X, ShieldCheck } from "lucide-react"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { haptics } from "@/lib/haptics"
import { cn } from "@/lib/utils"
import { ProviderProbeResult } from "@/lib/engine/provider-prober"

export interface ServerSwitcherModalProps {
  currentProviderId: string
  probedProviders: ProviderProbeResult[]
  onSelectServer: (providerId: string) => void
  onClose: () => void
}

/**
 * ServerSwitcherModal — Presentational Molecule for Manual Streaming Mirror Selection
 * Strict Atomic Design & Emil Kowalski polish:
 * - Direct 1-tap server selection across all 16 mirrors
 * - Real-time ping latencies and quality chips
 * - Smooth active selection ring and haptic feedback
 */
export function ServerSwitcherModal({
  currentProviderId,
  probedProviders,
  onSelectServer,
  onClose,
}: ServerSwitcherModalProps) {
  return (
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <SquircleCard
        variant="elevated"
        radius="xl"
        className="relative w-full max-w-[360px] sm:max-w-[420px] bg-[#121216]/95 border-white/[0.14] shadow-2xl p-5 sm:p-6 flex flex-col gap-3.5 text-white animate-in zoom-in-95 duration-200 pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">Streaming Servers</h3>
              <p className="text-[11px] text-white/50">Tap any server to switch playback</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              haptics.soft()
              onClose()
            }}
            aria-label="Close"
            className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Server Selection List */}
        <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1 select-none">
          {probedProviders.map((server) => {
            const isSelected = currentProviderId.toLowerCase() === server.id.toLowerCase()

            return (
              <button
                type="button"
                key={server.id}
                onClick={() => {
                  haptics.medium()
                  onSelectServer(server.id)
                  onClose()
                }}
                className={cn(
                  "w-full p-3 rounded-xl border transition-all duration-150 flex items-center justify-between text-left cursor-pointer active:scale-[0.98]",
                  isSelected
                    ? "bg-red-500/15 border-red-500/40 text-white shadow-lg shadow-red-500/10"
                    : "bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08] text-white/80 hover:text-white"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full shrink-0",
                    isSelected
                      ? "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]"
                      : server.alive
                      ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]"
                      : "bg-zinc-500"
                  )} />

                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{server.name}</span>
                      <span className={cn(
                        "text-[9px] font-mono px-1.5 py-0.2 rounded border font-semibold",
                        isSelected
                          ? "bg-red-500/20 text-red-300 border-red-500/30"
                          : "bg-white/[0.06] text-white/50 border-white/[0.08]"
                      )}>
                        {server.quality}
                      </span>
                    </div>

                    <span className="text-[10px] text-white/40 mt-0.5">
                      {server.latencyMs < 5000 ? `${server.latencyMs}ms ping` : "Fast Mirror"}
                    </span>
                  </div>
                </div>

                {isSelected ? (
                  <div className="w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                ) : (
                  <div className="w-4 h-4 rounded-full border border-white/20 group-hover:border-white/40" />
                )}
              </button>
            )
          })}
        </div>

        {/* Footer Note */}
        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Ad & Popup Shield Protected
          </span>
          <span>{probedProviders.length} Mirrors</span>
        </div>
      </SquircleCard>
    </div>
  )
}
