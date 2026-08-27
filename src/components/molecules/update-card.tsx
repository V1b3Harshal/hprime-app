"use client"

import * as React from "react"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { Button } from "@/components/atoms/button"
import { ModalCloseButton } from "@/components/atoms/modal-close-button"
import { Sparkles, Download, CheckCircle, AlertCircle, RefreshCw } from "lucide-react"

export interface UpdateCardProps {
    status: "IDLE" | "CHECKING" | "AVAILABLE" | "DOWNLOADING" | "SUCCESS" | "ERROR"
    version?: string
    progress?: number
    errorMessage?: string
    onUpdate: () => void
    onDismiss: () => void
    onReload: () => void
    onRetry: () => void
}

export function UpdateCard({
    status,
    version,
    progress = 0,
    errorMessage,
    onUpdate,
    onDismiss,
    onReload,
    onRetry,
}: UpdateCardProps) {
    if (status === "IDLE" || status === "CHECKING") return null

    return (
        <div className="fixed bottom-6 right-6 left-6 sm:left-auto sm:max-w-md z-[9999] pointer-events-auto select-none animate-in slide-in-from-bottom-5 duration-300">
            <SquircleCard
                variant="elevated"
                radius="xl"
                className="p-4 sm:p-5 border-white/[0.12] bg-[#141418] shadow-2xl shadow-black/90 flex flex-col gap-3"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-red-500/10 text-red-500 border border-red-500/20">
                            {status === "AVAILABLE" && <Sparkles className="w-4 h-4" />}
                            {status === "DOWNLOADING" && <Download className="w-4 h-4 animate-bounce" />}
                            {status === "SUCCESS" && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                            {status === "ERROR" && <AlertCircle className="w-4 h-4 text-rose-500" />}
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-white leading-tight">
                                {status === "AVAILABLE" && "New Update Available"}
                                {status === "DOWNLOADING" && "Downloading Update..."}
                                {status === "SUCCESS" && "Update Ready"}
                                {status === "ERROR" && "Update Failed"}
                            </h4>
                            <p className="text-[11px] text-white/50 leading-tight mt-0.5">
                                {status === "AVAILABLE" && `Version ${version || "Latest"} is ready to install.`}
                                {status === "DOWNLOADING" && `${Math.round(progress)}% complete`}
                                {status === "SUCCESS" && "Restart the app to apply changes."}
                                {status === "ERROR" && (errorMessage || "Could not download the latest update.")}
                            </p>
                        </div>
                    </div>

                    {(status === "AVAILABLE" || status === "ERROR" || status === "SUCCESS") && (
                        <ModalCloseButton size="sm" onClick={onDismiss} />
                    )}
                </div>

                {/* Progress Bar */}
                {status === "DOWNLOADING" && (
                    <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-red-600 rounded-full transition-all duration-150"
                            style={{ width: `${Math.max(progress, 5)}%` }}
                        />
                    </div>
                )}

                {/* Actions */}
                {status === "AVAILABLE" && (
                    <div className="flex items-center gap-2 pt-1">
                        <Button variant="primary" size="sm" onClick={onUpdate} className="w-full font-bold">
                            Install Now
                        </Button>
                        <Button variant="ghost" size="sm" onClick={onDismiss} className="text-white/60">
                            Later
                        </Button>
                    </div>
                )}

                {status === "SUCCESS" && (
                    <Button variant="glass" size="sm" onClick={onReload} className="w-full font-bold">
                        Restart Now
                    </Button>
                )}

                {status === "ERROR" && (
                    <div className="flex items-center gap-2 pt-1">
                        <Button
                            variant="glass"
                            size="sm"
                            onClick={onRetry}
                            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                            className="w-full"
                        >
                            Retry
                        </Button>
                    </div>
                )}
            </SquircleCard>
        </div>
    )
}
