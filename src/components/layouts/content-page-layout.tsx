import { ReactNode, useRef } from 'react'
import { useSmoothCorners } from '@lisse/react'

interface ContentPageLayoutProps {
    children: ReactNode
    backgroundImage?: string
    hero?: ReactNode
    className?: string
}

/**
 * ContentPageLayout - Sticky Squircle Shell with Smooth Internal Scrolling
 * 
 * Uses useSmoothCorners hook directly on the scroll container (no wrapper divs)
 * so the clip-path is applied to the same element that scrolls.
 * 
 * Children (Trending Now, content rows) are wrapped in a Netflix-style
 * content sheet with squircle top corners, subtle bg shade, and notch handle.
 * 
 * Zero outer horizontal padding — content rows handle their own px internally.
 */
export function ContentPageLayout({
    children,
    hero,
    className = ''
}: ContentPageLayoutProps) {
    const scrollRef = useRef<HTMLDivElement>(null)
    const sheetRef = useRef<HTMLDivElement>(null)

    // Apply Apple squircle clip-path directly to the scroll container
    useSmoothCorners(scrollRef, {
        topLeft: { radius: 24, smoothing: 0.8 },
        topRight: { radius: 24, smoothing: 0.8 },
        bottomLeft: { radius: 0, smoothing: 0.8 },
        bottomRight: { radius: 0, smoothing: 0.8 },
    })

    // Apply Apple squircle clip-path to the content sheet
    useSmoothCorners(sheetRef, {
        topLeft: { radius: 20, smoothing: 0.8 },
        topRight: { radius: 20, smoothing: 0.8 },
        bottomLeft: { radius: 0, smoothing: 0.8 },
        bottomRight: { radius: 0, smoothing: 0.8 },
    })

    return (
        <div className={`min-h-screen bg-[#000000] text-white relative ${className}`}>
            {/* Fixed Sticky Shell Container — no horizontal padding, edge-to-edge */}
            <div className="fixed inset-x-0 bottom-0 top-[calc(56px+max(20px,env(safe-area-inset-top,0px)))] md:top-[72px] z-10">
                {/* Scrollable viewport — squircle clip-path applied directly here */}
                <div
                    ref={scrollRef}
                    className="w-full h-full overflow-y-auto overflow-x-hidden scrollbar-none overscroll-contain"
                    style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                >
                    {/* Hero Header Section */}
                    {hero && (
                        <div className="w-full shrink-0">
                            {hero}
                        </div>
                    )}

                    {/* Content Sheet — Netflix-style elevated layer */}
                    <div
                        ref={sheetRef}
                        className="relative w-full bg-[#0c0c0e] min-h-[60vh]"
                        style={{ marginTop: hero ? '10px' : '0' }}
                    >
                        {/* Sheet Notch Handle */}
                        <div className="flex items-center justify-center pt-2.5 pb-1.5">
                            <div className="w-9 h-[3.5px] rounded-full bg-white/[0.18]" />
                        </div>

                        {/* Main Content Sliders — zero extra padding, rows own their px */}
                        <main className="w-full space-y-5 sm:space-y-7 pb-24">
                            {children}
                        </main>
                    </div>
                </div>
            </div>
        </div>
    )
}
