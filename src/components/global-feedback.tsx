"use client";

import { useEffect, useRef, useState, useLayoutEffect } from "react"
import { createPortal } from "react-dom"
import { useLocation } from "@tanstack/react-router"
import { Check, Loader2, X, ThumbsUp, ThumbsDown, Send } from "lucide-react"
import { cn } from "@/lib/utils"
import { supabase } from "@/lib/supabase"
import axios from "axios"
import { sileo } from "@/lib/custom-toast"
import { useAuth } from "@/components/auth-provider"
import { trackEvent } from "@/lib/analytics"
import { Button } from "@/components/ui/button"

interface TriggerButtonProps {
    type: 'up' | 'down'
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
    isActive: boolean
}

function TriggerButton({ type, onClick, isActive }: TriggerButtonProps) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "flex h-11 w-11 items-center justify-center transition-all cursor-pointer outline-none rounded-none border border-white/10",
                isActive
                    ? (type === 'up' ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : "bg-red-500/20 text-red-400 border-red-500/40")
                    : "bg-zinc-900/60 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/80 active:scale-95"
            )}
            title={type === 'up' ? "Like Hprime" : "Dislike Hprime"}
        >
            {type === 'up' ? (
                <ThumbsUp className="w-[18px] h-[18px]" />
            ) : (
                <ThumbsDown className="w-[18px] h-[18px]" />
            )}
        </button>
    )
}

