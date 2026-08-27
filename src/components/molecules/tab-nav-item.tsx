"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"

export interface TabNavItemProps {
    id: string
    label: string
    icon: React.ComponentType<{ className?: string }>
    isActive: boolean
    isLocked?: boolean
    onClick: () => void
}

export function TabNavItem({
    label,
    icon: Icon,
    isActive,
    isLocked = false,
    onClick,
}: TabNavItemProps) {
    const handleClick = () => {
        haptics.selection()
        onClick()
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            className={cn(
                "relative flex flex-col items-center justify-center flex-1 h-full py-1",
                "transition-[transform,color] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] cursor-pointer select-none transform-gpu active:scale-90",
                isActive ? "text-white" : "text-white/45 hover:text-white/75"
            )}
        >
            {/* Active Glow Pill Indicator */}
            {isActive && (
                <span
                    className="absolute -top-1 w-8 h-1 rounded-full bg-red-600 shadow-[0_0_12px_rgba(229,9,20,0.8)] animate-in fade-in zoom-in-95 duration-150"
                />
            )}

            {/* Icon */}
            <div className="relative">
                <Icon
                    className={cn(
                        "w-5 h-5 transition-transform duration-150",
                        isActive && "scale-110 text-red-500"
                    )}
                />
                {isLocked && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-white/30" />
                )}
            </div>

            {/* Label */}
            <span
                className={cn(
                    "text-[10px] font-bold tracking-tight mt-0.5 transition-colors leading-none",
                    isActive ? "text-white" : "text-white/50"
                )}
            >
                {label}
            </span>
        </button>
    )
}
