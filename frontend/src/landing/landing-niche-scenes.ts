// The twelve toys in the third screen's alcoves, one for each feature. Each is a small painted-wood model that
// acts its feature out on a loop. A scene's `build` makes the toy and returns a function that poses it at a time
// `t` (seconds into its loop), so the same code plays the story, replays it, and draws a still picture of it.
//
// Pictures only: everything they show is also said in words under the alcove. Names, home codes and numbers are
// the made-up ones used on the rest of the page. All drawn in code, so there are no pictures to credit.
import * as THREE from "three"

import type { Kit, Spot } from "./landing-niches"

export interface Niche {
  /** The colour painted inside the alcove. */
  paint: string
  /** Lit lamp: it's built. Unlit lamp and an unpainted toy: it's planned. */
  built: boolean
  /** Which corner the lamp stands in. */
  lampSide: -1 | 1
  /** The width the toy was made for, in scene units. It's scaled to fit. */
  need: number
  depth?: number
  /** Length of the story, in seconds. */
  loop: number
  /** The moment that says it best, for a still picture. */
  still: number
  build: (k: Kit, g: THREE.Group) => (t: number) => void
}

const C = {
  cream: "#f3e3c4",
  snow: "#eef3fb",
  marigold: "#e8a02c",
  madder: "#b23a2a",
  indigo: "#2c4684",
  leaf: "#2f7d63",
  plum: "#6f3557",
  ice: "#8fd3e8",
  wood: "#8a5a36",
  dark: "#4b2c1d",
  clay: "#b9693f",
  skin: "#b5774d",
  ink: "#2a1710",
  red: "#d03a2e",
  green: "#1f8a80",
}
const HINDI = "Mukta"
const LATIN = "'Anek Latin Variable'"

/* ------------------------------------------------------------------ time */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/** 0 before `a`, 1 after `b`, smoothly between. */
const span = (t: number, a: number, b: number) => {
  const x = clamp01((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
/** 0 to 1 with a small overshoot, like something snapping into place. */
const pop = (t: number, a: number, d = 0.55) => {
  const x = clamp01((t - a) / d) - 1
  return 1 + 2.4 * x ** 3 + 1.4 * x ** 2
}
/** How far above its place something falling from `from` still is: it lands at `a` and bounces once. */
const fall = (t: number, a: number, from: number) => {
  const x = (t - a) / 0.5
  if (x < -1) return from
  if (x < 0) return from * (1 - (x + 1) ** 2)
  const b = x / 0.75
  return b < 1 ? from * 0.07 * 4 * b * (1 - b) : 0
}
/** Rings down after a knock at `a`. */
const ring = (t: number, a: number, speed: number, fade: number) => (t < a ? 0 : Math.sin((t - a) * speed) * Math.exp(-(t - a) * fade))
const lerp = THREE.MathUtils.lerp
const TURN = Math.PI * 2

/* ------------------------------------------------------------------ paint */

type Pen = CanvasRenderingContext2D
const write = (g: Pen, text: string, x: number, y: number, size: number, color: string, font = LATIN, align: CanvasTextAlign = "center", weight = 700) => {
  g.font = `${weight} ${size}px ${font}, sans-serif`
  g.fillStyle = color
  g.textAlign = align
  g.textBaseline = "middle"
  g.fillText(text, x, y)
}
const pill = (g: Pen, x: number, y: number, w: number, h: number, r: number, color: string) => {
  g.fillStyle = color
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}
const flower = (g: Pen, x: number, y: number, r: number, petals: string, heart: string) => {
  g.fillStyle = petals
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN
    g.beginPath()
    g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.46, r * 0.24, a, 0, 7)
    g.fill()
  }
  g.fillStyle = heart
  g.beginPath()
  g.arc(x, y, r * 0.28, 0, 7)
  g.fill()
}
const tickMark = (g: Pen, x: number, y: number, s: number, color: string, width = s * 0.28) => {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = g.lineJoin = "round"
  g.beginPath()
  g.moveTo(x - s * 0.5, y + s * 0.04)
  g.lineTo(x - s * 0.12, y + s * 0.4)
  g.lineTo(x + s * 0.52, y - s * 0.4)
  g.stroke()
}

/** A painted face for a flat board: the board's own colour with something drawn on it. */
const face = (k: Kit, w: number, h: number, px: number, draw: (g: Pen, W: number, H: number) => void, more?: THREE.MeshStandardMaterialParameters) => {
  const W = Math.round(w * px)
  const H = Math.round(h * px)
  return k.lacquer("#ffffff", { map: k.paint(W, H, (g) => draw(g, W, H)), roughness: 0.55, ...more })
}
/** A drawing laid on the front of something. */
const decal = (k: Kit, parent: THREE.Object3D, w: number, h: number, at: Spot, px: number, draw: (g: Pen, W: number, H: number) => void) => {
  const m = face(k, w, h, px, draw, { transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })
  const mesh = k.put(parent, new THREE.PlaneGeometry(w, h), m, at)
  mesh.castShadow = false
  return mesh
}

/* ------------------------------------------------------------------ small models used more than once */

const rod = (k: Kit, parent: THREE.Object3D, m: THREE.Material, from: Spot, to: Spot, r = 0.014) => {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const mesh = k.put(parent, new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), m, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2])
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
  return mesh
}

/** A gable roof of two slabs, with snow lying on it. The group's origin is the middle of the eaves line. */
function roof(k: Kit, parent: THREE.Object3D, at: Spot, w: number, d: number, rise: number, tile: THREE.Material, snow?: THREE.Material) {
  const g = k.group(parent, at)
  const over = 0.1
  const slope = Math.atan2(rise, w / 2)
  const long = Math.hypot(w / 2, rise) + over
  for (const s of [-1, 1]) {
    const side = k.group(g, [0, rise + 0.03, 0])
    side.rotation.z = -s * slope
    k.put(side, k.block(long, 0.07, d + 0.18, 0.03), tile, [(s * long) / 2, 0, 0])
    if (snow) k.put(side, k.block(long * 0.94, 0.075, d + 0.12, 0.037), snow, [s * long * 0.465, 0.062, 0])
  }
  k.put(g, new THREE.CylinderGeometry(0.05, 0.05, d + 0.16, 14), snow ?? tile, [0, rise + 0.055, 0]).rotation.x = Math.PI / 2
  return g
}

/** A little solid house: walls with a painted front, and a roof. Origin at the middle of its foot. */
function house(k: Kit, parent: THREE.Object3D, at: Spot, s: { w: number; h: number; d: number; wall: string; tile: string; window?: string; snow?: boolean }) {
  const g = k.group(parent, at)
  const rise = s.w * 0.42
  const shape = new THREE.Shape([
    new THREE.Vector2(-s.w / 2, 0),
    new THREE.Vector2(s.w / 2, 0),
    new THREE.Vector2(s.w / 2, s.h),
    new THREE.Vector2(0, s.h + rise),
    new THREE.Vector2(-s.w / 2, s.h),
  ])
  const body = new THREE.ExtrudeGeometry(shape, { depth: s.d, bevelEnabled: false })
  body.translate(0, 0, -s.d / 2)
  k.put(g, body, k.matte(s.wall))
  decal(k, g, s.w * 0.96, s.h * 0.98, [0, s.h / 2, s.d / 2 + 0.004], 260, (p, W, H) => {
    p.fillStyle = C.madder
    p.fillRect(0, H * 0.86, W, H * 0.14)
    p.fillStyle = C.cream
    for (let x = 6; x < W; x += 15) {
      p.beginPath()
      p.arc(x, H * 0.82, 3, 0, 7)
      p.fill()
    }
    pill(p, W * 0.37, H * 0.34, W * 0.26, H * 0.66, 6, C.dark)
    const glow = s.window ?? "#ffc766"
    for (const x of [0.09, 0.71]) {
      pill(p, W * x, H * 0.36, W * 0.2, H * 0.28, 4, C.cream)
      pill(p, W * x + 5, H * 0.36 + 5, W * 0.2 - 10, H * 0.28 - 10, 2, glow)
    }
  })
  roof(k, g, [0, s.h, 0], s.w, s.d, rise, k.lacquer(s.tile), s.snow === false ? undefined : k.matte(C.snow))
  return g
}

/** A turned peg doll. Origin at its foot. */
function doll(k: Kit, parent: THREE.Object3D, at: Spot, h: number, s: { body: string; hair: string; veil?: string; trim?: string }) {
  const g = k.group(parent, at)
  g.scale.setScalar(h)
  const body = k.put(g, k.turned([[0, 0], [0.24, 0], [0.27, 0.06], [0.24, 0.22], [0.19, 0.4], [0.13, 0.55], [0.06, 0.62], [0, 0.63]]), k.lacquer(s.body))
  body.castShadow = true
  if (s.trim) for (const [y, r] of [[0.08, 0.268], [0.33, 0.212]]) k.put(g, new THREE.TorusGeometry(r, 0.014, 8, 30), k.lacquer(s.trim), [0, y, 0], false).rotation.x = Math.PI / 2
  k.put(g, new THREE.SphereGeometry(0.175, 26, 20), k.lacquer(C.skin), [0, 0.76, 0])
  const hair = k.put(g, new THREE.SphereGeometry(0.186, 26, 14, 0, TURN, 0, Math.PI * 0.5), k.lacquer(s.hair), [0, 0.77, -0.012])
  hair.rotation.x = -0.42
  if (s.veil) {
    const veil = k.put(g, new THREE.SphereGeometry(0.208, 26, 16, 0, TURN, 0, Math.PI * 0.58), k.lacquer(s.veil, { side: THREE.DoubleSide }), [0, 0.765, -0.03])
    veil.rotation.x = -0.6
    const fall = [[0.2, 0.8], [0.205, 0.66], [0.23, 0.5], [0.275, 0.3]].map(([r, y]) => new THREE.Vector2(r, y))
    k.put(g, new THREE.LatheGeometry(fall, 30, 1.15, TURN - 2.3), k.lacquer(s.veil, { side: THREE.DoubleSide }), [0, 0, -0.015])
  }
  const ink = k.lacquer(C.ink)
  for (const x of [-0.06, 0.06]) k.put(g, new THREE.SphereGeometry(0.018, 8, 8), ink, [x, 0.765, 0.163], false)
  k.put(g, new THREE.SphereGeometry(0.012, 8, 8), k.lacquer(C.red), [0, 0.815, 0.166], false)
  const smile = k.put(g, new THREE.TorusGeometry(0.035, 0.007, 6, 14, Math.PI), ink, [0, 0.715, 0.163], false)
  smile.rotation.set(0.25, 0, Math.PI)
  return g
}

/** A round fir, turned in three pieces, with snow on its shoulders. */
function fir(k: Kit, parent: THREE.Object3D, at: Spot, h: number, snow = true) {
  const g = k.group(parent, at)
  g.scale.setScalar(h)
  k.put(g, new THREE.CylinderGeometry(0.05, 0.06, 0.2, 10), k.lacquer(C.dark), [0, 0.1, 0])
  const green = k.lacquer(C.leaf)
  const white = k.matte(C.snow)
  for (const [y, r, t] of [[0.15, 0.3, 0.42], [0.42, 0.235, 0.36], [0.66, 0.165, 0.34]]) {
    k.put(g, k.turned([[0, 0], [r * 0.9, 0], [r, 0.02], [r * 0.5, t * 0.5], [0, t]], 20), green, [0, y, 0])
    if (snow) k.put(g, k.turned([[0, t * 0.96], [r * 0.42, t * 0.56], [r * 0.3, t * 0.58], [0, t * 0.62]].map(([a, b]) => [a * 1.08, b + 0.015]) as [number, number][], 16), white, [0, y, 0], false)
  }
  return g
}

