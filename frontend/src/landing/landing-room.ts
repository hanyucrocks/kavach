// The second screen's 3D scene, drawn with three.js (MIT): inside one of the village's homes, where a
// child is asleep under a quilt. Loaded on its own, only by the landing page: the file name keeps its
// chunk under assets/landing-*, which vite.config.ts leaves out of the ASHA app's offline download.
//
// One room, two cameras. The big picture is the room; the small one is what the phone sees, drawn into
// the phone's own canvas. The lamp says how the reading went: it dims when one is refused and turns red
// for a danger sign. Everything here is drawn in code, so there are no pictures to credit.
import * as THREE from "three"

export type Mood = "calm" | "dim" | "good" | "danger"

export interface RoomOptions {
  /** Less motion asked for: draw a still picture, redrawn only when something changes. */
  still: boolean
  /** A lower resolution and a coarser quilt, for phones. */
  light: boolean
  /** The canvas inside the phone, which shows what its camera sees. */
  phone: HTMLCanvasElement
}

export interface RoomHandle {
  /** How fast the quilt rises and falls, in breaths a minute. */
  setRate: (perMinute: number) => void
  setMood: (mood: Mood) => void
  /** The phone's camera is open. Nothing is drawn on the phone while it isn't. */
  setCamera: (on: boolean) => void
  setShaking: (on: boolean) => void
  /** How far in through the door (0 to 1), then how far over to the child and the lamp (0 to 1). */
  setPlace: (inside: number, close: number) => void
  setRunning: (on: boolean) => void
  dispose: () => void
}

/** The clay of the home's outer wall, in the dark: what there is before the doorway. The same as --color-teak. */
const OUTSIDE = "#26140f"
const WHITE = new THREE.Color("#ffffff")
const C = {
  plaster: "#b4835a",
  dado: "#5f9275",
  cream: "#ecdcc0",
  marigold: "#e39b2d",
  madder: "#a8402f",
  indigo: "#2d437c",
  leaf: "#3f7a64",
  wood: "#6b4128",
  skin: "#b5774d",
  clay: "#a75a37",
  brass: "#c9973f",
}

/** Lamp colour, how bright it is, and how much light the rest of the room gets. */
const MOODS: Record<Mood, { color: THREE.Color; power: number; room: number }> = {
  calm: { color: new THREE.Color("#ffbd78"), power: 1, room: 1 },
  good: { color: new THREE.Color("#ffcb90"), power: 1.1, room: 1.15 },
  dim: { color: new THREE.Color("#e8823a"), power: 0.3, room: 0.55 },
  danger: { color: new THREE.Color("#ff4a40"), power: 1.05, room: 0.7 },
}

/** Small seeded random, so the room looks the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const bell = (d: number, w: number) => Math.exp(-((d / w) ** 2))
const ease = (t: number) => t * t * (3 - 2 * t)

/* ------------------------------------------------------------------ the bed and the quilt */

const BED = { y: 0.6, front: 0.3, back: -1.35, left: -1.5, right: 1.62 }
/** The line the child lies along. */
const LIES = -0.5
const QUILT = { left: -0.47, right: 1.74, length: 2.2 }
/**
 * For the count the quilt is folded back to the waist, so the phone sees the tummy, and then it covers the child again:
 * the app says the same ("Move the blanket a little to show the tummy's edge; cover them again after").
 */
const FOLD = { at: 0.3, lining: 0.38 }

/** How high the child's body stands over the bed, along it. `breath` is -1 to 1. */
function childHeight(x: number, breath: number) {
  const body = 0.25 * bell(x + 0.36, 0.24) + 0.3 * bell(x, 0.34) + 0.25 * bell(x - 0.55, 0.36) + 0.2 * bell(x - 1.06, 0.2)
  return body + (0.045 + 0.05 * breath) * bell(x - 0.02, 0.36)
}

/** How high the quilt stands over the bed at a point. */
function quiltHeight(x: number, z: number, breath: number) {
  const across = 1 / (1 + ((z - LIES) / 0.33) ** 4)
  const folds = 0.014 * Math.sin(x * 9 + z * 6) * Math.sin(z * 8 - x * 3)
  return 0.045 + childHeight(x, breath) * across + folds
}

