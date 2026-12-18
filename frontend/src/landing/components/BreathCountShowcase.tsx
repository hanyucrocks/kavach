import { Activity, Camera, CircleCheck, Hand, Info, Play, RotateCcw, ShieldCheck, TriangleAlert, Vibrate } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import type { Triage } from "@/lib/api-types"
import { cn } from "@/lib/utils"

import { BREATH_STEPS, CHILD_DANGER_SIGNS, CHILD_FAST_BPM } from "../data/content"
import { DemoTag, Reveal, StatusChip } from "./ui"

type Phase = "idle" | "consent" | "recording" | "processing" | "result" | "refused" | "hand"

/** 60 seconds of breathing, played back in this many real seconds. */
const PLAY_S = 9
const HZ = 8
const N = 60 * HZ

function samples(rate: number, shaky: boolean, seed: number): number[] {
  let s = seed * 9973 + 17
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
  const f = rate / 60
  let drift = 0
  return Array.from({ length: N }, (_, i) => {
    const t = i / HZ
    drift += shaky ? (rnd() - 0.5) * 0.9 : (rnd() - 0.5) * 0.04
    drift *= shaky ? 0.97 : 0.9
    const jolt = shaky && rnd() < 0.025 ? (rnd() - 0.5) * 3.2 : 0
    return Math.sin(2 * Math.PI * f * t) + (rnd() - 0.5) * (shaky ? 0.5 : 0.18) + drift + jolt
  })
}

function triageFor(count: number | null, signs: Set<string>): Triage | null {
  if (signs.size > 0) return "RED"
  if (count === null) return null
  return count >= CHILD_FAST_BPM ? "YELLOW" : "GREEN"
}

