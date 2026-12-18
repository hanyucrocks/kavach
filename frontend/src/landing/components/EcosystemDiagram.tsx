import { ArrowLeft, ArrowRight, RotateCcw, Server } from "lucide-react"
import { useState } from "react"

import { cn } from "@/lib/utils"

import { MODULES, type Module } from "../data/content"
import { Container, Reveal, Section, SectionHeading, StatusChip } from "./ui"

const PANEL_ID = "ecosystem-panel"

export function EcosystemDiagram() {
  const [sel, setSel] = useState(0)
  const mod = MODULES[sel]
  const go = (d: number) => setSel((s) => (s + d + MODULES.length) % MODULES.length)

  return (
    <Section id="ecosystem" tone="dark" labelledBy="ecosystem-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="bg-grid-dark mask-fade absolute inset-0 -z-10 opacity-70" />
      <div aria-hidden="true" className="absolute top-1/3 left-1/2 -z-10 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-ice/[0.06] blur-3xl" />
      <Container>
        <SectionHeading
          id="ecosystem-title"
          tone="dark"
          align="center"
          eyebrow="The Kavach ecosystem"
          title="One Connected System. From Early Warning to Verified Care."
          sub="Seven modules, one workflow. Each one hands its result to the next, and nothing unresolved falls off the end: it comes back on tomorrow's list. Select a module to see what it does and where it runs."
        />

        {/* Desktop: a rail of seven modules, the detail panel below */}
        <Reveal className="mt-16 hidden lg:block">
          <div className="relative">
            <div aria-hidden="true" className="absolute top-8 right-[7.14%] left-[7.14%] h-px">
              <div className="absolute inset-0 bg-white/12" />
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-glacier to-ice transition-[width] duration-700"
                style={{ width: `${(sel / (MODULES.length - 1)) * 100}%` }}
              />
              <span className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ice shadow-[0_0_14px_4px_rgb(143_220_239/0.55)] motion-safe:animate-packet motion-reduce:hidden" />
            </div>

            <ol className="relative grid grid-cols-7">
              {MODULES.map((m, i) => (
                <li key={m.id} className="px-1.5">
                  <NodeButton m={m} i={i} sel={sel} onSelect={setSel} />
                </li>
              ))}
            </ol>

            <LoopBack />
          </div>

          <div id={PANEL_ID} aria-live="polite" className="mt-6">
            <ModulePanel key={mod.id} m={mod} onPrev={() => go(-1)} onNext={() => go(1)} />
          </div>
        </Reveal>

        {/* Mobile and tablet: a vertical flow with the panel opening under the chosen module */}
        <ol className="relative mt-12 lg:hidden">
          <span aria-hidden="true" className="absolute top-8 bottom-8 left-8 w-px bg-white/12">
            <span className="absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ice shadow-[0_0_12px_3px_rgb(143_220_239/0.5)] motion-safe:animate-packet-y motion-reduce:hidden" />
          </span>
          {MODULES.map((m, i) => (
            <li key={m.id} className="relative">
                <button
                  type="button"
                  onClick={() => setSel(i)}
                  aria-expanded={sel === i}
                  aria-controls={`${PANEL_ID}-m`}
                  className="flex w-full items-center gap-4 rounded-2xl py-2 text-left focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
                >
                  <NodeIcon m={m} active={sel === i} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold tracking-wider text-ice uppercase">Step {m.step}</span>
                    <span className="block text-base font-semibold text-snow">{m.title}</span>
                    <span className="block text-sm text-mist">{m.short}</span>
                  </span>
                </button>
                {sel === i && (
                  <div id={`${PANEL_ID}-m`} className="mt-2 mb-4 sm:pl-20">
                    <ModulePanel m={m} onPrev={() => go(-1)} onNext={() => go(1)} />
                  </div>
                )}
            </li>
          ))}
          <li className="relative mt-3 flex items-center gap-4 pl-3 text-sm text-mist">
            <RotateCcw className="size-5 shrink-0 text-ice" aria-hidden="true" />
            Unreached homes and open cases return on tomorrow's list.
          </li>
        </ol>
      </Container>
    </Section>
  )
}

