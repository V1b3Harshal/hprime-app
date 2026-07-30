import { ReactNode } from 'react'
import { BlurredBackground } from '@/components/blurred-background'

interface ContentPageLayoutProps {
    children: ReactNode
    backgroundImage?: string
    hero?: ReactNode
    className?: string
}

/**
 * ContentPageLayout - Unified layout wrapper for all content routes
 * 
 * Provides consistent:
 * - Blurred background with gradients
 * - Top padding for fixed header
 * - Optional jump links
 * - Optional hero section
 * - Responsive top margin for main content
 * 
 * NOTE: Horizontal padding is handled by child components (SwiperRow, ShowInfoCard, etc.)
 * to allow for full-bleed effects or custom gutters when needed.
 * 
 * Used by: /browse, /tv, /movies, /search, /tv/[id], /movie/[id]
 */
export function ContentPageLayout({
    children,
    backgroundImage,
    hero,
    className = ''
}: ContentPageLayoutProps) {
    return (
        <div className={`min-h-screen relative z-0 ${className}`}>
            {/* Blurred Background */}
            {backgroundImage && (
                <BlurredBackground imageSrc={backgroundImage} />
            )}

            {/* Hero: sits cleanly below the fixed site header in both portrait and landscape */}
            {hero && (
                <div className="pt-[calc(56px+env(safe-area-inset-top,0px))] md:pt-[76px] landscape:pt-[calc(54px+env(safe-area-inset-top,0px))]">
                    {hero}
                </div>
            )}

            {/* Main content: generous breathing room after hero header */}
            <main className={hero ? 'mt-4 md:mt-6 landscape:mt-4' : 'pt-[calc(56px+env(safe-area-inset-top,0px))] md:pt-[76px] landscape:pt-[calc(54px+env(safe-area-inset-top,0px))]'}>
                {children}
            </main>

        </div>
    )
}
