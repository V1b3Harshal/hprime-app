import * as React from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"

export interface PillChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    isActive?: boolean
    icon?: React.ReactNode
    count?: number | string
    variant?: "default" | "crimson" | "glass"
    size?: "sm" | "md" | "lg"
    children: React.ReactNode
}

/**
 * PillChip Atom — Swiggy/Blinkit tactile category and filter pill.
 * Active glowing state, light haptic tick, and instant touch-down physics.
 */
export const PillChip = React.forwardRef<HTMLButtonElement, PillChipProps>(
    (
        {
            className,
            isActive = false,
            icon,
            count,
            variant = "default",
            size = "md",
            onClick,
            children,
            disabled,
            ...props
        },
        ref
    ) => {
        const sizeClasses = {
            sm: "h-7 px-3 text-[11px] gap-1.5",
            md: "h-8.5 px-3.5 text-xs font-semibold gap-2",
            lg: "h-10 px-4 text-sm font-bold gap-2.5"
        }[size]

        const baseVariantClasses = {
            default: isActive
                ? "bg-white text-black font-extrabold shadow-md shadow-white/15 border-white"
                : "bg-white/[0.06] text-white/80 hover:text-white hover:bg-white/[0.10] border-white/[0.08] active:bg-white/[0.14]",
            crimson: isActive
                ? "bg-red-600 text-white font-extrabold shadow-md shadow-red-600/30 border-red-500"
                : "bg-white/[0.06] text-white/80 hover:text-white hover:bg-white/[0.10] border-white/[0.08] active:bg-white/[0.14]",
            glass: isActive
                ? "bg-white/20 text-white font-extrabold border-white/30 backdrop-blur-md"
                : "bg-white/[0.04] text-white/70 hover:text-white border-white/[0.06] backdrop-blur-md"
        }[variant]

        const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
            if (disabled) return
            haptics.light()
            onClick?.(e)
        }

        return (
            <button
                ref={ref}
                type="button"
                disabled={disabled}
                onClick={handleClick}
                className={cn(
                    "inline-flex items-center justify-center rounded-full border transition-[transform,background-color,border-color,color] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] select-none shrink-0 cursor-pointer transform-gpu active:scale-[0.96]",
                    sizeClasses,
                    baseVariantClasses,
                    disabled && "opacity-40 pointer-events-none",
                    className
                )}
                {...props}
            >
                {icon && <span className="shrink-0">{icon}</span>}
                <span className="truncate">{children}</span>
                {count !== undefined && (
                    <span
                        className={cn(
                            "px-1.5 py-0.2 rounded-full text-[10px] font-bold leading-tight",
                            isActive ? "bg-black/20 text-current" : "bg-white/10 text-white/60"
                        )}
                    >
                        {count}
                    </span>
                )}
            </button>
        )
    }
)

PillChip.displayName = "PillChip"
