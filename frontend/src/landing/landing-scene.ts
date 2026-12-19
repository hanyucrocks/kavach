// The first screen's 3D scene, drawn with three.js (MIT): the demo village under a headline of ice.
// Loaded on its own after the page, and only by the landing page: the file name keeps its chunk under
// assets/landing-*, which vite.config.ts leaves out of the ASHA app's offline download.
//
// Everything that never changes (lanes, houses, trees) is baked into one mesh. What does change is the
// light: each home's windows follow its status on tonight's list. Clicking a letter shatters it and
// takes the camera to a home on that list.
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { SITES } from "./data/village"
import { createIceWord } from "./landing-letters"
import type { LiveHome } from "./live"

export interface SceneLabel {
  code: string
  /** Pixels from the canvas's top left. */
  x: number
  y: number
}

export type Phrase = "list" | "first" | "cold"

export interface SceneOptions {
  /** Less motion asked for: draw a still picture, redrawn only when something changes. */
  still: boolean
  /** Fewer flakes and a lower resolution, for phones. */
  light: boolean
  onHover: (code: string | null) => void
  /** Called after each frame with where the pinned and hovered homes are on screen. */
  onFrame: (pin: SceneLabel | null, hover: SceneLabel | null) => void
  /** The camera is going to a home, or there's no list and so no home. Says whether a letter sent it there. */
  onKnock: (code: string | null, letter: boolean) => void
  /** The camera left for a home, or came back. */
  onFly: (away: boolean) => void
}

export interface VillageSceneHandle {
  setHomes: (homes: LiveHome[]) => void
  /** Rings out from a home whose status just changed. */
  announce: (code: string) => void
  /** Knocks on the next letter: the same as clicking it. */
  knock: () => void
  /** The words someone is pointing at: every home on the list, the first one to check, or the cold. */
  point: (at: Phrase | null) => void
  /** Keeps the beams over the list's homes up for a while, for a tap or a key press. */
  light: () => void
  /** Goes straight to the first home to check. */
  visit: () => void
  /** A gust breaks the whole headline, letter by letter. */
  gust: () => void
  setRunning: (on: boolean) => void
  dispose: () => void
}

const NIGHT = new THREE.Color("#0a1224")
/** Where the hills meet the sky. */
const HAZE = new THREE.Color("#16264d")
const C = {
  snow: new THREE.Color("#c6d4ec"),
  lane: new THREE.Color("#8d9fc4"),
  print: new THREE.Color("#6f86ba"),
  dark: new THREE.Color("#223256"),
  amber: new THREE.Color("#ffb64a"),
  urgent: new THREE.Color("#ff4d73"),
  seen: new THREE.Color("#35d6c0"),
  unreached: new THREE.Color("#b48cff"),
}
const WALLS = ["#b7a38f", "#a9b4c4", "#8fa7b8", "#c3ab86", "#a58f86", "#9db0a4"].map((c) => new THREE.Color(c))

/** Small seeded random, so the village looks the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The level ground above the village where the letters stand. */
const LEDGE = { z: -30, y: 3.6 }

/** Level where people live, drifts beyond, hills at the horizon. */
function groundY(x: number, z: number) {
  const r = Math.hypot(x, z)
  const swell = Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + Math.sin(x * 0.13 - z * 0.19)
  const near = swell * 0.06 + Math.max(0, r - 18) * 0.05 * (1 + swell * 0.5)
  const far = 1.2 + (Math.sin(x * 0.045 + 2) * Math.cos(z * 0.052 + 1) + 1) * 1.5 + Math.max(0, -z - 62) * 0.085 * (1 + 0.45 * Math.sin(x * 0.037 + 1) + 0.2 * Math.sin(x * 0.11))
  const k = THREE.MathUtils.smoothstep(r, 20, 44)
  const base = near * (1 - k) + far * k
  const shelf = Math.exp(-(((z - LEDGE.z) / 7.5) ** 4)) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 46, 62))
  return base * (1 - shelf) + LEDGE.y * shelf
}

interface House extends THREE.Vector2 {
  code: string
  /** Facing: the door looks at the lane. */
  turn: number
  hut: boolean
  scale: number
  wall: THREE.Color
}

