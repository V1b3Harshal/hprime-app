"use client"

import React from "react"
import { ArrowLeft } from "lucide-react"
import { haptics } from "@/lib/haptics"
import { cn } from "@/lib/utils"

export interface CinemaBackButtonProps {
  onBack: () => void
  label?: string
  className?: string
}

/**
 * CinemaBackButton — Indivisible Atom for Player Navigation
 * Strict 44x44px minimum touch target, haptic feedback, active scale(0.97).
 */
export const CinemaBackButton: React.FC<CinemaBackButtonProps> = ({
  onBack,
  label = "Back",
  className,
}) => {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        haptics.light()
        onBack()
      }}
      aria-label={label}
      className={cn(
        "min-w-[44px] min-h-[44px] w-11 h-11 rounded-full flex items-center justify-center cursor-pointer select-none",
        "bg-black/75 hover:bg-black/90 active:scale-[0.97] transition-all duration-150 ease-out",
        "border border-white/15 backdrop-blur-xl shadow-xl text-white group",
        className
      )}
    >
      <ArrowLeft className="w-5 h-5 text-white/90 group-hover:text-white group-hover:-translate-x-0.5 transition-all duration-150 stroke-[2.2]" />
    </button>
  )
}
