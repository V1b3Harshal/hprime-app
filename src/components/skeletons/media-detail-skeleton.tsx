import React from "react"
import { Skeleton } from "@/components/ui/skeleton"

export function MediaDetailSkeleton() {
    return (
        <div className="flex-1 flex flex-col relative overflow-hidden bg-zinc-950">
            {/* Backdrop placeholder */}
            <div className="absolute inset-0 bg-zinc-950" />
            <div
                className="absolute inset-0 w-full md:w-[80%]"
                style={{ background: 'linear-gradient(to right, rgba(10,10,12,0.95) 0%, rgba(10,10,12,0.7) 50%, transparent 100%)' }}
            />

            {/* Content skeleton — mirrors real MediaDetailModal layout */}
            <div className="relative z-20 flex flex-col h-full w-full p-4 sm:p-6 md:p-8 lg:p-12 lg:pl-[7.25rem] pb-6 pt-4 md:pt-6">
                <div className="flex-1 min-h-[20px]" />

                <div className="w-full max-w-[620px] flex flex-col gap-3 sm:gap-4">
                    {/* Logo / Title Placeholder */}
                    <Skeleton className="w-[180px] sm:w-[240px] md:w-[320px] h-[40px] sm:h-[54px] md:h-[70px] rounded-xl" />

                    {/* Metadata Row Placeholder */}
                    <div className="flex flex-row items-center gap-2.5">
                        <Skeleton className="w-14 h-6 rounded-full bg-white/10" />
                        <Skeleton className="w-16 h-6 rounded-full bg-amber-500/20" />
                        <Skeleton className="w-10 h-6 rounded-full bg-white/10" />
                    </div>

                    {/* Description overview lines */}
                    <div className="flex flex-col gap-1.5 w-full max-w-[520px]">
                        <Skeleton className="w-full h-3.5 sm:h-4 rounded-full" />
                        <Skeleton className="w-[90%] h-3.5 sm:h-4 rounded-full" />
                        <Skeleton className="w-[75%] h-3.5 sm:h-4 rounded-full" />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3 w-full pt-1">
                        <Skeleton className="h-11 px-5 sm:px-6 w-[130px] sm:w-[150px] bg-red-600/40 rounded-full" />
                        <Skeleton className="h-11 w-11 rounded-full bg-white/10" />
                        <Skeleton className="h-11 w-11 rounded-full bg-white/10" />
                    </div>
                </div>
            </div>
        </div>
    )
}
