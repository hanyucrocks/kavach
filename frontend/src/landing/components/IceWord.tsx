import type { CSSProperties } from "react"

import ICE from "../data/ice-letters.json"

const GLYPHS = ICE.glyphs as Record<string, { x_min: number; x_max: number; o: string }>
const GAP = 60

/** three.js keeps a curve's end point first; SVG wants it last. */
function toPath(outline: string) {
  const t = outline.split(" ")
  let d = ""
  for (let i = 0; i < t.length; ) {
    const op = t[i++]
    const n = op === "b" ? 6 : op === "q" ? 4 : op === "m" || op === "l" ? 2 : 0
    const p = t.slice(i, i + n)
    i += n
    if (n) d += `${op === "b" ? "C" : op.toUpperCase()}${[...p.slice(2), ...p.slice(0, 2)].join(" ")}`
  }
  return d
}

const WORDS = ["Knock", "first"].map((text) => {
  let x = 0
  const letters = [...text].map((char) => {
    const g = GLYPHS[char]
    const at = x - g.x_min
    x += g.x_max - g.x_min + GAP
    return { d: toPath(g.o), at }
  })
  return { text, letters, width: x - GAP }
})

/** The headline's letters as a flat drawing, from the same outlines as the 3D ones. */
export function IceWord() {
  return (
    <div aria-hidden="true" className="flex items-center justify-center gap-x-[3vw] gap-y-2 max-xl:flex-col">
      {WORDS.map((w) => (
        <svg
          key={w.text}
          viewBox={`0 -790 ${w.width} 800`}
          style={{ "--w": w.width } as CSSProperties}
          className="w-[calc(var(--w)*min(0.0173vw,0.11px))] fill-ice xl:w-[calc(var(--w)*0.0097vw)]"
        >
          {w.letters.map((l, i) => (
            <path key={i} d={l.d} transform={`translate(${l.at} 0) scale(1 -1)`} />
          ))}
        </svg>
      ))}
    </div>
  )
}
