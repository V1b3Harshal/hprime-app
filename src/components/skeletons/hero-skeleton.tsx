import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

export function HeroSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn("relative w-full z-0", className)} data-uia="hero-skeleton">
            <div className="relative w-full min-h-[480px] sm:min-h-[540px] md:min-h-[620px] lg:min-h-[680px] max-h-[720px] landscape:min-h-[340px] landscape:max-h-[85vh] aspect-[16/11] sm:aspect-[21/9] overflow-hidden border-none bg-zinc-950">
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
                <div className="absolute inset-0 z-10 flex items-end pointer-events-none p-4 sm:p-6 md:p-8 lg:p-10 lg:pl-[8rem] pb-4 sm:pb-5 md:pb-6 landscape:p-3 landscape:pb-4 landscape:pl-8">
                    <div className="w-full max-w-[620px] pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-3 landscape:gap-2">
                        
                        {/* Logo / Title Placeholder */}
                        <Skeleton className="w-[170px] sm:w-[220px] md:w-[300px] lg:w-[380px] h-[38px] sm:h-[50px] md:h-[68px] lg:h-[84px] landscape:h-[44px] landscape:max-w-[220px] rounded-xl bg-white/10" />

                        {/* Metadata Row Placeholder */}
                        <div className="flex flex-row items-center gap-2">
                            <Skeleton className="w-12 h-6 rounded-md bg-white/10" />
                            <Skeleton className="w-14 h-6 rounded-md bg-amber-500/20" />
                            <Skeleton className="w-12 h-6 rounded-md bg-white/10" />
                        </div>

                        {/* Blurb Overview Placeholder */}
                        <div className="flex flex-col gap-1.5 w-full max-w-[520px] landscape:max-w-lg">
                            <Skeleton className="w-full h-3.5 sm:h-4 rounded-full bg-white/10" />
                            <Skeleton className="w-[85%] h-3.5 sm:h-4 rounded-full bg-white/10" />
                        </div>

                        {/* Action Buttons Placeholder */}
                        <div className="flex items-center gap-3 w-full pt-1 landscape:pt-0">
                            <Skeleton className="h-11 w-28 rounded-xl bg-red-600/40" />
                            <Skeleton className="h-11 w-11 rounded-xl bg-white/10 shrink-0" />
                            <Skeleton className="h-11 w-11 rounded-xl bg-white/10 shrink-0" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
