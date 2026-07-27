import { getTmdbImage } from "@/lib/image-utils"

interface BlurredBackgroundProps {
    imageSrc: string
    alt?: string
}

/**
 * BlurredBackground - Premium Netflix-style ambient blurred background artwork
 * 
 * Features:
 * - Viewport-locked fixed background container (will NOT scroll with page content)
 * - Ambient glow duplicate of key art (scale-boosted & blur-filtered) using standard HTML5 img
 * - Horizontal left vignette mask to preserve text contrast
 * - Bottom vertical vignette mask to blend into the main black body flow
 * - Top header shadow vignette mask for navigation header readability
 */
export function BlurredBackground({ imageSrc, alt = "" }: BlurredBackgroundProps) {
    const imageUrl = getTmdbImage(imageSrc, 'w500') // Lightweight size loads instantly and blurs beautifully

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
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={imageUrl}
                    alt={alt}
                    className="absolute inset-0 w-full h-full object-cover blur-[80px] scale-[1.15] opacity-[0.55]"
                />
                
                {/* Left horizontal vignette: Softer to allow color spill across the viewport */}
                <div className="absolute inset-y-0 left-0 w-[45%] bg-gradient-to-r from-[#070707]/75 via-[#070707]/30 to-transparent" />
                
                {/* Bottom vertical vignette: Softer to blend but keep lower viewport colourful */}
                <div className="absolute bottom-0 inset-x-0 h-[30%] bg-gradient-to-t from-[#070707] via-[#070707]/35 to-transparent" />
                
                {/* Top vignette: Softer to blend navigation header */}
                <div className="absolute top-0 inset-x-0 h-[10%] bg-gradient-to-b from-[#070707]/40 to-transparent" />
            </div>
        </div>
    )
}
