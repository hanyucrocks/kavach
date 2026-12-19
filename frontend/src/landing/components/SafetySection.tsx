import { Hand } from "lucide-react"
import { useEffect, useRef, useState, type CSSProperties } from "react"

import { KavachMark } from "@/components/KavachMark"
import { cn } from "@/lib/utils"

import { NOT_LIST, PRINCIPLES } from "../data/content"
import { useReducedMotion } from "../hooks"
import type { QuiltHandle } from "../landing-quilt"
import { Container, SectionHeading } from "./ui"

/** What each patch is cut from, in the order of PRINCIPLES. A weave: 0 plain, 2 pinstripe, 3 checks, 4 tie-dyed dots. */
const CLOTH: { span: string; size: string; dye: string; weave: number; pale?: boolean; square: string }[] = [
  { span: "xl:col-span-4", size: "xl:size-36", dye: "#1c4537", weave: 0, square: "#c08f3c" },
  { span: "xl:col-span-3", size: "", dye: "#cc9843", weave: 2, pale: true, square: "#7c231d" },
  { span: "xl:col-span-5", size: "xl:size-44", dye: "#482443", weave: 4, square: "#d9c69f" },
  { span: "xl:col-span-4", size: "xl:size-36", dye: "#791f19", weave: 2, square: "#d9c69f" },
  { span: "xl:col-span-5", size: "xl:size-44", dye: "#cfbb8f", weave: 3, pale: true, square: "#285a49" },
  { span: "xl:col-span-3", size: "", dye: "#233462", weave: 0, square: "#9c5029" },
  { span: "xl:col-span-4", size: "", dye: "#5b2d18", weave: 3, square: "#25396c" },
  { span: "xl:col-span-4", size: "", dye: "#1b4a49", weave: 2, square: "#c08f3c" },
  { span: "xl:col-span-4", size: "", dye: "#302751", weave: 4, square: "#7d372a" },
  { span: "xl:col-span-3", size: "", dye: "#cfbb8f", weave: 2, pale: true, square: "#8a2e20" },
  { span: "xl:col-span-4", size: "xl:size-36", dye: "#4e1d2a", weave: 0, square: "#24635f" },
  { span: "xl:col-span-5", size: "xl:size-44", dye: "#da9d51", weave: 3, pale: true, square: "#4f1c26" },
]

/** The squares light enough to need dark thread */
const PALE = ["#c08f3c", "#d9c69f"]

/**
 * The sixth screen: the quilt from the second screen's bed, seen close. Each of Kavach's limits is a patch sewn into it, and
 * what Kavach isn't is on the back, where the foot is turned up. The words are the page's own; the quilt behind them is a
 * picture only. Until it's drawn, or without WebGL, the patches are plain coloured cloth.
 */
export function SafetySection() {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = section.current
    if (!el || !("IntersectionObserver" in window)) return
    let gone = false
    let quilt: QuiltHandle | undefined
    // Fetched as the reader gets near, so it doesn't slow the first screen down.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        import("../landing-quilt")
          .then(({ createQuilt }) => {
            if (gone || !host.current) return
            quilt = createQuilt(el, host.current, { still: reduced, light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches })
            setReady(true)
          })
          // No WebGL, or the file didn't arrive: plain patches.
          .catch(() => {})
      },
      { rootMargin: "60% 0px" },
    )
    io.observe(el)
    return () => {
      gone = true
      io.disconnect()
      quilt?.dispose()
      setReady(false)
    }
  }, [reduced])

  const pulls = ready && !reduced
  return (
    <section ref={section} id="safety" aria-labelledby="safety-title" data-ready={ready} className="quilt quilt-foot relative z-10 pt-24 text-lime sm:pt-28">
      <div ref={host} aria-hidden="true" className="quilt-cloth" />
      <Container className="relative">
        <div className="flex flex-col-reverse items-start gap-6 lg:min-h-76 lg:flex-row lg:items-center lg:justify-between">
          <div data-moves>
            <SectionHeading
              id="safety-title"
              tone="dark"
              title={<span className="text-lime">People decide. Kavach helps.</span>}
              sub={<span className="text-[#f0dcbc]">It's meant for sick children and frail elders, so its limits are built into the software.</span>}
            />
            <p className={cn("mt-6 flex items-center gap-2 text-sm text-[#f0dcbc] transition-opacity duration-700", pulls ? "opacity-100" : "opacity-0")} aria-hidden="true">
              <Hand className="size-5 text-[#ffcf8a]" />
              Pull at the quilt. The stitches hold.
            </p>
          </div>
          <div data-round data-slot="12" data-dye="#e9d6ad" data-weave="0" aria-hidden="true" className="quilt-round grid size-40 shrink-0 place-items-center rounded-full sm:size-52 lg:size-72 xl:mr-6" style={{ "--frost": "#2b3f7c", "--ember": "#c8462a" } as CSSProperties}>
            <KavachMark className="size-3/5" />
          </div>
        </div>

        <ul data-frame className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12" data-dye="#2a1412" data-weave="1">
          {PRINCIPLES.map((p, i) => {
            const c = CLOTH[i]
            const narrow = c.span.endsWith("3")
            return (
              <li
                key={p.title}
                data-patch
                data-dye={c.dye}
                data-weave={c.weave}
                className={cn("patch flex items-center p-6", c.span, c.pale ? "text-[#3a120c]" : "text-[#fff1d8]")}
                style={{ "--dye": c.dye } as CSSProperties}
              >
                <div data-moves className={cn("flex items-center gap-5", narrow && "xl:flex-col xl:items-start xl:gap-4")}>
                  <span data-picture data-slot={i} data-dye={c.square} data-weave="0" aria-hidden="true" className={cn("picture grid size-24 shrink-0 place-items-center sm:size-28", c.size)} style={{ "--dye": c.square, "--ink": PALE.includes(c.square) ? "#3a120c" : "#f9ecd3" } as CSSProperties}>
                    <p.icon className="size-10 opacity-80" strokeWidth={1.5} />
                  </span>
                  <div>
                    <h3 className="display text-[1.6rem] leading-[1.1] text-balance">{p.title}</h3>
                    <p className={cn("mt-1.5 text-sm leading-snug text-pretty", c.pale ? "text-[#2e0f07]" : "text-[#fbecd2]")}>{p.text}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </Container>

      <div data-turned className="quilt-back relative mt-20 pt-14 pb-20 text-[#3a120c] sm:mt-24 sm:pt-16 sm:pb-24">
        <Container>
          <div data-moves>
            <h3 className="display text-4xl sm:text-5xl">What Kavach isn't</h3>
            <ul className="mt-8 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
              {NOT_LIST.map((n) => (
                <li key={n.title} className="flex gap-4">
                  <CrossStitch />
                  <div>
                    <p className="display text-[1.5rem] leading-tight">{n.title}</p>
                    <p className="mt-1 text-sm leading-snug text-pretty text-[#4a2014]">{n.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </div>
    </section>
  )
}

/** An X in cross stitch: "isn't". */
function CrossStitch() {
  return (
    <svg viewBox="0 0 30 30" className="mt-0.5 size-8 shrink-0" aria-hidden="true" strokeLinecap="round">
      {["M5 25 25 5", "M5 5 25 25"].map((d) => (
        <g key={d} fill="none">
          <path d={d} stroke="#5f150f" strokeWidth="7" />
          <path d={d} stroke="#b02c1d" strokeWidth="5" />
          <path d={d} stroke="#dd6a4c" strokeWidth="1.1" transform="translate(-1.1 -.6)" />
        </g>
      ))}
    </svg>
  )
}
