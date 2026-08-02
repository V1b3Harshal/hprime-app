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
        <div className={`min-h-screen relative z-0 bg-[#09090b] ${className}`}>
            {/* Blurred Background */}
            {backgroundImage && (
                <BlurredBackground imageSrc={backgroundImage} />
            )}

            {/* Fixed Stationary Homepage Shell Container */}
            <div className="fixed inset-x-0 bottom-0 top-[calc(56px+max(24px,env(safe-area-inset-top,0px)))] md:top-[72px] landscape:top-[calc(48px+max(24px,env(safe-area-inset-top,0px)))] z-10 w-full mx-auto bg-gradient-to-b from-black/95 via-black/85 to-[#09090b] backdrop-blur-[12px] border-none rounded-t-[22px] md:rounded-t-[28px] overflow-hidden flex flex-col shadow-2xl">
                {/* Scrollable Content Inside Shell */}
                <div className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden scrollbar-none overscroll-contain">
                    {/* Hero Section */}
                    {hero && (
                        <div className="w-full shrink-0 pt-3 sm:pt-4 md:pt-6">
                            {hero}
                        </div>
                    )}

                    {/* Main content */}
                    <main className={hero ? 'flex-1 w-full mt-2 sm:mt-4 pb-16' : 'flex-1 w-full pt-4 pb-16'}>
                        {children}
                    </main>
                </div>
            </div>
        </div>
    )
}
