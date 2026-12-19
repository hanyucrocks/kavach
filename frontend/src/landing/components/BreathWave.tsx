import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

import { useOnScreen, useReducedMotion } from "../hooks"

export type WaveLook = "resting" | "reading" | "counting" | "counted" | "refused"

const ICE = "143 220 239"
const AMBER = "255 178 84"
/** How long the dots take to run along the peaks. */
export const COUNT_MS = 1500

/**
 * The minute of movement as one line from edge to edge, running through the phone. Every peak is a breath, so the
 * counted ones can be counted again by eye. A picture only: the result is in the words beside it.
 */
export function BreathWave({
  look,
  rate,
  data,
  progress,
  className,
}: {
  look: WaveLook
  rate: number
  /** The minute's samples, about -1 to 1. */
  data: number[]
  /** How much of the minute has been read, 0 to 1. A ref, so a reading doesn't redraw the page 60 times a second. */
  progress: { readonly current: number }
  className?: string
}) {
  const [box, onScreen] = useOnScreen<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext("2d")
    if (!el || !g || !onScreen) return
    const began = performance.now()
    let raf = 0

    const draw = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio)
      const w = el.clientWidth
      const h = el.clientHeight
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr)
        el.height = Math.round(h * dpr)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.lineJoin = g.lineCap = "round"
      const mid = h / 2
      const amp = h * 0.27
      const t = reduced ? 0 : (now - began) / 1000
      const n = data.length

      const stroke = (trace: () => void, rgb: string, alpha: number, width: number) => {
        // A soft wide line under a thin bright one, so it reads as light.
        for (const [lw, a] of [
          [width * 5.5, 0.1],
          [width * 2.6, 0.2],
          [width, 1],
        ]) {
          g.beginPath()
          trace()
          g.lineWidth = lw
          g.strokeStyle = `rgb(${rgb} / ${a * alpha})`
          g.stroke()
        }
      }

      if (look === "resting") {
        const trace = () => {
          for (let x = 0; x <= w; x += 3) {
            const swell = 0.5 + 0.22 * Math.sin((x / w) * 9 + t * 0.4)
            const y = mid - Math.sin((x / w) * rate * Math.PI * 2 - t * 1.5) * amp * swell
            if (x) g.lineTo(x, y)
            else g.moveTo(x, y)
          }
        }
        return stroke(trace, ICE, 0.6, 1.8)
      }

      const read = look === "reading" ? progress.current : 1
      const shown = Math.max(2, Math.floor(n * read))
      const px = (i: number) => (i / (n - 1)) * w
      const py = (i: number) => {
        const v = 1.45 * Math.tanh(data[i] / 1.45)
        const shiver = look === "refused" ? Math.sin(t * 31 + i * 1.7) * 0.07 : 0
        return mid - (v + shiver) * amp
      }
      if (look === "reading") {
        g.beginPath()
        g.moveTo(px(shown - 1), mid)
        g.lineTo(w, mid)
        g.lineWidth = 1.5
        g.strokeStyle = `rgb(${ICE} / 0.28)`
        g.stroke()
      }
      const trace = () => {
        g.moveTo(0, py(0))
        for (let i = 1; i < shown; i++) g.lineTo(px(i), py(i))
      }
      stroke(trace, look === "refused" ? AMBER : ICE, 1, 2.2)

      if (look === "reading") {
        const x = px(shown - 1)
        const y = py(shown - 1)
        for (const [r, a] of [
          [15, 0.16],
          [8, 0.35],
          [4, 1],
        ]) {
          g.beginPath()
          g.arc(x, y, r, 0, 7)
          g.fillStyle = `rgb(232 250 255 / ${a})`
          g.fill()
        }
      }

      if (look === "counting" || look === "counted") {
        const run = look === "counted" || reduced ? 1 : Math.min(1, (t * 1000) / COUNT_MS)
        const size = w < 640 ? 2.4 : 4
        for (let k = 0; k < rate; k++) {
          const at = (k + 0.25) / rate
          if (at > run) break
          // Each dot pops as the count reaches it.
          const pop = look === "counted" ? 0 : Math.max(0, 1 - (run - at) * 14)
          const i = Math.min(n - 1, Math.round(at * (n - 1)))
          g.beginPath()
          g.arc(px(i), py(i) - size * 2.4, size * (1 + pop * 1.1), 0, 7)
          g.fillStyle = "#ffd08a"
          g.fill()
        }
      }
    }

    const loop = (now: number) => {
      draw(now)
      raf = requestAnimationFrame(loop)
    }
    // With less motion it only moves while a reading is being taken.
    if (reduced && look !== "reading") draw(began)
    else raf = requestAnimationFrame(loop)
    const watcher = new ResizeObserver(() => draw(performance.now()))
    watcher.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      watcher.disconnect()
    }
  }, [look, rate, data, progress, onScreen, reduced])

  return (
    <div ref={box} aria-hidden="true" className={cn("pointer-events-none", className)}>
      <canvas ref={canvas} className="wave-edges block size-full" />
    </div>
  )
}
