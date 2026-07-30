"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { Loader2, ArrowDown, Check } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { haptics } from "@/lib/haptics"

const PULL_THRESHOLD = 75
const MAX_PULL = 130

interface PullToRefreshProps {
    children: React.ReactNode
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const queryClient = useQueryClient()
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [hasPassedThreshold, setHasPassedThreshold] = useState(false)

    const touchStartY = useRef(0)
    const isPulling = useRef(false)
    const passedRef = useRef(false)
    const pullYRef = useRef(0)

    const contentRef = useRef<HTMLDivElement>(null)
    const indicatorRef = useRef<HTMLDivElement>(null)

    const updateDomTransforms = (yPx: number, withTransition = false, transitionStyle = "") => {
        const opacity = Math.min(yPx / 40, 1)

        if (contentRef.current) {
            contentRef.current.style.transition = withTransition ? transitionStyle : "none"
            contentRef.current.style.transform = `translate3d(0, ${yPx}px, 0)`
        }
        if (indicatorRef.current) {
            indicatorRef.current.style.transition = withTransition ? transitionStyle : "none"
            indicatorRef.current.style.transform = `translate3d(0, ${yPx}px, 0)`
            indicatorRef.current.style.opacity = `${opacity}`
        }
    }

    const handleTouchStart = useCallback((e: TouchEvent) => {
        if (typeof window === "undefined") return
        if (window.scrollY <= 2 && !isRefreshing) {
            touchStartY.current = e.touches[0].clientY
            isPulling.current = true
            pullYRef.current = 0
            passedRef.current = false
            updateDomTransforms(0, false)
        }
    }, [isRefreshing])

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (!isPulling.current || isRefreshing || typeof window === "undefined") return
        if (window.scrollY > 5) {
            isPulling.current = false
            updateDomTransforms(0, true, "transform 250ms cubic-bezier(0.2, 0.8, 0.2, 1)")
            return
        }

        const currentY = e.touches[0].clientY
        const diff = currentY - touchStartY.current

        if (diff > 0) {
            // Prevent Capacitor Webview page scroll conflict
            if (e.cancelable) {
                e.preventDefault()
            }

            // iOS-style progressive resistance math
            const pullDistance = Math.min(diff * 0.35 + Math.pow(diff, 0.8) * 0.08, MAX_PULL)
            pullYRef.current = pullDistance

            // Direct 120Hz DOM mutation (Zero React state re-renders during drag)
            updateDomTransforms(pullDistance, false)

            if (pullDistance >= PULL_THRESHOLD && !passedRef.current) {
                passedRef.current = true
                setHasPassedThreshold(true)
                haptics.light()
            } else if (pullDistance < PULL_THRESHOLD && passedRef.current) {
                passedRef.current = false
                setHasPassedThreshold(false)
            }
        }
    }, [isRefreshing])

    const handleTouchEnd = useCallback(async () => {
        if (!isPulling.current) return
        isPulling.current = false

        if (passedRef.current && !isRefreshing) {
            setIsRefreshing(true)

            // Hold indicator at 60px during refresh
            pullYRef.current = 60
            updateDomTransforms(60, true, "transform 300ms cubic-bezier(0.2, 0.9, 0.3, 1)")

            requestAnimationFrame(() => {
                haptics.medium()
            })

            try {
                // Clear sessionStorage cached media rows
                if (typeof window !== "undefined") {
                    try {
                        const keysToRemove: string[] = []
                        for (let i = 0; i < sessionStorage.length; i++) {
                            const key = sessionStorage.key(i)
                            if (key && (key.startsWith("hprime_") || key.startsWith("cache_"))) {
                                keysToRemove.push(key)
                            }
                        }
                        keysToRemove.forEach(k => sessionStorage.removeItem(k))
                    } catch {}
                }

                // Invalidate all TanStack Query cache
                await queryClient.invalidateQueries()

                // Trigger custom refresh event for active page components
                window.dispatchEvent(new CustomEvent("hprime:refresh-data"))

                haptics.success()
            } catch (err) {
                haptics.error()
            } finally {
                setIsRefreshing(false)
                passedRef.current = false
                setHasPassedThreshold(false)

                // Native Web Animations API Overshoot Spring Bounce Back
                if (contentRef.current) {
                    contentRef.current.animate(
                        [
                            { transform: "translate3d(0, 60px, 0)" },
                            { transform: "translate3d(0, -6px, 0)" },
                            { transform: "translate3d(0, 0px, 0)" }
                        ],
                        {
                            duration: 380,
                            easing: "cubic-bezier(0.2, 1.4, 0.4, 1)",
                            fill: "forwards"
                        }
                    )
                }

                if (indicatorRef.current) {
                    indicatorRef.current.animate(
                        [
                            { transform: "translate3d(0, 60px, 0)", opacity: 1 },
                            { transform: "translate3d(0, 0px, 0)", opacity: 0 }
                        ],
                        {
                            duration: 300,
                            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
                            fill: "forwards"
                        }
                    )
                }

                pullYRef.current = 0
            }
        } else {
            passedRef.current = false
            setHasPassedThreshold(false)
            updateDomTransforms(0, true, "transform 320ms cubic-bezier(0.2, 0.9, 0.3, 1)")
            pullYRef.current = 0
        }
    }, [isRefreshing, queryClient])

    useEffect(() => {
        if (typeof window === "undefined") return

        // passive: false allows e.preventDefault() to prevent webview scroll bounce
        window.addEventListener("touchstart", handleTouchStart, { passive: true })
        window.addEventListener("touchmove", handleTouchMove, { passive: false })
        window.addEventListener("touchend", handleTouchEnd)

        return () => {
            window.removeEventListener("touchstart", handleTouchStart)
            window.removeEventListener("touchmove", handleTouchMove)
            window.removeEventListener("touchend", handleTouchEnd)
        }
    }, [handleTouchStart, handleTouchMove, handleTouchEnd])

    return (
        <div className="relative w-full min-h-screen overflow-x-hidden">
            {/* Pull to Refresh Indicator Container (Direct GPU Mutated) */}
            <div
                ref={indicatorRef}
                className="fixed top-3 left-0 right-0 z-[100] flex items-center justify-center pointer-events-none opacity-0"
                style={{ willChange: "transform, opacity" }}
            >
                <div className="flex items-center gap-2 px-3.5 py-1.5 bg-zinc-950/90 backdrop-blur-2xl border border-white/10 rounded-full shadow-2xl text-white/90">
                    {isRefreshing ? (
                        <>
                            <Loader2 className="size-4 animate-spin text-red-500" />
                            <span className="text-xs font-semibold tracking-wide text-zinc-200">Refreshing...</span>
                        </>
                    ) : hasPassedThreshold ? (
                        <>
                            <div className="size-4 rounded-full bg-red-600 flex items-center justify-center text-white">
                                <Check className="size-3 stroke-[3]" />
                            </div>
                            <span className="text-xs font-semibold tracking-wide text-white">Release to refresh</span>
                        </>
                    ) : (
                        <>
                            <ArrowDown className="size-4 text-zinc-400" />
                            <span className="text-xs font-medium tracking-wide text-zinc-400">Pull to refresh</span>
                        </>
                    )}
                </div>
            </div>

            {/* Page Main Content Container (Direct GPU Mutated) */}
            <div
                ref={contentRef}
                className="w-full min-h-screen"
                style={{ willChange: "transform" }}
            >
                {children}
            </div>
        </div>
    )
}
