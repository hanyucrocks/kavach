import { Camera, CameraOff, ChevronDown, CircleCheck, Hand, Info, Play, RotateCcw, ShieldCheck, TriangleAlert, Vibrate, type LucideIcon } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"

import { KavachMark } from "@/components/KavachMark"
import { TriageBadge } from "@/components/TriageBadge"
import type { Triage } from "@/lib/api-types"
import { cn } from "@/lib/utils"

import { BREATH_CHECKS, BREATH_STEPS, CHILD_DANGER_SIGNS, CHILD_FAST_BPM } from "../data/content"
import { useReducedMotion } from "../hooks"
import { BreathRoom } from "./BreathRoom"
import { BreathWave, COUNT_MS, type WaveLook } from "./BreathWave"
import { Container, DemoTag, StatusChip } from "./ui"

type Phase = "idle" | "consent" | "recording" | "processing" | "result" | "refused" | "hand"

/** 60 seconds of breathing, played back in this many real seconds. */
const PLAY_S = 9
const HZ = 8
const N = 60 * HZ
/** A reading shaken at any point before this much of the minute is refused. */
const LAST_SHAKE = 0.97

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
    drift += shaky ? (rnd() - 0.5) * 0.8 : (rnd() - 0.5) * 0.04
    drift *= shaky ? 0.93 : 0.9
    const jolt = shaky && rnd() < 0.05 ? (rnd() - 0.5) * 3.2 : 0
    const depth = shaky ? 0.7 : 0.88 + 0.12 * Math.sin(t * 0.7 + seed)
    return Math.sin(2 * Math.PI * f * t) * depth + (rnd() - 0.5) * (shaky ? 0.9 : 0.1) + drift + jolt
  })
}

function triageFor(count: number | null, signs: Set<string>): Triage | null {
  if (signs.size > 0) return "RED"
  if (count === null) return null
  return count >= CHILD_FAST_BPM ? "YELLOW" : "GREEN"
}

