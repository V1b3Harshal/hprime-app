import * as React from "react"
import { cn } from "@/lib/utils"
import { useTabNavigationStore, TabId } from "@/stores/useTabNavigationStore"
import { useUserStore } from "@/stores/useUserStore"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { TabNavItem } from "@/components/molecules/tab-nav-item"
import { Home, Search, Bell, Settings } from "lucide-react"

export interface BottomNavBarProps {
    className?: string
}

interface TabItem {
    id: TabId
    label: string
    icon: React.ComponentType<{ className?: string }>
}

const TABS: TabItem[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'notifications', label: 'Alerts', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
]

/**
 * BottomNavBar Organism — Swiggy/Blinkit docked floating bottom navigation bar.
 * Active crimson indicator, haptic ticks, and safe-area padding for Android/iOS.
 */
export function BottomNavBar({ className }: BottomNavBarProps) {
    const { activeTab, navigateToTab } = useTabNavigationStore()
    const user = useUserStore((state) => state.user)

    return (
        <nav
            aria-label="Main Navigation"
            className={cn(
                "fixed bottom-0 left-0 right-0 z-50 select-none pointer-events-auto flex justify-center",
                "pb-[max(10px,env(safe-area-inset-bottom,10px))] pt-1 px-3 sm:px-4",
                className
            )}
        >
            {/* Docked Floating Glass Squircle Container */}
            <SquircleCard
                variant="glass"
                radius="xl"
                className={cn(
                    "pointer-events-auto flex items-center justify-around",
                    "w-full max-w-[420px] h-[58px] px-2",
                    "bg-[#121216]/90 backdrop-blur-2xl",
                    "border-white/[0.10] shadow-2xl shadow-black/80",
                    "transition-all duration-200"
                )}
            >
                {TABS.map((tab) => {
                    const isActive = activeTab === tab.id
                    const isLocked = !user && tab.id !== 'home'

                    return (
                        <TabNavItem
                            key={tab.id}
                            id={tab.id}
                            label={tab.label}
                            icon={tab.icon}
                            isActive={isActive}
                            isLocked={isLocked}
                            onClick={() => navigateToTab(tab.id)}
                        />
                    )
                })}
            </SquircleCard>
        </nav>
    )
}
