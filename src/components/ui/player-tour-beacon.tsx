import React, { useState, useEffect } from "react"
import { cn } from "@/lib/utils"

export interface TourStep {
    id: string
    title: string
    body: string
    align?: "right" | "left" | "bottom" | "top"
}

interface PlayerTourBeaconProps {
    currentStepIndex: number
    stepId: string
    step: TourStep
    totalSteps: number
    onGotIt: () => void
    onSkipAll: () => void
    className?: string
}

export function PlayerTourBeacon({
    currentStepIndex,
    stepId,
    step,
    totalSteps,
    onGotIt,
    onSkipAll,
    className
}: PlayerTourBeaconProps) {
    if (step.id !== stepId) return null

    return (
        <div className={cn("absolute z-[150] animate-in fade-in zoom-in-95 duration-200 pointer-events-auto", className)}>
            {/* Glowing Ping Beacon Dot */}
            <div className="relative flex size-4 items-center justify-center pointer-events-none mb-1">
                <span
                    className="absolute size-4 animate-ping rounded-full bg-red-500/60"
                    style={{ animationDuration: "1.6s" }}
                />
                <span className="relative size-2.5 rounded-full bg-red-500 ring-2 ring-zinc-950 shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
            </div>

            {/* Tooltip Card */}
            <div
                className={cn(
                    "w-72 sm:w-80 rounded-2xl border border-white/15 bg-zinc-950/95 backdrop-blur-xl p-3.5 shadow-[0_10px_38px_rgba(0,0,0,0.95)] text-white absolute",
                    step.align === "right" && "left-6 -top-2",
                    step.align === "left" && "-left-72 -top-2",
                    step.align === "bottom" && "-left-2 top-6",
                    step.align === "top" && "-left-2 -top-36"
                )}
            >
                <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-xs sm:text-sm tracking-wide text-white">{step.title}</h4>
                    <span className="text-[10px] text-white/40 font-mono tracking-widest uppercase shrink-0">
                        {currentStepIndex + 1}/{totalSteps}
                    </span>
                </div>
                <p className="mt-1.5 text-xs text-white/70 leading-relaxed font-sans">
                    {step.body}
                </p>

                <div className="mt-3 flex items-center justify-between pt-2 border-t border-white/10">
                    <button
                        type="button"
                        onClick={onSkipAll}
                        className="text-[11px] font-medium text-white/40 hover:text-white/80 transition-colors px-1 py-0.5"
                    >
                        Skip all
                    </button>
                    <button
                        type="button"
                        onClick={onGotIt}
                        className="text-xs font-semibold px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-all border border-white/10 active:scale-95 shadow-sm"
                    >
                        {currentStepIndex + 1 === totalSteps ? "Got it" : "Next"}
                    </button>
                </div>
            </div>
        </div>
    )
}
