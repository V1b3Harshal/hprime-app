import * as React from "react"
import { cn } from "@/lib/utils"

export type InputProps = React.ComponentProps<"input">

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, id, name, ...props }, ref) => {
    const generatedId = React.useId()
    const fieldId = id || name || `input-${generatedId.replace(/:/g, "")}`
    return (
      <input
        ref={ref}
        id={fieldId}
        name={name || fieldId}
        type={type}
        data-slot="input"
        className={cn(
          "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-zinc-800 h-10 w-full min-w-0 border bg-zinc-900/80 px-3.5 py-2 text-sm shadow-xs transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 rounded-none focus:border-red-650 focus:ring-1 focus:ring-red-650/30",
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
