"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { RefreshCw } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { clearApiCache } from "@/lib/api"
import { haptics } from "@/lib/haptics"
import { cn } from "@/lib/utils"

const PULL_TOP_THRESHOLD = 75
const PULL_BOTTOM_THRESHOLD = 40
const MAX_PULL = 120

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
    const iconRef = useRef<SVGSVGElement>(null)

    const updateDomTransforms = useCallback((yPx: number, withTransition = false, transitionDurationMs = 300, isRebound = false) => {
        currentYRef.current = yPx

        // Cancel any pending RAF frame to prevent transition stomping race conditions
        if (rafId.current !== null) {
            cancelAnimationFrame(rafId.current)
            rafId.current = null
        }

        // NOTE: Content layer (contentRef) stays 100% stationary — zero layout sliding!

        if (withTransition) {
            const easing = isRebound ? AUTHENTIC_SPRING_REBOUND : SMOOTH_RELEASE_EASING
            const transitionStyle = `transform ${transitionDurationMs}ms ${easing}, opacity ${transitionDurationMs}ms ease-out`

            if (topIndicatorRef.current) {
                topIndicatorRef.current.style.transition = transitionStyle
                if (yPx > 0) {
                    const targetY = Math.min(yPx, 50)
                    topIndicatorRef.current.style.transform = `translate3d(-50%, ${targetY}px, 0) scale(1)`
                    topIndicatorRef.current.style.opacity = "1"
                } else {
                    topIndicatorRef.current.style.transform = `translate3d(-50%, -40px, 0) scale(0.5)`
                    topIndicatorRef.current.style.opacity = "0"
                }
            }
            if (bottomIndicatorRef.current) {
                bottomIndicatorRef.current.style.transition = transitionStyle
                bottomIndicatorRef.current.style.opacity = yPx < -5 ? "1" : "0"
            }
            return
        }

        rafId.current = requestAnimationFrame(() => {
            rafId.current = null
            if (!isMountedRef.current) return
            const targetY = currentYRef.current

            if (topIndicatorRef.current) {
                topIndicatorRef.current.style.transition = "none"
                if (targetY > 0) {
                    const pullDownY = targetY
                    const translateY = Math.min(pullDownY, 50)
                    const scale = Math.min(0.5 + (pullDownY / PULL_TOP_THRESHOLD) * 0.5, 1)
                    const rotate = pullDownY * 5
                    const opacity = Math.min(pullDownY / 15, 1)

                    topIndicatorRef.current.style.transform = `translate3d(-50%, ${translateY}px, 0) scale(${scale})`
                    topIndicatorRef.current.style.opacity = String(opacity)

                    if (iconRef.current && !isRefreshingRef.current) {
                        iconRef.current.style.transform = `rotate(${rotate}deg)`
                    }
                } else {
                    topIndicatorRef.current.style.transform = `translate3d(-50%, -40px, 0) scale(0.5)`
                    topIndicatorRef.current.style.opacity = "0"
                }
            }
            if (bottomIndicatorRef.current) {
                const opacity = Math.min(Math.abs(Math.min(targetY, 0)) / 30, 1)
                bottomIndicatorRef.current.style.transition = "none"
                bottomIndicatorRef.current.style.opacity = String(opacity)
            }
        })
    }, [])

    const handleTouchStart = useCallback((e: TouchEvent) => {
        // Synchronous guard against double pulling during refresh
        if (typeof window === "undefined" || isRefreshingRef.current || !isMountedRef.current) return
        if (e.touches.length > 1) return // Ignore multi-touch gestures

        const target = e.target as HTMLElement | null
        const touch = e.touches[0]

        // Do NOT trigger pull-to-refresh inside modals, side panels, drawers, or overlay dialogs!
        if (target && target.closest('[role="dialog"], [data-uia="modal"], .modal-overlay, [data-panel]')) {
            isPulling.current = false
            pullDirection.current = null
            return
        }

        // Inspect parent scroll containers to check if any container is scrolled down
        let scrollableParent: HTMLElement | null = target
        let isScrolledDown = false

        while (scrollableParent && scrollableParent !== document.body) {
            if (scrollableParent.scrollTop > 2) {
                isScrolledDown = true
                break
            }
            scrollableParent = scrollableParent.parentElement
        }

        // If content is currently scrolled down, do NOT trigger pull-to-refresh!
        if (isScrolledDown) {
            isPulling.current = false
            pullDirection.current = null
            return
        }

        const windowScrollY = window.scrollY || document.documentElement.scrollTop || 0
        const isAtTop = windowScrollY <= 5

        if (isAtTop) {
            pullDirection.current = "down"
            touchStartY.current = touch.clientY
            touchStartX.current = touch.clientX
            isPulling.current = true
            passedTopRef.current = false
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

        // Strict horizontal or diagonal swipe rejection (e.g. Swiper card rows)
        if (diffX > Math.abs(diffY) * 0.7 || diffY < 0) {
            isPulling.current = false
            updateDomTransforms(0, true, 200)
            return
        }

        if (pullDirection.current === "down" && diffY > 20 && Math.abs(diffY) > diffX * 1.5) {
            const pullDistance = calculateRubberBandDistance(diffY - 20)
            updateDomTransforms(pullDistance, false)

            if (pullDistance >= PULL_TOP_THRESHOLD && !passedTopRef.current) {
                passedTopRef.current = true
                if (isMountedRef.current) setHasPassedTopThreshold(true)
                haptics.light()
            } else if (pullDistance < PULL_TOP_THRESHOLD && passedTopRef.current) {
                passedTopRef.current = false
                if (isMountedRef.current) setHasPassedTopThreshold(false)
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
                updateDomTransforms(42, true, 300, true)

                requestAnimationFrame(() => {
                    haptics.medium()
                })

                const startTime = Date.now()

                try {
                    clearApiCache()
                    await queryClient.invalidateQueries()
                    window.dispatchEvent(new CustomEvent("hprime:refresh-data"))

                    const elapsed = Date.now() - startTime
                    if (elapsed < 400) {
                        await new Promise(r => setTimeout(r, 400 - elapsed))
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
            {/* Top Floating Spring Spinner Badge */}
            <div
                ref={topIndicatorRef}
                className="fixed top-[calc(60px+max(24px,env(safe-area-inset-top,0px)))] left-1/2 z-[180] pointer-events-none opacity-0 drop-shadow-2xl will-change-transform -translate-x-1/2"
                style={{ transform: "translate3d(-50%, -40px, 0) scale(0.5)" }}
            >
                <div className="w-10 h-10 rounded-full bg-zinc-900/95 border border-white/15 shadow-2xl flex items-center justify-center text-red-500 backdrop-blur-md">
                    <RefreshCw
                        ref={iconRef}
                        className={cn(
                            "size-5 text-red-500 transition-transform duration-75",
                            isRefreshing && "animate-spin"
                        )}
                    />
                </div>
            </div>

            {/* Bottom Floating "Reached the End" Emoji Indicator */}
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

            {/* Main Page Shell (Content stays 100% stationary) */}
            <div ref={contentRef} className="w-full min-h-screen">
                {children}
            </div>
        </div>
    )
}