/** Falling snow for a box `w` wide: the same every time round, so a story can start anywhere. */
function snowfall(k: Kit, parent: THREE.Object3D, n: number, w: number, top: number, z: [number, number], size = 0.022) {
  const mesh = new THREE.InstancedMesh(k.keep(new THREE.IcosahedronGeometry(size, 1)), k.matte("#ffffff", { emissive: "#8fb0e6", emissiveIntensity: 0.35 }), n)
  k.keep(mesh)
  mesh.frustumCulled = false
  parent.add(mesh)
  const flakes = Array.from({ length: n }, () => ({ x: (k.random() - 0.5) * w, y: k.random(), z: lerp(z[0], z[1], k.random()), v: 0.16 + k.random() * 0.12, s: 0.6 + k.random() * 0.9, a: k.random() * 6 }))
  const m = new THREE.Matrix4()
  return (t: number, amount: number) => {
    flakes.forEach((f, i) => {
      const y = 1 - ((f.y + t * f.v) % 1)
      const on = i / n < amount ? f.s * Math.min(1, y * 8) * Math.min(1, (1 - y) * 10) : 0
      m.makeScale(on, on, on).setPosition(f.x + Math.sin(t * 0.8 + f.a) * 0.06, y * top, f.z)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

const tickShape = () => {
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0.02)
  s.lineTo(-0.34, 0.18)
  s.lineTo(-0.12, -0.04)
  s.lineTo(0.36, 0.44)
  s.lineTo(0.52, 0.28)
  s.lineTo(-0.12, -0.36)
  s.closePath()
  return s
}
/** A solid tick, cut from board. */
const bigTick = (k: Kit, parent: THREE.Object3D, at: Spot, size: number, m: THREE.Material) => {
  const g = new THREE.ExtrudeGeometry(tickShape(), { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 })
  const mesh = k.put(parent, g, m, at)
  mesh.scale.setScalar(size)
  return mesh
}

/** Motifs painted on the back wall in cream, behind the toy. */
function mural(k: Kit, parent: THREE.Object3D, w: number, h: number, at: Spot, draw: (g: Pen, W: number, H: number) => void, strength = 0.5) {
  const t = k.paint(Math.round(w * 190), Math.round(h * 190), (g) => {
    g.lineCap = g.lineJoin = "round"
    g.strokeStyle = g.fillStyle = C.cream
    draw(g, Math.round(w * 190), Math.round(h * 190))
  })
  const m = k.put(parent, new THREE.PlaneGeometry(w, h), k.matte("#ffffff", { map: t, transparent: true, opacity: strength, depthWrite: false }), at)
  m.castShadow = false
  return m
}

/* ------------------------------------------------------------------ 1. the evening forecast */

const weather: Niche = {
  paint: "#27438a",
  built: true,
  lampSide: -1,
  need: 4.1,
  loop: 12,
  still: 6.4,
  build(k, g) {
    mural(k, g, 4, 2.6, [0, 1.6, -1.62], (p, W, H) => {
      for (let i = 0; i < 46; i++) {
        const r = 1.6 + k.random() * 3.4
        p.beginPath()
        p.arc(k.random() * W, k.random() * H * 0.8, r, 0, 7)
        p.fill()
      }
    })
    // Day and night are painted on one wheel behind the hills. At dusk it turns.
    const wheel = k.group(g, [-0.5, 0.38, -1.25])
    const disc = k.paint(640, 640, (p) => {
      const half = (a: number, colors: [string, string]) => {
        const s = p.createLinearGradient(0, a ? 640 : 0, 0, 320)
        s.addColorStop(0, colors[0])
        s.addColorStop(1, colors[1])
        p.fillStyle = s
        p.beginPath()
        p.arc(320, 320, 320, a ? 0 : Math.PI, a ? Math.PI : TURN)
        p.fill()
      }
      half(0, ["#e98a35", "#f4c468"])
      half(1, ["#1a2f6b", "#3f66b8"])
      p.strokeStyle = C.cream
      p.lineWidth = 9
      p.beginPath()
      p.arc(320, 320, 306, 0, 7)
      p.stroke()
      p.fillStyle = C.cream
      for (let i = 0; i < 48; i++) {
        p.beginPath()
        p.arc(320 + Math.cos((i / 48) * TURN) * 284, 320 + Math.sin((i / 48) * TURN) * 284, 4, 0, 7)
        p.fill()
      }
      for (let i = 0; i < 16; i++) {
        p.beginPath()
        p.arc(110 + k.random() * 420, 370 + k.random() * 170, 3 + k.random() * 3, 0, 7)
        p.fill()
      }
    })
    k.put(wheel, new THREE.CylinderGeometry(1.62, 1.62, 0.07, 72), [k.lacquer(C.madder), k.lacquer("#ffffff", { map: disc, roughness: 0.6 }), k.lacquer(C.madder)]).rotation.set(Math.PI / 2, Math.PI / 2, 0)
    const sun = k.group(wheel, [0, 1.18, 0.1])
    k.put(sun, new THREE.SphereGeometry(0.2, 28, 20), k.lacquer(C.marigold)).scale.z = 0.6
    const ray = k.keep(new THREE.ConeGeometry(0.05, 0.15, 10))
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TURN
      const r = k.put(sun, ray, k.lacquer(i % 2 ? C.madder : "#f3b843"), [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0])
      r.rotation.z = a - Math.PI / 2
    }
    const crescent = new THREE.Shape()
    crescent.absarc(0, 0, 0.24, 0.5, TURN - 0.5, false)
    crescent.absarc(0.14, 0, 0.145, TURN - 0.95, 0.95, true)
    const moon = k.group(wheel, [0, -1.16, 0.08])
    const horn = new THREE.ExtrudeGeometry(crescent, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 28 })
    k.put(moon, horn, k.lacquer("#fff4d6", { emissive: "#ffe9b8", emissiveIntensity: 0.35 })).rotation.z = Math.PI + 0.35

    // Hills of snow, a home, two firs.
    const snow = k.matte(C.snow)
    const hill = k.keep(new THREE.SphereGeometry(1, 40, 20, 0, TURN, 0, Math.PI / 2))
    k.put(g, hill, k.matte("#c9d8f2"), [0.5, 0, -1.05]).scale.set(1.3, 0.78, 0.22)
    k.put(g, hill, snow, [-1.05, 0, -0.85]).scale.set(1.15, 0.6, 0.42)
    k.put(g, hill, snow, [0.35, 0, -0.62]).scale.set(1.25, 0.34, 0.42)
    house(k, g, [-0.98, 0.5, -0.66], { w: 0.5, h: 0.32, d: 0.36, wall: C.clay, tile: C.madder }).rotation.y = 0.22
    fir(k, g, [-0.42, 0.3, -0.62], 0.62)
    fir(k, g, [0.22, 0.28, -0.5], 0.46)

    // The cloud comes in on its strings.
    const cloud = k.group(g, [0, 2.1, -0.62])
    const puff = k.matte("#f4f7ff")
    for (const [x, y, r] of [[-0.42, 0, 0.2], [-0.16, 0.12, 0.28], [0.18, 0.08, 0.25], [0.44, -0.01, 0.18], [0, -0.06, 0.24]]) k.put(cloud, new THREE.SphereGeometry(r, 24, 18), puff, [x, y, 0]).scale.z = 0.72
    const thread = k.matte(C.cream)
    for (const x of [-0.3, 0.32]) rod(k, cloud, thread, [x, 0.15, 0], [x, 1.2, 0], 0.007)
    const flakes = snowfall(k, g, 56, 2.9, 2.05, [-0.95, -0.15])

    // The thermometer, and a flag that rides down with the red.
    const meter = k.group(g, [1.45, 0, -0.62])
    k.put(meter, k.block(0.62, 2.16, 0.12, 0.06), k.lacquer(C.cream), [0, 1.16, 0])
    k.put(meter, k.block(0.8, 0.12, 0.42, 0.04), k.lacquer(C.madder), [0, 0.06, 0])
    const level = (c: number) => 0.52 + (c / 25) * 1.45
    decal(k, meter, 0.6, 2.1, [0, 1.16, 0.064], 260, (p, W, H) => {
      const y = (c: number) => H - ((level(c) - 0.11) / 2.1) * H
      p.fillStyle = C.dark
      for (let c = 0; c <= 25; c += 1) p.fillRect(W * 0.6, y(c) - 2, c % 5 ? 14 : 26, 4)
      // The line that makes it a cold night.
      pill(p, W * 0.12, y(10) - 5, W * 0.78, 10, 5, C.marigold)
      for (const c of [0, 10, 20]) write(p, String(c), W * 0.87, y(c), 27, C.dark)
      flower(p, W * 0.5, 34, 24, C.madder, C.marigold)
    })
    const red = k.lacquer(C.red, { roughness: 0.2 })
    const tube = k.lacquer("#ffffff", { transparent: true, opacity: 0.45, roughness: 0.08, depthWrite: false })
    k.put(meter, new THREE.SphereGeometry(0.115, 24, 18), red, [-0.06, 0.36, 0.1])
    k.put(meter, new THREE.CapsuleGeometry(0.052, 1.56, 6, 16), tube, [-0.06, 1.24, 0.1], false)
    const column = k.put(meter, new THREE.CylinderGeometry(0.034, 0.034, 1, 14).translate(0, 0.5, 0), red, [-0.06, 0.38, 0.1], false)
    const flag = k.group(meter, [-0.06, 1, 0.12])
    const plate = k.group(flag, [-0.42, 0, 0.04])
    k.put(plate, k.block(0.62, 0.36, 0.05, 0.05), k.lacquer(C.indigo))
    decal(k, plate, 0.6, 0.34, [0, 0, 0.028], 360, (p, W, H) => write(p, "5 °C", W / 2, H * 0.54, 92, "#ffffff"))
    const sunny = decal(k, plate, 0.6, 0.34, [0, 0, -0.028], 360, (p, W, H) => flower(p, W / 2, H / 2, 50, C.marigold, C.cream))
    sunny.rotation.y = Math.PI
    rod(k, flag, k.lacquer(C.madder), [-0.14, 0, 0.02], [0, 0, 0], 0.018)

    return (t) => {
      const night = span(t, 1.2, 3.8)
      const dawn = span(t, 9.8, 12)
      const turn = (night + dawn) * Math.PI
      wheel.rotation.z = -turn
      sun.rotation.z = turn * 1.5
      moon.rotation.z = turn
      const cold = span(t, 1.8, 4.8) - span(t, 9.6, 11.4)
      const c = lerp(21, 5, cold)
      column.scale.y = level(c) - 0.38
      flag.position.y = level(c)
      plate.rotation.y = Math.PI * (1 - pop(t, 4.7, 0.7) + span(t, 9.4, 10))
      const inn = span(t, 1.6, 4) - span(t, 9.6, 11.6)
      cloud.position.x = lerp(-3.4, -0.35, inn) + Math.sin(t * 0.7) * 0.05
      cloud.rotation.z = Math.sin(t * 1.3) * 0.03
      flakes(t, Math.min(span(t, 3.2, 5), 1 - span(t, 9, 10.4)))
    }
  },
}

/* ------------------------------------------------------------------ 2. who lives where */

/** A dolls' house whose front opens. */
function openHouse(k: Kit, parent: THREE.Object3D, at: Spot, s: { w: number; h: number; d: number; wall: string; door: string; tile: string; inside: string; warm: number }) {
  const g = k.group(parent, at)
  const wall = k.matte(s.wall)
  const room = k.matte(s.inside, { emissive: "#ff9a3c", emissiveIntensity: s.warm })
  const rise = s.w * 0.4
  k.put(g, k.block(s.w + 0.14, 0.09, s.d + 0.2, 0.03), k.lacquer(C.madder), [0, 0.045, 0.02])
  k.put(g, k.block(s.w, s.h, 0.05, 0.01), room, [0, s.h / 2 + 0.08, -s.d / 2])
  for (const x of [-1, 1]) {
    k.put(g, k.block(0.06, s.h, s.d, 0.01), wall, [(x * s.w) / 2, s.h / 2 + 0.08, 0])
    k.put(g, k.block(0.02, s.h - 0.02, s.d - 0.04, 0.005), room, [x * (s.w / 2 - 0.035), s.h / 2 + 0.08, 0], false)
  }
  k.put(g, k.block(s.w, 0.05, s.d, 0.01), wall, [0, s.h + 0.07, 0])
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-s.w / 2, 0), new THREE.Vector2(s.w / 2, 0), new THREE.Vector2(0, rise)]), { depth: s.d, bevelEnabled: false })
  gable.translate(0, 0, -s.d / 2)
  const top = k.group(g, [0, s.h + 0.09, 0])
  k.put(top, gable, wall)
  decal(k, top, s.w * 0.5, rise * 0.7, [0, rise * 0.36, s.d / 2 + 0.004], 260, (p, W, H) => flower(p, W / 2, H * 0.5, H * 0.46, C.cream, C.marigold))
  roof(k, top, [0, 0, 0], s.w, s.d, rise, k.lacquer(s.tile), k.matte(C.snow))
  // Two leaves, hinged at the corners of the house.
  const leaves = [-1, 1].map((x) => {
    const hinge = k.group(g, [(x * s.w) / 2, 0.08, s.d / 2 + 0.02])
    const leaf = k.group(hinge, [(-x * s.w) / 4, s.h / 2, 0])
    k.put(leaf, k.block(s.w / 2 - 0.012, s.h, 0.05, 0.015), k.lacquer(s.wall))
    decal(k, leaf, s.w / 2 - 0.03, s.h - 0.02, [0, 0, 0.028], 260, (p, W, H) => {
      const inner = x < 0 ? W : 0
      p.fillStyle = s.door
      p.beginPath()
      p.roundRect(inner - W * 0.4, H * 0.34, W * 0.8, H, 12)
      p.fill()
      p.strokeStyle = C.cream
      p.lineWidth = 5
      p.stroke()
      p.fillStyle = C.cream
      for (let y = H * 0.45; y < H; y += 24) {
        p.beginPath()
        p.arc(inner - x * -1 * W * 0.28, y, 3.4, 0, 7)
        p.fill()
      }
      flower(p, W * (x < 0 ? 0.28 : 0.72), H * 0.4, W * 0.17, C.cream, C.marigold)
      p.fillStyle = C.madder
      p.fillRect(x < 0 ? 0 : W * 0.42, H * 0.88, W * 0.58, H * 0.12)
    })
    return { hinge, x }
  })
  return {
    g,
    top,
    open: (v: number) => {
      for (const { hinge, x } of leaves) hinge.rotation.y = x * v * 1.95
    },
  }
}

