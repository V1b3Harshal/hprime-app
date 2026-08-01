"use client"

import React, { useState } from "react"
import { Share2, Check } from "lucide-react"
import { sileo } from "@/lib/custom-toast"
import { cn } from "@/lib/utils"
import { encodeShareToken } from "@/lib/obfuscation"
import { BlueprintFrame } from "@/components/ui/decor-icon"
import { haptics } from "@/lib/haptics"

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
                console.error("Share clipboard fallback failed:", fallbackErr)
            }
        }
    }

    return (
        <BlueprintFrame offsetPx={14} linesColor="bg-emerald-500/40" className={className}>
            <button
                type="button"
                onClick={handleShare}
                className={cn(
                    "relative z-10 h-11 w-11 flex items-center justify-center bg-emerald-950/30 text-emerald-300 cursor-pointer rounded-none outline-none select-none overflow-hidden active:scale-95 transition-transform duration-150 ease-out active:opacity-90"
                )}
                title="Share"
            >
                {/* Subtle static Emerald Mint glow */}
                <div aria-hidden="true" className="pointer-events-none absolute -top-4 -left-4 size-14 rounded-full bg-emerald-500/15 blur-xl" />

                {copied ? (
                    <Check className="size-5 text-emerald-400 animate-in zoom-in" />
                ) : (
                    <Share2 className="size-5 text-emerald-300/80" />
                )}
                <span className="sr-only">Share</span>
            </button>
        </BlueprintFrame>
    )
}
