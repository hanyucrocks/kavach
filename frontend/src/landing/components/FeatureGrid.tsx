import { ArrowDown, ChevronDown, CloudOff, Snowflake, Wifi } from "lucide-react"
import { useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import { FEATURES, type Feature } from "../data/content"
import { HOMES } from "../data/demo"
import { BreathCountShowcase } from "./BreathCountShowcase"
import { Container, Reveal, Section, SectionHeading, StatusChip } from "./ui"

export function FeatureGrid() {
  return (
    <Section id="features" tone="light" labelledBy="features-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="bg-grid-light absolute inset-x-0 top-0 -z-10 h-[40rem] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="features-title"
            tone="light"
            eyebrow="Core features"
            title="Built for the Entire Winter Healthcare Response Lifecycle."
            sub="Twelve capabilities, each labelled with what exists today. Open a card to see what's inside."
          />
          <Legend />
        </div>

        <ul className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal as="li" key={f.id} delay={(i % 3) * 70}>
              <FeatureCard f={f} />
            </Reveal>
          ))}
        </ul>

        <BreathCountShowcase />
      </Container>
    </Section>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-2 lg:justify-end">
      <StatusChip status="built" tone="light" />
      <StatusChip status="next" tone="light" />
      <StatusChip status="planned" tone="light" />
    </div>
  )
}

function FeatureCard({ f }: { f: Feature }) {
  const [open, setOpen] = useState(false)
  const camera = f.id === "camera"
  const id = `feature-${f.id}`
  return (
    <article
      className={cn(
        "group flex h-full flex-col rounded-2xl p-6 ring-1 transition duration-300",
        camera
          ? "bg-navy-deep text-snow ring-ice/30 shadow-[0_30px_60px_-30px_rgb(28_43_74/0.7)]"
          : "bg-card ring-foreground/[0.08] hover:-translate-y-0.5 hover:shadow-[0_20px_50px_-24px_rgb(28_43_74/0.35)] hover:ring-navy/20",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid size-11 place-items-center rounded-xl",
              camera ? "bg-ice/15 text-ice" : "bg-secondary text-navy group-hover:bg-navy group-hover:text-frost",
            )}
          >
            <f.icon className="size-5" aria-hidden="true" />
          </span>
          <span className={cn("text-sm font-bold", camera ? "text-ice" : "text-muted-foreground")}>{f.letter}</span>
        </div>
        <StatusChip status={f.status} tone={camera ? "dark" : "light"} />
      </div>

      <h3 className={cn("mt-5 text-lg font-semibold", camera ? "text-snow" : "text-navy-deep")}>{f.title}</h3>
      <p className={cn("mt-2 text-base leading-relaxed", camera ? "text-mist" : "text-muted-foreground")}>{f.text}</p>

      <div className="mt-5">
        <Preview id={f.id} />
      </div>

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 transition focus-visible:ring-2 focus-visible:outline-none",
              camera
                ? "text-snow ring-white/20 hover:bg-white/[0.06] focus-visible:ring-ice"
                : "text-navy ring-navy/15 hover:bg-secondary focus-visible:ring-ring",
            )}
          >
            {open ? "Hide details" : "What's inside"}
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
          </button>
          {camera && (
            <a
              href="#breath"
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-snow px-4 text-sm font-semibold text-ink-900 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
            >
              Try the simulation
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          )}
        </div>
        <ul id={id} hidden={!open} className={cn("mt-4 space-y-2 border-t pt-4", camera ? "border-white/10" : "border-border")}>
          {f.details.map((d) => (
            <li key={d.text} className="flex items-start justify-between gap-3">
              <span className={cn("text-sm leading-relaxed", camera ? "text-snow/90" : "text-foreground/85")}>{d.text}</span>
              <StatusChip status={d.status} tone={camera ? "dark" : "light"} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}

/* ----------------------------------------------------------- small illustrative previews */

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-7 items-center gap-1 rounded-lg bg-muted px-2.5 text-xs font-medium text-foreground/80 ring-1 ring-foreground/[0.06]", className)}>
      {children}
    </span>
  )
}

