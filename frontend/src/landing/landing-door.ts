// The last screen's 3D: the first door, the morning after. A lime-washed wall in low sun, a carved wooden door you can knock
// on, and the snow in front of it, which carries the page's footer. Drawn with three.js (MIT) and loaded on its own, only by
// the landing page: the file name keeps its chunk under assets/landing-*, which vite.config.ts leaves out of the ASHA app's
// offline download.
//
// One unit is about a metre. The wall is the plane z = 0 and the ground y = 0, with the reader out in front. The page decides
// where that line falls and how big the door is (`slot`), so the words can stand on the wall and on the snow.
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

export interface DoorOptions {
  /** Less motion asked for: a still picture. The door opens and shuts at once. */
  still: boolean
  /** Lower resolution, for phones. */
  light: boolean
  /** The empty box on the page that the door fills, standing on the ground line. */
  slot: HTMLElement
}
export interface DoorHandle {
  /** Knock and be let in, or pull the door shut. */
  set: (open: boolean) => void
  setRunning: (on: boolean) => void
  dispose: () => void
}

/** The doorway: how wide, how high, and the step it stands on. */
const WIDE = 1.24
const HIGH = 2.06
const STEP = 0.15
/** How much of the scene the slot shows, from the ground up. The same shape as `door-slot` in landing.css. */
const TALL = 2.82
const EYE = 1.42
const AWAY = 7.5
const DEEP = 2.5

