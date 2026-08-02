"use client"

import React, { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import {
    Bell, Loader2, Info, AlertTriangle, Megaphone,
    ArrowUpCircle, MessageSquare, PartyPopper, XCircle,
    Clock, ChevronsDown, ChevronLeft
} from "lucide-react"
import { cn } from "@/lib/utils"
import { usePanel } from "@/components/panel-provider"
import { useNotifications, Notification } from "@/components/notifications-provider"

// ─── Type config ──────────────────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, {
    icon: React.ElementType
    color: string
    bg: string
    gradientFrom: string
    label: string
}> = {
    info:         { icon: Info,          color: 'text-cyan-400',    bg: 'bg-cyan-500/20',     gradientFrom: 'from-cyan-500',    label: 'Info' },
    warning:      { icon: AlertTriangle, color: 'text-amber-400',   bg: 'bg-amber-500/20',    gradientFrom: 'from-amber-500',   label: 'Warning' },
    update:       { icon: ArrowUpCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/20',  gradientFrom: 'from-emerald-500', label: 'Update' },
    announcement: { icon: Megaphone,     color: 'text-violet-400',  bg: 'bg-violet-500/20',   gradientFrom: 'from-violet-500',  label: 'Announcement' },
    personal:     { icon: MessageSquare, color: 'text-pink-400',    bg: 'bg-pink-500/20',     gradientFrom: 'from-pink-500',    label: 'Personal' },
    celebration:  { icon: PartyPopper,   color: 'text-yellow-400',  bg: 'bg-yellow-500/20',   gradientFrom: 'from-yellow-550',  label: 'Celebration' },
    promotion:    { icon: Megaphone,     color: 'text-purple-400',  bg: 'bg-purple-500/20',   gradientFrom: 'from-purple-500',  label: 'Promotion' },
    error:        { icon: XCircle,       color: 'text-red-400',     bg: 'bg-red-500/20',      gradientFrom: 'from-red-500',     label: 'Error' },
    other:        { icon: Bell,          color: 'text-white/50',    bg: 'bg-white/10',        gradientFrom: 'from-white/30',    label: 'General' },
}

function timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'now'
    if (mins < 60) return `${mins}m`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h`
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function NotificationListItem({ n, isRead, onClick }: { n: Notification, isRead: boolean, onClick: () => void }) {
    const config = TYPE_CONFIG[n.type] || TYPE_CONFIG.other
    const Icon = config.icon

    return (
        <div
            onClick={onClick}
            className={cn(
                "flex items-start gap-4 p-4 hover:bg-white/[0.02] active:bg-white/[0.04] transition-all cursor-pointer select-none",
                isRead ? "opacity-45" : "opacity-100"
            )}
        >
            <div className={cn("w-1 h-9 rounded-full shrink-0 mt-0.5", 
                n.type === 'error' || n.type === 'warning' ? "bg-red-650" :
                n.type === 'update' || n.type === 'announcement' ? "bg-blue-500" : "bg-zinc-800"
            )} />

            <div className="shrink-0 w-10 h-10 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center">
                <Icon className={cn("w-5 h-5", config.color)} />
            </div>
            
            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                    <h4 className={cn("text-sm sm:text-base truncate text-white leading-snug", !isRead ? "font-bold" : "font-medium text-white/60")}>
                        {n.title}
                    </h4>
                    <span className="shrink-0 text-xs text-white/30 font-semibold">
                        {timeAgo(n.created_at)}
                    </span>
                </div>
                <p className="text-xs sm:text-sm text-white/40 truncate line-clamp-1 mt-1 font-jakarta">
                    {n.body}
                </p>
            </div>

            {!isRead && (
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0 animate-pulse" />
            )}
        </div>
    )
}

// ─── Detail view ─────────────────────────────────────────────────────────────
function NotificationDetailView({ n, isLandscape }: { n: Notification, isLandscape: boolean }) {
    const detailRef = useRef<HTMLDivElement>(null)
    const scrollRef = useRef<HTMLDivElement>(null)
    const [showScrollBtn, setShowScrollBtn] = useState(false)
    const config = TYPE_CONFIG[n.type] || TYPE_CONFIG.other
    const Icon = config.icon

    const checkOverflow = useCallback(() => {
        const el = scrollRef.current
        if (!el) return
        const hasMore = el.scrollHeight - el.scrollTop - el.clientHeight > 10
        setShowScrollBtn(hasMore)
    }, [])

    useEffect(() => {
        const timer = setTimeout(checkOverflow, 100)
        const el = scrollRef.current
        el?.addEventListener('scroll', checkOverflow)
        return () => {
            clearTimeout(timer)
            el?.removeEventListener('scroll', checkOverflow)
        }
    }, [checkOverflow])

    const handleScrollDown = () => {
        const el = scrollRef.current
        if (!el) return
        el.scrollBy({ top: 150, behavior: 'smooth' })
    }

    return (
        <div ref={detailRef} className="flex flex-col bg-transparent h-full">
            <div className="flex flex-col p-6 sm:p-4 flex-1">
                <div className={cn("flex items-start gap-4 sm:gap-3", isLandscape ? "mb-3" : "mb-6 sm:mb-4")}>
                    <div className={cn("rounded-xl flex items-center justify-center shrink-0", config.bg, isLandscape ? "w-10 h-10" : "w-12 h-12 sm:w-10 sm:h-10")}>
                        <Icon className={cn(config.color, isLandscape ? "w-5 h-5" : "w-6 h-6 sm:w-5 sm:h-5")} />
                    </div>
                    <div className="min-w-0 pt-0.5">
                        <div className="flex items-center gap-2 mb-1.5 text-white/20">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="text-xs font-semibold uppercase tracking-wider">{timeAgo(n.created_at)}</span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight tracking-tight">{n.title}</h2>
                    </div>
                </div>

                <div className="relative flex-1 overflow-hidden">
                    <div ref={scrollRef} className="overflow-y-auto pr-1 h-full pb-10">
                        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-normal whitespace-pre-wrap">{n.body}</p>
                    </div>
                    {showScrollBtn && (
                        <button onClick={handleScrollDown} className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-4 py-2 sm:px-3 sm:py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm transition-all cursor-pointer shadow-lg shadow-black/40 animate-bounce">
                            <ChevronsDown className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-white/80" />
                            <span className="text-[10px] sm:text-[9px] font-black uppercase tracking-widest text-white/80">More</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}

// ─── Inner panel (Rendered directly under UnifiedDrawerShell) ─────────────────
function NotificationPanel({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
    const {
        notifications, readIds, loading, activeId, clickedNotification, setActiveId, markAsRead
    } = useNotifications()

    const [activeCategory, setActiveCategory] = useState<'all' | 'updates' | 'alerts'>('all')
    const [isLandscape, setIsLandscape] = useState(false)

    useEffect(() => {
        const checkLayout = () => {
            setIsLandscape(window.innerWidth >= 768 && window.innerHeight < 500)
        }
        checkLayout()
        window.addEventListener('resize', checkLayout)
        return () => window.removeEventListener('resize', checkLayout)
    }, [])

    const filteredNotifications = React.useMemo(() => {
        if (activeCategory === 'all') return notifications
        if (activeCategory === 'updates') {
            return notifications.filter(n => ['update', 'announcement', 'celebration', 'promotion'].includes(n.type))
        }
        if (activeCategory === 'alerts') {
            return notifications.filter(n => ['error', 'warning', 'info', 'personal'].includes(n.type))
        }
        return notifications
    }, [notifications, activeCategory])

    const activeNotif = clickedNotification && String(clickedNotification.id) === String(activeId)
        ? clickedNotification : notifications.find((n: Notification) => String(n.id) === String(activeId))

    if (typeof document === 'undefined') return null

    const target = document.getElementById('hprime-drawer-content')
    if (!target) return null

    return createPortal(
        <div className={cn("flex flex-col w-full h-full bg-transparent overflow-hidden font-sans", isOpen ? "flex" : "hidden")}>
            {/* Header Area */}
            <div className="flex items-center justify-center max-w-6xl mx-auto w-full px-4 sm:px-8 md:px-[5vw] pt-6 pb-2 shrink-0 border-b border-white/5">
                <h3 className="text-zinc-400 font-extrabold text-xs sm:text-[13px] uppercase tracking-widest pb-1.5 select-none">
                    {activeId ? "Notification Detail" : "Notifications"}
                </h3>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden flex flex-col relative bg-transparent">
                {activeId && activeNotif ? (
                    <div className="flex-1 flex flex-col overflow-hidden max-w-6xl mx-auto w-full px-4 sm:px-8 md:px-[5vw] pt-2 pb-12">
                        <NotificationDetailView
                            n={activeNotif}
                            isLandscape={isLandscape}
                        />
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col overflow-hidden max-w-6xl mx-auto w-full px-4 sm:px-8 md:px-[5vw] pt-4">
                        {/* Category Filter Tabs */}
                        <div className="flex items-center justify-center gap-2 border-b border-white/5 pb-3 mb-4 shrink-0">
                            {(['all', 'updates', 'alerts'] as const).map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => setActiveCategory(cat)}
                                    className={cn(
                                        "px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider border transition-all cursor-pointer outline-none",
                                        activeCategory === cat
                                            ? "bg-white text-black border-white"
                                            : "bg-transparent border-white/10 text-white/50 hover:text-white hover:border-white/25"
                                    )}
                                >
                                    {cat === 'all' ? 'All' : cat === 'updates' ? 'Updates' : 'Alerts'}
                                </button>
                            ))}
                        </div>

                        <div className="flex-1 overflow-y-auto scrollbar-none pb-6 pt-2">
                            {loading && notifications.length === 0 ? (
                                <div className="divide-y divide-white/5 border border-white/5 bg-white/[0.03] rounded-2xl overflow-hidden animate-pulse">
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="flex items-center gap-4 p-4">
                                            <div className="w-1 h-9 rounded-full bg-white/10 shrink-0" />
                                            <div className="w-10 h-10 rounded-xl bg-white/10 shrink-0" />
                                            <div className="flex-1 space-y-2">
                                                <div className="h-4 bg-white/10 rounded w-1/3" />
                                                <div className="h-3 bg-white/5 rounded w-2/3" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : filteredNotifications.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 opacity-30">
                                    <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center mb-4"><Bell className="w-8 h-8" /></div>
                                    <p className="text-[10px] font-black uppercase tracking-[0.3em]">No Notifications</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-white/5 border border-white/5 bg-white/[0.03] rounded-2xl overflow-hidden">
                                    {filteredNotifications.map((n: Notification) => (
                                        <NotificationListItem key={n.id} n={n} isRead={readIds.has(n.id)} onClick={() => { setActiveId(n.id); markAsRead(n.id); }} />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>,
        target
    )
}

export function NavbarNotifications() {
    const { activePanel, openPanel, closePanel } = usePanel()
    const isOpen = activePanel === 'notifications'
    const { unreadCount, setActiveId } = useNotifications()
    const triggerRef = useRef<HTMLButtonElement>(null)

    const handleToggle = () => {
        if (isOpen) {
            closePanel()
            setActiveId(null)
        } else {
            openPanel('notifications')
        }
    }

    return (
        <>
            <button
                ref={triggerRef}
                onClick={handleToggle}
                className={cn("hp-trigger group", isOpen && "is-open")}
            >
                <Bell className={cn("w-[18px] h-[18px] md:w-5 md:h-5 transition-colors", isOpen ? "text-white" : "text-white/50 group-hover:text-white")} />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 md:top-0 md:right-0 bg-blue-500 text-white text-[9px] font-extrabold h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center border border-zinc-950 shadow-[0_0_8px_rgba(59,130,246,0.8)]">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </button>

            <NotificationPanel isOpen={isOpen} onClose={closePanel} />
        </>
    )
}
