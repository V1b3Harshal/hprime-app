"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer shrink-0 disabled:pointer-events-none disabled:opacity-50 outline-none focus:ring-4 rounded-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[#e50914] hover:bg-[#c11119] text-white focus:ring-[#e50914]/20",
        primary: "bg-[#e50914] hover:bg-[#c11119] text-white focus:ring-[#e50914]/20",
        destructive: "bg-red-650 hover:bg-red-700 text-white focus:ring-red-650/20",
        danger: "bg-red-650 hover:bg-red-700 text-white focus:ring-red-650/20",
        outline: "bg-transparent text-zinc-300 hover:text-white border border-zinc-700 hover:bg-white/5 focus:ring-white/5",
        secondary: "bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10 focus:ring-white/5",
        ghost: "text-zinc-400 hover:text-white hover:bg-white/5 focus:ring-white/5",
        success: "bg-emerald-600 hover:bg-emerald-700 text-white focus:ring-emerald-600/20",
        link: "text-zinc-400 underline-offset-4 hover:underline hover:text-white"
      },
      size: {
        default: "text-xs sm:text-sm h-11 px-5 sm:px-6",
        xs: "text-[10px] sm:text-xs h-8 px-3",
        sm: "text-xs sm:text-sm h-9 px-4",
        md: "text-xs sm:text-sm h-11 px-5 sm:px-6",
        lg: "text-sm sm:text-base h-12 px-6 sm:px-8",
        icon: "size-11 flex items-center justify-center",
        "icon-sm": "size-9 flex items-center justify-center",
        "icon-lg": "size-12 flex items-center justify-center",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
