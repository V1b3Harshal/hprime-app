import { ReactNode } from 'react'

interface ContentPageLayoutProps {
    children: ReactNode
    backgroundImage?: string
    hero?: ReactNode
    className?: string
}

/**
 * ContentPageLayout - Smooth Hardware-Accelerated Responsive Layout
 * 
 * Features:
 * - Fluid edge-to-edge scrolling with zero rotation distortion.
 * - Elegant rounded elevated content sheet with notch handle.
 * - Full hardware acceleration in portrait, landscape, tablets, and TVs.
 */
export function ContentPageLayout({
    children,
    hero,
    className = ''
}: ContentPageLayoutProps) {
    return (
        <div className={`min-h-screen bg-[#000000] text-white relative ${className}`}>
            {/* Fixed Sticky Shell Container — edge-to-edge */}
            <div className="fixed inset-x-0 bottom-0 top-[calc(56px+max(20px,env(safe-area-inset-top,0px)))] md:top-[72px] z-10">
                {/* Scrollable viewport */}
                <div
                    className="w-full h-full overflow-y-auto overflow-x-hidden scrollbar-none overscroll-contain transform-gpu"
                    style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                >
                    {/* Hero Header Section */}
                    {hero && (
                        <div className="w-full shrink-0">
                            {hero}
                        </div>
                    )}

                    {/* Content Sheet — Netflix-style elevated layer with smooth rounded top */}
                    <div
                        className="relative w-full bg-[#0c0c0e] rounded-t-3xl min-h-[60vh] border-t border-white/[0.06] shadow-2xl"
                        style={{ marginTop: hero ? '10px' : '0' }}
                    >
                        {/* Sheet Notch Handle */}
                        <div className="flex items-center justify-center pt-2.5 pb-1.5">
                            <div className="w-9 h-[3.5px] rounded-full bg-white/[0.18]" />
                        </div>

                        {/* Main Content Sliders — rows own their padding */}
                        <main className="w-full space-y-5 sm:space-y-7 pb-24">
                            {children}
                        </main>
                    </div>
                </div>
            </div>
        </div>
    )
}
