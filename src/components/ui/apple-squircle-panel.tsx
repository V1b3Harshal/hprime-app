import React from "react"
import { cn } from "@/lib/utils"

export interface AppleSquirclePanelProps extends React.HTMLAttributes<HTMLDivElement> {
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

/**
 * Pure CSS Hardware-Accelerated Fluid Squircle Panel
 * Eliminates fragile SVG clipPath recalculation lags and portrait/landscape rotation bugs.
 */
export function AppleSquirclePanel({
    children,
    className,
    radius = 20,
    topLeftRadius,
    topRightRadius,
    bottomLeftRadius,
    bottomRightRadius,
    topOnly = false,
    bgColor,
    borderColor,
    strokeWidth = 0,
    style,
    ...props
}: AppleSquirclePanelProps) {
    const tl = topLeftRadius ?? radius
    const tr = topRightRadius ?? radius
    const bl = bottomLeftRadius ?? (topOnly ? 0 : radius)
    const br = bottomRightRadius ?? (topOnly ? 0 : radius)

    return (
        <div
            className={cn("relative overflow-hidden transition-all", className)}
            style={{
                borderRadius: `${tl}px ${tr}px ${br}px ${bl}px`,
                backgroundColor: bgColor || undefined,
                borderColor: borderColor || (strokeWidth > 0 ? "rgba(255, 255, 255, 0.1)" : undefined),
                borderWidth: strokeWidth ? `${strokeWidth}px` : undefined,
                borderStyle: strokeWidth ? "solid" : undefined,
                ...style,
            }}
            {...props}
        >
            {children}
        </div>
    )
}
