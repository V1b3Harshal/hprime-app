"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { Loader2, ArrowDown } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { haptics } from "@/lib/haptics"

const PULL_THRESHOLD = 75
const MAX_PULL = 120

interface PullToRefreshProps {
    children: React.ReactNode
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const queryClient = useQueryClient()
    const [pullY, setPullY] = useState(0)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [hasPassedThreshold, setHasPassedThreshold] = useState(false)

    const touchStartY = useRef(0)
    const isPulling = useRef(false)
    const passedRef = useRef(false)

    const handleTouchStart = useCallback((e: TouchEvent) => {
        if (typeof window === "undefined") return
        if (window.scrollY <= 2 && !isRefreshing) {
            touchStartY.current = e.touches[0].clientY
            isPulling.current = true
        }
    }, [isRefreshing])

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (!isPulling.current || isRefreshing || typeof window === "undefined") return
        if (window.scrollY > 5) {
            isPulling.current = false
            setPullY(0)
            return
        }

        const currentY = e.touches[0].clientY
        const diff = currentY - touchStartY.current

        if (diff > 0) {
            // Apply rubber-band resistance damping
            const pullDistance = Math.min(diff * 0.45, MAX_PULL)
            setPullY(pullDistance)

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
            haptics.medium()
            setPullY(60)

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
                setPullY(0)
            }
        } else {
            passedRef.current = false
            setHasPassedThreshold(false)
            setPullY(0)
        }
    }, [isRefreshing, queryClient])

    useEffect(() => {
        if (typeof window === "undefined") return

        window.addEventListener("touchstart", handleTouchStart, { passive: true })
        window.addEventListener("touchmove", handleTouchMove, { passive: true })
        window.addEventListener("touchend", handleTouchEnd)

        return () => {
            window.removeEventListener("touchstart", handleTouchStart)
            window.removeEventListener("touchmove", handleTouchMove)
            window.removeEventListener("touchend", handleTouchEnd)
        }
    }, [handleTouchStart, handleTouchMove, handleTouchEnd])

    const indicatorOpacity = Math.min(pullY / 40, 1)
    const arrowRotate = Math.min((pullY / PULL_THRESHOLD) * 180, 180)

    return (
        <div className="relative w-full min-h-screen overflow-x-hidden">
            {/* Pull to Refresh Indicator Container */}
            <div
                className="fixed top-3 left-0 right-0 z-[100] flex items-center justify-center pointer-events-none transition-transform duration-75 ease-out"
                style={{
                    transform: `translate3d(0, ${pullY}px, 0)`,
                    opacity: indicatorOpacity,
                    willChange: "transform, opacity",
                }}
            >
                <div className="flex items-center gap-2.5 px-4 py-2 bg-zinc-950/90 backdrop-blur-xl border border-white/10 rounded-full shadow-2xl text-white/90">
                    {isRefreshing ? (
                        <>
                            <Loader2 className="size-4 animate-spin text-red-500" />
                            <span className="text-xs font-medium tracking-wide">Refreshing HPRIME...</span>
                        </>
                    ) : (
                        <>
                            <ArrowDown
                                className={`size-4 transition-transform duration-150 ${
                                    hasPassedThreshold ? "text-red-500" : "text-zinc-400"
                                }`}
                                style={{ transform: `rotate(${arrowRotate}deg)` }}
                            />
                            <span className="text-xs font-medium tracking-wide">
                                {hasPassedThreshold ? "Release to refresh" : "Pull to refresh"}
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* Page Content Container with Smooth GPU Spring Transition */}
            <div
                className={`w-full min-h-screen ${
                    isPulling.current ? "" : "transition-transform duration-300 ease-out"
                }`}
                style={{
                    transform: `translate3d(0, ${pullY}px, 0)`,
                    willChange: "transform",
                }}
            >
                {children}
            </div>
        </div>
    )
}
