"use client"

import React, { useState } from "react"
import { cn } from "@/lib/utils"

interface AnimatedHPrimeLogoProps {
    className?: string
    animateOnMount?: boolean
}

export function AnimatedHPrimeLogo({ 
    className = "h-7 md:h-8 w-auto", 
    animateOnMount = true 
}: AnimatedHPrimeLogoProps) {
    const [isHovered, setIsHovered] = useState(false)

    return (
        <div 
            className={cn("relative inline-flex items-center justify-center cursor-pointer select-none group/logo", className)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <svg
                viewBox="0 0 512 512"
                className="w-full h-full object-contain overflow-visible"
                aria-label="HPRIME Logo"
            >
                <defs>
                    {/* Front Ribbon Silk Crimson Gradient */}
                    <linearGradient id="animated-red-front" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FF2E3A" />
                        <stop offset="45%" stopColor="#E50914" />
                        <stop offset="100%" stopColor="#7B0007" />
                    </linearGradient>

                    {/* Back Ribbon Fold Gradient (Depth Shadow) */}
                    <linearGradient id="animated-red-back" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#B80711" />
                        <stop offset="100%" stopColor="#4D0004" />
                    </linearGradient>

                    {/* Specular Bevel Line Highlight */}
                    <linearGradient id="animated-highlight" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
                    </linearGradient>

                    {/* 3D Occlusion Shadow Filter */}
                    <filter id="animated-shadow" x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow dx="-5" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.75" />
                    </filter>

                    {/* Ambient Crimson Aura Glow */}
                    <filter id="animated-glow" x="-30%" y="-30%" width="160%" height="160%">
                        <feGaussianBlur stdDeviation="14" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>

                {/* Ambient Red Glow Layer */}
                <g filter="url(#animated-glow)" opacity={isHovered ? 0.45 : 0.22} className="transition-opacity duration-200">
                    <path d="M162 112 H214 V400 H162 Z M298 112 H350 V400 H298 Z M194 230 H318 V282 H194 Z" fill="url(#animated-red-front)" />
                </g>

                {/* RIBBON LAYER 1: Left Vertical Leg (Unfolds first) */}
                <path
                    d="M162 112 H214 V400 H162 Z"
                    fill="url(#animated-red-back)"
                    className={cn(
                        "origin-top transition-all duration-300 ease-out",
                        animateOnMount ? "animate-in fade-in slide-in-from-top-4 duration-200" : ""
                    )}
                />
                <path d="M162 112 H172 V400 H162 Z" fill="url(#animated-highlight)" />

                {/* RIBBON LAYER 2: Center Horizontal Ribbon Fold (Unfolds across) */}
                <path
                    d="M194 230 H318 V282 H194 Z"
                    fill="url(#animated-red-front)"
                    filter="url(#animated-shadow)"
                    className={cn(
                        "origin-left transition-all duration-300 ease-out",
                        animateOnMount ? "animate-in fade-in zoom-in-95 duration-200 delay-75" : "",
                        isHovered ? "brightness-110" : ""
                    )}
                />

                {/* RIBBON LAYER 3: Right Vertical Leg (Unfolds last) */}
                <path
                    d="M298 112 H350 V400 H298 Z"
                    fill="url(#animated-red-front)"
                    filter="url(#animated-shadow)"
                    className={cn(
                        "origin-top transition-all duration-300 ease-out",
                        animateOnMount ? "animate-in fade-in slide-in-from-top-4 duration-200 delay-150" : "",
                        isHovered ? "brightness-110 scale-[1.02] origin-center" : ""
                    )}
                />
                <path d="M340 112 H350 V400 H340 Z" fill="url(#animated-highlight)" />
            </svg>
        </div>
    )
}
