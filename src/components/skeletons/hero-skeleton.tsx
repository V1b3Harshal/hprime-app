import React from "react"
import { cn } from "@/lib/utils"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { BlueprintFrame } from "@/components/ui/decor-icon"

export function HeroSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn("relative w-full z-0", className)} data-uia="hero-skeleton">
            <div className="px-2 sm:px-4 md:px-8">
                <div className="relative h-[calc(100dvh-56px)] sm:portrait:h-[calc(100dvh-68px)] md:h-[calc(100dvh-88px)] min-h-0 portrait:min-h-[420px] sm:portrait:min-h-[520px] max-h-[880px] w-full">
                    <AppleSquirclePanel
                        radius={22}
                        topOnly={true}
                        bgColor="rgba(9, 9, 11, 0.96)"
                        className="w-full h-full backdrop-blur-2xl rounded-t-[14px] sm:rounded-t-[22px] rounded-b-none overflow-hidden shadow-2xl skeleton-box"
                    >
                        {/* Shimmer Base Background */}
                        <div className="absolute inset-0 bg-[#121215]" />

                        {/* Mask Image Dissolve Overlay matching HeroHeader */}
                        <div 
                            className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/40 to-black/90 pointer-events-none"
                            style={{
                                maskImage: 'linear-gradient(to bottom, black 0%, black 55%, rgba(0, 0, 0, 0.5) 78%, transparent 95%)',
                                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 55%, rgba(0, 0, 0, 0.5) 78%, transparent 95%)'
                            }}
                        />

                        {/* Inner Content Grid */}
                        <div className="relative z-10 w-full h-full flex flex-col justify-end p-4 sm:p-6 md:p-8 lg:p-14 lg:pl-[7.25rem]">
                            <div className="flex flex-col gap-3 sm:gap-4 max-w-full sm:max-w-[480px] md:max-w-[560px] lg:max-w-[640px]">
                                
                                {/* Logo / Title Placeholder */}
                                <div className="w-[180px] sm:w-[240px] md:w-[320px] h-[50px] sm:h-[70px] md:h-[84px] bg-white/10 rounded-xl mb-1 skeleton-box" />

                                {/* Metadata Chips Placeholder */}
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="w-16 h-6 bg-white/10 rounded-md skeleton-box" />
                                    <div className="w-12 h-6 bg-white/10 rounded-md skeleton-box" />
                                    <div className="w-14 h-6 bg-white/10 rounded-md skeleton-box" />
                                    <div className="w-20 h-6 bg-white/10 rounded-md skeleton-box" />
                                </div>

                                {/* Overview / Blurb Lines Placeholder */}
                                <div className="flex flex-col gap-2 w-full mt-1">
                                    <div className="w-full h-4 bg-white/10 rounded skeleton-box" />
                                    <div className="w-[85%] h-4 bg-white/10 rounded skeleton-box" />
                                    <div className="w-[60%] h-4 bg-white/10 rounded skeleton-box hidden sm:block" />
                                </div>

                                {/* Action Buttons Placeholder (Exact BlueprintFrame h-11 match) */}
                                <div className="flex items-center gap-3.5 pt-2 sm:pt-3">
                                    {/* Play Button Skeleton */}
                                    <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                                        <div className="h-11 w-32 sm:w-36 bg-red-950/30 skeleton-box rounded-none" />
                                    </BlueprintFrame>
                                    {/* My List Button Skeleton */}
                                    <BlueprintFrame offsetPx={14} linesColor="bg-blue-500/40">
                                        <div className="h-11 w-11 bg-blue-950/30 skeleton-box rounded-none" />
                                    </BlueprintFrame>
                                    {/* Share Button Skeleton */}
                                    <BlueprintFrame offsetPx={14} linesColor="bg-emerald-500/40">
                                        <div className="h-11 w-11 bg-emerald-950/30 skeleton-box rounded-none" />
                                    </BlueprintFrame>
                                </div>
                            </div>
                        </div>
                    </AppleSquirclePanel>
                </div>
            </div>
        </div>
    )
}
