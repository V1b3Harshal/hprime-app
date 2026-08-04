import { cn } from "@/lib/utils"
import { getTmdbImage, getContentWorkerUrl } from "@/lib/image-utils"
import { MovieMetadata } from "@/types/movie"
import { usePrefetch } from "@/hooks/use-prefetch"
import { useMediaModal } from "@/components/media-modal-provider"
import { useKillSwitch } from "@/hooks/use-kill-switch"
import { useState, useEffect, useMemo, memo } from "react"
import { encodeShareToken } from "@/lib/obfuscation"
import { haptics } from "@/lib/haptics"
import { SmoothCorners } from "@lisse/react"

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

export const MediaCard = memo(function MediaCard({ data, className, onClick, showTypeBadge = false, priority = false, isLoading = false, aspectRatio = '2/3', isActive = false }: MediaCardProps) {
    const { prefetchMedia } = usePrefetch()
    const { isBanned } = useKillSwitch()
    
    const [realtimeProgress, setRealtimeProgress] = useState<number | undefined>(data?.completion_percentage)
    const [isImageLoaded, setIsImageLoaded] = useState<boolean>(false)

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
            <SmoothCorners
                corners={{ radius: 18, smoothing: 0.8 }}
                className={cn("w-full aspect-[2/3] bg-zinc-900 animate-pulse relative overflow-hidden", className)}
            />
        )
    }

    if (!data) return null;

    const rawData = data as unknown as Record<string, unknown>
    const posterPath = data.posterPath || (rawData?.poster_path as string) || data.backdropPath || (rawData?.backdrop_path as string)
    const cleanPosterPath = posterPath ? (posterPath.startsWith('/') ? posterPath : `/${posterPath}`) : ""

    const imageUrl = useMemo(() => {
        if (!cleanPosterPath) return null
        if (cleanPosterPath.startsWith('http')) return cleanPosterPath
        return getTmdbImage(cleanPosterPath, 'w342')
    }, [cleanPosterPath])

    const fallbackImageUrl = useMemo(() => {
        if (!cleanPosterPath) return undefined
        return `${getContentWorkerUrl()}/image/t/p/w342${cleanPosterPath}`
    }, [cleanPosterPath])

    const type = data.type || (rawData?.media_type as string) || 'movie'

    const content = (
        <SmoothCorners
            corners={{ radius: 18, smoothing: 0.8 }}
            className={cn(
                "w-full h-full relative overflow-hidden bg-zinc-900 shadow-md group-hover/card:shadow-xl transition-all duration-300 border border-white/5 group-hover/card:border-white/20 select-none",
                isActive && "ring-2 ring-red-600 ring-offset-2 ring-offset-black"
            )}
            style={{ aspectRatio: aspectRatio || '2/3' }}
        >
            {/* Base Image */}
            {imageUrl && (
                <>
                    {!isImageLoaded && (
                        <div className="absolute inset-0 bg-zinc-900 animate-pulse z-0" />
                    )}
                    <img
                        key={imageUrl}
                        src={imageUrl}
                        alt={data.title || "Media Poster"}
                        loading={priority ? "eager" : "lazy"}
                        decoding="async"
                        onLoad={() => setIsImageLoaded(true)}
                        onError={(e) => {
                            if (fallbackImageUrl && e.currentTarget.src !== fallbackImageUrl) {
                                e.currentTarget.src = fallbackImageUrl
                            }
                        }}
                        className={cn(
                            "absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-150 ease-out group-hover/card:scale-[1.02] select-none pointer-events-none",
                            isImageLoaded ? "opacity-100" : "opacity-0"
                        )}
                    />
                </>
            )}

            {/* Fallback Text if No Image */}
            {!imageUrl && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-3 text-center select-none bg-zinc-900">
                    <span className="text-xs sm:text-sm font-semibold text-white/70 line-clamp-3">{data.title}</span>
                </div>
            )}

            {/* Subtle Glass Hover Shine */}
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none z-10" />

            {/* Type Badge Overlay */}
            {(showTypeBadge || type === 'person') && (
                <div
                    className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-black/80 backdrop-blur-md rounded-md text-[9px] font-black text-white/90 uppercase tracking-wider z-20 shadow-md border border-white/10"
                >
                    {type === 'person' ? 'PERSON' : type === 'tv' ? 'TV' : 'MOVIE'}
                </div>
            )}

            {/* Progress Bar overlay */}
            {realtimeProgress !== undefined && realtimeProgress > 0 && (
                <div className="absolute bottom-2 left-2 right-2 h-1 bg-white/20 overflow-hidden z-20 rounded-full shadow-sm">
                    <div
                        className="h-full bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.8)]"
                        style={{ width: `${Math.max(realtimeProgress, 5)}%` }}
                    />
                </div>
            )}
        </SmoothCorners>
    )

    if (onClick) {
        return (
            <button
                onClick={(e) => {
                    e.preventDefault();
                    haptics.light()
                    onClick?.();
                }}
                onTouchStart={() => {
                    if (data?.id && !isBanned(data.id)) {
                        prefetchMedia((data.type || type || 'movie') as any, data.id)
                    }
                }}
                className={cn("relative block w-full focus:outline-none group/card hover:z-50 cursor-pointer select-none active:scale-[0.95] sm:hover:scale-[1.02] transition-transform duration-100 ease-out", className)}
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
                haptics.light()
                modal.openModal(data.id, (data.type || type || 'movie') as any)
            }}
            onMouseEnter={() => {
                if (isBanned(data.id)) return;
                prefetchMedia((data.type || type || 'movie') as any, data.id)
            }}
            onTouchStart={() => {
                if (isBanned(data.id)) return;
                prefetchMedia((data.type || type || 'movie') as any, data.id)
            }}
            className={cn("relative block w-full focus:outline-none group/card hover:z-50 cursor-pointer select-none active:scale-[0.95] sm:hover:scale-[1.02] transition-transform duration-100 ease-out", className)}
        >
            {content}
        </a>
    )
})
