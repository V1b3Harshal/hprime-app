"use client"

import React, { useState, useEffect } from "react"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"
import { RefreshCw as ArrowsClockwise, LogOut as SignOut } from "lucide-react"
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
            const detail = {
                activeDeviceName: e.detail?.activeDeviceName || "Another Device",
                message: e.detail?.message
            }
            if (typeof window !== "undefined") {
                (window as any).__hprime_displaced_info = detail
            }
            setDisplacedInfo(detail)
        }

        window.addEventListener("hprime:session-displaced" as any, handleDisplaced as any)
        return () => window.removeEventListener("hprime:session-displaced" as any, handleDisplaced as any)
    }, [])

    // Prevent background scrolling while modal is active
    useEffect(() => {
        if (displacedInfo) {
            document.body.style.overflow = "hidden"
            document.body.style.touchAction = "none"
        } else {
            document.body.style.overflow = ""
            document.body.style.touchAction = ""
        }
        return () => {
            document.body.style.overflow = ""
            document.body.style.touchAction = ""
        }
    }, [displacedInfo])

    if (!displacedInfo) return null

    const handleReclaimDevice = async () => {
        haptics.medium()
        setIsReclaiming(true)
        try {
            // Get active session token or refresh if needed
            let session = (await supabase.auth.getSession()).data.session
            if (!session) {
                const refreshed = await supabase.auth.refreshSession().catch(() => null)
                session = refreshed?.data.session || null
            }

            const deviceId = await getDeviceId()
            const { name: deviceName, platform } = await getDeviceInfo()

            await api.post("/v1/auth/register-device", {
                deviceId,
                deviceName,
                platform
            })

            haptics.success()
            if (typeof window !== "undefined") {
                delete (window as any).__hprime_displaced_info
                window.dispatchEvent(new CustomEvent('hprime:refresh-data'))
            }
            setDisplacedInfo(null)
        } catch (err: any) {
            haptics.error()
            console.error("Failed to reclaim active device session:", err)

            // If session token is genuinely invalid/expired (not a displacement code)
            const errCode = err?.response?.data?.code
            if (err?.response?.status === 401 && errCode !== 'SESSION_DISPLACED' && errCode !== 'SESSION_SUPERSEDED') {
                if (typeof window !== "undefined") {
                    delete (window as any).__hprime_displaced_info
                }
                setDisplacedInfo(null)
                await supabase.auth.signOut().catch(() => {})
                window.location.href = "/login"
            }
        } finally {
            setIsReclaiming(false)
        }
    }

    const handleSignOut = async () => {
        haptics.light()
        if (typeof window !== "undefined") {
            delete (window as any).__hprime_displaced_info
        }
        setDisplacedInfo(null)
        await supabase.auth.signOut()
        window.location.href = "/login"
    }

    return (
        <div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-2xl touch-none select-none overflow-hidden animate-in fade-in duration-500"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
        >
            <AppleSquirclePanel
                radius={28}
                bgColor="rgba(12,12,16,0.98)"
                strokeWidth={0}
                className="w-full max-w-[400px] p-7 text-white shadow-2xl backdrop-blur-3xl animate-in zoom-in-95 duration-400 ease-out"
            >
                <div className="flex flex-col items-center justify-center text-center gap-5 w-full">
                    {/* Clean standalone HPRIME Logo without icon box or borders */}
                    <img
                        src="/logo3.svg"
                        alt="HPRIME Logo"
                        style={{ height: '22px', maxHeight: '22px', width: 'auto' }}
                        className="h-5.5 w-auto object-contain drop-shadow-xl select-none pointer-events-none mb-1"
                    />

                    <div className="space-y-2">
                        <h3 className="text-xl font-black tracking-tight text-white leading-snug">
                            Account In Use On Another Device
                        </h3>
                        <p className="text-xs text-white/70 font-medium leading-relaxed max-w-[320px] mx-auto">
                            Your HPRIME account was accessed on <span className="font-bold text-red-400">{displacedInfo.activeDeviceName}</span>. Single-device enforcement allows 1 active session at a time.
                        </p>
                    </div>

                    <div className="w-full flex flex-col gap-3 pt-2">
                        <AppleSquirclePanel
                            radius={16}
                            bgColor="#dc2626"
                            strokeWidth={0}
                            className="w-full h-12 transition-all hover:bg-red-700 active:scale-95 shadow-lg shadow-red-600/30 cursor-pointer"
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
                            className="w-full py-2.5 text-xs font-bold text-white/50 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
