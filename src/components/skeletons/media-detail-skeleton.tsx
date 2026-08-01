import React from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { BlueprintFrame } from "@/components/ui/decor-icon"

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
                        <BlueprintFrame offsetPx={9}>
                            <Skeleton className="w-14 h-5 sm:h-6 rounded-none" />
                        </BlueprintFrame>
                        <BlueprintFrame offsetPx={9} linesColor="bg-amber-500/40" decorColor="stroke-amber-500 text-amber-500">
                            <Skeleton className="w-16 h-5 sm:h-6 rounded-none bg-amber-500/10" />
                        </BlueprintFrame>
                        <BlueprintFrame offsetPx={9}>
                            <Skeleton className="w-10 h-5 sm:h-6 rounded-none" />
                        </BlueprintFrame>
                    </div>

                    {/* Description overview lines */}
                    <div className="flex flex-col gap-1.5 w-full max-w-[520px]">
                        <Skeleton className="w-full h-3.5 sm:h-4 rounded" />
                        <Skeleton className="w-[90%] h-3.5 sm:h-4 rounded" />
                        <Skeleton className="w-[75%] h-3.5 sm:h-4 rounded" />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3 w-full pt-1">
                        <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                            <Skeleton className="h-11 px-5 sm:px-6 w-[130px] sm:w-[150px] bg-red-950/40 rounded-none" />
                        </BlueprintFrame>
                        <BlueprintFrame offsetPx={14} linesColor="bg-zinc-700/40">
                            <Skeleton className="h-11 w-11 rounded-none" />
                        </BlueprintFrame>
                        <BlueprintFrame offsetPx={14} linesColor="bg-zinc-700/40">
                            <Skeleton className="h-11 w-11 rounded-none" />
                        </BlueprintFrame>
                    </div>
                </div>
            </div>
        </div>
    )
}