const household: Niche = {
  paint: "#c98427",
  built: true,
  lampSide: 1,
  need: 3.5,
  loop: 11,
  still: 5.4,
  build(k, g) {
    mural(k, g, 4.6, 2.7, [0, 1.55, -1.6], (p, W, H) => {
      p.lineWidth = 6
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI + (i / 18) * Math.PI
        p.beginPath()
        p.moveTo(W / 2 + Math.cos(a) * H * 0.55, H * 0.82 + Math.sin(a) * H * 0.55)
        p.lineTo(W / 2 + Math.cos(a) * H * (i % 2 ? 0.7 : 0.78), H * 0.82 + Math.sin(a) * H * (i % 2 ? 0.7 : 0.78))
        p.stroke()
      }
    })
    const big = openHouse(k, g, [-0.62, 0, -0.95], { w: 1.5, h: 1.05, d: 0.8, wall: "#e9d3a8", door: C.leaf, tile: C.madder, inside: "#c97f45", warm: 0.4 })
    const small = openHouse(k, g, [0.92, 0, -0.75], { w: 0.95, h: 0.82, d: 0.66, wall: "#c3b5a4", door: C.indigo, tile: "#7a4a36", inside: "#5d6a94", warm: 0.03 })
    const people = [
      doll(k, big.g, [-0.42, 0.09, 0.05], 0.84, { body: C.cream, hair: "#e9e4dc", veil: C.cream, trim: C.madder }),
      doll(k, big.g, [0.04, 0.09, 0.0], 0.94, { body: C.madder, hair: C.ink, veil: C.marigold, trim: C.marigold }),
      doll(k, big.g, [0.45, 0.09, 0.1], 0.56, { body: C.indigo, hair: C.ink, trim: C.cream }),
    ]
    const alone = doll(k, small.g, [0, 0.09, 0.04], 0.76, { body: "#6d7896", hair: "#eeeae2", trim: C.cream })
    const flakes = snowfall(k, g, 26, 3.2, 2.9, [-0.5, -0.1], 0.02)
    return (t) => {
      const a = pop(t, 1, 0.9) - span(t, 8.6, 9.6)
      const b = pop(t, 3.6, 0.9) - span(t, 9, 10)
      big.open(a)
      small.open(b)
      big.top.position.y = 1.14 + 0.06 * Math.abs(ring(t, 1.1, 9, 3))
      small.top.position.y = 0.91 + 0.05 * Math.abs(ring(t, 3.7, 9, 3))
      people.forEach((d, i) => {
        const hop = clamp01((t - 1.7 - i * 0.28) / 0.45)
        d.position.y = 0.09 + Math.sin(hop * Math.PI) * 0.13
        d.rotation.y = Math.sin(t * 1.1 + i * 2) * 0.22
      })
      // The one who lives alone is cold.
      const shiver = span(t, 4.4, 4.9) * (1 - span(t, 8.4, 9))
      alone.position.x = Math.sin(t * 46) * 0.009 * shiver
      alone.rotation.z = Math.sin(t * 39) * 0.012 * shiver
      alone.rotation.y = -0.3 + Math.sin(t * 0.8) * 0.12
      flakes(t, 1)
    }
  },
}

/* ------------------------------------------------------------------ 3. a score that explains itself */

const risk: Niche = {
  paint: "#70335a",
  built: true,
  lampSide: 1,
  need: 2.55,
  loop: 11,
  still: 6.2,
  build(k, g) {
    const brass = k.metal("#dba647")
    const dark = k.lacquer(C.madder)
    const PIVOT = 2.02
    mural(k, g, 2.1, 1.3, [0, 2.1, -1.55], (p, W, H) => {
      // The dial the needle swings over.
      const cx = W / 2
      const cy = H * 0.86
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * (1.18 + (i / 16) * 0.64)
        const r1 = H * 0.66
        const r2 = H * (i % 4 ? 0.74 : 0.82)
        p.lineWidth = i % 4 ? 5 : 9
        p.beginPath()
        p.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
        p.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2)
        p.stroke()
      }
    }, 0.75)
    k.put(g, k.turned([[0, 0], [0.5, 0], [0.52, 0.05], [0.42, 0.12], [0.16, 0.17], [0.1, 0.26]], 40), dark, [0, 0, -0.8])
    k.put(g, k.turned([[0.08, 0.2], [0.055, 0.5], [0.1, 0.62], [0.055, 0.74], [0.045, 1.5], [0.09, 1.62], [0.05, 1.72], [0.045, PIVOT - 0.02]], 28), brass, [0, 0, -0.8])
    const beam = k.group(g, [0, PIVOT, -0.8])
    k.put(beam, new THREE.SphereGeometry(0.085, 24, 18), brass, [0, 0, 0.02])
    const ARM = 0.82
    for (const s of [-1, 1]) {
      const half = k.put(beam, new THREE.CylinderGeometry(0.022, 0.045, ARM, 14), brass, [(s * ARM) / 2, 0, 0])
      half.rotation.z = -s * (Math.PI / 2)
      k.put(beam, new THREE.SphereGeometry(0.04, 14, 12), brass, [s * ARM, 0, 0])
    }
    const needle = k.put(beam, new THREE.ConeGeometry(0.03, 0.62, 10), k.lacquer(C.marigold), [0, 0.34, 0.02])
    needle.scale.z = 0.5
    const CHAIN = 1.05
    const pans = [-1, 1].map(() => {
      const p = k.group(g)
      k.put(p, k.turned([[0, 0], [0.2, 0.01], [0.36, 0.05], [0.41, 0.1], [0.395, 0.105], [0.34, 0.06], [0.18, 0.03], [0, 0.02]], 40), brass, [0, -CHAIN - 0.02, 0])
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TURN + Math.PI / 6
        rod(k, p, brass, [0, 0, 0], [Math.cos(a) * 0.39, -CHAIN + 0.08, Math.sin(a) * 0.4], 0.008)
      }
      return p
    })
    // Iron weights on the right. On the left, the reasons: each one drops in and tips the beam.
    k.put(pans[1], k.turned([[0, 0], [0.13, 0], [0.135, 0.03], [0.12, 0.2], [0.05, 0.22], [0.045, 0.26], [0.06, 0.29], [0, 0.31]], 24), k.metal("#8a8f9c"), [-0.08, -CHAIN + 0.01, 0.02])
    k.put(pans[1], k.turned([[0, 0], [0.085, 0], [0.09, 0.02], [0.08, 0.13], [0.03, 0.15], [0.04, 0.19], [0, 0.2]], 24), k.metal("#8a8f9c"), [0.15, -CHAIN + 0.03, 0.08])
    const reasons = [
      // Only what weighs on this one home. The cold counts for every home alike, so it isn't here.
      { words: ["75+"], color: C.marigold, ink: C.ink },
      { words: ["Alone"], color: C.cream, ink: C.madder },
      { words: ["No warm", "bedding"], color: C.indigo, ink: "#ffffff" },
    ].map(({ words, color, ink }, i) => {
      const b = k.group(pans[0], [0, 0, 0])
      const [wide, high] = words.length > 1 ? [0.74, 0.38] : [0.6, 0.235]
      k.put(b, k.block(wide, high, 0.34, 0.04), k.lacquer(color))
      decal(k, b, wide - 0.04, high - 0.035, [0, 0, 0.175], 420, (p, W, H) =>
        words.forEach((w, n) => write(p, w, W / 2, H * (words.length > 1 ? 0.49 : 0.56) + (n - (words.length - 1) / 2) * 62, words.length > 1 ? 72 : 78, ink)),
      )
      return { b, at: 1.4 + i * 1.35, y: -CHAIN + 0.0825 + i * 0.24 + high / 2, turn: [0.06, -0.09, 0.05][i] }
    })
    return (t) => {
      // Tilt is the sum of what each landing did, wobble and all.
      let tilt = -0.15
      for (const r of reasons) {
        const s = t - r.at
        if (s > 0) tilt += 0.115 * (1 - Math.exp(-2.6 * s) * Math.cos(6.5 * s))
      }
      tilt = lerp(tilt, -0.15, span(t, 9, 10.4))
      beam.rotation.z = tilt
      pans.forEach((p, i) => {
        const s = i ? 1 : -1
        p.position.set(s * ARM * Math.cos(tilt), PIVOT + s * ARM * Math.sin(tilt), -0.8)
        p.rotation.z = -0.25 * tilt + 0.02 * Math.sin(t * 2.2 + i)
      })
      for (const r of reasons) {
        const away = span(t, 8.4, 9.4)
        r.b.position.y = r.y + fall(t, r.at, 2) + away * 2.4
        r.b.rotation.y = r.turn + away * 1.4
        r.b.visible = t > r.at - 0.5 && away < 1
      }
    }
  },
}

/* ------------------------------------------------------------------ 4. the watch list */

const watchlist: Niche = {
  paint: "#256b5e",
  built: true,
  lampSide: 1,
  need: 2.4,
  loop: 11,
  still: 4.6,
  build(k, g) {
    mural(k, g, 2.1, 1.2, [0, 2.1, -1.55], (p, W, H) => {
      p.lineWidth = 5
      for (let i = 0; i < 7; i++) {
        const x = W * (0.08 + i * 0.14)
        const y = H * (0.42 - Math.sin((i / 6) * Math.PI) * 0.24)
        p.beginPath()
        p.moveTo(x - 20, y)
        p.lineTo(x, y - 20)
        p.lineTo(x + 20, y)
        p.moveTo(x - 14, y - 2)
        p.lineTo(x - 14, y + 20)
        p.lineTo(x + 14, y + 20)
        p.lineTo(x + 14, y - 2)
        p.stroke()
      }
    })
    const board = k.group(g, [0, 0.16, -0.95])
    board.rotation.x = -0.09
    const rows = [1.9, 1.39, 0.88, 0.37]
    k.put(board, k.block(1.86, 2.3, 0.12, 0.08), k.lacquer("#6f4529"), [0, 1.14, 0])
    decal(k, board, 1.8, 2.24, [0, 1.14, 0.063], 260, (p, W, H) => {
      p.strokeStyle = C.cream
      p.globalAlpha = 0.85
      p.lineWidth = 4
      p.setLineDash([2, 13])
      p.lineCap = "round"
      p.beginPath()
      p.roundRect(12, 12, W - 24, H - 24, 18)
      p.stroke()
      p.setLineDash([])
      p.globalAlpha = 1
      rows.forEach((y, i) => {
        const v = H - ((y - 0.02) / 2.24) * H
        pill(p, W * 0.2, v - 52, W * 0.74, 104, 18, "#4d2e1c")
        write(p, String(i + 1), W * 0.12, v + 4, 62, C.cream)
      })
    })
    k.put(g, k.block(1.5, 0.16, 0.5, 0.05), k.lacquer(C.madder), [0, 0.08, -0.9])
    const homes = [
      { tile: C.indigo, knob: "#e0a52f", wall: "#eadbbd" },
      { tile: "#6b7c48", knob: "#2f8f80", wall: "#eadbbd" },
      { tile: C.madder, knob: C.red, wall: "#f8ecd2" },
      { tile: C.plum, knob: "#e0a52f", wall: "#eadbbd" },
    ].map((h, i) => {
      const tile = k.group(board)
      k.put(tile, k.block(1.32, 0.42, 0.13, 0.05), k.lacquer(h.wall))
      decal(k, tile, 1.28, 0.38, [0, 0, 0.068], 260, (p, W, H) => {
        pill(p, W * 0.36, H * 0.26, W * (0.3 + (i % 3) * 0.04), 15, 7, "#8c6b4b")
        pill(p, W * 0.36, H * 0.56, W * (0.24 - (i % 2) * 0.06), 11, 5, "#c2a580")
      })
      const mini = house(k, tile, [-0.43, -0.16, 0.12], { w: 0.28, h: 0.17, d: 0.12, wall: "#fff3da", tile: h.tile, snow: false })
      mini.scale.setScalar(0.98)
      const knob = k.group(tile, [0.48, 0, 0.09])
      const turn = k.put(knob, new THREE.CylinderGeometry(0.115, 0.125, 0.09, 28), k.lacquer(h.knob))
      turn.rotation.x = Math.PI / 2
      const tick = bigTick(k, knob, [0, 0, 0.05], 0.17, k.lacquer("#ffffff"))
      return { tile, knob, tick }
    })
    // Places over time: the urgent home climbs to the top, then the next most at risk.
    const orders: [number, number[]][] = [
      [0, [1, 2, 3, 4]],
      [1.2, [2, 3, 1, 4]],
      [3.1, [3, 4, 1, 2]],
      [8.8, [1, 2, 3, 4]],
    ]
    return (t) => {
      homes.forEach((h, i) => {
        let place = orders[0][1][i]
        let out = 0
        for (let j = 1; j < orders.length; j++) {
          const [at, to] = orders[j]
          const go = span(t, at + (place > to[i] ? 0 : 0.12), at + 1.1)
          const from = place
          place = lerp(from, to[i], go)
          out += Math.sin(go * Math.PI) * Math.max(0, from - to[i]) * 0.17
        }
        h.tile.position.set(0.16, lerp(rows[0], rows[3], (place - 1) / 3), 0.12 + out)
        h.tile.rotation.y = -out * 0.35
        // Seen: the first two get their ticks.
        const seen = i === 2 ? 5 : i === 3 ? 6.3 : 99
        h.tick.scale.setScalar(Math.max(0.0001, 0.17 * pop(t, seen, 0.5) * (1 - span(t, 8.2, 8.7))))
        h.knob.scale.setScalar(1 + 0.16 * Math.sin(clamp01((t - seen) / 0.45) * Math.PI))
      })
    }
  },
}