export function GlobalFeedbackButton() {
    const textRef = useRef<HTMLTextAreaElement>(null)
    const popoverRef = useRef<HTMLDivElement>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [activeRating, setActiveRating] = useState<'up' | 'down' | null>(null)
    const [isSubmitted, setSubmissionState] = useState(false)
    const [isLoading, setLoadingState] = useState(false)
    const [isMounted, setIsMounted] = useState(false)
    const [triggerCoords, setTriggerCoords] = useState<{ top: number; right: number } | null>(null)
    
    const { user, isLoading: authLoading } = useAuth()
    const location = useLocation()
    const pathname = location.pathname
    const searchParams = new URLSearchParams(location.search)

    useEffect(() => {
        setIsMounted(true)
    }, [])

    useEffect(() => {
        setIsOpen(false)
        setActiveRating(null)
        setSubmissionState(false)
    }, [pathname, searchParams])

    const handleOpenToggle = (type: 'up' | 'down', e: React.MouseEvent<HTMLButtonElement>) => {
        const rect = e.currentTarget.getBoundingClientRect()
        setTriggerCoords({
            top: rect.bottom + 8,
            right: window.innerWidth - rect.right
        })

        if (activeRating === type) {
            setIsOpen(false)
            setActiveRating(null)
            setSubmissionState(false)
        } else {
            setActiveRating(type)
            setIsOpen(true)
            setSubmissionState(false)
            trackEvent('Feedback Rating Selected', { type, pathname })
        }
    }

    useLayoutEffect(() => {
        if (isOpen && textRef.current) {
            textRef.current.focus()
        }
    }, [isOpen])

    useEffect(() => {
        const handleOutsideClick = (e: MouseEvent) => {
            if (
                isOpen &&
                popoverRef.current &&
                !popoverRef.current.contains(e.target as Node)
            ) {
                const isTriggerBtn = (e.target as HTMLElement).closest('.feedback-trigger-group')
                if (!isTriggerBtn) {
                    setIsOpen(false)
                    setActiveRating(null)
                }
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleOutsideClick)
        }
        return () => document.removeEventListener('mousedown', handleOutsideClick)
    }, [isOpen])

    const handleClose = () => {
        setIsOpen(false)
        setActiveRating(null)
        setSubmissionState(false)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const text = textRef.current?.value.trim() || ""

        setLoadingState(true)
        try {
            let userEmail = user?.email || 'Anonymous'
            let ipAddress = 'Unknown'

            try {
                const ipRes = await axios.get('https://api.ipify.org?format=json', { timeout: 3000 })
                if (ipRes.data?.ip) ipAddress = ipRes.data.ip
            } catch {
                // Ignore IP fetch failure
            }

            const currentUrl = typeof window !== 'undefined' ? window.location.href : pathname

            const { error: dbError } = await supabase
                .from('user_feedbacks')
                .insert([{
                    rating: activeRating,
                    feedback_text: text,
                    page_url: currentUrl,
                    user_email: userEmail,
                    ip_address: ipAddress
                }])

            if (dbError) throw dbError

            setSubmissionState(true)
            trackEvent('Feedback Form Submitted', { type: activeRating, textLength: text.length })

            setTimeout(() => {
                handleClose()
            }, 2500)

        } catch (err) {
            console.error("Feedback submit error:", err)
            sileo.error({ title: "Failed to submit feedback. Try again later." })
        } finally {
            setLoadingState(false)
        }
    }

    if (authLoading) return null;

    // Guest: render buttons visually but fully disabled — no interaction, no glitch
    if (!user) {
        return (
            <div className="flex items-center gap-1.5 opacity-40 pointer-events-none select-none" aria-disabled="true">
                <TriggerButton type="up" isActive={false} onClick={() => {}} />
                <TriggerButton type="down" isActive={false} onClick={() => {}} />
            </div>
        )
    }

    return (
        <div className="flex items-center gap-1.5 feedback-trigger-group">
            <TriggerButton
                type="up"
                isActive={isOpen && activeRating === 'up'}
                onClick={(e) => handleOpenToggle('up', e)}
            />
            <TriggerButton
                type="down"
                isActive={isOpen && activeRating === 'down'}
                onClick={(e) => handleOpenToggle('down', e)}
            />

            {isMounted && isOpen && triggerCoords && createPortal(
                <div
                    ref={popoverRef}
                    style={{
                        position: 'fixed',
                        top: `${triggerCoords.top}px`,
                        right: `${triggerCoords.right}px`,
                        zIndex: 99999
                    }}
                    className="w-[280px] sm:w-[320px] bg-zinc-900/95 border border-white/10 rounded-none p-4 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 text-left font-sans"
                >
                    <button
                        onClick={handleClose}
                        className="absolute top-3 right-3 text-zinc-400 hover:text-white transition-colors cursor-pointer outline-none"
                        title="Close"
                    >
                        <X className="w-4 h-4" strokeWidth={2.5} />
                    </button>

                    {isSubmitted ? (
                        /* Success State */
                        <div className="flex items-center gap-3 py-2 text-emerald-400 animate-in fade-in duration-200">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 shrink-0">
                                <Check strokeWidth={3} size={15} className="text-emerald-500" />
                            </div>
                            <div className="text-xs sm:text-sm font-bold font-sans">
                                Feedback received. Thanks!
                            </div>
                        </div>
                    ) : (
                        /* Details Input State */
                        <div className="space-y-3 pt-1">
                            <div className="pr-8 leading-tight">
                                <span className="text-base sm:text-lg font-bold text-zinc-200 font-sans block">
                                    {activeRating === 'up' ? "What did you like most?" : "What can we improve?"}
                                </span>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-3">
                                <textarea
                                    ref={textRef}
                                    placeholder="Type your message..."
                                    className="w-full h-24 sm:h-28 md:h-32 p-3 bg-zinc-950/40 border border-white/10 rounded-none focus:border-white/20 focus:outline-0 outline-none resize-none transition-all text-xs sm:text-sm text-white placeholder-zinc-500 font-sans backdrop-blur-sm"
                                />

                                <div className="flex justify-end gap-2 items-center">
                                    <button
                                        type="button"
                                        onClick={handleClose}
                                        className="px-3 py-1.5 text-[10px] sm:text-xs font-bold text-zinc-400 hover:text-white transition-colors cursor-pointer outline-none"
                                    >
                                        Cancel
                                    </button>
                                    <Button
                                        type="submit"
                                        disabled={isLoading}
                                        className="bg-white hover:bg-neutral-200 text-black font-bold text-[10px] sm:text-xs h-7 sm:h-8 px-4 sm:px-5 shadow-sm cursor-pointer border-none rounded-none"
                                    >
                                        {isLoading ? (
                                            <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin text-black" />
                                        ) : (
                                            <>
                                                <Send className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black" />
                                                <span>Send</span>
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>,
                document.body
            )}
        </div>
    )
}
