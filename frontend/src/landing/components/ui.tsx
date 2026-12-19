import { CircleCheck, CircleDashed, Clock3, FlaskConical } from "lucide-react"
import type { CSSProperties, ReactNode } from "react"

import { KavachMark } from "@/components/KavachMark"
import { cn } from "@/lib/utils"

import { STATUS_TEXT, type Status } from "../data/content"
import { useInViewOnce, useReducedMotion } from "../hooks"

export type Tone = "dark" | "light"

export function Section({
  id,
  tone,
  className,
  children,
  labelledBy,
}: {
  id?: string
  tone: Tone
  className?: string
  children: ReactNode
  labelledBy?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative isolate overflow-hidden",
        tone === "dark" ? "bg-ink-900 text-snow" : "bg-background text-foreground",
        className,
      )}
    >
      {children}
    </section>
  )
}

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8", className)}>{children}</div>
}

export function SectionHeading({
  id,
  title,
  sub,
  tone,
  className,
}: {
  id: string
  title: ReactNode
  sub?: ReactNode
  tone: Tone
  className?: string
}) {
  return (
    <Reveal className={cn("max-w-3xl", className)}>
      <h2 id={id} className={cn("display text-[2.6rem] text-balance sm:text-5xl lg:text-[3.5rem]", tone === "dark" ? "text-lime" : "text-navy-deep")}>
        {title}
      </h2>
      {sub && (
        <p className={cn("mt-4 max-w-[38rem] text-lg text-pretty", tone === "dark" ? "text-[#e6dfc8]" : "text-muted-foreground")}>{sub}</p>
      )}
    </Reveal>
  )
}

/** Built / In progress / Planned: icon + word, never colour alone. */
export function StatusChip({ status, tone, className }: { status: Status; tone: Tone; className?: string }) {
  const { label, hint } = STATUS_TEXT[status]
  const Icon = status === "built" ? CircleCheck : status === "next" ? Clock3 : CircleDashed
  return (
    <span
      title={hint}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1",
        tone === "dark"
          ? status === "built"
            ? "bg-glacier/12 text-[#7fe0d4] ring-glacier/30"
            : status === "next"
              ? "bg-amber/10 text-amber ring-amber/30"
              : "bg-white/5 text-[#d8ccb6] ring-white/20"
          : status === "built"
            ? "bg-triage-green-soft text-triage-green ring-triage-green/25"
            : status === "next"
              ? "bg-accent text-accent-foreground ring-accent-foreground/20"
              : "bg-muted text-muted-foreground ring-foreground/10",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  )
}

/** Marks anything drawn from made-up data. */
export function DemoTag({ tone, children, className }: { tone: Tone; children?: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1",
        tone === "dark" ? "bg-amber/10 text-amber ring-amber/25" : "bg-accent text-accent-foreground ring-accent-foreground/15",
        className,
      )}
    >
      <FlaskConical className="size-3.5" aria-hidden="true" />
      {children ?? "Made-up data"}
    </span>
  )
}

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({
  children,
  delay = 0,
  className,
  as: As = "div",
}: {
  children: ReactNode
  delay?: number
  className?: string
  as?: "div" | "li"
}) {
  const [ref, seen] = useInViewOnce<HTMLDivElement & HTMLLIElement>()
  const reduced = useReducedMotion()
  return (
    <As
      ref={ref}
      className={cn("reveal", (seen || reduced) && "is-visible", className)}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </As>
  )
}

export function Wordmark({ className, compact, onLight, warm }: { className?: string; compact?: boolean; onLight?: boolean; warm?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)} style={onLight ? ({ "--frost": "#5c1a10", "--ember": "#c2501c" } as CSSProperties) : undefined}>
      <KavachMark className="size-9" />
      <span className="flex flex-col leading-none">
        <span className={cn("display text-[1.7rem] leading-none", onLight ? "text-[#4a160d]" : warm ? "text-lime" : "text-snow")}>Kavach</span>
        {!compact && <span className={cn("hindi mt-0.5 text-sm leading-none font-semibold", onLight ? "text-[#6a1f10]" : warm ? "text-[#e8c48f]" : "text-ice/80")}>कवच</span>}
      </span>
    </span>
  )
}

export function WinterHacksBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-full bg-white/[0.06] px-3 text-sm font-semibold text-snow ring-1 ring-ice/25",
        className,
      )}
    >
      <span aria-hidden="true" className="text-ice">
        ❄
      </span>
      Winter Hacks 2026
    </span>
  )
}
