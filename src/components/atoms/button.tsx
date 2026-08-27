import * as React from "react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { Loader2 } from "lucide-react"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "glass" | "secondary" | "ghost" | "destructive" | "outline"
    size?: "sm" | "md" | "lg" | "icon" | "icon-sm"
    isLoading?: boolean
    enableHaptics?: boolean
    leftIcon?: React.ReactNode
    rightIcon?: React.ReactNode
}

/**
 * Universal Button Atom
 * Built-in haptics, active scaling feedback (Emil design engineering framework), and unified tokens.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className,
            variant = "glass",
            size = "md",
            isLoading = false,
            enableHaptics = true,
            leftIcon,
            rightIcon,
            children,
            onClick,
            disabled,
            ...props
        },
        ref
    ) => {
        const sizeClasses = {
            sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
            md: "h-10 px-4 text-sm gap-2 rounded-xl",
            lg: "h-12 px-6 text-base gap-2.5 rounded-xl font-semibold",
            icon: "w-10 h-10 rounded-xl p-0 justify-center",
            "icon-sm": "w-8 h-8 rounded-lg p-0 justify-center"
        }[size]

        const variantClasses = {
            primary: "bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold shadow-md shadow-red-950/40 border border-red-500/30",
            glass: "bg-white/[0.08] hover:bg-white/[0.14] active:bg-white/[0.20] text-white border border-white/[0.12] backdrop-blur-md",
            secondary: "bg-zinc-800/90 hover:bg-zinc-700 text-white border border-white/5",
            ghost: "bg-transparent hover:bg-white/10 active:bg-white/15 text-white/80 hover:text-white",
            destructive: "bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30",
            outline: "bg-transparent border border-white/20 hover:bg-white/5 text-white"
        }[variant]

        const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
            if (disabled || isLoading) return
            if (enableHaptics) {
                haptics.light()
            }
            onClick?.(e)
        }

        return (
            <button
                ref={ref}
                disabled={disabled || isLoading}
                onClick={handleClick}
                className={cn(
                    "relative inline-flex items-center justify-center font-medium select-none cursor-pointer",
                    "transition-[transform,background-color,border-color,opacity,box-shadow] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)]",
                    "active:scale-[0.97] transform-gpu will-change-transform",
                    "disabled:opacity-50 disabled:pointer-events-none disabled:active:scale-100",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50",
                    sizeClasses,
                    variantClasses,
                    className
                )}
                {...props}
            >
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-current" />
                ) : (
                    <>
                        {leftIcon && <span className="shrink-0">{leftIcon}</span>}
                        {children && <span>{children}</span>}
                        {rightIcon && <span className="shrink-0">{rightIcon}</span>}
                    </>
                )}
            </button>
        )
    }
)

Button.displayName = "Button"
