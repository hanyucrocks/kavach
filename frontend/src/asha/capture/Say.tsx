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
