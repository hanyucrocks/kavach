import { useEffect, useRef, useState, type RefObject } from "react"

import { cn } from "@/lib/utils"

import type { Asha } from "../data/demo"
import { useReducedMotion } from "../hooks"
import type { GlobeHandle, GlobeLabel, Light } from "../landing-globe"

export type GlobeState = "loading" | "ready" | "flat"

/**
 * The block under glass, drawn behind the words of the fifth screen. A picture only: the register beside it says the same
 * in words, and everything the globe can do has a button there too. Until the 3D arrives, and where a browser can't draw
 * it, a still picture of the same globe stands in its place.
 */
export function BlockGlobe({
  slot,
  globe,
  lights,
  view,
  chosen,
  area,
  tag,
  running,
  state,
  onState,
  onPick,
}: {
  /** The empty box on the page the globe stands in. */
  slot: RefObject<HTMLDivElement | null>
  globe: RefObject<GlobeHandle | null>
  lights: Light[]
  /** Changes with the question being asked: that shakes the snow up. */
  view: string
  chosen: string | null
  /** The side to turn to the front while no home is chosen. */
  area: Asha | null
  /** A word or two about a home, for the mark over it. */
  tag: (code: string) => string
  running: boolean
  state: GlobeState
  onState: (state: GlobeState) => void
  onPick: (code: string) => void
}) {
  const reduced = useReducedMotion()
  const host = useRef<HTMLDivElement>(null)
  const chosenTag = useRef<HTMLDivElement>(null)
  const hoverTag = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<string | null>(null)
  const pick = useRef(onPick)
  useEffect(() => {
    pick.current = onPick
  }, [onPick])

  useEffect(() => {
    const el = host.current
    const box = slot.current
    if (!el || !box) return
    let gone = false
    const put = (node: HTMLDivElement | null, at: GlobeLabel | null) => {
      if (!node) return
      node.style.visibility = at ? "visible" : "hidden"
      if (!at) return
      // A mark near the edge keeps its place over the glass, clear of the words beside it.
      const half = node.offsetWidth / 2
      const x = Math.max(at.from + half, Math.min(at.to - half, at.x))
      node.style.transform = `translate(${x}px, ${at.y}px) translate(-50%, -100%)`
    }
    const open = () =>
      import("../landing-globe")
        .then(({ createGlobe }) => {
          if (gone) return
          globe.current = createGlobe(el, {
            still: reduced,
            light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches,
            slot: box,
            onHover: setHover,
            onPick: (code) => pick.current(code),
            onFrame: (a, b) => {
              put(chosenTag.current, a)
              put(hoverTag.current, b)
            },
          })
          onState("ready")
        })
        // No WebGL, or the file didn't arrive: the still picture stays.
        .catch(() => !gone && onState("flat"))
    // Built as the reader gets near, so it doesn't slow the first screen down.
    let io: IntersectionObserver | undefined
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return
          io?.disconnect()
          open()
        },
        { rootMargin: "60% 0px" },
      )
      io.observe(el)
    } else open()
    return () => {
      gone = true
      io?.disconnect()
      globe.current?.dispose()
      globe.current = null
      onState("loading")
    }
  }, [reduced, slot, globe, onState])

  // The lights follow the question and the area. Only a new question shakes the snow up.
  const ready = state === "ready"
  const latest = useRef(lights)
  useEffect(() => {
    latest.current = lights
  }, [lights])
  const key = lights.map((l) => l.code + l.color).join()
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (!ready) {
      shown.current = null
      return
    }
    globe.current?.show(latest.current, shown.current !== null && shown.current !== view)
    shown.current = view
  }, [ready, key, view, globe])
  useEffect(() => {
    if (!ready) return
    globe.current?.face(chosen)
    if (!chosen && area) globe.current?.faceArea(area)
  }, [ready, chosen, area, globe])
  useEffect(() => globe.current?.setRunning(ready && running), [ready, running, globe])

  return (
    <div className="pointer-events-none absolute -inset-x-5 -top-40 -bottom-24 -z-10 select-none sm:-inset-x-8 lg:inset-0" aria-hidden="true">
      <div ref={host} className={cn("absolute inset-0 transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")} />
      {ready && (
        <div className="absolute inset-0 overflow-hidden">
          <div ref={chosenTag} className="invisible absolute top-0 left-0">
            {chosen && (
              <p className="rounded-lg bg-[#0b1430]/88 px-3 py-1.5 text-center text-sm leading-tight whitespace-nowrap text-snow ring-1 ring-white/20">
                <span className="font-semibold">{chosen}</span> <span className="ml-1 text-[#c5d3ee]">{tag(chosen)}</span>
              </p>
            )}
          </div>
          <div ref={hoverTag} className="invisible absolute top-0 left-0">
            {hover && (
              <p className="rounded-lg bg-snow px-3 py-1.5 text-center text-sm leading-tight whitespace-nowrap text-ink-900">
                <span className="font-semibold">{hover}</span> <span className="ml-1">{tag(hover)}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
