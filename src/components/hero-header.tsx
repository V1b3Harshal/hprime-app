"use client"

import React, { useMemo, useState, useEffect, useCallback } from "react"
import { MediaItem, MediaType, getMediaTitle, isMovie } from "@/types/media"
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
                    className="relative w-full min-h-[360px] sm:min-h-[440px] md:min-h-[500px] max-h-[620px] aspect-[16/10] sm:aspect-[21/9] overflow-hidden rounded-t-[16px] sm:rounded-t-[22px] rounded-b-none border-none"
                >

                    {/* ── LAYER 1 · BACKDROP IMAGE ───────────────── */}
                    {activeBackdropUrl && !isBackdropError && (
                        <>
                            {!isBackdropLoaded && (
                                <div className="absolute inset-0 bg-zinc-900 animate-pulse z-0" />
                            )}
                            <img
                                key={activeBackdropUrl}
                                src={activeBackdropUrl}
                                alt={title || "Hero Backdrop"}
                                onLoad={() => setIsBackdropLoaded(true)}
                                onError={() => setIsBackdropError(true)}
                                className={cn(
                                    "absolute inset-0 z-0 w-full h-full object-cover object-center md:object-top transition-opacity duration-700 ease-in-out select-none pointer-events-none",
                                    isBackdropLoaded ? "opacity-100" : "opacity-0"
                                )}
                                style={{
                                    WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)',
                                    maskImage:       'linear-gradient(to bottom, black 0%, black 50%, rgba(0,0,0,0.4) 75%, transparent 98%)',
                                }}
                            />
                        </>
                    )}

                    {/* Ambient Glow */}
                    <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-red-600/10 blur-[120px] rounded-full pointer-events-none" />

                    {/* ── LAYER 2 · GRADIENT OVERLAYS ───────────────────────────────── */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/60 to-transparent z-10 pointer-events-none" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c]/90 via-[#0a0a0c]/40 to-transparent z-10 pointer-events-none" />

                    {/* ── LAYER 3 · CONTENT OVERLAY ─────────────────────────────────── */}
                    <div className="absolute inset-0 z-10 flex items-end pointer-events-none p-4 sm:p-6 md:p-8 lg:p-12 lg:pl-[7.25rem] landscape:p-3 landscape:pb-4 landscape:pl-8">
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
                            <p className="text-[12px] sm:text-[13px] md:text-[14px] leading-relaxed text-white/75 text-left line-clamp-2 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-300 fill-mode-both max-w-[520px] landscape:line-clamp-2 landscape:max-w-lg">
                                {overview}
                            </p>

                            {/* Actions */}
                            <div className="flex items-center gap-3 w-full animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-400 fill-mode-both pt-1">
                                {showPlayButton && (
                                    <BlueprintFrame offsetPx={14} linesColor="bg-red-500/40">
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
                                            className="relative z-10 h-11 px-5 sm:px-6 flex items-center justify-center gap-2 bg-red-950/30 text-red-100 font-semibold rounded-none outline-none select-none cursor-pointer overflow-hidden active:scale-[0.96] transition-transform duration-150 ease-out active:opacity-90"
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

                </AppleSquirclePanel>
            </div>
        </div>
    )
}
