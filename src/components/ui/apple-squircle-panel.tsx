import React, { useState, useEffect, useRef, useId } from "react"
import { getSvgPath } from "figma-squircle"
import { cn } from "@/lib/utils"

interface AppleSquirclePanelProps extends React.HTMLAttributes<HTMLDivElement> {
    children?: React.ReactNode
    className?: string
    radius?: number
    topLeftRadius?: number
    topRightRadius?: number
    bottomLeftRadius?: number
    bottomRightRadius?: number
    topOnly?: boolean
    bgColor?: string
    borderColor?: string
    strokeWidth?: number
}

export function AppleSquirclePanel({
    children,
    className,
    radius = 20,
    topLeftRadius,
    topRightRadius,
    bottomLeftRadius,
    bottomRightRadius,
    topOnly = false,
    bgColor = "rgba(10, 10, 10, 0.88)",
    borderColor = "transparent",
    strokeWidth = 0,
    ...props
}: AppleSquirclePanelProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const [pathD, setPathD] = useState<string>("")
    const [bounds, setBounds] = useState({ width: 0, height: 0 })
    const rawId = useId()
    const clipId = `apple-sq-${rawId.replace(/:/g, "")}`

    useEffect(() => {
        const node = containerRef.current
        if (!node) return

        const updatePath = () => {
            const rect = node.getBoundingClientRect()
            const w = Math.round(rect.width)
            const h = Math.round(rect.height)

            if (w > 0 && h > 0) {
                setBounds({ width: w, height: h })
                const tl = topLeftRadius ?? radius
                const tr = topRightRadius ?? radius
                const bl = bottomLeftRadius ?? (topOnly ? 0 : radius)
                const br = bottomRightRadius ?? (topOnly ? 0 : radius)

                const d = getSvgPath({
                    width: w,
                    height: h,
                    topLeftCornerRadius: Math.min(tl, Math.min(w, h) / 2),
                    topRightCornerRadius: Math.min(tr, Math.min(w, h) / 2),
                    bottomLeftCornerRadius: Math.min(bl, Math.min(w, h) / 2),
                    bottomRightCornerRadius: Math.min(br, Math.min(w, h) / 2),
                    cornerSmoothing: 1.0, // 100% Apple Corner Smoothing
                })
                setPathD(d)
            }
        }

        updatePath()

        const ro = new ResizeObserver(() => {
            updatePath()
        })
        ro.observe(node)

        return () => ro.disconnect()
    }, [radius, topLeftRadius, topRightRadius, bottomLeftRadius, bottomRightRadius, topOnly])

    const tl = topLeftRadius ?? radius
    const tr = topRightRadius ?? radius
    const bl = bottomLeftRadius ?? (topOnly ? 0 : radius)
    const br = bottomRightRadius ?? (topOnly ? 0 : radius)

    const fallbackRadius = `${tl}px ${tr}px ${br}px ${bl}px`

    return (
        <div
            ref={containerRef}
            className={cn("relative w-full h-full overflow-hidden", className)}
            style={{
                borderRadius: fallbackRadius,
                ...(pathD ? {
                    clipPath: `url(#${clipId})`,
                    WebkitClipPath: `url(#${clipId})`,
                } : {}),
                ...props.style,
            }}
            {...props}
        >
            {bounds.width > 0 && bounds.height > 0 && pathD && (
                <svg
                    className="absolute inset-0 w-full h-full pointer-events-none z-0"
                    width={bounds.width}
                    height={bounds.height}
                    viewBox={`0 0 ${bounds.width} ${bounds.height}`}
                >
                    <defs>
                        <clipPath id={clipId}>
                            <path d={pathD} />
                        </clipPath>
                    </defs>
                    <path
                        d={pathD}
                        fill={bgColor}
                        stroke={borderColor}
                        strokeWidth={strokeWidth}
                        vectorEffect="non-scaling-stroke"
                    />
                </svg>
            )}

            {/* Content Container clipped by outer 100% Apple Squircle clipPath */}
            <div className="relative z-10 w-full h-full overflow-hidden bg-transparent">
                {children}
            </div>
        </div>
    )
}
