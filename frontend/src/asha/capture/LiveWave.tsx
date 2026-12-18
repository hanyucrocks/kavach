import { useEffect, useRef } from "react"

const WINDOW_S = 10 // seconds of signal on screen
const MIN_AMP_PX = 0.4 // don't blow tiny noise up to full height

/**
 * The breathing wave while counting: the last WINDOW_S seconds of tummy-minus-background
 * shift, redrawn every animation frame. Up and down on screen follow the tummy's edge.
 * `samples` is a ref the capture loop appends to, so drawing never re-renders React.
 */
export function LiveWave({ samples, fps }: { samples: { current: number[] }; fps: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const css = getComputedStyle(canvas)
    const stroke = css.getPropertyValue("--ember").trim() || "#f0b35a"
    const grid = css.getPropertyValue("--frost").trim() || "#eef3fb"
    let raf = 0

    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      ctx.globalAlpha = 0.1
      ctx.strokeStyle = grid
      ctx.lineWidth = 1
      for (const f of [0.25, 0.5, 0.75]) {
        ctx.beginPath()
        ctx.moveTo(0, h * f)
        ctx.lineTo(w, h * f)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      const n = Math.round(WINDOW_S * fps)
      const data = samples.current.slice(-n)
      if (data.length > 1) {
        let mean = 0
        for (const v of data) mean += v
        mean /= data.length
        let amp = MIN_AMP_PX
        for (const v of data) amp = Math.max(amp, Math.abs(v - mean))
        ctx.strokeStyle = stroke
        ctx.lineWidth = 2.5
        ctx.lineJoin = "round"
        ctx.lineCap = "round"
        ctx.beginPath()
        data.forEach((v, i) => {
          const x = (i / (n - 1)) * w
          const y = h / 2 + ((v - mean) / amp) * h * 0.42
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [samples, fps])

  return <canvas ref={canvasRef} className="h-16 w-full" aria-hidden="true" />
}
