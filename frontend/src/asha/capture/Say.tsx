import type { ComponentProps, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { Line } from "./copy.ts"

/**
 * One line of copy: Hindi first, English after it in a quieter colour. On text that is already
 * muted, pass dim={false}: dimming it again drops the contrast to 3:1 (WCAG AA asks for 4.5:1).
 */
export function Say({
  line,
  className,
  stacked = false,
  dim = true,
}: {
  line: Line
  className?: string
  stacked?: boolean
  dim?: boolean
}) {
  const quiet = dim ? "opacity-75" : undefined
  return (
    <span className={cn(stacked ? "flex flex-col" : "", className)}>
      <span className="hindi">{line.hi}</span>
      {stacked ? (
        <span className={cn("text-sm", quiet)}>{line.en}</span>
      ) : (
        <span className={quiet}> · {line.en}</span>
      )}
    </span>
  )
}

/**
 * A big button with Hindi on top and English under it, the way the watch list's buttons read,
 * so the ASHA and an English-speaking judge both see what it does.
 */
export function SayButton({
  line,
  icon,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "size"> & { line: Line; icon?: ReactNode }) {
  return (
    <Button size="xl" className={cn("h-auto min-h-14 py-2 whitespace-normal", className)} {...props}>
      {icon}
      <span className="flex flex-col items-start text-left">
        <span className="hindi text-base leading-tight font-semibold">{line.hi}</span>
        <span className="text-sm leading-tight font-normal opacity-85">{line.en}</span>
      </span>
    </Button>
  )
}
