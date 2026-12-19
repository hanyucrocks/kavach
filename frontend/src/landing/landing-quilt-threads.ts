// The pictures sewn on the sixth screen's quilt: every stitch of them, in the order a hand would put them in.
// Drawn from scratch in code, after kantha and sujani, the stitched quilts of Bengal and Bihar.

export type P = [number, number]
export interface Stitch {
  a: P
  b: P
  color: string
  /** How thick the thread lies, in hundredths of the picture. */
  w: number
}

const CREAM = "#f6e8cb"
const MUSTARD = "#eba52f"
const RED = "#c93a26"
const MAROON = "#6d1a1c"
const GREEN = "#3c8f62"
const TEAL = "#4fb0a4"
const INDIGO = "#2d4286"
const DARK = "#2c1a18"
const PINK = "#e08a8f"
const SKIN = "#9c5a37"

/* ---------------------------------------------------------------- shapes, as points */

const arc = (cx: number, cy: number, rx: number, ry: number, from = 0, to = 360, step = 6): P[] => {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((from + ((to - from) * i) / n) * Math.PI) / 180
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]
  })
}
/** A smooth line through the points. */
const curve = (pts: P[], per = 8): P[] => {
  const out: P[] = []
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < per; k++) {
      const t = k / per
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(pts[pts.length - 1])
  return out
}
const round = (x: number, y: number, w: number, h: number, r: number): P[] => [
  ...arc(x + r, y + r, r, r, 180, 270, 15),
  ...arc(x + w - r, y + r, r, r, 270, 360, 15),
  ...arc(x + w - r, y + h - r, r, r, 0, 90, 15),
  ...arc(x + r, y + h - r, r, r, 90, 180, 15),
  [x, y + r],
]
const box = (x: number, y: number, w: number, h: number): P[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
  [x, y],
]

/* ---------------------------------------------------------------- stitches */

/** Stitches along a line. A gap makes a running stitch, none a back stitch. */
const along = (pts: P[], color: string, { w = 2.6, len = 5, gap = 0 } = {}): Stitch[] => {
  const out: Stitch[] = []
  const total = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0)
  const n = Math.max(1, Math.round((total + gap) / (len + gap)))
  const stride = (total + gap) / n
  const point = (d: number): P => {
    let left = Math.max(0, Math.min(total, d))
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      if (left <= l || i === pts.length - 1) {
        const t = l ? Math.min(1, left / l) : 0
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]
      }
      left -= l
    }
    return pts[pts.length - 1]
  }
  for (let i = 0; i < n; i++) out.push({ a: point(i * stride), b: point(i * stride + stride - gap), color, w })
  return out
}
/** A shape filled with satin stitch: threads laid side by side, longer rows broken up like bricks. */
const fill = (shape: P[], color: string, { angle = 0, w = 2.5, len = 13, lay = 0.78 } = {}): Stitch[] => {
  const c = Math.cos((angle * Math.PI) / 180)
  const s = Math.sin((angle * Math.PI) / 180)
  const turn = ([x, y]: P): P => [x * c + y * s, -x * s + y * c]
  const back = ([x, y]: P): P => [x * c - y * s, x * s + y * c]
  const pts = shape.map(turn)
  const ys = pts.map((p) => p[1])
  const out: Stitch[] = []
  let row = 0
  for (let y = Math.min(...ys) + w * 0.4; y < Math.max(...ys); y += w * lay, row++) {
    const cuts: number[] = []
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      if (p[1] <= y !== q[1] <= y) cuts.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]))
    })
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const [x0, x1] = [cuts[i], cuts[i + 1]]
      if (x1 - x0 < 0.8) continue
      const parts = Math.ceil((x1 - x0) / len - 0.25) || 1
      const shift = parts > 1 && row % 2 ? (x1 - x0) / parts / 2 : 0
      const edges = [x0, ...Array.from({ length: parts - 1 }, (_, k) => x0 + ((k + 1) * (x1 - x0)) / parts - shift), x1]
      const line = edges.slice(1).map((e, k): Stitch => ({ a: back([edges[k], y]), b: back([e, y]), color, w }))
      out.push(...(row % 2 ? line.reverse().map((t) => ({ ...t, a: t.b, b: t.a })) : line))
    }
  }
  return out
}
const knot = (x: number, y: number, color: string, w = 4.4): Stitch => ({ a: [x - 0.2, y], b: [x + 0.2, y], color, w })
const star = (x: number, y: number, r: number, color: string, w = 2.2): Stitch[] =>
  [0, 60, 120].map((d) => {
    const t = ((d + 30) * Math.PI) / 180
    return { a: [x - r * Math.cos(t), y - r * Math.sin(t)], b: [x + r * Math.cos(t), y + r * Math.sin(t)], color, w }
  })

