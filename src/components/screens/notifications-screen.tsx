import * as React from "react"
import { cn } from "@/lib/utils"
import { Bell, Sparkles, Film, CheckCheck, Trash2 } from "lucide-react"
import { Badge } from "@/components/atoms/badge"
import { Button } from "@/components/atoms/button"
import { SquircleCard } from "@/components/atoms/squircle-card"
import { haptics } from "@/lib/haptics"
export interface NotificationItem {
    id: string
    title: string
    message: string
    timestamp: string
    isRead: boolean
    type: "release" | "system" | "feature"
    imageUrl?: string
}

const SAMPLE_NOTIFICATIONS: NotificationItem[] = [
    {
        id: "notif-1",
        title: "New 4K Release: Severance Season 2",
        message: "Episode 1-3 now available in pristine 4K HDR with multi-audio & subtitles.",
        timestamp: "10m ago",
        isRead: false,
        type: "release",
        imageUrl: "https://image.tmdb.org/t/p/w185/9pf9L0U0Z3u8i3Z73n8i9f9L0U.jpg"
    },
    {
        id: "notif-2",
        title: "4K ExoPlayer Engine Online",
        message: "Hardware-accelerated native playback enabled with zero buffering.",
        timestamp: "2h ago",
        isRead: false,
        type: "feature"
    },
    {
        id: "notif-3",
        title: "Trending: Oppenheimer",
        message: "Christopher Nolan's masterpiece is now the #1 watched film this week.",
        timestamp: "1d ago",
        isRead: true,
        type: "release"
    }
]

export function NotificationsScreen() {
    const [notifications, setNotifications] = React.useState<NotificationItem[]>(SAMPLE_NOTIFICATIONS)

    const unreadCount = notifications.filter((n) => !n.isRead).length

    const handleMarkAllRead = () => {
        haptics.light()
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    }

    const handleClearAll = () => {
        haptics.medium()
        setNotifications([])
    }

    return (
        <div className="w-full min-h-screen bg-[#09090b] text-white pt-4 pb-28 px-4 sm:px-6 md:px-8 max-w-3xl mx-auto flex flex-col gap-5 select-none animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                <div className="flex items-center gap-2">
                    <h1 className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
                        Notifications
                    </h1>
                    {unreadCount > 0 && (
                        <Badge variant="primary" size="sm">
                            {unreadCount} New
                        </Badge>
                    )}
                </div>

                {notifications.length > 0 && (
                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <Button
                                variant="glass"
                                size="sm"
                                onClick={handleMarkAllRead}
                                leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
                                className="text-xs font-semibold"
                            >
                                Mark Read
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={handleClearAll}
                            aria-label="Clear all notifications"
                            className="text-white/40 hover:text-red-400"
                        >
                            <Trash2 className="w-4 h-4" />
                        </Button>
                    </div>
                )}
            </div>

            {/* Notifications Feed */}
            {notifications.length > 0 ? (
                <div className="flex flex-col gap-3">
                    {notifications.map((item) => (
                        <SquircleCard
                            key={item.id}
                            variant="interactive"
                            radius="lg"
                            className={cn(
                                "p-3.5 sm:p-4 flex gap-3.5 items-start",
                                !item.isRead && "border-red-600/30 bg-[#16161c]"
                            )}
                            onClick={() => {
                                setNotifications((prev) =>
                                    prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
                                )
                            }}
                        >
                            {/* Icon Indicator */}
                            <div className="shrink-0 mt-0.5">
                                {item.type === "release" ? (
                                    <div className="w-9 h-9 rounded-[12px] bg-red-600/15 border border-red-500/25 flex items-center justify-center text-red-400">
                                        <Film className="w-4 h-4" />
                                    </div>
                                ) : (
                                    <div className="w-9 h-9 rounded-[12px] bg-white/10 border border-white/10 flex items-center justify-center text-white/80">
                                        <Sparkles className="w-4 h-4" />
                                    </div>
                                )}
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0 flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className={cn(
                                        "text-sm font-bold tracking-tight truncate",
                                        !item.isRead ? "text-white" : "text-white/80"
                                    )}>
                                        {item.title}
                                    </h3>
                                    <span className="text-[11px] font-medium text-white/40 shrink-0">
                                        {item.timestamp}
                                    </span>
                                </div>
                                <p className="text-white/60 text-xs leading-relaxed line-clamp-2">
                                    {item.message}
                                </p>
                            </div>

                            {/* Unread Micro Indicator */}
                            {!item.isRead && (
                                <div className="shrink-0 self-center">
                                    <span className="w-2 h-2 rounded-full bg-red-500 block" />
                                </div>
                            )}
                        </SquircleCard>
                    ))}
                </div>
            ) : (
                <div className="w-full py-20 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-white/30">
                        <Bell className="w-6 h-6" />
                    </div>
                    <span className="text-white/80 font-bold text-base">You're all caught up!</span>
                    <span className="text-white/40 text-xs max-w-xs">
                        New movie releases, show episodes, and server alerts will appear here.
                    </span>
                </div>
            )}
        </div>
    )
}
