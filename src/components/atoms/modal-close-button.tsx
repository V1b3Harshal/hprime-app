"use client"

import React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { haptics } from "@/lib/haptics"
import { absorbGhostClicks } from "@/lib/ghost-click-preventer"

export interface ModalCloseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  onClose?: () => void
  /** Size variant */
  size?: "default" | "sm"
  /** Label for accessibility */
  label?: string
}

/**
 * ModalCloseButton — Apple/Netflix cinema-grade tactile close button.
 * Enforces 44x44px minimum touch target ergonomics with subtle frosted glass aesthetics.
 * Integrated with Ghost Click Shield to prevent tap-through on mobile dismissals.
 */
export const ModalCloseButton = React.forwardRef<HTMLButtonElement, ModalCloseButtonProps>(
  ({ onClose, onClick, size = "default", label = "Close dialog", className, disabled, ...props }, ref) => {
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      e.stopPropagation()
      if (disabled) return
      haptics.soft()
      absorbGhostClicks(350)
      onClick?.(e)
      onClose?.()
    }

    const isSm = size === "sm"

    return (
      <button
        ref={ref}
        type="button"
        onClick={handleClick}
        disabled={disabled}
        aria-label={label}
        className={cn(
          // Touch target expansion (min 44x44px)
          "group relative flex items-center justify-center -m-2 p-2 rounded-full",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141418]",
          "cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
          className
        )}
        {...props}
      >
        {/* Visual Pill Surface */}
        <div
          className={cn(
            "flex items-center justify-center rounded-full transition-[transform,background-color,border-color] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] transform-gpu",
            "bg-white/[0.08] hover:bg-white/[0.16] active:bg-white/[0.24] active:scale-90",
            "border border-white/[0.1] shadow-sm",
            isSm ? "w-7 h-7" : "w-8 h-8"
          )}
        >
          <X
            className={cn(
              "text-white/60 group-hover:text-white transition-colors stroke-[2.25]",
              isSm ? "w-3.5 h-3.5" : "w-4 h-4"
            )}
          />
        </div>
      </button>
    )
  }
)

ModalCloseButton.displayName = "ModalCloseButton"
