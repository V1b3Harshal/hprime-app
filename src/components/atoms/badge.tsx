import * as React from "react"
import { cn } from "@/lib/utils"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: "glass" | "rating" | "primary" | "quality" | "outline" | "live"
    size?: "sm" | "md" | "lg"
    children: React.ReactNode
    className?: string
}

/**
 * Badge Atom
 * Optical padding, unified radius tokens, and consistent typography across metadata pills.
 */
export function Badge({
    variant = "glass",
    size = "md",
    children,
    className,
    ...props
}: BadgeProps) {
    const sizeClasses = {
        sm: "px-2 py-0.5 text-[10px]",
        md: "px-2.5 py-0.5 text-[11px] sm:text-xs",
        lg: "px-3 py-1 text-xs sm:text-sm"
    }[size]

    const variantClasses = {
        glass: "bg-white/[0.08] text-white/90 border border-white/[0.12] backdrop-blur-md",
        rating: "bg-amber-500/15 text-amber-300 border border-amber-500/25 font-semibold",
        primary: "bg-red-600 text-white font-bold shadow-sm",
        quality: "bg-white/[0.12] text-white font-bold uppercase tracking-wider border border-white/20",
        outline: "bg-transparent text-white/80 border border-white/20",
        live: "bg-red-600/20 text-red-400 border border-red-500/30 font-semibold animate-pulse"
    }[variant]

    return (
        <div
            className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-md font-medium select-none shrink-0 transition-colors duration-150",
                sizeClasses,
                variantClasses,
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
}
