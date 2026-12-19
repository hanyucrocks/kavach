// The third screen's 3D: twelve alcoves in the clay wall of the same home, each holding a painted toy that
// acts out one feature. Drawn with three.js (MIT), and loaded on its own, only by the landing page: the file
// name keeps its chunk under assets/landing-*, which vite.config.ts leaves out of the ASHA app's offline download.
//
// One renderer draws them all, one after another, and each picture is copied into that alcove's own canvas in
// the same task. So the pictures scroll with the page, and twelve alcoves cost one WebGL context. Only the ones
// on screen are drawn. Each is seen through its opening as if you stood in front of the wall: scroll or move the
// mouse and you see further round the toy.
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

import { NICHES, type Niche } from "./landing-niche-scenes"

/** How tall every alcove is, in scene units. Its width follows from its shape on the page. */
export const HIGH = 3
/** How far down the arch starts, as a share of the height. The `niche` class in landing.css cuts the same arch. */
const ARCH = 0.36

export interface NichesOptions {
  /** Less motion asked for: each alcove is one still picture. */
  still: boolean
  /** Lower resolution, for phones. */
  light: boolean
}

export interface NichesHandle {
  setPaused: (paused: boolean) => void
  /** Plays an alcove's story from the beginning. */
  replay: (id: string) => void
  dispose: () => void
}

