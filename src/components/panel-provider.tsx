"use client"

import React, { createContext, useContext, useState, useCallback, useEffect } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"

import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { useAuthModalStore } from "@/stores/useAuthModalStore"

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
    const { activePanel } = usePanel()
    const isOpen = activePanel !== null
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    // Prevent background body scroll & jump when drawer opens/closes
    useEffect(() => {
        if (!mounted || typeof window === 'undefined') return

        if (isOpen) {
            if (document.body.style.position !== 'fixed') {
                const scrollY = window.scrollY || document.documentElement.scrollTop || 0
                document.body.style.position = 'fixed'
                document.body.style.top = `-${scrollY}px`
                document.body.style.left = '0'
                document.body.style.right = '0'
                document.body.style.width = '100%'
                document.body.style.overflow = 'hidden'
            }
        } else {
            if (document.body.style.position === 'fixed') {
                const scrollY = Math.abs(parseInt(document.body.style.top || '0', 10))
                document.body.style.position = ''
                document.body.style.top = ''
                document.body.style.left = ''
                document.body.style.right = ''
                document.body.style.width = ''
                document.body.style.overflow = ''
                if (scrollY > 0) {
                    window.scrollTo(0, scrollY)
                }
            }
        }
    }, [isOpen, mounted])

    if (!mounted || typeof document === 'undefined') return null

    return createPortal(
        <div 
            className={cn(
                "fixed inset-0 z-[100] flex items-end justify-center pt-[calc(60px+env(safe-area-inset-top,0px))] md:pt-[80px] px-2 sm:px-4 md:px-8 pb-0 pointer-events-none",
                isOpen ? "visible" : "invisible"
            )}
            aria-labelledby="modal-title" 
            role="dialog" 
            aria-modal="true"
        >
            {/* Backdrop Overlay (Locked: no accidental click close) */}
            <div 
                className={cn(
                    "fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-300 pointer-events-auto z-0",
                    isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                )}
            />

            {/* Modal Body Container (Exact HeroHeader card spec) */}
            <div 
                className={cn(
                    "relative w-full mx-auto z-10 flex flex-col pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    "h-[calc(100dvh-56px)] sm:portrait:h-[calc(100dvh-68px)] md:h-[calc(100dvh-88px)] min-h-0 portrait:min-h-[420px] sm:portrait:min-h-[520px] max-h-[880px]",
                    isOpen ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
                )}
            >
                <AppleSquirclePanel
                    radius={22}
                    topOnly={true}
                    bgColor="rgba(9, 9, 11, 0.96)"
                    className="w-full h-full backdrop-blur-2xl rounded-t-[14px] sm:rounded-t-[22px] rounded-b-none overflow-hidden shadow-2xl"
                >
                    {/* Active Scrollable Content Mount Target */}
                    <div id="hprime-drawer-content" className="flex-1 flex flex-col overflow-hidden relative bg-transparent z-10 h-full rounded-t-[14px] sm:rounded-t-[22px] rounded-b-none" />
                </AppleSquirclePanel>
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
            // Check if popping video player state first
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
        if (typeof window !== 'undefined') {
            window.history.pushState({ hprimePanel: panel }, '')
        }
        setHistoryStack(prev => {
            // Search, Notifications, Settings menus open independently with an independent close action
            if (panel !== 'media-detail') {
                return [{ panel, payload: payload || null }]
            }
            
            // Media Detail history: Max 2 media items in history stack [Previous, Current]
            const mediaItems = prev.filter(item => item.panel === 'media-detail')
            const updated = [...mediaItems, { panel: 'media-detail' as const, payload: payload || null }]
            if (updated.length > 2) {
                return updated.slice(updated.length - 2)
            }
            return updated
        })
    }, [])

    const goBack = useCallback(() => {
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
        if (typeof window !== 'undefined' && window.history.state?.hprimePanel) {
            window.history.back()
        }
        setHistoryStack([])
    }, [])

    const closeAllPanels = useCallback(() => {
        if (typeof window !== 'undefined' && window.history.state?.hprimePanel) {
            window.history.back()
        }
        setHistoryStack([])
    }, [])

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
        throw new Error("usePanel must be used within a PanelProvider")
    }
    return context
}
