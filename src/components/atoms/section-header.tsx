import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronRight } from "lucide-react"

export interface SectionHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
    title: string
    subtitle?: string
    badge?: string
    count?: number
    onActionClick?: () => void
    actionLabel?: string
    className?: string
}

/**
 * SectionHeader Atom
 * Consistent typography, optical alignment, and hierarchy across all rows and pages.
 */
export function SectionHeader({
    title,
    subtitle,
    badge,
    count,
    onActionClick,
    actionLabel,
    className,
    ...props
}: SectionHeaderProps) {
    return (
        <div
            className={cn(
                "w-full flex items-center justify-between gap-3 mb-2.5 sm:mb-3 px-4 sm:px-6 md:px-8 select-none",
                className
            )}
            {...props}
        >
            {/* Title & Badge */}
            <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                    <h2 className="text-white font-bold text-base sm:text-lg md:text-xl tracking-tight leading-none truncate">
                        {title}
                    </h2>
                    {badge && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-red-600/90 text-white shadow-sm">
                            {badge}
                        </span>
                    )}
                    {count !== undefined && (
                        <span className="text-white/40 text-xs sm:text-sm font-medium">
                            ({count})
                        </span>
                    )}
                </div>
                {subtitle && (
                    <p className="text-white/50 text-xs sm:text-sm mt-0.5 truncate">
                        {subtitle}
                    </p>
                )}
            </div>

            {/* Optional Action / Link */}
            {actionLabel && onActionClick && (
                <button
                    onClick={onActionClick}
                    className="flex items-center gap-1 text-xs sm:text-sm font-medium text-white/50 hover:text-white transition-colors duration-200 shrink-0 group/action"
                >
                    <span>{actionLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/action:translate-x-0.5" />
                </button>
            )}
        </div>
    )
}