export function createVillageScene(host: HTMLElement, opts: SceneOptions): VillageSceneHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.light ? 1.5 : 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const canvas = renderer.domElement
  // A sideways drag turns the village; an up or down swipe still scrolls the page.
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab"
  host.appendChild(canvas)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(HAZE, 70, 210)
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 500)
  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }

  /* ---------------------------------------------------------------- light */

  scene.add(new THREE.HemisphereLight("#5c7fc0", "#0d1834", 0.62))
  const moon = new THREE.DirectionalLight("#a9c2ff", 0.95)
  moon.position.set(-26, 22, 9)
  moon.castShadow = true
  moon.shadow.mapSize.setScalar(opts.light ? 2048 : 4096)
  moon.shadow.camera.left = moon.shadow.camera.bottom = -54
  moon.shadow.camera.right = moon.shadow.camera.top = 54
  moon.shadow.camera.near = -60
  moon.shadow.camera.far = 140
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.03
  scene.add(moon)

  /* ---------------------------------------------------------------- what never changes */

  const rnd = seeded(26)
  const houses: House[] = SITES.map((s) => {
    // Each door faces the village centre, a little off true.
    const turn = Math.atan2(-s.x, -s.z) + (rnd() - 0.5) * 0.7
    return Object.assign(new THREE.Vector2(s.x, s.z), {
      code: s.code,
      turn,
      hut: rnd() < 0.5,
      scale: 0.92 + rnd() * 0.22,
      wall: WALLS[Math.floor(rnd() * WALLS.length)],
    })
  })
  const byCode = new Map(houses.map((h, i) => [h.code, i]))

  const parts: THREE.BufferGeometry[] = []
  const bake = (geo: THREE.BufferGeometry, color: THREE.Color, m: THREE.Matrix4) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.applyMatrix4(m)
    g.deleteAttribute("uv")
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) color.toArray(col, i * 3)
    g.setAttribute("color", new THREE.BufferAttribute(col, 3))
    parts.push(g)
  }
  const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      new THREE.Vector3(sx, sy, sz),
    )

  const box = new THREE.BoxGeometry(1, 1, 1)
  const gable = gableGeometry()
  const ball = new THREE.IcosahedronGeometry(1, 1)
  const post = new THREE.CylinderGeometry(1, 1, 1, 6)

  for (const h of houses) {
    const root = at(h.x, groundY(h.x, h.y), h.y, h.scale, h.scale, h.scale, h.turn)
    const put = (geo: THREE.BufferGeometry, color: THREE.Color, m: THREE.Matrix4) => bake(geo, color, root.clone().multiply(m))
    const shade = h.wall.clone().multiplyScalar(0.62)
    const thatch = new THREE.Color("#6e5a44")
    if (h.hut) {
      // A kutcha house: mud walls under a thatched gable, snow lying on it.
      put(box, h.wall, at(0, 0.5, 0, 1.7, 1, 1.35))
      put(gable, thatch, at(0, 0.98, 0, 2.15, 0.78, 1.85))
      put(gable, C.snow, at(0, 1.1, 0, 2.0, 0.76, 1.72))
      put(box, shade, at(0, 0.06, 0.85, 1.9, 0.12, 0.5))
    } else {
      // A pucca house: flat roof with a low parapet and a stair room.
      put(box, h.wall, at(0, 0.6, 0, 1.75, 1.2, 1.5))
      put(box, shade, at(0, 1.24, 0, 1.9, 0.12, 1.65))
      put(box, C.snow, at(0, 1.33, 0, 1.78, 0.1, 1.53))
      put(box, h.wall, at(-0.5, 1.6, -0.35, 0.6, 0.5, 0.6))
      put(box, C.snow, at(-0.5, 1.89, -0.35, 0.68, 0.09, 0.68))
      put(box, shade, at(0.28, 0.98, 0.86, 0.85, 0.06, 0.36))
    }
    put(box, new THREE.Color("#4a3a30"), at(0.28, 0.36, h.hut ? 0.685 : 0.76, 0.36, 0.72, 0.04))
  }

  // Lanes: the shortest set of paths that joins every door to the village centre.
  const doors = houses.map((h) => {
    const d = 1.75 * h.scale
    return new THREE.Vector2(h.x + Math.sin(h.turn) * d, h.y + Math.cos(h.turn) * d)
  })
  const CENTRE = doors.length
  const nodes = [...doors, new THREE.Vector2(0, 0)]
  const lanes = joinLanes(nodes, CENTRE)
  for (let i = 0; i < nodes.length; i++) {
    if (lanes[i] >= 0) bakeLane(nodes[i], nodes[lanes[i]])
  }
  function bakeLane(a: THREE.Vector2, b: THREE.Vector2) {
    const len = a.distanceTo(b)
    const steps = Math.max(2, Math.ceil(len / 0.6))
    const side = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize()
    const edge = Array.from({ length: steps + 1 }, (_, i) => {
      const p = a.clone().lerp(b, i / steps)
      const w = 0.36 + Math.sin(i * 1.7 + a.x) * 0.06
      return [1, -1].map((s) => {
        const x = p.x + side.x * w * s
        const z = p.y + side.y * w * s
        return new THREE.Vector3(x, groundY(x, z) + 0.035, z)
      })
    })
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < steps; i++) {
      const [l0, r0] = edge[i]
      const [l1, r1] = edge[i + 1]
      pts.push(l0, l1, r0, r0, l1, r1)
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts)
    g.computeVertexNormals()
    // Whichever way the strip winds, it lies on the ground and faces the sky.
    const n = g.attributes.normal as THREE.BufferAttribute
    if (n.getY(0) < 0) {
      for (let i = 0; i < pts.length; i += 3) [pts[i], pts[i + 1]] = [pts[i + 1], pts[i]]
      g.setFromPoints(pts)
      g.computeVertexNormals()
    }
    bake(g, C.lane, new THREE.Matrix4())
    g.dispose()
  }

  // The village centre: a hand pump on a low platform.
  bake(post, new THREE.Color("#93a2bd"), at(0, 0.1, 0, 1.15, 0.2, 1.15))
  bake(post, new THREE.Color("#3f7f86"), at(0, 0.65, 0, 0.12, 1, 0.12))
  bake(box, new THREE.Color("#3f7f86"), at(0.28, 1.05, 0, 0.66, 0.07, 0.07))

  // Round-crowned trees, kept clear of doors and lanes.
  const clear = (x: number, z: number, gap: number) =>
    houses.every((h) => Math.hypot(h.x - x, h.y - z) > gap) &&
    nodes.every((a, i) => lanes[i] < 0 || distanceToLane(x, z, a, nodes[lanes[i]]) > gap * 0.5)
  for (let i = 0, made = 0; i < 900 && made < 62; i++) {
    const a = rnd() * Math.PI * 2
    const r = 3 + Math.sqrt(rnd()) * 17.5
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (!clear(x, z, 2.1)) continue
    const s = 0.55 + rnd() * 0.6
    const y = groundY(x, z)
    bake(post, new THREE.Color("#4b3f3a"), at(x, y + 0.55 * s, z, 0.1 * s, 1.1 * s, 0.1 * s))
    bake(ball, new THREE.Color(rnd() < 0.5 ? "#2f5358" : "#3a5f5a"), at(x, y + 1.5 * s, z, 0.85 * s, 0.75 * s, 0.85 * s, rnd() * 3))
    bake(ball, C.snow, at(x - 0.08 * s, y + 1.78 * s, z - 0.05 * s, 0.7 * s, 0.52 * s, 0.7 * s, rnd() * 3))
    made++
  }

  // More of them out to the hills, but none in front of the letters or the words.
  for (let i = 0, made = 0; i < 2600 && made < 330; i++) {
    const x = (rnd() - 0.5) * 210
    const z = 34 - rnd() * 150
    const near = Math.hypot(x, z) < 22
    if (near || (z < -14 && z > -44 && Math.abs(x) < 50) || (z > 12 && x > -70 && x < 26)) continue
    const s = 0.8 + rnd() * 0.9
    const y = groundY(x, z)
    bake(post, new THREE.Color("#4b3f3a"), at(x, y + 0.55 * s, z, 0.1 * s, 1.1 * s, 0.1 * s))
    bake(ball, new THREE.Color(rnd() < 0.5 ? "#2f5358" : "#3a5f5a"), at(x, y + 1.5 * s, z, 0.85 * s, 0.75 * s, 0.85 * s, rnd() * 3))
    bake(ball, C.snow, at(x - 0.08 * s, y + 1.78 * s, z - 0.05 * s, 0.7 * s, 0.52 * s, 0.7 * s, rnd() * 3))
    made++
  }
  const baked = keep(mergeGeometries(parts))
  baked.computeVertexNormals()
  for (const p of parts) p.dispose()
  for (const g of [gable, ball, post]) g.dispose()
  const solid = keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }))
  const village = new THREE.Mesh(baked, solid)
  village.castShadow = village.receiveShadow = true
  scene.add(village)

  const ground = keep(snowfield())
  const field = new THREE.Mesh(
    ground,
    keep(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })),
  )
  field.receiveShadow = true
  field.renderOrder = -1
  scene.add(field)

  /* ---------------------------------------------------------------- windows and their light */

  const glow = keep(radialTexture())
  const tint = new THREE.Color()
  const WINDOWS: [number, number, number, number, number][] = [
    // x, y, z, width, depth: front, right, left, back
    [-0.45, 0.62, 1, 0.42, 0.05],
    [1, 0.62, 0, 0.05, 0.42],
    [-1, 0.62, 0, 0.05, 0.42],
    [0, 0.62, -1, 0.42, 0.05],
  ]
  const panes = new THREE.InstancedMesh(
    keep(box),
    keep(new THREE.MeshBasicMaterial({ toneMapped: false })),
    houses.length * WINDOWS.length,
  )
  const pools = new THREE.InstancedMesh(
    keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
    keep(
      new THREE.MeshBasicMaterial({
        map: glow,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
    houses.length,
  )
  const targets = new THREE.InstancedMesh(box, keep(new THREE.MeshBasicMaterial({ visible: false })), houses.length)
  houses.forEach((h, i) => {
    const y = groundY(h.x, h.y)
    const root = at(h.x, y, h.y, h.scale, h.scale, h.scale, h.turn)
    const halfX = h.hut ? 0.85 : 0.875
    const halfZ = h.hut ? 0.675 : 0.75
    WINDOWS.forEach(([x, wy, z, w, d], k) => {
      const m = at(Math.abs(x) === 1 ? x * halfX : x, wy, Math.abs(z) === 1 ? z * halfZ : z, w, 0.36, d)
      panes.setMatrixAt(i * WINDOWS.length + k, root.clone().multiply(m))
    })
    pools.setMatrixAt(i, at(h.x, y + 0.09, h.y, 6.4, 1, 6.4))
    targets.setMatrixAt(i, root.clone().multiply(at(0, 0.9, 0, 2.5, 2, 2.2)))
  })
  scene.add(panes, pools, targets)

  const haloGeo = keep(new THREE.BufferGeometry())
  haloGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      houses.flatMap((h) => [h.x, groundY(h.x, h.y) + 0.8, h.y]),
      3,
    ),
  )
  const haloColor = new THREE.BufferAttribute(new Float32Array(houses.length * 3), 3)
  haloGeo.setAttribute("color", haloColor)
  const halos = new THREE.Points(
    haloGeo,
    keep(
      new THREE.PointsMaterial({
        map: glow,
        size: 5.2,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
  )
  scene.add(halos)

  // A ring spreads from each urgent home, and once from any home whose status changes.
  const ringGeo = keep(new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2))
  const rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; home: number; born: number; loop: boolean }[] = []
  const addRing = (home: number, color: THREE.Color, loop: boolean, born: number) => {
    const mesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }),
    )
    const h = houses[home]
    mesh.position.set(h.x, groundY(h.x, h.y) + 0.14, h.y)
    scene.add(mesh)
    rings.push({ mesh, home, born, loop })
  }
  const dropRings = (gone: (r: (typeof rings)[number]) => boolean) => {
    for (let i = rings.length - 1; i >= 0; i--) {
      if (!gone(rings[i])) continue
      scene.remove(rings[i].mesh)
      rings[i].mesh.material.dispose()
      rings.splice(i, 1)
    }
  }

  // A beam of light over a home, raised while someone points at it in the headline's sentence.
  const beams = new THREE.InstancedMesh(
    keep(new THREE.CylinderGeometry(0.75, 0.75, 1, 24, 1, true).translate(0, 0.5, 0)),
    keep(
      new THREE.MeshBasicMaterial({
        map: keep(beamTexture()),
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    ),
    houses.length,
  )
  beams.frustumCulled = false
  scene.add(beams)
  const lift = houses.map(() => 0)

  // A mark over a home, so its status never rests on colour alone: a tick for seen, a cross for
  // couldn't reach.
  const marks = { VERIFIED: keep(markTexture("tick")), UNREACHABLE: keep(markTexture("cross")) }
  const badges = houses.map((h) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false }))
    s.position.set(h.x, groundY(h.x, h.y) + 3, h.y)
    s.scale.setScalar(1.25)
    s.visible = false
    scene.add(s)
    return s
  })

  /* ---------------------------------------------------------------- tonight's route */

  // Footprints along the lanes, in the list's order, and a lantern that walks them.
  const MAX_PRINTS = 900
  const prints = new THREE.InstancedMesh(
    keep(new THREE.CircleGeometry(0.1, 8).rotateX(-Math.PI / 2)),
    keep(new THREE.MeshBasicMaterial({ toneMapped: false })),
    MAX_PRINTS,
  )
  prints.count = 0
  prints.frustumCulled = false
  scene.add(prints)
  let printAt: number[] = []

  const walker = new THREE.Group()
  const cloth = keep(new THREE.MeshStandardMaterial({ color: "#d8638f", flatShading: true, roughness: 0.9 }))
  const skin = keep(new THREE.MeshStandardMaterial({ color: "#8a5a44", flatShading: true }))
  const lampMat = keep(new THREE.MeshBasicMaterial({ color: "#ffd79a", toneMapped: false }))
  const body = new THREE.Mesh(keep(new THREE.ConeGeometry(0.3, 0.95, 8)), cloth)
  body.position.y = 0.48
  const head = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.15, 1)), skin)
  head.position.y = 0.98
  const shawl = new THREE.Mesh(keep(new THREE.SphereGeometry(0.19, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)), cloth)
  shawl.position.set(0, 1, -0.03)
  const lamp = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.1, 1)), lampMat)
  lamp.position.set(0.3, 0.5, 0.18)
  const lampHalo = new THREE.Sprite(
    keep(
      new THREE.SpriteMaterial({
        map: glow,
        color: "#ffb85c",
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
  )
  lampHalo.position.copy(lamp.position)
  lampHalo.scale.setScalar(2.6)
  const lampLight = new THREE.PointLight("#ffb05a", 11, 8, 1.8)
  lampLight.position.set(0.3, 1, 0.3)
  walker.add(body, head, shawl, lamp, lampHalo, lampLight)
  walker.scale.setScalar(1.5)
  walker.visible = false
  scene.add(walker)

  let path: THREE.Vector2[] = []
  let pathLen: number[] = []
  let stops: number[] = []
  let walked = 0
  let waitUntil = 0
  let routeKey = ""

  const setRoute = (order: number[]) => {
    const key = order.join()
    if (key === routeKey) return
    routeKey = key
    path = []
    pathLen = [0]
    stops = []
    let from = CENTRE
    for (const to of order) {
      const leg = laneBetween(lanes, from, to)
      for (const n of leg.slice(path.length ? 1 : 0)) {
        const p = nodes[n]
        if (path.length) pathLen.push(pathLen[pathLen.length - 1] + path[path.length - 1].distanceTo(p))
        path.push(p)
      }
      stops.push(pathLen[pathLen.length - 1])
      from = to
    }
    walked = 0
    waitUntil = 0
    walker.visible = path.length > 1
    layPrints()
  }

  function along(d: number): { x: number; z: number; dir: number } {
    let i = 1
    while (i < path.length - 1 && pathLen[i] < d) i++
    const a = path[i - 1]
    const b = path[i]
    const t = THREE.MathUtils.clamp((d - pathLen[i - 1]) / (pathLen[i] - pathLen[i - 1] || 1), 0, 1)
    return { x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, dir: Math.atan2(b.x - a.x, b.y - a.y) }
  }

  function layPrints() {
    printAt = []
    if (path.length < 2) {
      prints.count = 0
      return
    }
    const used = new Set<string>()
    const total = pathLen[pathLen.length - 1]
    for (let d = 0.3, k = 0; d < total && printAt.length < MAX_PRINTS; d += 0.42, k++) {
      const p = along(d)
      const side = k % 2 ? 0.13 : -0.13
      const x = p.x + Math.cos(p.dir) * side
      const z = p.z - Math.sin(p.dir) * side
      // Where she walks a lane twice, one line of prints is enough.
      const cell = `${Math.round(x / 0.4)},${Math.round(z / 0.4)}`
      if (used.has(cell)) continue
      used.add(cell)
      prints.setMatrixAt(printAt.length, at(x, groundY(x, z) + 0.07, z, 0.85, 1, 1.5, p.dir))
      prints.setColorAt(printAt.length, C.print)
      printAt.push(d)
    }
    prints.count = printAt.length
    prints.instanceMatrix.needsUpdate = true
    if (prints.instanceColor) prints.instanceColor.needsUpdate = true
  }

  /* ---------------------------------------------------------------- snow and mist */

  const FLAKES = opts.light ? 600 : 1800
  const flakeGeo = keep(new THREE.BufferGeometry())
  const flakePos = new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3)
  const flakeFall = new Float32Array(FLAKES)
  for (let i = 0; i < FLAKES; i++) {
    flakePos.setXYZ(i, (rnd() - 0.5) * 130, rnd() * 40, 50 - rnd() * 110)
    flakeFall[i] = 0.7 + rnd() * 1.1
  }
  flakeGeo.setAttribute("position", flakePos)
  const snow = new THREE.Points(
    flakeGeo,
    keep(
      new THREE.PointsMaterial({ map: glow, color: "#e8f1ff", size: 0.34, transparent: true, opacity: 0.9, depthWrite: false }),
    ),
  )
  snow.frustumCulled = false
  scene.add(snow)

  const mistMat = keep(
    new THREE.SpriteMaterial({ map: glow, color: "#7f9bd0", transparent: true, opacity: 0.09, depthWrite: false }),
  )
  const mist = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Sprite(mistMat)
    s.position.set(Math.cos(i * 2.4) * 13, 1.4, Math.sin(i * 2.4) * 13)
    s.scale.set(17, 4.6, 1)
    scene.add(s)
    return s
  })

  /* ---------------------------------------------------------------- sky, and other villages far off */

  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(420, 32, 20)), keep(skyMaterial()))
  sky.renderOrder = -10
  scene.add(sky)
  const dots = (n: number, at: (i: number) => [number, number, number], look: THREE.PointsMaterialParameters) => {
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => at(i)).flat(), 3))
    const m = keep(new THREE.PointsMaterial({ sizeAttenuation: false, transparent: true, fog: false, depthWrite: false, ...look }))
    const p = new THREE.Points(g, m)
    scene.add(p)
    return p
  }
  const chance = seeded(7)
  dots(
    700,
    () => {
      const a = (chance() - 0.5) * 2.6
      const e = 0.03 + chance() ** 1.6 * 0.7
      return [Math.sin(a) * Math.cos(e) * 400, Math.sin(e) * 400, -Math.cos(a) * Math.cos(e) * 400]
    },
    { color: "#dbe7ff", size: 1.7, opacity: 0.75 },
  ).renderOrder = -9
  dots(
    90,
    (i) => {
      const c = Math.floor(i / 10)
      const x = -120 + c * 29 + (chance() - 0.5) * 15
      const z = -70 - ((c * 37) % 45) + (chance() - 0.5) * 8
      return [x, groundY(x, z) + 0.8, z]
    },
    { color: "#ffb85c", size: 2.6, opacity: 0.9 },
  )
  const disc = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(moonTexture()), fog: false, depthWrite: false, toneMapped: false })))
  disc.position.set(150, 29, -360)
  disc.scale.setScalar(18)
  disc.renderOrder = -8
  scene.add(disc)

  /* ---------------------------------------------------------------- the headline */

  const word = createIceWord({ scene, glow, still: opts.still, light: opts.light, at: new THREE.Vector3(0, LEDGE.y - 0.25, LEDGE.z) })

  /* ---------------------------------------------------------------- tonight's list */

  let homes: LiveHome[] = []
  let pin: number | null = null

  const colorOf = (h: LiveHome | undefined) =>
    !h ? null : h.status === "VERIFIED" ? C.seen : h.status === "UNREACHABLE" ? C.unreached : h.urgent ? C.urgent : C.amber

  const paint = () => {
    houses.forEach((h, i) => {
      const home = homes.find((x) => x.code === h.code)
      const c = colorOf(home)
      const strength = !home ? 0 : home.urgent && home.status === "UNVERIFIED" ? 1 : 0.72
      for (let k = 0; k < WINDOWS.length; k++) panes.setColorAt(i * WINDOWS.length + k, c ?? C.dark)
      beams.setColorAt(i, c ?? C.dark)
      pools.setColorAt(i, tint.copy(c ?? NIGHT).multiplyScalar(strength * 0.5))
      tint.copy(c ?? NIGHT).multiplyScalar(strength * 0.34)
      haloColor.setXYZ(i, tint.r, tint.g, tint.b)
      const map = home && home.status !== "UNVERIFIED" ? marks[home.status] : null
      badges[i].visible = !!map
      if (map && badges[i].material.map !== map) {
        badges[i].material.map = map
        badges[i].material.needsUpdate = true
      }
    })
    if (panes.instanceColor) panes.instanceColor.needsUpdate = true
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true
    if (beams.instanceColor) beams.instanceColor.needsUpdate = true
    haloColor.needsUpdate = true
  }

  /* ---------------------------------------------------------------- camera, dragging and hovering */

  const REST = 0
  const TILT = 0.93
  let azimuth = REST
  let spin = 0
  /** Far enough to look around, never so far that the headline is seen from behind. */
  const turn = (by: number) => {
    azimuth = THREE.MathUtils.clamp(azimuth + by, -0.55, 0.55)
  }
  let touchedAt = -Infinity
  let tilt = TILT
  let width = 1
  let height = 1
  let stacked = false

  const resize = () => {
    width = host.clientWidth || 1
    height = host.clientHeight || 1
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // One line of letters across a wide screen, two stacked on a narrow one, and always the whole village.
    stacked = camera.aspect < 1.2
    word.layout(stacked)
    shadows()
    const half = stacked ? Math.max(0.56, 0.3 / camera.aspect) : Math.max(0.325, 0.52 / camera.aspect)
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2
    camera.updateProjectionMatrix()
    frame(true)
  }

  /** The trip to a home after a knock: out, a look at the door, and back. Times are in seconds. */
  const TRIP = { leave: 1.7, out: 1.6, back: 5.2, home: 1.7 }
  let fly: { home: number; t0: number } | null = null
  let away = false
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()
  const ease = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1)
  const sway = new THREE.Vector2()
  const still0 = new THREE.Vector2()
  const place = (t: number) => {
    const a = azimuth + (opts.still ? 0 : Math.sin(t * 0.00011) * 0.035 + sway.x * 0.06)
    eye.set(Math.sin(a) * 64, 19 - sway.y * 2.5 + (tilt - TILT) * -30, Math.cos(a) * 64)
    look.set(0, stacked ? -6 : 5.6, -8)
    let gone = false
    if (fly) {
      const s = (t - fly.t0) / 1000
      if (s > TRIP.back + TRIP.home) fly = null
      else {
        const h = houses[fly.home]
        const k = ease((s - TRIP.leave) / TRIP.out) * (1 - ease((s - TRIP.back) / TRIP.home))
        gone = s > TRIP.leave - 0.2 && s < TRIP.back + TRIP.home * 0.65
        eye.lerp(spot.set(h.x + Math.sin(h.turn * 0.35) * 9, 5.2, h.y + 13), k)
        look.lerp(spot.set(h.x, 1.4, h.y), k)
      }
    }
    camera.position.copy(eye)
    camera.lookAt(look)
    if (gone !== away) {
      away = gone
      opts.onFly(away)
    }
  }

  let picked: number | null = null
  let nextLetter = 0
  const knock = (letter: number) => {
    if (word.busy(letter, clock)) return
    nextLetter = letter + 1
    const code = homes.length ? homes[letter % homes.length].code : null
    const home = code === null ? undefined : byCode.get(code)
    picked = home ?? null
    const h = home === undefined ? null : houses[home]
    word.knock(letter, clock, h && new THREE.Vector3(h.x, 1.2, h.y), () => code && handle.announce(code))
    if (home !== undefined && !opts.still) fly = { home, t0: clock }
    opts.onKnock(code, true)
    if (!running) frame(true)
  }

  let gustAt = -Infinity
  let pointed: Phrase | null = null
  let heldUntil = 0
  let shown: Phrase | null = null
  let shownAt = 0
  const raised = new THREE.Matrix4()
  const firstHome = () => pin ?? (homes.length ? (byCode.get(homes[0].code) ?? null) : null)
  const raiseBeams = (dt: number) => {
    const who = away ? null : (pointed ?? (clock < heldUntil ? "list" : null))
    if (who !== shown) {
      shown = who
      shownAt = clock
    }
    const first = firstHome()
    houses.forEach((h, i) => {
      const order = homes.findIndex((x) => x.code === h.code)
      // One after another, in the order she'd visit them.
      const up = order >= 0 && (who === "list" ? !running || clock - shownAt > order * 90 : who === "first" && i === first)
      lift[i] += ((up ? 1 : 0) - lift[i]) * (running ? Math.min(1, dt * 0.007) : 1)
      raised.makeScale(1, Math.max(0.0001, lift[i] * 9), 1).setPosition(h.x, groundY(h.x, h.y), h.y)
      beams.setMatrixAt(i, raised)
    })
    beams.instanceMatrix.needsUpdate = true
  }

  const ray = new THREE.Raycaster()
  const mouse = new THREE.Vector2()
  let overLetter: number | null = null
  let pointerIn = false
  let hover: number | null = null
  let drag: { id: number; x: number; y: number; moved: boolean } | null = null

  const aim = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  }
  const pick = () => {
    ray.setFromCamera(mouse, camera)
    const free = pointerIn && !drag?.moved && !away
    overLetter = free ? word.hit(ray) : null
    word.hover(overLetter)
    const under = free && overLetter === null ? ray.intersectObject(targets)[0]?.instanceId : undefined
    if (!drag?.moved) canvas.style.cursor = overLetter !== null || under !== undefined ? "pointer" : "grab"
    // While the camera is out at a home, that home is the one with a label.
    const next = (fly && clock - fly.t0 > 1000) || opts.still ? (under ?? picked) : (under ?? null)
    if (next !== hover) {
      hover = next
      opts.onHover(hover === null ? null : houses[hover].code)
    }
  }
  const onDown = (e: PointerEvent) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
    pointerIn = true
    aim(e)
    if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    pointerIn = true
    aim(e)
    if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (drag.moved || Math.hypot(dx, dy) > 4) {
        drag.moved = true
        canvas.style.cursor = "grabbing"
        spin = -dx * 0.006
        turn(spin)
        touchedAt = clock
        if (e.pointerType === "mouse") tilt = THREE.MathUtils.clamp(tilt - dy * 0.003, 0.6, 1.16)
        drag.x = e.clientX
        drag.y = e.clientY
      }
    }
    if (!running || opts.still) frame(true)
  }
  const onUp = () => {
    const tap = drag && !drag.moved
    if (drag?.moved) canvas.style.cursor = "grab"
    drag = null
    if (!tap) return
    camera.updateMatrixWorld()
    pick()
    if (overLetter !== null) knock(overLetter)
    // A click while the camera is away brings it back.
    else if (fly && away) fly.t0 = Math.min(fly.t0, clock - TRIP.back * 1000)
  }
  const onLeave = () => {
    pointerIn = false
    drag = null
    if (!running || opts.still) frame(true)
  }
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onLeave)
  canvas.addEventListener("pointerleave", onLeave)

  /* ---------------------------------------------------------------- frames */

  let running = false
  let raf = 0
  let last = 0
  let clock = 0

  const spot = new THREE.Vector3()
  const label = (i: number | null, up: number): SceneLabel | null => {
    if (i === null) return null
    const h = houses[i]
    spot.set(h.x, groundY(h.x, h.y) + up, h.y).project(camera)
    // Behind the camera, which happens while it's down among the homes.
    if (spot.z > 1) return null
    return { code: h.code, x: ((spot.x + 1) / 2) * width, y: ((1 - spot.y) / 2) * height }
  }

  const walk = (dt: number) => {
    if (path.length < 2) return
    if (clock < waitUntil) {
      lampHalo.scale.setScalar(2.6 + Math.sin(clock * 0.006) * 0.3)
    } else {
      const total = pathLen[pathLen.length - 1]
      const before = walked
      walked += dt * 0.0024
      const stop = stops.find((s) => s > before && s <= walked)
      if (stop !== undefined) {
        walked = stop
        waitUntil = clock + (stop >= total ? 4200 : 1300)
      } else if (walked >= total) walked = 0
    }
    const p = along(walked)
    walker.position.set(p.x, groundY(p.x, p.z) + Math.abs(Math.sin(walked * 5)) * 0.05, p.z)
    walker.rotation.y = p.dir
    for (let i = 0; i < printAt.length; i++) {
      const behind = walked - printAt[i]
      tint.copy(C.print)
      if (behind > 0) tint.lerp(C.amber, Math.max(0.25, 1 - behind / 26))
      prints.setColorAt(i, tint)
    }
    if (prints.instanceColor) prints.instanceColor.needsUpdate = true
  }

  const shadows = () => {
    renderer.shadowMap.needsUpdate = true
  }

  // A device that can't keep up gets fewer pixels, once.
  let slow = 0
  const settle = (dt: number) => {
    if (slow < 0 || clock < 1500) return
    slow = dt > 34 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow < 40) return
    slow = -1
    renderer.setPixelRatio(1)
    renderer.setSize(width, height, false)
  }

  function frame(once = false) {
    const now = performance.now()
    const dt = once && !running ? 0 : Math.min(60, now - last)
    last = now
    clock += dt
    if (dt > 0) {
      settle(dt)
      if (!opts.still) sway.lerp(pointerIn ? mouse : still0, Math.min(1, dt * 0.005))
      if (!drag?.moved) {
        spin *= 0.94
        turn(spin)
        // Left alone for a while, it eases back to the view it was composed for.
        if (clock - touchedAt > 7000) {
          azimuth += (REST - azimuth) * Math.min(1, dt * 0.0006)
          tilt += (TILT - tilt) * Math.min(1, dt * 0.0006)
        }
      }
      walk(dt)
      const blown = (clock - gustAt) / 1000
      const wind = blown < 3.5 ? ease(blown / 0.4) * (1 - ease((blown - 1.2) / 2.3)) : 0
      for (let i = 0; i < FLAKES; i++) {
        let y = flakePos.getY(i) - flakeFall[i] * dt * 0.001
        if (y < 0) y += 40
        flakePos.setY(i, y)
        const x = flakePos.getX(i) + Math.sin(clock * 0.0004 + i) * dt * 0.00028 + wind * dt * 0.03
        flakePos.setX(i, x > 65 ? x - 130 : x)
      }
      flakePos.needsUpdate = true
      mist.forEach((m, i) => (m.position.x = Math.cos(i * 2.4 + clock * 0.00002) * 13))
    }
    for (const r of rings) {
      const age = (clock - r.born) / (r.loop ? 2600 : 1500)
      const t = opts.still ? 0.45 : r.loop ? age % 1 : Math.min(1, age)
      r.mesh.scale.setScalar(1.2 + t * (r.loop ? 2.6 : 5))
      r.mesh.material.opacity = (1 - t) * 0.9
    }
    dropRings((r) => !r.loop && clock - r.born > 1500)
    place(clock)
    camera.updateMatrixWorld()
    if (word.tick(dt, clock)) shadows()
    raiseBeams(dt)
    pick()
    renderer.render(scene, camera)
    opts.onFrame(label(pin, 0), hover === pin ? null : label(hover, 2.5))
  }

  const loop = () => {
    if (!running) return
    frame()
    raf = requestAnimationFrame(loop)
  }

  paint()
  const watcher = new ResizeObserver(resize)
  watcher.observe(host)
  resize()

  const handle: VillageSceneHandle = {
    setHomes(next) {
      homes = next
      picked = null
      paint()
      dropRings((r) => r.loop)
      homes.forEach((h) => {
        const i = byCode.get(h.code)
        if (i !== undefined && h.urgent && h.status === "UNVERIFIED") addRing(i, C.urgent, true, clock)
      })
      const first = homes.find((h) => h.urgent && h.status === "UNVERIFIED") ?? homes.find((h) => h.status === "UNVERIFIED")
      pin = first ? (byCode.get(first.code) ?? null) : null
      const route = homes.filter((h) => byCode.has(h.code))
      setRoute(route.map((h) => byCode.get(h.code)!))
      if (opts.still && path.length > 1) {
        // In the still picture she stands at the first door still to check.
        const p = along(stops[Math.max(0, route.indexOf(first ?? route[0]))])
        walker.position.set(p.x, groundY(p.x, p.z), p.z)
        walker.rotation.y = p.dir
      }
      if (!running) frame(true)
    },
    announce(code) {
      const i = byCode.get(code)
      const color = colorOf(homes.find((h) => h.code === code))
      if (i !== undefined && color && !opts.still) addRing(i, color, false, clock)
    },
    knock() {
      knock(nextLetter % word.count)
    },
    point(at) {
      pointed = at
      word.shiver(at === "cold")
      if (!running) frame(true)
    },
    light() {
      heldUntil = clock + 4500
      // A still picture has no clock to bring them down again, so there they stay up.
      if (opts.still) pointed = "list"
      if (!running) frame(true)
    },
    visit() {
      if (fly) return
      picked = firstHome()
      if (picked !== null && !opts.still) fly = { home: picked, t0: clock - (TRIP.leave - 0.15) * 1000 }
      opts.onKnock(picked === null ? null : houses[picked].code, false)
      if (!running) frame(true)
    },
    gust() {
      gustAt = clock
      word.gust(clock)
      if (!running) frame(true)
    },
    setRunning(on) {
      const go = on && !opts.still
      if (go === running) return
      running = go
      if (go) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      } else cancelAnimationFrame(raf)
    },
    dispose() {
      running = false
      cancelAnimationFrame(raf)
      watcher.disconnect()
      dropRings(() => true)
      for (const b of badges) b.material.dispose()
      word.dispose()
      for (const m of [panes, pools, targets, prints, beams]) m.dispose()
      for (const x of bin) x.dispose()
      moon.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
  return handle
}

