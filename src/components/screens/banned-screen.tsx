import { ShieldAlert, LogOut, MessageCircle } from "lucide-react"
import { Button } from "@/components/atoms/button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { useUserStore } from "@/stores/useUserStore"
import { supabase } from "@/lib/supabase"
import { haptics } from "@/lib/haptics"

export interface BannedScreenProps {
    reason?: string
}

export function BannedScreen({
    reason = "Your device or account has been suspended due to concurrent stream limits or policy violations."
}: BannedScreenProps) {
    const logout = useUserStore((s) => s.logout)

    const handleLogout = async () => {
        haptics.heavy()
        try {
            await supabase.auth.signOut()
        } catch {
            // Ignore network errors on logout
        } finally {
            logout()
        }
    }

    return (
        <div className="fixed inset-0 z-50 bg-[#09090b] text-white flex flex-col items-center justify-center p-6 text-center select-none">
            <SquircleCard variant="elevated" radius="xl" className="max-w-md w-full p-6 sm:p-8 flex flex-col items-center gap-5 border-red-500/30 shadow-2xl shadow-red-950/40">
                {/* Warning Icon */}
                <div className="w-16 h-16 rounded-[20px] bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-500 animate-pulse">
                    <ShieldAlert className="w-8 h-8" />
                </div>

                {/* Title */}
                <div className="flex flex-col gap-1.5">
                    <h1 className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
                        Account Suspended
                    </h1>
                    <p className="text-white/60 text-xs sm:text-sm leading-relaxed">
                        {reason}
                    </p>
                </div>

                {/* Actions */}
                <div className="w-full flex flex-col gap-2.5 pt-2">
                    <Button
                        variant="glass"
                        size="md"
                        onClick={() => window.open("https://t.me/hprime_support", "_blank")}
                        leftIcon={<MessageCircle className="w-4 h-4" />}
                        className="w-full text-xs sm:text-sm font-semibold"
                    >
                        Contact Support
                    </Button>

                    <Button
                        variant="destructive"
                        size="md"
                        onClick={handleLogout}
                        leftIcon={<LogOut className="w-4 h-4" />}
                        className="w-full text-xs sm:text-sm font-bold"
                    >
                        Sign Out
                    </Button>
                </div>
            </SquircleCard>
        </div>
    )
}