/* ------------------------------------------------------------------ 5. an app for the ASHA */

const field: Niche = {
  paint: "#b4522a",
  built: true,
  lampSide: -1,
  need: 2.4,
  loop: 10.8,
  still: 1.2,
  build(k, g) {
    mural(k, g, 2.2, 2.7, [0, 1.5, -1.6], (p, W, H) => {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 12 + j * 6; i++) {
          const a = (i / (12 + j * 6)) * TURN
          const r = 150 + j * 34
          p.beginPath()
          p.ellipse(W / 2 + Math.cos(a) * r * 0.92, H * 0.5 + Math.sin(a) * r * 1.15, j % 2 ? 4 : 9, 4, a, 0, 7)
          p.fill()
        }
    })
    k.put(g, k.turned([[0, 0], [0.52, 0], [0.55, 0.05], [0.46, 0.11], [0.3, 0.14], [0.24, 0.2], [0.26, 0.24], [0, 0.24]], 44), k.lacquer(C.marigold), [0, 0, -0.85])
    k.put(g, new THREE.TorusGeometry(0.5, 0.018, 8, 44), k.lacquer(C.madder), [0, 0.085, -0.85], false).rotation.x = Math.PI / 2
    const phone = k.group(g, [0, 1.4, -0.85])
    k.put(phone, k.block(1.16, 2.26, 0.15, 0.075), k.lacquer("#1c2b4a", { roughness: 0.25 }))
    // The back of the phone is painted like the back of a truck.
    const cover = decal(k, phone, 1.06, 2.14, [0, 0, -0.078], 200, (p, W, H) => {
      pill(p, 0, 0, W, H, 26, C.madder)
      p.strokeStyle = C.marigold
      p.lineWidth = 7
      p.strokeRect(22, 22, W - 44, H - 44)
      for (const [y, r] of [[0.24, 46], [0.5, 66], [0.76, 46]]) flower(p, W / 2, H * y, r, C.cream, C.marigold)
      for (const y of [0.13, 0.37, 0.63, 0.87]) for (const x of [0.24, 0.76]) flower(p, W * x, H * y, 24, C.marigold, C.cream)
    })
    cover.rotation.y = Math.PI
    const PX = 330
    const top = (p: Pen, W: number) => {
      pill(p, 0, 0, W, 60, 0, "#1c2b4a")
      write(p, "कवच", 26, 33, 32, "#ffffff", HINDI, "left")
    }
    // Her three screens, with the app's own words.
    const screens = [
      (p: Pen, W: number, H: number) => {
        p.fillStyle = "#f8f6f1"
        p.fillRect(0, 0, W, H)
        top(p, W)
        write(p, "आज रात 5°C तक ठंड", 22, 98, 33, "#1c2b4a", HINDI, "left")
        for (const [i, code] of ["H-07", "H-12", "H-15"].entries()) {
          const y = 132 + i * 112
          pill(p, 18, y, W - 36, 100, 16, "#ffffff")
          pill(p, 18, y, 10, 100, 5, i ? "#e0a52f" : C.red)
          write(p, code, 46, y + 34, 34, "#1c2b4a", LATIN, "left")
          pill(p, 46, y + 60, 190 - i * 24, 11, 5, "#b9bfcc")
          pill(p, 46, y + 78, 130 + i * 20, 9, 4, "#d6dae3")
          if (!i) {
            pill(p, W - 126, y + 18, 92, 36, 18, "#fbe2de")
            write(p, "ज़रूरी", W - 80, y + 38, 24, "#a3271d", HINDI)
          }
        }
      },
      (p: Pen, W: number, H: number) => {
        p.fillStyle = "#f8f6f1"
        p.fillRect(0, 0, W, H)
        top(p, W)
        write(p, "खतरे के संकेत", 22, 98, 34, "#1c2b4a", HINDI, "left")
        for (let i = 0; i < 4; i++) {
          const y = 132 + i * 84
          const on = i === 1
          pill(p, 18, y, W - 36, 72, 14, on ? "#fbe2de" : "#ffffff")
          p.lineWidth = 4
          p.strokeStyle = on ? C.red : "#9aa4b8"
          p.beginPath()
          p.roundRect(36, y + 18, 36, 36, 8)
          if (on) {
            p.fillStyle = C.red
            p.fill()
          } else p.stroke()
          if (on) tickMark(p, 54, y + 36, 22, "#ffffff")
          pill(p, 92, y + 24, 190 - (i % 3) * 34, 12, 6, "#7d879c")
          pill(p, 92, y + 43, 116 + (i % 2) * 30, 9, 4, "#c6ccd8")
        }
      },
      (p: Pen, W: number, H: number) => {
        p.fillStyle = "#f8f6f1"
        p.fillRect(0, 0, W, H)
        top(p, W)
        pill(p, 18, 78, W - 36, 176, 20, C.red)
        p.fillStyle = "#ffffff"
        p.beginPath()
        p.moveTo(W / 2 - 104, 182)
        p.lineTo(W / 2 - 66, 116)
        p.lineTo(W / 2 - 28, 182)
        p.fill()
        write(p, "!", W / 2 - 66, 160, 42, C.red)
        write(p, "गंभीर", W / 2 + 46, 142, 52, "#ffffff", HINDI)
        write(p, "RED", W / 2 + 46, 194, 36, "#ffffff")
        pill(p, 18, 272, W - 36, 148, 18, "#ffffff")
        write(p, "CHO का जवाब", 40, 308, 29, "#5b6780", HINDI, "left", 600)
        pill(p, 38, 336, W - 76, 64, 16, "#d8f0e6")
        write(p, "आज लाएँ", W / 2, 370, 36, "#14613d", HINDI)
      },
    ].map((draw) => {
      const s = decal(k, phone, 1.04, 2.1, [0, 0, 0.079], PX, (p, W, H) => {
        p.beginPath()
        p.roundRect(0, 0, W, H, 30)
        p.clip()
        draw(p, W, H)
      })
      const m = s.material as THREE.MeshStandardMaterial
      // A screen gives light: it shouldn't dim where the toys do.
      m.emissive.set("#ffffff")
      m.emissiveMap = m.map
      m.emissiveIntensity = 0.42
      return s
    })
    const buttons = ["विज़िट शुरू करें", "नतीजा देखें", "सूची पर वापस"].map((word, i) => {
      const b = k.group(phone, [0, -0.83, 0.1])
      k.put(b, k.block(0.9, 0.26, 0.1, 0.05), k.lacquer(i === 2 ? "#3c5488" : C.green))
      decal(k, b, 0.86, 0.22, [0, 0, 0.052], 420, (p, W, H) => write(p, word, W / 2, H * 0.55, 50, "#ffffff", HINDI))
      return b
    })
    return (t) => {
      const part = 3.6
      const i = Math.floor(t / part) % 3
      const s = t - i * part
      const spin = span(s, 2.5, part)
      const shown = spin < 0.5 ? i : (i + 1) % 3
      screens.forEach((x, j) => (x.visible = j === shown))
      buttons.forEach((b, j) => {
        b.visible = j === shown
        b.position.z = 0.1 - (j === i ? 0.055 * Math.sin(clamp01((s - 1.95) / 0.42) * Math.PI) : 0)
      })
      phone.rotation.y = spin * TURN - 0.16 + Math.sin(t * 0.9) * 0.09
      phone.position.y = 1.43 + Math.sin(spin * Math.PI) * 0.08
    }
  },
}

/* ------------------------------------------------------------------ 6. camera breath count */

const BREATH = 60 / 34