/* ------------------------------------------------------------------ shapes */

/** A unit gable roof: ridge along x, base on y = 0. */
function gableGeometry() {
  const a = [-0.5, 0, 0.5]
  const b = [0.5, 0, 0.5]
  const c = [0.5, 0, -0.5]
  const d = [-0.5, 0, -0.5]
  const e = [-0.5, 1, 0]
  const f = [0.5, 1, 0]
  const tri = [a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e, a, d, c, a, c, b]
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(tri.length * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Snow as far as the hills, where the haze takes it. */
function snowfield() {
  const g = new THREE.PlaneGeometry(420, 300, 190, 150).rotateX(-Math.PI / 2).translate(0, 0, -70).toNonIndexed()
  const p = g.attributes.position as THREE.BufferAttribute
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    p.setY(i, groundY(p.getX(i), p.getZ(i)))
    C.snow.toArray(col, i * 3)
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** A gradient that meets the haze at the horizon, brighter around the moon. */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: "varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 v;
      void main() {
        float h = clamp(v.y * 3.2, 0., 1.);
        vec3 c = mix(vec3(.105, .165, .33), vec3(.018, .032, .085), pow(h, .7));
        c += vec3(.16, .2, .34) * pow(max(0., dot(v, normalize(vec3(.4, .075, -1.)))), 60.);
        gl_FragColor = vec4(c, 1.);
      }`,
  })
}

function radialTexture() {
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const ctx = c.getContext("2d")!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.25, "rgba(255,255,255,0.55)")
  g.addColorStop(0.6, "rgba(255,255,255,0.13)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** Bright at the door, gone at the top. */
function beamTexture() {
  const c = document.createElement("canvas")
  c.width = 4
  c.height = 128
  const ctx = c.getContext("2d")!
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, "rgba(255,255,255,0)")
  g.addColorStop(0.5, "rgba(255,255,255,0.34)")
  g.addColorStop(1, "rgba(255,255,255,0.8)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return new THREE.CanvasTexture(c)
}

function moonTexture() {
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#e9effc"
  ctx.beginPath()
  ctx.arc(64, 64, 62, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = "source-atop"
  ctx.fillStyle = "rgba(150,170,214,0.32)"
  for (const [x, y, r] of [[44, 42, 17], [78, 58, 22], [50, 84, 13], [90, 92, 9], [86, 28, 8]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function markTexture(kind: "tick" | "cross") {
  const c = document.createElement("canvas")
  c.width = c.height = 96
  const ctx = c.getContext("2d")!
  ctx.fillStyle = kind === "tick" ? "#35d6c0" : "#b48cff"
  ctx.beginPath()
  ctx.arc(48, 48, 42, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = "#0a1224"
  ctx.lineWidth = 11
  ctx.lineCap = ctx.lineJoin = "round"
  ctx.beginPath()
  if (kind === "tick") {
    ctx.moveTo(29, 50)
    ctx.lineTo(43, 64)
    ctx.lineTo(68, 35)
  } else {
    ctx.moveTo(33, 33)
    ctx.lineTo(63, 63)
    ctx.moveTo(63, 33)
    ctx.lineTo(33, 63)
  }
  ctx.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ------------------------------------------------------------------ lanes */

/** Prim's algorithm from the centre. Each node's parent, or -1 for the centre itself. */
function joinLanes(nodes: THREE.Vector2[], root: number): number[] {
  const parent = nodes.map(() => -1)
  const best = nodes.map((n) => n.distanceTo(nodes[root]))
  const from = nodes.map(() => root)
  const done = new Set([root])
  while (done.size < nodes.length) {
    let next = -1
    for (let i = 0; i < nodes.length; i++) if (!done.has(i) && (next < 0 || best[i] < best[next])) next = i
    parent[next] = from[next]
    done.add(next)
    for (let i = 0; i < nodes.length; i++) {
      const d = nodes[i].distanceTo(nodes[next])
      if (!done.has(i) && d < best[i]) {
        best[i] = d
        from[i] = next
      }
    }
  }
  return parent
}

/** The nodes walked from a to b along the lanes, both ends included. */
function laneBetween(parent: number[], a: number, b: number): number[] {
  const up = (n: number) => {
    const out = [n]
    while (parent[n] >= 0) out.push((n = parent[n]))
    return out
  }
  const ua = up(a)
  const ub = up(b)
  const meet = ua.find((n) => ub.includes(n))!
  return [...ua.slice(0, ua.indexOf(meet) + 1), ...ub.slice(0, ub.indexOf(meet)).reverse()]
}

function distanceToLane(x: number, z: number, a: THREE.Vector2, b: THREE.Vector2) {
  const dx = b.x - a.x
  const dz = b.y - a.y
  const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return Math.hypot(x - a.x - dx * t, z - a.y - dz * t)
}
