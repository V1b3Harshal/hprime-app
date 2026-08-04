"use client"

import React, { useState } from "react"
import { Share2, Check } from "lucide-react"
import { sileo } from "@/lib/custom-toast"
import { cn } from "@/lib/utils"
import { encodeShareToken } from "@/lib/obfuscation"
import { haptics } from "@/lib/haptics"
import { AppleSquirclePanel } from "@/components/ui/apple-squircle-panel"

interface HeroShareButtonProps {
    id: string | number
    type: "movie" | "tv"
    title: string
    className?: string
}

export function HeroShareButton({ id, type, title, className }: HeroShareButtonProps) {
    const [copied, setCopied] = useState(false)

    const handleShare = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        haptics.light()

        const token = encodeShareToken(Number(id), type)
        const shareUrl = `${window.location.origin}/?s=${token}`
        const shareData = {
            title: `Explore ${title} on Hprime`,
            text: `Check out the complete cast, reviews, and curated metadata for ${title} on Hprime!`,
            url: shareUrl,
        }

        const isMobile = typeof navigator !== "undefined" && 
            /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

        try {
            if (isMobile && navigator.share && navigator.canShare?.(shareData)) {
                await navigator.share(shareData)
            } else {
                await navigator.clipboard.writeText(shareUrl)
                setCopied(true)
                sileo.success({
                    title: "Link Copied!",
                    description: "Media link has been copied to your clipboard.",
                })
                setTimeout(() => setCopied(false), 2000)
            }
        } catch (err) {
            if ((err as Error).name === 'AbortError') {
                return
            }
            
            console.warn("Native share failed, falling back to clipboard copy:", err)
            try {
                await navigator.clipboard.writeText(shareUrl)
                setCopied(true)
                sileo.success({
                    title: "Link Copied!",
                    description: "Media link has been copied to your clipboard.",
                })
                setTimeout(() => setCopied(false), 2000)
            } catch (fallbackErr) {
                console.error("Clipboard copy failed:", fallbackErr)
                sileo.error({
                    title: "Share Failed",
                    description: "Unable to copy link to clipboard.",
                })
            }
        }
    }

    return (
        <AppleSquirclePanel
            radius={14}
            bgColor="rgba(255, 255, 255, 0.1)"
            strokeWidth={0}
            className={cn(
                "h-11 w-11 flex items-center justify-center backdrop-blur-md text-white cursor-pointer select-none transition-transform duration-100 ease-out hover:bg-white/20 active:scale-[0.95] shadow-md shrink-0",
                className
            )}
        >
            <button
                type="button"
                onClick={handleShare}
                className="w-full h-full flex items-center justify-center cursor-pointer"
                title="Share"
            >
                {copied ? (
                    <Check className="size-5 text-emerald-400 animate-in zoom-in-75 duration-200" />
                ) : (
                    <Share2 className="size-5 text-white/90" />
                )}
                <span className="sr-only">Share</span>
            </button>
        </AppleSquirclePanel>
    )
}
