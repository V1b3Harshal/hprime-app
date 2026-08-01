import React from "react"
import { cn } from "@/lib/utils"
import { Play, Maximize, ArrowLeft, Server, RefreshCw, Check } from "lucide-react"

export interface TourStep {
    id: string
    title: string
    body: string
    align?: "right" | "left" | "bottom" | "top" | "center" | "top-right"
    iconType?: "provider" | "fix" | "play_ad" | "fullscreen_back"
}

export const PLAYER_TOUR_STEPS: TourStep[] = [
    {
        id: "provider_selector",
        title: "Switch Streaming Server",
        body: "If the stream is buffering or failing to load, tap here to switch to another server provider.",
        align: "bottom",
        iconType: "provider"
    },
    {
        id: "fix_stream",
        title: "Fix Stream Helper",
        body: "Click 'Fix Stream' anytime to clear cache, refresh sources, or force reload the stream.",
        align: "bottom",
        iconType: "fix"
    },
    {
        id: "play_ad_instruction",
        title: "Play & Pop-up Ad Guide",
        body: "",
        align: "center",
        iconType: "play_ad"
    },
    {
        id: "fullscreen_back_instruction",
        title: "Fullscreen & Back Gesture",
        body: "",
        align: "top-right",
        iconType: "fullscreen_back"
    }
]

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
        <div className={cn("absolute z-[200] animate-in fade-in zoom-in-95 duration-200 pointer-events-auto", className)}>
            {/* Glowing Ping Beacon Dot */}
            {step.align !== "center" && (
                <div className="relative flex size-4 items-center justify-center pointer-events-none mb-1">
                    <span
                        className="absolute size-4 animate-ping rounded-full bg-red-500/60"
                        style={{ animationDuration: "1.6s" }}
                    />
                    <span className="relative size-2.5 rounded-full bg-red-500 ring-2 ring-zinc-950 shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
                </div>
            )}

            {/* Tooltip Card - Auth Component Style (Unified Panel, No Separator Lines) */}
            <div
                className={cn(
                    "w-[290px] sm:w-[320px] max-w-[calc(100vw-32px)] rounded-2xl border border-white/10 bg-[#141414] shadow-2xl p-4 text-white relative transition-all duration-300",
                    step.align === "right" && "left-0 top-full mt-2 sm:left-6 sm:-top-2 sm:mt-0",
                    step.align === "left" && "right-0 top-full mt-2 sm:-left-72 sm:-top-2 sm:mt-0",
                    step.align === "bottom" && "left-1/2 -translate-x-1/2 top-full mt-2 sm:left-0 sm:translate-x-0 sm:top-6 sm:mt-0",
                    step.align === "top" && "left-1/2 -translate-x-1/2 bottom-full mb-2 sm:left-0 sm:translate-x-0 sm:-top-36 sm:mb-0",
                    step.align === "center" && "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 relative top-0 left-0 translate-x-0 translate-y-0",
                    step.align === "top-right" && "right-0 top-full mt-2 sm:-right-4 sm:-top-36 sm:mt-0"
                )}
            >
                <div className="flex items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5">
                        {step.iconType === "provider" && <Server className="w-5 h-5 text-orange-400 shrink-0" />}
                        {step.iconType === "fix" && <RefreshCw className="w-5 h-5 text-emerald-400 shrink-0" />}
                        {step.iconType === "play_ad" && <Play className="w-5 h-5 text-red-500 shrink-0" />}
                        {step.iconType === "fullscreen_back" && <Maximize className="w-5 h-5 text-purple-400 shrink-0" />}
                        <h4 className="font-bold text-sm tracking-tight text-white">{step.title}</h4>
                    </div>
                    <span className="text-[11px] font-semibold text-white/40 bg-white/5 px-2 py-0.5 rounded-full shrink-0">
                        {currentStepIndex + 1}/{totalSteps}
                    </span>
                </div>

                {/* Unified Body Content (No Separators) */}
                <div className="text-xs text-white/70 leading-relaxed">
                    {step.id === "play_ad_instruction" ? (
                        <p className="text-xs text-amber-400/90 font-medium bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20 mt-1">
                            If an ad pop-up opens on first tap, close it and tap <Play className="w-3.5 h-3.5 text-red-500 inline mx-0.5" /> <strong>Play</strong> again to start streaming.
                        </p>
                    ) : step.iconType === "fullscreen_back" ? (
                        <p>
                            Tap <Maximize className="w-3.5 h-3.5 text-sky-400 inline mx-0.5" /> <strong>Fullscreen</strong> for widescreen. Use <ArrowLeft className="w-3.5 h-3.5 text-emerald-400 inline mx-0.5" /> <strong>Back</strong> or your phone back gesture to exit.
                        </p>
                    ) : (
                        <p>{step.body}</p>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="mt-3.5 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={onSkipAll}
                        className="text-xs font-medium text-white/40 hover:text-white/80 transition-colors px-1"
                    >
                        Skip all
                    </button>
                    <button
                        type="button"
                        onClick={onGotIt}
                        className="text-xs font-bold px-4 py-1.5 rounded-xl bg-white text-black hover:bg-white/90 active:scale-95 transition-all shadow-md flex items-center gap-1"
                    >
                        {currentStepIndex + 1 === totalSteps ? (
                            <>
                                <span>Got it</span>
                                <Check className="w-3.5 h-3.5" />
                            </>
                        ) : (
                            <span>Next</span>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}