function Preview({ id }: { id: string }) {
  switch (id) {
    case "weather":
      return (
        <div className="flex flex-wrap gap-2">
          <Chip className="bg-navy text-frost ring-0">
            <Snowflake className="size-3.5" aria-hidden="true" /> 5 °C tomorrow
          </Chip>
          <Chip>Cold multiplier ×1.3</Chip>
          <Chip>Open-Meteo · 2 h ago</Chip>
        </div>
      )
    case "household":
      return (
        <div className="flex flex-wrap gap-2">
          {["Age 75+", "Lives alone", "No warm bedding", "Kutcha house"].map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
        </div>
      )
    case "risk":
      return <RiskDims />
    case "watchlist":
      return <StatusSplit />
    case "field":
      return (
        <ol className="flex items-center gap-1.5 text-xs font-medium text-foreground/80">
          {["Watch list", "Visit", "Result"].map((t, i) => (
            <li key={t} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true" className="text-muted-foreground">→</span>}
              <span className="rounded-lg bg-muted px-2.5 py-1.5 ring-1 ring-foreground/[0.06]">
                {i + 1}. {t}
              </span>
            </li>
          ))}
        </ol>
      )
    case "camera":
      return (
        <div className="flex items-center gap-4 rounded-xl bg-ink-950/50 p-3 ring-1 ring-white/10">
          <svg viewBox="0 0 160 40" className="h-10 flex-1" aria-hidden="true">
            <path
              d={Array.from({ length: 81 }, (_, i) => `${i === 0 ? "M" : "L"}${i * 2},${20 - Math.sin(i / 4.4) * 12}`).join(" ")}
              fill="none"
              stroke="var(--color-ice)"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </svg>
          <p className="text-right">
            <span className="block text-2xl leading-none font-semibold text-snow">34</span>
            <span className="text-xs text-mist">breaths/min</span>
          </p>
        </div>
      )
    case "triage":
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Chip>26/min</Chip>
          <span className="text-xs text-muted-foreground">+</span>
          <Chip>Shivering</Chip>
          <span className="text-xs text-muted-foreground">→</span>
          <TriageBadge triage="RED" size="sm" />
        </div>
      )
    case "support":
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Chip className="bg-accent text-accent-foreground">Support needed: blankets</Chip>
          <span className="text-xs text-muted-foreground">recorded → partners deliver</span>
        </div>
      )
    case "referral":
      return (
        <div className="flex flex-wrap gap-1.5">
          {["आज लाएँ", "घर पर देखभाल", "डॉक्टर को भेजें"].map((t) => (
            <span key={t} className="hindi inline-flex h-8 items-center rounded-full bg-[#e7f7ef] px-3 text-xs font-semibold text-[#14613d] ring-1 ring-[#14613d]/15">
              {t}
            </span>
          ))}
        </div>
      )
    case "followup":
      return (
        <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground/80">
          {["Sent", "Advised", "48 h recheck", "Completed"].map((t, i) => (
            <li key={t} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true" className="text-muted-foreground">→</span>}
              <span className={cn("rounded-lg px-2.5 py-1.5 ring-1", i === 3 ? "bg-triage-green-soft text-triage-green ring-triage-green/25" : "bg-muted ring-foreground/[0.06]")}>
                {t}
              </span>
            </li>
          ))}
        </ol>
      )
    case "offline":
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Chip>
            <CloudOff className="size-3.5" aria-hidden="true" /> 2 visits queued
          </Chip>
          <span className="text-xs text-muted-foreground">→</span>
          <Chip className="bg-triage-green-soft text-triage-green ring-triage-green/20">
            <Wifi className="size-3.5" aria-hidden="true" /> sent once, back online
          </Chip>
        </div>
      )
    case "block":
      return <StatusSplit />
    default:
      return null
  }
}

function RiskDims() {
  const dims = [
    { name: "Environment", value: "×1.3", w: 55 },
    { name: "Vulnerability", value: "9 pts", w: 75 },
    { name: "Health now", value: "—", w: 4 },
    { name: "Uncertainty", value: "+1", w: 12 },
  ]
  return (
    <div>
      <ul className="space-y-1.5">
        {dims.map((d) => (
          <li key={d.name} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2 text-xs">
            <span className="text-foreground/80">{d.name}</span>
            <span className="h-1.5 rounded-full bg-secondary">
              <span className="block h-full rounded-full bg-navy" style={{ width: `${d.w}%` }} />
            </span>
            <span className="text-right font-semibold text-foreground/80 tabular-nums">{d.value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">H-12 · score 9 × 1.3 + 1 = 12.7 (fictional)</p>
    </div>
  )
}

function StatusSplit() {
  const listed = HOMES.filter((h) => h.status)
  const parts = [
    { name: "Verified", n: listed.filter((h) => h.status === "VERIFIED").length, color: "var(--color-viz-verified)" },
    { name: "Unverified", n: listed.filter((h) => h.status === "UNVERIFIED").length, color: "var(--color-viz-unverified)" },
    { name: "Unreachable", n: listed.filter((h) => h.status === "UNREACHABLE").length, color: "var(--color-viz-unreachable)" },
  ]
  return (
    <div>
      <div className="flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.name} ${p.n}`).join(", ")}>
        {parts.map((p) => (
          <span key={p.name} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flex: p.n, background: p.color }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground/80">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: p.color }} aria-hidden="true" />
            {p.name} <span className="font-semibold tabular-nums">{p.n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
