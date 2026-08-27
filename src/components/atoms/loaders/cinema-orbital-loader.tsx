"use client"

import React from "react"
import { cn } from "@/lib/utils"

export interface CinemaOrbitalLoaderProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Size in pixels (default: 56) */
  size?: number
  /** Accent color glow (default: crimson) */
  accent?: "crimson" | "white" | "zinc"
}

/**
 * CinemaOrbitalLoader — Inspired by loading-ui.com's concentric orbit loaders.
 * Hardware-accelerated dual-track orbital SVG with a breathing cinematic core.
 */
export function CinemaOrbitalLoader({
  size = 56,
  accent = "crimson",
  className,
  ...props
}: CinemaOrbitalLoaderProps) {
  const isCrimson = accent === "crimson"

  return (
    <div
      className={cn("relative flex items-center justify-center select-none", className)}
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading stream"
      {...props}
    >
      {/* Ambient background soft glow */}
      {isCrimson && (
        <div
          className="absolute inset-2 rounded-full bg-red-600/20 blur-xl animate-pulse pointer-events-none"
          style={{ animationDuration: "2s" }}
        />
      )}

      {/* SVG Dual-Concentric Orbital Tracks */}
      <svg
        className="w-full h-full transform-gpu"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer Guide Track */}
        <circle
          cx="32"
          cy="32"
          r="28"
          stroke="currentColor"
          strokeWidth="2.5"
          className="text-white/[0.08]"
        />

        {/* Outer Orbiting Arc (Clockwise) */}
        <circle
          cx="32"
          cy="32"
          r="28"
          stroke={isCrimson ? "url(#orbital-gradient-crimson)" : "currentColor"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="44 140"
          className={cn(
            "origin-center animate-spin",
            !isCrimson && "text-white/80"
          )}
          style={{ animationDuration: "1.4s" }}
        />

        {/* Inner Guide Track */}
        <circle
          cx="32"
          cy="32"
          r="19"
          stroke="currentColor"
          strokeWidth="2"
          className="text-white/[0.06]"
        />

        {/* Inner Counter-Orbiting Arc (Counter-Clockwise) */}
        <circle
          cx="32"
          cy="32"
          r="19"
          stroke={isCrimson ? "#EF4444" : "currentColor"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="28 95"
          className={cn(
            "origin-center animate-spin [animation-direction:reverse]",
            !isCrimson && "text-white/60"
          )}
          style={{ animationDuration: "1s" }}
        />

        {/* Gradients */}
        <defs>
          <linearGradient id="orbital-gradient-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E50914" />
            <stop offset="100%" stopColor="#FFA4A8" />
          </linearGradient>
        </defs>
      </svg>

      {/* Central Cinematic Ember Pulse */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={cn(
            "w-2.5 h-2.5 rounded-full animate-ping opacity-60",
            isCrimson ? "bg-red-500" : "bg-white"
          )}
          style={{ animationDuration: "1.8s" }}
        />
        <div
          className={cn(
            "absolute w-1.5 h-1.5 rounded-full",
            isCrimson ? "bg-red-400 shadow-[0_0_8px_#E50914]" : "bg-white"
          )}
        />
      </div>
    </div>
  )
}
