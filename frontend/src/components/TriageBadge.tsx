import { TRIAGE } from "@/lib/triage"
import type { Triage } from "@/lib/api-types"
import { cn } from "@/lib/utils"

/** Colour + icon + word, so triage never depends on colour alone. */
export function TriageBadge({
  triage,
  size = "md",
  variant = "solid",
  className,
}: {
  triage: Triage
  size?: "sm" | "md" | "lg"
  variant?: "solid" | "soft"
  className?: string
}) {
  const t = TRIAGE[triage]
  const Icon = t.icon
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap",
        variant === "solid" ? t.solid : cn(t.soft, "ring-1"),
        size === "sm" && "h-6 px-2.5 text-xs",
        size === "md" && "h-8 px-3 text-sm",
        size === "lg" && "h-11 px-4 text-base",
        className,
      )}
    >
      <Icon className={cn(size === "lg" ? "size-5" : "size-4")} aria-hidden="true" />
      <span className="hindi">{t.hindi}</span>
      <span className="font-medium">· {t.english}</span>
    </span>
  )
}
