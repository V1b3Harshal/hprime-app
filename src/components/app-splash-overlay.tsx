"use client"

import React, { useState, useEffect } from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"

export function AppSplashOverlay() {
    const [phase, setPhase] = useState<"idle" | "zoom" | "wipe" | "done">("idle")

    useEffect(() => {
        haptics.medium()

        // Phase 1 → idle (logo shows centered) for 300ms
        const zoomTimer = setTimeout(() => setPhase("zoom"), 300)
        // Phase 2 → logo zooms out and screen goes crimson
        const wipeTimer = setTimeout(() => setPhase("wipe"), 700)
        // Phase 3 → crimson wipes away, unmount overlay
        const doneTimer = setTimeout(() => setPhase("done"), 950)

        return () => {
            clearTimeout(zoomTimer)
            clearTimeout(wipeTimer)
            clearTimeout(doneTimer)
        }
    }, [])

    if (phase === "done") return null

    return (
        <>
            {/* Inject keyframes via a style tag */}
            <style>{`
                @keyframes hprime-logo-zoom {
                    0%   { transform: scale(1);  opacity: 1; }
                    60%  { transform: scale(22); opacity: 1; }
                    100% { transform: scale(38); opacity: 0; }
                }
                @keyframes hprime-bg-flash {
                    0%   { opacity: 0; }
                    50%  { opacity: 1; }
                    100% { opacity: 0; }
                }
                .splash-logo-zoom {
                    animation: hprime-logo-zoom 0.65s cubic-bezier(0.4, 0, 0.2, 1) forwards;
                }
                .splash-bg-flash {
                    animation: hprime-bg-flash 0.55s ease-in-out forwards;
                }
            `}</style>

            {/* Full-screen overlay */}
            <div
                className={cn(
                    "fixed inset-0 z-[99999] flex items-center justify-center bg-black overflow-hidden select-none pointer-events-auto touch-none",
                    phase === "wipe" && "transition-opacity duration-250 ease-out opacity-0",
                )}
                style={phase === "wipe" ? { opacity: 0, transition: "opacity 0.25s ease-out" } : {}}
            >
                {/* Crimson wipe layer — flashes behind the logo during zoom */}
                {phase === "zoom" && (
                    <div className="absolute inset-0 bg-[#E50914] splash-bg-flash pointer-events-none" />
                )}

                {/* Centered H emblem — only zooms during zoom phase */}
                <div
                    className={cn(
                        "relative z-10 flex items-center justify-center",
                        phase === "zoom" && "splash-logo-zoom"
                    )}
                >
                    {/* Backlight ambient glow */}
                    <div className="absolute inset-0 rounded-full bg-[#E50914] opacity-40 blur-3xl scale-150 pointer-events-none" />

                    {/* Inline SVG — self-contained, no dependency on AnimatedHPrimeLogo */}
                    <svg
                        viewBox="0 0 512 512"
                        width="112"
                        height="112"
                        xmlns="http://www.w3.org/2000/svg"
                        style={{ overflow: "visible" }}
                    >
                        <defs>
                            <linearGradient id="sp-red-front" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#FF2E3A" />
                                <stop offset="45%" stopColor="#E50914" />
                                <stop offset="100%" stopColor="#7B0007" />
                            </linearGradient>
                            <linearGradient id="sp-red-back" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="#B80711" />
                                <stop offset="100%" stopColor="#4D0004" />
                            </linearGradient>
                            <linearGradient id="sp-highlight" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
                            </linearGradient>
                            <filter id="sp-shadow" x="-30%" y="-30%" width="160%" height="160%">
                                <feDropShadow dx="-5" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.75" />
                            </filter>
                            <filter id="sp-glow" x="-40%" y="-40%" width="180%" height="180%">
                                <feGaussianBlur stdDeviation="16" result="blur" />
                                <feMerge>
                                    <feMergeNode in="blur" />
                                    <feMergeNode in="SourceGraphic" />
                                </feMerge>
                            </filter>
                        </defs>

                        {/* Ambient glow layer */}
                        <g filter="url(#sp-glow)" opacity="0.3">
                            <path d="M162 112 H214 V400 H162 Z M298 112 H350 V400 H298 Z M194 230 H318 V282 H194 Z" fill="url(#sp-red-front)" />
                        </g>

                        {/* Left Vertical Leg (back) */}
                        <path d="M162 112 H214 V400 H162 Z" fill="url(#sp-red-back)" />
                        <path d="M162 112 H172 V400 H162 Z" fill="url(#sp-highlight)" />

                        {/* Center Horizontal Ribbon */}
                        <path d="M194 230 H318 V282 H194 Z" fill="url(#sp-red-front)" filter="url(#sp-shadow)" />

                        {/* Right Vertical Leg (front) */}
                        <path d="M298 112 H350 V400 H298 Z" fill="url(#sp-red-front)" filter="url(#sp-shadow)" />
                        <path d="M340 112 H350 V400 H340 Z" fill="url(#sp-highlight)" />
                    </svg>
                </div>
            </div>
        </>
    )
}
