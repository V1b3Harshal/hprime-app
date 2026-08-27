"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react"
import { MediaDetailModal, MediaItemDetail } from "@/components/media-detail-modal"
import { usePanel } from "@/components/panel-provider"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { useUserStore } from "@/stores/useUserStore"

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

export function MediaModalProvider({ children }: { children: ReactNode }) {
    const { activePanel, activePayload, openPanel, goBack, closeAllPanels } = usePanel()
    const isOpen = activePanel === 'media-detail'

    // Dynamically derive active media details from current top of panel history stack
    const mediaId = isOpen && activePayload?.mediaId ? (activePayload.mediaId as number) : null
    const mediaType = isOpen && activePayload?.mediaType ? (activePayload.mediaType as "movie" | "tv") : null
    const initialData = isOpen && activePayload?.initialData ? (activePayload.initialData as MediaItemDetail) : null

    const [activeRowId, setActiveRowId] = useState<string | null>(null)
    const guestViewCountRef = useRef(0)

    const openModal = useCallback((id: number, type: "movie" | "tv", data?: MediaItemDetail | null) => {
        const user = useUserStore.getState().user
        if (!user) {
            guestViewCountRef.current += 1
            // If unsigned guest has already viewed 3 titles this session, prompt 1-tap sign in
            if (guestViewCountRef.current > 3) {
                useAuthModalStore.getState().openModal({
                    title: 'Unlock Unlimited Cinema',
                    description: 'Sign in to continue exploring the full 4K catalog, personalized recommendations, and watchlists.'
                })
                return
            }
        }
        setActiveRowId(null)
        openPanel('media-detail', { mediaId: id, mediaType: type, initialData: data || null })
    }, [openPanel])

    const closeModal = useCallback(() => {
        if (useAuthModalStore.getState().isOpen) {
            useAuthModalStore.getState().closeModal()
            return
        }
        closeAllPanels()
    }, [closeAllPanels])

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
