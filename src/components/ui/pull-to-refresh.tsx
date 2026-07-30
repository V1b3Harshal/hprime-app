"use client"

import React, { useState, useRef, useCallback, useEffect } from "react"
import { Loader2, ArrowDown, Check } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { haptics } from "@/lib/haptics"

const PULL_THRESHOLD = 70
const MAX_PULL = 130
const VELOCITY_THRESHOLD = 0.65

interface PullToRefreshProps {
    children: React.ReactNode
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const queryClient = useQueryClient()
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [hasPassedThreshold, setHasPassedThreshold] = useState(false)

    const touchStartY = useRef(0)
    const lastTouchY = useRef(0)
    const lastTouchTime = useRef(0)
    const velocityRef = useRef(0)

    const isPulling = useRef(false)
    const passedRef = useRef(false)
    const pullYRef = useRef(0)
    const rafId = useRef<number | null>(null)

    const contentRef = useRef<HTMLDivElement>(null)
    const indicatorRef = useRef<HTMLDivElement>(null)

    // 1. requestAnimationFrame-synced DOM mutations (120Hz display refresh alignment)
    const updateDomTransforms = (yPx: number, withTransition = false, transitionStyle = "") => {
        if (rafId.current && !withTransition) return

        rafId.current = requestAnimationFrame(() => {
            const opacity = Math.min(yPx / 40, 1)

            if (contentRef.current) {
                // 6. Dynamic GPU memory management
                contentRef.current.style.willChange = yPx > 0 ? "transform" : "auto"
                contentRef.current.style.transition = withTransition ? transitionStyle : "none"
                contentRef.current.style.transform = `translate3d(0, ${yPx}px, 0)`
            }
            if (indicatorRef.current) {
                indicatorRef.current.style.willChange = yPx > 0 ? "transform, opacity" : "auto"
                indicatorRef.current.style.transition = withTransition ? transitionStyle : "none"
                indicatorRef.current.style.transform = `translate3d(0, ${yPx}px, 0)`
                indicatorRef.current.style.opacity = String(opacity)
            }

            rafId.current = null
        })
    }

    const handleTouchStart = useCallback((e: TouchEvent) => {
        if (typeof window === "undefined") return
        if (window.scrollY <= 2 && !isRefreshing) {
            const touch = e.touches[0]
            touchStartY.current = touch.clientY
            lastTouchY.current = touch.clientY
            lastTouchTime.current = performance.now()
            velocityRef.current = 0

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

        const touch = e.touches[0]
        const now = performance.now()
        const diff = touch.clientY - touchStartY.current

        // 7. Track velocity for fast flicks
        const dt = now - lastTouchTime.current
        if (dt > 0) {
            const dy = touch.clientY - lastTouchY.current
            velocityRef.current = dy / dt
        }
        lastTouchY.current = touch.clientY
        lastTouchTime.current = now

        if (diff > 0) {
            // 3. 8px slop threshold before preventDefault to preserve smooth page scroll start
            if (diff > 8 && e.cancelable) {
                e.preventDefault()
            }

            // iOS progressive resistance math
            const pullDistance = Math.min(diff * 0.35 + Math.pow(diff, 0.8) * 0.08, MAX_PULL)
            pullYRef.current = pullDistance

            updateDomTransforms(pullDistance, false)

            const isQualifying = pullDistance >= PULL_THRESHOLD || (pullDistance > 45 && velocityRef.current > VELOCITY_THRESHOLD)

            if (isQualifying && !passedRef.current) {
                passedRef.current = true
                setHasPassedThreshold(true)
                haptics.light()
            } else if (!isQualifying && passedRef.current) {
                passedRef.current = false
                setHasPassedThreshold(false)
            }
        }
    }, [isRefreshing])

    const handleTouchEnd = useCallback(async () => {
        if (!isPulling.current) return
        isPulling.current = false

        const isTriggered = passedRef.current || (pullYRef.current > 45 && velocityRef.current > VELOCITY_THRESHOLD)

        if (isTriggered && !isRefreshing) {
            setIsRefreshing(true)

            // Hold indicator at 60px during refresh
            pullYRef.current = 60
            updateDomTransforms(60, true, "transform 300ms cubic-bezier(0.2, 0.9, 0.3, 1)")

            // 6. Synced haptics
            requestAnimationFrame(() => {
                haptics.medium()
            })

            const startTime = Date.now()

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

                // 8. Minimum 300ms visibility so refresh indicator doesn't flash
                const elapsed = Date.now() - startTime
                if (elapsed < 300) {
                    await new Promise(r => setTimeout(r, 300 - elapsed))
                }

                haptics.success()
            } catch (err) {
                haptics.error()
            } finally {
                setIsRefreshing(false)
                passedRef.current = false
                setHasPassedThreshold(false)

                // 4. Subtle Apple Spring Overshoot (-3px)
                if (contentRef.current) {
                    const animation = contentRef.current.animate(
                        [
                            { transform: "translate3d(0, 60px, 0)" },
                            { transform: "translate3d(0, -3px, 0)" },
                            { transform: "translate3d(0, 0px, 0)" }
                        ],
                        {
                            duration: 380,
                            easing: "cubic-bezier(0.2, 1.4, 0.4, 1)",
                            fill: "forwards"
                        }
                    )
                    animation.onfinish = () => {
                        if (contentRef.current) {
                            contentRef.current.style.willChange = "auto"
                        }
                    }
                }

                if (indicatorRef.current) {
                    const anim = indicatorRef.current.animate(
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
                    anim.onfinish = () => {
                        if (indicatorRef.current) {
                            indicatorRef.current.style.willChange = "auto"
                        }
                    }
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
            if (rafId.current) {
                cancelAnimationFrame(rafId.current)
            }
        }
    }, [handleTouchStart, handleTouchMove, handleTouchEnd])

    return (
        // 2. touchAction: pan-y and 5. contain: layout paint
        <div
            className="relative w-full min-h-screen overflow-x-hidden"
            style={{ touchAction: "pan-y" }}
        >
            {/* Pull to Refresh Indicator Container (Direct RAF Mutated) */}
            <div
                ref={indicatorRef}
                className="fixed top-3 left-0 right-0 z-[100] flex items-center justify-center pointer-events-none opacity-0"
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

            {/* Page Main Content Container (Direct RAF Mutated with contain: layout paint) */}
            <div
                ref={contentRef}
                className="w-full min-h-screen"
                style={{ contain: "layout paint" }}
            >
                {children}
            </div>
        </div>
    )
}