const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createDoor(host: HTMLElement, opts: DoorOptions): DoorHandle {
  const random = seeded(7)
  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setClearColor("#d9c4a0")
  const canvas = renderer.domElement
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%"
  host.append(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)

  /* ---------------------------------------------------------------- what it's made of */

  const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) => {
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const g = c.getContext("2d")
    if (g) draw(g)
    const t = keep(new THREE.CanvasTexture(c))
    if (color) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  /** Noise that meets itself at the edges, 0 to 1. `sx` and `sy` are how many lumps fit across. */
  const grain = (n: number, sx: number, sy: number, octaves: number) => {
    const out = new Float32Array(n * n)
    let total = 0
    for (let o = 0, a = 1; o < octaves; o++, a *= 0.55) {
      const [gx, gy] = [sx << o, sy << o]
      const lattice = Float32Array.from({ length: gx * gy }, random)
      total += a
      for (let y = 0; y < n; y++) {
        const fy = (y / n) * gy
        const y0 = Math.floor(fy)
        const ty = ease(fy - y0)
        for (let x = 0; x < n; x++) {
          const fx = (x / n) * gx
          const x0 = Math.floor(fx)
          const tx = ease(fx - x0)
          const at = (i: number, j: number) => lattice[(j % gy) * gx + (i % gx)]
          out[y * n + x] += a * ((at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty)
        }
      }
    }
    return out.map((v) => v / total)
  }
  const fromGrain = (n: number, of: (i: number) => [number, number, number], color: boolean) => {
    const t = paint(
      n,
      n,
      (g) => {
        const im = g.createImageData(n, n)
        for (let i = 0; i < n * n; i++) {
          const c = of(i)
          im.data.set([c[0], c[1], c[2], 255], i * 4)
        }
        g.putImageData(im, 0, 0)
      },
      color,
    )
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }
  const N = 512
  const [lumps, fine, brush] = [grain(N, 5, 5, 6), grain(N, 48, 48, 3), grain(N, 9, 22, 4)]
  const limeMap = fromGrain(
    N,
    (i) => {
      // Lime wash over mud plaster, a fresh coat every winter: brush marks, and the older coat where it's worn
      const v = 0.88 + 0.12 * brush[i] + 0.16 * (lumps[i] - 0.5)
      const worn = ease((lumps[i] - 0.64) * 9) * 0.5
      return [238 * v - worn * 30, 219 * v - worn * 44, 183 * v - worn * 54]
    },
    true,
  )
  const limeBump = fromGrain(N, (i) => Array(3).fill(255 * (0.62 * lumps[i] + 0.26 * fine[i] + 0.12 * brush[i])) as [number, number, number], false)
  const woodGrain = grain(N, 34, 2, 4)
  const woodMap = (r: number, g: number, b: number, worn: number) =>
    fromGrain(
      N,
      (i) => {
        const v = 0.66 + 0.6 * woodGrain[i]
        const w = ease((woodGrain[i] * 0.6 + lumps[i] * 0.6 - 0.72) * 9) * worn
        return [r * v * (1 - w) + 122 * w, g * v * (1 - w) + 82 * w, b * v * (1 - w) + 52 * w]
      },
      true,
    )
  const woodBump = fromGrain(N, (i) => Array(3).fill(255 * woodGrain[i]) as [number, number, number], false)

  const stuff = (more: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial({ roughness: 0.9, ...more }))
  const painted = stuff({ map: woodMap(50, 102, 98, 0.85), bumpMap: woodBump, bumpScale: 1.6, roughness: 0.62 })
  const paintedDeep = stuff({ map: woodMap(37, 79, 78, 0.6), bumpMap: woodBump, bumpScale: 1.6, roughness: 0.66 })
  const teak = stuff({ map: woodMap(104, 62, 38, 0), bumpMap: woodBump, bumpScale: 2, roughness: 0.6 })
  const teakDark = stuff({ map: woodMap(74, 42, 27, 0), bumpMap: woodBump, bumpScale: 2, roughness: 0.7 })
  const brass = stuff({ color: "#c9973f", roughness: 0.34, metalness: 0.75, emissive: "#3a2406", emissiveIntensity: 0.5 })
  const iron = stuff({ color: "#2b2422", roughness: 0.6, metalness: 0.4 })
  const snow = stuff({ color: "#ffffff", emissive: "#2a2420", roughness: 0.95, bumpMap: limeBump, bumpScale: 1.2 })
  const stone = stuff({ color: "#8f8680", bumpMap: limeBump, bumpScale: 2 })
  const clay = stuff({ color: "#94482d", roughness: 0.86, bumpMap: limeBump, bumpScale: 1 })

  const put = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(keep(geometry), material)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const block = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
  const turned = (points: [number, number][], seg = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  /** Painted straight on the wall. */
  const decal = (t: THREE.Texture, w: number, h: number, x: number, y: number, lift = 0.002) => {
    const m = put(scene, new THREE.PlaneGeometry(w, h), stuff({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), x, y, lift)
    m.castShadow = false
    return m
  }

  /* ---------------------------------------------------------------- the wall */

  const left = -WIDE / 2
  const doorway = new THREE.Shape([new THREE.Vector2(-14, -0.4), new THREE.Vector2(14, -0.4), new THREE.Vector2(14, 7), new THREE.Vector2(-14, 7)])
  doorway.holes.push(
    new THREE.Path([new THREE.Vector2(left, STEP), new THREE.Vector2(left, STEP + HIGH), new THREE.Vector2(-left, STEP + HIGH), new THREE.Vector2(-left, STEP)]),
  )
  limeMap.repeat.set(0.42, 0.42)
  limeBump.repeat.set(0.42, 0.42)
  put(scene, new THREE.ShapeGeometry(doorway), stuff({ map: limeMap, bumpMap: limeBump, bumpScale: 5 }))

  const GERU = "#8d3a22"
  const LIME = "#f7ead0"
  // The foot of the wall in red earth, as it's kept against the rain, with a border put on by hand
  const dado = paint(512, 256, (g) => {
    g.fillStyle = GERU
    g.globalAlpha = 0.93
    g.fillRect(0, 62, 512, 194)
    g.globalAlpha = 1
    g.fillStyle = LIME
    g.fillRect(0, 60, 512, 6)
    for (let x = 0; x < 512; x += 64) {
      g.beginPath()
      g.moveTo(x + 4, 56)
      g.lineTo(x + 32, 18)
      g.lineTo(x + 60, 56)
      g.closePath()
      g.fillStyle = GERU
      g.fill()
      g.fillStyle = LIME
      for (const [dx, dy, r] of [[32, 42, 5], [0, 26, 4], [64, 26, 4], [32, 84, 4], [0, 84, 4], [64, 84, 4]]) {
        g.beginPath()
        g.arc(x + dx, dy, r, 0, 7)
        g.fill()
      }
    }
  })
  dado.wrapS = THREE.RepeatWrapping
  dado.repeat.set(13, 1)

  // Round the door, the pattern drawn for a festival: white on red earth
  const BAND = 0.21
  const outer = WIDE + 0.34
  const [fw, fh] = [outer + BAND * 2, STEP + HIGH + 0.2 + BAND]
  const frame = paint(1024, Math.round((1024 * fh) / fw), (g) => {
    const k = 1024 / fw
    const b = BAND * k
    const [w, h] = [g.canvas.width, g.canvas.height]
    g.fillStyle = GERU
    g.globalAlpha = 0.95
    g.fillRect(0, 0, w, b)
    g.fillRect(0, b, b, h)
    g.fillRect(w - b, b, b, h)
    g.globalAlpha = 1
    g.strokeStyle = g.fillStyle = LIME
    g.lineWidth = 5
    g.strokeRect(8, 8, w - 16, h + 40)
    g.strokeRect(b - 10, b - 10, w - 2 * b + 20, h + 40)
    const lotus = (x: number, y: number, r: number) => {
      for (let i = 0; i < 8; i++) {
        g.save()
        g.translate(x, y)
        g.rotate((i * Math.PI) / 4)
        g.beginPath()
        g.ellipse(r * 0.62, 0, r * 0.36, r * 0.17, 0, 0, 7)
        g.fill()
        g.restore()
      }
      g.beginPath()
      g.arc(x, y, r * 0.16, 0, 7)
      g.fill()
    }
    const line = (x: number, y: number, dx: number, dy: number, n: number) => {
      for (let i = 0; i <= n; i++) {
        lotus(x + dx * i, y + dy * i, b * 0.32)
        if (i === n) break
        for (const s of [-1, 1]) {
          g.beginPath()
          g.arc(x + dx * (i + 0.5) + (dy ? s * b * 0.2 : 0), y + dy * (i + 0.5) + (dx ? s * b * 0.2 : 0), b * 0.045, 0, 7)
          g.fill()
        }
      }
    }
    const across = 11
    line(b / 2, b / 2, (w - b) / across, 0, across)
    const down = 14
    line(b / 2, b / 2 + (h - b) / down, 0, (h - b) / down, down)
    line(w - b / 2, b / 2 + (h - b) / down, 0, (h - b) / down, down)
  })
  decal(frame, fw, fh, 0, fh / 2, 0.004)
  for (const s of [-1, 1]) decal(dado, 13, 0.52, s * (6.5 + fw / 2), 0.215)

  // The mark a health worker leaves by a door she has been to: the home's code, and a tick once somebody has answered
  const MARK = { w: 256, h: 190 }
  const markArt = document.createElement("canvas")
  markArt.width = MARK.w
  markArt.height = MARK.h
  const markMap = keep(new THREE.CanvasTexture(markArt))
  markMap.colorSpace = THREE.SRGBColorSpace
  let tick = -1
  const drawMark = (t: number) => {
    if (t === tick) return
    tick = t
    const g = markArt.getContext("2d")
    if (!g) return
    g.clearRect(0, 0, MARK.w, MARK.h)
    g.strokeStyle = g.fillStyle = "#6d2413"
    g.lineWidth = 6
    g.lineCap = g.lineJoin = "round"
    g.font = '640 76px "Anek Latin Variable", "Mukta", sans-serif'
    g.textAlign = "center"
    g.fillText("H-07", 128, 74)
    g.beginPath()
    g.moveTo(20, 98)
    g.quadraticCurveTo(120, 92, 236, 97)
    g.stroke()
    if (t > 0) {
      const pts = [[94, 142], [118, 168], [172, 112]]
      const long = [35.4, 77.8]
      let d = t * (long[0] + long[1])
      g.lineWidth = 11
      g.beginPath()
      g.moveTo(pts[0][0], pts[0][1])
      for (let i = 0; i < 2 && d > 0; i++) {
        const k = Math.min(1, d / long[i])
        g.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k)
        d -= long[i]
      }
      g.stroke()
    }
    markMap.needsUpdate = true
  }
  drawMark(0)
  const mark = decal(markMap, 0.36, 0.27, 0, 0, 0.004)

  /* ---------------------------------------------------------------- the frame, the step and the snow on them */

  const post = 0.17
  for (const s of [-1, 1]) {
    const x = s * (WIDE / 2 + post / 2)
    put(scene, block(post, HIGH + 0.02, 0.2, 0.02), teak, x, STEP + HIGH / 2, 0.03)
    put(scene, block(post * 0.46, HIGH - 0.16, 0.05, 0.012), teakDark, x, STEP + HIGH / 2, 0.125)
    for (let i = 0; i < 9; i++) {
      const d = put(scene, turned([[0, 0.022], [0.016, 0.02], [0.021, 0.008], [0.034, 0.012], [0.04, 0]], 8), teak, x, STEP + 0.2 + i * 0.215, 0.148)
      d.rotation.x = Math.PI / 2
    }
    put(scene, block(post + 0.05, 0.16, 0.25, 0.02), teakDark, x, STEP + 0.08, 0.035)
  }
  const lintel = STEP + HIGH
  put(scene, block(outer + 0.04, 0.2, 0.22, 0.02), teak, 0, lintel + 0.1, 0.035)
  put(scene, block(outer + 0.14, 0.055, 0.3, 0.02), teakDark, 0, lintel + 0.225, 0.06)
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.117
    const big = i === 6
    const r = big ? 1.7 : 1
    const d = put(scene, turned([[0, 0.02], [0.014, 0.02], [0.02, 0.008], [0.032 * r, 0.014], [0.04 * r, 0]], big ? 16 : 8), big ? brass : teakDark, x, lintel + 0.1, 0.15)
    d.rotation.x = Math.PI / 2
  }

  /** Snow lying along something: a soft ridge with an uneven edge. */
  const ridge = (long: number, deep: number, high: number, seed: number) => {
    const [n, m] = [Math.ceil(long * 26), 9]
    const g = new THREE.BufferGeometry()
    const at: number[] = []
    const ids: number[] = []
    const r = seeded(seed)
    const bumps = Array.from({ length: 6 }, () => [1 + r() * 7, r() * 6, 0.4 + r() * 0.6] as const)
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const end = Math.min(1, Math.min(u, 1 - u) * long * 7) ** 0.5
      const w = bumps.reduce((s, [f, p, a]) => s + a * Math.sin(u * long * f * 1.8 + p), 0) / 6
      for (let j = 0; j <= m; j++) {
        const t = (j / m) * Math.PI
        at.push((u - 0.5) * long, Math.sin(t) ** 0.7 * high * end * (1 + w * 0.5) - 0.004, -Math.cos(t) * deep * 0.5 * (1 + (j > m / 2 ? w * 0.22 : 0)))
        if (i < n && j < m) {
          const a = i * (m + 1) + j
          ids.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1)
        }
      }
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    g.setIndex(ids)
    g.computeVertexNormals()
    const uv = new Float32Array((at.length / 3) * 2)
    for (let i = 0; i < uv.length / 2; i++) uv.set([at[i * 3] * 0.9, at[i * 3 + 2] * 0.9], i * 2)
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    return g
  }
  put(scene, ridge(outer + 0.12, 0.26, 0.1, 3), snow, 0, lintel + 0.25, 0.075)

  put(scene, block(outer + 0.5, STEP, 0.62, 0.03), stone, 0, STEP / 2 - 0.005, 0.3)
  put(scene, block(outer + 0.95, STEP * 0.5, 1.0, 0.03), stone, 0, STEP * 0.14, 0.5)
  for (const [x, w] of [[-0.82, 0.5], [0.8, 0.55]]) put(scene, ridge(w, 0.5, 0.05, w * 90), snow, x, STEP - 0.008, 0.31)

  /* ---------------------------------------------------------------- the snow in front, and the way she came */

  const hills = grain(128, 4, 4, 2)
  const groundAt = (x: number, z: number) => {
    const i = (Math.round((x / 14 + 4) * 128) % 128) + (Math.round((z / 14 + 4) * 128) % 128) * 128
    // It has drifted against the wall, and been trodden down at the step.
    const drift = (0.17 + 0.05 * Math.sin(x * 1.3 + 1) + 0.035 * Math.sin(x * 3.1)) * ease((Math.abs(x) - 1.12) / 0.75)
    return (hills[i] - 0.5) * 0.12 * ease(z / 1.2) + drift * Math.exp(-((z / 0.42) ** 1.5)) - 0.03 - 0.05 * Math.exp(-(x * x) / 0.5 - (z - 1) ** 2 / 0.8)
  }
  const ground = new THREE.PlaneGeometry(26, 8, 260, 90).rotateX(-Math.PI / 2).translate(0, 0, 4)
  {
    const p = ground.attributes.position as THREE.BufferAttribute
    // Finer near the wall, where the drift is
    for (let i = 0; i < p.count; i++) p.setZ(i, 8 * (Math.max(0, p.getZ(i)) / 8) ** 2)
    for (let i = 0; i < p.count; i++) p.setY(i, groundAt(p.getX(i), p.getZ(i)))
    ground.computeVertexNormals()
    const uv = ground.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.7, p.getZ(i) * 0.7)
  }
  put(scene, ground, snow).castShadow = false

  const print = paint(128, 256, (g) => {
    const foot = (dx: number, dy: number, style: string) => {
      g.fillStyle = style
      g.beginPath()
      g.ellipse(64 + dx, 82 + dy, 36, 60, 0, 0, 7)
      g.ellipse(64 + dx, 194 + dy, 29, 38, 0, 0, 7)
      g.rect(42 + dx, 120 + dy, 44, 56)
      g.fill()
    }
    g.filter = "blur(4px)"
    foot(6, 9, "rgb(255 252 246 / 1)")
    foot(0, 0, "rgb(126 124 158 / 1)")
    g.filter = "blur(9px)"
    foot(4, 12, "rgb(186 182 208 / 0.75)")
  })
  const printMat = stuff({ map: print, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.8 })
  // Along the wall and up to the step, clear of the footer's words
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-5.6, 0, 1.75), new THREE.Vector3(-3.6, 0, 1.5), new THREE.Vector3(-1.9, 0, 1.75), new THREE.Vector3(-0.5, 0, 1.45)])
  for (let i = 0; i < 13; i++) {
    const t = i / 12.2
    const at = path.getPoint(t)
    const way = path.getTangent(t)
    const s = i % 2 ? 1 : -1
    const [x, z] = [at.x - way.z * s * 0.1, at.z + way.x * s * 0.1]
    const m = put(scene, new THREE.PlaneGeometry(0.17, 0.4).rotateX(-Math.PI / 2), printMat, x, groundAt(x, z) + 0.016, z)
    m.rotation.y = Math.atan2(-way.x, -way.z) - s * 0.1
    m.castShadow = false
  }

  /* ---------------------------------------------------------------- the two leaves */

  const leafW = WIDE / 2 - 0.006
  const leaves = [-1, 1].map((s) => {
    const hinge = new THREE.Group()
    hinge.position.set((s * WIDE) / 2, STEP + 0.02, -0.03)
    scene.add(hinge)
    const x = (-s * leafW) / 2
    const h = HIGH - 0.035
    put(hinge, block(leafW, h, 0.05, 0.01), paintedDeep, x, h / 2, 0)
    // Stiles and rails, with a raised panel in each opening
    const rail = 0.085
    for (const dx of [-1, 1]) put(hinge, block(rail, h, 0.03, 0.01), painted, x + (dx * (leafW - rail)) / 2, h / 2, 0.034)
    const rows = [0, 0.34, 0.66, 1]
    rows.forEach((r) => put(hinge, block(leafW - 0.01, rail, 0.032, 0.01), painted, x, rail / 2 + r * (h - rail), 0.034))
    for (let i = 0; i < 3; i++) {
      const [y0, y1] = [rows[i] * (h - rail) + rail, rows[i + 1] * (h - rail)]
      const ph = y1 - y0 - 0.07
      const pw = leafW - rail * 2 - 0.07
      put(hinge, block(pw, ph, 0.036, 0.016), painted, x, (y0 + y1) / 2, 0.026)
      put(hinge, block(pw * 0.6, ph * 0.72, 0.03, 0.014), paintedDeep, x, (y0 + y1) / 2, 0.034)
    }
    // Brass studs along the rails
    const stud = keep(new THREE.SphereGeometry(0.0165, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2))
    rows.forEach((r) => {
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(stud, brass)
        m.position.set(x + (i / 4 - 0.5) * (leafW - 0.085), rail / 2 + r * (h - rail), 0.05)
        m.castShadow = true
        hinge.add(m)
      }
    })
    return { s, hinge }
  })
  // The strip that covers the gap between the leaves
  put(leaves[1].hinge, block(0.05, HIGH - 0.04, 0.03, 0.012), painted, -leafW, HIGH / 2 - 0.02, 0.045)

  /** The knocker: a brass ring on a boss, on the right-hand leaf. */
  const ring = new THREE.Group()
  ring.position.set(-leafW + 0.15, 1.13, 0.075)
  leaves[1].hinge.add(ring)
  {
    const boss = put(leaves[1].hinge, turned([[0, 0.045], [0.02, 0.042], [0.032, 0.026], [0.05, 0.022], [0.066, 0.008], [0.07, 0]], 24), brass, ring.position.x, ring.position.y, 0.05)
    boss.rotation.x = Math.PI / 2
    const hoop = put(ring, new THREE.TorusGeometry(0.073, 0.0115, 12, 36), brass, 0, -0.07, 0.022)
    hoop.scale.y = 1.08
    put(ring, new THREE.SphereGeometry(0.02, 16, 12), brass, 0, -0.15, 0.024)
    put(leaves[1].hinge, new THREE.SphereGeometry(0.016, 12, 8), brass, ring.position.x, ring.position.y - 0.15, 0.056)
  }

  /* ---------------------------------------------------------------- inside: a lamp, and the bed with the quilt on it */

  const room = new THREE.Group()
  scene.add(room)
  const inside = stuff({ color: "#b5744a", map: limeMap, bumpMap: limeBump, bumpScale: 4 })
  put(room, new THREE.PlaneGeometry(5, 3.4), inside, 0, 1.5, -DEEP)
  put(room, new THREE.PlaneGeometry(5, DEEP).rotateX(-Math.PI / 2), stuff({ color: "#7c4a31", map: limeMap }), 0, STEP - 0.02, -DEEP / 2 - 0.16)
  for (const s of [-1, 1]) {
    const side = put(room, new THREE.PlaneGeometry(DEEP, 3.4), inside, s * 2.0, 1.5, -DEEP / 2)
    side.rotation.y = (-s * Math.PI) / 2
    put(scene, new THREE.BoxGeometry(0.1, HIGH, 0.32), teakDark, s * (WIDE / 2 + 0.052), STEP + HIGH / 2, -0.19)
  }
  put(room, new THREE.PlaneGeometry(5, DEEP).rotateX(Math.PI / 2), teakDark, 0, STEP + 2.55, -DEEP / 2 - 0.16)
  put(scene, new THREE.BoxGeometry(WIDE + 0.2, 0.1, 0.32), teakDark, 0, STEP + HIGH + 0.05, -0.19)
  put(scene, new THREE.BoxGeometry(WIDE + 0.2, 0.04, 0.4), stone, 0, STEP - 0.02, -0.1)

  const cot = new THREE.Group()
  cot.position.set(0.12, STEP, -DEEP + 0.62)
  room.add(cot)
  for (const x of [-0.78, 0.78])
    for (const z of [-0.34, 0.34])
      put(cot, turned([[0.035, 0], [0.04, 0.05], [0.026, 0.1], [0.044, 0.2], [0.03, 0.28], [0.048, 0.36], [0.04, 0.46], [0.02, 0.5], [0, 0.51]], 16), clay, x, 0, z)
  for (const z of [-0.34, 0.34]) put(cot, block(1.6, 0.05, 0.05, 0.02), teak, 0, 0.36, z)
  put(cot, block(1.5, 0.08, 0.66, 0.03), stuff({ color: "#e7d7b7" }), 0, 0.4, 0)
  // The sixth screen's quilt, folded at the foot of the bed
  const patches = ["#84231c", "#bd8a38", "#1c4537", "#482443", "#cfbb8f", "#233462", "#1b4a49", "#68351c"]
  const quilt = paint(512, 512, (g) => {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = patches[(x * 3 + y * 5) % 8]
        g.fillRect(x * 128, y * 128, 128, 128)
        g.strokeStyle = "#f3e3c4"
        g.lineWidth = 3
        g.setLineDash([9, 7])
        g.strokeRect(x * 128 + 11, y * 128 + 11, 106, 106)
        g.strokeRect(x * 128 + 40, y * 128 + 40, 48, 48)
      }
  })
  const quilted = stuff({ map: quilt })
  for (const [i, y] of [0.485, 0.575, 0.66].entries()) put(cot, block(0.78 - i * 0.02, 0.095, 0.62, 0.045), quilted, 0.3, y, 0.02)
  put(cot, block(0.42, 0.13, 0.5, 0.06), stuff({ color: "#efe4cd" }), -0.5, 0.5, 0)
  const thrown = new THREE.SplineCurve([[0.02, 0], [0.12, 0.005], [0.2, 0.09], [0.222, 0.19], [0.165, 0.3], [0.092, 0.345], [0.1, 0.385], [0.13, 0.405]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(36)
  const pot = turned(thrown.map((v) => [v.x, v.y]), 56)
  put(room, pot, clay, -0.5, STEP, -1.05)

  const flame = keep(new THREE.MeshBasicMaterial({ color: "#ffd48a", toneMapped: false }))
  const lantern = (parent: THREE.Object3D, x: number, y: number, z: number, k: number) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.scale.setScalar(k)
    parent.add(g)
    put(g, turned([[0, 0], [0.1, 0], [0.11, 0.03], [0.1, 0.08], [0.05, 0.1], [0.05, 0.13], [0, 0.13]], 20), iron)
    const glass = put(g, turned([[0.05, 0.13], [0.085, 0.2], [0.08, 0.27], [0.05, 0.33]], 20), keep(new THREE.MeshStandardMaterial({ color: "#ffe2b0", transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide })))
    glass.castShadow = false
    put(g, new THREE.SphereGeometry(0.024, 12, 10).scale(0.8, 1.9, 0.8), flame, 0, 0.2, 0).castShadow = false
    put(g, turned([[0.055, 0.33], [0.06, 0.35], [0.035, 0.39], [0.05, 0.41], [0.03, 0.45], [0, 0.45]], 20), iron)
    for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.007, 0.007, 0.34, 6), iron, s * 0.1, 0.23, 0)
    const bail = put(g, new THREE.TorusGeometry(0.1, 0.006, 6, 24, Math.PI), iron, 0, 0.4, 0)
    bail.scale.y = 1.5
    return g
  }
  lantern(room, -0.28, 1.5, -1.5, 0.9)
  const lamp = new THREE.PointLight("#ffb566", 0, 6, 1.4)
  lamp.position.set(-0.28, 1.68, -1.35)
  scene.add(lamp)
  // What gets past the shut door, at the sill and between the leaves
  const leak = keep(new THREE.MeshBasicMaterial({ color: "#ffb860", toneMapped: false }))
  const sill = put(scene, new THREE.PlaneGeometry(WIDE, 0.03), leak, 0, STEP + 0.012, -0.05)
  sill.castShadow = sill.receiveShadow = false

  // The lantern she came with, hung up by the door
  const hook = put(scene, new THREE.TorusGeometry(0.06, 0.009, 8, 16, Math.PI), iron, fw / 2 + 0.27, 1.93, 0.06)
  hook.rotation.y = Math.PI / 2
  const hers = lantern(scene, fw / 2 + 0.27, 1.37, 0.14, 1)

  const bigPot = put(scene, pot, clay, fw / 2 + 0.27, 0.02, 0.42)
  bigPot.scale.setScalar(1.2)
  const cap = put(scene, new THREE.SphereGeometry(0.135, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), snow, fw / 2 + 0.27, 0.49, 0.42)
  cap.scale.set(1.1, 0.45, 1.1)

  /* ---------------------------------------------------------------- the morning */

  const toSun = new THREE.Vector3(-0.66, 0.56, 0.62).normalize()
  const sun = new THREE.DirectionalLight("#ffd6a2", 4.2)
  sun.position.copy(toSun).multiplyScalar(9).add(new THREE.Vector3(-1, 1, 0))
  sun.target.position.set(-1, 1, 0)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(opts.light ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -6.5, right: 5.2, top: 4.2, bottom: -4, near: 1, far: 18 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.012
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  scene.add(new THREE.HemisphereLight("#c3cdee", "#efdcc4", 1.75))

  // A neem's bare-ish branch, out of sight beside the reader. Only its shadow is in the picture.
  const tree = new THREE.Group()
  const unseen = keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }))
  {
    const leafGeometry = keep(new THREE.CircleGeometry(0.052, 6).scale(0.42, 1, 1))
    const spots: THREE.Matrix4[] = []
    const o = new THREE.Object3D()
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, long: number, thick: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, long)
      const m = put(tree, new THREE.CylinderGeometry(thick * 0.6, thick, long, 5), unseen, ...from.clone().lerp(to, 0.5).toArray())
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
      m.receiveShadow = false
      if (depth < 2)
        for (let i = 0; i < 11; i++) {
          o.position.copy(from).lerp(to, 0.15 + random() * 0.95).add(new THREE.Vector3((random() - 0.5) * 0.26, (random() - 0.5) * 0.26, (random() - 0.5) * 0.2))
          o.rotation.set(random() * 1.2, random() * 6, random() * 6)
          o.scale.setScalar(0.7 + random() * 0.8)
          o.updateMatrix()
          spots.push(o.matrix.clone())
        }
      if (!depth) return
      for (const s of [-1, 1, 0.2]) grow(from.clone().lerp(to, s === 0.2 ? 1 : 0.45 + random() * 0.4), dir.clone().applyAxisAngle(new THREE.Vector3(0.3, 0, 1).normalize(), s * (0.45 + random() * 0.35)).normalize(), long * (0.58 + random() * 0.16), thick * 0.6, depth - 1)
    }
    grow(new THREE.Vector3(-3.4, 4.35, 0), new THREE.Vector3(0.82, -0.57, 0).normalize(), 1.5, 0.036, 3)
    grow(new THREE.Vector3(-1.75, 4.5, 0.2), new THREE.Vector3(0.1, -1, 0).normalize(), 1.25, 0.03, 2)
    const leavesMesh = new THREE.InstancedMesh(leafGeometry, unseen, spots.length)
    spots.forEach((m, i) => leavesMesh.setMatrixAt(i, m))
    leavesMesh.castShadow = true
    leavesMesh.frustumCulled = false
    tree.add(leavesMesh)
    keep(leavesMesh)
  }
  // Placed as its shadow: hanging in from above, between the words and the door.
  tree.position.copy(toSun).multiplyScalar(3.4)
  scene.add(tree)

  /* ---------------------------------------------------------------- the last of the snow */

  const soft = paint(32, 32, (g) => {
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    r.addColorStop(0, "rgb(255 255 255 / 1)")
    r.addColorStop(0.5, "rgb(255 255 255 / 0.65)")
    r.addColorStop(1, "rgb(255 255 255 / 0)")
    g.fillStyle = r
    g.fillRect(0, 0, 32, 32)
  })
  const FLAKES = opts.light ? 110 : 240
  const PUFF = 110
  const at = new Float32Array((FLAKES + PUFF) * 3).fill(-9)
  const own = Array.from({ length: FLAKES }, () => ({ fall: 0.16 + random() * 0.2, sway: random() * 6, wide: 0.05 + random() * 0.12 }))
  for (let i = 0; i < FLAKES; i++) at.set([(random() - 0.5) * 11, random() * 4.2, 0.5 + random() * 4.4], i * 3)
  const speeds = new Float32Array(PUFF * 3)
  const flakesG = keep(new THREE.BufferGeometry())
  flakesG.setAttribute("position", new THREE.BufferAttribute(at, 3))
  const flakes = new THREE.Points(flakesG, keep(new THREE.PointsMaterial({ map: soft, color: "#fffaf0", size: 0.036, transparent: true, depthWrite: false, opacity: 0.9 })))
  flakes.frustumCulled = false
  scene.add(flakes)
  let puffAt = 0
  /** A knock shakes some snow off the top of the frame. */
  const shed = (n: number) => {
    for (let i = 0; i < n; i++, puffAt = (puffAt + 1) % PUFF) {
      at.set([(random() - 0.5) * outer, lintel + 0.25 + random() * 0.05, 0.2 + random() * 0.05], (FLAKES + puffAt) * 3)
      speeds.set([(random() - 0.5) * 0.25, -random() * 0.3, 0.1 + random() * 0.25], puffAt * 3)
    }
  }

  /* ---------------------------------------------------------------- where it stands on the page */

  let W = 0
  let H = 0
  let scale = 200
  let px = 0
  let ground0 = 0
  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    const a = host.getBoundingClientRect()
    const b = opts.slot.getBoundingClientRect()
    scale = b.height / TALL
    px = b.left - a.left + b.width / 2
    ground0 = b.bottom - a.top
    // Beside the door at the height of a hand, or over it where the wall is too narrow
    if (px / scale > fw / 2 + 0.55) mark.position.set(-fw / 2 - 0.3, 1.62, 0.004)
    else mark.position.set(fw / 2 - 0.2, fh + 0.2, 0.004)
    const most = opts.light ? 2.4e6 : 5e6
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(most / (w * h))))
    if (w !== W || h !== H) renderer.setSize(w, h, false)
    W = w
    H = h
    camera.aspect = w / h
    camera.fov = (Math.atan(h / 2 / (scale * AWAY)) * 360) / Math.PI
    if (!raf) draw()
  }

  /* ---------------------------------------------------------------- knocking, and time */

  let open = false
  /** Seconds since the last knock, or since it was shut. */
  let since = 99
  let swing = 0
  let hits = 0
  let clock = 0
  let running = false
  let raf = 0
  let last = 0
  const look = { x: 0, y: 0, toX: 0, toY: 0 }
  const KNOCKS = [0.34, 0.72, 1.1]
  const ANSWER = 1.75

  function draw() {
    if (!W) return
    // Shift the eye, keep the wall where it is: the depth moves, and the words on the wall don't.
    const ex = look.x * 0.34
    const ey = EYE + look.y * 0.12
    camera.position.set(ex, ey, AWAY)
    camera.setViewOffset(W, H, W / 2 - (px + ex * scale), H / 2 - (ground0 - ey * scale), W, H)
    for (const { s, hinge } of leaves) hinge.rotation.y = s * swing * (s > 0 ? 1.78 : 1.66)
    lamp.intensity = 2 + 13 * ease(swing * 1.4) + (opts.still ? 0 : 0.5 * Math.sin(clock * 9) * Math.sin(clock * 3.7) * swing)
    const gap = open ? ease((since - ANSWER + 0.5) / 0.4) : Math.max(0, ease(swing * 2))
    leak.color.setRGB(1, 0.72, 0.36).multiplyScalar(0.35 + 1.3 * gap)
    hers.rotation.z = opts.still ? 0 : Math.sin(clock * 1.3) * 0.02
    tree.rotation.z = opts.still ? 0 : Math.sin(clock * 0.6) * 0.018 + Math.sin(clock * 1.7) * 0.006
    renderer.render(scene, camera)
  }

  const tickOnce = (dt: number) => {
    clock += dt
    since += dt
    look.x += (look.toX - look.x) * Math.min(1, dt * 3)
    look.y += (look.toY - look.y) * Math.min(1, dt * 3)

    // The ring lifts and falls three times.
    let lift = 0
    let jolt = 0
    if (open && since < ANSWER) {
      KNOCKS.forEach((k, i) => {
        const t = since - k
        if (t < 0 && t > -0.3) lift = Math.max(lift, Math.sin(((t + 0.3) / 0.3) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) * (t > -0.07 ? -t / 0.07 : 1))
        if (t >= 0 && t < 0.25) jolt = Math.exp(-t * 18) * Math.cos(t * 70)
        if (t >= 0 && hits === i) {
          hits++
          shed(26)
        }
      })
    }
    ring.rotation.x = -lift * 1.05
    const to = open && since > ANSWER ? 1 : 0
    const t = since - (to ? ANSWER : 0)
    swing = to ? Math.max(swing, 1 - Math.exp(-t * 2.1) * (1 + t * 2.1)) : open ? swing : Math.min(swing, Math.exp(-t * 5) * (1 + t * 5))
    if (swing < 0.002 && !to) swing = 0
    leaves[1].hinge.position.z = -0.03 - 0.005 * jolt
    drawMark(open ? Math.round(ease((since - ANSWER - 1.1) / 0.6) * 24) / 24 : since < 0.5 ? Math.max(0, tick) : 0)

    for (let i = 0; i < FLAKES; i++) {
      const f = own[i]
      const j = i * 3
      at[j + 1] -= f.fall * dt
      at[j] += Math.sin(clock * 0.8 + f.sway) * f.wide * dt
      if (at[j + 1] < 0) at.set([(random() - 0.5) * 11, 4.2, 0.5 + random() * 4.4], j)
    }
    for (let i = 0; i < PUFF; i++) {
      const j = (FLAKES + i) * 3
      if (at[j + 1] < 0) continue
      speeds[i * 3 + 1] -= (1.6 + speeds[i * 3 + 1] * 1.2) * dt
      for (let c = 0; c < 3; c++) at[j + c] += speeds[i * 3 + c] * dt
    }
    flakesG.attributes.position.needsUpdate = true
  }
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    tickOnce(dt)
    draw()
  }

  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return
    look.toX = (e.clientX / innerWidth) * 2 - 1
    look.toY = 1 - (e.clientY / innerHeight) * 2
  }
  if (!opts.still) window.addEventListener("pointermove", move)
  const watcher = new ResizeObserver(resize)
  watcher.observe(host)
  watcher.observe(opts.slot)
  resize()
  let gone = false
  document.fonts?.load('640 76px "Anek Latin Variable"', "H-07").then(() => {
    if (gone) return
    const t = tick
    tick = -2
    drawMark(Math.max(0, t))
    if (!raf) draw()
  })

  return {
    set(to) {
      if (to === open) return
      open = to
      since = 0
      hits = 0
      if (running) return
      swing = to ? 1 : 0
      since = 99
      drawMark(to ? 1 : 0)
      draw()
    },
    setRunning(on) {
      const run = on && !opts.still
      if (run === running) return
      running = run
      cancelAnimationFrame(raf)
      raf = 0
      last = performance.now()
      if (run) raf = requestAnimationFrame(loop)
    },
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      watcher.disconnect()
      window.removeEventListener("pointermove", move)
      for (const x of bin) x.dispose()
      sun.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
