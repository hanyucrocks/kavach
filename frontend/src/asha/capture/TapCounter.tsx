import { Hand, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import { COPY, COPY_N } from "./copy.ts"
import { Ring } from "./Ring.tsx"
import { Say, SayButton } from "./Say.tsx"

/**
 * Counting by hand: the ASHA taps once per breath for the full minute (plan v2 section 6).
 * It's the fallback when the camera refuses twice, is refused, has no internet or won't
 * open, and the way to confirm a camera count. Works offline.
 */
export function TapCounter({ seconds = 60, onDone }: { seconds?: number; onDone: (count: number) => void }) {
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [count, setCount] = useState(0)
  const [left, setLeft] = useState(seconds)
  const countRef = useRef(0)
  const onDoneRef = useRef(onDone)

  useEffect(() => {
    onDoneRef.current = onDone
  })

  useEffect(() => {
    if (!running) return
    const end = performance.now() + seconds * 1000
    const id = window.setInterval(() => {
      const ms = end - performance.now()
      if (ms > 0) {
        setLeft(Math.ceil(ms / 1000))
        return
      }
      window.clearInterval(id)
      setLeft(0)
      setRunning(false)
      setFinished(true)
      navigator.vibrate?.(200) // her eyes are on the tummy, not the clock
      onDoneRef.current(countRef.current)
    }, 100)
    return () => window.clearInterval(id)
  }, [running, seconds])

  const start = () => {
    countRef.current = 0
    setCount(0)
    setLeft(seconds)
    setFinished(false)
    setRunning(true)
  }

  const tap = () => {
    if (!running) return
    countRef.current += 1
    setCount(countRef.current)
    navigator.vibrate?.(12)
  }

  // Screen readers hear the start, two reminders and the result, not every second.
  const status = running
    ? left <= 10
      ? COPY_N.secondsLeft(10)
      : left <= 30
        ? COPY_N.secondsLeft(30)
        : COPY.countStarted
    : finished
      ? COPY_N.perMin(count)
      : null

  return (
    <Card className="items-center gap-4 rounded-2xl px-4 py-5 text-center">
      <div className="space-y-1">
        <p className="text-base font-semibold">
          <Say line={COPY.tapTitle} />
        </p>
        <p className="text-sm text-muted-foreground">
          <Say line={COPY.tapHelp} stacked dim={false} />
        </p>
      </div>

      <div className="relative grid size-52 place-items-center">
        <Ring
          value={running ? 1 - left / seconds : finished ? 1 : 0}
          thickness={3.5}
          className="absolute inset-0 size-full"
          trackClassName="stroke-muted"
          barClassName="stroke-navy"
        />
        <button
          type="button"
          onPointerDown={tap}
          disabled={!running}
          className={cn(
            "relative flex size-44 touch-manipulation flex-col items-center justify-center rounded-full border-8 text-white shadow-md transition select-none active:scale-95 motion-reduce:transition-none",
            running ? "border-ember/70 bg-navy" : "border-muted bg-navy/40 shadow-none",
          )}
          aria-label={`${COPY.tapButton.en}: ${count}`}
        >
          <Hand className="size-7 opacity-70" aria-hidden="true" />
          <span className="text-5xl font-bold tabular-nums">{count}</span>
          <span className="hindi text-sm opacity-80">{COPY.tapButton.hi}</span>
        </button>
      </div>

      <p className="text-2xl font-semibold tabular-nums">{left}s</p>
      <p role="status" className="sr-only">
        {status && <Say line={status} />}
      </p>

      {!running && (
        <SayButton
          line={finished ? COPY.tapRestart : COPY.tapStart}
          icon={finished ? <RotateCcw aria-hidden="true" /> : <Hand aria-hidden="true" />}
          variant={finished ? "outline" : "default"}
          className="w-full"
          onClick={start}
        />
      )}
    </Card>
  )
}
