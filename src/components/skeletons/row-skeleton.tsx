import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * RowSkeleton — Pixel-accurate clone of atomic SwiperRow.
 * Matches live card dimensions, responsive sizing, optical margins, and zero layout shift.
 */
export function RowSkeleton({ className, noPadding = false }: { className?: string, noPadding?: boolean }) {
    return (
        <section className={cn("w-full max-w-[1920px] mx-auto py-1", className)}>
            {/* Section Header Skeleton */}
            <div className={cn("w-full flex items-center justify-between mb-2.5 sm:mb-3", noPadding ? "px-2 sm:px-4" : "px-4 sm:px-6 md:px-8")}>
                <Skeleton className="h-5 sm:h-6 md:h-7 w-32 sm:w-44 rounded-lg bg-white/10" />
            </div>

            {/* Horizontal Track Skeleton */}
            <div className="relative w-full overflow-hidden">
                <div
                    className={cn(
                        "w-full flex overflow-x-hidden pb-4",
                        "gap-3 sm:gap-4 md:gap-5",
                        noPadding ? "px-2 sm:px-4" : "px-4 sm:px-6 md:px-8"
                    )}
                >
                    {[...Array(6)].map((_, i) => (
                        <div
                            key={i}
                            className={cn(
                                "shrink-0 h-auto aspect-[2/3] relative",
                                "w-[114px] xs:w-[124px] sm:w-[138px] md:w-[155px] lg:w-[172px] xl:w-[185px]",
                                "landscape:w-[130px] sm:landscape:w-[145px] md:landscape:w-[160px]"
                            )}
                        >
                            <Skeleton className="w-full h-full aspect-[2/3] rounded-2xl bg-zinc-900 border border-white/5" />
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
