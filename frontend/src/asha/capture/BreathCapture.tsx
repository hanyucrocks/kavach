import {
  Activity,
  CircleCheck,
  Flashlight,
  Hand,
  Loader2,
  Play,
  Pointer,
  RotateCcw,
  TriangleAlert,
  WifiOff,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { AgeGroup, MeasureRequest, MeasureResponse, RefusalReason } from "@/lib/api-types"
import { cn } from "@/lib/utils"

import { postMeasure } from "./api.ts"
import { FrameGrabber, onEachFrame, openCamera, setTorch, stopCamera, torchSupported } from "./camera.ts"
import { ConsentStep } from "./ConsentStep.tsx"
import { COPY, COPY_N, PREFLIGHT_HELP, REFUSAL_HELP, TOO_DARK_NO_TORCH, type Line } from "./copy.ts"
import { LiveWave } from "./LiveWave.tsx"
import { finishSignal, rowProfile, toRequest, Tracker, TRIM_START_S, type Box } from "./motion.ts"
import { ALGO_VERSION, type CaptureOutcome } from "./outcome.ts"
import {
  backgroundCandidates,
  boxStats,
  isShaking,
  pickBackground,
  preflightIssue,
  tummyBoxAt,
  type PreflightIssue,
} from "./preflight.ts"
import { Ring } from "./Ring.tsx"
import { Say, SayButton } from "./Say.tsx"
import { TapCounter } from "./TapCounter.tsx"
import { useWakeLock } from "./wake-lock.ts"

export const COUNT_SECONDS = 60
const NOMINAL_FPS = 30
const TAP_OFFER_AFTER = 2 // refusals before counting by hand is offered (plan v2 section 6)
const AIM_EVERY = 6 // check the picture every 6th frame while aiming
// The longest hole in the frames a reading survives. Cut from set 1's 8 accepted readings, a 2 s hole
// moves no count by more than 1/min; at 3 s one of them is refused, and blamed on the patient.
const MAX_GAP_MS = 2000

type Phase =
  | { kind: "consent" }
  | { kind: "aim" }
  | { kind: "recording" }
  | { kind: "counting" }
  | { kind: "refused"; reason: RefusalReason }
  | { kind: "interrupted" }
  | { kind: "unreachable"; offline: boolean }
  | { kind: "no_camera" }
  | { kind: "tap" }
  | { kind: "done"; outcome: CaptureOutcome }

interface Recording {
  times: number[]
  tum: number[]
  bg: number[]
  tummyTracker: Tracker | null
  bgTracker: Tracker | null
  wall0: number
  /** When the last frame arrived (performance.now()), to notice a call or a sleeping screen. */
  lastFrame: number
}

export interface BreathCaptureProps {
  personId: string
  ageGroup: AgeGroup
  /** Called once with the reading, from the camera or by hand. */
  onDone: (outcome: CaptureOutcome) => void
  /** Sends the reading to the counter. Defaults to POST {VITE_API_URL}/measure. */
  measure?: (req: MeasureRequest) => Promise<MeasureResponse>
  /** Sees each request body as it is sent (numbers only), for the dev harness. */
  onRequest?: (req: MeasureRequest) => void
}

/**
 * The camera breath count, end to end on the phone (plan v2 section 6): consent, aiming with
 * a light and texture check, 60 s of motion with a live wave, then POST /measure. A refusal
 * comes back as a plain instruction; after two, or with no camera or no internet, the ASHA
 * counts by hand. The video never leaves the phone and is never stored: only numbers do.
 */
export function BreathCapture({ personId, ageGroup, onDone, measure, onRequest }: BreathCaptureProps) {
  const [phase, setPhase] = useState<Phase>({ kind: "consent" })
  const [cameraReady, setCameraReady] = useState(false)
  const [frame, setFrame] = useState<{ w: number; h: number } | null>(null)
  const [tummy, setTummy] = useState<Box | null>(null)
  const [bg, setBg] = useState<Box | null>(null)
  const [issue, setIssue] = useState<PreflightIssue | null>(null)
  const [shaking, setShaking] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [measuredFps, setMeasuredFps] = useState(NOMINAL_FPS)
  const [hasTorch, setHasTorch] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [refusalCount, setRefusalCount] = useState(0)

  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const grabberRef = useRef<FrameGrabber | null>(null)
  const phaseRef = useRef<Phase>(phase)
  const tummyRef = useRef<Box | null>(null)
  const bgRef = useRef<Box | null>(null)
  const frameNo = useRef(0)
  const rec = useRef<Recording | null>(null)
  const wave = useRef<number[]>([])
  const consentAt = useRef<string | undefined>(undefined)
  const refusals = useRef<RefusalReason[]>([])
  const frameHandler = useRef<(t: number) => void>(() => {})

  const go = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  const cameraOn = phase.kind === "aim" || phase.kind === "recording"
  useWakeLock(cameraOn)

  // Each step starts at the top of the screen: the module opens low on the Measure page, where
  // the picture and its Start button would sit under the EMERGENCY bar. Aiming and recording are
  // one view, so starting the count doesn't move the picture.
  const view = cameraOn ? "camera" : phase.kind
  useEffect(() => {
    if (view === "done") return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    rootRef.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" })
  }, [view])

  // A call, another app or a sleeping screen stops the frames. Say so at once, instead of sending
  // half a reading that the gate would refuse as "the patient moved". It isn't a refusal, so it
  // doesn't use up a try.
  const recordingNow = phase.kind === "recording"
  useEffect(() => {
    if (!recordingNow) return
    const id = window.setInterval(() => {
      if (rec.current && performance.now() - rec.current.lastFrame > MAX_GAP_MS) go({ kind: "interrupted" })
    }, 500)
    return () => window.clearInterval(id)
  }, [recordingNow, go])

  // The camera is on only while aiming and recording, and off the moment counting ends.
  useEffect(() => {
    if (!cameraOn) return
    const video = videoRef.current
    if (!video) return
    let cancelled = false
    let stopLoop: (() => void) | null = null
    openCamera(video)
      .then((stream) => {
        if (cancelled) {
          stopCamera(stream)
          return
        }
        streamRef.current = stream
        const grabber = new FrameGrabber(video)
        grabberRef.current = grabber
        setFrame({ w: grabber.width, h: grabber.height })
        setHasTorch(torchSupported(stream))
        setCameraReady(true)
        stopLoop = onEachFrame(video, (t) => frameHandler.current(t))
      })
      .catch(() => {
        if (!cancelled) go({ kind: "no_camera" })
      })
    return () => {
      cancelled = true
      stopLoop?.()
      stopCamera(streamRef.current)
      streamRef.current = null
      grabberRef.current = null
      video.srcObject = null
      setCameraReady(false)
      setTorchOn(false)
    }
  }, [cameraOn, go])

  const finish = () => {
    const r = rec.current
    navigator.vibrate?.(200) // the minute is over: she can lower the phone without looking
    go({ kind: "counting" })
    if (!r) return
    let req: MeasureRequest
    try {
      req = toRequest(personId, ageGroup, finishSignal(r.times, r.tum, r.bg, NOMINAL_FPS))
    } catch {
      refused("weak_signal")
      return
    }
    onRequest?.(req)
    const send = measure ?? ((q: MeasureRequest) => postMeasure(q))
    send(req)
      .then((res) => {
        if (!res.ok) {
          refused(res.reason)
          return
        }
        const outcome: CaptureOutcome = {
          method: "camera",
          breathsPerMin: res.breathsPerMin,
          confidence: res.confidence,
          estimates: res.estimates,
          consentAt: consentAt.current,
          quality: "PASS",
          refusals: [...refusals.current],
          verification: "UNVERIFIED",
          algoVersion: ALGO_VERSION,
        }
        go({ kind: "done", outcome })
        onDone(outcome)
      })
      .catch(() => go({ kind: "unreachable", offline: !navigator.onLine }))
  }

  const refused = (reason: RefusalReason) => {
    refusals.current.push(reason)
    setRefusalCount(refusals.current.length)
    go({ kind: "refused", reason })
  }

  const handleFrame = (t: number) => {
    const g = grabberRef.current
    const p = phaseRef.current
    if (!g) return

    if (p.kind === "aim") {
      const box = tummyRef.current
      if (!box || ++frameNo.current % AIM_EVERY !== 0) return
      g.draw()
      const tStats = boxStats(g.crop(box), box.w, box.h)
      const candidates = backgroundCandidates(g.width, g.height, box)
      const stats = candidates.map((b) => boxStats(g.crop(b), b.w, b.h))
      const i = pickBackground(candidates, stats, box)
      if (!sameBox(candidates[i], bgRef.current)) {
        bgRef.current = candidates[i]
        setBg(candidates[i])
      }
      setIssue(preflightIssue(tStats, stats[i]))
      return
    }

    if (p.kind === "recording" && rec.current && tummyRef.current && bgRef.current) {
      const r = rec.current
      const nowMs = performance.now()
      if (nowMs - r.lastFrame > MAX_GAP_MS) {
        go({ kind: "interrupted" })
        return
      }
      r.lastFrame = nowMs
      const tb = tummyRef.current
      const bb = bgRef.current
      g.draw()
      const pt = rowProfile(g.crop(tb), tb.w, tb.h)
      const pb = rowProfile(g.crop(bb), bb.w, bb.h)
      r.tummyTracker ??= new Tracker(pt)
      r.bgTracker ??= new Tracker(pb)
      const yt = r.tummyTracker.update(pt)
      const yb = r.bgTracker.update(pb)
      r.times.push(t)
      r.tum.push(yt)
      r.bg.push(yb)
      wave.current.push(yt - yb)
      if (wave.current.length > 1200) wave.current = wave.current.slice(-600)

      const seconds = (nowMs - r.wall0) / 1000
      setElapsed(Math.floor(seconds))
      if (r.times.length > 30) setMeasuredFps(Math.round((r.times.length - 1) / (t - r.times[0])))
      setShaking(seconds > TRIM_START_S && isShaking(r.bg))
      if (seconds >= TRIM_START_S + COUNT_SECONDS) finish()
    }
  }

  useEffect(() => {
    frameHandler.current = handleFrame
  })

  const placeTummy = (e: PointerEvent<HTMLDivElement>) => {
    if (phase.kind !== "aim" || !frame) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * frame.w
    const y = ((e.clientY - rect.top) / rect.height) * frame.h
    const box = tummyBoxAt(x, y, frame.w, frame.h)
    tummyRef.current = box
    bgRef.current = null
    setTummy(box)
    setBg(null)
    setIssue(null)
  }

  const startRecording = () => {
    const wall0 = performance.now()
    rec.current = { times: [], tum: [], bg: [], tummyTracker: null, bgTracker: null, wall0, lastFrame: wall0 }
    wave.current = []
    setElapsed(0)
    setShaking(false)
    go({ kind: "recording" })
  }

  const toggleTorch = () => {
    const next = !torchOn
    setTorch(streamRef.current, next)
      .then(() => setTorchOn(next))
      .catch(() => setHasTorch(false))
  }

  const finishByHand = (count: number) => {
    const outcome: CaptureOutcome = {
      method: "tap",
      breathsPerMin: count,
      quality: refusals.current.length > 0 ? "REFUSED" : "NOT_USED",
      refusals: [...refusals.current],
      verification: "MANUAL",
    }
    go({ kind: "done", outcome })
    onDone(outcome)
  }

  const recording = recordingNow
  const leadIn = recording && elapsed < TRIM_START_S
  const secondsLeft = Math.max(0, Math.ceil(TRIM_START_S + COUNT_SECONDS - elapsed))
  const canStart = cameraReady && tummy !== null && bg !== null
  const shown = Math.min(COUNT_SECONDS, secondsLeft)
  const ready = phase.kind === "aim" && canStart && issue === null
  const retryCard = phase.kind === "refused" || phase.kind === "interrupted"
  const issueHelp = issue === "too_dark" && !hasTorch ? TOO_DARK_NO_TORCH : issue && PREFLIGHT_HELP[issue]

  // Screen readers hear each step and two reminders, not every second.
  const status: Line | null = recording
    ? leadIn
      ? COPY.holdStill
      : shaking
        ? COPY.shaking
        : shown <= 10
          ? COPY_N.secondsLeft(10)
          : shown <= 30
            ? COPY_N.secondsLeft(30)
            : COPY.countStarted
    : phase.kind === "counting"
      ? COPY.counting
      : phase.kind === "done"
        ? COPY_N.perMin(phase.outcome.breathsPerMin)
        : null

  return (
    <div ref={rootRef} className="scroll-mt-3 space-y-3">
      <p role="status" className="sr-only">
        {status && <Say line={status} />}
      </p>

      {phase.kind === "consent" && (
        <ConsentStep
          onAgree={(at) => {
            consentAt.current = at
            go({ kind: "aim" })
          }}
          onDecline={() => go({ kind: "tap" })}
        />
      )}

      {cameraOn && (
        <Card className="gap-0 overflow-hidden rounded-2xl bg-navy-deep py-0 text-frost">
          <div
            className="relative mx-auto touch-none select-none"
            style={{
              aspectRatio: frame ? `${frame.w} / ${frame.h}` : "3 / 4",
              width: frame ? `min(100%, calc(58dvh * ${frame.w} / ${frame.h}))` : "100%",
            }}
            onPointerDown={placeTummy}
          >
            <video ref={videoRef} className="absolute inset-0 size-full object-fill" playsInline muted autoPlay />

            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm">
                <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <Say line={COPY.opening} stacked className="text-center" />
              </div>
            )}

            {cameraReady && (
              <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-xs text-white">
                <span className="size-2 rounded-full bg-triage-red motion-safe:animate-pulse" aria-hidden="true" />
                <span className="hindi">{COPY.indicator.hi}</span>
                <span className="sr-only">{COPY.indicator.en}</span>
              </div>
            )}

            {/* Until the tummy is placed: the picture is the thing to tap. */}
            {cameraReady && phase.kind === "aim" && !tummy && (
              <span
                className="pointer-events-none absolute top-1/2 left-1/2 grid size-16 -translate-1/2 place-items-center rounded-full border-2 border-dashed border-white/90 bg-black/35 text-white motion-safe:animate-pulse"
                aria-hidden="true"
              >
                <Pointer className="size-7" />
              </span>
            )}

            {frame && tummy && (
              <BoxOutline
                box={tummy}
                frame={frame}
                label={COPY.tummyBox}
                className="border-2 border-ember"
                tagClassName="top-1 left-1 bg-ember text-navy-deep"
              />
            )}
            {frame && bg && (
              <BoxOutline
                box={bg}
                frame={frame}
                label={COPY.stillBox}
                className="border border-dashed border-frost/80"
                tagClassName="bottom-1 left-1 bg-black/75 text-white"
              />
            )}

            {recording && (
              <span className="absolute top-3 right-3 grid size-16 place-items-center rounded-full bg-black/50 text-white" aria-hidden="true">
                <Ring
                  value={leadIn ? 0 : 1 - shown / COUNT_SECONDS}
                  thickness={9}
                  className="absolute inset-0 size-full"
                  trackClassName="stroke-white/25"
                  barClassName="stroke-ember"
                />
                <span className="relative text-xl font-bold tabular-nums">{leadIn ? "…" : shown}</span>
              </span>
            )}
          </div>

          {/* Under the picture, not on it: readable over any blanket, and nothing covers the boxes. */}
          <div className="min-h-18 space-y-1.5 bg-navy px-4 py-3 text-sm">
            {!cameraReady ? null : recording ? (
              leadIn ? (
                <Hint line={COPY.holdStill} icon={<Hand className="text-ember" />} />
              ) : shaking ? (
                <Hint line={COPY.shaking} icon={<TriangleAlert />} warn />
              ) : (
                <Hint line={COPY.waveCaption} icon={<Activity className="text-ember" />} />
              )
            ) : tummy && issueHelp ? (
              <Hint line={issueHelp} icon={<TriangleAlert />} warn />
            ) : ready ? (
              <Hint line={COPY.ready} icon={<CircleCheck className="text-triage-green-soft" />} />
            ) : (
              <Hint line={COPY.aim} icon={<Pointer className="text-ember" />} />
            )}
            {recording && <LiveWave samples={wave} fps={measuredFps} />}
          </div>
        </Card>
      )}

      {phase.kind === "aim" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <SayButton
              line={COPY.start}
              icon={<Play aria-hidden="true" />}
              className="flex-1"
              disabled={!canStart || issue !== null}
              onClick={startRecording}
            />
            {hasTorch && (
              <Button
                size="xl"
                variant={torchOn ? "default" : "outline"}
                className="h-auto min-h-14 w-16"
                onClick={toggleTorch}
                aria-pressed={torchOn}
                aria-label={COPY.torch.en}
              >
                <Flashlight aria-hidden="true" />
              </Button>
            )}
          </div>
          {canStart && issue !== null && (
            <Button size="lg" variant="ghost" className="h-12 w-full text-base" onClick={startRecording}>
              <Say line={COPY.startAnyway} />
            </Button>
          )}
        </div>
      )}

      {phase.kind === "counting" && (
        <Card className="flex-row items-center justify-center gap-3 rounded-2xl p-6">
          <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <Say line={COPY.counting} className="text-base" />
        </Card>
      )}

      {(phase.kind === "refused" ||
        phase.kind === "interrupted" ||
        phase.kind === "unreachable" ||
        phase.kind === "no_camera") && (
        <Card className="gap-3 rounded-2xl p-4">
          <div role="alert" className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full",
                retryCard ? "bg-triage-yellow text-navy-deep" : "bg-muted text-foreground",
              )}
            >
              {retryCard ? (
                <RotateCcw className="size-5" aria-hidden="true" />
              ) : (
                <WifiOff className="size-5" aria-hidden="true" />
              )}
            </span>
            <div className="space-y-1">
              {phase.kind === "refused" && refusalCount < TAP_OFFER_AFTER && (
                <p className="text-xs font-semibold tracking-wide text-muted-foreground">
                  <Say line={COPY_N.tryOf(refusalCount, TAP_OFFER_AFTER)} dim={false} />
                </p>
              )}
              <Say
                stacked
                className="text-base"
                line={
                  phase.kind === "refused"
                    ? REFUSAL_HELP[phase.reason]
                    : phase.kind === "interrupted"
                      ? COPY.interrupted
                      : phase.kind === "no_camera"
                      ? COPY.noCamera
                      : phase.offline
                        ? COPY.offline
                        : COPY.unreachable
                }
              />
            </div>
          </div>
          {phase.kind !== "no_camera" && (
            <SayButton
              line={COPY.tryAgain}
              icon={<RotateCcw aria-hidden="true" />}
              className="w-full"
              onClick={() => go({ kind: "aim" })}
            />
          )}
          {(phase.kind !== "refused" || refusalCount >= TAP_OFFER_AFTER) && (
            <SayButton
              line={COPY.byHand}
              icon={<Hand aria-hidden="true" />}
              variant={phase.kind === "no_camera" ? "default" : "outline"}
              className="w-full"
              onClick={() => go({ kind: "tap" })}
            />
          )}
        </Card>
      )}

      {phase.kind === "tap" && <TapCounter onDone={finishByHand} />}

      {phase.kind === "done" && (
        <Card className="flex-row items-center gap-4 rounded-2xl p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-triage-green-soft">
            <CircleCheck className="size-7 text-triage-green" aria-hidden="true" />
          </span>
          <div>
            <p className="text-3xl font-bold tabular-nums">
              {phase.outcome.breathsPerMin}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                <Say line={COPY.perMin} dim={false} />
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              <Say line={phase.outcome.method === "tap" ? COPY.byHand : COPY.experimental} dim={false} />
            </p>
          </div>
        </Card>
      )}

      {phase.kind !== "done" && phase.kind !== "tap" && (
        <p className="text-center text-xs text-muted-foreground">
          <Say line={COPY.experimental} dim={false} />
        </p>
      )}
    </div>
  )
}

/** One instruction in the bar under the picture; warnings in ember. */
function Hint({ line, icon, warn = false }: { line: Line; icon: ReactNode; warn?: boolean }) {
  return (
    <p className={cn("flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0", warn && "font-semibold text-ember")}>
      {icon}
      <Say line={line} stacked dim={!warn} />
    </p>
  )
}

function BoxOutline({
  box,
  frame,
  label,
  className,
  tagClassName,
}: {
  box: Box
  frame: { w: number; h: number }
  label?: Line
  className?: string
  tagClassName?: string
}) {
  return (
    <div
      className={cn("pointer-events-none absolute rounded-md", className)}
      style={{
        left: `${(box.x / frame.w) * 100}%`,
        top: `${(box.y / frame.h) * 100}%`,
        width: `${(box.w / frame.w) * 100}%`,
        height: `${(box.h / frame.h) * 100}%`,
      }}
    >
      {label && (
        <span
          className={cn("absolute rounded px-1.5 py-0.5 text-xs leading-none font-semibold whitespace-nowrap", tagClassName)}
          aria-hidden="true"
        >
          <span className="hindi">{label.hi}</span> · {label.en}
        </span>
      )}
    </div>
  )
}

function sameBox(a: Box | null, b: Box | null) {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)
}
