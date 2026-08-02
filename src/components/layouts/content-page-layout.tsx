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
        <div className={`min-h-screen relative z-0 bg-[#09090b] pt-[calc(56px+env(safe-area-inset-top,0px))] md:pt-[72px] ${className}`}>
            {/* Blurred Background */}
            {backgroundImage && (
                <BlurredBackground imageSrc={backgroundImage} />
            )}

            {/* Homepage Shell Container matching Media Info Panel */}
            <div className="relative w-full mx-auto min-h-[calc(100dvh-56px-env(safe-area-inset-top,0px))] md:min-h-[calc(100dvh-72px)] bg-[#09090b] rounded-t-[22px] md:rounded-t-[28px] overflow-hidden flex flex-col border-none">
                {/* Hero Section */}
                {hero && (
                    <div className="w-full">
                        {hero}
                    </div>
                )}

                {/* Main content */}
                <main className={hero ? 'flex-1 w-full mt-2 sm:mt-4' : 'flex-1 w-full pt-4'}>
                    {children}
                </main>
            </div>
        </div>
    )
}
