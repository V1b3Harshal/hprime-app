import { Shield, RefreshCw } from "lucide-react"
import { Button } from "@/components/atoms/button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { haptics } from "@/lib/haptics"

export interface MaintenanceScreenProps {
    message?: string
    onRefresh?: () => void
}

export function MaintenanceScreen({
    message = "HPRIME is undergoing scheduled core upgrades to improve streaming speeds and provider reliability. We will be back shortly.",
    onRefresh
}: MaintenanceScreenProps) {
    const handleRefresh = () => {
        haptics.medium()
        if (onRefresh) {
            onRefresh()
        } else if (typeof window !== "undefined") {
            window.location.reload()
        }
    }

    return (
        <div className="fixed inset-0 z-50 bg-[#09090b] text-white flex flex-col items-center justify-center p-6 text-center select-none">
            <SquircleCard variant="elevated" radius="xl" className="max-w-md w-full p-6 sm:p-8 flex flex-col items-center gap-5 border-amber-500/20 shadow-2xl shadow-black/80">
                {/* Maintenance Icon */}
                <div className="w-16 h-16 rounded-[20px] bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                    <Shield className="w-8 h-8" />
                </div>

                {/* Title */}
                <div className="flex flex-col gap-1.5">
                    <h1 className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
                        Scheduled Maintenance
                    </h1>
                    <p className="text-white/60 text-xs sm:text-sm leading-relaxed">
                        {message}
                    </p>
                </div>

                {/* Action */}
                <div className="w-full pt-2">
                    <Button
                        variant="glass"
                        size="md"
                        onClick={handleRefresh}
                        leftIcon={<RefreshCw className="w-4 h-4" />}
                        className="w-full text-xs sm:text-sm font-semibold"
                    >
                        Check Status
                    </Button>
                </div>
            </SquircleCard>
        </div>
    )
}