const cameraCount: Niche = {
  paint: "#1f7a86",
  built: true,
  lampSide: -1,
  need: 5,
  depth: 1.9,
  loop: BREATH * 11,
  still: BREATH * 6.45,
  build(k, g) {
    mural(k, g, 4.6, 1.6, [0, 2.1, -1.8], (p, W, H) => {
      p.lineWidth = 5
      for (let j = 0; j < 4; j++) {
        p.globalAlpha = 0.75 - j * 0.15
        p.beginPath()
        for (let x = 0; x <= W; x += 6) p.lineTo(x, H * (0.3 + j * 0.13) + Math.sin(x / 34 + j * 0.7) * 17 * Math.sin((x / W) * Math.PI))
        p.stroke()
      }
    })
    /* the bed */
    const bed = k.group(g, [-1.28, 0, -0.95])
    const wood = k.lacquer(C.madder)
    const leg = k.keep(k.turned([[0, 0], [0.05, 0], [0.065, 0.08], [0.04, 0.16], [0.07, 0.26], [0.045, 0.36], [0.06, 0.46], [0.05, 0.56], [0.03, 0.62], [0, 0.63]], 18))
    for (const x of [-0.98, 0.98]) for (const z of [-0.42, 0.42]) k.put(bed, leg, wood, [x, 0, z])
    k.put(bed, k.block(2.02, 0.09, 0.9, 0.03), k.lacquer(C.wood), [0, 0.42, 0])
    k.put(bed, k.block(1.94, 0.12, 0.82, 0.05), k.matte("#eadfc9"), [0, 0.51, 0])
    const pillow = k.put(bed, new THREE.SphereGeometry(1, 28, 18), k.matte(C.ice), [-0.68, 0.62, 0])
    pillow.scale.set(0.24, 0.09, 0.3)
    // Asleep on the back, face turned a little towards us.
    const head = k.group(bed, [-0.64, 0.79, 0.04])
    head.rotation.set(0.5, 0, 0.12)
    k.put(head, new THREE.SphereGeometry(0.175, 30, 22), k.lacquer(C.skin, { roughness: 0.6 }))
    const cap = k.put(head, new THREE.SphereGeometry(0.192, 30, 16, 0, TURN, 0, Math.PI * 0.46), k.matte(C.marigold))
    cap.rotation.z = Math.PI / 2 + 0.1
    const brim = k.put(head, new THREE.TorusGeometry(0.183, 0.026, 10, 34), k.matte(C.cream), [-0.012, 0, 0])
    brim.rotation.y = Math.PI / 2
    k.put(head, new THREE.SphereGeometry(0.05, 14, 10), k.matte(C.cream), [-0.215, 0.02, 0])
    const ink = k.lacquer(C.ink)
    for (const y of [-0.062, 0.062]) {
      const lid = k.put(head, new THREE.TorusGeometry(0.03, 0.0065, 6, 14, Math.PI), ink, [0.05, y, 0.158], false)
      lid.rotation.set(0, 0.3, -Math.PI / 2)
    }
    k.put(head, new THREE.SphereGeometry(0.02, 10, 8), k.lacquer(C.skin), [0.085, 0, 0.152], false)
    /* the quilt, which rises and falls */
    const cloth = k.paint(840, 600, (p) => {
      const colors = [C.madder, C.cream, C.indigo, C.marigold, C.leaf, "#c8643a"]
      const n = 120
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 7; x++) {
          const c = (x * 2 + y * 3 + ((x * y) % 2)) % 6
          p.fillStyle = colors[c]
          p.fillRect(x * n, y * n, n, n)
          if ((x + y) % 2) flower(p, x * n + 60, y * n + 60, 38, c === 1 ? C.madder : C.cream, c === 3 ? C.madder : C.marigold)
          else {
            p.strokeStyle = c === 1 ? C.indigo : C.cream
            p.lineWidth = 7
            p.strokeRect(x * n + 34, y * n + 34, 52, 52)
          }
        }
      p.strokeStyle = "rgb(250 238 214 / 0.9)"
      p.lineWidth = 4
      p.setLineDash([12, 9])
      for (let i = 0; i <= 7; i++) {
        p.strokeRect(i * n - 8, -10, 16, 640)
        p.strokeRect(-10, i * n - 8, 900, 16)
      }
    })
    // Folded back to the waist, so the phone sees the tummy rise and not the quilt.
    const EDGE = 0.3
    cloth.repeat.x = (1 - EDGE) / 1.42
    cloth.offset.x = (EDGE + 0.42) / 1.42
    const ACROSS = 24
    const DOWN = 26
    const quilt = k.put(bed, new THREE.PlaneGeometry(1, 1, ACROSS, DOWN), k.matte("#ffffff", { map: cloth, side: THREE.DoubleSide }))
    quilt.frustumCulled = false
    const TURNED = 10
    const lining = k.put(bed, new THREE.PlaneGeometry(1, 1, TURNED, DOWN), k.matte("#f0dfbd", { side: THREE.DoubleSide }))
    lining.frustumCulled = false
    const SHIRT = "#d4623c"
    const shirt = k.paint(400, 260, (p) => {
      p.fillStyle = SHIRT
      p.fillRect(0, 0, 400, 260)
      p.fillStyle = C.cream
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 11; x++) {
          p.beginPath()
          p.arc(16 + x * 37 + (y % 2) * 18, 16 + y * 38, 4.6, 0, 7)
          p.fill()
        }
    })
    const LONG = 24
    const ROUND = 16
    const torso = k.put(bed, new THREE.PlaneGeometry(1, 1, LONG, ROUND), k.matte("#ffffff", { map: shirt, side: THREE.DoubleSide }))
    torso.frustumCulled = false
    k.put(bed, new THREE.SphereGeometry(0.15, 22, 16), k.matte(SHIRT), [-0.42, 0.67, 0]).scale.set(1.1, 0.8, 1.25)
    const sleeve = k.put(bed, new THREE.CapsuleGeometry(0.052, 0.2, 6, 14), k.matte(SHIRT), [-0.27, 0.655, 0.23])
    sleeve.rotation.set(0, -0.3, Math.PI / 2 - 0.22)
    const forearm = k.put(bed, new THREE.CapsuleGeometry(0.038, 0.16, 6, 14), k.lacquer(C.skin, { roughness: 0.6 }), [-0.03, 0.62, 0.285])
    forearm.rotation.set(0, -0.1, Math.PI / 2 - 0.06)
    const bell = (d: number, w: number) => Math.exp(-((d / w) ** 2))
    const body = (x: number, breath: number) => 0.16 * bell(x + 0.28, 0.2) + (0.21 + 0.075 * breath) * bell(x - 0.05, 0.27) + 0.17 * bell(x - 0.45, 0.28) + 0.14 * bell(x - 0.78, 0.14)
    const lay = (breath: number) => {
      const skinAt = torso.geometry.attributes.position
      for (let j = 0, n = 0; j <= ROUND; j++)
        for (let i = 0; i <= LONG; i++, n++) {
          const x = lerp(-0.5, 0.5, i / LONG)
          const a = Math.PI * (1 - j / ROUND)
          const wide = 0.13 + 0.05 * bell(x + 0.26, 0.2) + (0.06 + 0.012 * breath) * bell(x - 0.05, 0.27)
          skinAt.setXYZ(n, x, 0.575 + Math.sin(a) ** 0.85 * body(x, breath), Math.cos(a) * wide)
        }
      skinAt.needsUpdate = true
      torso.geometry.computeVertexNormals()
      const drape = (mesh: THREE.Mesh, across: number, place: (u: number) => [number, number]) => {
        const at = mesh.geometry.attributes.position
        for (let j = 0, n = 0; j <= DOWN; j++)
          for (let i = 0; i <= across; i++, n++) {
            const [x, lift] = place(i / across)
            const s = (j / DOWN) * 1.3
            const z = -0.43 + Math.min(s, 0.88)
            const hang = Math.max(0, s - 0.88)
            const out = clamp01(hang / 0.08)
            const over = 1 / (1 + (z / 0.25) ** 4)
            const fold = Math.sin(x * 15 + 0.6) * 0.6 + Math.sin(x * 26) * 0.3
            at.setXYZ(
              n,
              x,
              0.6 + body(x, breath) * over + 0.006 * Math.sin(x * 14 + z * 9) - hang * (1 - 0.06 * fold) + lift * (1 - out),
              z + Math.min(hang, 0.04) + hang * 0.14 * fold + lift * out,
            )
          }
        at.needsUpdate = true
        mesh.geometry.computeVertexNormals()
      }
      drape(quilt, ACROSS, (u) => [lerp(EDGE, 1.0, u), 0])
      // Round the fold, then lying back on the quilt.
      drape(lining, TURNED, (u) => {
        const round = Math.min(1, u / 0.24)
        return [EDGE + u * 0.19 - 0.02 * Math.sin(round * Math.PI), 0.05 * Math.sqrt(1 - (1 - round) ** 2) * (1 - 0.4 * u)]
      })
    }
    /* the phone, on its arm */
    const iron = k.lacquer(C.dark)
    k.put(g, k.turned([[0, 0], [0.2, 0], [0.21, 0.04], [0.09, 0.08], [0.05, 0.12]], 28), iron, [0.1, 0, -1.15])
    rod(k, g, iron, [0.1, 0.08, -1.15], [0.1, 2.06, -1.15], 0.032)
    rod(k, g, iron, [0.13, 2.05, -1.15], [-1.0, 2.05, -0.95], 0.026)
    k.put(g, new THREE.SphereGeometry(0.055, 16, 12), k.metal("#dba647"), [0.1, 2.06, -1.15])
    const phone = k.group(g, [-1.16, 1.98, -0.9])
    phone.rotation.set(0.42, 0, 0)
    k.put(phone, k.block(0.46, 0.07, 0.86, 0.035), k.lacquer("#1c2b4a", { roughness: 0.25 }))
    const view = k.paint(168, 320, (p) => {
      p.fillStyle = "#12264a"
      p.fillRect(0, 0, 168, 320)
      p.fillStyle = "#eadfc9"
      p.fillRect(0, 168, 168, 62)
      p.fillStyle = SHIRT
      p.beginPath()
      p.ellipse(74, 178, 66, 62, 0, Math.PI, TURN)
      p.fill()
      pill(p, 122, 120, 46, 110, 8, C.cream)
      pill(p, 138, 120, 30, 110, 4, C.madder)
      p.strokeStyle = "#a8ecff"
      p.lineWidth = 7
      p.strokeRect(24, 76, 120, 148)
      p.beginPath()
      for (let x = 14; x <= 154; x += 4) p.lineTo(x, 270 + Math.sin(x / 11) * 17)
      p.stroke()
    })
    k.put(phone, new THREE.PlaneGeometry(0.42, 0.8), k.lit("#ffffff", { map: view }), [0, 0.037, 0], false).rotation.x = -Math.PI / 2
    k.put(phone, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), k.metal("#c9d3e6"), [0, -0.04, -0.24])
    const look = k.lit("#bff0ff", { transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    const beam = k.put(g, new THREE.CylinderGeometry(0.06, 0.44, 1.1, 40, 1, true), look, [-1.19, 1.39, -0.92], false)
    const spot = k.put(bed, new THREE.TorusGeometry(0.2, 0.012, 8, 40), k.lit("#c9f4ff"), [0.07, 0.86, 0.04], false)
    spot.rotation.x = -Math.PI / 2 + 0.12
    /* the wave it sees, as beads on a wire */
    const N = 30
    const bead = new THREE.InstancedMesh(k.keep(new THREE.SphereGeometry(0.034, 14, 10)), k.lacquer("#ffffff"), N)
    k.keep(bead)
    bead.frustumCulled = false
    for (let i = 0; i < N; i++) bead.setColorAt(i, new THREE.Color(i % 5 ? C.ice : C.marigold))
    bead.castShadow = true
    g.add(bead)
    const m = new THREE.Matrix4()
    /* the abacus: one bead for every breath */
    const frame = k.group(g, [1.38, 0, -0.85])
    const post = k.lacquer(C.madder)
    for (const x of [-0.82, 0.82]) k.put(frame, k.block(0.11, 1.3, 0.14, 0.04), post, [x, 0.65, 0])
    for (const y of [0.07, 1.27]) k.put(frame, k.block(1.84, 0.12, 0.16, 0.04), post, [0, y, 0])
    const wire = k.metal("#dba647")
    const ball = k.keep(k.turned([[0, -0.06], [0.06, -0.06], [0.115, 0], [0.06, 0.06], [0, 0.06]], 22))
    const rows = [1.0, 0.67, 0.34].map((y, r) => {
      rod(k, frame, wire, [-0.78, y, 0], [0.78, y, 0], 0.012)
      const paint = k.lacquer([C.marigold, C.cream, C.ice][r])
      return Array.from({ length: 10 }, (_, i) => {
        const b = k.put(frame, ball, paint, [0, y, 0])
        b.rotation.z = Math.PI / 2
        // Ten already counted below.
        if (r) b.position.x = r === 1 ? -0.7 + i * 0.118 : 0.7 - (9 - i) * 0.118
        return b
      })
    })
    const sign = k.group(frame, [0, 1.56, 0])
    k.put(sign, k.block(0.98, 0.42, 0.09, 0.06), k.lacquer(C.cream))
    decal(k, sign, 0.94, 0.38, [0, 0, 0.048], 320, (p, W, H) => {
      write(p, "34", W * 0.25, H * 0.56, 98, C.ink)
      write(p, "a minute", W * 0.71, H * 0.6, 35, "#6b4128", LATIN, "center", 600)
    })
    for (const x of [-0.3, 0.3]) rod(k, frame, post, [x, 1.3, 0], [x, 1.4, 0], 0.02)

    return (t) => {
      const b = t / BREATH
      const p = b % 1
      // Quicker in than out, with a short rest, as a sleeping child breathes.
      const chest = p < 0.42 ? -Math.cos((p / 0.42) * Math.PI) : Math.cos(Math.min(1, (p - 0.42) / 0.48) * Math.PI)
      lay(chest)
      spot.position.y = 0.865 + 0.07 * chest
      spot.scale.setScalar(1 + 0.05 * chest)
      look.opacity = 0.11 + 0.04 * chest
      beam.scale.x = beam.scale.z = 1 + 0.02 * chest
      for (let i = 0; i < N; i++) {
        const q = (((b - i * 0.085) % 1) + 1) % 1
        const y = q < 0.42 ? -Math.cos((q / 0.42) * Math.PI) : Math.cos(Math.min(1, (q - 0.42) / 0.48) * Math.PI)
        m.makeTranslation(0.42 + i * 0.066, 2.28 + 0.16 * y, -0.95)
        bead.setMatrixAt(i, m)
      }
      bead.instanceMatrix.needsUpdate = true
      // Ten breaths, ten beads, then the row runs back.
      const back = span(b, 10.2, 10.9)
      rows[0].forEach((ball10, i) => {
        const go = clamp01((b - i - 0.36) / 0.3)
        const to = 0.7 - i * 0.118
        const from = 0.7 - i * 0.118 - 0.34
        ball10.position.x = lerp(from, to, go * go * (3 - 2 * go) * (1 - back))
      })
      sign.rotation.z = 0.02 * Math.sin(t * 1.4)
    }
  },
}

/* ------------------------------------------------------------------ 7. danger signs */

