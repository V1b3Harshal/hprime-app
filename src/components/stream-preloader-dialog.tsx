"use client"

import React from "react"
import { createPortal } from "react-dom"
import { CinemaOrbitalLoader } from "@/components/atoms/loaders/cinema-orbital-loader"
import { ModalCloseButton } from "@/components/atoms/modal-close-button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { haptics } from "@/lib/haptics"
import { absorbGhostClicks } from "@/lib/ghost-click-preventer"
export interface StreamPreloaderProps {
  isOpen: boolean
  progress: number // 0 to 100
  statusMessage: string
  onCancel?: () => void
}

/**
 * StreamPreloaderDialog — Cinematic, non-intrusive stream resolving dialog.
 * Grounded in Apple & Netflix streaming ergonomics with subtle depth and zero AI slop.
 */
export function StreamPreloaderDialog({
  isOpen,
  progress,
  statusMessage,
  onCancel
}: StreamPreloaderProps) {
  if (!isOpen) return null
  if (typeof document === "undefined") return null

  const handleCancel = (e?: React.MouseEvent) => {
    if (e && e.target !== e.currentTarget) return
    e?.stopPropagation()
    haptics.soft()
    absorbGhostClicks(350)
    onCancel?.()
  }

  const clampedProgress = Math.min(100, Math.max(5, Math.round(progress)))

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/45 backdrop-blur-md pointer-events-auto select-none animate-in fade-in duration-200"
      onClick={handleCancel}
      role="dialog"
      aria-label="Preparing stream"
    >
      <SquircleCard
        variant="elevated"
        radius="xl"
        className="relative w-full max-w-[320px] bg-[#141418]/95 border-white/[0.12] shadow-2xl shadow-black/80 p-6 sm:p-7 flex flex-col items-center text-center animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Tactile Close Button */}
        {onCancel && (
          <div className="absolute right-4 top-4">
            <ModalCloseButton
              onClose={handleCancel}
              size="sm"
              label="Cancel loading"
            />
          </div>
        )}

        {/* Centerpiece: Orbital Concentric Loader */}
        <div className="my-3">
          <CinemaOrbitalLoader size={60} accent="crimson" />
        </div>

        {/* Status Phrase */}
        <div className="mt-2 mb-4 px-2">
          <p className="text-sm font-semibold text-white/90 tracking-tight leading-snug">
            {statusMessage || "Locating stream..."}
          </p>
        </div>

        {/* Minimal Progress Track & Percentage */}
        <div className="w-full flex flex-col gap-2">
          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden p-0.5 border border-white/[0.04]">
            <div
              className="h-full bg-gradient-to-r from-red-600 to-red-500 rounded-full transition-all duration-300 ease-out transform-gpu"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>

          <div className="flex items-center justify-end px-0.5">
            <span className="text-[11px] font-mono font-bold text-red-400/90 tracking-wider">
              {clampedProgress}%
            </span>
          </div>
        </div>
      </SquircleCard>
    </div>,
    document.body
  )
}
