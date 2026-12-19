import { cn } from "@/lib/utils"

/**
 * A progress ring for the 60 seconds: `value` goes from 0 to 1, clockwise from the top.
 * Decorative: the seconds are always shown as a number too.
 */
export function Ring({
  value,
  thickness = 8,
  className,
  trackClassName,
  barClassName,
}: {
  value: number
  /** Stroke width in a 100-unit box. */
  thickness?: number
  className?: string
  trackClassName?: string
  barClassName?: string
}) {
  const r = 50 - thickness / 2
  const c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, value))
  return (
    <svg viewBox="0 0 100 100" className={cn("pointer-events-none -rotate-90", className)} aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth={thickness} className={trackClassName} />
      {v > 0 && (
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className={cn("transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none", barClassName)}
        />
      )}
    </svg>
  )
}
