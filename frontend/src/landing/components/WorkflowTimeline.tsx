import { ArrowLeft, ArrowRight, CircleCheck, Clock3, MessageCircle, Pause, Play, Snowflake } from "lucide-react"
import { useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import { STORY_HOME, WORKFLOW } from "../data/content"
import { useInterval, useOnScreen, useReducedMotion } from "../hooks"
import { Container, DemoTag, Reveal, Section, SectionHeading } from "./ui"

const STEP_MS = 4200

export function WorkflowTimeline() {
  const reduced = useReducedMotion()
  const [ref, onScreen] = useOnScreen<HTMLDivElement>()
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)
  const auto = playing && !reduced && onScreen

  useInterval(() => setStep((s) => (s + 1) % WORKFLOW.length), STEP_MS, auto)

  const pick = (i: number) => {
    setStep(i)
    setPlaying(false)
  }
  const s = WORKFLOW[step]
  const pct = (step / (WORKFLOW.length - 1)) * 100

  return (
    <Section id="how" tone="dark" labelledBy="how-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgb(58_165_194/0.12),transparent_70%)]" />
      <Container>
        <SectionHeading
          id="how-title"
          tone="dark"
          eyebrow="How Kavach works"
          title="From a Weather Signal to a Real-World Healthcare Intervention."
          sub={
            <>
              Seven steps, followed here by one fictional household:{" "}
              <span className="font-semibold text-snow">
                {STORY_HOME.code} · {STORY_HOME.name}
              </span>
              , {STORY_HOME.who}.
            </>
          }
        />

        <div ref={ref} className="mt-14">
          {/* rail, desktop */}
          <Reveal className="hidden lg:block">
            <div className="relative px-[calc(100%/14)] pt-12">
              <div className="relative h-1 rounded-full bg-white/10">
                <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-glacier to-ice transition-[width] duration-700" style={{ width: `${pct}%` }} />
                <div
                  aria-hidden="true"
                  className="absolute -top-11 -translate-x-1/2 transition-[left] duration-700 ease-out"
                  style={{ left: `${pct}%` }}
                >
                  <span className="flex items-center gap-1.5 rounded-full bg-snow px-2.5 py-1 text-xs font-bold whitespace-nowrap text-ink-900 shadow-[0_8px_24px_-6px_rgb(143_220_239/0.7)]">
                    <span className="size-1.5 rounded-full bg-alert" />
                    {STORY_HOME.code}
                  </span>
                  <span className="mx-auto mt-1 block h-3 w-px bg-snow/60" />
                </div>
              </div>
            </div>
            <ol className="mt-5 grid grid-cols-7">
              {WORKFLOW.map((w, i) => (
                <li key={w.n} className="px-1.5">
                  <StepButton i={i} step={step} onPick={pick} />
                </li>
              ))}
            </ol>
          </Reveal>

          {/* steps, mobile */}
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:hidden">
            {WORKFLOW.map((w, i) => (
              <li key={w.n}>
                <StepButton i={i} step={step} onPick={pick} compact />
              </li>
            ))}
          </ol>

          <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.1fr]">
            <div className="glass rounded-3xl p-6 sm:p-8" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold tracking-wider text-ice uppercase">Step {s.n}</p>
                <DemoTag tone="dark">Fictional household</DemoTag>
              </div>
              <h3 className="mt-2 text-3xl font-semibold tracking-tight text-snow">{s.title}</h3>
              <p className="mt-3 text-lg leading-relaxed text-mist">{s.text}</p>
              <div className="mt-6 rounded-2xl bg-ink-950/50 p-4 ring-1 ring-white/[0.08]">
                <p className="text-xs font-semibold tracking-wider text-mist uppercase">
                  What happens to {STORY_HOME.code} · {STORY_HOME.name}
                </p>
                <p className="mt-2 text-base leading-relaxed text-snow">{s.story}</p>
                {s.note && (
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-amber">
                    <Clock3 className="size-4" aria-hidden="true" />
                    {s.note}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => pick((step - 1 + WORKFLOW.length) % WORKFLOW.length)} className={btn} aria-label="Previous step">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  disabled={reduced}
                  title={reduced ? "Your system asks for reduced motion, so the steps don't play by themselves" : undefined}
                  className={cn(btn, "px-4")}
                  aria-pressed={auto}
                >
                  {auto ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                  {reduced ? "Autoplay off" : auto ? "Pause" : "Play"}
                </button>
                <button type="button" onClick={() => pick((step + 1) % WORKFLOW.length)} className={btn} aria-label="Next step">
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="glass flex min-h-[20rem] items-center justify-center rounded-3xl p-6 sm:p-8">
              <Artifact step={step} key={step} />
            </div>
          </div>
        </div>
      </Container>
    </Section>
  )
}

const btn =
  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-semibold text-snow ring-1 ring-white/15 transition hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"

function StepButton({ i, step, onPick, compact }: { i: number; step: number; onPick: (i: number) => void; compact?: boolean }) {
  const w = WORKFLOW[i]
  const state = i < step ? "done" : i === step ? "now" : "next"
  return (
    <button
      type="button"
      onClick={() => onPick(i)}
      aria-current={state === "now" ? "step" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl text-left transition focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
        compact ? "min-h-14 px-3 ring-1" : "flex-col p-2 text-center",
        compact && (state === "now" ? "bg-white/10 ring-ice/50" : "ring-white/10 hover:bg-white/[0.04]"),
      )}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-full font-bold tabular-nums transition-colors",
          compact ? "size-8 text-xs" : "size-11 text-sm",
          state === "now" ? "bg-ice text-ink-900 shadow-[0_0_24px_-2px_rgb(143_220_239/0.7)]" : state === "done" ? "bg-glacier/25 text-[#7fe0d4]" : "bg-white/[0.06] text-mist ring-1 ring-white/10",
        )}
      >
        {state === "done" ? <CircleCheck className="size-4" aria-hidden="true" /> : w.n}
      </span>
      <span className={cn("text-sm font-semibold", state === "now" ? "text-snow" : "text-snow/75")}>{w.title}</span>
    </button>
  )
}

