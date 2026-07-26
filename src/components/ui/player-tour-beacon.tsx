import React from "react"
import { cn } from "@/lib/utils"
import { PlayCircle, XCircle, Maximize, ArrowLeft, Server, RefreshCw, Smartphone } from "lucide-react"

export interface TourStep {
    id: string
    title: string
    body: string
    align?: "right" | "left" | "bottom" | "top" | "center" | "top-right"
    iconType?: "provider" | "fix" | "play_ad" | "fullscreen_back"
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
            {/* Glowing Ping Beacon Dot (hidden for centered modal card) */}
            {step.align !== "center" && (
                <div className="relative flex size-4 items-center justify-center pointer-events-none mb-1">
                    <span
                        className="absolute size-4 animate-ping rounded-full bg-red-500/60"
                        style={{ animationDuration: "1.6s" }}
                    />
                    <span className="relative size-2.5 rounded-full bg-red-500 ring-2 ring-zinc-950 shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
                </div>
            )}

            {/* Tooltip Card */}
            <div
                className={cn(
                    "w-72 sm:w-80 rounded-2xl border border-white/15 bg-zinc-950/95 backdrop-blur-xl p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-white absolute transition-all duration-300",
                    step.align === "right" && "left-6 -top-2",
                    step.align === "left" && "-left-72 -top-2",
                    step.align === "bottom" && "-left-2 top-6",
                    step.align === "top" && "-left-2 -top-36",
                    step.align === "center" && "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 relative top-0 left-0 translate-x-0 translate-y-0",
                    step.align === "top-right" && "-right-2 -top-36 sm:-right-4"
                )}
            >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 mb-2">
                    <div className="flex items-center gap-2">
                        {step.iconType === "provider" && <Server className="w-4 h-4 text-orange-400 shrink-0" />}
                        {step.iconType === "fix" && <RefreshCw className="w-4 h-4 text-green-400 shrink-0" />}
                        {step.iconType === "play_ad" && <PlayCircle className="w-4 h-4 text-red-500 shrink-0" />}
                        {step.iconType === "fullscreen_back" && <Maximize className="w-4 h-4 text-blue-400 shrink-0" />}
                        <h4 className="font-semibold text-xs sm:text-sm tracking-wide text-white">{step.title}</h4>
                    </div>
                    <span className="text-[10px] text-white/40 font-mono tracking-widest uppercase shrink-0">
                        {currentStepIndex + 1}/{totalSteps}
                    </span>
                </div>

                {/* Custom Body with Icons based on Step Type */}
                {step.iconType === "play_ad" ? (
                    <p className="text-xs text-white/80 leading-relaxed font-sans">
                        If an ad pop-up <XCircle className="w-3.5 h-3.5 text-amber-400 inline mx-0.5" /> opens on your first tap, close the new tab and tap <PlayCircle className="w-3.5 h-3.5 text-red-500 inline mx-0.5" /> <strong>Play</strong> again to start your stream cleanly.
                    </p>
                ) : step.iconType === "fullscreen_back" ? (
                    <p className="text-xs text-white/80 leading-relaxed font-sans">
                        Tap <Maximize className="w-3.5 h-3.5 text-blue-400 inline mx-0.5" /> <strong>Fullscreen</strong> for widescreen. Use the player <ArrowLeft className="w-3.5 h-3.5 text-emerald-400 inline mx-0.5" /> <strong>Back</strong> button or your <Smartphone className="w-3.5 h-3.5 text-purple-400 inline mx-0.5" /> phone back gesture to exit anytime.
                    </p>
                ) : (
                    <p className="text-xs text-white/80 leading-relaxed font-sans">
                        {step.body}
                    </p>
                )}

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
                        className="text-xs font-semibold px-3.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-all border border-white/10 active:scale-95 shadow-sm"
                    >
                        {currentStepIndex + 1 === totalSteps ? "Got it" : "Next"}
                    </button>
                </div>
            </div>
        </div>
    )
}
