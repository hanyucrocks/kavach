import { useEffect, useRef, useState, type RefObject } from "react"

import { cn } from "@/lib/utils"

import { SITES } from "../data/village"
import { useReducedMotion } from "../hooks"
import type { SceneLabel, VillageSceneHandle } from "../landing-scene"
import { describe, type LiveHome } from "../live"
import { IceWord } from "./IceWord"

export type SceneState = "loading" | "ready" | "flat"

/**
 * The demo village in 3D under a headline of ice, lit by tonight's list or by the example night. Purely a picture: the
 * same facts are in the live strip and in the hidden list below, so nothing here is the only way to learn something.
 */
export function VillageScene({
  homes,
  example,
  running,
  state,
  scene: handle,
  onState,
  onKnock,
  onFly,
  className,
}: {
  homes: LiveHome[]
  example: boolean
  running: boolean
  state: SceneState
  /** Filled in once the 3D is ready, so the hint button can knock too. */
  scene: RefObject<VillageSceneHandle | null>
  onState: (state: SceneState) => void
  onKnock: (code: string | null, letter: boolean) => void
  onFly: (away: boolean) => void
  className?: string
}) {
  const reduced = useReducedMotion()
  const host = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<string | null>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let gone = false
    const put = (ref: RefObject<HTMLDivElement | null>, at: SceneLabel | null, below = false) => {
      const node = ref.current
      if (!node) return
      node.style.visibility = at ? "visible" : "hidden"
      if (!at) return
      // Kept whole near the sides of a narrow screen.
      const half = node.offsetWidth / 2 + 8
      const x = Math.max(half, Math.min(el.clientWidth - half, at.x))
      node.style.transform = `translate(${x}px, ${at.y}px) translate(-50%, ${below ? "0.6rem" : "-100%"})`
    }
    import("../landing-scene")
      .then(({ createVillageScene }) => {
        if (gone) return
        handle.current = createVillageScene(el, {
          still: reduced,
          light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches,
          onHover: setHover,
          onKnock,
          onFly,
          onFrame: (pin, tip) => {
            put(pinRef, pin, true)
            put(tipRef, tip)
          },
        })
        onState("ready")
      })
      // No WebGL, or the file didn't arrive: the flat drawing stays.
      .catch(() => !gone && onState("flat"))
    return () => {
      gone = true
      handle.current?.dispose()
      handle.current = null
      onFly(false)
    }
  }, [reduced, handle, onState, onKnock, onFly])

  useEffect(() => {
    handle.current?.setRunning(state === "ready" && running)
  }, [state, running, handle])

  const before = useRef<LiveHome[]>([])
  const wasExample = useRef(example)
  const key = homes.map((h) => `${h.code}:${h.status}:${h.urgent}`).join()
  const latest = useRef(homes)
  useEffect(() => {
    latest.current = homes
  }, [homes])
  useEffect(() => {
    if (state !== "ready") return
    handle.current?.setHomes(latest.current)
    if (wasExample.current !== example) before.current = []
    wasExample.current = example
    for (const h of latest.current) {
      const old = before.current.find((x) => x.code === h.code)
      if (old && old.status !== h.status) handle.current?.announce(h.code)
    }
    before.current = latest.current
  }, [key, state, example, handle])

  const first = homes.find((h) => h.urgent && h.status === "UNVERIFIED") ?? homes.find((h) => h.status === "UNVERIFIED")
  const hovered = hover ? homes.find((h) => h.code === hover) : undefined

  return (
    <div className={cn("select-none", className)}>
      {state !== "ready" && <FlatVillage homes={homes} waiting={state === "loading"} />}
      <div
        ref={host}
        aria-hidden="true"
        className={cn("absolute inset-0 transition-opacity duration-1000", state === "ready" ? "opacity-100" : "opacity-0")}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden max-xl:z-20">
        <div ref={pinRef} className="invisible absolute top-0 left-0 flex flex-col items-center">
          {first && (
            <>
              <span className={cn("h-6 w-px", first.urgent ? "bg-[#ff9db1]/70" : "bg-amber/70")} />
              <p className="rounded-lg bg-night/90 px-3 py-1.5 text-center text-sm leading-tight whitespace-nowrap text-snow ring-1 ring-white/20">
                <span className="font-semibold">{first.code}</span>
                <span className={cn("ml-2", first.urgent ? "text-[#ff9db1]" : "text-amber")}>{first.urgent ? "Check first" : "Next to check"}</span>
              </p>
            </>
          )}
        </div>
        <div ref={tipRef} className="invisible absolute top-0 left-0">
          <p className="rounded-lg bg-snow px-3 py-1.5 text-sm leading-tight whitespace-nowrap text-ink-900">
            <span className="font-semibold">{hover}</span> <span className="ml-1">{describe(hovered)}</span>
          </p>
        </div>
      </div>
      <ul className="sr-only" aria-label={`Homes on ${example ? "the example" : "tonight's"} list, in visiting order`}>
        {homes.map((h) => (
          <li key={h.code}>
            {h.code}: {describe(h)}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The same first screen as a flat drawing: while the 3D loads, and where a browser can't draw it. */
function FlatVillage({ homes, waiting }: { homes: LiveHome[]; waiting: boolean }) {
  const fill = (h: LiveHome | undefined) =>
    !h ? "#33456e" : h.status === "VERIFIED" ? "#35d6c0" : h.status === "UNREACHABLE" ? "#b48cff" : h.urgent ? "#ff4d73" : "#ffb64a"
  return (
    <div className={cn("absolute inset-0 flex flex-col items-center pb-64 transition-opacity xl:pb-40", waiting ? "opacity-40" : "opacity-100")}>
      {/* Where the 3D letters will stand. */}
      <div className="h-[22%] shrink-0 xl:h-[34%]" />
      <IceWord />
      <svg
        viewBox="-40 -19 60 38"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        className="mt-6 min-h-0 w-full flex-1 max-xl:-translate-x-12"
      >
        {SITES.map((s) => {
          const home = homes.find((h) => h.code === s.code)
          return (
            <g key={s.code} transform={`translate(${s.x} ${s.z})`}>
              {home && <circle r={2.2} fill={fill(home)} opacity={0.16} />}
              <path d="M-1.1 -.2 L0 -1.2 L1.1 -.2 Z" fill="#c6d4ec" />
              <rect x={-0.85} y={-0.2} width={1.7} height={1.1} fill="#4a5c86" />
              <rect x={-0.3} y={0.1} width={0.6} height={0.5} fill={fill(home)} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
