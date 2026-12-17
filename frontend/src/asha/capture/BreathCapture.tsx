import { CircleCheck, Flashlight, Hand, Loader2, Play, RotateCcw, TriangleAlert, WifiOff } from "lucide-react"
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { AgeGroup, MeasureRequest, MeasureResponse, RefusalReason } from "@/lib/api-types"
import { cn } from "@/lib/utils"

import { postMeasure } from "./api.ts"
import { FrameGrabber, onEachFrame, openCamera, setTorch, stopCamera, torchSupported } from "./camera.ts"
import { ConsentStep } from "./ConsentStep.tsx"
import { COPY, PREFLIGHT_HELP, REFUSAL_HELP } from "./copy.ts"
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
import { Say } from "./Say.tsx"
import { TapCounter } from "./TapCounter.tsx"

export const COUNT_SECONDS = 60
const NOMINAL_FPS = 30
const TAP_OFFER_AFTER = 2 // refusals before counting by hand is offered (plan v2 section 6)
const AIM_EVERY = 6 // check the picture every 6th frame while aiming

type Phase =
  | { kind: "consent" }
  | { kind: "aim" }
  | { kind: "recording" }
  | { kind: "counting" }
  | { kind: "refused"; reason: RefusalReason }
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

      const seconds = (performance.now() - r.wall0) / 1000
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
    rec.current = { times: [], tum: [], bg: [], tummyTracker: null, bgTracker: null, wall0: performance.now() }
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

  const recording = phase.kind === "recording"
  const leadIn = recording && elapsed < TRIM_START_S
  const secondsLeft = Math.max(0, Math.ceil(TRIM_START_S + COUNT_SECONDS - elapsed))
  const canStart = cameraReady && tummy !== null && bg !== null

  return (
    <div className="space-y-3">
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
                <Loader2 className="size-6 animate-spin" aria-hidden="true" />
                <Say line={COPY.opening} stacked className="text-center" />
              </div>
            )}

            {cameraReady && (
              <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
                <span className="size-2 animate-pulse rounded-full bg-triage-red" aria-hidden="true" />
                <span className="hindi">{COPY.indicator.hi}</span>
                <span className="sr-only">{COPY.indicator.en}</span>
              </div>
            )}

            {frame && tummy && <BoxOutline box={tummy} frame={frame} className="border-2 border-ember" />}
            {frame && bg && <BoxOutline box={bg} frame={frame} className="border border-dashed border-frost/70" />}

            {recording && (
              <span className="absolute top-3 right-3 flex size-14 items-center justify-center rounded-full border-4 border-ember/80 bg-black/40 text-lg font-bold tabular-nums">
                {leadIn ? "…" : Math.min(COUNT_SECONDS, secondsLeft)}
              </span>
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-8 text-sm text-white">
              {recording ? (
                leadIn ? (
                  <Say line={COPY.holdStill} />
                ) : shaking ? (
                  <span className="flex items-center gap-1.5 font-semibold text-ember">
                    <TriangleAlert className="size-4" aria-hidden="true" />
                    <Say line={COPY.shaking} />
                  </span>
                ) : null
              ) : cameraReady ? (
                <Say line={tummy && issue ? PREFLIGHT_HELP[issue] : COPY.aim} />
              ) : null}
            </div>
          </div>
          {recording && (
            <div className="bg-navy px-4 pt-3 pb-4">
              <LiveWave samples={wave} fps={measuredFps} />
            </div>
          )}
        </Card>
      )}

      {phase.kind === "aim" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button size="xl" className="flex-1" disabled={!canStart || issue !== null} onClick={startRecording}>
              <Play aria-hidden="true" />
              <span className="hindi">{COPY.start.hi}</span>
            </Button>
            {hasTorch && (
              <Button
                size="xl"
                variant={torchOn ? "default" : "outline"}
                onClick={toggleTorch}
                aria-pressed={torchOn}
                aria-label={COPY.torch.en}
              >
                <Flashlight aria-hidden="true" />
              </Button>
            )}
          </div>
          {canStart && issue !== null && (
            <Button size="lg" variant="ghost" className="w-full" onClick={startRecording}>
              <Say line={COPY.startAnyway} />
            </Button>
          )}
        </div>
      )}

      {phase.kind === "counting" && (
        <Card className="flex-row items-center justify-center gap-3 rounded-2xl p-6">
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
          <Say line={COPY.counting} className="text-base" />
        </Card>
      )}

      {(phase.kind === "refused" || phase.kind === "unreachable" || phase.kind === "no_camera") && (
        <Card className="gap-3 rounded-2xl p-4">
          <p className="flex items-start gap-2 text-base">
            {phase.kind === "refused" ? (
              <RotateCcw className="mt-1 size-5 shrink-0 text-triage-yellow" aria-hidden="true" />
            ) : (
              <WifiOff className="mt-1 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <Say
              stacked
              line={
                phase.kind === "refused"
                  ? REFUSAL_HELP[phase.reason]
                  : phase.kind === "no_camera"
                    ? COPY.noCamera
                    : phase.offline
                      ? COPY.offline
                      : COPY.unreachable
              }
            />
          </p>
          {phase.kind !== "no_camera" && (
            <Button size="xl" className="w-full" onClick={() => go({ kind: "aim" })}>
              <RotateCcw aria-hidden="true" />
              <span className="hindi">{COPY.tryAgain.hi}</span>
            </Button>
          )}
          {(phase.kind !== "refused" || refusalCount >= TAP_OFFER_AFTER) && (
            <Button
              size="xl"
              variant={phase.kind === "no_camera" ? "default" : "outline"}
              className="w-full"
              onClick={() => go({ kind: "tap" })}
            >
              <Hand aria-hidden="true" />
              <span className="hindi">{COPY.byHand.hi}</span>
            </Button>
          )}
        </Card>
      )}

      {phase.kind === "tap" && <TapCounter onDone={finishByHand} />}

      {phase.kind === "done" && (
        <Card className="flex-row items-center gap-4 rounded-2xl p-4">
          <CircleCheck className="size-10 shrink-0 text-triage-green" aria-hidden="true" />
          <div>
            <p className="text-3xl font-bold tabular-nums">
              {phase.outcome.breathsPerMin}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                <Say line={COPY.perMin} />
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {phase.outcome.method === "tap" ? <Say line={COPY.byHand} /> : <Say line={COPY.experimental} />}
            </p>
          </div>
        </Card>
      )}

      {phase.kind !== "done" && phase.kind !== "tap" && (
        <p className="text-center text-xs text-muted-foreground">
          <Say line={COPY.experimental} />
        </p>
      )}
    </div>
  )
}

function BoxOutline({ box, frame, className }: { box: Box; frame: { w: number; h: number }; className?: string }) {
  return (
    <div
      className={cn("pointer-events-none absolute rounded-md", className)}
      style={{
        left: `${(box.x / frame.w) * 100}%`,
        top: `${(box.y / frame.h) * 100}%`,
        width: `${(box.w / frame.w) * 100}%`,
        height: `${(box.h / frame.h) * 100}%`,
      }}
    />
  )
}

function sameBox(a: Box | null, b: Box | null) {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)
}
