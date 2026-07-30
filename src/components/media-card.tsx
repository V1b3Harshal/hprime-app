import { cn } from "@/lib/utils"
import { getTmdbImage } from "@/lib/image-utils"
import { MovieMetadata } from "@/types/movie"
import { usePrefetch } from "@/hooks/use-prefetch"
import { useMediaModal } from "@/components/media-modal-provider"
import { useKillSwitch } from "@/hooks/use-kill-switch"
import { useState, useEffect, useId } from "react"
import { encodeShareToken } from "@/lib/obfuscation"

interface MediaCardProps {
    data?: MovieMetadata
    className?: string
    onClick?: () => void
    showTypeBadge?: boolean
    priority?: boolean
    isLoading?: boolean
    aspectRatio?: string
    isActive?: boolean
}

// Exact Figma Squircle superellipse SVG path definitions (smoothing: 0.6)
const SQUIRCLE_PATHS = {
    mobile: "M 94.4 0 c 8.9608 0 13.4413 0 16.8638 1.7439 a 16.0000 16.0000 0 0 1 6.9923 6.9923 c 1.7439 3.4226 1.7439 7.9030 1.7439 16.8638 L 120 142.4 c 0 8.9608 0 13.4413 -1.7439 16.8638 a 16.0000 16.0000 0 0 1 -6.9923 6.9923 c -3.4226 1.7439 -7.9030 1.7439 -16.8638 1.7439 L 25.6 168 c -8.9608 0 -13.4413 0 -16.8638 -1.7439 a 16.0000 16.0000 0 0 1 -6.9923 -6.9923 c -1.7439 -3.4226 -1.7439 -7.9030 -1.7439 -16.8638 L 0 25.6 c 0 -8.9608 0 -13.4413 1.7439 -16.8638 a 16.0000 16.0000 0 0 1 6.9923 -6.9923 c 3.4226 -1.7439 7.9030 -1.7439 16.8638 -1.7439 Z",
    tablet: "M 128 0 c 11.2011 0 16.8016 0 21.0798 2.1799 a 20.0000 20.0000 0 0 1 8.7403 8.7403 c 2.1799 4.2782 2.1799 9.8788 2.1799 21.0798 L 160 192 c 0 11.2011 0 16.8016 -2.1799 21.0798 a 20.0000 20.0000 0 0 1 -8.7403 8.7403 c -4.2782 2.1799 -9.8788 2.1799 -21.0798 2.1799 L 32 224 c -11.2011 0 -16.8016 0 -21.0798 -2.1799 a 20.0000 20.0000 0 0 1 -8.7403 -8.7403 c -2.1799 -4.2782 -2.1799 -9.8788 -2.1799 -21.0798 L 0 32 c 0 -11.2011 0 -16.8016 2.1799 -21.0798 a 20.0000 20.0000 0 0 1 8.7403 -8.7403 c 4.2782 -2.1799 9.8788 -2.1799 21.0798 -2.1799 Z",
    desktop: "M 158.4 0 c 14.5614 0 21.8420 0 27.4038 2.8338 a 26.0000 26.0000 0 0 1 11.3624 11.3624 c 2.8338 5.5617 2.8338 12.8424 2.8338 27.4038 L 200 238.4 c 0 14.5614 0 21.8420 -2.8338 27.4038 a 26.0000 26.0000 0 0 1 -11.3624 11.3624 c -5.5617 2.8338 -12.8424 2.8338 -27.4038 2.8338 L 41.6 280 c -14.5614 0 -21.8420 0 -27.4038 -2.8338 a 26.0000 26.0000 0 0 1 -11.3624 -11.3624 c -2.8338 -5.5617 -2.8338 -12.8424 -2.8338 -27.4038 L 0 41.6 c 0 -14.5614 0 -21.8420 2.8338 -27.4038 a 26.0000 26.0000 0 0 1 11.3624 -11.3624 c 5.5617 -2.8338 12.8424 -2.8338 27.4038 -2.8338 Z",
}

