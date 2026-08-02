import React from "react"
import { SmoothCorners } from "@lisse/react"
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
        <SmoothCorners
            corners={{
                topLeft: { radius: tl, smoothing: 0.8 },
                topRight: { radius: tr, smoothing: 0.8 },
                bottomLeft: { radius: bl, smoothing: 0.8 },
                bottomRight: { radius: br, smoothing: 0.8 },
            }}
            className={cn("relative w-full h-full overflow-hidden", className)}
            style={{
                backgroundColor: bgColor || undefined,
                borderColor: borderColor || undefined,
                borderWidth: strokeWidth ? `${strokeWidth}px` : undefined,
                ...style,
            }}
            {...props}
        >
            <div className="relative z-10 w-full h-full overflow-hidden bg-transparent flex items-center justify-center">
                {children}
            </div>
        </SmoothCorners>
    )
}
