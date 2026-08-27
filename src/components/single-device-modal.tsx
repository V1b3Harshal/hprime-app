"use client"

import { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { Button } from "@/components/atoms/button"
import { Badge } from "@/components/atoms/badge"
import { AnimatedHPrimeLogo } from "@/components/animated-hprime-logo"
import { RefreshCw, LogOut, ShieldAlert } from "lucide-react"
import { getDeviceId, getDeviceInfo } from "@/lib/device"
import { api } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { haptics } from "@/lib/haptics"

export function SingleDeviceModal() {
    const [displacedInfo, setDisplacedInfo] = useState<{ activeDeviceName: string; message?: string } | null>(null)
    const [isReclaiming, setIsReclaiming] = useState(false)

    useEffect(() => {
        if (typeof window !== "undefined" && (window as any).__hprime_displaced_info) {
            setDisplacedInfo((window as any).__hprime_displaced_info)
        }

        const handleDisplaced = (e: CustomEvent) => {
            if (e.detail) {
                setDisplacedInfo(e.detail)
            }
        }

        window.addEventListener("hprime:session-displaced" as any, handleDisplaced as any)
        return () => window.removeEventListener("hprime:session-displaced" as any, handleDisplaced as any)
    }, [])

    if (!displacedInfo) return null
    if (typeof document === 'undefined') return null

    const handleReclaimDevice = async () => {
        haptics.heavy()
        setIsReclaiming(true)
        try {
            const deviceId = await getDeviceId()
            const deviceInfo = await getDeviceInfo()

            const res = await api.post<any>("/v1/auth/session/reclaim", {
                deviceId,
                deviceInfo: `${deviceInfo.manufacturer} ${deviceInfo.model}`.trim()
            })

            if (res.data?.success || res.status === 200) {
                haptics.notification("SUCCESS")
                setDisplacedInfo(null)
                if (typeof window !== "undefined") {
                    delete (window as any).__hprime_displaced_info
                }
                window.location.reload()
            }
        } catch {
            // Reclaim error fallback
        } finally {
            setIsReclaiming(false)
        }
    }

    const handleSignOut = async () => {
        haptics.soft()
        try {
            await supabase.auth.signOut()
        } catch {
            // Ignore error
        }
        window.location.href = "/"
    }

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl pointer-events-auto select-none animate-in fade-in duration-200"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
        >
            <SquircleCard
                variant="elevated"
                radius="xl"
                className="w-full max-w-[380px] p-6 sm:p-8 bg-[#141418] border-white/[0.12] shadow-2xl shadow-black/90 flex flex-col items-center text-center gap-4 animate-in zoom-in-95 duration-150"
            >
                {/* Brand Logo & Icon */}
                <div className="flex flex-col items-center gap-2">
                    <AnimatedHPrimeLogo className="h-8 w-auto mb-1" />
                    <Badge variant="live" size="sm" className="gap-1.5 animate-none text-red-400 border-red-500/30">
                        <ShieldAlert className="w-3 h-3" />
                        <span>Active Session Limit</span>
                    </Badge>
                </div>

                {/* Heading & Reason */}
                <div className="flex flex-col gap-1.5">
                    <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                        Account In Use On Another Device
                    </h3>
                    <p className="text-xs text-white/60 leading-relaxed max-w-[280px] mx-auto">
                        Your account is currently active on <span className="font-bold text-red-400">{displacedInfo.activeDeviceName || "Another Device"}</span>. Single-device security permits 1 active stream at a time.
                    </p>
                </div>

                {/* Actions */}
                <div className="w-full flex flex-col gap-2.5 pt-2">
                    <Button
                        variant="primary"
                        size="md"
                        isLoading={isReclaiming}
                        onClick={handleReclaimDevice}
                        leftIcon={<RefreshCw className="w-4 h-4" />}
                        className="w-full font-bold text-xs uppercase tracking-wider shadow-lg shadow-red-950/50"
                    >
                        Switch Session To This Device
                    </Button>

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleSignOut}
                        leftIcon={<LogOut className="w-3.5 h-3.5" />}
                        className="w-full text-xs font-semibold text-white/50 hover:text-white"
                    >
                        Sign Out
                    </Button>
                </div>
            </SquircleCard>
        </div>,
        document.body
    )
}
