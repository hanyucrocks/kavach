import type { ComponentProps, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { Line } from "./copy.ts"

/** One line of copy: Hindi first, English after it in a quieter colour. */
export function Say({ line, className, stacked = false }: { line: Line; className?: string; stacked?: boolean }) {
  return (
    <span className={cn(stacked ? "flex flex-col" : "", className)}>
      <span className="hindi">{line.hi}</span>
      {stacked ? (
        <span className="text-sm opacity-70">{line.en}</span>
      ) : (
        <span className="opacity-70"> · {line.en}</span>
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
