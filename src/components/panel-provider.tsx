"use client"

import React, { createContext, useContext, useState, useCallback, useEffect } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"

import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { haptics } from "@/lib/haptics"

// Eager imports — all panel contents are always bundled and mounted, never lazy-loaded
// This eliminates chunk-load stutter and remount flicker on every panel open
import { SearchContent } from '@/components/search-modal-provider'
import { NotificationsContent } from '@/components/navbar-notifications'
import { SettingsContent } from '@/components/navbar-settings'

export type PanelType = 'search' | 'notifications' | 'settings' | 'media-detail'

export interface PanelPayload {
    mediaId?: number | null
    mediaType?: "movie" | "tv" | null
    initialData?: any
    [key: string]: any
}

export interface PanelEntry {
    panel: PanelType
    payload?: PanelPayload | null
}

interface PanelContextType {
    activePanel: PanelType | null
    activePayload: PanelPayload | null
    historyStack: PanelEntry[]
    canGoBack: boolean
    openPanel: (panel: PanelType, payload?: PanelPayload | null) => void
    goBack: () => void
    closePanel: () => void
    closeAllPanels: () => void
}

const PanelContext = createContext<PanelContextType | undefined>(undefined)

export function UnifiedDrawerShell() {
    const { activePanel, historyStack, canGoBack, goBack, closeAllPanels } = usePanel()
    const isOpen = activePanel !== null && activePanel !== 'media-detail'
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const scrollYRef = React.useRef(0)

    // Bulletproof fixed body scroll lock to prevent background scroll bleed and top collapse
    useEffect(() => {
        if (!mounted || typeof window === 'undefined') return

        if (isOpen && activePanel !== 'media-detail') {
            if (document.body.style.position !== 'fixed') {
                const currentY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0
                if (currentY > 0) {
                    scrollYRef.current = currentY
                }
                document.body.style.position = 'fixed'
                document.body.style.top = `-${scrollYRef.current}px`
                document.body.style.left = '0'
                document.body.style.right = '0'
                document.body.style.width = '100%'
                document.body.style.overflow = 'hidden'
            }
        } else {
            if (document.body.style.position === 'fixed') {
                const topStr = document.body.style.top
                document.body.style.position = ''
                document.body.style.top = ''
                document.body.style.left = ''
                document.body.style.right = ''
                document.body.style.width = ''
                document.body.style.overflow = ''
                const y = topStr ? Math.abs(parseInt(topStr, 10)) : scrollYRef.current
                window.scrollTo(0, y)
            }
        }

        return () => {
            if (document.body.style.position === 'fixed') {
                const topStr = document.body.style.top
                document.body.style.position = ''
                document.body.style.top = ''
                document.body.style.left = ''
                document.body.style.right = ''
                document.body.style.width = ''
                document.body.style.overflow = ''
                const y = topStr ? Math.abs(parseInt(topStr, 10)) : scrollYRef.current
                window.scrollTo(0, y)
            }
        }
    }, [isOpen, mounted])

    if (!mounted || typeof document === 'undefined') return null

    return createPortal(
        <div 
            className={cn(
                "fixed inset-0 z-[120] flex items-end justify-center px-0 pb-0 pointer-events-none overscroll-contain",
                activePanel === 'media-detail'
                    ? "pt-0 touch-auto"
                    : "pt-[calc(56px+max(24px,env(safe-area-inset-top,0px)))] md:pt-[72px] landscape:pt-[calc(48px+max(24px,env(safe-area-inset-top,0px)))] touch-none",
                isOpen ? "visible" : "invisible"
            )}
            aria-labelledby="modal-title" 
            role="dialog" 
            aria-modal="true"
        >
            {/* Backdrop Dismiss Target — hidden for full-screen media-detail */}
            {activePanel !== 'media-detail' && (
                <div 
                    className={cn(
                        "fixed inset-0 bg-black/60 transition-opacity duration-300 pointer-events-auto touch-none select-none z-0 border-none",
                        isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                    )}
                    onClick={closeAllPanels}
                    onTouchMove={(e) => e.preventDefault()}
                />
            )}

            {/* Modal Body Container — responsive flex height pinned below site header */}
            <div 
                className={cn(
                    "relative w-full mx-auto z-10 flex flex-col pointer-events-auto transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] border-none bg-[#0c0c0e] overflow-hidden overscroll-contain shadow-2xl",
                    activePanel === 'media-detail' 
                        ? "h-full max-h-full rounded-none" 
                        : "h-full max-h-full md:max-h-[920px] rounded-t-[22px] md:rounded-t-[28px]",
                    isOpen ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
                )}
                onTouchStart={activePanel === 'media-detail' ? undefined : (e) => e.stopPropagation()}
                onTouchMove={activePanel === 'media-detail' ? undefined : (e) => e.stopPropagation()}
            >

                {/* Active Panel Content — always mounted, hidden via CSS for instant transitions with no remount flicker */}
                <div className={cn(
                    "flex-1 flex flex-col overflow-hidden relative bg-transparent z-10 h-full border-none overscroll-contain",
                    activePanel === 'media-detail' ? "rounded-none" : "rounded-t-[22px] md:rounded-t-[28px]"
                )}>
                    {/* Search — always in DOM, visible only when active */}
                    <div className={cn(
                        "absolute inset-0 flex flex-col overflow-hidden transition-opacity duration-200",
                        activePanel === 'search' ? "opacity-100 pointer-events-auto z-10" : "opacity-0 pointer-events-none z-0"
                    )}>
                        <SearchContent />
                    </div>
                    {/* Notifications — always in DOM, visible only when active */}
                    <div className={cn(
                        "absolute inset-0 flex flex-col overflow-hidden transition-opacity duration-200",
                        activePanel === 'notifications' ? "opacity-100 pointer-events-auto z-10" : "opacity-0 pointer-events-none z-0"
                    )}>
                        <NotificationsContent />
                    </div>
                    {/* Settings — always in DOM, visible only when active */}
                    <div className={cn(
                        "absolute inset-0 flex flex-col overflow-hidden transition-opacity duration-200",
                        activePanel === 'settings' ? "opacity-100 pointer-events-auto z-10" : "opacity-0 pointer-events-none z-0"
                    )}>
                        <SettingsContent />
                    </div>
                    {/* Portal target for MediaDetailModal — only active for media-detail panel */}
                    <div
                        id="hprime-drawer-content"
                        className={cn(
                            "absolute inset-0 flex flex-col h-full w-full overflow-hidden",
                            activePanel === 'media-detail' ? "pointer-events-auto" : "pointer-events-none invisible"
                        )}
                    />
                </div>
            </div>
        </div>,
        document.body
    )
}

