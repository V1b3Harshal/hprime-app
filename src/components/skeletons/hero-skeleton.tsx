import React from "react"
import { cn } from "@/lib/utils"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { BlueprintFrame } from "@/components/ui/decor-icon"
import { Skeleton } from "@/components/ui/skeleton"

export function HeroSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn("relative w-full z-0", className)} data-uia="hero-skeleton">
            <div className="px-2 sm:px-4 md:px-8">
                <AppleSquirclePanel
                    radius={22}
                    topOnly={true}
                    bgColor="transparent"
                    className="relative w-full min-h-[360px] sm:min-h-[440px] md:min-h-[500px] max-h-[620px] aspect-[16/10] sm:aspect-[21/9] overflow-hidden rounded-t-[16px] sm:rounded-t-[22px] rounded-b-none border-none bg-zinc-950"
                >
                    {/* Shimmer Base Background */}
                    <div className="absolute inset-0 bg-zinc-950 z-0" />

                    {/* Gradient Dissolve Overlay matching HeroHeader */}
                    <div 
                        className="absolute inset-0 z-0 bg-gradient-to-b from-transparent via-black/40 to-black/90 pointer-events-none"
                        style={{
                            maskImage: 'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)',
                            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)'
                        }}
                    />

                    {/* Content Overlay (Exact 1:1 match with HeroHeader layout) */}
                    <div className="absolute inset-0 z-10 flex items-end pointer-events-none p-4 sm:p-6 md:p-8 lg:p-12 lg:pl-[7.25rem] landscape:p-3 landscape:pb-4 landscape:pl-8">
                        <div className="w-full max-w-[620px] pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-3 landscape:gap-2">
                            
                            {/* Logo / Title Placeholder */}
                            <Skeleton className="w-[170px] sm:w-[220px] md:w-[300px] lg:w-[380px] h-[38px] sm:h-[50px] md:h-[68px] lg:h-[84px] landscape:h-[44px] landscape:max-w-[220px] rounded-xl" />

                            {/* Metadata Row Placeholder */}
                            <div className="flex flex-row items-center gap-2.5">
                                <BlueprintFrame offsetPx={9}>
                                    <Skeleton className="w-14 h-5 sm:h-6 rounded-none bg-zinc-900/90" />
                                </BlueprintFrame>
                                <BlueprintFrame offsetPx={9} linesColor="bg-amber-500/40" decorColor="stroke-amber-500 text-amber-500">
                                    <Skeleton className="w-16 h-5 sm:h-6 rounded-none bg-amber-500/10" />
                                </BlueprintFrame>
                                <BlueprintFrame offsetPx={9}>
                                    <Skeleton className="w-10 h-5 sm:h-6 rounded-none bg-zinc-900/90" />
                                </BlueprintFrame>
                            </div>

                            {/* Blurb Overview Placeholder */}
                            <div className="flex flex-col gap-1.5 w-full max-w-[520px] landscape:max-w-lg">
                                <Skeleton className="w-full h-3.5 sm:h-4 rounded" />
                                <Skeleton className="w-[85%] h-3.5 sm:h-4 rounded" />
                            </div>

                            {/* Action Buttons Placeholder */}
                            <div className="flex items-center gap-3 w-full pt-1 landscape:pt-0">
                                <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                                    <Skeleton className="h-11 landscape:h-10 px-5 sm:px-6 w-[120px] sm:w-[140px] bg-red-950/40 rounded-none" />
                                </BlueprintFrame>
                                <BlueprintFrame offsetPx={14} linesColor="bg-zinc-700/40">
                                    <Skeleton className="h-11 w-11 landscape:h-10 landscape:w-10 rounded-none" />
                                </BlueprintFrame>
                                <BlueprintFrame offsetPx={14} linesColor="bg-zinc-700/40">
                                    <Skeleton className="h-11 w-11 landscape:h-10 landscape:w-10 rounded-none" />
                                </BlueprintFrame>
                            </div>
                        </div>
                    </div>
                </AppleSquirclePanel>
            </div>
        </div>
    )
}
