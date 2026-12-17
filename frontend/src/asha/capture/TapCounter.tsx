import { Hand, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import { COPY } from "./copy.ts"
import { Say } from "./Say.tsx"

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

  return (
    <Card className="items-center gap-4 rounded-2xl px-4 py-5 text-center">
      <div>
        <p className="text-base font-semibold">
          <Say line={COPY.tapTitle} />
        </p>
        <p className="text-sm text-muted-foreground">
          <Say line={COPY.tapHelp} stacked />
        </p>
      </div>

      <button
        type="button"
        onPointerDown={tap}
        disabled={!running}
        className={cn(
          "flex size-44 touch-manipulation flex-col items-center justify-center rounded-full border-8 text-white transition select-none active:scale-95",
          running ? "border-ember/60 bg-navy" : "border-muted bg-navy/40",
        )}
        aria-label={`${COPY.tapButton.en}: ${count}`}
      >
        <Hand className="size-7 opacity-70" aria-hidden="true" />
        <span className="text-5xl font-bold tabular-nums">{count}</span>
        <span className="hindi text-sm opacity-80">{COPY.tapButton.hi}</span>
      </button>

      <p className="text-2xl font-semibold tabular-nums" aria-live="polite">
        {left}s
      </p>

      {!running && (
        <Button size="xl" className="w-full" variant={finished ? "outline" : "default"} onClick={start}>
          {finished ? <RotateCcw aria-hidden="true" /> : <Hand aria-hidden="true" />}
          <Say line={finished ? COPY.tapRestart : COPY.tapStart} />
        </Button>
      )}
    </Card>
  )
}