export function BreathCountShowcase() {
  const [rate, setRate] = useState(34)
  const [shaky, setShaky] = useState(false)
  const [phase, setPhase] = useState<Phase>("idle")
  const [progress, setProgress] = useState(0)
  const [refusals, setRefusals] = useState(0)
  const [signs, setSigns] = useState<Set<string>>(new Set())
  const [count, setCount] = useState<number | null>(null)
  const raf = useRef<number | null>(null)

  const wave = useMemo(() => samples(rate, shaky, refusals + 1), [rate, shaky, refusals])

  useEffect(() => {
    if (phase !== "recording") return
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / (PLAY_S * 1000))
      setProgress(p)
      if (p < 1) raf.current = requestAnimationFrame(step)
      else setPhase("processing")
    }
    raf.current = requestAnimationFrame(step)
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== "processing") return
    const t = setTimeout(() => {
      if (shaky) {
        setRefusals((r) => r + 1)
        setPhase("refused")
      } else {
        setCount(rate)
        setPhase("result")
      }
    }, 900)
    return () => clearTimeout(t)
  }, [phase, shaky, rate])

  const begin = () => {
    setProgress(0)
    setCount(null)
    setPhase("consent")
  }
  const record = () => {
    setProgress(0)
    setPhase("recording")
  }
  const reset = () => {
    setPhase("idle")
    setProgress(0)
    setRefusals(0)
    setCount(null)
    setSigns(new Set())
  }
  const handCount = () => {
    setCount(rate)
    setPhase("hand")
  }
  const toggleSign = (s: string) =>
    setSigns((prev) => {
      const next = new Set(prev)
      if (next.has(s)) next.delete(s)
      else next.add(s)
      return next
    })

  const triage = triageFor(count, signs)
  const activeStep =
    phase === "consent"
      ? 0
      : phase === "recording"
        ? progress < 0.08
          ? 1
          : progress < 0.9
            ? 2
            : 3
        : phase === "processing"
          ? 4
          : phase === "result"
            ? 5
            : phase === "refused" || phase === "hand"
              ? 6
              : -1
  const secs = Math.round(progress * 60)
  const busy = phase === "recording" || phase === "processing"

  return (
    <div id="breath" className="relative mt-20 scroll-mt-28 overflow-hidden rounded-[2rem] bg-ink-900 text-snow">
      <div aria-hidden="true" className="bg-grid-dark mask-fade absolute inset-0 opacity-60" />
      <div aria-hidden="true" className="absolute -top-24 -left-24 size-96 rounded-full bg-glacier/10 blur-3xl" />

      <div className="relative grid grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-[0.95fr_1.25fr] lg:gap-14 lg:p-14">
        <Reveal>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-ice/12 px-3 text-xs font-semibold tracking-wider text-ice uppercase ring-1 ring-ice/30">
              <Camera className="size-3.5" aria-hidden="true" />
              Feature F · the hard part
            </span>
            <StatusChip status="built" tone="dark" />
          </div>
          <h3 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
            Counting breaths from a shaky phone camera.
          </h3>
          <p className="mt-4 text-base leading-relaxed text-mist">
            Fast breathing is the WHO's sign of pneumonia in young children, and it is hard to count by eye. Kavach turns the
            phone camera into a counting aid, and when it isn't sure it says so instead of guessing.
          </p>

          <ol className="mt-8 space-y-1">
            {BREATH_STEPS.map((s, i) => (
              <li
                key={s.title}
                className={cn(
                  "flex gap-4 rounded-2xl p-3 transition-colors duration-300",
                  activeStep === i ? "bg-white/[0.07] ring-1 ring-ice/30" : "ring-1 ring-transparent",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums transition-colors",
                    activeStep === i ? "bg-ice text-ink-900" : activeStep > i ? "bg-glacier/25 text-[#7fe0d4]" : "bg-white/[0.06] text-mist",
                  )}
                >
                  {activeStep > i ? <CircleCheck className="size-4" aria-hidden="true" /> : i + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-snow">{s.title}</span>
                  <span className="block text-sm leading-relaxed text-mist">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal delay={120}>
          <div className="rounded-3xl bg-ink-950/60 p-4 ring-1 ring-white/10 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-snow">Try it: a simulated reading</p>
              <DemoTag tone="dark">Simulation · not a real measurement</DemoTag>
            </div>

            {/* camera preview */}
            <div className="relative mt-4 aspect-[16/10] overflow-hidden rounded-2xl bg-[radial-gradient(120%_90%_at_50%_30%,#22324f,#0b1222)] ring-1 ring-white/10">
              <div
                className={cn("absolute inset-0", phase === "recording" && shaky && "motion-safe:animate-shake")}
                aria-hidden="true"
              >
                <svg viewBox="0 0 320 200" className="absolute inset-0 size-full">
                  {/* a blanket and a resting body, seen from above: abstract */}
                  <rect x={30} y={120} width={260} height={70} rx={18} fill="#2a3b5c" opacity={0.7} />
                  <g
                    className={cn(phase === "recording" && "motion-safe:animate-breathe")}
                    style={{ transformOrigin: "160px 150px", animationDuration: `${60 / rate}s` } as CSSProperties}
                  >
                    <ellipse cx={160} cy={118} rx={62} ry={40} fill="#3b4f74" />
                    <ellipse cx={160} cy={112} rx={44} ry={26} fill="#4a6090" opacity={0.7} />
                  </g>
                  <circle cx={160} cy={58} r={24} fill="#3b4f74" />
                  {/* tummy box and background box */}
                  <rect x={120} y={96} width={80} height={46} rx={6} fill="none" stroke="#8fdcef" strokeWidth={2} strokeDasharray="6 5" />
                  <text x={124} y={91} fontSize={10} fill="#8fdcef" fontWeight={600}>
                    tummy
                  </text>
                  <rect x={236} y={22} width={60} height={38} rx={6} fill="none" stroke="#e8eef8" strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="5 5" />
                  <text x={240} y={74} fontSize={10} fill="#e8eef8" opacity={0.7}>
                    background
                  </text>
                </svg>
                {phase === "recording" && (
                  <span className="absolute inset-x-6 top-4 h-px bg-gradient-to-r from-transparent via-ice to-transparent motion-safe:animate-scan [--scan-h:150px]" />
                )}
              </div>

              <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-ink-950/80 px-2.5 py-1 text-xs font-semibold">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    phase === "recording" ? "bg-alert motion-safe:animate-pulse" : "bg-white/30",
                  )}
                />
                {phase === "recording" ? `REC 0:${String(secs).padStart(2, "0")} / 1:00` : "Camera"}
              </div>
              <div className="absolute right-3 bottom-3 rounded-full bg-ink-950/80 px-2.5 py-1 text-[0.7rem] text-mist">
                No video leaves the phone
              </div>

              {phase === "idle" && (
                <Overlay>
                  <button type="button" onClick={begin} className={btnPrimary}>
                    <Play className="size-4" aria-hidden="true" />
                    Start a reading
                  </button>
                </Overlay>
              )}
              {phase === "consent" && (
                <Overlay>
                  <p className="max-w-xs text-center text-sm text-snow">
                    “May I use the camera to count the child's breathing for one minute? No video is sent.”
                  </p>
                  <button type="button" onClick={record} className={btnPrimary}>
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    The family agrees
                  </button>
                </Overlay>
              )}
            </div>

            {/* waveform */}
            <div className="mt-4 rounded-2xl bg-ink-900/80 p-3 ring-1 ring-white/[0.07]">
              <div className="flex items-center justify-between text-xs text-mist">
                <span className="flex items-center gap-1.5">
                  <Activity className="size-3.5 text-ice" aria-hidden="true" />
                  Tummy movement minus background
                </span>
                <SignalQuality phase={phase} shaky={shaky} />
              </div>
              <Wave data={wave} progress={phase === "idle" || phase === "consent" ? 0 : progress} />
              <div
                role="progressbar"
                aria-label="Reading progress"
                aria-valuenow={Math.round(progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]"
              >
                <div className="h-full rounded-full bg-ice" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>

            {/* outcome */}
            <div aria-live="polite" className="mt-4 min-h-[5.5rem] rounded-2xl bg-ink-900/80 p-4 ring-1 ring-white/[0.07]">
              {phase === "processing" && <p className="text-sm text-mist">Counting two ways and checking the quality gate…</p>}
              {(phase === "result" || phase === "hand") && count !== null && (
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-mist">{phase === "hand" ? "Hand count, 60 seconds" : "Estimated breathing rate"}</p>
                    <p className="text-4xl font-semibold tracking-tight">
                      {count}
                      <span className="text-lg font-medium text-mist"> breaths/min</span>
                    </p>
                  </div>
                  <p className="flex items-center gap-1.5 text-sm text-[#7fe0d4]">
                    <CircleCheck className="size-4" aria-hidden="true" />
                    {phase === "hand" ? "Recorded as a hand count" : `Gate passed: the two counts agree (${count} and ${count + 1})`}
                  </p>
                </div>
              )}
              {phase === "refused" && (
                <div className="space-y-3">
                  <p className="flex items-start gap-2 text-sm text-amber">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">No number this time: the phone was moving.</span>{" "}
                      <span className="text-snow/90">Rest your elbow and hold it still.</span>
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {refusals < 2 ? (
                      <button type="button" onClick={record} className={btnGhost}>
                        <RotateCcw className="size-4" aria-hidden="true" />
                        Retry ({refusals} of 2 refusals)
                      </button>
                    ) : (
                      <button type="button" onClick={handCount} className={btnPrimary}>
                        <Hand className="size-4" aria-hidden="true" />
                        Two refusals: count by hand
                      </button>
                    )}
                  </div>
                </div>
              )}
              {(phase === "idle" || phase === "consent" || phase === "recording") && (
                <p className="text-sm text-mist">
                  {phase === "recording" ? "Recording… keep the phone steady." : "Start a reading to see the count and the quality gate."}
                </p>
              )}
            </div>

            {/* controls */}
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="block">
                <span className="flex justify-between text-xs text-mist">
                  <span>Simulated breathing rate</span>
                  <span className="font-semibold text-snow tabular-nums">{rate}/min</span>
                </span>
                <input
                  type="range"
                  min={20}
                  max={60}
                  value={rate}
                  disabled={busy}
                  onChange={(e) => {
                    setRate(Number(e.target.value))
                    if (phase === "result" || phase === "hand") {
                      setCount(null)
                      setPhase("idle")
                    }
                  }}
                  className="mt-2 w-full disabled:opacity-50"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={shaky}
                  disabled={busy}
                  onClick={() => setShaky((v) => !v)}
                  className={cn(btnGhost, shaky && "bg-amber/15 text-amber ring-amber/40")}
                >
                  <Vibrate className="size-4" aria-hidden="true" />
                  Shaky hand {shaky ? "on" : "off"}
                </button>
                <button type="button" onClick={reset} className={btnGhost}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* triage: danger signs override the count */}
          <div className="mt-4 rounded-3xl bg-ink-950/60 p-4 ring-1 ring-white/10 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-snow">Triage for a child aged 1–5</p>
              <p className="text-xs text-mist">Fast breathing: {CHILD_FAST_BPM} or more per minute (WHO)</p>
            </div>
            <fieldset className="mt-3">
              <legend className="text-xs text-mist">Danger signs the ASHA sees</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {CHILD_DANGER_SIGNS.map((s) => {
                  const on = signs.has(s)
                  return (
                    <label
                      key={s}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ice",
                        on ? "bg-alert/15 text-snow ring-alert/50" : "bg-white/[0.04] text-snow/90 ring-white/10 hover:ring-white/25",
                      )}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggleSign(s)} className="size-4 accent-[#e5476a]" />
                      {s}
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <div aria-live="polite" className="mt-4 flex flex-wrap items-center gap-3">
              {triage ? (
                <TriageBadge triage={triage} size="lg" />
              ) : (
                <span className="text-sm text-mist">Triage appears once there is a count or a danger sign.</span>
              )}
              <p className="text-sm text-mist">
                {triage === "RED" && count !== null && count < CHILD_FAST_BPM
                  ? `The count of ${count} looks normal, but a danger sign always wins.`
                  : triage === "RED"
                    ? "Any danger sign means at least RED."
                    : triage === "YELLOW"
                      ? "Fast breathing for age, no danger sign. In the app a 60-second hand count confirms it first."
                      : triage === "GREEN"
                        ? "Normal count, no danger sign: home-care advice, recheck if worse."
                        : null}
              </p>
            </div>
          </div>

          <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-mist">
            <Info className="mt-0.5 size-4 shrink-0 text-ice" aria-hidden="true" />
            A counting aid for the WHO fast-breathing method, not a diagnosis. In the app the phone sends about 1,800 motion numbers;
            measureFn counts them by FFT and by peak counting. Tested by the team on one adult against a metronome, not on children and
            not a clinical validation. Results and limits are in the project README.
          </p>
        </Reveal>
      </div>
    </div>
  )
}

const btnPrimary =
  "inline-flex h-11 items-center gap-2 rounded-full bg-snow px-5 text-sm font-semibold text-ink-900 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none disabled:opacity-50"
const btnGhost =
  "inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-snow ring-1 ring-white/15 transition hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"

function Overlay({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink-950/55 p-6 backdrop-blur-[2px]">{children}</div>
}

function SignalQuality({ phase, shaky }: { phase: Phase; shaky: boolean }) {
  if (phase !== "recording") return <span>Signal: —</span>
  return shaky ? (
    <span className="flex items-center gap-1 font-semibold text-amber">
      <Vibrate className="size-3.5" aria-hidden="true" /> Phone moving
    </span>
  ) : (
    <span className="flex items-center gap-1 font-semibold text-[#7fe0d4]">
      <CircleCheck className="size-3.5" aria-hidden="true" /> Steady
    </span>
  )
}

function Wave({ data, progress }: { data: number[]; progress: number }) {
  const shown = Math.max(1, Math.floor(data.length * progress))
  const w = N
  const h = 80
  const scale = 12
  const pts = data
    .slice(0, shown)
    .map((v, i) => `${i},${(h / 2 - v * scale).toFixed(1)}`)
    .join(" ")
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="mt-2 h-20 w-full" aria-hidden="true">
      <line x1={0} x2={w} y1={h / 2} y2={h / 2} stroke="#22304d" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {progress > 0 && (
        <polyline points={pts} fill="none" stroke="var(--color-ice)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      )}
    </svg>
  )
}
