"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/atoms/button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { ChevronDown } from "lucide-react"
import { haptics } from "@/lib/haptics"
import { absorbGhostClicks } from "@/lib/ghost-click-preventer"
import { cn } from "@/lib/utils"

export interface SeasonPickerProps {
    totalSeasons: number
    selectedSeason: number
    onSelectSeason: (season: number) => void
    disabled?: boolean
    className?: string
}

export function SeasonPicker({
    totalSeasons,
    selectedSeason,
    onSelectSeason,
    disabled = false,
    className,
}: SeasonPickerProps) {
    const [isOpen, setIsOpen] = React.useState(false)
    const buttonRef = React.useRef<HTMLDivElement>(null)
    const dropdownRef = React.useRef<HTMLDivElement>(null)
    const [dropdownStyle, setDropdownStyle] = React.useState<React.CSSProperties>({})

    const updatePosition = React.useCallback(() => {
        if (!buttonRef.current || typeof window === "undefined") return
        const rect = buttonRef.current.getBoundingClientRect()
        const dropdownWidth = 192 // w-48 (12rem)
        
        // Right-align dropdown to button, but keep minimum 16px padding from screen edges
        let left = rect.right - dropdownWidth
        if (left < 16) left = 16
        if (left + dropdownWidth > window.innerWidth - 16) {
            left = window.innerWidth - dropdownWidth - 16
        }

        setDropdownStyle({
            position: "fixed",
            top: `${rect.bottom + 8}px`,
            left: `${left}px`,
        })
    }, [])

    const handleToggle = (e: React.MouseEvent) => {
        e.stopPropagation()
        if (disabled) return
        haptics.soft()
        if (!isOpen) {
            updatePosition()
        }
        setIsOpen((prev) => !prev)
    }

    const handleClose = React.useCallback(() => {
        absorbGhostClicks(350)
        setIsOpen(false)
    }, [])

    React.useEffect(() => {
        if (!isOpen) return

        const handleOutsideClick = (e: MouseEvent) => {
            if (
                buttonRef.current &&
                !buttonRef.current.contains(e.target as Node) &&
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node)
            ) {
                handleClose()
            }
        }

        const handleScrollOrResize = () => {
            handleClose()
        }

        window.addEventListener("click", handleOutsideClick)
        window.addEventListener("resize", handleScrollOrResize)
        window.addEventListener("scroll", handleScrollOrResize, true)

        return () => {
            window.removeEventListener("click", handleOutsideClick)
            window.removeEventListener("resize", handleScrollOrResize)
            window.removeEventListener("scroll", handleScrollOrResize, true)
        }
    }, [isOpen, handleClose])

    if (totalSeasons <= 0) return null

    return (
        <div ref={buttonRef} className={cn("relative select-none shrink-0", className)}>
            <Button
                variant="glass"
                size="sm"
                onClick={handleToggle}
                disabled={disabled}
                rightIcon={
                    <ChevronDown
                        className={cn("w-3.5 h-3.5 transition-transform duration-150", isOpen && "rotate-180")}
                    />
                }
                className="font-bold text-xs sm:text-sm px-3.5 py-1.5 h-8 sm:h-9"
            >
                Season {selectedSeason}
            </Button>

            {isOpen &&
                typeof document !== "undefined" &&
                createPortal(
                    <>
                        {/* Full-screen Scrim Shield: Absorbs touches & eliminates bleed-through */}
                        <div
                            className="fixed inset-0 z-[9998] bg-black/25 backdrop-blur-[2px] select-none"
                            onClick={(e) => {
                                e.stopPropagation()
                                handleClose()
                            }}
                            onTouchStart={(e) => {
                                e.stopPropagation()
                            }}
                        />

                        {/* Dropdown Surface */}
                        <div
                            ref={dropdownRef}
                            style={dropdownStyle}
                            className="fixed z-[9999] w-48 flex flex-col animate-in fade-in zoom-in-95 duration-150 select-none touch-pan-y"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <SquircleCard
                                variant="elevated"
                                radius="lg"
                                className="p-1.5 shadow-2xl backdrop-blur-3xl bg-[#18181f]/95 border-white/15"
                            >
                                <div className="flex flex-col gap-1 overflow-y-auto scrollbar-none overscroll-contain max-h-[220px]">
                                    {Array.from({ length: totalSeasons }, (_, i) => i + 1).map((season) => {
                                        const isSelected = selectedSeason === season
                                        return (
                                            <button
                                                key={season}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    haptics.medium()
                                                    absorbGhostClicks(350)
                                                    onSelectSeason(season)
                                                    setIsOpen(false)
                                                }}
                                                className={cn(
                                                    "w-full h-9 px-3 text-xs sm:text-sm font-bold text-left rounded-xl transition-[background-color,color,transform] duration-120 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] transform-gpu cursor-pointer flex items-center justify-between shrink-0 select-none",
                                                    isSelected
                                                        ? "bg-red-600 text-white shadow-md shadow-red-600/30"
                                                        : "text-white/85 hover:bg-white/10 active:bg-white/20 hover:text-white"
                                                )}
                                            >
                                                <span>Season {season}</span>
                                                {isSelected && (
                                                    <span className="w-2 h-2 rounded-full bg-white shadow-sm shrink-0" />
                                                )}
                                            </button>
                                        )
                                    })}
                                </div>
                            </SquircleCard>
                        </div>
                    </>,
                    document.body
                )}
        </div>
    )
}
