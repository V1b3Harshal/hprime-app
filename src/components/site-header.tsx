"use client"

import React, { useState } from "react"
import { Link } from "@tanstack/react-router"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { NavbarNotifications } from "@/components/navbar-notifications"
import { NavbarSettings } from "@/components/navbar-settings"
import { useSearchModal } from "@/components/search-modal-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { supabase } from "@/lib/supabase"
import { signInWithGoogle } from "@/lib/auth-helper"
import { usePanel } from "@/components/panel-provider"
import { Search, Loader2, ArrowLeft, X } from "lucide-react"

export function SiteHeader() {
    const { user, isLoading } = useAuth()
    const { openSearch, triggerRef } = useSearchModal()
    const { activePanel, canGoBack, goBack, closeAllPanels } = usePanel()
    const openAuthModal = useAuthModalStore((s) => s.openModal)
    const [signingIn, setSigningIn] = useState(false)

    const handleGoogleSignIn = async () => {
        setSigningIn(true)
        const timer = setTimeout(() => setSigningIn(false), 8000)
        try {
            await signInWithGoogle()
        } catch (err: any) {
            console.error("Google Sign-In Error:", err)
            const msg = err?.message || "Sign-in failed."
            openAuthModal({ 
                title: "Sign in to continue",
                description: msg
            })
            setSigningIn(false)
            clearTimeout(timer)
        }
    }

    return (
        <header
            className={cn(
                "fixed top-0 left-0 right-0 z-[150] w-full pointer-events-auto touch-none select-none",
                "pt-[env(safe-area-inset-top,0px)] bg-gradient-to-b from-black/95 via-black/70 to-transparent backdrop-blur-[12px] border-none"
            )}
        >
            {/* Header Content */}
            <div className="relative flex justify-between items-center w-full max-w-[1920px] mx-auto px-4 sm:px-6 md:px-16 lg:px-[9.25rem] h-14 md:h-[72px] pointer-events-auto">

                <div className="animate-in fade-in slide-in-from-top-2 duration-700 lg:translate-x-[1.5px] pointer-events-auto">
                    {activePanel ? (
                        <div className="flex items-center gap-2">
                            {canGoBack && (
                                <button
                                    type="button"
                                    onClick={goBack}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 active:scale-95 text-white/90 hover:text-white rounded-full text-xs font-bold transition-all border border-white/15 outline-none cursor-pointer"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    <span>Back</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={closeAllPanels}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 active:scale-95 text-white/90 hover:text-white rounded-full text-xs font-bold transition-all border border-white/15 outline-none cursor-pointer"
                                aria-label="Close"
                            >
                                <X className="w-4 h-4" />
                                <span>Close</span>
                            </button>
                        </div>
                    ) : (
                        <Link to="/" className="flex-shrink-0 flex items-center opacity-60 hover:opacity-100 transition-opacity duration-300">
                            <img
                                src="/logo3.svg"
                                alt="Logo"
                                className="w-24 h-7 md:w-52 md:h-14 object-contain"
                            />
                        </Link>
                    )}
                </div>

                {/* Auth Actions */}
                <div className="animate-in fade-in slide-in-from-top-2 duration-700 delay-150 fill-mode-both lg:-translate-x-[1px] pointer-events-auto">
                    {isLoading ? (
                        <div className="flex items-center gap-4 animate-in fade-in duration-300">
                            {/* Loading skeleton */}
                            <div className="w-28 h-9 rounded-full bg-white/10 animate-pulse" />
                        </div>
                    ) : (
                        user ? (
                            <div className="flex items-center gap-3 sm:gap-4 md:gap-5">
                                {/* Search trigger button for authenticated user */}
                                <button
                                    ref={triggerRef}
                                    type="button"
                                    onClick={openSearch}
                                    aria-label="Search"
                                    className="p-1.5 md:p-2 text-white/70 hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none"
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