export function BreathCountShowcase() {
  const reduced = useReducedMotion()
  const [rate, setRate] = useState(34)
  const [phase, setPhase] = useState<Phase>("idle")
  /** The point in the minute, 0 to 1, where the phone started to shake. */
  const [shakenAt, setShakenAt] = useState<number | null>(null)
  /** She asked to see a shaky reading before the family had been asked. */
  const [shakeNext, setShakeNext] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [secs, setSecs] = useState(0)
  const [refusals, setRefusals] = useState(0)
  const [signs, setSigns] = useState<Set<string>>(new Set())
  const [count, setCount] = useState<number | null>(null)
  const progress = useRef(0)
  /** Which reading this is, so each one has its own wave and keeps it after it's refused. */
  const [take, setTake] = useState(1)

  const section = useRef<HTMLElement>(null)
  const closeUp = useRef<HTMLDivElement>(null)
  const phone = useRef<HTMLCanvasElement>(null)

  const wave = useMemo(() => {
    const steady = samples(rate, false, take)
    if (shakenAt === null) return steady
    const shaken = samples(rate, true, take)
    return steady.map((v, i) => (i / N < shakenAt ? v : shaken[i]))
  }, [rate, shakenAt, take])

  useEffect(() => {
    if (phase !== "recording") return
    const start = performance.now()
    const length = (reduced ? 3 : PLAY_S) * 1000
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / length))
      progress.current = p
      setSecs(Math.round(p * 60))
      if (p < 1) raf = requestAnimationFrame(step)
      else setPhase("processing")
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [phase, reduced])

  useEffect(() => {
    if (phase !== "processing") return
    const t = setTimeout(
      () => {
        if (shakenAt !== null) {
          setRefusals((r) => r + 1)
          setPhase("refused")
        } else {
          setCount(rate)
          setPhase("result")
        }
      },
      shakenAt !== null ? 900 : COUNT_MS + 250,
    )
    return () => clearTimeout(t)
  }, [phase, shakenAt, rate])

  const record = (shaky: boolean) => {
    progress.current = 0
    setSecs(0)
    setCount(null)
    setTake((t) => t + 1)
    setShakenAt(shaky ? 0.12 : null)
    setPhase("recording")
  }
  const start = (shaky: boolean) => {
    if (phase === "result" || phase === "hand") setRefusals(0)
    if (agreed) return record(shaky)
    setShakeNext(shaky)
    setPhase("consent")
  }
  const agree = () => {
    setAgreed(true)
    record(shakeNext)
  }
  const shakeNow = () => setShakenAt((at) => at ?? Math.min(LAST_SHAKE, progress.current))
  const handCount = () => {
    setCount(rate)
    setPhase("hand")
  }
  const changeRate = useCallback((next: number) => {
    setRate(next)
    setCount(null)
    setPhase((p) => (p === "result" || p === "hand" || p === "refused" ? "idle" : p))
    setShakenAt(null)
    setRefusals(0)
  }, [])
  const toggleSign = (s: string) =>
    setSigns((prev) => {
      const next = new Set(prev)
      if (next.has(s)) next.delete(s)
      else next.add(s)
      return next
    })

  const busy = phase === "recording" || phase === "processing"
  const shaking = phase === "recording" && shakenAt !== null && secs / 60 >= shakenAt - 0.02
  const triage = triageFor(count, signs)
  /** How many of the four steps have been reached, and which one is going on. */
  const step = { idle: -1, consent: 0, recording: secs < 5 ? 1 : 2, processing: 3, result: 4, refused: 3, hand: 4 }[phase]
  const look: WaveLook = phase === "recording" ? "reading" : phase === "processing" ? (shakenAt === null ? "counting" : "refused") : phase === "result" ? "counted" : phase === "refused" ? "refused" : "resting"

  const said = {
    idle: "",
    consent: "The phone asks: may I use the camera to count the child's breathing for one minute? No video is sent.",
    recording: shaking ? "The phone is moving." : "Reading. Hold still.",
    processing: "Checking the reading.",
    result: `${count} breaths a minute. The two counts agree.`,
    hand: `${count} breaths a minute, counted by hand.`,
    refused: `No number this time. The phone was moving. ${refusals} of 2 tries used.`,
  }[phase]

  return (
    <section id="breath" ref={section} aria-labelledby="breath-title" className="relative isolate -scroll-mt-24 overflow-clip bg-night text-snow">
      {/* The room stays put while the words scroll over it. */}
      <div className="absolute inset-0 -z-10">
        <div className="sticky top-0 h-svh min-h-[40rem] overflow-hidden">
          <BreathRoom
            section={section}
            closeUp={closeUp}
            phone={phone}
            rate={rate}
            mood={signs.size > 0 ? "danger" : phase === "refused" ? "dim" : phase === "result" || phase === "hand" ? "good" : "calm"}
            cameraOn={busy}
            shaking={shaking}
          />
        </div>
      </div>

      {/* ------------------------------------------------ the count */}
      <div className="relative flex min-h-svh flex-col">
        <div aria-hidden="true" className="room-melt pointer-events-none absolute inset-x-0 top-0 -z-10 h-[37rem] lg:h-[30rem]" />
        <Container className="pt-[6.9rem] text-center">
          <div className="mb-3 flex justify-center gap-2">
            <StatusChip status="built" tone="dark" className="bg-night/70" />
            <DemoTag tone="dark" className="bg-night/70">
              Simulation
            </DemoTag>
          </div>
          <h2 id="breath-title" className="display on-scene text-[2.5rem] text-balance sm:text-5xl lg:text-[3.5rem]">
            The phone's camera counts the breaths
          </h2>
          <p className="on-scene mx-auto mt-2 max-w-[40rem] text-base text-balance text-[#e3ebf8]">
            WHO uses fast breathing as a sign of pneumonia in young children, and it's hard to count by eye. When a reading is too shaky to
            trust, Kavach shows no number.
          </p>
        </Container>

        {/* One sentence for each change, so a screen reader isn't read the clock. */}
        <p aria-live="polite" className="sr-only">
          {said}
        </p>

        <div className="relative mt-5">
          <BreathWave look={look} rate={rate} data={wave} progress={progress} className="absolute inset-x-0 top-[11.2rem] z-20 h-32 lg:top-[14.9rem] lg:h-36" />

          <div className={cn("relative z-10 mx-auto w-[12.5rem] lg:w-[13.5rem]", shaking && "motion-safe:animate-shake")}>
            <Phone canvas={phone} phase={phase} secs={secs} shaking={shaking} count={count} refusals={refusals} />
          </div>

          <div
            className="on-scene absolute top-0 left-[calc(50%+9.5rem)] z-10 hidden h-[13.5rem] w-[23rem] flex-col justify-center lg:flex"
          >
            <Outcome phase={phase} count={count} refusals={refusals} shaky={shakenAt !== null} />
          </div>
        </div>

        <div className="relative z-10 mx-auto mt-5 flex w-full max-w-5xl flex-col items-center gap-x-6 gap-y-4 px-5 lg:flex-row lg:justify-center">
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
            {phase === "consent" ? (
              <Action icon={ShieldCheck} onClick={agree} main>
                The family agrees
              </Action>
            ) : phase === "refused" && refusals >= 2 ? (
              <Action icon={Hand} onClick={handCount} main>
                Count by hand instead
              </Action>
            ) : phase === "refused" ? (
              <Action icon={RotateCcw} onClick={() => record(false)} main>
                Try again, hold still
              </Action>
            ) : phase === "result" || phase === "hand" ? (
              <Action icon={RotateCcw} onClick={() => start(false)} main>
                Take another reading
              </Action>
            ) : (
              <Action icon={Play} onClick={() => start(false)} main disabled={busy}>
                {busy ? "Reading…" : "Start a reading"}
              </Action>
            )}
            {!(phase === "refused" && refusals >= 2) && (
              <Action
                icon={Vibrate}
                onClick={() => (phase === "recording" ? shakeNow() : start(true))}
                disabled={phase === "processing" || phase === "consent" || (phase === "recording" && shakenAt !== null)}
              >
                Shake the phone
              </Action>
            )}
          </div>
          <label className="flex h-12 items-center gap-3 rounded-full bg-night/70 px-5 text-sm text-snow ring-1 ring-white/15">
            <span className="whitespace-nowrap">Child breathes slower</span>
            <input
              type="range"
              min={20}
              max={60}
              value={rate}
              disabled={busy}
              aria-label="How fast the child breathes in this simulation"
              aria-valuetext={`${rate} breaths a minute`}
              onChange={(e) => changeRate(Number(e.target.value))}
              className="w-28 disabled:opacity-50 sm:w-32"
            />
            <span>faster</span>
          </label>
        </div>

        <div className="relative mt-10 flex-1 pt-12 pb-16 sm:pb-20">
          <div aria-hidden="true" className="room-dusk pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black_78%,transparent)]" />
          <Container>
            <Steps at={step} />
          </Container>
        </div>
      </div>

      {/* ------------------------------------------------ the danger signs */}
      <div ref={closeUp} className="relative flex min-h-svh items-end pt-[43svh] pb-12 lg:items-center lg:py-28">
        <div
          aria-hidden="true"
          className="signs-sheet pointer-events-none absolute inset-x-0 top-0 -bottom-28 -z-10"
        />
        <Container>
          <div className="lg:ml-auto lg:w-[31rem]">
            <h3 className="display text-[2.4rem] text-balance sm:text-5xl">A danger sign always wins</h3>
            <p className="mt-3 text-base text-pretty text-[#dbe5f6]">
              Whatever the count says, any one of these makes the visit urgent. Tick what the ASHA sees, and watch the lamp.
            </p>
            <fieldset className="mt-6">
              <legend className="text-sm text-[#dbe5f6]">
                For a child aged 1 to 5, where WHO calls {CHILD_FAST_BPM} or more breaths a minute fast
              </legend>
              <div className="mt-3 divide-y divide-white/12 border-y border-white/12">
                {CHILD_DANGER_SIGNS.map((s) => (
                  <label
                    key={s}
                    className="flex min-h-15 cursor-pointer items-center gap-4 rounded-lg px-2 text-lg font-semibold text-snow transition-colors hover:bg-white/[0.05] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ice has-[:checked]:text-[#ffb3bd]"
                  >
                    <input type="checkbox" checked={signs.has(s)} onChange={() => toggleSign(s)} className="size-6 shrink-0 accent-[#e5475a]" />
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
            <div aria-live="polite" className="mt-6 flex min-h-[7rem] flex-col items-start gap-3">
              {triage && <TriageBadge triage={triage} size="lg" />}
              <p className="text-base text-pretty text-[#dbe5f6]">
                {triage === "RED" && count !== null && count < CHILD_FAST_BPM
                  ? `A count of ${count} looks normal, but a danger sign always wins.`
                  : triage === "RED"
                    ? "Any danger sign means at least Red."
                    : triage === "YELLOW"
                      ? "Fast breathing for this age, and no danger sign. In the app, she confirms it with a 60-second hand count first."
                      : triage === "GREEN"
                        ? "Normal count and no danger sign. Advice for care at home, and a recheck if the child gets worse."
                        : "Take a reading or tick a sign to see the result."}
              </p>
            </div>
          </div>
        </Container>
      </div>

      {/* ------------------------------------------------ what it is, and what it isn't */}
      <div className="notes-ground relative pt-24 pb-32 sm:pb-40">
        <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <details className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 border-b border-white/15 pb-3 font-display text-xl font-semibold text-snow focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              How the check works
              <ChevronDown className="size-5 text-ice transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="mt-4 space-y-3 text-base text-pretty text-[#c9d6ee]">
              {BREATH_CHECKS.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </details>
          <div className="flex items-start gap-3 text-base text-pretty text-[#c9d6ee]">
            <Info className="mt-1 size-5 shrink-0 text-ice" aria-hidden="true" />
            <p>
              <span className="font-semibold text-snow">This is a counting aid, not a diagnosis.</span> We've tested it on one adult against a
              metronome. It hasn't been tested on children or validated in a clinic. The results and limits are in the project README.
            </p>
          </div>
        </Container>
        {/* Back out into the snow, which is the next section's ground. */}
        <svg aria-hidden="true" viewBox="0 0 1440 90" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-14 w-full text-background sm:h-20">
          <path d="M0 58C170 20 330 12 520 36s330 40 520 12 290-34 400-6v48H0Z" fill="#cbd9ef" />
          <path d="M0 74c190-34 400-38 610-16s380 22 530 2 220-18 300-4v34H0Z" fill="currentColor" />
        </svg>
      </div>
    </section>
  )
}

const focus = "focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"

/** Off, it stays focusable, so someone on a keyboard keeps their place through a reading. */
function Action({ icon: Icon, main, children, onClick, disabled }: { icon: LucideIcon; main?: boolean; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className={cn(
        "inline-flex h-12 items-center gap-2 rounded-full px-4 text-base font-semibold whitespace-nowrap transition-colors aria-disabled:cursor-default sm:px-6",
        main ? "bg-snow text-ink-900 hover:bg-white aria-disabled:bg-[#b7c3d8]" : "bg-night/70 text-snow ring-1 ring-ice/45 hover:bg-night aria-disabled:text-mist aria-disabled:ring-white/15",
        focus,
      )}
    >
      <Icon className="size-4.5" aria-hidden="true" />
      {children}
    </button>
  )
}

/** The phone in the ASHA's hand. Its camera is off until the family agrees, and off again after the minute. */
function Phone({
  canvas,
  phase,
  secs,
  shaking,
  count,
  refusals,
}: {
  canvas: RefObject<HTMLCanvasElement | null>
  phase: Phase
  secs: number
  shaking: boolean
  count: number | null
  refusals: number
}) {
  const open = phase === "recording" || phase === "processing"
  return (
    <div className="relative rounded-[2.2rem] bg-[#070b18] p-2 shadow-[0_30px_70px_-12px_rgb(4_6_18/0.85),0_0_0_1.5px_rgb(160_180_220/0.35)]">
      <div className="relative h-[20.5rem] overflow-hidden lg:h-[25.5rem] rounded-[1.75rem] bg-[linear-gradient(180deg,#16244a,#0b1330)]">
        {open && <div aria-hidden="true" className="phone-still absolute inset-0" />}
        <canvas ref={canvas} aria-hidden="true" className={cn("absolute inset-0 size-full transition-opacity duration-500", open ? "opacity-100" : "opacity-0")} />

        <p
          className={cn(
            "absolute top-3 left-1/2 z-10 flex h-7 -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink-950/75 px-2.5 text-sm font-semibold whitespace-nowrap tabular-nums",
            !open && "text-[#c9d6ee]",
          )}
        >
          {open ? (
            <>
              <span aria-hidden="true" className="size-2.5 rounded-full bg-[#ff4d63] motion-safe:animate-pulse" />
              0:{String(Math.min(secs, 59)).padStart(2, "0")} of 1:00, sped up
            </>
          ) : (
            <>
              <CameraOff className="size-4" aria-hidden="true" />
              Camera off
            </>
          )}
        </p>

        {open ? (
          <div aria-hidden="true" className={cn("absolute inset-0 text-sm font-semibold", shaking ? "text-[#ffc56b]" : "text-[#d5f5fd]")}>
            <Box className="top-[42%] left-[32%] h-[23%] w-[56%]" label="Tummy" />
            <Box className="top-[25%] left-[62%] h-[9%] w-[29%]" label="Still" />
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink-950/95 via-ink-950/75 to-transparent px-4 pt-16 pb-4 text-center text-snow">
              <p className={cn(shaking && "text-[#ffc56b]")}>{phase === "processing" ? "Counting twice…" : shaking ? "The phone is moving" : "Hold still"}</p>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center px-4 pt-14 text-center lg:px-5 lg:pt-16">
            {phase === "consent" ? (
              <>
                <Camera className="size-9 text-ice" aria-hidden="true" />
                <p className="mt-3 text-sm leading-snug font-semibold text-snow lg:text-base lg:leading-snug">
                  “May I use the camera to count the child's breathing for one minute? No video is sent.”
                </p>
              </>
            ) : phase === "result" || phase === "hand" ? (
              <>
                <CircleCheck className="size-12 text-[#7fe0d4] max-lg:hidden" aria-hidden="true" />
                <p className="mt-4 font-display text-xl leading-tight font-semibold text-snow max-lg:hidden">{phase === "hand" ? "Hand count saved" : "Reading done"}</p>
                {/* On a narrow screen the answer is on the phone itself. */}
                <div className="pt-3 motion-safe:animate-rise lg:hidden">
                  <p className="numeral text-[6rem] leading-[0.8] text-snow">{count}</p>
                  <p className="mt-2 font-display text-lg leading-tight font-semibold text-snow">breaths a minute</p>
                </div>
                {/* Below the wave, which crosses the phone here. */}
                <p className="absolute inset-x-2 bottom-3 text-xs text-balance text-[#c9d6ee] lg:hidden">
                  {phase === "hand" ? "Counted by hand" : `Both counts agree: ${count} and ${(count ?? 0) + 1}`}
                </p>
              </>
            ) : phase === "refused" ? (
              <>
                <TriangleAlert className="size-12 text-[#ffc56b] max-lg:size-8" aria-hidden="true" />
                <p className="mt-4 font-display text-xl leading-tight font-semibold text-snow max-lg:hidden">The phone moved</p>
                <div className="lg:hidden">
                  <p className="mt-2 font-display text-xl leading-tight font-semibold text-[#ffd79b]">No number this time</p>
                  <p className="mt-1.5 text-xs text-snow">{refusals < 2 ? "The phone moved. Hold it still." : "Two tries used, so she counts by hand."}</p>
                </div>
              </>
            ) : (
              <>
                <KavachMark className="size-14" />
                <p className="mt-4 font-display text-2xl leading-tight font-semibold text-snow">Breath count</p>
                <p className="mt-1 text-sm text-[#c9d6ee]">Ask the family first</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** Where the phone is looking: four corners and a name. */
function Box({ label, className }: { label: string; className: string }) {
  return (
    <div className={cn("absolute", className)}>
      {["top-0 left-0 border-t-3 border-l-3 rounded-tl-lg", "top-0 right-0 border-t-3 border-r-3 rounded-tr-lg", "bottom-0 left-0 border-b-3 border-l-3 rounded-bl-lg", "right-0 bottom-0 border-r-3 border-b-3 rounded-br-lg"].map(
        (c) => (
          <span key={c} className={cn("absolute size-5 border-current drop-shadow-[0_0_3px_rgb(0_0_0/0.8)]", c)} />
        ),
      )}
      <span className="absolute -top-7 left-0 rounded-md bg-ink-950/92 px-1.5 leading-6">{label}</span>
    </div>
  )
}

function Outcome({ phase, count, refusals, shaky }: { phase: Phase; count: number | null; refusals: number; shaky: boolean }) {
  if ((phase === "result" || phase === "hand") && count !== null)
    return (
      <div className="result-dusk relative motion-safe:animate-rise">
        <p className="numeral text-[8.75rem] leading-[0.82] text-snow">{count}</p>
        <p className="mt-3 font-display text-2xl font-semibold">breaths a minute</p>
        <p className="mt-1 text-base text-[#e3ebf8]">
          {phase === "hand" ? "Counted by hand for 60 seconds." : `The two counts agree: ${count} and ${count + 1}.`}
        </p>
      </div>
    )
  if (phase === "refused")
    return (
      <div className="result-dusk relative motion-safe:animate-rise">
        <p className="display text-[2.75rem] whitespace-nowrap text-[#ffd79b]">No number this time</p>
        <p className="mt-3 text-base text-pretty text-snow">
          The phone was moving. {refusals < 2 ? "Rest your elbow and hold it still." : "That's two tries, so she counts by hand."}
        </p>
        <p className="mt-1 text-base text-[#e3ebf8]">{refusals} of 2 tries used</p>
      </div>
    )
  if (phase === "processing")
    return <p className="font-display text-2xl font-semibold text-balance">{shaky ? "Checking the reading…" : "Counting twice, to compare the two…"}</p>
  return null
}

/** The four steps, on the same lamp wire as the menu. Each lamp lights as the reading gets there. */
function Steps({ at }: { at: number }) {
  const hang = (t: number) => 10 + 4 * 22 * t * (1 - t)
  return (
    <div className="relative">
      <svg aria-hidden="true" viewBox="0 0 100 60" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[60px] w-full lg:block">
        <path d="M0 10 Q50 54 100 10" fill="none" stroke="#c9a56f" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {BREATH_STEPS.map((s, i) => (
          <li
            key={s.title}
            data-lit={i <= at}
            aria-current={i === at ? "step" : undefined}
            className="relative pl-7 lg:pt-14 lg:pl-0 lg:text-center"
          >
            <span aria-hidden="true" className="lamp absolute top-2 left-0 lg:hidden" />
            <span aria-hidden="true" className="lamp absolute left-1/2 hidden -translate-1/2 lg:block" style={{ top: hang((i + 0.5) / 4) }} />
            <p className={cn("font-display text-xl font-semibold transition-colors", i <= at ? "text-[#ffdca6]" : "text-snow")}>{s.title}</p>
            <p className="mt-1 text-sm text-balance text-[#c9d6ee]">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
