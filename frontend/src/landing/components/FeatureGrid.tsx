import { ArrowDown, ChevronDown, Pause, Play } from "lucide-react"
import { useEffect, useRef, useState, type CSSProperties } from "react"

import { cn } from "@/lib/utils"

import { FEATURES, type Feature } from "../data/content"
import { useReducedMotion } from "../hooks"
import type { NichesHandle } from "../landing-niches"
import { Container, Reveal, SectionHeading, StatusChip } from "./ui"

/** The paint inside each alcove, the side its lamp stands on (both as in landing-niche-scenes.ts), and its share of a wide wall. */
const PLACE: Record<string, { paint: string; lamp: "left" | "right"; span: string }> = {
  weather: { paint: "#27438a", lamp: "left", span: "xl:col-span-5" },
  household: { paint: "#c98427", lamp: "right", span: "xl:col-span-4" },
  risk: { paint: "#70335a", lamp: "right", span: "xl:col-span-3" },
  watchlist: { paint: "#256b5e", lamp: "right", span: "xl:col-span-3" },
  field: { paint: "#b4522a", lamp: "left", span: "xl:col-span-3" },
  camera: { paint: "#1f7a86", lamp: "left", span: "xl:col-span-6" },
  triage: { paint: "#97281f", lamp: "right", span: "xl:col-span-4" },
  support: { paint: "#7d3049", lamp: "right", span: "xl:col-span-3" },
  referral: { paint: "#2c7150", lamp: "left", span: "xl:col-span-5" },
  followup: { paint: "#cf902c", lamp: "right", span: "xl:col-span-3" },
  offline: { paint: "#243765", lamp: "left", span: "xl:col-span-4" },
  block: { paint: "#1f6a70", lamp: "right", span: "xl:col-span-5" },
}

/**
 * The third screen: a clay wall in the same home, with an alcove for each part of Kavach. A painted toy in each one acts
 * the part out. A lit lamp means built, an unlit one planned, and the chip under it says so in words.
 */
export function FeatureGrid() {
  const reduced = useReducedMotion()
  const wall = useRef<HTMLElement>(null)
  const canvases = useRef(new Map<string, HTMLCanvasElement>())
  const niches = useRef<NichesHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const el = wall.current
    if (!el || !("IntersectionObserver" in window)) return
    let gone = false
    // Fetched as the reader gets near, so it doesn't slow the first screen down.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        import("../landing-niches")
          .then(({ createNiches }) => createNiches(canvases.current, { still: reduced, light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches }))
          .then((made) => {
            if (gone) return made.dispose()
            niches.current = made
            setReady(true)
          })
          // No WebGL, or the file didn't arrive: the painted alcoves keep their signs.
          .catch(() => {})
      },
      { rootMargin: "60% 0px" },
    )
    io.observe(el)
    return () => {
      gone = true
      io.disconnect()
      niches.current?.dispose()
      niches.current = null
      setReady(false)
    }
  }, [reduced])

  useEffect(() => niches.current?.setPaused(paused), [ready, paused])

  return (
    <section ref={wall} id="features" aria-labelledby="features-title" className="wall relative isolate overflow-hidden pt-20 text-lime sm:pt-28">
      <Container>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="features-title"
            tone="dark"
            title={<span className="text-lime">What works today, and what comes next</span>}
            sub={<span className="text-straw">Kavach has twelve parts, and every lamp is lit: all twelve work today. Open a card's details to see what's still planned.</span>}
          />
          {ready && !reduced && (
            <button type="button" onClick={() => setPaused((p) => !p)} className={cn(button, "self-start lg:self-end")}>
              {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
              {paused ? "Play the toys" : "Pause the toys"}
            </button>
          )}
        </div>

        <ul className="mt-14 grid grid-cols-1 items-start gap-x-10 gap-y-16 sm:mt-18 sm:grid-cols-2 xl:grid-cols-12 xl:gap-x-11 xl:gap-y-20">
          {FEATURES.map((f) => (
            <Reveal as="li" key={f.id} className={PLACE[f.id]?.span}>
              <Alcove
                f={f}
                canvas={(el) => {
                  if (el) canvases.current.set(f.id, el)
                  else canvases.current.delete(f.id)
                }}
                onReplay={() => niches.current?.replay(f.id)}
              />
            </Reveal>
          ))}
        </ul>
      </Container>
      <div aria-hidden="true" className="wall-foot mt-24 sm:mt-32" />
    </section>
  )
}

const button =
  "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-lime ring-1 ring-lime/35 transition-colors hover:bg-lime/10 focus-visible:ring-2 focus-visible:ring-[#ffcf8a] focus-visible:outline-none"

const built = "bg-wall-deep text-[#ffd79b] ring-[#ffcf8a]/50"
const planned = "bg-wall-deep text-straw ring-straw/50"

function Alcove({ f, canvas, onReplay }: { f: Feature; canvas: (el: HTMLCanvasElement | null) => void; onReplay: () => void }) {
  const [open, setOpen] = useState(false)
  const id = `feature-${f.id}`
  const place = PLACE[f.id]
  return (
    <article className="relative">
      <div className="niche-frame" data-lit={f.status === "built"} aria-hidden="true">
        <div className="niche h-[19rem] sm:h-[21rem]" style={{ "--paint": place?.paint } as CSSProperties}>
          <f.icon className="absolute inset-0 m-auto size-20 text-lime/80" strokeWidth={1.25} />
          <canvas ref={canvas} onClick={onReplay} className="absolute inset-0 size-full" />
        </div>
      </div>

      <h3 className="display mt-8 text-[1.65rem] text-lime">{f.title}</h3>
      {/* On the lip of the alcove, right under its lamp. */}
      <StatusChip
        status={f.status}
        tone="dark"
        className={cn("absolute top-[18.6rem] sm:top-[20.6rem]", place?.lamp === "left" ? "left-3" : "right-3", f.status === "built" ? built : planned)}
      />
      <p className="mt-2 max-w-[30rem] text-base text-pretty text-straw">{f.text}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={button}>
          {open ? "Hide the details" : "Show the details"}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
        {f.id === "camera" && (
          <a
            href="#breath"
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-lime px-4 text-sm font-semibold text-wall-deep transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#ffcf8a] focus-visible:ring-offset-2 focus-visible:ring-offset-wall focus-visible:outline-none"
          >
            Try it
            <ArrowDown className="size-4" aria-hidden="true" />
          </a>
        )}
      </div>
      <ul id={id} hidden={!open} className="mt-4 max-w-[34rem] space-y-2.5 border-t border-lime/20 pt-4">
        {f.details.map((d) => (
          <li key={d.text} className="flex items-start justify-between gap-3">
            <span className="text-sm leading-relaxed text-lime">{d.text}</span>
            <StatusChip
              status={d.status}
              tone="dark"
              className={d.status === "built" ? built : planned}
            />
          </li>
        ))}
      </ul>
    </article>
  )
}
