"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, Suspense } from "react"
import { MediaDetailModal, MediaItemDetail } from "@/components/media-detail-modal"
import { usePanel } from "@/components/panel-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { decodeShareToken } from "@/lib/obfuscation"

interface MediaModalContextType {
    isOpen: boolean
    mediaId: number | null
    mediaType: "movie" | "tv" | null
    initialData: MediaItemDetail | null
    openModal: (id: number, type: "movie" | "tv", initialData?: MediaItemDetail | null) => void
    closeModal: () => void
    
    // Inline expansion support
    activeRowId: string | null
    openExpansion: (rowId: string, id: number, type: "movie" | "tv", initialData?: MediaItemDetail | null) => void
    closeExpansion: () => void
}

const MediaModalContext = createContext<MediaModalContextType | undefined>(undefined)

function DeepLinkSync({ openModal }: { openModal: (id: number, type: "movie" | "tv") => void }) {
    useEffect(() => {
        if (typeof window === "undefined") return

        // ── Share token (?s=...) ──────────────────────────────────────────────
        const searchParams = new URLSearchParams(window.location.search)
        const sParam = searchParams.get("s")
        if (sParam) {
            const decoded = decodeShareToken(sParam)
            if (decoded) {
                const timer = setTimeout(() => openModal(decoded.id, decoded.type), 100)
                return () => clearTimeout(timer)
            }
        }

        // ── sessionStorage handoff from landing page ──────────────────────────
        // URL stays clean — no query params exposed to the user
        try {
            const raw = sessionStorage.getItem("hprime_open_media")
            if (raw) {
                sessionStorage.removeItem("hprime_open_media") // clear immediately
                const { id, type } = JSON.parse(raw)
                const parsedId = parseInt(id, 10)
                if (!isNaN(parsedId) && (type === "movie" || type === "tv")) {
                    const timer = setTimeout(() => openModal(parsedId, type), 100)
                    return () => clearTimeout(timer)
                }
            }
        } catch {}
    }, [openModal])

    return null
}

export function MediaModalProvider({ children }: { children: ReactNode }) {
    const { activePanel, activePayload, openPanel, goBack, closeAllPanels } = usePanel()
    const isOpen = activePanel === 'media-detail'

    // Dynamically derive active media details from current top of panel history stack
    const mediaId = isOpen && activePayload?.mediaId ? (activePayload.mediaId as number) : null
    const mediaType = isOpen && activePayload?.mediaType ? (activePayload.mediaType as "movie" | "tv") : null
    const initialData = isOpen && activePayload?.initialData ? (activePayload.initialData as MediaItemDetail) : null

    const [activeRowId, setActiveRowId] = useState<string | null>(null)

    const openModal = useCallback((id: number, type: "movie" | "tv", data?: MediaItemDetail | null) => {
        setActiveRowId(null)
        openPanel('media-detail', { mediaId: id, mediaType: type, initialData: data || null })
    }, [openPanel])

    const closeModal = useCallback(() => {
        if (useAuthModalStore.getState().isOpen) {
            useAuthModalStore.getState().closeModal()
            return
        }
        goBack()
        
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search)
            params.delete("mediaId")
            params.delete("type")
            params.delete("s")
            const newUrl = params.toString() ? `?${params.toString()}` : "/"
            window.history.replaceState(null, "", newUrl)
        }
    }, [goBack])

    const openExpansion = (rowId: string, id: number, type: "movie" | "tv", data?: MediaItemDetail | null) => {
        if (isOpen) closeAllPanels()
        setActiveRowId(rowId)
        openPanel('media-detail', { mediaId: id, mediaType: type, initialData: data || null })
    }

    const closeExpansion = () => {
        setActiveRowId(null)
        closeAllPanels()
    }

    useEffect(() => {
        if (isOpen) {
            setActiveRowId(null)
        }
    }, [isOpen])

    return (
        <MediaModalContext.Provider value={{ 
            isOpen, 
            mediaId, 
            mediaType, 
            initialData, 
            openModal, 
            closeModal,
            activeRowId,
            openExpansion,
            closeExpansion
        }}>
            <Suspense fallback={null}>
                <DeepLinkSync openModal={openModal} />
            </Suspense>
            {children}
            <MediaDetailModal
                key={mediaId ? `media-${mediaId}-${mediaType}` : 'media-modal-empty'}
                isOpen={isOpen}
                onClose={closeModal}
                mediaId={mediaId}
                mediaType={mediaType}
                initialData={initialData}
            />
        </MediaModalContext.Provider>
    )
}

export function useMediaModal() {
    const context = useContext(MediaModalContext)
    if (context === undefined) {
        return {
            isOpen: false,
            mediaId: null,
            mediaType: null,
            initialData: null,
            openModal: () => {},
            closeModal: () => {},
            activeRowId: null,
            openExpansion: () => {},
            closeExpansion: () => {}
        }
    }
    return context
}
