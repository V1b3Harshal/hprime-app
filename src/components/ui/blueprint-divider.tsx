import React from "react"
import { cn } from "@/lib/utils"

export interface BlueprintDividerProps extends React.ComponentProps<"div"> {
  contained?: boolean
  position?: "top" | "bottom"
  lineColor?: string
  decorColor?: string
  showCrosshairs?: boolean
}

export function BlueprintDivider({
  className,
  contained = false,
  position = "top",
  lineColor = "bg-zinc-700/80",
  decorColor = "stroke-zinc-400 text-zinc-400",
  showCrosshairs = true,
  ...props
}: BlueprintDividerProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute h-px z-20",
        lineColor,
        // full-bleed (default) vs contained
        !contained
          ? "left-0 right-0 w-full"
          : "left-6 right-6 md:left-16 md:right-16 lg:left-[9.25rem] lg:right-[9.25rem]",
        // position
        position === "top" && "-top-px",
        position === "bottom" && "-bottom-px",
        className
      )}
      {...props}
    >
      {/* Corner crosshairs (+ marks) centered exactly at the vertical 140px/margin grid line intersections */}
      {showCrosshairs && (
        <div className="absolute inset-x-0 top-0 h-0 pointer-events-none z-30">
          <div className="relative mx-auto w-full max-w-[1920px] h-0">
            <svg
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute size-3.5 shrink-0 stroke-1 left-6 md:left-16 lg:left-[9.25rem] top-0 -translate-x-1/2 -translate-y-1/2",
                decorColor
              )}
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M5 12h14" />
              <path d="M12 5v14" />
            </svg>
            <svg
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute size-3.5 shrink-0 stroke-1 right-6 md:right-16 lg:right-[9.25rem] top-0 translate-x-1/2 -translate-y-1/2",
                decorColor
              )}
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M5 12h14" />
              <path d="M12 5v14" />
            </svg>
          </div>
        </div>
      )}
    </div>
  )
}
