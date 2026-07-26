import React from "react"
import { cn } from "@/lib/utils"

export type DecorPosition = "top-left" | "top-right" | "bottom-right" | "bottom-left"

const positionClasses: Record<DecorPosition, string> = {
  "top-left": "top-0 left-0 -translate-x-[calc(50%+0.5px)] -translate-y-[calc(50%+0.5px)]",
  "top-right": "top-0 right-0 translate-x-[calc(50%+0.5px)] -translate-y-[calc(50%+0.5px)]",
  "bottom-right": "right-0 bottom-0 translate-x-[calc(50%+0.5px)] translate-y-[calc(50%+0.5px)]",
  "bottom-left": "bottom-0 left-0 -translate-x-[calc(50%+0.5px)] translate-y-[calc(50%+0.5px)]",
}

export function DecorIcon({
  position = "top-left",
  className,
  ...props
}: { position?: DecorPosition; className?: string } & React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-20 size-2.5 shrink-0 stroke-1 stroke-zinc-400 text-zinc-400",
        positionClasses[position],
        className
      )}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  )
}

interface BlueprintFrameProps {
  children: React.ReactNode
  className?: string
  linesColor?: string
  decorColor?: string
  offsetPx?: number
  showDecorIcons?: boolean
  hideBottomLine?: boolean
  hideBottomCorners?: boolean
}

export function BlueprintFrame({
  children,
  className,
  linesColor = "bg-zinc-700/60",
  decorColor = "stroke-zinc-400 text-zinc-400",
  offsetPx = 14,
  showDecorIcons = false,
  hideBottomLine = false,
  hideBottomCorners = false,
}: BlueprintFrameProps) {
  return (
    <div className={cn("relative inline-flex items-center justify-center shrink-0 select-none", className)}>
      {/* Extended Borders that cross and intersect past the corners */}
      <div className={cn("absolute -left-px pointer-events-none w-px", linesColor)} style={{ top: -offsetPx, bottom: -offsetPx }} />
      <div className={cn("absolute -right-px pointer-events-none w-px", linesColor)} style={{ top: -offsetPx, bottom: -offsetPx }} />
      <div className={cn("absolute -top-px pointer-events-none h-px", linesColor)} style={{ left: -offsetPx, right: -offsetPx }} />
      {!hideBottomLine && (
        <div className={cn("absolute -bottom-px pointer-events-none h-px", linesColor)} style={{ left: -offsetPx, right: -offsetPx }} />
      )}

      {/* Corner Decor Icons */}
      {showDecorIcons && (
        <>
          <DecorIcon position="top-left" className={decorColor} />
          <DecorIcon position="top-right" className={decorColor} />
          {!hideBottomCorners && (
            <>
              <DecorIcon position="bottom-left" className={decorColor} />
              <DecorIcon position="bottom-right" className={decorColor} />
            </>
          )}
        </>
      )}

      {children}
    </div>
  )
}