const triage: Niche = {
  paint: "#97281f",
  built: true,
  lampSide: 1,
  need: 3.4,
  loop: 10,
  still: 4.3,
  build(k, g) {
    mural(k, g, 2, 2, [0.78, 1.9, -1.6], (p, W, H) => {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TURN
        p.lineWidth = i % 2 ? 4 : 8
        p.beginPath()
        p.moveTo(W / 2 + Math.cos(a) * 112, H / 2 + Math.sin(a) * 112)
        p.lineTo(W / 2 + Math.cos(a) * (i % 2 ? 150 : 178), H / 2 + Math.sin(a) * (i % 2 ? 150 : 178))
        p.stroke()
      }
    })
    const signs = ["Very drowsy", "Not able to drink", "Chest indrawing"]
    const board = k.group(g, [-0.72, 0.12, -0.9])
    board.rotation.set(-0.08, 0.12, 0)
    k.put(board, k.block(1.66, 2.1, 0.11, 0.07), k.lacquer(C.wood), [0, 1.05, 0])
    const rows = [1.34, 0.86, 0.38]
    decal(k, board, 1.52, 1.96, [0, 1.05, 0.058], 300, (p, W, H) => {
      pill(p, 0, 0, W, H, 22, C.cream)
      write(p, "Danger signs", W / 2, H * 0.115, 50, C.madder)
      p.fillStyle = C.madder
      p.fillRect(W * 0.08, H * 0.2, W * 0.84, 5)
      rows.forEach((y, i) => {
        const v = H - ((y - 0.07) / 1.96) * H
        p.strokeStyle = C.ink
        p.lineWidth = 6
        p.beginPath()
        p.roundRect(W * 0.06, v - 29, 58, 58, 10)
        p.stroke()
        write(p, signs[i], W * 0.235, v + 3, 43, C.ink, LATIN, "left", 600)
      })
    })
    k.put(board, k.turned([[0, 0], [0.09, 0], [0.11, 0.06], [0.06, 0.12], [0, 0.13]], 20), k.metal("#dba647"), [0, 2.02, 0.06]).rotation.x = Math.PI / 2
    const ticks = [0, 1].map((i) => bigTick(k, board, [-0.55, rows[i] + 0.0, 0.07], 0.26, k.lacquer(C.red)))

    const hook = k.group(g, [0.95, 2.92, -0.78])
    const brass = k.metal("#dba647")
    rod(k, hook, brass, [0, 0, 0], [0, -0.42, 0], 0.016)
    k.put(hook, k.turned([[0, 0.02], [0.05, 0.02], [0.1, -0.04], [0.2, -0.12], [0.25, -0.34], [0.3, -0.56], [0.38, -0.66], [0.37, -0.69], [0.3, -0.63], [0.2, -0.36], [0, -0.16]].map(([r, y]) => [r, y - 0.42]) as [number, number][], 44), brass)
    for (const [r, y] of [[0.252, -0.72], [0.3, -0.95]]) k.put(hook, new THREE.TorusGeometry(r, 0.012, 8, 44), brass, [0, y, 0], false).rotation.x = Math.PI / 2
    const clapper = k.group(hook, [0, -0.6, 0])
    rod(k, clapper, brass, [0, 0, 0], [0, -0.52, 0], 0.014)
    k.put(clapper, new THREE.SphereGeometry(0.075, 18, 14), brass, [0, -0.55, 0])
    // The plate on the bell rope: GREEN until a sign is ticked, whatever the breath count said.
    const rope = k.group(g, [0.95, 1.12, -0.7])
    const cord = k.matte(C.cream)
    for (const x of [-0.3, 0.3]) rod(k, rope, cord, [x * 0.5, 0.16, 0], [x, -0.22, 0], 0.009)
    const plate = k.group(rope, [0, -0.42, 0])
    k.put(plate, k.block(1.02, 0.44, 0.08, 0.07), k.lacquer(C.cream))
    const side = (word: string, color: string, sign: (p: Pen, x: number, y: number) => void) =>
      decal(k, plate, 0.96, 0.38, [0, 0, 0.042], 340, (p, W, H) => {
        pill(p, 0, 0, W, H, 20, color)
        sign(p, W * 0.19, H / 2)
        write(p, word, W * 0.62, H * 0.56, word.length > 4 ? 64 : 80, "#ffffff")
      })
    const bad = side("RED", C.red, (p, x, y) => {
      p.fillStyle = "#ffffff"
      p.beginPath()
      p.moveTo(x - 38, y + 32)
      p.lineTo(x, y - 36)
      p.lineTo(x + 38, y + 32)
      p.fill()
      write(p, "!", x, y + 10, 46, C.red)
    })
    const good = side("GREEN", "#1b7f7c", (p, x, y) => tickMark(p, x, y, 46, "#ffffff", 13))
    good.position.z = -0.042
    good.rotation.y = Math.PI
    // Sound, as rings cut from cream card.
    const waves = [0, 1, 2].map((i) => {
      const w = k.group(g, [0.95, 2.1, -0.85])
      const mat = k.lit("#ffe3b0", { transparent: true, depthWrite: false })
      for (const a of [-0.42, Math.PI - 0.42]) k.put(w, new THREE.TorusGeometry(0.46 + i * 0.16, 0.016, 8, 24, 0.84), mat, [0, 0, 0], false).rotation.z = a
      return { w, mat }
    })
    return (t) => {
      ticks.forEach((m, i) => m.scale.setScalar(Math.max(0.0001, 0.26 * pop(t, 1.6 + i * 2.4, 0.45) * (1 - span(t, 8.6, 9.1)))))
      let swing = 0.015 * Math.sin(t * 1.6)
      for (const at of [1.9, 4.3]) swing += 0.34 * ring(t, at, 6.4, 0.75)
      swing *= 1 - span(t, 8.4, 9.2)
      hook.rotation.z = swing
      clapper.rotation.z = -swing * 1.25
      rope.rotation.z = 0.12 * ring(t, 2.1, 5, 1.2) + 0.015 * Math.sin(t * 1.2)
      plate.rotation.y = Math.PI * (1 - pop(t, 2.1, 0.8) + span(t, 8.8, 9.6))
      const plateFront = Math.cos(plate.rotation.y) > 0
      bad.visible = plateFront
      good.visible = !plateFront
      waves.forEach(({ w, mat }, i) => {
        let o = 0
        for (const at of [1.95, 2.95, 4.35, 5.35]) {
          const x = (t - at - i * 0.16) / 0.85
          if (x > 0 && x < 1) o = Math.max(o, Math.sin(x * Math.PI))
        }
        mat.opacity = o * 0.85
        w.visible = o > 0.01
        w.scale.setScalar(1 + 0.05 * o)
      })
    }
  },
}

/* ------------------------------------------------------------------ 8. blankets and safer heating */

const support: Niche = {
  paint: "#7d3049",
  built: true,
  lampSide: 1,
  need: 2.5,
  loop: 11,
  still: 5.6,
  build(k, g) {
    // In front of the curve of the wall, which hid the roof on phones.
    mural(k, g, 2.1, 1.7, [0, 1.84, -1.28], (p, W, H) => {
      p.lineWidth = 5
      p.beginPath()
      p.moveTo(W * 0.56, H * 0.46)
      p.lineTo(W * 0.74, H * 0.2)
      p.lineTo(W * 0.92, H * 0.46)
      p.moveTo(W * 0.6, H * 0.42)
      p.lineTo(W * 0.6, H * 0.74)
      p.lineTo(W * 0.88, H * 0.74)
      p.lineTo(W * 0.88, H * 0.42)
      p.stroke()
      p.beginPath()
      p.roundRect(W * 0.1, H * 0.44, W * 0.26, H * 0.12, 10)
      p.roundRect(W * 0.1, H * 0.58, W * 0.26, H * 0.12, 10)
      p.stroke()
      p.beginPath()
      p.moveTo(W * 0.41, H * 0.58)
      p.lineTo(W * 0.53, H * 0.58)
      p.moveTo(W * 0.495, H * 0.53)
      p.lineTo(W * 0.535, H * 0.58)
      p.lineTo(W * 0.495, H * 0.63)
      p.stroke()
    }, 0.62)
    const raw = k.lacquer(C.marigold)
    const pale = k.matte(C.cream)
    const deep = k.lacquer(C.leaf)
    const wool = [C.madder, C.indigo, C.marigold].map((c) => k.matte(c))
    const fin = k.lacquer(C.ice)
    const cart = k.group(g, [0, 0, -0.75])
    k.put(cart, k.block(1.72, 0.1, 0.86, 0.04), raw, [0, 0.55, 0])
    for (const z of [-0.41, 0.41]) k.put(cart, k.block(1.72, 0.13, 0.06, 0.025), deep, [0, 0.64, z])
    const spoke = k.keep(k.block(0.045, 0.5, 0.045, 0.015))
    const wheels = [-0.5, 0.5].flatMap((x) =>
      [-0.49, 0.49].map((z) => {
        const w = k.group(cart, [x, 0.31, z])
        k.put(w, new THREE.TorusGeometry(0.27, 0.042, 12, 36), deep)
        for (let i = 0; i < 4; i++) k.put(w, spoke, raw).rotation.z = (i / 4) * Math.PI
        k.put(w, new THREE.SphereGeometry(0.07, 16, 12), pale)
        return w
      }),
    )
    const blanket = (y: number, x: number, w: number, cloth: THREE.Material) => {
      const b = k.group(cart, [x, y, 0])
      for (let i = 0; i < 3; i++) k.put(b, k.block(w, 0.078, 0.66 - i * 0.012, 0.038), i % 2 ? pale : cloth, [0, i * 0.08, 0])
      // The fold, at the front.
      const fold = k.put(b, new THREE.CylinderGeometry(0.079, 0.079, w - 0.02, 20, 1, false, 0, Math.PI), cloth, [0, 0.12, 0.31])
      fold.rotation.set(0, 0, Math.PI / 2)
      return b
    }
    const loads = [blanket(0.65, -0.34, 0.92, wool[0]), blanket(0.9, -0.36, 0.88, wool[1]), blanket(1.15, -0.33, 0.84, wool[2])]
    // A closed heater, with fins.
    const heater = k.group(cart, [0.5, 0.62, 0])
    for (let i = 0; i < 5; i++) k.put(heater, k.block(0.075, 0.62, 0.5, 0.035), i % 2 ? pale : fin, [-0.2 + i * 0.1, 0.38, 0])
    k.put(heater, k.block(0.5, 0.05, 0.1, 0.02), deep, [0, 0.04, 0.16])
    k.put(heater, k.block(0.5, 0.05, 0.1, 0.02), deep, [0, 0.04, -0.16])
    const rest = [0.65, 0.9, 1.15]
    return (t) => {
      const come = span(t, 0, 1.9)
      const go = span(t, 8.2, 10.6)
      cart.position.x = lerp(-3.2, 0, come) + go * 3.4
      for (const w of wheels) w.rotation.z = -cart.position.x / 0.31
      cart.rotation.z = -0.02 * ring(t, 1.8, 8, 2.5)
      loads.forEach((b, i) => {
        const at = 2.7 + i * 0.75
        b.position.y = rest[i] + fall(t, at, 2.6)
        b.visible = t > at - 0.5
        b.scale.y = 1 - 0.14 * Math.abs(ring(t, at, 12, 5))
      })
      heater.position.y = 0.62 + fall(t, 5.1, 2.6)
      heater.visible = t > 4.6
    }
  },
}

/* ------------------------------------------------------------------ 9. a health officer decides */

