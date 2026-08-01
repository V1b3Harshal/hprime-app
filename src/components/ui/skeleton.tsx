import React from "react"
import { cn } from "@/lib/utils"

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
    shimmer?: boolean
}

export function Skeleton({ className, shimmer = true, ...props }: SkeletonProps) {
    return (
        <div
            className={cn(
                "rounded-md bg-zinc-900/80 border border-white/[0.04] relative overflow-hidden select-none pointer-events-none",
                shimmer && "animate-pulse",
                className
            )}
            {...props}
        >
            {shimmer && (
                <div
                    className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent pointer-events-none"
                />
            )}
        </div>
    )
}
