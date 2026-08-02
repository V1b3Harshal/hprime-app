import { cn } from "@/lib/utils"
import { BlueprintFrame } from "@/components/ui/decor-icon"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * RowSkeleton — Pixel-accurate clone of SwiperRow/ConfigRow.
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
                <div className="relative w-full flex flex-col gap-0.5 md:gap-1 py-0 group/slider overflow-hidden">
                    
                    {/* Row Header Skeleton */}
                    <div className="w-full px-1 relative z-10">
                        <Skeleton className="h-5 sm:h-6 md:h-7 w-36 md:w-48 rounded-md my-1" />
                    </div>

                    {/* Horizontal Card Row Skeleton (Exact SwiperRow responsive card widths & gap) */}
                    <div className="w-full flex overflow-x-hidden pb-3 md:pb-6 px-[0.25rem] gap-[0.5rem] md:gap-[0.75rem] lg:gap-[1rem]">
                        {[...Array(6)].map((_, i) => (
                            <div
                                key={i}
                                className="flex-shrink-0 w-[calc((100%-0.75rem)/2.3)] max-w-[9.25rem] sm:w-[calc((100%-1.5rem)/3.3)] sm:max-w-[10.5rem] md:w-[calc((100%-2.5rem)/4.5)] md:max-w-[12rem] lg:w-[calc((100%-4rem)/6)] lg:max-w-[12.5rem] landscape:w-[calc((100%-3rem)/4.8)] landscape:max-w-[10.5rem] h-auto aspect-[2/3] relative overflow-visible font-sans pt-0.5 pb-1.5"
                            >
                                <Skeleton className="w-full h-full aspect-[2/3] rounded-[14px] sm:rounded-[18px] flex flex-col justify-end p-2.5 sm:p-3">
                                    <div className="w-full flex flex-col gap-1.5 z-10 pointer-events-none">
                                        <Skeleton className="w-[85%] h-3.5 sm:h-4 rounded-sm bg-white/15" />
                                        <Skeleton className="w-[50%] h-2.5 sm:h-3 rounded-sm bg-white/10" />
                                    </div>
                                </Skeleton>
                            </div>
                        ))}
                    </div>
                </div>
            </BlueprintFrame>
        </div>
    )
}
