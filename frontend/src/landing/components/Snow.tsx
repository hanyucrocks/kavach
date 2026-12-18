import type { CSSProperties } from "react"

import { cn } from "@/lib/utils"

// Fixed pseudo-random flakes, so the server-free page renders the same each time.
function flakes(count: number, seed: number) {
  let s = seed
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  return Array.from({ length: count }, () => ({
    left: rnd() * 100,
    size: 1 + rnd() * 2.6,
    duration: 10 + rnd() * 14,
    delay: -rnd() * 24,
    drift: (rnd() - 0.5) * 70,
    opacity: 0.25 + rnd() * 0.55,
  }))
}

const FLAKES = flakes(42, 7)

/** Slow falling snow. Decorative: hidden from screen readers and removed with reduced motion. */
export function Snow({ className, count = 42 }: { className?: string; count?: number }) {
  return (
    <div aria-hidden="true" className={cn("snow pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {FLAKES.slice(0, count).map((f, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-full bg-white motion-safe:animate-snowfall"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: 0,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--snow-drift": `${f.drift}px`,
              "--snow-o": f.opacity,
              filter: f.size > 2.6 ? "blur(0.6px)" : undefined,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
