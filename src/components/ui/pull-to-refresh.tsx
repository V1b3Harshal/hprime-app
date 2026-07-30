"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { Loader2, ArrowDown, Check } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { haptics } from "@/lib/haptics"

const PULL_TOP_THRESHOLD = 50
const PULL_BOTTOM_THRESHOLD = 40
const MAX_PULL = 110

// Authentic iOS/Android Overshoot Spring Elastic Rebound
const AUTHENTIC_SPRING_REBOUND = "cubic-bezier(0.18, 1.2, 0.32, 1)"
const SMOOTH_RELEASE_EASING = "cubic-bezier(0.16, 1, 0.3, 1)"

interface PullToRefreshProps {
    children: React.ReactNode
}

/**
 * Authentic Logarithmic Rubber-Band Stretch Physics
 * Stiffer as you pull further, exactly like physical rubber elasticity
 */
function calculateRubberBandDistance(distancePx: number): number {
    if (distancePx <= 0) return 0
    const tension = MAX_PULL * 1.35
    return MAX_PULL * (1 - Math.exp(-distancePx / tension))
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const queryClient = useQueryClient()
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [hasPassedTopThreshold, setHasPassedTopThreshold] = useState(false)
    const [hasReachedEnd, setHasReachedEnd] = useState(false)

    // Synchronous guards to prevent race conditions across frames & unmounts
    const isMountedRef = useRef(true)
    const isRefreshingRef = useRef(false)

    const touchStartY = useRef(0)
    const touchStartX = useRef(0)
    const isPulling = useRef(false)
    const pullDirection = useRef<"down" | "up" | null>(null)
    const passedTopRef = useRef(false)
    const passedBottomRef = useRef(false)
    const currentYRef = useRef(0)
    const rafId = useRef<number | null>(null)

    const contentRef = useRef<HTMLDivElement>(null)
    const topIndicatorRef = useRef<HTMLDivElement>(null)
    const bottomIndicatorRef = useRef<HTMLDivElement>(null)

    const updateDomTransforms = useCallback((yPx: number, withTransition = false, transitionDurationMs = 300, isRebound = false) => {
        currentYRef.current = yPx

        // Cancel any pending RAF frame to prevent transition stomping race conditions
        if (rafId.current !== null) {
            cancelAnimationFrame(rafId.current)
            rafId.current = null
        }

        if (withTransition) {
            const easing = isRebound ? AUTHENTIC_SPRING_REBOUND : SMOOTH_RELEASE_EASING
            const transitionStyle = `transform ${transitionDurationMs}ms ${easing}, opacity ${transitionDurationMs}ms ease-out`

            if (contentRef.current) {
                contentRef.current.style.transition = transitionStyle
                contentRef.current.style.transform = yPx !== 0 ? `translate3d(0, ${yPx}px, 0)` : ""
            }
            if (topIndicatorRef.current) {
                topIndicatorRef.current.style.transition = transitionStyle
                topIndicatorRef.current.style.transform = yPx > 0 ? `translate3d(0, ${yPx}px, 0)` : ""
                topIndicatorRef.current.style.opacity = yPx > 5 ? "1" : "0"
            }
            if (bottomIndicatorRef.current) {
                bottomIndicatorRef.current.style.transition = transitionStyle
                bottomIndicatorRef.current.style.transform = ""
                bottomIndicatorRef.current.style.opacity = yPx < -5 ? "1" : "0"
            }
            return
        }

        rafId.current = requestAnimationFrame(() => {
            rafId.current = null

            // Guard against stale unmounted execution or race conditions
            if (!isMountedRef.current) return
            const targetY = currentYRef.current

            if (contentRef.current) {
                contentRef.current.style.transition = "none"
                contentRef.current.style.transform = targetY !== 0 ? `translate3d(0, ${targetY}px, 0)` : ""
            }
            if (topIndicatorRef.current) {
                const opacity = Math.min(Math.max(targetY, 0) / 35, 1)
                topIndicatorRef.current.style.transition = "none"
                topIndicatorRef.current.style.transform = targetY > 0 ? `translate3d(0, ${targetY}px, 0)` : ""
                topIndicatorRef.current.style.opacity = String(opacity)
            }
            if (bottomIndicatorRef.current) {
                const opacity = Math.min(Math.abs(Math.min(targetY, 0)) / 30, 1)
                bottomIndicatorRef.current.style.transition = "none"
                bottomIndicatorRef.current.style.transform = ""
                bottomIndicatorRef.current.style.opacity = String(opacity)
            }
        })
    }, [])

    const handleTouchStart = useCallback((e: TouchEvent) => {
        // Synchronous guard against double pulling during refresh
        if (typeof window === "undefined" || isRefreshingRef.current || !isMountedRef.current) return
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0
        const windowHeight = window.innerHeight || 0
        const pageHeight = document.documentElement.scrollHeight || 0

        const isAtTop = scrollY <= 10
        const isAtBottom = scrollY + windowHeight >= pageHeight - 20

        if (isAtTop && e.touches[0].clientY < 550) {
            pullDirection.current = "down"
            touchStartY.current = e.touches[0].clientY
            touchStartX.current = e.touches[0].clientX
            isPulling.current = true
            passedTopRef.current = false
            currentYRef.current = 0
        } else if (isAtBottom) {
            pullDirection.current = "up"
            touchStartY.current = e.touches[0].clientY
            touchStartX.current = e.touches[0].clientX
            isPulling.current = true
            passedBottomRef.current = false
            currentYRef.current = 0
        } else {
            isPulling.current = false
            pullDirection.current = null
        }
    }, [])

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (!isPulling.current || isRefreshingRef.current || !isMountedRef.current || typeof window === "undefined") return

        const currentTouchY = e.touches[0].clientY
        const currentTouchX = e.touches[0].clientX
        const diffY = currentTouchY - touchStartY.current
        const diffX = Math.abs(currentTouchX - touchStartX.current)

        // Ignore horizontal swipes cleanly
        if (diffX > Math.abs(diffY)) {
            isPulling.current = false
            updateDomTransforms(0, true, 200)
            return
        }

        if (pullDirection.current === "down" && diffY > 0) {
            const pullDistance = calculateRubberBandDistance(diffY)
            updateDomTransforms(pullDistance, false)

            if (pullDistance >= PULL_TOP_THRESHOLD && !passedTopRef.current) {
                passedTopRef.current = true
                if (isMountedRef.current) setHasPassedTopThreshold(true)
                haptics.light()
            } else if (pullDistance < PULL_TOP_THRESHOLD && passedTopRef.current) {
                passedTopRef.current = false
                if (isMountedRef.current) setHasPassedTopThreshold(false)
            }
        } else if (pullDirection.current === "up" && diffY < 0) {
            const rawDistance = Math.abs(diffY)
            const pullDistance = calculateRubberBandDistance(rawDistance)
            updateDomTransforms(-pullDistance, false)

            if (pullDistance >= PULL_BOTTOM_THRESHOLD && !passedBottomRef.current) {
                passedBottomRef.current = true
                if (isMountedRef.current) setHasReachedEnd(true)
                haptics.light()
            } else if (pullDistance < PULL_BOTTOM_THRESHOLD && passedBottomRef.current) {
                passedBottomRef.current = false
                if (isMountedRef.current) setHasReachedEnd(false)
            }
        }
    }, [updateDomTransforms])

    const handleTouchEnd = useCallback(async () => {
        if (!isPulling.current || isRefreshingRef.current) return
        isPulling.current = false

        if (pullDirection.current === "down") {
            if (passedTopRef.current && !isRefreshingRef.current) {
                isRefreshingRef.current = true
                if (isMountedRef.current) setIsRefreshing(true)
                updateDomTransforms(50, true, 300, true)

                requestAnimationFrame(() => {
                    haptics.medium()
                })

                const startTime = Date.now()

                try {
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

                    await queryClient.invalidateQueries()
                    window.dispatchEvent(new CustomEvent("hprime:refresh-data"))

                    const elapsed = Date.now() - startTime
                    if (elapsed < 300) {
                        await new Promise(r => setTimeout(r, 300 - elapsed))
                    }

                    haptics.success()
                } catch (err) {
                    haptics.error()
                } finally {
                    isRefreshingRef.current = false
                    if (isMountedRef.current) {
                        setIsRefreshing(false)
                        passedTopRef.current = false
                        setHasPassedTopThreshold(false)
                        updateDomTransforms(0, true, 350, true)
                    }
                }
            } else {
                passedTopRef.current = false
                if (isMountedRef.current) setHasPassedTopThreshold(false)
                updateDomTransforms(0, true, 300, true)
            }
        } else if (pullDirection.current === "up") {
            if (passedBottomRef.current) {
                haptics.soft()
            }
            passedBottomRef.current = false
            if (isMountedRef.current) setHasReachedEnd(false)
            updateDomTransforms(0, true, 320, true)
        }

        pullDirection.current = null
    }, [queryClient, updateDomTransforms])

    useEffect(() => {
        isMountedRef.current = true
        if (typeof window === "undefined") return

        window.addEventListener("touchstart", handleTouchStart, { passive: true })
        window.addEventListener("touchmove", handleTouchMove, { passive: true })
        window.addEventListener("touchend", handleTouchEnd, { passive: true })

        return () => {
            isMountedRef.current = false
            window.removeEventListener("touchstart", handleTouchStart)
            window.removeEventListener("touchmove", handleTouchMove)
            window.removeEventListener("touchend", handleTouchEnd)
            if (rafId.current !== null) {
                cancelAnimationFrame(rafId.current)
                rafId.current = null
            }
        }
    }, [handleTouchStart, handleTouchMove, handleTouchEnd])

    return (
        <div className="relative w-full min-h-screen">
            {/* Top Floating Refresh Indicator */}
            <div
                ref={topIndicatorRef}
                className="fixed top-14 left-0 right-0 z-[120] flex items-center justify-center pointer-events-none opacity-0 drop-shadow-md will-change-transform"
            >
                <div className="flex items-center gap-2 text-white/90">
                    {isRefreshing ? (
                        <>
                            <Loader2 className="size-5 animate-spin text-red-500" />
                            <span className="text-xs font-semibold tracking-wide text-white/80">Refreshing...</span>
                        </>
                    ) : hasPassedTopThreshold ? (
                        <>
                            <Check className="size-5 text-red-500 stroke-[3]" />
                            <span className="text-xs font-semibold tracking-wide text-white">Release to refresh</span>
                        </>
                    ) : (
                        <>
                            <ArrowDown className="size-5 text-white/60" />
                            <span className="text-xs font-medium tracking-wide text-white/60">Pull to refresh</span>
                        </>
                    )}
                </div>
            </div>

            {/* Bottom Floating "Reached the End" Emoji Indicator (Appears in bottom overscroll gap) */}
            <div
                ref={bottomIndicatorRef}
                className="fixed bottom-10 left-0 right-0 z-[120] flex items-center justify-center pointer-events-none opacity-0 drop-shadow-lg will-change-transform"
            >
                <div className="flex items-center gap-1.5 text-white/90">
                    <span className="text-xs sm:text-sm font-bold tracking-wide text-white/90">
                        {hasReachedEnd ? "🍿 Oops! You've reached the end 🎬 ✨" : "✨ Pull up for end of page 🚀"}
                    </span>
                </div>
            </div>

            {/* Main Page Shell */}
            <div ref={contentRef} className="w-full min-h-screen will-change-transform">
                {children}
            </div>
        </div>
    )
}