const referral: Niche = {
  paint: "#2c7150",
  built: true,
  lampSide: -1,
  need: 4.1,
  loop: 10,
  still: 4.15,
  build(k, g) {
    mural(k, g, 4, 2.4, [0, 1.7, -1.6], (p, W, H) => {
      p.lineWidth = 5
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++) {
          const x = W / 2 + s * (W * 0.28 + i * 15)
          const y = H * 0.86 - i * 40
          p.beginPath()
          p.ellipse(x + 16, y, 18, 7, -0.6, 0, 7)
          p.ellipse(x - 16, y + 10, 18, 7, 0.6 + Math.PI, 0, 7)
          p.fill()
        }
    })
    // The message, as it reaches the officer.
    const note = k.group(g, [0, 1.72, -1.0])
    const bubble = new THREE.Shape()
    const w = 2.7
    const h = 1.2
    const r = 0.17
    bubble.moveTo(-w / 2 + r, -h / 2)
    bubble.lineTo(w / 2 - r, -h / 2)
    bubble.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r)
    bubble.lineTo(w / 2, h / 2 - r)
    bubble.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2)
    bubble.lineTo(-w / 2 - 0.22, h / 2)
    bubble.quadraticCurveTo(-w / 2, h / 2 - 0.06, -w / 2, h / 2 - 0.28)
    bubble.lineTo(-w / 2, -h / 2 + r)
    bubble.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2)
    k.put(note, new THREE.ExtrudeGeometry(bubble, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }), k.lacquer("#f7ecd5"))
    decal(k, note, 2.6, 1.12, [0, 0, 0.135], 300, (p, W, H) => {
      pill(p, 26, 34, 218, 96, 20, C.red)
      p.fillStyle = "#ffffff"
      p.beginPath()
      p.moveTo(46, 112)
      p.lineTo(82, 50)
      p.lineTo(118, 112)
      p.fill()
      write(p, "!", 82, 92, 40, C.red)
      write(p, "RED", 178, 85, 58, "#ffffff")
      write(p, "Ramdeen (H-12)", 272, 84, 62, C.ink, LATIN, "left")
      write(p, "26 breaths a minute", 30, 196, 54, "#4f3527", LATIN, "left", 600)
      write(p, "10:12", W - 34, H - 34, 34, "#8c7358", LATIN, "right", 600)
      pill(p, 30, 258, W * 0.5, 14, 7, "#d9c4a0")
    })
    const off = k.lacquer("#e9f4ea")
    const choices = ["आज लाएँ", "घर पर देखभाल", "डॉक्टर को भेजें"].map((word, i) => {
      const b = k.group(g, [-1.2 + i * 1.2, 0.72, -0.72])
      const paint = i ? off : k.lacquer("#e9f4ea")
      k.put(b, k.block(1.1, 0.42, 0.18, 0.09), paint)
      const label = (color: string) => decal(k, b, 1.06, 0.38, [0, 0, 0.092], 360, (p, W, H) => write(p, word, W / 2, H * 0.55, 54, color, HINDI))
      const ink = label("#14613d")
      const light = i ? null : label("#ffffff")
      return { b, paint, ink, light }
    })
    for (let i = 0; i < 3; i++) rod(k, g, k.lacquer(C.madder), [-1.2 + i * 1.2, 0, -0.78], [-1.2 + i * 1.2, 0.55, -0.78], 0.035)
    // Her hand: one finger, three glass bangles, a sleeve.
    const hand = k.group(g, [0, 0, 0])
    const skin = k.lacquer(C.skin, { roughness: 0.6 })
    const arm = k.group(hand)
    arm.rotation.set(-0.95, 0, -0.5)
    k.put(arm, new THREE.CapsuleGeometry(0.075, 0.34, 8, 18), skin, [0, -0.22, 0])
    const palm = k.put(arm, new THREE.SphereGeometry(0.2, 24, 18), skin, [0.04, -0.55, 0.02])
    palm.scale.set(0.95, 1.1, 0.72)
    for (let i = 0; i < 3; i++) {
      const f = k.put(arm, new THREE.CapsuleGeometry(0.066, 0.12, 6, 14), skin, [0.1 + i * 0.075, -0.44 - i * 0.045, 0.1])
      f.rotation.x = 1.1
    }
    k.put(arm, new THREE.CapsuleGeometry(0.06, 0.16, 6, 14), skin, [-0.15, -0.45, 0.05]).rotation.z = 0.7
    k.put(arm, new THREE.CylinderGeometry(0.1, 0.12, 0.5, 20), skin, [0.04, -0.9, 0])
    for (const [i, c] of [C.red, "#dba647", C.red].entries()) k.put(arm, new THREE.TorusGeometry(0.132, 0.021, 10, 30), k.lacquer(c, { roughness: 0.15 }), [0.04, -0.8 - i * 0.06, 0]).rotation.x = Math.PI / 2
    k.put(arm, new THREE.CylinderGeometry(0.15, 0.2, 0.6, 22), k.matte("#f2f4f6"), [0.04, -1.3, 0])
    // The answer, on its way to the ASHA's phone.
    const reply = k.group(g)
    k.put(reply, k.block(1.0, 0.5, 0.1, 0.12), k.lacquer("#12805c"))
    decal(k, reply, 0.94, 0.44, [0, 0, 0.054], 340, (p, W, H) => {
      write(p, "आज लाएँ", W * 0.42, H * 0.54, 62, "#ffffff", HINDI)
      tickMark(p, W * 0.84, H * 0.52, 34, "#bff5dd", 9)
    })
    const cream = new THREE.Color("#e9f4ea")
    const chosen = new THREE.Color("#12805c")
    return (t) => {
      const reach = span(t, 1, 2.5)
      const leave = span(t, 3.4, 4.6)
      const press = Math.sin(clamp01((t - 2.5) / 0.6) * Math.PI)
      const near = reach * (1 - leave)
      hand.position.set(lerp(1.5, -1.06, near), lerp(-0.9, 0.66, near), lerp(0.5, -0.53, near) - press * 0.08)
      const on = span(t, 2.7, 3) * (1 - span(t, 8.8, 9.6))
      choices.forEach((c, i) => {
        c.b.position.z = -0.72 - (i ? 0.16 * on : 0.09 * press)
        c.b.scale.setScalar(i ? 1 - 0.08 * on : 1 + 0.04 * on)
      })
      choices[0].paint.color.lerpColors(cream, chosen, on)
      choices[0].ink.visible = on < 0.5
      if (choices[0].light) choices[0].light.visible = on >= 0.5
      note.position.y = 1.72 + 0.025 * Math.sin(t * 1.3)
      note.rotation.y = 0.05 * Math.sin(t * 0.7)
      // Up out of the button, then away to the left.
      const up = pop(t, 3.2, 0.7)
      const away = clamp01((t - 5.6) / 1.6) ** 2
      reply.visible = t > 3.2 && away < 1
      reply.scale.setScalar(Math.max(0.0001, up))
      reply.position.set(-1.2 + 0.04 * up - away * 2.6, 0.95 + up * 0.28 + away * 1.1, -0.36 + up * 0.12)
      reply.rotation.z = 0.05 * Math.sin(t * 2) + away * 0.35
    }
  },
}

/* ------------------------------------------------------------------ 10. checking back */

const followup: Niche = {
  paint: "#cf902c",
  built: true,
  lampSide: 1,
  need: 2.4,
  loop: 10,
  still: 5.6,
  build(k, g) {
    mural(k, g, 2, 1.2, [0, 2.2, -1.55], (p, W, H) => {
      for (let i = 0; i < 9; i++) flower(p, W * (0.06 + i * 0.11), H * (0.46 - Math.sin((i / 8) * Math.PI) * 0.3), 22, C.cream, "#cf902c")
    }, 0.7)
    const stand = k.group(g, [0, 0, -0.85])
    k.put(stand, k.block(1.78, 0.14, 0.72, 0.05), k.lacquer(C.dark), [0, 0.07, 0])
    const desk = k.group(stand, [0, 0.14, 0.12])
    desk.rotation.x = -0.12
    const W = 1.62
    const H = 1.78
    k.put(desk, k.block(W + 0.08, H + 0.1, 0.08, 0.05), k.lacquer(C.indigo), [0, H / 2 + 0.04, -0.06])
    k.put(desk, k.block(W, H - 0.06, 0.07, 0.02), k.matte("#efe3cb"), [0, H / 2 + 0.02, 0])
    const axis = H + 0.05
    const ringM = k.metal("#e2e6ee")
    for (const x of [-0.5, 0.5]) k.put(desk, new THREE.TorusGeometry(0.1, 0.02, 10, 28), ringM, [x, axis, 0.0]).rotation.y = Math.PI / 2
    // One sheet for each day: sent, a day later, two days later.
    const sheet = (big: string, small: string, color: string) => {
      const hinge = k.group(desk, [0, axis, 0.045])
      const paper = k.group(hinge, [0, -H / 2 - 0.02, 0])
      const m = face(k, W, H - 0.06, 260, (p, w, h) => {
        p.fillStyle = "#fbf3e1"
        p.fillRect(0, 0, w, h)
        p.fillStyle = color
        p.fillRect(0, 0, w, h * 0.2)
        p.fillStyle = "#fbf3e1"
        for (const x of [0.19, 0.81]) {
          p.beginPath()
          p.arc(w * x, h * 0.09, 13, 0, 7)
          p.fill()
        }
        write(p, big, w * 0.5, h * 0.52, big.length > 2 ? 128 : 236, C.ink)
        write(p, small, w * 0.5, h * 0.8, small.length > 12 ? 52 : 58, "#6b4128", LATIN, "center", 600)
      }, { side: THREE.DoubleSide, roughness: 0.85 })
      k.put(paper, new THREE.PlaneGeometry(W, H - 0.06), m)
      return hinge
    }
    const sheets = [sheet("Sent", "to the CHO", C.madder), sheet("1", "day later", C.leaf), sheet("2 days", "time to recheck", C.plum)]
    sheets.forEach((s, i) => (s.position.z = 0.056 - i * 0.007))
    // A bell on top, for the reminder. No tick: whether the recheck was done isn't recorded yet.
    const brass = k.metal("#dba647")
    const bell = k.group(desk, [0, axis + 0.14, -0.03])
    k.put(bell, k.turned([[0, 0.24], [0.04, 0.23], [0.11, 0.16], [0.14, 0.04], [0.18, 0], [0.16, -0.01], [0, 0.04]], 28), brass)
    k.put(bell, new THREE.SphereGeometry(0.032, 12, 10), brass, [0, 0.26, 0])
    return (t) => {
      const turn = (at: number) => pop(t, at, 0.95)
      const back = span(t, 8.6, 9.7)
      for (const [i, at] of [[0, 1.5], [1, 3.2]]) {
        const f = turn(at) * (1 - back)
        sheets[i].rotation.x = -f * (Math.PI * 1.06 - i * 0.015)
        // Once it's over the top it lies behind the others.
        sheets[i].visible = f < 0.985
      }
      bell.rotation.z = 0.5 * (ring(t, 4.15, 24, 1.8) + ring(t, 5.75, 24, 1.8)) * (1 - span(t, 7.4, 8.4))
    }
  },
}

/* ------------------------------------------------------------------ 11. works without signal */

const offline: Niche = {
  paint: "#243765",
  built: true,
  lampSide: -1,
  need: 3.4,
  loop: 11,
  still: 6.1,
  build(k, g) {
    mural(k, g, 2.8, 2.6, [0.3, 1.7, -1.6], (p, W, H) => {
      p.lineWidth = 5
      for (let i = 1; i <= 5; i++) {
        p.globalAlpha = 0.9 - i * 0.12
        p.beginPath()
        p.arc(W * 0.71, H * 0.33, i * 58, Math.PI * 0.6, Math.PI * 1.17)
        p.stroke()
      }
    }, 0.34)
    // A toy mast of four legs and crossed braces.
    const mast = k.group(g, [0.9, 0, -0.95])
    const red = k.lacquer(C.madder)
    const cream = k.lacquer(C.cream)
    const TOP = 2.12
    const wide = (y: number) => lerp(0.42, 0.07, y / TOP)
    const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    for (const [x, z] of corners) rod(k, mast, red, [x * wide(0), 0, z * wide(0)], [x * wide(TOP), TOP, z * wide(TOP)], 0.03)
    const levels = [0.02, 0.62, 1.14, 1.6, 1.96]
    levels.forEach((y, j) => {
      corners.forEach(([x, z], i) => {
        const [x2, z2] = corners[(i + 1) % 4]
        if (j) rod(k, mast, cream, [x * wide(y), y, z * wide(y)], [x2 * wide(y), y, z2 * wide(y)], 0.018)
        const up = levels[j + 1]
        if (up && i !== 0) rod(k, mast, cream, [x * wide(y), y, z * wide(y)], [x2 * wide(up), up, z2 * wide(up)], 0.014)
      })
    })
    k.put(mast, new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), red, [0, TOP, 0])
    rod(k, mast, cream, [0, TOP, 0], [0, TOP + 0.34, 0], 0.018)
    const bulbM = k.lacquer("#6d2a24", { emissive: "#000000", roughness: 0.25 })
    k.put(mast, new THREE.SphereGeometry(0.085, 22, 16), bulbM, [0, TOP + 0.4, 0])
    const shine = k.glow(mast, "#8fe6ff", 1.5, [0, TOP + 0.4, 0.05])
    const waves = [0, 1, 2].map((i) => {
      const w = k.group(mast, [0, TOP + 0.4, 0])
      const mat = k.lit("#a8ecff", { transparent: true, depthWrite: false })
      for (const a of [-0.5, Math.PI - 0.5]) k.put(w, new THREE.TorusGeometry(0.24 + i * 0.15, 0.019, 8, 26, 1), mat, [0, 0, 0], false).rotation.z = a
      return { w, mat }
    })
    // Each visit waits in a tray until then.
    const tray = k.group(g, [-0.82, 0, -0.72])
    const box = k.lacquer(C.marigold)
    k.put(tray, k.block(1.16, 0.07, 0.62, 0.02), box, [0, 0.035, 0])
    k.put(tray, k.block(1.16, 0.46, 0.06, 0.02), box, [0, 0.23, 0.29])
    k.put(tray, k.block(1.16, 0.62, 0.06, 0.02), box, [0, 0.31, -0.29])
    for (const x of [-0.55, 0.55]) k.put(tray, k.block(0.06, 0.52, 0.6, 0.02), box, [x, 0.26, 0])
    decal(k, tray, 1.08, 0.38, [0, 0.235, 0.324], 320, (p, W, H) => {
      write(p, "Saved visits", W / 2, H * 0.55, 58, C.ink)
    })
    const card = (code: string) => {
      const c = k.group(g)
      k.put(c, k.block(0.82, 0.62, 0.045, 0.02), k.lacquer(C.cream))
      decal(k, c, 0.78, 0.58, [0, 0, 0.025], 300, (p, W, H) => {
        p.fillStyle = C.indigo
        p.fillRect(0, 0, W, H * 0.3)
        write(p, code, 18, H * 0.16, 42, "#ffffff", LATIN, "left")
        tickMark(p, W - 34, H * 0.15, 30, "#bdf3e4", 8)
        pill(p, 18, H * 0.42, W * 0.62, 13, 6, "#a98a66")
        pill(p, 18, H * 0.56, W * 0.44, 11, 5, "#cdb48f")
      })
      return c
    }
    const cards = [card("H-07"), card("H-12")]
    const flakes = snowfall(k, g, 40, 3.2, 2.9, [-1.2, -0.1], 0.02)
    const dark = new THREE.Color("#000000")
    const ice = new THREE.Color("#8fe6ff")
    const bulbOff = new THREE.Color("#6d2a24")
    const bulbOn = new THREE.Color("#e9fbff")
    const from = new THREE.Vector3()
    const to = new THREE.Vector3(0.9, TOP + 0.4, -0.9)
    return (t) => {
      const on = span(t, 4.5, 4.9) * (1 - span(t, 9.6, 10.2))
      bulbM.emissive.lerpColors(dark, ice, on)
      bulbM.color.lerpColors(bulbOff, bulbOn, on)
      shine.material.opacity = on * 0.9
      waves.forEach(({ w, mat }, i) => {
        const x = (((t - 4.6 - i * 0.22) % 1.5) + 1.5) % 1.5
        mat.opacity = on * Math.max(0, Math.sin(clamp01(x / 1.1) * Math.PI)) * 0.9
        w.visible = mat.opacity > 0.01
      })
      cards.forEach((c, i) => {
        from.set(-0.82 + (i ? 0.06 : -0.06), 0.56 + i * 0.03, -0.84 + i * 0.16)
        const land = 1.1 + i * 1.3
        const fly = clamp01((t - 5.7 - i * 1.15) / 1.25)
        const e = fly * fly * (3 - 2 * fly)
        c.position.lerpVectors(from, to, e)
        c.position.y += fall(t, land, 2.6) + Math.sin(e * Math.PI) * 0.42
        c.position.z += Math.sin(e * Math.PI) * 0.3
        c.rotation.set(-0.06 + e * 0.5, 0, (i ? -0.05 : 0.06) - Math.sin(e * Math.PI) * 0.45)
        c.scale.setScalar(Math.max(0.0001, 1 - 0.94 * e ** 1.6))
        c.visible = t > land - 0.5 && fly < 1
      })
      flakes(t, 1)
    }
  },
}