/* ---------------------------------------------------------------- the twelve pictures, each in a 100 by 100 square */

const person = (x: number, dress: string, shawl: string, hair: string): Stitch[] => [
  ...fill(
    [
      [x - 6, 45],
      [x + 6, 45],
      [x + 15, 86],
      [x - 15, 86],
    ],
    dress,
    { angle: 90, len: 15 },
  ),
  ...fill(
    curve([
      [x - 7, 43],
      [x + 7, 43],
      [x + 12, 62],
      [x - 1, 70],
      [x - 11, 61],
      [x - 7, 43],
    ]),
    shawl,
    { angle: 25 },
  ),
  ...fill(arc(x, 31, 9, 10.5), SKIN, { w: 2.2 }),
  ...fill([...arc(x, 30, 11.5, 13, 180, 360), ...arc(x, 31, 8.5, 6, 360, 180)], hair, { angle: 90, w: 2.2 }),
  ...along(
    [
      [x - 15, 86],
      [x + 15, 86],
    ],
    CREAM,
    { w: 2.4, len: 3.4, gap: 2 },
  ),
]

const thumb = (): Stitch[] => {
  // The thumb print a family signs with: ridges round a loop, broken where the skin is worn.
  const out: Stitch[] = []
  const ridge = (pts: P[]) => out.push(...along(pts, MAROON, { w: 3, len: 6.2, gap: 1.5 }))
  ridge(curve([[49, 56], [48, 47], [53, 45], [56, 52], [55, 64], [51, 74]]))
  for (let r = 11; r < 36; r += 6) ridge(arc(50, 49 + (r - 11) * 0.06, r * 0.86, r * 1.16, 118 + r * 0.9, 424 - r * 0.9, 8))
  ridge(curve([[44, 62], [44, 72], [41, 82]]))
  return out
}
const eye = (): Stitch[] => [
  ...fill(round(28, 10, 44, 80, 8), DARK, { w: 2.8, len: 15 }),
  ...along(round(28, 10, 44, 80, 8), MUSTARD, { w: 3.4, len: 5 }),
  ...along(arc(50, 43, 15, 11, 12, 168), CREAM, { w: 3.6, len: 5 }),
  ...[25, 58, 90, 122, 155].flatMap((d) => {
    const t = (d * Math.PI) / 180
    return along(
      [
        [50 + 16.5 * Math.cos(t), 44 + 13 * Math.sin(t)],
        [50 + 21 * Math.cos(t), 44 + 20 * Math.sin(t)],
      ],
      CREAM,
      { w: 2.6, len: 8 },
    )
  }),
  knot(50, 81, MUSTARD, 5),
]
const stethoscope = (): Stitch[] => [
  ...along(curve([[30, 14], [27, 30], [33, 48], [46, 55], [59, 48], [65, 30], [62, 14]]), INDIGO, { w: 4, len: 4.4 }),
  ...along(curve([[46, 55], [46, 70], [55, 83], [70, 82], [75, 70]]), INDIGO, { w: 4, len: 4.4 }),
  ...along([[26, 13], [34, 13]], DARK, { w: 4, len: 8 }),
  ...along([[58, 13], [66, 13]], DARK, { w: 4, len: 8 }),
  ...fill(arc(75, 60, 10.5, 10.5), MUSTARD, { angle: 30 }),
  ...along(arc(75, 60, 11, 11), RED, { w: 2.8, len: 4 }),
  ...fill(arc(75, 60, 4, 4), CREAM, { angle: -30, w: 2 }),
]
const danger = (): Stitch[] => [
  ...fill(
    [
      [50, 12],
      [92, 84],
      [8, 84],
    ],
    RED,
    { angle: 0, len: 12 },
  ),
  ...along([[50, 12], [92, 84], [8, 84], [50, 12]], DARK, { w: 3, len: 5 }),
  ...fill(
    [
      [45.5, 36],
      [54.5, 36],
      [52.5, 62],
      [47.5, 62],
    ],
    CREAM,
    { angle: 0, w: 2.2 },
  ),
  ...fill(arc(50, 72, 4.2, 4.2), CREAM, { w: 2.2 }),
]
const people = (): Stitch[] => [
  ...person(31, RED, MUSTARD, DARK),
  ...person(69, CREAM, INDIGO, DARK),
  ...along(curve([[40, 56], [50, 62], [60, 56]]), SKIN, { w: 4, len: 4 }),
]
const reason = (): Stitch[] => [
  ...fill(
    [
      [24, 12],
      [64, 12],
      [78, 27],
      [78, 88],
      [24, 88],
    ],
    CREAM,
    { w: 2.8, len: 14 },
  ),
  ...fill(
    [
      [64, 12],
      [78, 27],
      [64, 27],
    ],
    MUSTARD,
    { angle: 45, w: 2 },
  ),
  ...[38, 49].flatMap((y) => along([[33, y], [y === 38 ? 68 : 60, y]], INDIGO, { w: 2.6, len: 5, gap: 1.8 })),
  ...along([[35, 69], [45, 78], [67, 56]], RED, { w: 5, len: 5 }),
]
const book = (): Stitch[] => [
  ...fill(curve([[50, 30], [34, 22], [12, 25], [12, 25], [12, 76], [12, 76], [34, 73], [50, 81], [50, 81], [50, 30]], 5), CREAM, { angle: 8, len: 13 }),
  ...fill(curve([[50, 30], [66, 22], [88, 25], [88, 25], [88, 76], [88, 76], [66, 73], [50, 81], [50, 81], [50, 30]], 5), CREAM, { angle: -8, len: 13 }),
  ...along([[50, 30], [50, 82]], RED, { w: 3.6, len: 5 }),
  ...along(curve([[10, 80], [33, 78], [50, 87], [67, 78], [90, 80]]), MUSTARD, { w: 3.4, len: 5 }),
  ...[38, 48, 58].flatMap((y) => [
    ...along([[20, y - 2], [42, y + 2]], DARK, { w: 2.2, len: 4.6, gap: 1.6 }),
    ...along([[58, y + 2], [80, y - 2]], DARK, { w: 2.2, len: 4.6, gap: 1.6 }),
  ]),
]
const lock = (): Stitch[] => [
  ...along([[33, 48], [33, 34], ...arc(50, 33, 17, 18, 180, 360, 12), [67, 34], [67, 48]] as P[], DARK, { w: 6, len: 4.6 }),
  ...fill(round(22, 46, 56, 42, 7), MAROON, { len: 12 }),
  ...along(round(22, 46, 56, 42, 7), CREAM, { w: 2.6, len: 4.4, gap: 1.6 }),
  ...fill(arc(50, 62, 5.4, 5.4), MUSTARD, { w: 2.2 }),
  ...fill(
    [
      [47.6, 64],
      [52.4, 64],
      [54.5, 78],
      [45.5, 78],
    ],
    MUSTARD,
    { w: 2.2 },
  ),
]
const weather = (): Stitch[] => [
  ...[-80, -50, -20, 10, -110, -140].flatMap((d) => {
    const t = (d * Math.PI) / 180
    return along(
      [
        [65 + 19 * Math.cos(t), 33 + 19 * Math.sin(t)],
        [65 + 26 * Math.cos(t), 33 + 26 * Math.sin(t)],
      ],
      MUSTARD,
      { w: 3, len: 8 },
    )
  }),
  ...fill(arc(65, 33, 15, 15), MUSTARD, { angle: 45 }),
  ...fill([...arc(28, 52, 13, 12, 90, 250), ...arc(45, 41, 17, 16, 190, 330), ...arc(67, 52, 13, 12, 270, 450)], CREAM, { len: 14 }),
  ...star(26, 80, 6, TEAL),
  ...star(48, 85, 6, CREAM),
  ...star(70, 79, 6, TEAL),
]
const letter = (): Stitch[] => [
  ...fill(box(13, 28, 74, 50), CREAM, { len: 13 }),
  ...along(box(13, 28, 74, 50), INDIGO, { w: 3, len: 4.8 }),
  ...along([[13, 28], [50, 57], [87, 28]], INDIGO, { w: 3, len: 4.8 }),
  // Tied up with thread until it can be sent.
  ...along(curve([[32, 20], [33, 54], [31, 86]]), MUSTARD, { w: 3.4, len: 4.4 }),
  ...along(curve([[32, 24], [22, 12], [17, 20], [32, 26], [46, 12], [49, 21], [32, 26]]), MUSTARD, { w: 3, len: 4 }),
  knot(32, 25, RED, 6),
]
const ambulance = (): Stitch[] => [
  ...fill([[10, 30], [62, 30], [62, 74], [10, 74]], CREAM, { len: 13 }),
  ...fill([[62, 40], [78, 40], [91, 57], [91, 74], [62, 74]], CREAM, { angle: 90, len: 13 }),
  ...fill([[67, 45], [76, 45], [84, 57], [67, 57]], INDIGO, { w: 2.2 }),
  ...along([[10, 66], [91, 66]], RED, { w: 3.6, len: 5 }),
  ...fill(box(32, 36, 8, 24), RED, { w: 2.2 }),
  ...fill(box(24, 44, 24, 8), RED, { angle: 90, w: 2.2 }),
  ...fill(round(46, 22, 12, 8, 3), MUSTARD, { w: 2.2 }),
  ...[27, 74].flatMap((x) => [...fill(arc(x, 76, 9.5, 9.5), DARK, { w: 2.4 }), ...fill(arc(x, 76, 3.6, 3.6), MUSTARD, { w: 2 })]),
]
const handset = (): Stitch[] => [
  ...fill(curve([[14, 43], [16, 28], [34, 17], [66, 17], [84, 28], [86, 43], [86, 43], [70, 46], [66, 35], [50, 32], [34, 35], [30, 46], [30, 46], [14, 43]], 6), CREAM, { angle: 0, len: 12 }),
  ...along(curve([[14, 43], [16, 28], [34, 17], [66, 17], [84, 28], [86, 43]]), DARK, { w: 2.6, len: 4.6 }),
  // The cord, cut.
  ...along(curve([[22, 47], [19, 55], [27, 58], [20, 64], [29, 67], [23, 73], [33, 76]]), MUSTARD, { w: 3.4, len: 3.6 }),
  ...along(curve([[52, 84], [60, 79], [63, 87], [70, 80], [74, 87], [81, 80], [88, 84]]), MUSTARD, { w: 3.4, len: 3.6 }),
  ...[-30, 0, 30].flatMap((d) => {
    const t = (d * Math.PI) / 180
    return [
      ...along([[35, 77], [35 + 7 * Math.cos(t), 77 + 7 * Math.sin(t)]], RED, { w: 1.8, len: 9 }),
      ...along([[51, 84], [51 - 7 * Math.cos(t), 84 + 7 * Math.sin(t)]], RED, { w: 1.8, len: 9 }),
    ]
  }),
]
/** Kavach's own mark, a shield with a flame, in the middle of the quilt's head. */
const shield = (): Stitch[] => {
  const edge = (k: number): P[] =>
    curve(
      (
        [
          [50, 16],
          [63, 22],
          [76, 24],
          [76, 24],
          [76, 48],
          [69, 66],
          [50, 82],
          [50, 82],
          [31, 66],
          [24, 48],
          [24, 24],
          [24, 24],
          [37, 22],
          [50, 16],
        ] as P[]
      ).map(([x, y]): P => [50 + (x - 50) * k, 48 + (y - 48) * k]),
      6,
    )
  return [
    ...fill(edge(1), INDIGO, { angle: 45, w: 1.5, len: 9 }),
    ...along(edge(1), CREAM, { w: 2.1, len: 3 }),
    ...along(edge(0.86), MUSTARD, { w: 1.5, len: 2.8, gap: 1.4 }),
    ...fill(curve([[50, 29], [57, 40], [61, 51], [57, 61], [50, 64], [43, 61], [39, 51], [44, 43], [47, 46], [50, 29]]), RED, { angle: 90, w: 1.4, len: 8 }),
    ...fill(curve([[50.5, 43], [54, 51], [54, 58], [50, 61], [46, 58], [46.5, 51], [50.5, 43]]), MUSTARD, { angle: 90, w: 1.3, len: 7 }),
    // Sprigs round it, as on the middle of a wedding quilt
    ...Array.from({ length: 12 }, (_, i) => {
      const t = (i * Math.PI) / 6
      const at = (r: number, o: number): P => [50 + r * Math.cos(t + o), 49 + r * Math.sin(t + o)]
      const leaf = (o: number) => fill([at(39, 0), at(42.5, o * 0.13), at(47, o * 0.07), at(43, 0)], i % 2 ? GREEN : TEAL, { angle: (i * 30 + 40 * o) % 180, w: 1.2, len: 6 })
      return [...leaf(1), ...leaf(-1), { ...knot(...at(38, 0), i % 2 ? PINK : MUSTARD, 3) }]
    }).flat(),
  ]
}

/** In the order of the rules in data/content.ts; the last is the shield. */
export const PICTURES: Stitch[][] = [thumb, eye, stethoscope, danger, people, reason, book, lock, weather, letter, ambulance, handset, shield].map((draw) => draw())
