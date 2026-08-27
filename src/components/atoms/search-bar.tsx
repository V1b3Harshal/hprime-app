import * as React from "react"
import { cn } from "@/lib/utils"
import { Search, X } from "lucide-react"
import { haptics } from "@/lib/haptics"

export interface SearchBarProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
    onClear?: () => void
    size?: "sm" | "md" | "lg"
    isSubmitting?: boolean
}

/**
 * SearchBar Atom — Tactile search input with squircle styling, clear button, and focus ring.
 */
export const SearchBar = React.forwardRef<HTMLInputElement, SearchBarProps>(
    (
        {
            className,
            value,
            onChange,
            onClear,
            placeholder = "Search movies, TV shows, actors...",
            size = "md",
            disabled,
            ...props
        },
        ref
    ) => {
        const inputRef = React.useRef<HTMLInputElement | null>(null)

        const sizeClasses = {
            sm: "h-9 text-xs pl-8 pr-8",
            md: "h-11 text-sm pl-10 pr-10",
            lg: "h-13 text-base pl-12 pr-12"
        }[size]

        const iconSize = {
            sm: "w-3.5 h-3.5 left-2.5",
            md: "w-4 h-4 left-3.5",
            lg: "w-5 h-5 left-4"
        }[size]

        const clearBtnSize = {
            sm: "w-5 h-5 right-2",
            md: "w-6 h-6 right-3",
            lg: "w-7 h-7 right-3.5"
        }[size]

        const handleClear = () => {
            haptics.light()
            onClear?.()
            if (inputRef.current) {
                inputRef.current.value = ""
                inputRef.current.focus()
            }
        }

        return (
            <div className="relative w-full flex items-center">
                {/* Search Icon */}
                <Search
                    className={cn(
                        "absolute text-white/40 pointer-events-none transition-colors",
                        iconSize
                    )}
                />

                {/* Input Field */}
                <input
                    ref={(node) => {
                        inputRef.current = node
                        if (typeof ref === "function") ref(node)
                        else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node
                    }}
                    type="text"
                    value={value}
                    onChange={onChange}
                    disabled={disabled}
                    placeholder={placeholder}
                    className={cn(
                        "w-full rounded-[14px] bg-[#141418] border border-white/[0.08] text-white placeholder:text-white/35",
                        "font-medium transition-[border-color,background-color,box-shadow] duration-150",
                        "focus:outline-none focus:border-white/25 focus:ring-2 focus:ring-red-600/30 focus:bg-[#18181f]",
                        "disabled:opacity-40 disabled:cursor-not-allowed",
                        sizeClasses,
                        className
                    )}
                    {...props}
                />

                {/* Clear Button */}
                {value && String(value).length > 0 && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className={cn(
                            "absolute flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-[transform,background-color,color] duration-120 cursor-pointer active:scale-90 transform-gpu",
                            clearBtnSize
                        )}
                        aria-label="Clear search input"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>
        )
    }
)

SearchBar.displayName = "SearchBar"