function Bubble({ from, time, children, tone = "in" }: { from: string; time: string; children: ReactNode; tone?: "in" | "out" }) {
  return (
    <div className={cn("max-w-sm rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-lg", tone === "in" ? "rounded-tl-md bg-[#1f2c34] text-[#e9edef]" : "ml-auto rounded-tr-md bg-[#005c4b] text-[#e9edef]")}>
      <p className="text-xs font-semibold text-[#53bdeb]">{from}</p>
      <div className="mt-1">{children}</div>
      <p className="mt-1 text-right text-[0.7rem] text-[#8696a0]">{time}</p>
    </div>
  )
}

function Artifact({ step }: { step: number }) {
  const wrap = "w-full max-w-md animate-feed-in"
  switch (step) {
    case 0:
      return (
        <div className={cn(wrap, "text-center")}>
          <Snowflake className="mx-auto size-10 text-ice" aria-hidden="true" />
          <p className="mt-4 text-sm text-mist">Tomorrow's minimum</p>
          <p className="text-7xl font-semibold tracking-tight text-snow">5 °C</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
            <span className="rounded-full bg-amber/12 px-3 py-1 font-semibold text-amber ring-1 ring-amber/30">Cold night: 10 °C or colder</span>
            <span className="rounded-full bg-white/[0.06] px-3 py-1 text-snow ring-1 ring-white/10">Multiplier ×1.3</span>
          </div>
          <p className="mt-4 text-xs text-mist">EventBridge Scheduler runs watchlistFn at 6 PM IST</p>
        </div>
      )
    case 1:
      return (
        <div className={wrap}>
          <p className="text-sm text-mist">From the household register</p>
          <p className="mt-1 text-2xl font-semibold text-snow">
            {STORY_HOME.code} · {STORY_HOME.name}
          </p>
          <ul className="mt-5 grid grid-cols-2 gap-2">
            {[
              ["Age 75+", "4 pts"],
              ["Lives alone", "3 pts"],
              ["No warm bedding", "2 pts"],
              ["Not seen 9 days", "+1 check"],
            ].map(([k, v]) => (
              <li key={k} className="rounded-xl bg-white/[0.05] p-3 ring-1 ring-white/10">
                <p className="text-sm font-semibold text-snow">{k}</p>
                <p className="text-xs text-mist">{v}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-mist">Points are the team's choice, labelled as such, not clinical weights.</p>
        </div>
      )
    case 2:
      return (
        <ol className={cn(wrap, "space-y-2")}>
          {[
            { r: 1, code: "H-07 · Baby of Sunita", tag: "Tier 1", why: "Fast breathing Thu, RED" },
            { r: 2, code: "H-12 · Ramdeen", tag: "Score 12.7", why: "Lives alone · No warm bedding · Check: not seen 9 days", me: true },
            { r: 3, code: "H-15 · Kamla Devi", tag: "Score 11.7", why: "Lives alone · Unsafe heating" },
          ].map((x) => (
            <li key={x.r} className={cn("flex gap-3 rounded-2xl p-3 ring-1", x.me ? "bg-ice/10 ring-ice/40" : "bg-white/[0.04] ring-white/10")}>
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sm font-bold text-snow">{x.r}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-snow">{x.code}</span>
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-ice">{x.tag}</span>
                </span>
                <span className="mt-0.5 block text-xs text-mist">{x.why}</span>
              </span>
            </li>
          ))}
        </ol>
      )
    case 3:
      return (
        <div className={cn(wrap, "space-y-2")}>
          <Bubble from="Kavach" time="18:00">
            Cold night tomorrow (5 °C). Check these homes first:
            <br />
            1 · H-07 Baby of Sunita: fast breathing Thu
            <br />
            2 · H-12 Ramdeen: 75+, lives alone, no warm bedding
            <br />…
          </Bubble>
          <p className="flex items-center gap-1.5 text-xs text-mist">
            <MessageCircle className="size-3.5" aria-hidden="true" />
            Illustrative message. The real template is in Hindi and names at most 10 homes.
          </p>
        </div>
      )
    case 4:
      return (
        <div className={cn(wrap, "text-center")}>
          <p className="text-sm text-mist">Camera count</p>
          <p className="text-6xl font-semibold tracking-tight text-snow">
            26<span className="text-xl font-medium text-mist"> /min</span>
          </p>
          <p className="mt-1 text-sm text-mist">Below the elder threshold of 30</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {["Shivering", "Confusion"].map((x) => (
              <span key={x} className="rounded-full bg-alert/15 px-3 py-1 text-sm font-semibold text-snow ring-1 ring-alert/50">
                ✓ {x}
              </span>
            ))}
          </div>
          <div className="mt-5 flex justify-center">
            <TriageBadge triage="RED" size="lg" />
          </div>
          <p className="mt-3 text-sm text-snow/90">Danger signs override a reassuring count.</p>
        </div>
      )
    case 5:
      return (
        <div className={cn(wrap, "space-y-3")}>
          <Bubble from="Kavach → CHO" time="10:12">
            RED case · H-12 Ramdeen · 26/min (camera) · shivering, confusion
            <div className="mt-2 grid gap-1.5">
              {["आज लाएँ", "घर पर देखभाल", "डॉक्टर को भेजें"].map((b, i) => (
                <span key={b} className={cn("hindi rounded-lg py-1.5 text-center text-sm font-semibold", i === 0 ? "bg-[#53bdeb]/25 text-white ring-1 ring-[#53bdeb]" : "bg-white/5 text-[#53bdeb]")}>
                  {b}
                </span>
              ))}
            </div>
          </Bubble>
          <Bubble from="Kavach → Meena" time="10:16" tone="out">
            <span className="hindi">आज ही उप-स्वास्थ्य केंद्र लाएँ।</span>
            <span className="block text-xs text-[#cfe9e1]">Bring him to the sub-centre today.</span>
          </Bubble>
          <p className="text-xs text-mist">No tap in time? Step Functions escalates to the block officer.</p>
        </div>
      )
    default:
      return (
        <div className={wrap}>
          <ol className="space-y-3">
            {[
              { t: "Referral sent", d: "10:12", done: true },
              { t: "CHO advised: bring today", d: "10:16", done: true },
              { t: "Recheck reminder", d: "+48 h", done: true },
              { t: "Reached the health centre", d: "COMPLETED", done: true, final: true },
            ].map((x) => (
              <li key={x.t} className="flex items-center gap-3">
                <CircleCheck className={cn("size-5 shrink-0", x.final ? "text-glacier" : "text-ice")} aria-hidden="true" />
                <span className="flex-1 text-sm text-snow">{x.t}</span>
                <span className={cn("text-xs tabular-nums", x.final ? "rounded-md bg-glacier/15 px-1.5 py-0.5 font-semibold text-[#7fe0d4]" : "text-mist")}>{x.d}</span>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm text-mist">Had he not reached care, the case would close as NOT_COMPLETED with a reason, and stay visible.</p>
        </div>
      )
  }
}
