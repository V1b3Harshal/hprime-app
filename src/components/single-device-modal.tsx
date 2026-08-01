"use client"

import React, { useState, useEffect } from "react"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { Smartphone as DeviceMobile, RefreshCw as ArrowsClockwise, LogOut as SignOut } from "lucide-react"
import { getDeviceId, getDeviceInfo } from "@/lib/device"
import { api } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { haptics } from "@/lib/haptics"

export function SingleDeviceModal() {
    const [displacedInfo, setDisplacedInfo] = useState<{ activeDeviceName: string; message?: string } | null>(null)
    const [isReclaiming, setIsReclaiming] = useState(false)

    useEffect(() => {
        const handleDisplaced = (e: CustomEvent) => {
            setDisplacedInfo({
                activeDeviceName: e.detail?.activeDeviceName || "Another Device",
                message: e.detail?.message
            })
        }

        window.addEventListener("hprime:session-displaced" as any, handleDisplaced as any)
        return () => window.removeEventListener("hprime:session-displaced" as any, handleDisplaced as any)
    }, [])

    if (!displacedInfo) return null

    const handleReclaimDevice = async () => {
        haptics.medium()
        setIsReclaiming(true)
        try {
            const deviceId = await getDeviceId()
            const { name: deviceName, platform } = await getDeviceInfo()

            await api.post("/v1/auth/register-device", {
                deviceId,
                deviceName,
                platform
            })

            haptics.success()
            setDisplacedInfo(null)
            // Reload page to refresh active queries
            window.location.reload()
        } catch (err) {
            haptics.error()
            console.error("Failed to reclaim active device session:", err)
        } finally {
            setIsReclaiming(false)
        }
    }

    const handleSignOut = async () => {
        haptics.light()
        setDisplacedInfo(null)
        await supabase.auth.signOut()
        window.location.href = "/login"
    }

    return (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-300">
            <AppleSquirclePanel
                radius={24}
                bgColor="rgba(14,14,18,0.96)"
                strokeWidth={0}
                className="w-full max-w-[420px] p-6 text-white shadow-2xl backdrop-blur-3xl border border-white/10 animate-in zoom-in-95 duration-200"
            >
                <div className="flex flex-col items-center justify-center text-center gap-4 w-full">
                    <div className="w-14 h-14 rounded-2xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-500 shadow-inner shrink-0">
                        <DeviceMobile className="w-7 h-7 stroke-[2.2] animate-pulse" />
                    </div>

                    <div className="space-y-1.5">
                        <h3 className="text-lg font-black tracking-tight text-white">Account In Use On Another Device</h3>
                        <p className="text-xs text-white/70 font-medium leading-relaxed">
                            Your HPRIME account was accessed on <span className="font-bold text-red-400">{displacedInfo.activeDeviceName}</span>. Single-device enforcement allows 1 active session at a time.
                        </p>
                    </div>

                    <div className="w-full flex flex-col gap-2.5 pt-2">
                        <AppleSquirclePanel
                            radius={14}
                            bgColor="#dc2626"
                            strokeWidth={0}
                            className="w-full h-11 transition-all hover:bg-red-700 active:scale-95 shadow-lg shadow-red-600/30 cursor-pointer"
                        >
                            <button
                                disabled={isReclaiming}
                                onClick={handleReclaimDevice}
                                className="w-full h-full flex items-center justify-center gap-2 text-xs font-black text-white"
                            >
                                <ArrowsClockwise className={`w-4 h-4 ${isReclaiming ? "animate-spin" : ""}`} />
                                {isReclaiming ? "Activating This Device..." : "Switch Active Session To This Device"}
                            </button>
                        </AppleSquirclePanel>

                        <button
                            onClick={handleSignOut}
                            className="w-full py-2.5 text-xs font-bold text-white/50 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
                        >
                            <SignOut className="w-3.5 h-3.5" />
                            Sign Out
                        </button>
                    </div>
                </div>
            </AppleSquirclePanel>
        </div>
    )
}
