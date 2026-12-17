import { cn } from "@/lib/utils"

/** Shield with a warm ember inside: protection through the cold night. */
export function KavachMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("size-9", className)}>
      <path
        d="M24 3 6 9.5v12.2C6 33.4 13.7 41.9 24 45c10.3-3.1 18-11.6 18-23.3V9.5L24 3Z"
        fill="var(--frost)"
        fillOpacity="0.14"
        stroke="var(--frost)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M24 14c3.6 4 6.4 7.4 6.4 11.2a6.4 6.4 0 0 1-12.8 0c0-2.2 1-4.2 2.6-6 .3 1.8 1.2 3 2.6 3.4-.6-3.4.2-6 1.2-8.6Z"
        fill="var(--ember)"
      />
    </svg>
  )
}
