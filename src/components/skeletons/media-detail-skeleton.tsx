export function MediaDetailSkeleton() {
    return (
        <div className="flex-1 flex flex-col relative overflow-hidden">
            {/* Backdrop skeleton */}
            <div className="absolute inset-0 bg-zinc-900 animate-pulse" />
            {/* Left-side gradient mask */}
            <div className="absolute inset-0 w-[80%]"
                style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 40%, transparent 100%)' }}
            />

            {/* Content skeleton — mirrors real layout */}
            <div className="relative z-20 flex flex-col h-full w-full pl-4 pr-4 md:pl-8 md:pr-8 lg:pl-[7.25rem] lg:pr-[7.25rem] pb-4 pt-4 md:pt-6">
                <div className="flex-1 min-h-[10px]" />

                <div className="w-full max-w-[95%] sm:max-w-[500px] lg:max-w-[700px] flex flex-col gap-3 md:gap-4">
                    {/* Title */}
                    <div className="space-y-2">
                        <div className="h-8 md:h-10 w-64 md:w-96 bg-white/10 rounded-lg animate-pulse" />
                        <div className="h-4 w-32 bg-white/6 rounded animate-pulse" />
                    </div>

                    {/* Badge pills */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="h-5 sm:h-6 w-16 bg-white/10 rounded-md animate-pulse" />
                        <div className="h-5 sm:h-6 w-12 bg-white/10 rounded-md animate-pulse" />
                        <div className="h-5 sm:h-6 w-20 bg-white/10 rounded-md animate-pulse" />
                        <div className="h-5 sm:h-6 w-14 bg-white/10 rounded-md animate-pulse" />
                    </div>

                    {/* Description lines */}
                    <div className="space-y-2">
                        <div className="h-3 sm:h-3.5 w-full bg-white/6 rounded animate-pulse" />
                        <div className="h-3 sm:h-3.5 w-[95%] bg-white/6 rounded animate-pulse" />
                        <div className="h-3 sm:h-3.5 w-[80%] bg-white/6 rounded animate-pulse" />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 md:gap-3 mt-1">
                        <div className="h-9 md:h-11 w-32 md:w-40 bg-white/15 rounded-xl animate-pulse" />
                        <div className="h-9 md:h-11 w-9 md:w-11 bg-white/10 rounded-xl animate-pulse" />
                        <div className="h-9 md:h-11 w-9 md:w-11 bg-white/10 rounded-xl animate-pulse" />
                    </div>
                </div>
            </div>
        </div>
    )
}
