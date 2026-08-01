import { useState, useMemo } from "react"

interface BlurredBackgroundProps {
    imageSrc: string
    alt?: string
}

/**
 * BlurredBackground - Premium Netflix-style ambient blurred background artwork
 * 
 * Features:
 * - Viewport-locked fixed background container (will NOT scroll with page content)
 * - Ambient glow duplicate of key art (scale-boosted & blur-filtered) with auto-failover
 * - Horizontal left vignette mask to preserve text contrast
 * - Bottom vertical vignette mask to blend into the main black body flow
 * - Top header shadow vignette mask for navigation header readability
 */
export function BlurredBackground({ imageSrc, alt = "" }: BlurredBackgroundProps) {
    const cleanPath = imageSrc ? (imageSrc.startsWith('/') ? imageSrc : `/${imageSrc}`) : ""

    const candidateUrls = useMemo(() => {
        if (!cleanPath) return []
        if (cleanPath.startsWith('http')) return [cleanPath]

        const WORKER_URL = (import.meta.env.VITE_CONTENT_WORKER_URL as string) || 'https://content.hprime.xyz'
        return [
            `${WORKER_URL}/image/t/p/w500${cleanPath}`,
            `https://image.tmdb.org/t/p/w500${cleanPath}`,
            `https://image.tmdb.org/t/p/w342${cleanPath}`,
        ]
    }, [cleanPath])

    const [imgIdx, setImgIdx] = useState(0)
    const imageUrl = candidateUrls[imgIdx] || candidateUrls[0] || null

    const handleImgError = () => {
        setImgIdx(prev => (prev + 1 < candidateUrls.length ? prev + 1 : prev))
    }

    if (!imageUrl) {
        return (
            <div className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden" style={{ zIndex: -1 }}>
                <div className="w-full h-full bg-[#070707]" />
            </div>
        )
    }

    return (
        <div className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden" style={{ zIndex: -1 }}>
            <div className="relative w-full h-full bg-[#070707]">
                <img
                    key={imageUrl}
                    src={imageUrl}
                    alt={alt}
                    onError={handleImgError}
                    className="absolute inset-0 w-full h-full object-cover blur-[80px] scale-[1.15] opacity-[0.55]"
                />
                
                {/* Left horizontal vignette */}
                <div className="absolute inset-y-0 left-0 w-[45%] bg-gradient-to-r from-[#070707]/75 via-[#070707]/30 to-transparent" />
                
                {/* Bottom vertical vignette */}
                <div className="absolute bottom-0 inset-x-0 h-[30%] bg-gradient-to-t from-[#070707] via-[#070707]/35 to-transparent" />
                
                {/* Top vignette */}
                <div className="absolute top-0 inset-x-0 h-[10%] bg-gradient-to-b from-[#070707]/40 to-transparent" />
            </div>
        </div>
    )
}
