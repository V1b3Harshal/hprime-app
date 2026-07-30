"use client"

import React from "react"
import { cn } from "@/lib/utils"
import { MediaItem, MediaType, getMediaTitle, isMovie } from "@/types/media"
import { getTmdbImage } from "@/lib/image-utils"
import { HeroSkeleton } from "@/components/skeletons/hero-skeleton"
import { HeroMyListButton } from "@/components/hero-my-list-button"
import { HeroShareButton } from "@/components/hero-share-button"
import { useMediaModal } from "@/components/media-modal-provider"
import { api } from "@/lib/api"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { BlueprintFrame } from "@/components/ui/decor-icon"
import { Play } from "lucide-react"

interface HeroHeaderProps {
    media: MediaItem
    type: MediaType
    isLoading?: boolean
    showPlayButton?: boolean
    onPlay?: () => void
}

export function HeroHeader({ media, type, isLoading, showPlayButton = true, onPlay }: HeroHeaderProps) {
    const modal = useMediaModal()
    const [dynamicLogo, setDynamicLogo] = React.useState<string | null>(null)
    const [isBackdropLoaded, setIsBackdropLoaded] = React.useState(false)
    const [isLogoLoaded, setIsLogoLoaded] = React.useState(false)

    React.useEffect(() => {
        setDynamicLogo(null)
        if (!media || !media.id) return

        if (media.logoPath || (media as unknown as Record<string, unknown>).logo_path) return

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
    }, [media?.id, type])

    if (isLoading || !media) return <HeroSkeleton />

    const title = getMediaTitle(media, type)
    const backdropUrl = getTmdbImage(
        media.backdropPath ||
        (media as unknown as Record<string, unknown>).backdrop_path as string ||
        media.posterPath ||
        (media as unknown as Record<string, unknown>).poster_path as string,
        'w1280'
    ) || ""
    const logoPathRaw = media.logoPath || (media as unknown as Record<string, unknown>).logo_path as string || dynamicLogo
    const logoUrl = logoPathRaw ? getTmdbImage(logoPathRaw, 'w500') : null
    const releaseDate = isMovie(media, type) ? media.releaseDate : media.firstAirDate
    const year = releaseDate ? releaseDate.substring(0, 4) : ""
    const rating = media.voteAverage > 0 ? media.voteAverage.toFixed(1) : null
    const overview = media.overview || ""

    return (
        <div className="relative w-full z-0" data-uia="hero">
            <div className="px-2 sm:px-4 md:px-8">
                <AppleSquirclePanel
                    radius={22}
                    topOnly={true}
                    bgColor="transparent"
                    className="relative h-[62dvh] sm:h-[64dvh] md:h-[65dvh] min-h-[380px] sm:min-h-[440px] max-h-[640px] overflow-hidden rounded-t-[16px] sm:rounded-t-[22px] rounded-b-none w-full border-none bg-zinc-900"
                >
                    {/* ── LAYER 1 · BACKDROP IMAGE (SMOOTH FADE-IN & STEEP BOTTOM DISSOLVE) ── */}
                    {backdropUrl && (
                        <div className="absolute inset-0 z-0 bg-zinc-900 overflow-hidden">
                            {!isBackdropLoaded && (
                                <div className="absolute inset-0 bg-zinc-900 animate-pulse z-0" />
                            )}
                            <img
                                src={backdropUrl}
                                alt={title || ""}
                                onLoad={() => setIsBackdropLoaded(true)}
                                className={cn(
                                    "w-full h-full object-cover object-center md:object-top transition-opacity duration-700 ease-out select-none pointer-events-none",
                                    isBackdropLoaded ? "opacity-100" : "opacity-0"
                                )}
                                style={{
                                    WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)',
                                    maskImage:       'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)',
                                }}
                            />
                        </div>
                    )}

                    {/* ── LAYER 3 · CONTENT OVERLAY ─────────────────────────────────── */}
                    <div className="absolute inset-0 z-10 flex items-end pointer-events-none p-4 sm:p-6 md:p-8 lg:p-12 lg:pl-[7.25rem]">
                        <div className="w-full max-w-[620px] pointer-events-auto flex flex-col items-start gap-2.5 sm:gap-3">
                            {/* Media logo / title */}
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-100 fill-mode-both">
                                {logoUrl ? (
                                    <img
                                        src={logoUrl}
                                        alt={title || ""}
                                        onLoad={() => setIsLogoLoaded(true)}
                                        className={cn(
                                            "object-contain object-left drop-shadow-2xl w-auto max-w-[170px] sm:max-w-[220px] md:max-w-[300px] lg:max-w-[380px] h-[38px] sm:h-[50px] md:h-[68px] lg:h-[84px] transition-opacity duration-500 ease-out",
                                            isLogoLoaded ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                ) : (
                                    <h1 className="text-white text-2xl sm:text-3xl md:text-5xl font-black uppercase tracking-tighter drop-shadow-2xl leading-none text-left line-clamp-2">
                                        {title}
                                    </h1>
                                )}
                            </div>

                            {/* Metadata row */}
                            <div className="flex flex-row items-center gap-2.5 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-200 fill-mode-both">
                                {year && (
                                    <BlueprintFrame offsetPx={9}>
                                        <div className="flex items-center bg-zinc-950/80 px-2.5 py-0.5 select-none">
                                            <span className="text-[11px] sm:text-[12px] text-white/90 font-bold font-mono">{year}</span>
                                        </div>
                                    </BlueprintFrame>
                                )}
                                {rating && (
                                    <BlueprintFrame offsetPx={9} linesColor="bg-amber-500/40" decorColor="stroke-amber-500 text-amber-500">
                                        <div className="flex items-center bg-amber-500/10 px-2.5 py-0.5 select-none">
                                            <svg className="w-3 h-3 text-[#FFB800] mr-1" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                                            </svg>
                                            <span className="text-[11px] sm:text-[12px] text-[#FFB800] font-bold">{rating}</span>
                                        </div>
                                    </BlueprintFrame>
                                )}
                                <BlueprintFrame offsetPx={9}>
                                    <div className="flex items-center bg-zinc-950/80 px-2.5 py-0.5 select-none">
                                        <span className="text-[11px] sm:text-[12px] text-white/70 font-bold">HD</span>
                                    </div>
                                </BlueprintFrame>
                            </div>

                            {/* Blurb */}
                            <p className="text-[12px] sm:text-[13px] md:text-[14px] leading-relaxed text-white/75 text-left line-clamp-2 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-300 fill-mode-both max-w-[520px]">
                                {overview}
                            </p>

                            {/* Actions */}
                            <div className="flex items-center gap-3 w-full animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-400 fill-mode-both pt-1">
                                {showPlayButton && (
                                    <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
                                        <button
                                            type="button"
                                            onClick={onPlay ? onPlay : (e) => {
                                                e.preventDefault()
                                                modal.openModal(media.id, type === 'tv' ? 'tv' : 'movie')
                                            }}
                                            className="relative z-10 h-11 px-5 sm:px-6 flex items-center justify-center gap-2 bg-red-950/30 text-red-100 font-semibold rounded-none outline-none select-none cursor-pointer overflow-hidden"
                                        >
                                            <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-20 rounded-full bg-red-500/15 blur-xl" />
                                            <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-red-500 text-red-500" />
                                            <span className="font-extrabold tracking-wide uppercase text-[11px] sm:text-xs text-red-100">
                                                {onPlay ? "Play Now" : "Watch Now"}
                                            </span>
                                        </button>
                                    </BlueprintFrame>
                                )}

                                <HeroMyListButton
                                    id={String(media.id)}
                                    type={type === 'tv' ? 'tv' : 'movie'}
                                    title={title || ""}
                                    posterPath={media.posterPath || undefined}
                                />

                                <HeroShareButton
                                    id={String(media.id)}
                                    type={type === 'tv' ? 'tv' : 'movie'}
                                    title={title || ""}
                                />
                            </div>
                        </div>
                    </div>
                </AppleSquirclePanel>
            </div>
        </div>
    )
}