export function createRoomScene(host: HTMLElement, opts: RoomOptions): RoomHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" })
  const dpr = Math.min(window.devicePixelRatio, opts.light ? 1.5 : 2)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(OUTSIDE)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const canvas = renderer.domElement
  canvas.style.cssText = "display:block;width:100%;height:100%"
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60)
  const phoneCamera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 30)
  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }
  const rnd = seeded(12)

  const matte = (color: string, more: THREE.MeshStandardMaterialParameters = {}) =>
    keep(new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...more }))
  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    at: [number, number, number],
    { parent = scene as THREE.Object3D, cast = true, take = true } = {},
  ) => {
    const mesh = new THREE.Mesh(keep(geometry), material)
    mesh.position.set(...at)
    mesh.castShadow = cast
    mesh.receiveShadow = take
    parent.add(mesh)
    return mesh
  }
  const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, colour = true) => {
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const g = c.getContext("2d")
    if (g) draw(g)
    const t = keep(new THREE.CanvasTexture(c))
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }

  /* ---------------------------------------------------------------- light */

  const sky = new THREE.HemisphereLight("#ffcf9e", "#1b2550", 0.34)
  // The lamp is two lights: one throws the child's shadow, the other lights the wall behind it.
  const lampAt = new THREE.Vector3(-2.2, 1.2, -1.12)
  const beam = new THREE.SpotLight("#ffab55", 1, 0, 1.2, 0.9, 1.7)
  beam.position.set(-2.1, 1.85, 0.5)
  beam.target.position.set(0.5, 0.6, -0.65)
  beam.castShadow = true
  beam.shadow.mapSize.setScalar(opts.light ? 1024 : 2048)
  beam.shadow.camera.near = 0.3
  beam.shadow.camera.far = 9
  beam.shadow.bias = -0.0008
  beam.shadow.normalBias = 0.04
  beam.shadow.radius = 5
  const halo = new THREE.PointLight("#ffab55", 1, 0, 2)
  halo.position.copy(lampAt).add(new THREE.Vector3(0, 0.1, 0.12))
  // Cold light from the window, over the foot of the bed.
  const moon = new THREE.SpotLight("#7ea6ff", 34, 0, 0.62, 1, 1.6)
  moon.position.set(3.9, 3.7, -3.2)
  moon.target.position.set(1.25, 0.3, 0.1)
  const front = new THREE.PointLight("#ffb777", 5, 0, 1.6)
  front.position.set(-0.6, 2.6, 3.4)
  // A little of the lamp, bounced back on to the child's face.
  const bounce = new THREE.PointLight("#ffbd78", 1, 2.4, 1.4)
  bounce.position.set(-0.75, 1.75, 0.55)
  const screen = new THREE.PointLight("#9fe6ff", 0, 0, 2)
  screen.position.set(0, 1.5, 0.75)
  scene.add(sky, beam, beam.target, halo, moon, moon.target, front, bounce, screen)

  /* ---------------------------------------------------------------- the room */

  const W = 15
  const H = 6.4
  const wall = paint(2400, 1024, (g) => {
    const u = 2400 / W
    const y = (m: number) => 1024 - m * (1024 / H)
    g.fillStyle = C.plaster
    g.fillRect(0, 0, 2400, 1024)
    // Hand-smoothed mud plaster: broad, faint patches.
    for (let i = 0; i < 520; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgb(255 226 180 / 0.035)" : "rgb(60 28 14 / 0.045)"
      g.beginPath()
      g.ellipse(rnd() * 2400, rnd() * 1024, 30 + rnd() * 130, 10 + rnd() * 38, rnd() * 3, 0, 7)
      g.fill()
    }
    // The painted lower wall, and the border that goes round many village rooms.
    g.fillStyle = C.dado
    g.fillRect(0, y(1.02), 2400, 1024)
    for (let i = 0; i < 160; i++) {
      g.fillStyle = "rgb(10 24 40 / 0.07)"
      g.beginPath()
      g.ellipse(rnd() * 2400, y(rnd()), 20 + rnd() * 90, 8 + rnd() * 20, rnd() * 3, 0, 7)
      g.fill()
    }
    g.fillStyle = C.madder
    g.fillRect(0, y(1.36), 2400, y(1.02) - y(1.36))
    g.fillStyle = C.cream
    g.fillRect(0, y(1.38), 2400, 5)
    g.fillRect(0, y(1.02) - 3, 2400, 5)
    const step = u * 0.3
    for (let x = step / 2, i = 0; x < 2400; x += step, i++) {
      const mid = y(1.19)
      g.fillStyle = C.cream
      if (i % 2) {
        for (let p = 0; p < 6; p++) {
          const a = (p / 6) * Math.PI * 2
          g.beginPath()
          g.ellipse(x + Math.cos(a) * 9, mid + Math.sin(a) * 9, 7, 3.6, a, 0, 7)
          g.fill()
        }
        g.fillStyle = C.marigold
        g.beginPath()
        g.arc(x, mid, 4.5, 0, 7)
        g.fill()
      } else {
        g.beginPath()
        g.moveTo(x - 15, mid + 17)
        g.lineTo(x, mid - 5)
        g.lineTo(x + 15, mid + 17)
        g.fill()
        g.beginPath()
        g.moveTo(x - 15, mid - 17)
        g.lineTo(x, mid - 9)
        g.lineTo(x + 15, mid - 17)
        g.fill()
      }
    }
  })
  add(new THREE.PlaneGeometry(W, H), keep(new THREE.MeshStandardMaterial({ map: wall, roughness: 1 })), [0, H / 2, -2.1], { cast: false })
  const floor = add(new THREE.PlaneGeometry(W, 14), matte("#5d3a28"), [0, 0, 4.6], { cast: false })
  floor.rotation.x = -Math.PI / 2
  for (const side of [-1, 1]) {
    const w = add(new THREE.PlaneGeometry(12, H), matte(C.plaster), [side * 5.6, H / 2, 3], { cast: false })
    w.rotation.y = -side * (Math.PI / 2)
  }

  // A striped dhurrie on the floor.
  const rug = paint(1024, 420, (g) => {
    const bands = [C.madder, C.cream, C.indigo, C.marigold, C.madder, C.indigo, C.cream, C.leaf, C.madder]
    let x = 0
    for (let i = 0; x < 1024; i++) {
      const w = [70, 16, 46, 22, 90, 38, 14, 34][i % 8]
      g.fillStyle = bands[i % bands.length]
      g.fillRect(x, 0, w, 420)
      x += w
    }
    g.fillStyle = "rgb(20 10 10 / 0.13)"
    for (let y = 0; y < 420; y += 5) g.fillRect(0, y, 1024, 2)
  })
  const mat = add(new THREE.PlaneGeometry(3.7, 1.35), keep(new THREE.MeshStandardMaterial({ map: rug, color: "#9a8f93", roughness: 1 })), [0.1, 0.012, 1.45], { cast: false })
  mat.rotation.x = -Math.PI / 2

  /* ---------------------------------------------------------------- the window, and the cold outside */

  const win = new THREE.Group()
  win.position.set(2.98, 2.02, -2.06)
  scene.add(win)
  const outside = paint(512, 560, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 560)
    s.addColorStop(0, "#0c1740")
    s.addColorStop(0.62, "#2c4a94")
    s.addColorStop(1, "#8fb0e6")
    g.fillStyle = s
    g.fillRect(0, 0, 512, 560)
    const m = g.createRadialGradient(370, 120, 10, 370, 120, 170)
    m.addColorStop(0, "rgb(214 228 255 / 0.5)")
    m.addColorStop(1, "rgb(214 228 255 / 0)")
    g.fillStyle = m
    g.fillRect(0, 0, 512, 560)
    g.fillStyle = "#eef4ff"
    g.beginPath()
    g.arc(370, 120, 36, 0, 7)
    g.fill()
    const ridge = (base: number, amp: number, fill: string, k: number) => {
      g.fillStyle = fill
      g.beginPath()
      g.moveTo(0, 560)
      for (let x = 0; x <= 512; x += 8) g.lineTo(x, base + Math.sin(x * k + base) * amp + Math.sin(x * k * 2.3) * amp * 0.4)
      g.lineTo(512, 560)
      g.fill()
    }
    ridge(318, 26, "#1b2f68", 0.012)
    ridge(408, 14, "#a9c1ec", 0.016)
    // Two neighbours, one with a light on.
    for (const [x, y, s2, lit] of [
      [96, 402, 1, true],
      [206, 424, 0.8, false],
      [420, 414, 0.9, true],
    ] as const) {
      g.save()
      g.translate(x, y)
      g.scale(s2, s2)
      g.fillStyle = "#33457a"
      g.fillRect(-40, -30, 80, 52)
      g.fillStyle = "#dce7fb"
      g.beginPath()
      g.moveTo(-54, -28)
      g.lineTo(0, -72)
      g.lineTo(54, -28)
      g.fill()
      g.fillStyle = lit ? "#ffb64a" : "#1c2a55"
      g.fillRect(-13, -14, 26, 22)
      g.restore()
    }
    ridge(474, 10, "#d8e4fa", 0.021)
  })
  add(new THREE.PlaneGeometry(1.16, 1.28), keep(new THREE.MeshBasicMaterial({ map: outside, toneMapped: false })), [0, 0, 0], { parent: win, cast: false, take: false })
  const flakes = [90, 46].map((n, i) => {
    const t = paint(256, 256, (g) => {
      g.fillStyle = "#fff"
      for (let k = 0; k < n; k++) {
        g.globalAlpha = 0.45 + rnd() * 0.5
        g.beginPath()
        g.arc(rnd() * 256, rnd() * 256, (i ? 2.6 : 1.4) * (0.6 + rnd() * 0.7), 0, 7)
        g.fill()
      }
    })
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    add(new THREE.PlaneGeometry(1.16, 1.28), keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })), [0, 0, 0.006 + i * 0.006], { parent: win, cast: false, take: false })
    return t
  })
  const wood = matte(C.wood)
  const darkWood = matte("#4a2b1b")
  const bar = (w: number, h: number, x: number, y: number, d = 0.12) => add(new THREE.BoxGeometry(w, h, d), wood, [x, y, d / 2], { parent: win })
  bar(0.1, 1.48, -0.62, 0)
  bar(0.1, 1.48, 0.62, 0)
  bar(1.34, 0.1, 0, 0.69)
  bar(0.045, 1.3, 0, 0, 0.07)
  bar(1.2, 0.045, 0, 0.08, 0.07)
  bar(1.5, 0.08, 0, -0.69, 0.26)
  const snowy = matte("#dfe9fb", { roughness: 1 })
  const drift = add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), snowy, [0.1, -0.64, 0.07], { parent: win, cast: false })
  drift.scale.set(0.46, 0.075, 0.06)
  // A marigold garland over the window.
  const bloom = keep(new THREE.IcosahedronGeometry(0.052, 1))
  const blooms = new THREE.InstancedMesh(bloom, matte("#ffffff", { flatShading: true }), 27)
  keep(blooms)
  const spot = new THREE.Matrix4()
  for (let i = 0; i < 27; i++) {
    const t = i / 26
    const swag = Math.abs(Math.sin(t * Math.PI * 3))
    spot.makeScale(1, 0.85, 0.8).setPosition(-0.74 + t * 1.48, 0.76 - swag * 0.15, 0.15)
    blooms.setMatrixAt(i, spot)
    blooms.setColorAt(i, new THREE.Color(i % 3 === 1 ? "#f2b632" : "#e8791e"))
  }
  win.add(blooms)

  /* ---------------------------------------------------------------- the trunk and the lamp */

  const tin = matte("#31508a", { roughness: 0.6, metalness: 0.25 })
  const brass = matte(C.brass, { roughness: 0.42, metalness: 0.6 })
  add(new THREE.BoxGeometry(1.05, 0.72, 0.66), tin, [-2.32, 0.36, -1.4])
  add(new THREE.BoxGeometry(1.1, 0.08, 0.71), tin, [-2.32, 0.76, -1.4])
  for (const x of [-2.72, -1.92]) add(new THREE.BoxGeometry(0.07, 0.82, 0.72), brass, [x, 0.41, -1.4])
  add(new THREE.BoxGeometry(0.13, 0.14, 0.04), brass, [-2.32, 0.68, -1.04])

  const lamp = new THREE.Group()
  lamp.position.set(lampAt.x, 0.8, lampAt.z - 0.12)
  scene.add(lamp)
  const iron = matte("#7c2f22", { roughness: 0.5, metalness: 0.35 })
  // Turned on a wheel: the points are joined by a smooth curve.
  const turned = (points: [number, number][], seg = 28) =>
    new THREE.LatheGeometry(
      new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(points.length * 6).map((v) => v.setX(Math.max(0, v.x))),
      seg,
    )
  const noShadow = { parent: lamp, cast: false, take: false }
  add(turned([[0, 0], [0.17, 0], [0.18, 0.05], [0.14, 0.12], [0.07, 0.16], [0.07, 0.19]]), iron, [0, 0, 0], noShadow)
  add(turned([[0.07, 0.5], [0.1, 0.53], [0.06, 0.58], [0.06, 0.62], [0, 0.64]]), iron, [0, 0, 0], noShadow)
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), iron, [s * 0.155, 0.32, 0], noShadow)
  const handle = add(new THREE.TorusGeometry(0.155, 0.01, 6, 24, Math.PI), iron, [0, 0.57, 0], noShadow)
  handle.scale.y = 1.25
  const glass = keep(new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0.32, depthWrite: false }))
  add(turned([[0.065, 0.18], [0.115, 0.27], [0.12, 0.34], [0.075, 0.5]]), glass, [0, 0, 0], noShadow)
  const fire = keep(new THREE.MeshBasicMaterial({ color: "#fff0c8", toneMapped: false }))
  const flame = add(turned([[0, 0], [0.03, 0.035], [0.024, 0.085], [0, 0.16]], 12), fire, [0, 0.23, 0], noShadow)
  const glowMap = paint(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    r.addColorStop(0, "rgb(255 255 255 / 0.95)")
    r.addColorStop(0.16, "rgb(255 255 255 / 0.36)")
    r.addColorStop(0.5, "rgb(255 255 255 / 0.09)")
    r.addColorStop(1, "rgb(255 255 255 / 0)")
    g.fillStyle = r
    g.fillRect(0, 0, 256, 256)
  })
  const glowMat = keep(new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }))
  const glow = new THREE.Sprite(glowMat)
  glow.position.set(lampAt.x, 1.1, lampAt.z + 0.1)
  scene.add(glow)

  // A shelf of steel and brass over the trunk, and a water pot in the far corner.
  add(new THREE.BoxGeometry(1.3, 0.06, 0.3), darkWood, [-3.15, 2.12, -1.95])
  const steel = matte("#b9c2cf", { roughness: 0.35, metalness: 0.7 })
  const cup = keep(turned([[0, 0], [0.07, 0], [0.09, 0.2], [0.082, 0.2], [0.064, 0.02]], 18))
  for (const [x, s] of [[-3.62, 1], [-3.4, 1.15], [-3.18, 0.9]] as const) add(cup, steel, [x, 2.15, -1.93]).scale.setScalar(s)
  const pot: [number, number][] = [[0, 0], [0.1, 0.01], [0.17, 0.08], [0.18, 0.15], [0.12, 0.24], [0.07, 0.28], [0.07, 0.31], [0.1, 0.34]]
  add(turned(pot), brass, [-2.8, 2.15, -1.93])
  add(turned(pot, 28), matte(C.clay), [3.35, 0, -1.45]).scale.setScalar(2.5)
  add(turned(pot, 28), matte("#8d4a2d"), [3.95, 0, -1.2]).scale.setScalar(1.7)

  /* ---------------------------------------------------------------- the bed */

  const leg = keep(turned([[0, 0], [0.05, 0], [0.065, 0.1], [0.045, 0.18], [0.075, 0.28], [0.05, 0.36], [0.08, 0.44], [0.08, 0.6], [0.06, 0.66], [0.075, 0.71], [0.03, 0.77], [0, 0.78]], 20))
  const lacquer = matte(C.madder, { roughness: 0.5 })
  for (const x of [BED.left, BED.right]) for (const z of [BED.front, BED.back]) add(leg, lacquer, [x, 0, z])
  for (const z of [BED.front, BED.back]) add(new THREE.BoxGeometry(BED.right - BED.left, 0.09, 0.08), wood, [(BED.left + BED.right) / 2, 0.5, z])
  for (const x of [BED.left, BED.right]) add(new THREE.BoxGeometry(0.08, 0.09, BED.front - BED.back), wood, [x, 0.5, (BED.front + BED.back) / 2])
  add(new THREE.BoxGeometry(BED.right - BED.left - 0.06, 0.12, BED.front - BED.back - 0.04), matte("#d8c7a8"), [(BED.left + BED.right) / 2, 0.56, (BED.front + BED.back) / 2])

  const cushion = new THREE.SphereGeometry(1, 36, 24)
  const p = cushion.attributes.position
  for (let i = 0; i < p.count; i++) {
    const soft = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k
    p.setXYZ(i, soft(p.getX(i), 0.74), p.getY(i), soft(p.getZ(i), 0.74))
  }
  cushion.computeVertexNormals()
  // Stripes straight across, not round the poles of the ball it was made from.
  const uv = cushion.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) * 0.5 + 0.5, p.getX(i) * 0.5 + 0.5)
  const ticking = paint(256, 256, (g) => {
    g.fillStyle = "#efe4cf"
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = "#5f7fb0"
    for (let x = 0; x < 256; x += 21) g.fillRect(x, 0, 4, 256)
  })
  const pillow = add(cushion, keep(new THREE.MeshStandardMaterial({ map: ticking, roughness: 1 })), [-0.98, 0.7, LIES - 0.05])
  pillow.scale.set(0.36, 0.12, 0.5)
  pillow.rotation.z = -0.12

  /* ---------------------------------------------------------------- the child */

  const skin = matte(C.skin, { roughness: 0.75 })
  const ink = matte("#2a1710")
  const SHIRT = "#2f7d78"
  add(new THREE.SphereGeometry(0.2, 24, 18), matte(SHIRT), [-0.5, 0.74, LIES]).scale.set(1.1, 0.8, 1.2)
  const kurta = paint(640, 420, (g) => {
    g.fillStyle = SHIRT
    g.fillRect(0, 0, 640, 420)
    g.fillStyle = "rgb(243 227 196 / 0.6)"
    for (let y = 0; y < 9; y++)
      // None at the neck end, where the cloth is drawn in and they'd stretch.
      for (let x = 3; x < 15; x++) {
        g.beginPath()
        g.arc(24 + x * 44 + (y % 2) * 22, 24 + y * 47, 4.5, 0, 7)
        g.fill()
      }
    // The placket down the front, with its buttons.
    g.fillStyle = "#256560"
    g.fillRect(0, 188, 400, 40)
    g.fillStyle = C.marigold
    for (let x = 130; x < 400; x += 84) {
      g.beginPath()
      g.arc(x, 208, 11, 0, 7)
      g.fill()
    }
  })
  const LONG = 34
  const ROUND = 20
  const torso = add(new THREE.PlaneGeometry(1, 1, LONG, ROUND), keep(new THREE.MeshStandardMaterial({ map: kurta, roughness: 0.95, side: THREE.DoubleSide })), [0, 0, 0])
  torso.frustumCulled = false
  const layTorso = (breath: number) => {
    const at = torso.geometry.attributes.position
    for (let j = 0, k = 0; j <= ROUND; j++)
      for (let i = 0; i <= LONG; i++, k++) {
        const x = THREE.MathUtils.lerp(-0.62, 0.6, i / LONG)
        const a = Math.PI * (1 - j / ROUND)
        const wide = 0.17 + 0.08 * bell(x + 0.32, 0.26) + (0.07 + 0.012 * breath) * bell(x - 0.02, 0.34)
        at.setXYZ(k, x, BED.y + 0.02 + Math.sin(a) ** 0.85 * childHeight(x, breath), LIES + Math.cos(a) * wide)
      }
    at.needsUpdate = true
    torso.geometry.computeVertexNormals()
  }
  // One arm lies beside the tummy, out of the way of the count.
  const limb = (from: [number, number, number], to: [number, number, number], radius: number, material: THREE.Material) => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const mesh = add(new THREE.CapsuleGeometry(radius, a.distanceTo(b), 8, 18), material, [mid.x, mid.y, mid.z])
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
  }
  limb([-0.44, 0.75, LIES + 0.25], [-0.2, 0.69, LIES + 0.35], 0.07, matte(SHIRT))
  limb([-0.17, 0.685, LIES + 0.355], [0.0, 0.67, LIES + 0.37], 0.05, skin)
  add(new THREE.SphereGeometry(0.062, 16, 12), skin, [0.09, 0.67, LIES + 0.372]).scale.set(1.25, 0.8, 0.95)
  const head = new THREE.Group()
  // Lying with the head to the left, face turned a little from the ceiling towards us.
  const tilt = 0.5
  head.setRotationFromMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt)),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)),
    ),
  )
  head.rotateZ(-0.16)
  head.position.set(-0.84, 0.955, LIES + 0.02)
  scene.add(head)
  const on = { parent: head }
  const flat = { parent: head, cast: false, take: false }
  add(new THREE.SphereGeometry(0.235, 36, 28), skin, [0, 0, 0], on).scale.set(0.98, 1.02, 0.95)
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.05, 14, 10), skin, [s * 0.232, -0.03, 0.01], on)
    // Asleep: lids closed, lashes down.
    const lid = add(new THREE.TorusGeometry(0.04, 0.0075, 6, 18, Math.PI), ink, [s * 0.088, -0.002, 0.212], flat)
    lid.rotation.set(0, s * 0.38, Math.PI)
    const brow = add(new THREE.TorusGeometry(0.05, 0.006, 6, 14, Math.PI * 0.6), ink, [s * 0.09, 0.033, 0.208], flat)
    brow.rotation.set(-0.15, s * 0.38, Math.PI * 0.2)
    const cheek = add(new THREE.CircleGeometry(0.036, 20), keep(new THREE.MeshBasicMaterial({ color: "#d4573f", transparent: true, opacity: 0.3, depthWrite: false })), [s * 0.126, -0.068, 0.194], flat)
    cheek.rotation.set(0.28, s * 0.62, 0)
  }
  add(new THREE.SphereGeometry(0.026, 14, 10), skin, [0, -0.045, 0.228], on)
  const mouth = add(new THREE.TorusGeometry(0.026, 0.006, 6, 14, Math.PI * 0.8), matte("#7c3427"), [0, -0.1, 0.206], flat)
  mouth.rotation.set(0.35, 0, Math.PI * 1.1)
  // A knitted cap, striped round, with a bobble.
  const knit = paint(256, 256, (g) => {
    const bands = [C.madder, C.madder, C.cream, C.marigold, C.madder, C.cream, C.indigo, C.madder]
    bands.forEach((b, i) => {
      g.fillStyle = b
      g.fillRect(0, i * 32, 256, 32)
    })
    g.strokeStyle = "rgb(30 10 8 / 0.22)"
    g.lineWidth = 2
    for (let y = 0; y < 256; y += 10)
      for (let x = 0; x < 256; x += 10) {
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + 5, y + 7)
        g.lineTo(x + 10, y)
        g.stroke()
      }
  })
  const wool = keep(new THREE.MeshStandardMaterial({ map: knit, roughness: 1 }))
  const cap = add(new THREE.SphereGeometry(0.256, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.43), wool, [0, 0.012, -0.012], on)
  cap.rotation.x = -0.14
  const brim = add(new THREE.TorusGeometry(0.247, 0.028, 10, 40), matte(C.marigold, { roughness: 1 }), [0, 0.066, -0.02], on)
  brim.rotation.x = Math.PI / 2 - 0.14
  add(new THREE.IcosahedronGeometry(0.068, 2), matte(C.cream, { roughness: 1, flatShading: true }), [0, 0.29, -0.05], on)
  // Small fingers over the edge of the quilt, until it's folded back.
  const fingers = Array.from({ length: 4 }, (_, i) =>
    add(new THREE.SphereGeometry(0.03, 10, 8), skin, [-0.425 + i * 0.004, 0.935 - i * 0.012, LIES + 0.1 + i * 0.047]),
  )

  /* ---------------------------------------------------------------- the quilt */

  const N = 10
  const cell = 120
  const patches = Array.from({ length: N * N }, () => [Math.floor(rnd() * 6), Math.floor(rnd() * 5)])
  // No two touching squares share a colour.
  for (let i = 0; i < patches.length; i++)
    while ((i % N && patches[i][0] === patches[i - 1][0]) || (i >= N && patches[i][0] === patches[i - N][0])) patches[i][0] = (patches[i][0] + 1) % 6
  const cloth = paint(N * cell, N * cell, (g) => {
    const base = [C.madder, C.marigold, C.indigo, C.cream, C.leaf, "#c8643a"]
    const print = [C.cream, C.madder, C.cream, C.madder, C.marigold, C.cream]
    patches.forEach(([c, kind], i) => {
      const x = (i % N) * cell
      const y = Math.floor(i / N) * cell
      g.fillStyle = base[c]
      g.fillRect(x, y, cell, cell)
      g.fillStyle = g.strokeStyle = print[c]
      g.globalAlpha = 0.75
      if (kind === 0) for (let a = 0; a < 16; a++) g.fillRect(x + 17 + (a % 4) * 27, y + 17 + Math.floor(a / 4) * 27, 6, 6)
      if (kind === 1) for (let a = 0; a < 5; a++) g.fillRect(x, y + 12 + a * 24, cell, 5)
      if (kind === 2)
        for (let a = 0; a < 8; a++) {
          const t = (a / 8) * Math.PI * 2
          g.beginPath()
          g.ellipse(x + 60 + Math.cos(t) * 22, y + 60 + Math.sin(t) * 22, 16, 7, t, 0, 7)
          g.fill()
        }
      if (kind === 3) {
        g.lineWidth = 5
        for (const r of [16, 32]) {
          g.beginPath()
          g.moveTo(x + 60, y + 60 - r)
          g.lineTo(x + 60 + r, y + 60)
          g.lineTo(x + 60, y + 60 + r)
          g.lineTo(x + 60 - r, y + 60)
          g.closePath()
          g.stroke()
        }
      }
      g.globalAlpha = 1
    })
    // Running stitch along every seam.
    g.strokeStyle = "rgb(250 238 214 / 0.85)"
    g.lineWidth = 3.4
    g.setLineDash([13, 9])
    for (let i = 0; i <= N; i++)
      for (const d of [-9, 9]) {
        g.beginPath()
        g.moveTo(i * cell + d, 0)
        g.lineTo(i * cell + d, N * cell)
        g.moveTo(0, i * cell + d)
        g.lineTo(N * cell, i * cell + d)
        g.stroke()
      }
    // The turned-down edge by the chin, and a binding round the rest.
    g.fillStyle = "#f1e6d0"
    g.fillRect(0, 0, 74, N * cell)
    g.fillStyle = C.madder
    g.fillRect(74, 0, 9, N * cell)
    g.fillRect(0, N * cell - 20, N * cell, 20)
  })
  const puff = paint(
    N * 64,
    N * 64,
    (g) => {
      g.fillStyle = "#000"
      g.fillRect(0, 0, N * 64, N * 64)
      for (let i = 0; i < N * N; i++) {
        const x = (i % N) * 64 + 32
        const y = Math.floor(i / N) * 64 + 32
        const r = g.createRadialGradient(x, y, 2, x, y, 42)
        r.addColorStop(0, "#fff")
        r.addColorStop(0.55, "#bbb")
        r.addColorStop(1, "#000")
        g.fillStyle = r
        g.fillRect(x - 32, y - 32, 64, 64)
      }
    },
    false,
  )
  const across = opts.light ? 44 : 72
  const down = opts.light ? 40 : 64
  const quilt = add(new THREE.PlaneGeometry(1, 1, across, down), keep(new THREE.MeshStandardMaterial({ map: cloth, bumpMap: puff, bumpScale: 5, roughness: 1, side: THREE.DoubleSide })), [0, 0, 0])
  quilt.frustumCulled = false
  // Its lining shows where it's folded back.
  const plain = paint(300, 1100, (g) => {
    g.fillStyle = "#ead9b8"
    g.fillRect(0, 0, 300, 1100)
    g.strokeStyle = "rgb(168 64 47 / 0.5)"
    g.lineWidth = 4
    g.setLineDash([12, 10])
    for (let x = 48; x < 270; x += 54) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, 1100)
      g.stroke()
    }
    g.fillStyle = C.madder
    g.fillRect(274, 0, 26, 1100)
    g.fillRect(0, 1080, 300, 20)
  })
  const TURNED = 16
  const lining = add(new THREE.PlaneGeometry(1, 1, TURNED, down), keep(new THREE.MeshStandardMaterial({ map: plain, roughness: 1, side: THREE.DoubleSide })), [0, 0, 0])
  lining.frustumCulled = false
  const flatPart = BED.front - BED.back
  /** Where the cloth lies, `x` along the bed and `s` from its far edge, over the front and down. `lift` raises it off what's under it. */
  const cloth3 = (at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number, x: number, s: number, breath: number, lift: number) => {
    const z = BED.back + Math.min(s, flatPart)
    // Past the edge of the bed the cloth hangs, in soft folds.
    const hang = Math.max(0, s - flatPart)
    const fold = Math.sin(x * 10 + 0.6) * 0.5 + Math.sin(x * 17) * 0.25
    const out = ease(Math.min(1, hang / 0.14))
    at.setXYZ(
      k,
      x + hang * 0.04 * Math.sin(x * 6),
      BED.y + quiltHeight(x, z, breath) - hang * (1 - 0.06 * fold) + lift * (1 - out),
      z + Math.min(hang, 0.07) + hang * 0.16 * fold * 0.5 + lift * out,
    )
  }
  /** `back` is 0 with the quilt up to the chin, 1 with it folded back to the waist. */
  const layQuilt = (breath: number, back: number) => {
    const edge = THREE.MathUtils.lerp(QUILT.left, FOLD.at, back)
    const whole = QUILT.right - QUILT.left
    // The patches stay where they are on the cloth as its edge moves.
    for (const t of [cloth, puff]) {
      t.repeat.x = (QUILT.right - edge) / whole
      t.offset.x = (edge - QUILT.left) / whole
    }
    const at = quilt.geometry.attributes.position
    for (let j = 0, k = 0; j <= down; j++)
      for (let i = 0; i <= across; i++, k++) cloth3(at, k, THREE.MathUtils.lerp(edge, QUILT.right, i / across), (j / down) * QUILT.length, breath, 0)
    at.needsUpdate = true
    quilt.geometry.computeVertexNormals()
    lining.visible = back > 0.02
    if (lining.visible) {
      const turn = lining.geometry.attributes.position
      for (let j = 0, k = 0; j <= down; j++)
        for (let i = 0; i <= TURNED; i++, k++) {
          const u = i / TURNED
          // Round the fold, then lying back on the quilt.
          const round = Math.min(1, u / 0.2)
          const lift = 0.085 * Math.sqrt(1 - (1 - round) ** 2) * (1 - 0.45 * u)
          cloth3(turn, k, edge + u * FOLD.lining * back - 0.035 * Math.sin(round * Math.PI), (j / down) * QUILT.length, breath, lift)
        }
      turn.needsUpdate = true
      lining.geometry.computeVertexNormals()
    }
    const held = Math.max(0.001, 1 - back * 6)
    for (const f of fingers) f.scale.set(1.5 * held, 0.9 * held, 0.85 * held)
  }

  /* ---------------------------------------------------------------- the wall with the door we come in by */

  const face = new THREE.Shape([new THREE.Vector2(-16, -4), new THREE.Vector2(16, -4), new THREE.Vector2(16, 12), new THREE.Vector2(-16, 12)])
  face.holes.push(new THREE.Path([new THREE.Vector2(-1.25, -0.02), new THREE.Vector2(-1.25, 3.05), new THREE.Vector2(1.25, 3.05), new THREE.Vector2(1.25, -0.02)]))
  const DOOR = 7.6
  const entry = new THREE.Group()
  entry.position.z = DOOR
  scene.add(entry)
  const inEntry = { parent: entry, cast: false, take: false }
  // Flat, so it meets the screen's own ground (bg-teak) without an edge.
  add(new THREE.ShapeGeometry(face), keep(new THREE.MeshBasicMaterial({ color: OUTSIDE, toneMapped: false })), [0, 0, 0.3], inEntry)
  const jamb = keep(new THREE.MeshStandardMaterial({ color: "#8a5636", emissive: "#5a2f1c", roughness: 0.9 }))
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 3.2, 0.42), jamb, [s * 1.24, 1.55, 0.12], inEntry)
  add(new THREE.BoxGeometry(2.64, 0.16, 0.42), jamb, [0, 3.1, 0.12], inEntry)

  /* ---------------------------------------------------------------- moving */

  let rate = 34
  let mood: Mood = "calm"
  let cameraOn = false
  /** How far the quilt is folded back. */
  let back = 0
  let shaking = false
  let inside = opts.still ? 1 : 0
  let close = 0
  let wantInside = inside
  let wantClose = 0
  let running = false
  let raf = 0
  let last = 0
  let clock = 0
  let breathAt = 0
  let aspect = 1
  const lampColor = MOODS.calm.color.clone()
  let power = 1
  let room = 1
  const pointer = new THREE.Vector2()
  const lean = new THREE.Vector2()
  const look = new THREE.Vector3()

  const placeCamera = () => {
    // Narrow screens need a wider view to keep the child's face beside the phone.
    const tall = THREE.MathUtils.clamp((1.15 - aspect) / 0.6, 0, 1)
    const e = ease(inside)
    const k = ease(close)
    const lerp = THREE.MathUtils.lerp
    camera.fov = lerp(lerp(32, 38, tall), lerp(32, 48, tall), k)
    camera.position.set(
      lerp(0, lerp(0.12, -1.45, tall), k) + lean.x * 0.14,
      lerp(lerp(1.5, 1.85, e), lerp(1.7, 1.75, tall), k) + lean.y * 0.07,
      lerp(lerp(15.5, lerp(6.1, 6.6, tall), e), lerp(4.6, 4.5, tall), k),
    )
    look.set(
      lerp(0, lerp(0.12, -1.45, tall), k) + lean.x * 0.04,
      lerp(lerp(1.5, lerp(1.2, 1.12, tall), e), lerp(1.12, 0.1, tall), k),
      LIES,
    )
    camera.lookAt(look)
    camera.updateProjectionMatrix()
  }

  const drawPhone = () => {
    const g = opts.phone.getContext("2d")
    if (!cameraOn || !g) return
    const w = opts.phone.clientWidth
    const h = opts.phone.clientHeight
    if (!w || !h) return
    const pw = Math.round(w * dpr)
    const ph = Math.round(h * dpr)
    if (opts.phone.width !== pw || opts.phone.height !== ph) {
      opts.phone.width = pw
      opts.phone.height = ph
    }
    const j = shaking && !opts.still ? 1 : 0
    const n = (a: number, b: number) => Math.sin(clock * a) * Math.sin(clock * b + a)
    phoneCamera.aspect = w / h
    // On the tummy, with the face out of the picture, as the app asks.
    phoneCamera.position.set(0.12 + j * 0.16 * n(17, 5.3), 2.2 + j * 0.08 * n(13, 7.1), 1.12 + j * 0.1 * n(11, 6.4))
    phoneCamera.lookAt(0.12 + j * 0.22 * n(14.5, 4.1), 0.84 + j * 0.16 * n(19, 3.7), LIES)
    phoneCamera.rotateZ(j * 0.14 * n(15, 4.9))
    phoneCamera.updateProjectionMatrix()
    // Drawn into a corner of the big canvas, copied to the phone, then painted over below.
    renderer.setScissorTest(true)
    renderer.setViewport(0, 0, w, h)
    renderer.setScissor(0, 0, w, h)
    renderer.render(scene, phoneCamera)
    g.drawImage(canvas, 0, canvas.height - ph, pw, ph, 0, 0, pw, ph)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight)
  }

  const draw = () => {
    const flick = opts.still ? 0 : 0.045 * Math.sin(clock * 9.1) * Math.sin(clock * 3.7) + 0.03 * Math.sin(clock * 21) * Math.sin(clock * 1.3)
    const lit = power * (1 + flick)
    beam.color.copy(lampColor)
    halo.color.copy(lampColor)
    beam.intensity = 46 * lit
    halo.intensity = 6.4 * lit
    bounce.color.copy(lampColor).lerp(WHITE, 0.3)
    bounce.intensity = 1.5 * room
    glowMat.color.copy(lampColor)
    glowMat.opacity = Math.min(1, 0.4 + 0.5 * lit)
    glow.scale.setScalar(1.7 + 0.9 * Math.min(1.4, lit))
    fire.color.copy(lampColor).lerp(WHITE, 0.62)
    glass.color.copy(lampColor)
    flame.scale.set(1, 0.75 + 0.35 * lit, 1)
    sky.intensity = 0.34 * room
    front.intensity = 5 * room
    moon.intensity = 34 * (0.6 + 0.4 * room)
    screen.intensity = THREE.MathUtils.damp(screen.intensity, cameraOn ? 1.1 : 0, 6, 0.016)
    // Quicker in than out, with a short rest, as a sleeping child breathes.
    const t = breathAt % 1
    const breath = opts.still ? 0.4 : t < 0.42 ? -Math.cos((t / 0.42) * Math.PI) : Math.cos(Math.min(1, (t - 0.42) / 0.48) * Math.PI)
    layTorso(breath)
    layQuilt(breath, back)
    flakes.forEach((f, i) => f.offset.set(Math.sin(clock * 0.3 + i) * 0.03, clock * (i ? 0.085 : 0.05)))
    placeCamera()
    entry.visible = inside < 0.995
    renderer.shadowMap.needsUpdate = true
    drawPhone()
    renderer.render(scene, camera)
  }

  const settle = (dt: number) => {
    const damp = THREE.MathUtils.damp
    const m = MOODS[mood]
    lampColor.lerp(m.color, 1 - Math.exp(-5 * dt))
    power = damp(power, m.power, 5, dt)
    room = damp(room, m.room, 5, dt)
    inside = damp(inside, wantInside, 9, dt)
    close = damp(close, wantClose, 7, dt)
    back = damp(back, cameraOn ? 1 : 0, 4.5, dt)
    lean.x = damp(lean.x, pointer.x, 3, dt)
    lean.y = damp(lean.y, pointer.y, 3, dt)
  }

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    clock += dt
    breathAt += (dt * rate) / 60
    settle(dt)
    draw()
  }

  /** One picture with everything already where it's going. */
  const still = () => {
    settle(60)
    draw()
  }
  const changed = () => {
    if (opts.still && canvas.width > 1) still()
  }

  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    aspect = w / h
    camera.aspect = aspect
    renderer.setSize(w, h, false)
    if (!raf) draw()
  }
  const watcher = new ResizeObserver(resize)
  watcher.observe(host)

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
  }
  if (!opts.still) window.addEventListener("pointermove", onPointer, { passive: true })

  placeCamera()
  layTorso(0)
  layQuilt(0, 0)

  return {
    setRate(perMinute) {
      rate = perMinute
    },
    setMood(next) {
      mood = next
      changed()
    },
    setCamera(open) {
      cameraOn = open
      changed()
    },
    setShaking(shake) {
      shaking = shake
      changed()
    },
    setPlace(nextInside, nextClose) {
      wantInside = opts.still ? 1 : nextInside
      const to = opts.still ? Math.round(nextClose) : nextClose
      const moved = to !== wantClose
      wantClose = to
      if (moved) changed()
    },
    setRunning(run) {
      if (opts.still || run === running) return
      running = run
      cancelAnimationFrame(raf)
      raf = 0
      if (run) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    },
    dispose() {
      cancelAnimationFrame(raf)
      watcher.disconnect()
      window.removeEventListener("pointermove", onPointer)
      for (const x of bin) x.dispose()
      beam.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
