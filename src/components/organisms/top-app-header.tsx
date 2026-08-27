import * as React from "react"
import { cn } from "@/lib/utils"
import { useUserStore } from "@/stores/useUserStore"
import { useAuthModalStore } from "@/stores/useAuthModalStore"
import { useTabNavigationStore } from "@/stores/useTabNavigationStore"
import { AnimatedHPrimeLogo } from "@/components/animated-hprime-logo"
import { Button } from "@/components/atoms/button"
import { Bell, User as UserIcon } from "lucide-react"

export interface TopAppHeaderProps {
    className?: string
}

/**
 * TopAppHeader Organism — Clean top navigation bar with dynamic Guest / Auth states.
 * Hardware-accelerated glass backdrop pinned below status bar.
 */
export function TopAppHeader({ className }: TopAppHeaderProps) {
    const user = useUserStore((state) => state.user)
    const openAuthModal = useAuthModalStore((state) => state.openModal)
    const { activeTab, navigateToTab } = useTabNavigationStore()

    return (
        <header
            className={cn(
                "sticky top-0 z-40 w-full select-none",
                "bg-[#09090b]/85 backdrop-blur-2xl border-b border-white/[0.06]",
                "pt-[max(12px,env(safe-area-inset-top,12px))] pb-2.5 px-4 sm:px-6 md:px-8",
                "transition-all duration-200",
                className
            )}
        >
            <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-3">
                {/* Brand Logo / Home Trigger */}
                <div
                    onClick={() => navigateToTab('home')}
                    className="flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
                >
                    <AnimatedHPrimeLogo className="h-7 sm:h-8 w-auto" />
                </div>

                {/* Right Action: Guest vs Auth */}
                <div className="flex items-center gap-2.5">
                    {!user ? (
                        // Guest Mode: Prominent Sign In Action
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={() => openAuthModal()}
                            className="h-8 px-3.5 text-xs font-extrabold uppercase tracking-wider shadow-md shadow-red-950/40"
                        >
                            Sign In
                        </Button>
                    ) : (
                        // Authenticated Mode: Notification Bell + Avatar
                        <div className="flex items-center gap-2">
                            {/* Notification Bell */}
                            <Button
                                variant={activeTab === 'notifications' ? "primary" : "glass"}
                                size="icon-sm"
                                onClick={() => navigateToTab('notifications')}
                                onTouchStart={(e) => {
                                    e.stopPropagation()
                                    navigateToTab('notifications')
                                }}
                                aria-label="Notifications"
                                className="relative w-8.5 h-8.5 rounded-full"
                            >
                                <Bell className="w-4 h-4 text-white" />
                                {/* Micro Unread Indicator */}
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#09090b]" />
                            </Button>

                            {/* User Avatar */}
                            <Button
                                variant={activeTab === 'settings' ? "primary" : "glass"}
                                size="icon-sm"
                                onClick={() => navigateToTab('settings')}
                                onTouchStart={(e) => {
                                    e.stopPropagation()
                                    navigateToTab('settings')
                                }}
                                aria-label="Profile and Settings"
                                className="w-8.5 h-8.5 rounded-full overflow-hidden border-white/15"
                            >
                                {user.user_metadata?.avatar_url ? (
                                    <img
                                        src={user.user_metadata.avatar_url}
                                        alt={user.email || "Profile"}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <UserIcon className="w-4 h-4 text-white/90" />
                                )}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}