function NodeIcon({ m, active }: { m: Module; active: boolean }) {
  return (
    <span
      className={cn(
        "relative grid size-16 shrink-0 place-items-center rounded-2xl ring-1 transition-all duration-300",
        active
          ? "bg-gradient-to-br from-ice/25 to-glacier/20 text-snow shadow-[0_0_40px_-6px_rgb(143_220_239/0.6)] ring-ice/60"
          : "bg-ink-850 text-ice ring-white/12 group-hover:ring-ice/40",
      )}
    >
      <m.icon className="size-7" aria-hidden="true" />
      <span
        className={cn(
          "absolute -top-2 -right-2 grid size-6 place-items-center rounded-full text-[0.7rem] font-bold tabular-nums ring-2 ring-ink-900",
          active ? "bg-ice text-ink-900" : "bg-ink-700 text-snow",
        )}
      >
        {m.step}
      </span>
    </span>
  )
}

function NodeButton({ m, i, sel, onSelect }: { m: Module; i: number; sel: number; onSelect: (i: number) => void }) {
  const active = sel === i
  return (
    <button
      type="button"
      onClick={() => onSelect(i)}
      aria-pressed={active}
      aria-controls={PANEL_ID}
      className="group flex w-full flex-col items-center rounded-2xl px-1 pb-3 text-center focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
    >
      <NodeIcon m={m} active={active} />
      <span className={cn("mt-4 text-sm leading-tight font-semibold transition-colors", active ? "text-snow" : "text-snow/85")}>
        {m.title}
      </span>
      <span className="mt-1 text-xs leading-snug text-mist">{m.short}</span>
    </button>
  )
}

/** Arc from the last module back to the watch list: nothing unresolved disappears. */
function LoopBack() {
  return (
    <div aria-hidden="true" className="relative mt-1 h-14">
      <svg viewBox="0 0 700 56" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <path
          d="M650 2 C 650 50, 350 50, 350 2"
          fill="none"
          stroke="var(--color-ice)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeDasharray="6 6"
          vectorEffect="non-scaling-stroke"
          className="motion-safe:animate-flow"
        />
      </svg>
      <p className="absolute bottom-0 left-[71.4%] flex -translate-x-1/2 translate-y-1/2 items-center gap-1.5 rounded-full bg-ink-900 px-3 py-1 text-xs whitespace-nowrap text-mist ring-1 ring-white/10">
        <RotateCcw className="size-3.5 text-ice" />
        Unreached homes and open cases return on tomorrow's list
      </p>
    </div>
  )
}

function ModulePanel({ m, onPrev, onNext }: { m: Module; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="glass animate-feed-in rounded-3xl p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-sm font-semibold tracking-wider text-ice uppercase">
            Step {m.step} of {MODULES.length}
          </p>
          <h3 className="mt-2 flex items-center gap-3 text-2xl font-semibold text-snow">
            <m.icon className="size-6 text-ice" aria-hidden="true" />
            {m.title}
          </h3>
          <p className="mt-4 text-base leading-relaxed text-mist">{m.summary}</p>

          <div className="mt-6">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-mist uppercase">
              <Server className="size-3.5" aria-hidden="true" />
              Runs on AWS
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {m.runsOn.map((r) => (
                <li key={r} className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-sm text-snow ring-1 ring-white/10">
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-6 flex items-start gap-2 text-sm text-snow/90">
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-glacier" aria-hidden="true" />
            {m.passes}
          </p>
        </div>

        <div>
          <ul className="divide-y divide-white/[0.07] rounded-2xl bg-ink-950/40 ring-1 ring-white/[0.07]">
            {m.items.map((it) => (
              <li key={it.text} className="flex items-start justify-between gap-4 px-4 py-3">
                <span className="text-sm leading-relaxed text-snow/90">{it.text}</span>
                <StatusChip status={it.status} tone="dark" className="mt-0.5" />
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onPrev}
              className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-snow ring-1 ring-white/15 transition hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              onClick={onNext}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-snow px-4 text-sm font-semibold text-ink-900 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"
            >
              {m.step === MODULES.length ? "Back to the start" : "Next module"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