/* ------------------------------------------------------------------ 12. the block view */

const block: Niche = {
  paint: "#1f6a70",
  built: true,
  lampSide: 1,
  need: 4.1,
  loop: 13,
  still: 9,
  build(k, g) {
    // A string of mango leaves over the board, as over a door. Its ends go behind the board.
    mural(k, g, 3, 0.8, [0.12, 2.1, -1.6], (p, W, H) => {
      const line = (x: number) => H * (0.72 - 0.66 * Math.sin((x / W) * Math.PI))
      p.lineWidth = 5
      p.beginPath()
      for (let x = 0; x <= W; x += 6) p.lineTo(x, line(x))
      p.stroke()
      for (let i = 0; i < 13; i++) {
        const x = W * (0.08 + i * 0.07)
        const y = line(x)
        p.beginPath()
        p.moveTo(x, y)
        p.quadraticCurveTo(x - 19, y + 24, x, y + 60)
        p.quadraticCurveTo(x + 19, y + 24, x, y)
        p.fill()
      }
    }, 0.42)
    // Three rails, in the block view's own order and words. Cards hang from them.
    const ROWS = [1.61, 1.02, 0.43]
    const SLOTS = [0.38, 1.11]
    const FRONT = 0.2
    const board = k.group(g, [0.14, 0.08, -0.86])
    board.rotation.x = -0.07
    k.put(board, k.block(3.46, 2.08, 0.12, 0.1), k.lacquer(C.marigold), [0, 1.02, -0.02])
    decal(k, board, 3.4, 2.02, [0, 1.02, 0.043], 200, (p, W, H) => {
      p.strokeStyle = C.madder
      p.lineWidth = 9
      p.lineCap = "round"
      p.setLineDash([0.1, 21])
      p.beginPath()
      p.roundRect(13, 13, W - 26, H - 26, 12)
      p.stroke()
    })
    k.put(board, k.block(3.2, 1.84, 0.12, 0.05), k.lacquer(C.indigo), [0, 1.02, 0.03])
    k.put(g, k.block(2.6, 0.12, 0.5, 0.045), k.lacquer(C.madder), [0.14, 0.06, -0.8])
    // The health officer, looking up at it.
    doll(k, g, [-1.79, 0, -0.5], 0.98, { body: "#f3ead8", hair: "#1f1512", veil: C.leaf, trim: C.madder }).rotation.y = 0.75
    const words = [["Open", "emergencies"], ["No reply", "in time"], ["Waiting for", "the CHO"]]
    decal(k, board, 3.14, 1.78, [0, 1.02, 0.093], 280, (p, W, H) => {
      words.forEach((two, i) => {
        const v = H * (1 / 6 + i / 3)
        pill(p, 8, v - H * 0.15, W - 16, H * 0.3, 20, "#1d2f63")
        two.forEach((word, j) => write(p, word, W * 0.168, v + (j ? 25 : -21), 47, C.cream, LATIN, "left", 600))
      })
    })
    const brass = k.metal("#dba647")
    for (const y of ROWS) {
      rod(k, board, brass, [0, y + 0.21, FRONT], [1.49, y + 0.21, FRONT], 0.017)
      for (const x of [0, 1.49]) {
        rod(k, board, brass, [x, y + 0.21, 0.06], [x, y + 0.21, FRONT], 0.017)
        k.put(board, new THREE.SphereGeometry(0.03, 14, 10), brass, [x, y + 0.21, FRONT])
      }
    }
    // What each rail is for: a siren, a clock and a message still waiting.
    const ICON = -1.33
    k.put(board, k.turned([[0, 0], [0.145, 0], [0.15, 0.03], [0.135, 0.07], [0, 0.07]], 28), k.lacquer(C.cream), [ICON, ROWS[0] - 0.14, 0.2])
    const dome = k.lacquer(C.red, { emissive: "#ff4a2e", emissiveIntensity: 0 })
    k.put(board, k.turned([[0, 0.2], [0.05, 0.195], [0.1, 0.14], [0.11, 0.05], [0.11, 0], [0, 0]], 28), dome, [ICON, ROWS[0] - 0.07, 0.2])
    const shine = k.glow(board, "#ff6a3d", 1.15, [ICON, ROWS[0] + 0.02, 0.36])
    const clock = k.group(board, [ICON, ROWS[1], 0.12])
    k.put(clock, new THREE.CylinderGeometry(0.165, 0.165, 0.07, 36), brass).rotation.x = Math.PI / 2
    decal(k, clock, 0.28, 0.28, [0, 0, 0.037], 420, (p, W) => {
      p.fillStyle = "#fbf3e1"
      p.beginPath()
      p.arc(W / 2, W / 2, W / 2, 0, 7)
      p.fill()
      p.fillStyle = C.ink
      for (let i = 0; i < 12; i++) {
        p.beginPath()
        p.arc(W / 2 + Math.cos((i / 12) * TURN) * W * 0.4, W / 2 + Math.sin((i / 12) * TURN) * W * 0.4, i % 3 ? 2.2 : 4.5, 0, 7)
        p.fill()
      }
    })
    const ink = k.lacquer(C.ink)
    const hand = (long: number, r: number, z: number) => {
      const h = k.group(clock, [0, 0, z])
      rod(k, h, ink, [0, -0.015, 0], [0, long, 0], r)
      return h
    }
    const hour = hand(0.066, 0.011, 0.047)
    const minute = hand(0.105, 0.008, 0.06)
    const ask = k.group(board, [ICON, ROWS[2], 0.12])
    k.put(ask, k.block(0.33, 0.22, 0.07, 0.035), k.lacquer(C.cream), [0, 0.02, 0])
    k.put(ask, k.block(0.09, 0.09, 0.06, 0.012), k.lacquer(C.cream), [-0.085, -0.085, 0]).rotation.z = Math.PI / 4
    const dots = [-0.085, 0, 0.085].map((x) => k.put(ask, new THREE.SphereGeometry(0.023, 12, 10), ink, [x, 0.02, 0.04], false))

    // The open cases, from the page's sample data. Each has its triage colour, a symbol and the home's code.
    const card = (code: string, color: string, symbol: (p: Pen, x: number, y: number) => void) => {
      const c = k.group(board)
      for (const x of [-0.23, 0.23]) k.put(c, new THREE.TorusGeometry(0.034, 0.009, 8, 18), brass, [x, -0.008, 0]).rotation.y = Math.PI / 2
      k.put(c, k.block(0.7, 0.39, 0.055, 0.04), k.lacquer("#fbf3e1"), [0, -0.225, 0])
      decal(k, c, 0.67, 0.36, [0, -0.225, 0.03], 390, (p, W, H) => {
        pill(p, 0, 0, W * 0.38, H, 13, color)
        symbol(p, W * 0.19, H * 0.5)
        write(p, code, W * 0.69, H * 0.54, 64, C.ink)
      })
      return c
    }
    const sharp = (p: Pen, sides: number, x: number, y: number, r: number, turn: number) => {
      p.fillStyle = "#ffffff"
      p.beginPath()
      for (let i = 0; i < sides; i++) p.lineTo(x + Math.cos((i / sides) * TURN + turn) * r, y + Math.sin((i / sides) * TURN + turn) * r)
      p.closePath()
      p.fill()
    }
    const cases = {
      yellow: card("H-13", C.marigold, (p, x, y) => {
        p.fillStyle = C.ink
        p.beginPath()
        p.moveTo(x, y - 34)
        p.lineTo(x + 37, y + 30)
        p.lineTo(x - 37, y + 30)
        p.closePath()
        p.fill()
        write(p, "!", x, y + 10, 46, C.marigold)
      }),
      red: card("H-07", C.red, (p, x, y) => {
        sharp(p, 8, x, y, 37, Math.PI / 8)
        write(p, "!", x, y + 4, 54, C.red)
      }),
      emergency: card("H-28", "#8a1230", (p, x, y) => {
        p.fillStyle = "#ffffff"
        p.beginPath()
        p.arc(x, y + 14, 23, Math.PI, 0)
        p.fill()
        p.fillRect(x - 32, y + 18, 64, 12)
        p.strokeStyle = "#ffffff"
        p.lineWidth = 7
        p.lineCap = "round"
        for (const a of [-2.5, -Math.PI / 2, -0.64]) {
          p.beginPath()
          p.moveTo(x + Math.cos(a) * 33, y + 12 + Math.sin(a) * 33)
          p.lineTo(x + Math.cos(a) * 45, y + 12 + Math.sin(a) * 45)
          p.stroke()
        }
      }),
    }
    const LAND = { yellow: 0.9, red: 3.2, emergency: 7.6 }
    const RAIL = ROWS.map((y) => y + 0.21)
    const hang = (c: THREE.Group, t: number, at: number, x: number, y: number, z: number, swing: number) => {
      const away = span(t, 11.2, 12.1)
      const up = fall(t, at, 2.2) + away * 2.6
      c.position.set(x, y + up, FRONT + z + Math.min(0.22, up))
      c.rotation.set(0.1 * ring(t, at, 8, 2.4), 0, 0.12 * ring(t, at, 6.5, 1.8) + swing)
      c.visible = t > at - 0.5 && away < 1
    }
    return (t) => {
      // RED goes ahead of the one already waiting, as the real list sorts it.
      const aside = span(t, 2.45, 3.05)
      // Nobody answered that one in time, so it moves up a rail.
      const late = span(t, 5.3, 6.4)
      hang(
        cases.yellow,
        t,
        LAND.yellow,
        lerp(SLOTS[0], SLOTS[1], aside * (1 - late)),
        lerp(RAIL[2], RAIL[1], late),
        Math.sin(late * Math.PI) * 0.34,
        -0.1 * Math.sin(aside * Math.PI) * (1 - late) + 0.08 * ring(t, 6.4, 6.5, 1.8),
      )
      hang(cases.red, t, LAND.red, SLOTS[0], RAIL[2], 0, 0)
      hang(cases.emergency, t, LAND.emergency, SLOTS[0], RAIL[0], 0, 0)
      // The clock runs out, then winds on for the next round.
      const turns = span(t, 3.7, 5.2) + span(t, 11.4, 12.8)
      minute.rotation.z = -turns * TURN * 2
      hour.rotation.z = -turns * TURN * 0.5 - 0.9
      clock.rotation.z = 0.16 * ring(t, 5.2, 26, 4)
      const on = span(t, 7.6, 7.9) * (1 - span(t, 11.2, 11.9)) * (0.78 + 0.22 * Math.cos((t - 7.9) * 3.4))
      dome.emissiveIntensity = on * 1.25
      shine.material.opacity = on * 0.7
      dots.forEach((d, i) => d.scale.setScalar(1 + 0.45 * Math.max(0, Math.sin(t * 3.2 - i * 0.8))))
    }
  },
}

/** By the feature's id in data/content.ts. */
export const NICHES: Record<string, Niche> = {
  weather,
  household,
  risk,
  watchlist,
  field,
  camera: cameraCount,
  triage,
  support,
  referral,
  followup,
  offline,
  block,
}