export function PanelProvider({ children }: { children: React.ReactNode }) {
    const [historyStack, setHistoryStack] = useState<PanelEntry[]>([])

    const activeEntry = historyStack[historyStack.length - 1] || null
    const activePanel = activeEntry?.panel || null
    const activePayload = activeEntry?.payload || null
    const canGoBack = historyStack.length > 1

    useEffect(() => {
        if (typeof window === 'undefined') return
        const params = new URLSearchParams(window.location.search)
        const idParam = params.get('id')
        const typeParam = params.get('type')
        const tokenParam = params.get('s')

        if (idParam && typeParam && (typeParam === 'movie' || typeParam === 'tv')) {
            setHistoryStack([{ panel: 'media-detail', payload: { mediaId: Number(idParam), mediaType: typeParam as 'movie' | 'tv' } }])
            return
        }

        if (tokenParam) {
            import('@/lib/obfuscation').then(({ decodeShareToken }) => {
                const decoded = decodeShareToken(tokenParam)
                if (decoded) {
                    setHistoryStack([{ panel: 'media-detail', payload: { mediaId: decoded.id, mediaType: decoded.type } }])
                }
            })
            return
        }
        
        try {
            const savedMedia = sessionStorage.getItem('hprime_open_media')
            if (savedMedia) {
                sessionStorage.removeItem('hprime_open_media')
                const parsed = JSON.parse(savedMedia)
                if (parsed && parsed.id && parsed.type) {
                    setHistoryStack([{ panel: 'media-detail', payload: { mediaId: Number(parsed.id), mediaType: parsed.type } }])
                    return
                }
            }

            const savedActivePanel = sessionStorage.getItem('hprime_active_panel')
            if (savedActivePanel) {
                const parsed = JSON.parse(savedActivePanel)
                if (parsed && parsed.panel) {
                    setHistoryStack([parsed])
                }
            }
        } catch {}
    }, [])

    // Sync active panel state to sessionStorage and URL search params
    useEffect(() => {
        if (typeof window === 'undefined') return
        const active = historyStack[historyStack.length - 1]
        if (active) {
            try {
                sessionStorage.setItem('hprime_active_panel', JSON.stringify(active))
            } catch {}

            if (active.panel === 'media-detail' && active.payload?.mediaId && active.payload?.mediaType) {
                import('@/lib/obfuscation').then(({ encodeShareToken }) => {
                    const token = encodeShareToken(active.payload!.mediaId!, active.payload!.mediaType!)
                    const search = `?s=${token}`
                    const newUrl = `${window.location.pathname}${search}`
                    if (window.location.search !== search) {
                        window.history.replaceState(window.history.state, '', newUrl)
                    }
                })
            }
        } else {
            try {
                sessionStorage.removeItem('hprime_active_panel')
            } catch {}

            if (window.location.search && !window.location.search.includes('app=')) {
                window.history.replaceState(window.history.state, '', window.location.pathname)
            }
        }
    }, [historyStack])

    // Hardware / Browser Back button integration (Android / iOS / Desktop)
    useEffect(() => {
        if (typeof window === 'undefined') return

        const handlePopState = (e: PopStateEvent) => {
            if (e.state && e.state.hprimeVideoPlayer) return

            setHistoryStack(prev => {
                if (prev.length > 0) {
                    return prev.slice(0, prev.length - 1)
                }
                return prev
            })
        }

        window.addEventListener('popstate', handlePopState)
        return () => window.removeEventListener('popstate', handlePopState)
    }, [])

    const openPanel = useCallback((panel: PanelType, payload?: PanelPayload | null) => {
        if (!panel) return
        haptics.light()
        if (typeof window !== 'undefined') {
            window.history.pushState({ hprimePanel: panel }, '')
        }
        setHistoryStack(prev => {
            const newItem = { panel, payload: payload || null }
            if (panel === 'media-detail') {
                // Remove non-media menu overlays from stack when opening a new media detail
                const baseMediaItems = prev.filter(item => item.panel === 'media-detail')
                const updated = [...baseMediaItems, newItem as PanelEntry]
                // Cap media history stack to at most 4 items for smooth deep exploration
                if (updated.length > 4) {
                    return updated.slice(updated.length - 4)
                }
                return updated
            } else {
                // Top menu panels (search, settings, notifications)
                // If a top menu panel is already active, replace it cleanly instead of stacking
                const isTopMenuOpen = prev.length > 0 && ['search', 'notifications', 'settings'].includes(prev[prev.length - 1].panel)
                if (isTopMenuOpen) {
                    return [...prev.slice(0, prev.length - 1), newItem as PanelEntry]
                }
                const filtered = prev.filter(item => item.panel !== panel)
                return [...filtered, newItem as PanelEntry]
            }
        })
    }, [])

    const goBack = useCallback((options?: { skipHaptics?: boolean }) => {
        if (!options?.skipHaptics) {
            haptics.soft()
        }
        if (typeof window !== 'undefined' && window.history.state?.hprimePanel) {
            window.history.back()
        } else {
            setHistoryStack(prev => {
                if (prev.length <= 1) return []
                return prev.slice(0, prev.length - 1)
            })
        }
    }, [])

    const closePanel = useCallback(() => {
        haptics.soft()
        if (typeof window !== 'undefined' && window.history.state?.hprimePanel) {
            window.history.back()
        } else {
            setHistoryStack(prev => {
                if (prev.length <= 1) return []
                return prev.slice(0, prev.length - 1)
            })
        }
    }, [])

    const closeAllPanels = useCallback(() => {
        haptics.soft()
        setHistoryStack([])
        if (typeof window !== 'undefined' && window.history.state?.hprimePanel) {
            window.history.back()
        }
    }, [])

    const historyStackRef = React.useRef(historyStack)
    useEffect(() => {
        historyStackRef.current = historyStack
    }, [historyStack])

    useEffect(() => {
        if (typeof window !== 'undefined') {
            (window as any).__hprimeCloseAllPanels = closeAllPanels
        }
        let cleanupFn: (() => void) | null = null
        let isMounted = true

        import('@capacitor/app').then(({ App }) => {
            if (!isMounted) return
            App.addListener('backButton', () => {
                // Priority 1: If a video player is active, close the video player first (returns to media info modal)
                if (typeof window !== 'undefined' && typeof (window as any).__hprimeActiveVideoCloseHandler === 'function') {
                    (window as any).__hprimeActiveVideoCloseHandler()
                    return
                }

                if (historyStackRef.current.length > 0) {
                    // Skip JS haptic because Android OS already produces native back haptic tick
                    goBack({ skipHaptics: true })
                    return
                }

                if (useAuthModalStore.getState().isOpen) {
                    useAuthModalStore.getState().closeModal()
                    return
                }

                if (window.location.pathname === '/' || window.location.pathname === '') {
                    App.minimizeApp()
                } else {
                    window.history.back()
                }
            }).then(handle => {
                if (isMounted) {
                    cleanupFn = () => handle.remove()
                } else {
                    handle.remove()
                }
            }).catch(() => {})
        }).catch(() => {})

        return () => {
            isMounted = false
            if (cleanupFn) {
                cleanupFn()
            }
        }
    }, [goBack])

    return (
        <PanelContext.Provider value={{ 
            activePanel, 
            activePayload, 
            historyStack, 
            canGoBack, 
            openPanel, 
            goBack, 
            closePanel, 
            closeAllPanels 
        }}>
            {children}
            <UnifiedDrawerShell />
        </PanelContext.Provider>
    )
}

export function usePanel() {
    const context = useContext(PanelContext)
    if (context === undefined) {
        return {
            activePanel: null,
            openPanel: () => {},
            closePanel: () => {},
            togglePanel: () => {},
            closeAllPanels: () => {},
            canGoBack: false,
            goBack: () => {},
            historyStack: []
        }
    }
    return context
}
