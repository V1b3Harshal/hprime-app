"use client"

import React, { useState } from "react"
import { Link } from "@tanstack/react-router"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { NavbarNotifications } from "@/components/navbar-notifications"
import { NavbarSettings } from "@/components/navbar-settings"
import { useSearchModal } from "@/components/search-modal-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { signInWithGoogle } from "@/lib/auth-helper"
import { usePanel } from "@/components/panel-provider"
import { BackButton } from "@/components/ui/back-button"
import { Search, Loader2 } from "lucide-react"
import { haptics } from "@/lib/haptics"

export function SiteHeader() {
    const { user, isLoading } = useAuth()
    const { openSearch, triggerRef } = useSearchModal()
    const { activePanel, openPanel, canGoBack, goBack, closeAllPanels } = usePanel()
    const openAuthModal = useAuthModalStore((s) => s.openModal)
    const [signingIn, setSigningIn] = useState(false)

    const handleSearchClick = () => {
        haptics.selection()
        openPanel('search')
    }

    const handleGoogleSignIn = async () => {
        setSigningIn(true)
        try {
            await signInWithGoogle()
        } catch (err: any) {
            console.error("Google Sign-In Error:", err)
            const msg = err?.message || "Sign-in failed."
            openAuthModal({ 
                title: "Sign in to continue",
                description: msg
            })
        } finally {
            setSigningIn(false)
        }
    }

    return (
        <header
            className={cn(
                "fixed top-0 left-0 right-0 z-[150] w-full pointer-events-auto select-none",
                "pt-[max(20px,env(safe-area-inset-top,0px))] bg-gradient-to-b from-black/85 via-black/40 to-transparent border-none"
            )}
        >
            {/* Header Content */}
            <div className="relative flex justify-between items-center w-full max-w-[1920px] mx-auto px-4 sm:px-6 md:px-16 lg:px-[9.25rem] h-14 md:h-[72px] landscape:h-12 pointer-events-auto">

                {/* Left Logo / Back Button - Persistent DOM nodes to eliminate layout shift and decode flickering */}
                <div className="lg:translate-x-[1.5px] pointer-events-auto shrink-0 relative flex items-center h-9 min-w-[90px]">
                    <div
                        className={cn(
                            "absolute inset-y-0 left-0 flex items-center transition-all duration-200 ease-out",
                            activePanel ? "opacity-100 scale-100 pointer-events-auto" : "opacity-0 scale-95 pointer-events-none"
                        )}
                    >
                        <BackButton
                            onClick={canGoBack ? goBack : closeAllPanels}
                            className="static top-auto left-auto z-auto h-9 px-2 bg-transparent hover:bg-transparent border-none shadow-none text-white/90 hover:text-white"
                        />
                    </div>
                    <Link
                        to="/"
                        className={cn(
                            "absolute inset-y-0 left-0 flex items-center transition-all duration-200 ease-out",
                            activePanel ? "opacity-0 scale-95 pointer-events-none" : "opacity-100 scale-100 pointer-events-auto"
                        )}
                    >
                        <img
                            src="/logo3.svg"
                            alt="HPrime"
                            style={{ height: '22px', maxHeight: '22px', width: 'auto' }}
                            className="w-auto object-contain drop-shadow-xl"
                        />
                    </Link>
                </div>

                {/* Right Actions - Instant mount with exact width skeleton to eliminate layout shifts */}
                <div className="lg:-translate-x-[1px] pointer-events-auto shrink-0">
                    {isLoading ? (
                        <div className="flex items-center gap-3 sm:gap-4 md:gap-5">
                            <div className="w-7 h-7 md:w-9 md:h-9 rounded-full bg-white/10 animate-pulse" />
                            <div className="w-7 h-7 md:w-9 md:h-9 rounded-full bg-white/10 animate-pulse" />
                            <div className="w-7 h-7 md:w-9 md:h-9 rounded-full bg-white/10 animate-pulse" />
                        </div>
                    ) : (
                        user ? (
                            <div className="flex items-center gap-3 sm:gap-4 md:gap-5">
                                {/* Search trigger button for authenticated user */}
                                <button
                                    ref={triggerRef}
                                    type="button"
                                    onClick={handleSearchClick}
                                    aria-label="Search"
                                    className="min-w-[44px] min-h-[44px] p-2 flex items-center justify-center text-white/70 hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none rounded-full hover:bg-white/10 active:bg-white/20"
                                >
                                    <Search className="w-4 h-4 md:w-5 md:h-5" />
                                </button>
                                <NavbarNotifications />
                                <NavbarSettings />
                            </div>
                        ) : (
                            /* Unauthenticated state: clean white Sign In button */
                            <div className="flex items-center">
                                <button
                                    type="button"
                                    onClick={handleGoogleSignIn}
                                    disabled={signingIn}
                                    className="inline-flex items-center justify-center gap-2 h-8 md:h-[42px] px-3 md:px-5 rounded-lg bg-white hover:bg-zinc-100 text-black text-xs md:text-sm font-semibold whitespace-nowrap shadow-sm border-none outline-none cursor-pointer disabled:opacity-50 transition-colors duration-150 active:scale-[0.98]"
                                >
                                    {signingIn ? (
                                        <Loader2 className="w-4 h-4 animate-spin text-black" />
                                    ) : (
                                        <>
                                            <svg className="w-3.5 h-3.5 md:w-[18px] md:h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                                                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.27 21.3 7.35 24 12 24z"/>
                                                <path fill="#FBBC05" d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"/>
                                                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.27 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"/>
                                            </svg>
                                            <span>Sign In</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        )
                    )}
                </div>

            </div>
        </header>
    )
}