import React, { useMemo, useState, useEffect, useRef } from "react"
import { MediaItem, MediaType, getMediaTitle, isMovie } from "@/types/media"
import { Movie } from "@/types/movie"
import { TVShow } from "@/types/tv"
import { getTmdbImage, getContentWorkerUrl } from "@/lib/image-utils"
import { HeroSkeleton } from "@/components/skeletons/hero-skeleton"
import { HeroMyListButton } from "@/components/hero-my-list-button"
import { HeroShareButton } from "@/components/hero-share-button"
import { useMediaModal } from "@/components/media-modal-provider"
import { api } from "@/lib/api"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { BlueprintFrame } from "@/components/ui/decor-icon"
import { Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"

interface HeroHeaderProps {
    media: MediaItem
    type: MediaType
    isLoading?: boolean
    showPlayButton?: boolean
    onPlay?: () => void
}

export function HeroHeader({ media, type, isLoading, showPlayButton = true, onPlay }: HeroHeaderProps) {
    const modal = useMediaModal()
    const [dynamicLogo, setDynamicLogo] = useState<string | null>(null)
    const [currentImageIndex, setCurrentImageIndex] = useState(0)
    
    // Add load state for images
    const [isBackdropLoaded, setIsBackdropLoaded] = useState(false)
    const [isBackdropError, setIsBackdropError] = useState(false)
    const [isLogoLoaded, setIsLogoLoaded] = useState(false)
    const [isLogoError, setIsLogoError] = useState(false)

    const imgRef = useRef<HTMLImageElement | null>(null)

    // 1. Direct, instant backdrop image resolution
    const backdropPath = (media?.backdropPath || (media as unknown as Record<string, unknown>)?.backdrop_path as string) ||
                         (media?.posterPath || (media as unknown as Record<string, unknown>)?.poster_path as string)

    const activeBackdropUrl = useMemo(() => {
        if (!backdropPath) return ""
        if (backdropPath.startsWith('http')) return backdropPath
        const clean = backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`
        const WORKER_URL = getContentWorkerUrl()
        return `${WORKER_URL}/image/t/p/w1280${clean}`
    }, [backdropPath])

    const [currentImageSrc, setCurrentImageSrc] = useState<string>(activeBackdropUrl)

    // Reset backdrop state & src when backdrop URL changes
    useEffect(() => {
        setIsBackdropLoaded(false)
        setIsBackdropError(false)
        setCurrentImageSrc(activeBackdropUrl)
    }, [activeBackdropUrl])

    // Check if browser memory-cached image is already complete on mount/update
    useEffect(() => {
        if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
            setIsBackdropLoaded(true)
        }
    }, [currentImageSrc])

    // 2. Direct, instant logo resolution
    useEffect(() => {
        setDynamicLogo(null)
        if (!media || !media.id) return

        const existingLogo = media.logoPath || (media as unknown as Record<string, unknown>).logo_path
        if (existingLogo) return

        let isMounted = true
        const fetchLogo = async () => {
            try {
                const res = await api.get(`/${type === 'tv' ? 'tv' : 'movie'}/${media.id}?append_to_response=images`)
                const data = res.data?.data || res.data
                if (!isMounted) return
                const images = data.images?.logos || []
                if (images.length > 0) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const enLogo = images.find((img: any) => img.iso_639_1 === 'en') || images[0]
                    if (enLogo && enLogo.file_path) setDynamicLogo(enLogo.file_path)
                }
            } catch (error) {
                console.error("[HeroHeader] Failed to fetch dynamic logo:", error)
            }
        }

        fetchLogo()
        return () => { isMounted = false }
    }, [media?.id, type, media])

    const logoPathRaw = (media?.logoPath || (media as unknown as Record<string, unknown>)?.logo_path as string) || dynamicLogo

    const activeLogoUrl = useMemo(() => {
        if (!logoPathRaw) return null
        if (logoPathRaw.startsWith('http')) return logoPathRaw
        const clean = logoPathRaw.startsWith('/') ? logoPathRaw : `/${logoPathRaw}`
        const WORKER_URL = getContentWorkerUrl()
        return `${WORKER_URL}/image/t/p/w500${clean}`
    }, [logoPathRaw])

    if (isLoading || !media) return <HeroSkeleton />

    const title = getMediaTitle(media, type)
    const releaseDate = isMovie(media, type) ? (media as Movie).releaseDate : (media as TVShow).firstAirDate
    const year = releaseDate ? releaseDate.substring(0, 4) : ""
    const rating = media.voteAverage > 0 ? media.voteAverage.toFixed(1) : null
    const overview = media.overview || ""

    const handleImageError = () => {
        // Fallback to direct TMDB CDN if proxy worker fails
        if (backdropPath && !currentImageSrc.includes("image.tmdb.org")) {
            const clean = backdropPath.startsWith('/') ? backdropPath : `/${backdropPath}`
            setCurrentImageSrc(`https://image.tmdb.org/t/p/w1280${clean}`)
        } else {
            setIsBackdropError(true)
        }
    }

    return (
        <div className="relative w-full z-0" data-uia="hero">
            <div className="relative w-full min-h-[480px] sm:min-h-[540px] md:min-h-[620px] lg:min-h-[680px] max-h-[720px] aspect-[16/11] sm:aspect-[21/9] overflow-hidden border-none">

                    {/* ── LAYER 1 · BACKDROP IMAGE ───────────────── */}
                    {currentImageSrc && !isBackdropError && (
                        <>
                            {!isBackdropLoaded && (
                                <div className="absolute inset-0 bg-zinc-900 animate-pulse z-0" />
                            )}
                            <img
                                ref={(node) => {
                                    imgRef.current = node
                                    if (node && node.complete && node.naturalWidth > 0) {
                                        setIsBackdropLoaded(true)
                                    }
                                }}
                                key={currentImageSrc}
                                src={currentImageSrc}
                                alt={title || "Hero Backdrop"}
                                onLoad={() => setIsBackdropLoaded(true)}
                                onError={handleImageError}
                                className={cn(
                                    "absolute inset-0 z-0 w-full h-full object-cover object-center md:object-top transition-opacity duration-200 ease-out select-none pointer-events-none",
                                    isBackdropLoaded ? "opacity-100" : "opacity-0"
                                )}
                                style={{
                                    WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 65%, rgba(0,0,0,0.6) 88%, transparent 100%)',
                                    maskImage:       'linear-gradient(to bottom, black 0%, black 65%, rgba(0,0,0,0.6) 88%, transparent 100%)',
                                }}
                            />
                        </>
                    )}

                    {/* Ambient Glow */}
                    <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-red-600/10 blur-[120px] rounded-full pointer-events-none" />

                    {/* ── LAYER 2 · GRADIENT OVERLAYS ───────────────────────────────── */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/35 to-transparent z-10 pointer-events-none" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c]/80 via-[#0a0a0c]/25 to-transparent z-10 pointer-events-none" />

                    {/* ── LAYER 3 · CONTENT OVERLAY ─────────────────────────────────── */}
                    <div className="absolute inset-0 z-10 flex items-end pointer-events-none p-4 sm:p-6 md:p-8 lg:p-10 lg:pl-[8rem] pb-4 sm:pb-5 md:pb-6 landscape:p-3 landscape:pb-4 landscape:pl-8">
                        <div className="w-full max-w-[620px] pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-3 landscape:gap-2">
                            {/* Media logo / title */}
                            <div 
                                onClick={() => {
                                    haptics.light()
                                    modal.openModal(media.id, type === 'tv' ? 'tv' : 'movie')
                                }}
                                className="relative min-h-[38px] sm:min-h-[50px] md:min-h-[68px] lg:min-h-[84px] landscape:min-h-[44px] flex items-end w-full animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100 fill-mode-both cursor-pointer active:scale-[0.97] transition-transform duration-150 ease-out active:opacity-90 select-none"
                            >
                                {activeLogoUrl && !isLogoError ? (
                                    <img
                                        key={activeLogoUrl}
                                        src={activeLogoUrl}
                                        alt={title || ""}
                                        onLoad={() => setIsLogoLoaded(true)}
                                        onError={() => setIsLogoError(true)}
                                        className={cn(
                                            "object-contain object-left drop-shadow-2xl w-auto max-w-[170px] sm:max-w-[220px] md:max-w-[300px] lg:max-w-[380px] h-[38px] sm:h-[50px] md:h-[68px] lg:h-[84px] landscape:h-[44px] landscape:max-w-[220px] transition-opacity duration-500 ease-out pointer-events-none",
                                            isLogoLoaded ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                ) : null}
                            </div>

                            {/* Metadata row */}
                            <div className="flex flex-row items-center gap-2.5 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-200 fill-mode-both">
                                {year && (
                                    <AppleSquirclePanel
                                        radius={10}
                                        bgColor="rgba(255, 255, 255, 0.1)"
                                        strokeWidth={0}
                                        className="backdrop-blur-md select-none shrink-0"
                                    >
                                        <div className="px-3 py-1 text-[11px] sm:text-[12px] text-white/90 font-bold font-mono">
                                            {year}
                                        </div>
                                    </AppleSquirclePanel>
                                )}
                                {rating && (
                                    <AppleSquirclePanel
                                        radius={10}
                                        bgColor="rgba(245, 158, 11, 0.15)"
                                        strokeWidth={0}
                                        className="backdrop-blur-md select-none shrink-0"
                                    >
                                        <div className="flex flex-row items-center gap-1 px-3 py-1 text-[11px] sm:text-[12px] text-amber-400 font-bold">
                                            <svg className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" viewBox="0 0 24 24">
                                                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                                            </svg>
                                            <span>{rating}</span>
                                        </div>
                                    </AppleSquirclePanel>
                                )}
                                <AppleSquirclePanel
                                    radius={10}
                                    bgColor="rgba(255, 255, 255, 0.1)"
                                    strokeWidth={0}
                                    className="backdrop-blur-md select-none shrink-0"
                                >
                                    <div className="px-3 py-1 text-[11px] sm:text-[12px] text-white/80 font-bold">
                                        HD
                                    </div>
                                </AppleSquirclePanel>
                            </div>

                            {/* Blurb */}
                            <p className="text-[12px] sm:text-[13px] md:text-[14px] leading-relaxed text-white/75 text-left line-clamp-2 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-300 fill-mode-both max-w-[520px] landscape:line-clamp-2 landscape:max-w-lg">
                                {overview}
                            </p>

                            {/* Actions */}
                            <div className="flex items-center gap-3 w-full animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-400 fill-mode-both pt-1">
                                {showPlayButton && (
                                    <AppleSquirclePanel
                                        radius={16}
                                        bgColor="#dc2626"
                                        strokeWidth={0}
                                        className="h-11 px-6 flex items-center justify-center gap-2.5 transition-all hover:bg-red-500 active:scale-95 shadow-lg shadow-red-600/30 cursor-pointer shrink-0"
                                    >
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault()
                                                haptics.medium()
                                                if (onPlay) {
                                                    onPlay()
                                                } else {
                                                    modal.openModal(media.id, type === 'tv' ? 'tv' : 'movie')
                                                }
                                            }}
                                            className="w-full h-full flex items-center justify-center gap-2.5 cursor-pointer"
                                        >
                                            <Play className="w-4 h-4 fill-white text-white" />
                                            <span className="font-extrabold tracking-wide uppercase text-xs text-white">
                                                {onPlay ? "Play Now" : "Watch Now"}
                                            </span>
                                        </button>
                                    </AppleSquirclePanel>
                                )}

                                <HeroMyListButton
                                    id={media.id}
                                    type={type === 'tv' ? 'tv' : 'movie'}
                                    title={title}
                                    posterPath={media.posterPath || undefined}
                                />

                                <HeroShareButton
                                    id={media.id}
                                    type={type === 'tv' ? 'tv' : 'movie'}
                                    title={title}
                                />
                            </div>
                        </div>
                    </div>

            </div>
        </div>
    )
}