/** What the toys are made with. */
export interface Kit {
  keep: <T extends { dispose: () => void }>(x: T) => T
  /** Painted and varnished wood. */
  lacquer: (color: string, more?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial
  /** Dry clay, cloth and snow. */
  matte: (color: string, more?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial
  metal: (color: string) => THREE.MeshStandardMaterial
  /** Gives off its own light. */
  lit: (color: string, more?: THREE.MeshBasicMaterialParameters) => THREE.MeshBasicMaterial
  put: (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], at?: Spot, shadow?: boolean) => THREE.Mesh
  group: (parent: THREE.Object3D, at?: Spot) => THREE.Group
  paint: (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => THREE.CanvasTexture
  /** A rounded block. */
  block: (w: number, h: number, d: number, r?: number) => THREE.BufferGeometry
  /** Turned on a wheel: [radius, height] points joined by a smooth curve. */
  turned: (points: [number, number][], seg?: number) => THREE.BufferGeometry
  glow: (parent: THREE.Object3D, color: string, size: number, at: Spot) => THREE.Sprite
  random: () => number
}
export type Spot = [number, number, number]

/** Small seeded random, so the toys look the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeKit(bin: { dispose: () => void }[]): Kit {
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }
  const stuff = (color: string, more: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial({ color, ...more }))
  const paint: Kit["paint"] = (w, h, draw) => {
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const g = c.getContext("2d")
    if (g) draw(g)
    const t = keep(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const halo = paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, "rgb(255 255 255 / 0.9)")
    r.addColorStop(0.18, "rgb(255 255 255 / 0.34)")
    r.addColorStop(0.5, "rgb(255 255 255 / 0.09)")
    r.addColorStop(1, "rgb(255 255 255 / 0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
  const random = seeded(26)
  return {
    keep,
    lacquer: (color, more) => stuff(color, { roughness: 0.42, ...more }),
    matte: (color, more) => stuff(color, { roughness: 0.95, envMapIntensity: 0.5, ...more }),
    metal: (color) => stuff(color, { roughness: 0.3, metalness: 0.85, envMapIntensity: 1.6 }),
    lit: (color, more) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false, ...more })),
    put(parent, geometry, material, at = [0, 0, 0], shadow = true) {
      const mesh = new THREE.Mesh(keep(geometry), material)
      mesh.position.set(...at)
      mesh.castShadow = shadow
      mesh.receiveShadow = shadow
      parent.add(mesh)
      return mesh
    },
    group(parent, at = [0, 0, 0]) {
      const g = new THREE.Group()
      g.position.set(...at)
      parent.add(g)
      return g
    },
    paint,
    block: (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)),
    turned: (points, seg = 32) =>
      new THREE.LatheGeometry(
        new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(points.length * 6).map((v) => v.setX(Math.max(0, v.x))),
        seg,
      ),
    glow(parent, color, size, at) {
      const s = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({ map: halo, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })),
      )
      s.scale.setScalar(size)
      s.position.set(...at)
      parent.add(s)
      return s
    },
    random,
  }
}

/* ------------------------------------------------------------------ the alcove itself */

/** Round the opening, from the bottom left corner over the arch to the bottom right. */
function outline(w: number) {
  const r = HIGH * ARCH
  const pts: [number, number][] = [
    [-w / 2, 0],
    [-w / 2, (HIGH - r) * 0.5],
  ]
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI * (1 - i / 36)
    pts.push([(Math.cos(a) * w) / 2, HIGH - r + Math.sin(a) * r])
  }
  pts.push([w / 2, (HIGH - r) * 0.5], [w / 2, 0])
  return pts
}

/** A hollow pressed into the wall by hand: it narrows a little, then rounds into the back. */
function hollow(w: number, depth: number) {
  const edge = outline(w)
  const rings = [
    [0, 1],
    [0.45, 0.985],
    [0.75, 0.965],
    [0.9, 0.93],
    [0.97, 0.87],
    [1, 0.78],
    [1, 0.4],
    [1, 0.001],
  ]
  const at: number[] = []
  const uv: number[] = []
  const faces: number[] = []
  const n = edge.length
  rings.forEach(([z, s], j) => {
    for (const [x, y] of edge) {
      // Past the corner the rings close in on the foot of the back wall.
      const top = y * (s > 0.7 ? 0.35 + 0.65 * s : (s / 0.78) * 0.857)
      at.push(x * s, top, -z * depth)
      uv.push((x * s) / w + 0.5, Math.min(1, Math.max(0, top / HIGH)))
    }
    if (j)
      for (let i = 0; i < n - 1; i++) {
        const a = (j - 1) * n + i
        const b = j * n + i
        faces.push(a, a + 1, b, b, a + 1, b + 1)
      }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

interface Alcove {
  id: string
  spec: Niche
  canvas: HTMLCanvasElement
  root: THREE.Group
  toy: THREE.Group
  shell: THREE.Mesh
  ledge: THREE.Mesh
  diya: THREE.Group
  flame: THREE.Object3D | null
  tick: (t: number) => void
  /** Width in scene units; 0 until it's been measured. */
  wide: number
  clock: number
  /** Running on to the end, so its story can start again. */
  hurry: boolean
  near: number
  lean: THREE.Vector2
}

export async function createNiches(canvases: ReadonlyMap<string, HTMLCanvasElement>, opts: NichesOptions): Promise<NichesHandle> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" })
  // The toys carry painted words, so the type has to be there before they're made.
  await Promise.all(
    [
      ["700 40px 'Anek Latin Variable'", "Ab9°"],
      ["700 40px Mukta", "आज Ab"],
      ["600 40px Mukta", "आज Ab"],
    ].map(([font, text]) => document.fonts?.load(font, text).catch(() => [])),
  )

  let sharp = Math.min(window.devicePixelRatio, opts.light ? 1.6 : 2)
  renderer.setPixelRatio(sharp)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const sheet = renderer.domElement

  const bin: { dispose: () => void }[] = []
  const kit = makeKit(bin)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  camera.matrixAutoUpdate = true

  /* ---------------------------------------------------------------- light */

  // Something for varnish and brass to shine with: a warm lamp to the left, cold sky to the right.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = kit.paint(256, 128, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 128)
    s.addColorStop(0, "#6b4a38")
    s.addColorStop(0.5, "#4a2f26")
    s.addColorStop(1, "#1d1216")
    g.fillStyle = s
    g.fillRect(0, 0, 256, 128)
    for (const [x, y, r, c] of [
      [92, 34, 34, "255 232 196"],
      [176, 44, 22, "170 205 255"],
      [20, 60, 18, "255 190 120"],
    ] as const) {
      const p = g.createRadialGradient(x, y, 0, x, y, r)
      p.addColorStop(0, `rgb(${c})`)
      p.addColorStop(0.45, `rgb(${c} / 0.85)`)
      p.addColorStop(1, `rgb(${c} / 0)`)
      g.fillStyle = p
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  room.mapping = THREE.EquirectangularReflectionMapping
  const env = kit.keep(pmrem.fromEquirectangular(room))
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.55

  const sky = new THREE.HemisphereLight("#f4f0ff", "#a08f92", 1.05)
  const key = new THREE.SpotLight("#fff2e0", 120, 0, 0.62, 0.7, 2)
  key.position.set(-2.5, 4.6, 5.6)
  key.target.position.set(0, 1.1, -0.8)
  key.castShadow = true
  key.shadow.mapSize.setScalar(opts.light ? 1024 : 2048)
  key.shadow.camera.near = 2
  key.shadow.camera.far = 13
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.025
  key.shadow.radius = 2
  const wick = new THREE.PointLight("#ff9a3d", 1, 3.4, 1.6)
  scene.add(sky, key, key.target, wick)

  /* ---------------------------------------------------------------- what every alcove has */

  const lampClay = kit.matte("#a4552f")
  const lampRim = kit.matte("#f0dfc2")
  const bowl = kit.keep(kit.turned([[0, 0], [0.09, 0], [0.15, 0.05], [0.17, 0.1], [0.155, 0.115], [0.12, 0.08], [0, 0.07]], 28))
  const rim = kit.keep(new THREE.TorusGeometry(0.163, 0.008, 6, 32))
  const oil = kit.lacquer("#c98b2c", { roughness: 0.15 })
  const fire = kit.lit("#ffefc4")
  const flameShape = kit.keep(kit.turned([[0, 0], [0.026, 0.035], [0.02, 0.08], [0, 0.15]], 14))

  const makeDiya = (parent: THREE.Object3D, lit: boolean) => {
    const g = kit.group(parent)
    kit.put(g, bowl, lampClay)
    kit.put(g, rim, lampRim, [0, 0.108, 0], false).rotation.x = Math.PI / 2
    kit.put(g, new THREE.CircleGeometry(0.13, 24), oil, [0, 0.092, 0], false).rotation.x = -Math.PI / 2
    const spout = kit.put(g, new THREE.SphereGeometry(0.06, 16, 10), lampClay, [0.02, 0.085, 0.15])
    spout.scale.set(0.8, 0.45, 1)
    if (!lit) return { g, flame: null }
    const flame = kit.group(g, [0.02, 0.1, 0.17])
    kit.put(flame, flameShape, fire, [0, 0, 0], false)
    kit.glow(flame, "#ff9d3c", 0.95, [0, 0.08, 0.02])
    return { g, flame }
  }

  const depthOf = (spec: Niche) => spec.depth ?? 1.7

  const build = (id: string, canvas: HTMLCanvasElement, spec: Niche): Alcove => {
    const root = new THREE.Group()
    root.visible = false
    scene.add(root)
    const back = kit.paint(640, 640, (g) => {
      g.fillStyle = spec.paint
      g.fillRect(0, 0, 640, 640)
      // Lime wash put on by hand: broad, faint strokes.
      for (let i = 0; i < 130; i++) {
        g.fillStyle = kit.random() > 0.5 ? "rgb(255 238 208 / 0.035)" : "rgb(24 8 10 / 0.05)"
        g.beginPath()
        g.ellipse(kit.random() * 640, kit.random() * 640, 24 + kit.random() * 80, 8 + kit.random() * 26, kit.random() * 3, 0, 7)
        g.fill()
      }
    })
    const shell = kit.put(root, new THREE.BufferGeometry(), kit.matte("#ffffff", { map: back, side: THREE.DoubleSide }), [0, 0, 0])
    shell.castShadow = false
    const ledge = kit.put(root, new THREE.BufferGeometry(), kit.matte("#ffffff", { map: back }), [0, 0.002, 0])
    ledge.castShadow = false
    const toy = kit.group(root)
    const tick = spec.build(kit, toy)
    const { g: diya, flame } = makeDiya(root, spec.built)
    return { id, spec, canvas, root, toy, shell, ledge, diya, flame, tick, wide: 0, clock: 0, hurry: false, near: 0, lean: new THREE.Vector2() }
  }

  /** Cut the hollow to the shape the opening has on the page, and fit the toy in it. */
  const fit = (a: Alcove, wide: number) => {
    if (Math.abs(a.wide - wide) < 0.01) return
    a.wide = wide
    const depth = depthOf(a.spec)
    a.shell.geometry.dispose()
    a.shell.geometry = hollow(wide, depth)
    a.ledge.geometry.dispose()
    const floor = new THREE.PlaneGeometry(wide, depth)
    floor.rotateX(-Math.PI / 2)
    floor.translate(0, 0, -depth / 2)
    const uv = floor.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.2)
    a.ledge.geometry = floor
    const size = THREE.MathUtils.clamp(wide / a.spec.need, 0.6, 1.14)
    a.toy.scale.setScalar(size)
    // A smaller toy stands a little back from the front of the ledge.
    a.toy.position.z = (size - 1) * 0.6
    a.diya.position.set(a.spec.lampSide * (wide / 2 - 0.34), 0, -0.3)
  }

  /* ---------------------------------------------------------------- one picture */

  const EYE = 7
  let clock = 0

  const draw = (a: Alcove, box: DOMRect) => {
    const w = Math.round(box.width)
    const h = Math.round(box.height)
    if (!w || !h) return
    const unit = h / HIGH
    fit(a, w / unit)
    const pw = Math.round(w * sharp)
    const ph = Math.round(h * sharp)
    if (a.canvas.width !== pw || a.canvas.height !== ph) {
      a.canvas.width = pw
      a.canvas.height = ph
    }
    if (sheet.width < pw || sheet.height < ph) renderer.setSize(Math.max(sheet.width / sharp, w), Math.max(sheet.height / sharp, h), false)

    const { spec } = a
    a.tick(a.clock)

    // The eye is where the reader's is: off to one side of the alcoves at the edges, above the ones lower down.
    const clamp = THREE.MathUtils.clamp
    const off = opts.still ? 0 : 1
    const ex = clamp((window.innerWidth / 2 - box.left - w / 2) / unit, -4, 4) * 0.22 * off + a.lean.x * 0.85
    const ey = HIGH / 2 + 0.5 + clamp((box.top + h / 2 - window.innerHeight / 2) / unit, -2.4, 2.4) * 0.26 * off + a.lean.y * 0.5
    const dist = EYE - 1.1 * a.near
    const n = 0.5
    camera.position.set(ex, ey, dist)
    camera.projectionMatrix.makePerspective(((-a.wide / 2 - ex) * n) / dist, ((a.wide / 2 - ex) * n) / dist, ((HIGH - ey) * n) / dist, (-ey * n) / dist, n, 20)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

    const flick = opts.still ? 1 : 1 + 0.1 * Math.sin(clock * 9.1 + a.wide * 7) * Math.sin(clock * 3.7) + 0.05 * Math.sin(clock * 21)
    if (a.flame) a.flame.scale.set(1, 0.9 + 0.35 * (flick - 0.8), 1)
    wick.position.copy(a.diya.position).add(new THREE.Vector3(0, 0.5, 0.3))
    wick.intensity = spec.built ? 1.15 * flick : 0
    key.color.set(spec.built ? "#fff2e0" : "#dfe3f2")
    key.intensity = spec.built ? 128 : 96
    sky.intensity = spec.built ? 1.15 : 1

    a.root.visible = true
    renderer.shadowMap.needsUpdate = true
    renderer.setScissorTest(true)
    renderer.setViewport(0, 0, w, h)
    renderer.setScissor(0, 0, w, h)
    renderer.render(scene, camera)
    a.root.visible = false
    a.canvas.getContext("2d")?.drawImage(sheet, 0, sheet.height - ph, pw, ph, 0, 0, pw, ph)
    a.canvas.dataset.drawn = "true"
  }

  /* ---------------------------------------------------------------- which ones, and when */

  const alcoves = new Map<string, Alcove>()
  const nearby = new Set<string>()
  let paused = false
  let gone = false
  let raf = 0
  let last = 0
  let frame = 0
  // On a slow machine the alcoves take turns: every other one each frame, or every third.
  let turns = 1
  let slow = 0
  let over = ""
  let made = false
  const pointer = new THREE.Vector2()

  const alcove = (id: string) => {
    const had = alcoves.get(id)
    if (had) return had
    const canvas = canvases.get(id)
    const spec = NICHES[id]
    if (!canvas || !spec) return null
    const made = build(id, canvas, spec)
    alcoves.set(id, made)
    return made
  }

  const step = (a: Alcove, dt: number) => {
    a.clock += dt * (a.hurry ? 9 : 1)
    if (a.clock >= a.spec.loop) {
      a.clock = a.hurry ? 0 : a.clock % a.spec.loop
      a.hurry = false
    }
    const here = over === a.id
    a.near = THREE.MathUtils.damp(a.near, here ? 1 : 0, 5, dt)
    a.lean.x = THREE.MathUtils.damp(a.lean.x, here ? pointer.x : 0, 5, dt)
    a.lean.y = THREE.MathUtils.damp(a.lean.y, here ? pointer.y : 0, 5, dt)
  }

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    const took = (now - last) / 1000
    const dt = Math.min(0.06, took)
    last = now
    clock += dt
    frame++
    // A frame spent making a toy says nothing about how fast the machine is.
    if (!made) slow = THREE.MathUtils.damp(slow, took > 0.024 && took < 0.2 ? 1 : 0, 0.8, dt)
    if (slow > 0.7) {
      slow = 0
      if (turns < 3) turns++
      else if (sharp > 1) {
        sharp = Math.max(1, sharp - 0.25)
        renderer.setPixelRatio(sharp)
      }
    }
    made = false
    let i = 0
    for (const id of nearby) {
      const ready = alcoves.has(id)
      // Build at most one a frame, so scrolling stays smooth.
      if (!ready && made) continue
      const a = alcove(id)
      made ||= !ready
      if (!a) continue
      const box = a.canvas.getBoundingClientRect()
      if (box.bottom < 0 || box.top > window.innerHeight) continue
      step(a, dt)
      if (i++ % turns === frame % turns || !a.canvas.dataset.drawn) draw(a, box)
    }
  }
  const play = () => {
    const should = !gone && !paused && !opts.still && nearby.size > 0
    if (should && !raf) {
      last = performance.now()
      raf = requestAnimationFrame(loop)
    } else if (!should) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
  /** Without motion, or paused: draw what's there once. */
  const once = () => {
    if (raf || gone) return
    for (const id of nearby) {
      const a = alcove(id)
      if (!a) continue
      // Not played yet, and it won't be: show the moment that says it best.
      if (!a.clock) a.clock = a.spec.still
      draw(a, a.canvas.getBoundingClientRect())
    }
  }

  const idOf = new Map([...canvases].map(([id, c]) => [c as Element, id]))
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const id = idOf.get(e.target)
        if (!id) continue
        if (e.isIntersecting) nearby.add(id)
        else nearby.delete(id)
      }
      play()
      once()
    },
    { rootMargin: "25% 0px" },
  )
  for (const c of canvases.values()) seen.observe(c)
  const resized = new ResizeObserver(once)
  for (const c of canvases.values()) resized.observe(c)

  const onMove = (e: PointerEvent) => {
    const id = e.pointerType === "mouse" ? idOf.get(e.target as Element) : undefined
    over = id ?? ""
    if (!id) return
    const box = (e.target as Element).getBoundingClientRect()
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
  }
  if (!opts.still) window.addEventListener("pointermove", onMove, { passive: true })

  return {
    setPaused(next) {
      paused = next
      play()
    },
    replay(id) {
      const a = alcoves.get(id)
      if (a && a.clock > 0.6) a.hurry = true
    },
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      seen.disconnect()
      resized.disconnect()
      window.removeEventListener("pointermove", onMove)
      for (const a of alcoves.values()) {
        a.shell.geometry.dispose()
        a.ledge.geometry.dispose()
      }
      for (const x of bin) x.dispose()
      key.dispose()
      renderer.dispose()
      // Give the WebGL context back at once: browsers allow only a few.
      renderer.forceContextLoss()
    },
  }
}
