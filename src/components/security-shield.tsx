"use client"

import { useEffect } from "react"
import { sileo } from "@/lib/custom-toast"

export function SecurityShield() {
    useEffect(() => {
        if (typeof window === "undefined") return

        // 1. Stylized Console Security Warning
        console.log(
            "%c🔒 HPRIME SECURITY SHIELD ACTIVE %c\nUnauthorized inspection or scraping of media stream endpoints and internal logic is strictly logged.",
            "color: #ef4444; font-size: 16px; font-weight: bold; background: #000; padding: 6px 12px; border-radius: 6px;",
            "color: #a1a1aa; font-size: 12px; font-weight: normal;"
        )

        // 2. Keyboard & Right-Click Event Listener
        const handleKeyDown = (e: KeyboardEvent) => {
            const isDebugActive = sessionStorage.getItem("hprime_debug_mode") === "true"

            // Secret Developer Debug Switch: Ctrl + Alt + Shift + D
            if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === "D" || e.key === "d")) {
                e.preventDefault()
                if (isDebugActive) {
                    sessionStorage.removeItem("hprime_debug_mode")
                    sileo.info({ title: "Security Shield Enabled", description: "Developer Debug Mode Deactivated." })
                } else {
                    sessionStorage.setItem("hprime_debug_mode", "true")
                    sileo.success({ title: "Developer Debug Mode Active", description: "Inspector & Context Menu unlocked." })
                }
                return
            }

            // Allow shortcuts if Developer Debug Mode is ON
            if (isDebugActive) return

            // Block DevTools Shortcuts (F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C, Ctrl+U)
            const isF12 = e.key === "F12"
            const isInspectCombo = e.ctrlKey && e.shiftKey && ["I", "J", "C", "i", "j", "c"].includes(e.key)
            const isViewSourceCombo = e.ctrlKey && (e.key === "U" || e.key === "u")

            if (isF12 || isInspectCombo || isViewSourceCombo) {
                e.preventDefault()
                e.stopPropagation()
                sileo.warning({
                    title: "Action Restricted",
                    description: "Developer tools inspection is disabled in production."
                })
            }
        }

        const handleContextMenu = (e: MouseEvent) => {
            const isDebugActive = sessionStorage.getItem("hprime_debug_mode") === "true"
            if (isDebugActive) return

            // Prevent right-click context menu on images, video containers, and cards
            const target = e.target as HTMLElement | null
            if (target && (target.tagName === "IMG" || target.tagName === "VIDEO" || target.closest("[data-protected='true']"))) {
                e.preventDefault()
            }
        }

        const handleDragStart = (e: DragEvent) => {
            const target = e.target as HTMLElement | null
            if (target && target.tagName === "IMG") {
                e.preventDefault()
            }
        }

        window.addEventListener("keydown", handleKeyDown, { capture: true })
        window.addEventListener("contextmenu", handleContextMenu, { capture: true })
        window.addEventListener("dragstart", handleDragStart, { capture: true })

        return () => {
            window.removeEventListener("keydown", handleKeyDown, { capture: true })
            window.removeEventListener("contextmenu", handleContextMenu, { capture: true })
            window.removeEventListener("dragstart", handleDragStart, { capture: true })
        }
    }, [])

    return null
}
