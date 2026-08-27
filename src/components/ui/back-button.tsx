"use client"

import React from "react"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/atoms/button"
import { cn } from "@/lib/utils"

interface BackButtonProps {
    onClick?: () => void
    className?: string
    label?: string
}

export function BackButton({ onClick, className, label = "Back" }: BackButtonProps) {
    return (
        <Button
            variant="ghost"
            onClick={onClick}
            className={cn(
                "group absolute top-4 left-4 z-[100] h-9 gap-2 text-white/50 hover:text-white hover:bg-white/5 px-3 py-1.5 transition-all outline-none font-extrabold text-xs uppercase tracking-widest active:scale-95",
                className
            )}
        >
            <ArrowLeft className="size-3.5 transition-transform duration-[180ms] ease-in-out group-hover:-translate-x-1" />
            <span>{label}</span>
        </Button>
    )
}