export function MediaCard({ data, className, onClick, showTypeBadge = false, priority = false, isLoading = false, aspectRatio = '2/3', isActive = false }: MediaCardProps) {
    const { prefetchMedia } = usePrefetch()
    const { isBanned } = useKillSwitch()
    const rawId = useId()
    const uniqueId = rawId.replace(/:/g, "")
    
    const [realtimeProgress, setRealtimeProgress] = useState<number | undefined>(data?.completion_percentage)

    useEffect(() => {
        if (!data?.id) return;
        
        const handleProgressUpdate = (e: CustomEvent) => {
            if (e.detail.mediaId === data.id.toString()) {
                setRealtimeProgress(e.detail.completionPercentage);
            }
        }

        window.addEventListener('hprime:progress-updated' as any, handleProgressUpdate as any)
        return () => window.removeEventListener('hprime:progress-updated' as any, handleProgressUpdate as any)
    }, [data?.id])

    if (isLoading) {
        return (
            <div
                className={cn("w-full aspect-[2/3] bg-[#18181b] animate-pulse relative overflow-hidden", className)}
            >
                <svg viewBox="0 0 120 168" className="w-full h-full">
                    <defs>
                        <clipPath id={`sk-m-${uniqueId}`}>
                            <path d={SQUIRCLE_PATHS.mobile} />
                        </clipPath>
                    </defs>
                    <rect width="120" height="168" fill="#18181b" clipPath={`url(#sk-m-${uniqueId})`} />
                </svg>
            </div>
        )
    }

    if (!data) return null;

    const posterPath = data.posterPath || data.backdropPath
    const imageUrl = getTmdbImage(posterPath, 'w342')
    const type = data.type || "movie"

    const content = (
        <div
            className={cn(
                "relative w-full aspect-[2/3] overflow-hidden rounded-[14px] sm:rounded-[18px] lg:rounded-[22px] transition-all duration-300 font-sans group/poster",
                isActive ? "opacity-100" : "hover:opacity-90"
            )}
        >
            {/* Mobile SVG Card (0 0 120 168) */}
            <svg viewBox="0 0 120 168" className="block md:hidden w-full h-full select-none pointer-events-none">
                <defs>
                    <clipPath id={`mc-mobile-${uniqueId}`}>
                        <path d={SQUIRCLE_PATHS.mobile} />
                    </clipPath>
                </defs>
                <rect width="120" height="168" fill="#18181b" clipPath={`url(#mc-mobile-${uniqueId})`} />
                {imageUrl && (
                    <image
                        href={imageUrl}
                        width="120"
                        height="168"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#mc-mobile-${uniqueId})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                )}
                {isActive && (
                    <path
                        fill="none"
                        stroke="rgba(229, 9, 20, 0.9)"
                        strokeWidth="4"
                        d={SQUIRCLE_PATHS.mobile}
                        vectorEffect="non-scaling-stroke"
                    />
                )}
            </svg>

            {/* Tablet SVG Card (0 0 160 224) */}
            <svg viewBox="0 0 160 224" className="hidden md:block lg:hidden w-full h-full select-none pointer-events-none">
                <defs>
                    <clipPath id={`mc-tablet-${uniqueId}`}>
                        <path d={SQUIRCLE_PATHS.tablet} />
                    </clipPath>
                </defs>
                <rect width="160" height="224" fill="#18181b" clipPath={`url(#mc-tablet-${uniqueId})`} />
                {imageUrl && (
                    <image
                        href={imageUrl}
                        width="160"
                        height="224"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#mc-tablet-${uniqueId})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                )}
                {isActive && (
                    <path
                        fill="none"
                        stroke="rgba(229, 9, 20, 0.9)"
                        strokeWidth="4"
                        d={SQUIRCLE_PATHS.tablet}
                        vectorEffect="non-scaling-stroke"
                    />
                )}
            </svg>

            {/* Desktop SVG Card (0 0 200 280) */}
            <svg viewBox="0 0 200 280" className="hidden lg:block w-full h-full select-none pointer-events-none">
                <defs>
                    <clipPath id={`mc-desktop-${uniqueId}`}>
                        <path d={SQUIRCLE_PATHS.desktop} />
                    </clipPath>
                </defs>
                <rect width="200" height="280" fill="#18181b" clipPath={`url(#mc-desktop-${uniqueId})`} />
                {imageUrl && (
                    <image
                        href={imageUrl}
                        width="200"
                        height="280"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#mc-desktop-${uniqueId})`}
                        className="w-full h-full select-none pointer-events-none"
                    />
                )}
                {isActive && (
                    <path
                        fill="none"
                        stroke="rgba(229, 9, 20, 0.9)"
                        strokeWidth="4"
                        d={SQUIRCLE_PATHS.desktop}
                        vectorEffect="non-scaling-stroke"
                    />
                )}
            </svg>

            {/* Fallback Text if No Image */}
            {!imageUrl && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-3 text-center select-none">
                    <span className="text-xs sm:text-sm font-semibold text-white/70 line-clamp-3">{data.title}</span>
                </div>
            )}

            {/* Type Badge Overlay */}
            {(showTypeBadge || type === 'person') && (
                <div
                    className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-black/70 backdrop-blur-md rounded-md text-[9px] font-black text-white/90 uppercase tracking-wider z-20"
                >
                    {type === 'person' ? 'PERSON' : type === 'tv' ? 'TV' : 'MOVIE'}
                </div>
            )}

            {/* Progress Bar overlay */}
            {realtimeProgress !== undefined && realtimeProgress > 0 && (
                <div className="absolute bottom-2 left-2 right-2 h-1 bg-white/20 overflow-hidden z-20 rounded-full">
                    <div
                        className="h-full bg-red-600 rounded-full"
                        style={{ width: `${Math.max(realtimeProgress, 5)}%` }}
                    />
                </div>
            )}
        </div>
    )

    if (onClick) {
        return (
            <button
                onClick={(e) => {
                    e.preventDefault();
                    onClick?.();
                }}
                className={cn("relative block w-full focus:outline-none group/card hover:z-50 cursor-pointer", className)}
            >
                {content}
            </button>
        )
    }

    const modal = useMediaModal()
    const token = encodeShareToken(data.id, type as any)

    return (
        <a
            href={`/?s=${token}`}
            onClick={(e) => {
                if (isBanned(data.id)) return;
                e.preventDefault()
                modal.openModal(data.id, (data.type || type || 'movie') as any)
            }}
            onMouseEnter={() => {
                if (isBanned(data.id)) return;
                prefetchMedia(data.type === 'tv' ? 'tv' : 'movie', data.id)
            }}
            className={cn("relative block w-full focus:outline-none group/card hover:z-50 cursor-pointer", className)}
        >
            {content}
        </a>
    )
}
