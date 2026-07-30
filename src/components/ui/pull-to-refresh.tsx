"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { Loader2, ArrowDown, Check } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { haptics } from "@/lib/haptics"

const PULL_THRESHOLD = 75
const MAX_PULL = 120

interface PullToRefreshProps {
    children: React.ReactNode
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const queryClient = useQueryClient()
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [hasPassedThreshold, setHasPassedThreshold] = useState(false)

    const touchStartY = useRef(0)
    const touchStartX = useRef(0)
    const isPulling = useRef(false)
    const passedRef = useRef(false)
    const currentYRef = useRef(0)
    const rafId = useRef<number | null>(null)

    const contentRef = useRef<HTMLDivElement>(null)
    const indicatorRef = useRef<HTMLDivElement>(null)

    const updateDomTransforms = useCallback((yPx: number, withTransition = false, transitionStyle = "") => {
        currentYRef.current = yPx

        if (withTransition) {
            if (rafId.current) {
                cancelAnimationFrame(rafId.current)
                rafId.current = null
            }
            if (contentRef.current) {
                contentRef.current.style.transition = transitionStyle
                contentRef.current.style.transform = yPx > 0 ? `translate3d(0, ${yPx}px, 0)` : ""
            }
            if (indicatorRef.current) {
                indicatorRef.current.style.transition = transitionStyle
                indicatorRef.current.style.transform = `translate3d(0, ${yPx}px, 0)`
                indicatorRef.current.style.opacity = yPx > 5 ? "1" : "0"
            }
            return
        }

        if (rafId.current !== null) return

        rafId.current = requestAnimationFrame(() => {
            const targetY = currentYRef.current
            const opacity = Math.min(targetY / 40, 1)

            if (contentRef.current) {
                contentRef.current.style.transition = "none"
                contentRef.current.style.transform = targetY > 0 ? `translate3d(0, ${targetY}px, 0)` : ""
            }
            if (indicatorRef.current) {
                indicatorRef.current.style.transition = "none"
                indicatorRef.current.style.transform = `translate3d(0, ${targetY}px, 0)`
                indicatorRef.current.style.opacity = String(opacity)
            }
            rafId.current = null
        })
    }, [])

    const handleTouchStart = useCallback((e: TouchEvent) => {
        if (typeof window === "undefined" || isRefreshing) return
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0

        // Only engage pull-to-refresh if strictly at the very top of the page AND touch starts in upper region
        if (scrollY <= 2 && e.touches[0].clientY < 250) {
            touchStartY.current = e.touches[0].clientY
            touchStartX.current = e.touches[0].clientX
            isPulling.current = true
            passedRef.current = false
            currentYRef.current = 0
        } else {
            isPulling.current = false
        }
    }, [isRefreshing])

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (!isPulling.current || isRefreshing || typeof window === "undefined") return
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0

        // Immediately abort if page scrolled down
        if (scrollY > 2) {
            isPulling.current = false
            updateDomTransforms(0, true, "transform 200ms ease-out")
            return
        }

        const currentTouchY = e.touches[0].clientY
        const currentTouchX = e.touches[0].clientX
        const diffY = currentTouchY - touchStartY.current
        const diffX = Math.abs(currentTouchX - touchStartX.current)

        // Ignore horizontal swipes (swiping rows left/right)
        if (diffX > Math.abs(diffY)) {
            isPulling.current = false
            updateDomTransforms(0, true, "transform 200ms ease-out")
            return
        }

        if (diffY > 0) {
            // Smooth resistance damping
            const pullDistance = Math.min(diffY * 0.4, MAX_PULL)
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
    }, [isRefreshing, updateDomTransforms])

    const handleTouchEnd = useCallback(async () => {
        if (!isPulling.current) return
        isPulling.current = false

        if (passedRef.current && !isRefreshing) {
            setIsRefreshing(true)
            updateDomTransforms(60, true, "transform 300ms cubic-bezier(0.2, 0.9, 0.3, 1)")

            requestAnimationFrame(() => {
                haptics.medium()
            })

            const startTime = Date.now()

            try {
                // Clear cached media rows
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

                // Trigger refresh event
                window.dispatchEvent(new CustomEvent("hprime:refresh-data"))

                const elapsed = Date.now() - startTime
                if (elapsed < 350) {
                    await new Promise(r => setTimeout(r, 350 - elapsed))
                }

                haptics.success()
            } catch (err) {
                haptics.error()
            } finally {
                setIsRefreshing(false)
                passedRef.current = false
                setHasPassedThreshold(false)
                updateDomTransforms(0, true, "transform 300ms cubic-bezier(0.2, 1.2, 0.4, 1)")
            }
        } else {
            passedRef.current = false
            setHasPassedThreshold(false)
            updateDomTransforms(0, true, "transform 200ms ease-out")
        }
    }, [isRefreshing, queryClient, updateDomTransforms])

    useEffect(() => {
        if (typeof window === "undefined") return

        // 100% Passive event listeners -> Zero blocking on native page scrolling & flinging!
        window.addEventListener("touchstart", handleTouchStart, { passive: true })
        window.addEventListener("touchmove", handleTouchMove, { passive: true })
        window.addEventListener("touchend", handleTouchEnd, { passive: true })

        return () => {
            window.removeEventListener("touchstart", handleTouchStart)
            window.removeEventListener("touchmove", handleTouchMove)
            window.removeEventListener("touchend", handleTouchEnd)
            if (rafId.current) {
                cancelAnimationFrame(rafId.current)
            }
        }
    }, [handleTouchStart, handleTouchMove, handleTouchEnd])

    return (
        <div className="relative w-full min-h-screen">
            {/* Minimal No-Background Floating Refresh Indicator */}
            <div
                ref={indicatorRef}
                className="fixed top-14 left-0 right-0 z-[120] flex items-center justify-center pointer-events-none opacity-0 drop-shadow-md"
            >
                <div className="flex items-center gap-2 text-white/90">
                    {isRefreshing ? (
                        <>
                            <Loader2 className="size-5 animate-spin text-red-500" />
                            <span className="text-xs font-semibold tracking-wide text-white/80">Refreshing...</span>
                        </>
                    ) : hasPassedThreshold ? (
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

            {/* Main Page Shell (Transformed strictly during active pull) */}
            <div ref={contentRef} className="w-full min-h-screen">
                {children}
            </div>
        </div>
    )
}
