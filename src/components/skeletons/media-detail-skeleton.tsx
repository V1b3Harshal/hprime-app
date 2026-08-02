import React from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"

export function MediaDetailSkeleton() {
    return (
        <div className="flex-1 flex flex-col relative overflow-hidden bg-zinc-950 min-h-[480px] sm:min-h-[540px] md:min-h-[600px]">
            {/* Backdrop placeholder */}
            <div className="absolute inset-0 bg-zinc-950" />
            <div
                className="absolute inset-0 w-full md:w-[80%]"
                style={{ background: 'linear-gradient(to right, rgba(10,10,12,0.95) 0%, rgba(10,10,12,0.7) 50%, transparent 100%)' }}
            />

            {/* Content skeleton — mirrors real MediaDetailModal layout */}
            <div className="relative z-20 flex flex-col h-full w-full p-4 md:p-8 lg:p-12 pb-5 sm:pb-6 pt-12 sm:pt-16 md:pt-24 justify-end">
                <div className="w-full max-w-[620px] flex flex-col gap-3 sm:gap-4">
                    {/* Logo / Title Placeholder */}
                    <Skeleton className="w-[180px] sm:w-[240px] md:w-[320px] h-[40px] sm:h-[54px] md:h-[70px] rounded-xl" />

                    {/* Metadata Row Placeholder */}
                    <div className="flex flex-row items-center gap-2.5">
                        <AppleSquirclePanel radius={10} bgColor="rgba(255,255,255,0.08)" strokeWidth={0} className="px-3 py-1">
                            <Skeleton className="w-12 h-4 bg-white/10" />
                        </AppleSquirclePanel>
                        <AppleSquirclePanel radius={10} bgColor="rgba(245,158,11,0.12)" strokeWidth={0} className="px-3 py-1">
                            <Skeleton className="w-14 h-4 bg-amber-500/20" />
                        </AppleSquirclePanel>
                        <AppleSquirclePanel radius={10} bgColor="rgba(255,255,255,0.08)" strokeWidth={0} className="px-3 py-1">
                            <Skeleton className="w-10 h-4 bg-white/10" />
                        </AppleSquirclePanel>
                    </div>

                    {/* Description overview lines */}
                    <div className="flex flex-col gap-1.5 w-full max-w-[520px]">
                        <Skeleton className="w-full h-3.5 sm:h-4 rounded-full" />
                        <Skeleton className="w-[90%] h-3.5 sm:h-4 rounded-full" />
                        <Skeleton className="w-[75%] h-3.5 sm:h-4 rounded-full" />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3 w-full pt-1">
                        <AppleSquirclePanel radius={16} bgColor="rgba(220,38,38,0.4)" strokeWidth={0} className="h-11 px-6 flex items-center justify-center">
                            <Skeleton className="w-24 h-4 bg-red-400/30" />
                        </AppleSquirclePanel>
                        <AppleSquirclePanel radius={14} bgColor="rgba(255,255,255,0.08)" strokeWidth={0} className="h-11 w-11 flex items-center justify-center shrink-0">
                            <Skeleton className="w-5 h-5 bg-white/15 rounded-md" />
                        </AppleSquirclePanel>
                        <AppleSquirclePanel radius={14} bgColor="rgba(255,255,255,0.08)" strokeWidth={0} className="h-11 w-11 flex items-center justify-center shrink-0">
                            <Skeleton className="w-5 h-5 bg-white/15 rounded-md" />
                        </AppleSquirclePanel>
                    </div>
                </div>
            </div>
        </div>
    )
}
