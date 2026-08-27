import * as React from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"

export interface SquircleCardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: "default" | "elevated" | "glass" | "interactive"
    radius?: "sm" | "md" | "lg" | "xl"
    enableHaptics?: boolean
    children: React.ReactNode
}

/**
 * SquircleCard Atom — Swiggy & Blinkit continuous-curvature card primitive.
 * Hardware-accelerated GPU transforms with 1px border highlight and active press scaling.
 */
export const SquircleCard = React.forwardRef<HTMLDivElement, SquircleCardProps>(
    (
        {
            className,
            variant = "default",
            radius = "lg",
            enableHaptics = false,
            onClick,
            children,
            ...props
        },
        ref
    ) => {
        const radiusClasses = {
            sm: "rounded-[12px]",
            md: "rounded-[14px]",
            lg: "rounded-[18px]",
            xl: "rounded-[24px]"
        }[radius]

        const variantClasses = {
            default: "bg-[#121216] border border-white/[0.08] shadow-md shadow-black/40",
            elevated: "bg-[#18181f] border border-white/[0.12] shadow-xl shadow-black/60",
            glass: "bg-white/[0.06] backdrop-blur-xl border border-white/[0.12]",
            interactive: "bg-[#121216] border border-white/[0.08] hover:border-white/[0.16] active:scale-[0.97] transition-[transform,border-color,background-color] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] cursor-pointer select-none will-change-transform"
        }[variant]

        const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
            if (enableHaptics || variant === "interactive") {
                haptics.light()
            }
            onClick?.(e)
        }

        return (
            <div
                ref={ref}
                onClick={handleClick}
                className={cn(
                    "relative overflow-hidden transform-gpu",
                    radiusClasses,
                    variantClasses,
                    className
                )}
                {...props}
            >
                {children}
            </div>
        )
    }
)

SquircleCard.displayName = "SquircleCard"
