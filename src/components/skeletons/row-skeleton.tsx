import { cn } from "@/lib/utils"
import { BlueprintFrame } from "@/components/ui/decor-icon"

/**
 * RowSkeleton — Pixel-accurate clone of SwiperRow.
 * Matches live card dimensions, responsive sizing, squircle clipping, and zero layout shift.
 */
export function RowSkeleton({ className, noPadding = false }: { className?: string, noPadding?: boolean }) {
    return (
        <div className={cn(
            "w-full max-w-[1920px] mx-auto my-0",
            !noPadding ? "px-6 md:px-16 lg:px-[9.25rem]" : "px-2 sm:px-4 md:px-8",
            className
        )}>
            <BlueprintFrame showDecorIcons={true} hideBottomLine={true} hideBottomCorners={true} offsetPx={14} className="w-full">
                <div className="relative w-full flex flex-col gap-1.5 md:gap-2 py-1.5 md:py-2 group/slider overflow-hidden rounded-xl">
                    
                    {/* Row Header Skeleton */}
                    <div className="flex items-center justify-between px-3 md:px-5 pt-1 pb-1">
                        <div className="h-5 md:h-6 w-36 md:w-48 bg-zinc-800/90 rounded-md skeleton-box" />
                    </div>

                    {/* Horizontal Card Row Skeleton (Exact SwiperRow responsive card widths & gap) */}
                    <div className="w-full flex overflow-x-hidden gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem] pl-[0.5rem] pr-[1.75rem] md:pr-[2.25rem] lg:pr-[2.5rem] py-2">
                        {[...Array(6)].map((_, i) => (
                            <div
                                key={i}
                                className="flex-shrink-0 w-[calc((100%-1.0rem)/3)] max-w-[7rem] md:w-[calc((100%-3.0rem)/5)] md:max-w-[8.75rem] lg:w-[calc((100%-6.0rem)/7)] lg:max-w-[11.25rem] h-auto aspect-[2/3] snap-start relative overflow-visible font-sans py-2"
                            >
                                <div className="w-full h-full aspect-[2/3] rounded-[14px] sm:rounded-[18px] border border-white/10 bg-zinc-900/90 overflow-hidden shadow-lg skeleton-box flex flex-col justify-end p-2.5 sm:p-3">
                                    {/* Card Inner Bottom Title & Rating Skeleton */}
                                    <div className="w-full flex flex-col gap-1.5 z-10 pointer-events-none">
                                        <div className="w-[85%] h-3.5 sm:h-4 bg-white/15 rounded-sm skeleton-box" />
                                        <div className="w-[50%] h-2.5 sm:h-3 bg-white/10 rounded-sm skeleton-box" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </BlueprintFrame>
        </div>
    )
}
