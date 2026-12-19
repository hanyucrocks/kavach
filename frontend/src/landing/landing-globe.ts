// The fifth screen's 3D scene, drawn with three.js (MIT): the whole demo block as a small model under glass, on the block
// officer's desk at night. Loaded on its own, only by the landing page: the file name keeps its chunk under
// assets/landing-*, which vite.config.ts leaves out of the ASHA app's offline download.
//
// The snow does the work. Shaken, it hides the village; as it settles, only the homes that are asked about light up.
// Two passes: the village is drawn into a texture, and the glass then bends that picture and puts the room's window and
// lamp on top of it. Everything here is drawn in code, so there are no pictures to credit.
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { ASHAS, HOMES, type Asha } from "./data/demo"

export interface Light {
  code: string
  color: string
  /** How bright its windows are, 0 to 1. */
  glow: number
  /** A light standing over the home: none, whole, or broken for a home nobody could reach. */
  beam: "none" | "whole" | "broken"
}

export interface GlobeLabel {
  code: string
  /** Pixels from the canvas's top left. */
  x: number
  y: number
  /** The left and right of the glass, so a name can keep inside them. */
  from: number
  to: number
}

export interface GlobeOptions {
  /** Less motion asked for: draw a still picture, redrawn only when something changes. */
  still: boolean
  /** Fewer flakes and a lower resolution, for phones. */
  light: boolean
  /** The box on the page that the globe stands in. It's also what people drag and click. */
  slot: HTMLElement
  onHover: (code: string | null) => void
  onPick: (code: string) => void
  /** Called after each frame with where the chosen and hovered homes are, or null while snow hides them. */
  onFrame: (chosen: GlobeLabel | null, hovered: GlobeLabel | null) => void
}

export interface GlobeHandle {
  /** Lights these homes, in this order, and leaves the rest dark. `storm` shakes the snow up first. */
  show: (lights: Light[], storm: boolean) => void
  /** Turns a home to the front and marks it. */
  face: (code: string | null) => void
  /** Turns an ASHA's side to the front. */
  faceArea: (asha: Asha) => void
  shake: () => void
  setRunning: (on: boolean) => void
  dispose: () => void
}

/* ------------------------------------------------------------------ sizes: the glass has a radius of 1 */

const GROUND = -0.4
const SEAT = -0.7
const DESK = -1.1
/** The green baize it stands on, and the ground of the whole screen. The same as --color-baize in landing.css. */
const BAIZE = "#12322a"
const DISTANCE = 7
const ELEVATION = 0.37
/** The village's picture is a little wider than the glass, so its edge never shows. */
const PAD = 1.04
/** The glass as seen from the camera, and how much of its radius the whole thing is tall. */
const SILHOUETTE = 1 / Math.sqrt(DISTANCE * DISTANCE - 1)
const TALL = 2.55
const WIDE = 2.24
/** How the water in the globe bends the picture: the middle is magnified, the rim squeezed. */
const LENS = 0.87

const N = HOMES.length + 1
const CLINIC = HOMES.length

const ease = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}
const step = (a: number, b: number, v: number) => ease((v - a) / (b - a))

/** Small seeded random, so the block looks the same on every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ------------------------------------------------------------------ where everything stands */

/** Each ASHA has a third of the block. 0 is the front; angles grow to the right. */
const areaAngle = (asha: Asha) => (ASHAS.indexOf(asha) * Math.PI * 2) / ASHAS.length
const HALF_AREA = 0.79

interface Spot {
  x: number
  z: number
}

/** The sample homes' places on the flat drawing (data/demo.ts), bent round into each ASHA's third of the globe. */
function placeHomes(): Spot[] {
  const spots = HOMES.map((h) => {
    const mine = HOMES.filter((o) => o.asha === h.asha)
    const xs = mine.map((o) => o.x)
    const across = (h.x - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs))
    const out = Math.sqrt(0.07 + 0.57 * ((h.y - 5) / 54))
    return { centre: areaAngle(h.asha), a: (across - 0.5) * 2 * HALF_AREA, r: out }
  })
  const xz = (s: (typeof spots)[number]) => [Math.sin(s.centre + s.a) * s.r, Math.cos(s.centre + s.a) * s.r]
  // Nudged apart until no two touch.
  for (let n = 0; n < 160; n++) {
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const [ax, az] = xz(spots[i])
        const [bx, bz] = xz(spots[j])
        const d = Math.hypot(ax - bx, az - bz) || 0.001
        if (d >= 0.205) continue
        const push = (0.205 - d) * 0.26
        for (const [s, way, x, z] of [
          [spots[i], 1, ax, az],
          [spots[j], -1, bx, bz],
        ] as const) {
          const nx = x + ((ax - bx) / d) * push * way
          const nz = z + ((az - bz) / d) * push * way
          s.r = Math.max(0.27, Math.min(0.8, Math.hypot(nx, nz)))
          let a = Math.atan2(nx, nz) - s.centre
          a = Math.atan2(Math.sin(a), Math.cos(a))
          const room = HALF_AREA + 0.05
          s.a = Math.max(-room, Math.min(room, a))
        }
      }
    }
  }
  return spots.map((s) => {
    const [x, z] = xz(s)
    return { x, z }
  })
}

const SPOTS = placeHomes()

/** Lanes: the shortest set of paths that joins every home to the health centre in the middle. */
const LANES: [Spot, Spot][] = (() => {
  const nodes = [{ x: 0, z: 0 }, ...SPOTS]
  const joined = [0]
  const lanes: [Spot, Spot][] = []
  while (joined.length < nodes.length) {
    let best = { d: Infinity, from: 0, to: 0 }
    for (const from of joined) {
      for (let to = 1; to < nodes.length; to++) {
        if (joined.includes(to)) continue
        const d = Math.hypot(nodes[from].x - nodes[to].x, nodes[from].z - nodes[to].z)
        if (d < best.d) best = { d, from, to }
      }
    }
    joined.push(best.to)
    lanes.push([nodes[best.from], nodes[best.to]])
  }
  // The roads out, between the three areas.
  for (let k = 0; k < 3; k++) {
    const a = ((k + 0.5) * Math.PI * 2) / 3
    lanes.push([
      { x: 0, z: 0 },
      { x: Math.sin(a) * 0.98, z: Math.cos(a) * 0.98 },
    ])
  }
  return lanes
})()

function toLane(x: number, z: number) {
  let best = 9
  for (const [a, b] of LANES) {
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    // Not quite straight.
    const bend = Math.sin(t * 9 + a.x * 20) * 0.008 * Math.min(1, t * 6, (1 - t) * 6)
    best = Math.min(best, Math.abs(Math.hypot(x - a.x - dx * t, z - a.z - dz * t) + bend))
  }
  return best
}

/** The snow's own shape, before anything is built on it. */
function groundY(x: number, z: number) {
  const r = Math.hypot(x, z)
  const rolling = 0.014 * Math.sin(x * 5.2 + 1) * Math.cos(z * 4.4 - 0.6) + 0.007 * Math.sin(x * 11 + z * 7)
  return GROUND + rolling * step(0.05, 0.4, r) + 0.05 * step(0.8, 0.97, r)
}

/* ------------------------------------------------------------------ shared shader pieces */

/** What the glass reflects: a dark office with a window, a lamp and the desk. */
const ROOM = /* glsl */ `
  vec3 roomLight(vec3 d, float lamp){
    vec3 c = mix(vec3(.010,.016,.040), vec3(.022,.034,.075), smoothstep(-.1,.9,d.y));
    c = mix(c, vec3(.030,.016,.010), smoothstep(.02,-.25,d.y));
    vec3 w = normalize(vec3(-.74,.62,.52)); vec3 wr = normalize(cross(vec3(0.,1.,0.),w)); vec3 wu = cross(w,wr);
    float f = dot(d,w);
    if(f>.1){
      vec2 p = vec2(dot(d,wr),dot(d,wu))/f;
      vec2 e = smoothstep(vec2(.025),vec2(-.025),abs(p)-vec2(.34,.52));
      float bars = smoothstep(.016,.034,abs(p.x))*smoothstep(.016,.034,abs(abs(p.y)-.17));
      c += vec3(.46,.64,1.)*2.6*e.x*e.y*bars*(.75+.5*p.y);
    }
    vec3 l = normalize(vec3(.96,.26,.02)); vec3 lr = normalize(cross(vec3(0.,1.,0.),l)); vec3 lu = cross(l,lr);
    float g = dot(d,l);
    if(g>.1){ vec2 p = vec2(dot(d,lr)*.55,dot(d,lu))/g; c += lamp*vec3(1.,.60,.30)*2.1*exp(-dot(p,p)*26.); }
    return c;
  }`

const NOISE = /* glsl */ `
  float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }`

export function createGlobe(host: HTMLElement, opts: GlobeOptions): GlobeHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" })
  const dpr = Math.min(window.devicePixelRatio, opts.light ? 1.75 : 2)
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement
  canvas.style.cssText = "display:block;width:100%;height:100%"
  host.appendChild(canvas)

  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }
  const rnd = seeded(41)

  /** Inside the glass, and everything outside it. */
  const inside = new THREE.Scene()
  const room = new THREE.Scene()
  /** The model and the foot it stands on turn together. */
  const model = new THREE.Group()
  const foot = new THREE.Group()
  inside.add(model)
  room.add(foot)

  const camera = new THREE.PerspectiveCamera(20, 1, 1, 40)
  const near = new THREE.PerspectiveCamera((Math.atan(SILHOUETTE * PAD) * 360) / Math.PI, 1, 4, 12)
  for (const c of [camera, near]) {
    c.position.set(0, Math.sin(ELEVATION) * DISTANCE, Math.cos(ELEVATION) * DISTANCE)
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
  }

  /* ---------------------------------------------------------------- the model */

  const glow = Array.from({ length: N }, () => new THREE.Color(0, 0, 0))
  const beamColor = Array.from({ length: N }, () => new THREE.Color(0, 0, 0))
  const beamStyle = new Float32Array(N)
  const beamTall = new Float32Array(N).fill(0.55)
  const homeAt = [...SPOTS, { x: 0, z: 0 }].map((s) => new THREE.Vector3(s.x, groundY(s.x, s.z) + 0.05, s.z))
  const shared = {
    uGlow: { value: glow },
    uHome: { value: homeAt },
    uBeam: { value: beamColor },
    uStyle: { value: beamStyle },
    uTall: { value: beamTall },
    uTime: { value: 0 },
    uMark: { value: new THREE.Vector4(0, 0, 0, 0) },
  }

  // The village is lit by a cold moon and by its own homes: every lit home throws a pool on the snow round it.
  const clay = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }))
  clay.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float aHome; uniform vec3 uGlow[${N}]; varying vec3 vP; varying vec3 vFlat; varying vec3 vEmit;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position; vFlat = normal; vEmit = aHome < -.5 ? vec3(0.) : uGlow[int(aHome+.5)]*2.6;")
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uGlow[${N}]; uniform vec3 uHome[${N}]; uniform vec4 uMark; varying vec3 vP; varying vec3 vFlat; varying vec3 vEmit;`)
      .replace(
        "#include <emissivemap_fragment>",
        `vec3 pool = vec3(0.); vec3 up = normalize(vFlat);
        for(int i=0;i<${N};i++){
          vec3 c = uGlow[i]; if(c.r+c.g+c.b<.004) continue;
          vec3 d = uHome[i]-vP; float q = dot(d,d); if(q>.11) continue;
          float a = 1.-q/.11; a *= a/(1.+q*120.);
          pool += c*a*(.28+.72*max(0.,dot(up,d*inversesqrt(q+.00001))));
        }
        float ring = abs(distance(vP.xz,uMark.xz)-.104);
        pool += vec3(.75,.88,1.)*uMark.w*smoothstep(.0055,.002,ring)*step(.6,up.y)*step(vP.y,uMark.y+.03)*1.6;
        totalEmissiveRadiance += pool*(diffuseColor.rgb*1.5+.04) + vEmit;`,
      )
  }

  const INK = {
    snow: new THREE.Color("#dbe6fa"),
    snowLow: new THREE.Color("#a9bce0"),
    lane: new THREE.Color("#7488b4"),
    soil: new THREE.Color("#5c6c94"),
    ice: new THREE.Color("#4a6ba8"),
    wood: new THREE.Color("#3c3a46"),
    leaf: new THREE.Color("#27474f"),
    leafDark: new THREE.Color("#1f3743"),
    straw: new THREE.Color("#a58f6c"),
    pane: new THREE.Color("#1b2848"),
    door: new THREE.Color("#33303c"),
  }
  const WALLS = ["#b9b3b4", "#a3acc0", "#bfb09d", "#9aa9b8", "#c3b9ae"].map((c) => new THREE.Color(c))

  // Ground: a disc of snow up to the glass, then down along it.
  {
    const rings = opts.light ? 90 : 150
    const turns = opts.light ? 180 : 300
    const skirt = 10
    const rim = 0.986
    const edge = Math.sqrt(rim * rim - (GROUND + 0.05) ** 2)
    const pos: number[] = []
    const col: number[] = []
    const index: number[] = []
    const c = new THREE.Color()
    const pond = { x: Math.sin(Math.PI) * 0.64, z: Math.cos(Math.PI) * 0.64 }
    for (let i = 0; i <= rings + skirt; i++) {
      for (let k = 0; k < turns; k++) {
        const a = (k / turns) * Math.PI * 2
        if (i > rings) {
          const y = GROUND + 0.05 - ((i - rings) / skirt) * (GROUND + 0.05 - SEAT + 0.06)
          const r = Math.sqrt(rim * rim - y * y)
          pos.push(Math.sin(a) * r, y, Math.cos(a) * r)
          c.lerpColors(INK.snowLow, INK.soil, step(0, 1, (i - rings) / skirt)).toArray(col, col.length)
          continue
        }
        const r = edge * (i / rings) ** 0.92
        const x = Math.sin(a) * r
        const z = Math.cos(a) * r
        let y = groundY(x, z)
        const lane = 1 - step(0.011, 0.021, toLane(x, z))
        // Ploughed strips beside the roads out, with snow lying between the furrows.
        const third = (Math.PI * 2) / 3
        const off = ((((a - Math.PI) % third) + third * 1.5) % third) - third / 2
        const across = Math.sin(off) * r
        const field = step(0.4, 0.46, r) * (1 - step(0.86, 0.9, r)) * step(0.032, 0.042, Math.abs(across)) * (1 - step(0.2, 0.24, Math.abs(off)))
        const wet = 1 - step(0.8, 1, Math.hypot((x - pond.x) / 0.15, (z - pond.z) / 0.115))
        const ploughed = field * (1 - step(0.8, 1.15, Math.hypot((x - pond.x) / 0.17, (z - pond.z) / 0.14)))
        const furrow = 0.5 + 0.5 * Math.sin(across * 330)
        const drift = 0.5 + 0.5 * Math.sin(x * 17 + Math.sin(z * 13) * 1.7) * Math.sin(z * 19 - x * 5)
        c.lerpColors(INK.snow, INK.snowLow, drift * 0.34)
        c.lerp(INK.soil, ploughed * furrow * 0.8)
        c.lerp(INK.lane, lane * 0.72 * (1 - wet))
        c.lerp(INK.ice, wet * 0.85)
        y -= lane * 0.006 + ploughed * furrow * 0.005 + wet * 0.016
        pos.push(x, y, z)
        c.toArray(col, col.length)
      }
    }
    for (let i = 0; i < rings + skirt; i++) {
      for (let k = 0; k < turns; k++) {
        const a = i * turns + k
        const b = i * turns + ((k + 1) % turns)
        index.push(a, a + turns, b, b, a + turns, b + turns)
      }
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
    g.setAttribute("aHome", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(-1), 1))
    g.setIndex(index)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, clay)
    mesh.receiveShadow = true
    model.add(mesh)
  }

  // Everything built on it, baked into one mesh.
  const parts: THREE.BufferGeometry[] = []
  const M = new THREE.Matrix4()
  const at = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz))
  /** `snowy` lays snow on every face that looks up. */
  const bake = (geo: THREE.BufferGeometry, color: THREE.Color, m: THREE.Matrix4, { home = -1, snowy = 0 } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.applyMatrix4(m)
    g.deleteAttribute("uv")
    const n = g.attributes.position.count
    const col = new Float32Array(n * 3)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      const up = snowy ? step(snowy - 0.16, snowy + 0.12, g.attributes.normal.getY(i)) : 0
      c.lerpColors(color, INK.snow, up).toArray(col, i * 3)
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3))
    g.setAttribute("aHome", new THREE.BufferAttribute(new Float32Array(n).fill(home), 1))
    parts.push(g)
  }

  const box = new THREE.BoxGeometry(1, 1, 1)
  const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
  /** A ridged roof: 1 wide, 1 deep, 1 high at the ridge, `t` thick at the eaves. */
  const ridge = (t: number) => {
    const s = new THREE.Shape()
    s.moveTo(-0.5, 0)
    s.lineTo(0, 1)
    s.lineTo(0.5, 0)
    s.lineTo(0.5, -t)
    s.lineTo(0, 1 - t)
    s.lineTo(-0.5, -t)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
    g.translate(0, 0, -0.5)
    return g
  }
  const tiles = ridge(0.14)
  const snowRoof = ridge(0.34)
  const gableShape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0, 1), new THREE.Vector2(0.5, 0)])
  const gable = new THREE.ExtrudeGeometry(gableShape, { depth: 1, bevelEnabled: false })
  gable.translate(0, 0, -0.5)

  SPOTS.forEach((p, i) => {
    // Each door faces the middle of the block, a little off true.
    const turn = Math.atan2(-p.x, -p.z) + (rnd() - 0.5) * 0.8
    const size = 0.066 + rnd() * 0.009
    const base = at(p.x, groundY(p.x, p.z) - 0.002, p.z, size, size, size, turn)
    const put = (geo: THREE.BufferGeometry, color: THREE.Color, m: THREE.Matrix4, more = {}) => bake(geo, color, M.clone().multiplyMatrices(base, m), more)
    const wall = WALLS[Math.floor(rnd() * WALLS.length)]
    const low = wall.clone().multiplyScalar(0.62)
    const hut = rnd() < 0.56
    const pane = (x: number, y: number, z: number, w: number, h: number, d: number) => put(box, INK.pane, at(x, y, z, w, h, d), { home: i })
    if (hut) {
      // Mud walls under a tiled ridge, and snow lying thick on it.
      put(box, wall, at(0, 0.46, 0, 1.7, 0.92, 1.3))
      put(gable, wall, at(0, 0.92, 0, 1.28, 0.62, 1.66, Math.PI / 2))
      put(tiles, low, at(0, 0.93, 0, 1.66, 0.72, 1.98, Math.PI / 2))
      put(snowRoof, INK.snow, at(0, 1.05, 0, 1.6, 0.7, 1.9, Math.PI / 2))
      // The step in front, where people sit.
      put(box, low, at(0, 0.07, 0.8, 1.9, 0.14, 0.42), { snowy: 0.7 })
      pane(-0.46, 0.52, 0.655, 0.32, 0.3, 0.03)
      pane(0.855, 0.5, 0.1, 0.03, 0.28, 0.32)
      pane(-0.855, 0.5, -0.1, 0.03, 0.28, 0.32)
      pane(0.36, 0.48, -0.655, 0.3, 0.28, 0.03)
      pane(0.3, 0.34, 0.655, 0.34, 0.66, 0.03)
    } else {
      // Brick and plaster: a flat roof with a parapet, a stair room and a water tank.
      put(box, wall, at(0, 0.58, 0, 1.72, 1.16, 1.46))
      put(box, low, at(0, 1.2, 0, 1.86, 0.1, 1.6))
      put(box, wall, at(0, 1.3, 0.73, 1.78, 0.2, 0.07), { snowy: 0.7 })
      put(box, wall, at(0, 1.3, -0.73, 1.78, 0.2, 0.07), { snowy: 0.7 })
      put(box, wall, at(0.86, 1.3, 0, 0.07, 0.2, 1.5), { snowy: 0.7 })
      put(box, wall, at(-0.86, 1.3, 0, 0.07, 0.2, 1.5), { snowy: 0.7 })
      put(box, INK.snow, at(0, 1.27, 0, 1.68, 0.08, 1.42))
      put(box, wall, at(-0.48, 1.54, -0.32, 0.62, 0.56, 0.62))
      put(box, INK.snow, at(-0.48, 1.86, -0.32, 0.72, 0.12, 0.72))
      put(drum, INK.wood, at(0.48, 1.52, -0.3, 0.34, 0.4, 0.34), { snowy: 0.7 })
      put(box, low, at(0.28, 1.0, 0.86, 0.8, 0.05, 0.32), { snowy: 0.7 })
      pane(-0.42, 0.66, 0.735, 0.36, 0.36, 0.03)
      pane(0.865, 0.66, 0.2, 0.03, 0.34, 0.36)
      pane(-0.865, 0.66, -0.2, 0.03, 0.34, 0.36)
      pane(0, 0.66, -0.735, 0.36, 0.34, 0.03)
      pane(0.28, 0.4, 0.735, 0.36, 0.78, 0.03)
    }
    // A low yard wall on some.
    if (rnd() < 0.5) {
      const side = rnd() < 0.5 ? 1 : -1
      put(box, low, at(side * 1.35, 0.15, 0.1, 0.07, 0.3, 1.9), { snowy: 0.7 })
      put(box, low, at(side * 1.1, 0.15, -0.83, 0.55, 0.3, 0.07), { snowy: 0.7 })
    }
  })

  // The health centre in the middle: long and low, its lamps always on.
  {
    const base = at(0, groundY(0, 0) - 0.002, 0, 0.07, 0.07, 0.07, 0.35)
    const put = (geo: THREE.BufferGeometry, color: THREE.Color, m: THREE.Matrix4, more = {}) => bake(geo, color, M.clone().multiplyMatrices(base, m), more)
    const wall = new THREE.Color("#c9d2e4")
    put(box, wall, at(0, 0.6, 0, 2.7, 1.2, 1.4))
    put(box, wall, at(0, 1.26, 0, 2.86, 0.16, 1.56))
    put(box, INK.snow, at(0, 1.38, 0, 2.74, 0.12, 1.44))
    put(box, wall, at(0, 0.98, 0.95, 1.1, 0.08, 0.6))
    put(box, INK.snow, at(0, 1.06, 0.95, 1.06, 0.09, 0.56))
    for (const x of [-0.48, 0.48]) put(drum, wall, at(x, 0.48, 1.18, 0.08, 0.96, 0.08))
    put(box, INK.door, at(0, 0.42, 0.71, 0.42, 0.84, 0.03))
    for (const x of [-0.98, -0.55, 0.55, 0.98]) {
      for (const z of [0.705, -0.705]) put(box, INK.pane, at(x, 0.68, z, 0.26, 0.36, 0.03), { home: CLINIC })
    }
  }

  // Trees: rounded neems about the homes, slim eucalyptus along the fields. No firs: this is the plains.
  {
    const lump = new THREE.SphereGeometry(1, 12, 9)
    const p = lump.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i)
      v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 7 + 1) * Math.sin(v.y * 6) + 0.07 * Math.sin(v.z * 11 + v.y * 5))
      p.setXYZ(i, v.x, v.y, v.z)
    }
    lump.computeVertexNormals()
    const clear = (x: number, z: number, gap: number) => SPOTS.every((s) => Math.hypot(s.x - x, s.z - z) > gap) && Math.hypot(x, z) > 0.2 && toLane(x, z) > 0.035
    const placed: Spot[] = []
    const tree = (x: number, z: number, s: number, slim: boolean) => {
      const y = groundY(x, z)
      placed.push({ x, z })
      if (slim) {
        bake(drum, INK.wood, at(x, y + 0.09 * s, z, 0.007, 0.18 * s, 0.007))
        for (let k = 0; k < 4; k++) {
          const w = 0.021 * s * (1 - k * 0.16)
          bake(lump, k % 2 ? INK.leaf : INK.leafDark, at(x + (rnd() - 0.5) * 0.01, y + (0.1 + k * 0.034) * s, z + (rnd() - 0.5) * 0.01, w, 0.03 * s, w, rnd() * 6), { snowy: 0.62 })
        }
        return
      }
      bake(drum, INK.wood, at(x, y + 0.03 * s, z, 0.012 * s, 0.07 * s, 0.012 * s))
      for (let k = 0; k < 6; k++) {
        const a = (k / 5) * Math.PI * 2 + rnd()
        const out = k === 5 ? 0 : 0.026 * s
        const w = (k === 5 ? 0.034 : 0.027) * s
        bake(lump, rnd() < 0.5 ? INK.leaf : INK.leafDark, at(x + Math.sin(a) * out, y + (k === 5 ? 0.1 : 0.075) * s, z + Math.cos(a) * out, w, w * 0.84, w, rnd() * 6), { snowy: 0.5 })
      }
    }
    for (let i = 0, made = 0; i < 1400 && made < (opts.light ? 18 : 24); i++) {
      const a = rnd() * Math.PI * 2
      const r = 0.22 + Math.sqrt(rnd()) * 0.68
      const x = Math.sin(a) * r
      const z = Math.cos(a) * r
      if (!clear(x, z, 0.112) || placed.some((t) => Math.hypot(t.x - x, t.z - z) < 0.085)) continue
      const third = (Math.PI * 2) / 3
      const off = ((((a - Math.PI) % third) + third * 1.5) % third) - third / 2
      if (Math.abs(off) < 0.25 && r > 0.4) continue
      tree(x, z, 0.72 + rnd() * 0.4, false)
      made++
    }
    for (let k = 0; k < 3; k++) {
      const a0 = ((k + 0.5) * Math.PI * 2) / 3
      for (const side of [-0.25, 0.25]) {
        for (let j = 0; j < 4; j++) {
          const r = 0.56 + j * 0.085
          const x = Math.sin(a0 + side) * r
          const z = Math.cos(a0 + side) * r
          if (clear(x, z, 0.085)) tree(x, z, 0.62 + rnd() * 0.25, true)
        }
      }
    }
    // Straw stacks, capped with snow.
    const stack = new THREE.LatheGeometry([new THREE.Vector2(0.001, 1), new THREE.Vector2(0.28, 0.82), new THREE.Vector2(0.5, 0.42), new THREE.Vector2(0.44, 0)], 14)
    for (let i = 0, made = 0; i < 500 && made < 7; i++) {
      const s = SPOTS[Math.floor(rnd() * SPOTS.length)]
      const a = rnd() * 7
      const x = s.x + Math.sin(a) * 0.1
      const z = s.z + Math.cos(a) * 0.1
      if (Math.hypot(x, z) > 0.84 || !clear(x, z, 0.085) || placed.some((t) => Math.hypot(t.x - x, t.z - z) < 0.07)) continue
      placed.push({ x, z })
      bake(stack, INK.straw, at(x, groundY(x, z), z, 0.05, 0.062, 0.05), { snowy: 0.56 })
      made++
    }
    lump.dispose()
    stack.dispose()
  }

  const village = new THREE.Mesh(keep(mergeGeometries(parts)), clay)
  village.castShadow = true
  village.receiveShadow = true
  model.add(village)
  for (const g of [...parts, box, drum, tiles, snowRoof, gable]) g.dispose()

  const sky = new THREE.HemisphereLight("#7fa4ff", "#1c2a52", 0.62)
  const moon = new THREE.DirectionalLight("#a9c6ff", 1.75)
  moon.position.set(-2.4, 2.5, -1.5)
  moon.castShadow = true
  moon.shadow.mapSize.setScalar(opts.light ? 1024 : 2048)
  Object.assign(moon.shadow.camera, { left: -1.05, right: 1.05, top: 1.05, bottom: -1.05, near: 1, far: 6 })
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.006
  moon.shadow.radius = 2.5
  // A little of the desk lamp, from the near side, so the walls aren't only shadow.
  const lamp = new THREE.DirectionalLight("#ffcfa6", 0.2)
  lamp.position.set(2.6, 1.4, 2.4)
  inside.add(sky, moon, lamp)

  /* ---------------------------------------------------------------- lights standing over the homes */

  const premultiplied = {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  } as const

  {
    const g = keep(new THREE.InstancedBufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(homeAt.flatMap((p) => [p.x, p.y, p.z])), 3))
    g.setAttribute("aId", new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1))
    const beams = new THREE.Mesh(
      g,
      keep(
        new THREE.ShaderMaterial({
          ...premultiplied,
          uniforms: shared,
          vertexShader: /* glsl */ `attribute vec3 aAt; attribute float aId; uniform vec3 uBeam[${N}]; uniform float uStyle[${N}]; uniform float uTall[${N}];
            varying vec2 vUv; varying vec3 vC; varying float vS;
            void main(){ int i = int(aId+.5); vC = uBeam[i]; vS = uStyle[i]; vUv = position.xy;
              vec4 p = modelMatrix*vec4(aAt,1.); vec3 side = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
              p.xyz += side*position.x*.05; p.y += position.y*uTall[i];
              gl_Position = vC.r+vC.g+vC.b < .004 ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*p; }`,
          fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vC; varying float vS;
            void main(){ float x = abs(vUv.x), y = vUv.y;
              float w = exp(-x*x*70.)*1.1 + exp(-x*x*7.)*.17*(1.-smoothstep(.8,1.,x));
              float f = pow(max(0.,1.-y),1.1)*smoothstep(0.,.04,y);
              if(vS>.5) f *= .12+.88*smoothstep(.42,.5,fract(y*9.))*smoothstep(1.,.92,fract(y*9.));
              gl_FragColor = vec4(vC*w*f*1.5, 0.); }`,
        }),
      ),
    )
    beams.frustumCulled = false
    beams.renderOrder = 2
    model.add(beams)
  }

  /* ---------------------------------------------------------------- snow */

  const FLAKES = opts.light ? 1700 : 4200
  /** How many stay in the air once it has settled. */
  const AIRBORNE = opts.light ? 130 : 240
  const GRID = 128
  const heights = new Float32Array(GRID * GRID)
  for (let i = 0; i < GRID; i++) {
    for (let k = 0; k < GRID; k++) heights[i * GRID + k] = groundY((k / (GRID - 1)) * 2 - 1, (i / (GRID - 1)) * 2 - 1)
  }
  for (const s of [...SPOTS, { x: 0, z: 0 }]) {
    for (let i = 0; i < GRID; i++) {
      for (let k = 0; k < GRID; k++) {
        const x = (k / (GRID - 1)) * 2 - 1
        const z = (i / (GRID - 1)) * 2 - 1
        if (Math.hypot(x - s.x, z - s.z) < 0.06) heights[i * GRID + k] = groundY(s.x, s.z) + 0.1
      }
    }
  }
  const floorAt = (x: number, z: number) => heights[Math.round(((z + 1) / 2) * (GRID - 1)) * GRID + Math.round(((x + 1) / 2) * (GRID - 1))]

  const flake = {
    p: new Float32Array(FLAKES * 3),
    v: new Float32Array(FLAKES * 3),
    size: new Float32Array(FLAKES),
    own: Float32Array.from({ length: FLAKES }, () => 0.005 + rnd() ** 3 * 0.014),
    fall: Float32Array.from({ length: FLAKES }, () => 0.2 + rnd() * 0.2),
    phase: Float32Array.from({ length: FLAKES }, () => rnd() * 6.28),
    /** Below 0 it's in the air; above, how long it goes on lying there before it melts in. */
    lie: new Float32Array(FLAKES).fill(-1),
  }
  const drop = (i: number, anywhere: boolean) => {
    const a = rnd() * Math.PI * 2
    const r = Math.sqrt(rnd()) * 0.84
    const roof = Math.sqrt(0.9 - r * r)
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    const low = floorAt(x, z)
    flake.p.set([x, anywhere ? low + (roof - low) * rnd() : roof, z], i * 3)
    flake.v.fill(0, i * 3, i * 3 + 3)
    flake.lie[i] = -1
  }
  for (let i = 0; i < FLAKES; i++) {
    drop(i, true)
    // Started settled, so a still picture has only its few flakes in the air.
    if (i >= AIRBORNE) {
      flake.p[i * 3 + 1] = floorAt(flake.p[i * 3], flake.p[i * 3 + 2])
      flake.lie[i] = 0
    } else flake.size[i] = flake.own[i]
  }
  const snowGeo = keep(new THREE.BufferGeometry())
  const snowAt = new THREE.BufferAttribute(flake.p, 3).setUsage(THREE.DynamicDrawUsage)
  const snowSize = new THREE.BufferAttribute(flake.size, 1).setUsage(THREE.DynamicDrawUsage)
  snowGeo.setAttribute("position", snowAt)
  snowGeo.setAttribute("aSize", snowSize)
  const scale = { value: 1 }
  const snow = new THREE.Points(
    snowGeo,
    keep(
      new THREE.ShaderMaterial({
        ...premultiplied,
        uniforms: { ...shared, uScale: scale },
        vertexShader: /* glsl */ `attribute float aSize; uniform float uScale; uniform vec3 uBeam[${N}]; uniform vec3 uHome[${N}]; varying vec3 vC; varying float vA;
          void main(){ vec4 q = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q;
            float s = aSize*uScale/-q.z; vA = min(1.,s*.6); gl_PointSize = max(1.5,s);
            vC = vec3(.62,.73,.95);
            // A flake that falls through a home's light takes its colour.
            for(int i=0;i<${N};i++){ vec2 d = uHome[i].xz-position.xz; float q2 = dot(d,d); if(q2<.02) vC += uBeam[i]*exp(-q2*420.)*1.6*smoothstep(.34,.0,position.y); }
            if(aSize<.0002) gl_Position = vec4(2.,2.,2.,1.); }`,
        fragmentShader: /* glsl */ `varying vec3 vC; varying float vA;
          void main(){ float d = length(gl_PointCoord-.5)*2.; float a = smoothstep(1.,.35,d)*vA*.92; gl_FragColor = vec4(vC*a,a); }`,
      }),
    ),
  )
  snow.frustumCulled = false
  snow.renderOrder = 3
  model.add(snow)

  let airborne = AIRBORNE
  /** `storm` is how hard it's being shaken, `drag` how fast the water turns against the glass. */
  const moveSnow = (dt: number, time: number, storm: number, drag: number) => {
    const { p, v, size, own, fall, phase, lie } = flake
    const swirl = drag + storm * 2.6
    const rough = 0.035 + storm * 1.25
    const follow = Math.min(1, dt * 6)
    airborne = 0
    for (let i = 0; i < FLAKES; i++) {
      const j = i * 3
      if (lie[i] >= 0) {
        lie[i] -= dt
        const lifted = Math.random() < dt * (storm * 9 + Math.max(0, Math.abs(drag) - 0.5) * 1.6)
        if (lifted) {
          lie[i] = -1
          v[j + 1] = 0.5 + Math.random() * (0.5 + storm)
        } else if (lie[i] < 0) {
          lie[i] = 0
          size[i] = Math.max(0, size[i] - dt * 0.006)
          continue
        } else continue
      }
      airborne++
      size[i] += (own[i] - size[i]) * Math.min(1, dt * 4)
      const x = p[j]
      const y = p[j + 1]
      const z = p[j + 2]
      const r2 = x * x + z * z
      // Up in the middle, out along the top, down the glass and back in: what water does in a shaken globe.
      const roll = storm * 0.8 * (y + 0.1)
      const fx = z * swirl + rough * Math.sin(5.1 * y + 2.3 * time + phase[i]) + x * roll
      const fz = -x * swirl + rough * Math.cos(4.3 * y - 2.0 * time + phase[i] * 1.7) + z * roll
      const fy = storm * 1.9 * (1 - r2 * 1.5) + rough * Math.sin(4.7 * x + 3.1 * z + 1.9 * time) - fall[i]
      v[j] += (fx - v[j]) * follow
      v[j + 1] += (fy - v[j + 1]) * follow
      v[j + 2] += (fz - v[j + 2]) * follow
      let nx = x + v[j] * dt
      let ny = y + v[j + 1] * dt
      let nz = z + v[j + 2] * dt
      const d = Math.hypot(nx, ny, nz)
      if (d > 0.95) {
        nx *= 0.95 / d
        ny *= 0.95 / d
        nz *= 0.95 / d
      }
      const low = floorAt(nx, nz)
      if (ny <= low) {
        ny = low
        lie[i] = 0.6 + Math.random() * 3
      }
      p[j] = nx
      p[j + 1] = ny
      p[j + 2] = nz
    }
    // A thin snowfall goes on once it has settled.
    for (let n = 0; n < 6 && storm < 0.05 && airborne < AIRBORNE; n++) {
      const i = Math.floor(Math.random() * FLAKES)
      if (lie[i] !== 0 || size[i] > 0) continue
      drop(i, false)
      airborne++
    }
    snowAt.needsUpdate = true
    snowSize.needsUpdate = true
  }

  /* ---------------------------------------------------------------- the glass */

  const halfFloat = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float")
  const picture = keep(
    new THREE.WebGLRenderTarget(64, 64, { type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }),
  )
  const nearView = new THREE.Matrix4().multiplyMatrices(near.projectionMatrix, near.matrixWorldInverse)
  const glassUniforms = {
    uPicture: { value: picture.texture },
    uView: { value: nearView },
    uFog: { value: 0 },
    uTurn: { value: 0 },
    uTime: shared.uTime,
  }
  const dome = new THREE.Mesh(
    keep(new THREE.SphereGeometry(1, 128, 96)),
    keep(
      new THREE.ShaderMaterial({
        uniforms: glassUniforms,
        vertexShader: "varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: /* glsl */ `uniform sampler2D uPicture; uniform mat4 uView; uniform float uFog, uTurn, uTime; varying vec3 vW;
          ${ROOM}${NOISE}
          void main(){
            vec3 n = normalize(vW), v = normalize(cameraPosition-vW); float nv = clamp(dot(n,v),0.,1.);
            vec4 q = uView*vec4(vW,1.); vec2 m = q.xy/q.w*${PAD.toFixed(3)}; float r2 = dot(m,m);
            vec2 b = m*(${LENS}+${(1 - LENS).toFixed(3)}*r2)/${PAD.toFixed(3)}*.5;
            float split = .0045*r2*r2;
            vec4 g = texture2D(uPicture,b+.5);
            vec3 s = vec3(texture2D(uPicture,b*(1.-split)+.5).r, g.g, texture2D(uPicture,b*(1.+split)+.5).b);
            // The water: night blue, paler where it meets the snow.
            vec3 water = mix(vec3(.008,.017,.055),vec3(.026,.054,.142),exp(-pow((m.y+.14)*2.0,2.)));
            vec3 c = water*(1.-g.a)+s;
            float whirl = noise(vec3(m*2.6+vec2(uTime*.9,-uTime*.35),uTime*.7))*.6+noise(vec3(m*6.+vec2(uTime*1.7,uTime*.2),uTime))*.4;
            c = mix(c, vec3(.38,.48,.70)*(.62+.35*m.y+.35*whirl), min(.92,uFog*(.55+.9*whirl))*(1.-.35*r2));
            float rim = 1.-nv;
            c *= 1.-.55*smoothstep(.55,1.,rim);
            // Frost creeping up from the foot.
            float ct = cos(uTurn), st = sin(uTurn); vec3 o = vec3(vW.x*ct-vW.z*st, vW.y, vW.x*st+vW.z*ct);
            float fern = noise(o*7.)*.55+noise(o*19.)*.3+noise(o*47.)*.15;
            float frost = smoothstep(-.38,-.68,vW.y+(fern-.5)*.34);
            c = mix(c, vec3(.34,.44,.66)*(.55+.9*fern), frost*.62);
            // The near side reflects the room, and so does the far side, upside down.
            float f = .045+.955*pow(rim,5.);
            c += roomLight(reflect(-v,n),1.)*f*1.2;
            vec3 far = vW-v*2.*nv;
            c += roomLight(reflect(-v,-normalize(far)),0.)*.022*(1.-rim);
            c += vec3(.16,.28,.60)*pow(rim,5.)*(.2+.8*smoothstep(-.5,.9,n.y-n.x*.7));
            gl_FragColor = vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
  )
  room.add(dome)

  /* ---------------------------------------------------------------- the foot: sheesham with brass let into it */

  const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, colour = true) => {
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const g = c.getContext("2d")
    if (g) draw(g)
    const t = keep(new THREE.CanvasTexture(c))
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 8
    return t
  }
  const grain = (g: CanvasRenderingContext2D, w: number, h: number, base: string, count: number) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < count; i++) {
      const y = rnd() * h
      const x = rnd() * w
      const long = w * (0.06 + rnd() * 0.3)
      g.strokeStyle = rnd() < 0.6 ? `rgb(14 6 4 / ${0.1 + rnd() * 0.3})` : `rgb(150 88 52 / ${0.05 + rnd() * 0.16})`
      g.lineWidth = 0.6 + rnd() * 2.4
      for (const shift of [0, -w]) {
        g.beginPath()
        g.moveTo(x + shift, y)
        g.bezierCurveTo(x + shift + long * 0.3, y + (rnd() - 0.5) * 9, x + shift + long * 0.6, y + (rnd() - 0.5) * 9, x + shift + long, y + (rnd() - 0.5) * 7)
        g.stroke()
      }
    }
  }

  // What the wood and brass shine with: the same window and lamp, as soft panels.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const studio = new THREE.Scene()
  const panel = (color: string, power: number, size: [number, number], place: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(...place)
    m.lookAt(0, 0, 0)
    studio.add(m)
  }
  studio.background = new THREE.Color("#0a1712")
  panel("#86aaff", 9, [3, 4.4], [-5, 3.4, 3.2])
  panel("#86aaff", 5, [4, 2], [-4, 3, -5])
  panel("#ffc898", 6, [2, 2], [5.4, 2.8, 2.8])
  panel("#6f86c4", 0.9, [9, 3], [0, 6, 1])
  panel("#ffd9ae", 2.1, [12, 3.4], [0.4, 1.5, 7])
  panel("#c9d6ff", 1.3, [4, 3], [-5, 1.2, 5.5])
  const shine = keep(pmrem.fromScene(studio, 0.03))
  studio.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    ;(o.material as THREE.Material).dispose()
  })
  pmrem.dispose()
  room.environment = shine.texture

  const brass = (more: THREE.MeshStandardMaterialParameters = {}) =>
    keep(new THREE.MeshStandardMaterial({ color: "#c08f3e", metalness: 1, roughness: 0.3, envMapIntensity: 1.25, ...more }))
  /** A turned ring, its profile given from the top down. */
  const turned = (points: [number, number][], material: THREE.Material) => {
    const g = keep(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 160))
    foot.add(new THREE.Mesh(g, material))
  }

  // The collar that holds the glass.
  turned([[0.7, SEAT - 0.02], [0.722, SEAT + 0.012], [0.746, SEAT + 0.008], [0.762, SEAT - 0.012], [0.758, SEAT - 0.034], [0.775, SEAT - 0.04]], brass({ roughness: 0.24 }))

  // Wood, with a fine brass vine let into it.
  const W = 4096
  const vine = (g: CanvasRenderingContext2D, color: string) => {
    g.strokeStyle = g.fillStyle = color
    g.lineCap = "round"
    const count = 60
    const u = W / count
    g.lineWidth = 3
    g.beginPath()
    for (let x = -4; x <= W + 4; x += 4) {
      const y = 64 + Math.sin((x / u) * Math.PI) * 13
      if (x < 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
    for (let i = 0; i < count; i++) {
      const way = i % 2 ? 1 : -1
      g.save()
      g.translate((i + 0.5) * u, 64 + (i % 2 ? -13 : 13))
      g.rotate(way * 0.5)
      for (const turn of [-0.9, 0, 0.9]) {
        g.save()
        g.rotate(turn)
        g.beginPath()
        g.ellipse(0, way * 17, 4.6, 11, 0, 0, 7)
        g.fill()
        g.restore()
      }
      g.restore()
    }
    for (const y of [10, 118]) {
      g.lineWidth = 3.4
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(W, y)
      g.stroke()
    }
  }
  const woodMap = paint(W, 128, (g) => {
    grain(g, W, 128, "#4a2516", 900)
    vine(g, "#d9a64e")
  })
  // Green is roughness and blue is metal: the vine is polished brass, the rest is waxed wood.
  const woodShine = paint(
    W,
    128,
    (g) => {
      g.fillStyle = "rgb(0 118 0)"
      g.fillRect(0, 0, W, 128)
      vine(g, "rgb(0 84 255)")
    },
    false,
  )
  const inlaid = keep(new THREE.MeshStandardMaterial({ map: woodMap, roughnessMap: woodShine, metalnessMap: woodShine, roughness: 1, metalness: 1, envMapIntensity: 1.5 }))
  const plain = keep(
    new THREE.MeshStandardMaterial({
      map: paint(1024, 128, (g) => grain(g, 1024, 128, "#43200f", 420)),
      roughness: 0.42,
      envMapIntensity: 1.5,
    }),
  )
  turned([[0.775, SEAT - 0.04], [0.8, SEAT - 0.044], [0.812, SEAT - 0.06], [0.822, SEAT - 0.082], [0.846, SEAT - 0.1], [0.876, SEAT - 0.106]], plain)

  // The band: a third for each ASHA, her name engraved where her homes are.
  const bandSize = { w: 4096, h: 128 }
  const bandCanvas = document.createElement("canvas")
  bandCanvas.width = bandSize.w
  bandCanvas.height = bandSize.h
  const bandMap = keep(new THREE.CanvasTexture(bandCanvas))
  bandMap.colorSpace = THREE.SRGBColorSpace
  bandMap.wrapS = THREE.RepeatWrapping
  bandMap.anisotropy = 8
  const engrave = () => {
    const g = bandCanvas.getContext("2d")
    if (!g) return
    const { w, h } = bandSize
    g.fillStyle = "#fff"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgb(60 34 8 / ${rnd() * 0.05})`
      g.fillRect(0, rnd() * h, w, 0.5 + rnd())
    }
    g.font = '640 82px "Anek Latin Variable", Mukta, sans-serif'
    g.textAlign = "center"
    g.textBaseline = "middle"
    const cut = (draw: () => void) => {
      // A lit lower edge under a dark cut makes it read as engraved.
      g.save()
      g.translate(0, 2)
      g.fillStyle = "rgb(255 244 214)"
      draw()
      g.restore()
      g.fillStyle = "#33200c"
      draw()
    }
    ASHAS.forEach((name, i) => {
      const x = (i / ASHAS.length) * w
      const half = g.measureText(name).width / 2 + 46
      for (const at of [x, x + w]) {
        cut(() => g.fillText(name, at, h / 2 + 7))
        for (const side of [-1, 1]) {
          cut(() => {
            g.beginPath()
            g.ellipse(at + side * half, h / 2, 9, 9, 0, 0, 7)
            g.fill()
          })
          cut(() => g.fillRect(side > 0 ? at + half + 26 : at - half - 26 - 300, h / 2 - 2, 300, 4))
        }
      }
    })
    bandMap.needsUpdate = true
  }
  engrave()
  turned([[0.884, SEAT - 0.112], [0.93, SEAT - 0.236]], brass({ map: bandMap, roughness: 0.36 }))
  turned([[0.876, SEAT - 0.106], [0.886, SEAT - 0.104], [0.89, SEAT - 0.112], [0.884, SEAT - 0.114]], brass({ roughness: 0.22 }))
  turned([[0.928, SEAT - 0.232], [0.944, SEAT - 0.234], [0.95, SEAT - 0.244], [0.944, SEAT - 0.254], [0.934, SEAT - 0.256]], brass({ roughness: 0.22 }))
  turned([[0.938, SEAT - 0.256], [0.962, SEAT - 0.262], [0.984, SEAT - 0.278], [1.0, SEAT - 0.31], [1.004, SEAT - 0.35], [0.996, SEAT - 0.378], [0.98, SEAT - 0.396], [0.97, DESK]], inlaid)

  const wash = new THREE.DirectionalLight("#9dbcff", 0.7)
  wash.position.set(-3, 3, 2)
  const warm = new THREE.DirectionalLight("#ffc48e", 0.5)
  warm.position.set(4, 2, 3)
  room.add(wash, warm)

  /* ---------------------------------------------------------------- the desk */

  // Felted wool: short fibres lying every way, lighter and darker than the cloth by a little
  const nap = paint(1024, 1024, (g) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 26000; i++) {
      const [x, y, turn, long] = [rnd() * 1024, rnd() * 1024, rnd() * 7, 3 + rnd() * 9]
      g.strokeStyle = rnd() < 0.5 ? "rgb(0 0 0 / 0.16)" : "rgb(255 255 255 / 0.15)"
      g.lineWidth = 0.7 + rnd() * 0.8
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long)
      g.stroke()
    }
  }, false)
  nap.wrapT = THREE.RepeatWrapping
  const deskUniforms = { uNap: { value: nap }, uCloth: { value: new THREE.Color(BAIZE) }, uFade: { value: 90 * dpr }, uStorm: { value: 0 }, uTime: shared.uTime }
  const desk = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(20, 14).rotateX(-Math.PI / 2)),
    keep(
      new THREE.ShaderMaterial({
        uniforms: deskUniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: "varying vec3 vW; void main(){ vec4 p = modelMatrix*vec4(position,1.); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }",
        fragmentShader: /* glsl */ `uniform sampler2D uNap; uniform vec3 uCloth; uniform float uFade, uStorm, uTime; varying vec3 vW; ${NOISE}
          void main(){
            vec2 p = vW.xz; float d = length(p);
            vec3 cloth = uCloth*mix(1.,texture2D(uNap,p*.42).r*2.,.8);
            // Window light from behind on the left, a lamp on the right.
            float cool = exp(-dot(p-vec2(-1.3,.1),p-vec2(-1.3,.1))*.19);
            float warm = exp(-dot(p-vec2(1.9,.7),p-vec2(1.9,.7))*.28);
            vec2 away = normalize(vec2(.62,.78)); float along = dot(p,away), side = dot(p,vec2(-away.y,away.x));
            float shade = smoothstep(1.15,.55,length(vec2(side,(along-1.0)*.62)));
            float touch = smoothstep(.95,1.5,d);
            vec3 c = cloth*(1.+vec3(.95,1.05,1.)*cool*1.15*(1.-.9*shade)+vec3(3.4,1.25,.55)*warm*.8)*(1.-.5*shade*touch)*(.16+.84*touch);
            // The globe gathers the window's light and drops it on the far side of its shadow.
            float ripple = noise(vec3(p*5.,uTime*.25))*.6+.4;
            float spot = exp(-(side*side*9.+pow(along-1.86,2.)*14.));
            float arc = exp(-pow((length(vec2(side,along-1.45))-.6)*13.,2.))*smoothstep(.1,.6,along-1.45);
            c += (cloth+.012)*vec3(1.5,1.5,1.35)*(spot*1.1+arc*.7)*ripple*(1.-.6*uStorm)*touch;
            // Gone before the canvas ends, so the next screen starts without an edge.
            float a = exp(-pow(d*.36,2.4))*smoothstep(0.,uFade,gl_FragCoord.y);
            // Not tone-mapped, so it ends in exactly the colour the rest of the screen is cleared to.
            gl_FragColor = vec4(c,a);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  )
  desk.position.y = DESK
  desk.renderOrder = -1
  room.add(desk)

  /* ---------------------------------------------------------------- where it stands on the page */

  let W0 = 0
  let H0 = 0
  let radius = 1
  let cx = 0
  let cy = 0
  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    const a = host.getBoundingClientRect()
    const b = opts.slot.getBoundingClientRect()
    radius = Math.max(40, Math.min(b.width / WIDE, b.height / TALL))
    cx = b.left - a.left + b.width / 2
    cy = b.top - a.top + (b.height - radius * TALL) / 2 + radius * 1.01
    if (w !== W0 || h !== H0) renderer.setSize(w, h, false)
    W0 = w
    H0 = h
    camera.aspect = w / h
    camera.fov = (Math.atan((h / 2) * (SILHOUETTE / radius)) * 360) / Math.PI
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
    const size = Math.round(Math.min(opts.light ? 900 : 1500, radius * 2 * PAD * dpr))
    if (picture.width !== size) picture.setSize(size, size)
    scale.value = size / (2 * SILHOUETTE * PAD)
    if (!raf) draw()
  }

  /** Where a point in the model shows on the page, through the bend of the glass. */
  const tmp = new THREE.Vector3()
  const onGlass = (x: number, y: number, z: number): [number, number] => {
    tmp.set(x, y, z).applyMatrix4(model.matrixWorld).applyMatrix4(nearView)
    const r = Math.hypot(tmp.x, tmp.y) * PAD
    // Undo the lens: find the radius that the glass bends to this one.
    let s = r
    for (let i = 0; i < 6; i++) s -= (s * (LENS + (1 - LENS) * s * s) - r) / (LENS + 3 * (1 - LENS) * s * s)
    const k = r > 0 ? (s / r) * PAD : 1
    return [tmp.x * k, tmp.y * k]
  }
  /** How high in the glass the chosen home's name stands. */
  const nameAt = 0.46
  const label = (i: number): GlobeLabel | null => {
    if (i < 0) return null
    const [x, y] = onGlass(homeAt[i].x, i === chosen ? nameAt : homeAt[i].y + 0.1, homeAt[i].z)
    return { code: HOMES[i].code, x: cx + x * radius, y: cy - y * radius, from: cx - radius, to: cx + radius }
  }

  /* ---------------------------------------------------------------- lights, turning and time */

  const CLINIC_LIGHT = new THREE.Color("#bcd4ff").multiplyScalar(0.55)
  interface Lit {
    color: THREE.Color
    glow: number
    beam: boolean
    broken: boolean
    order: number
  }
  const dark = (): Lit => ({ color: new THREE.Color(0, 0, 0), glow: 0, beam: false, broken: false, order: 0 })
  let lit: Lit[] = HOMES.map(dark)
  let next: Lit[] | null = null
  const gain = new Float32Array(HOMES.length)
  const from = new Float32Array(HOMES.length)
  let changed = -99
  let stormy = false
  let chosen = -1
  let hovered = -1
  let storm = 0
  let held = 0
  let clock = 0
  let turn = 0
  let aim = 0
  let speed = 0
  let calm = 1
  let water = 0
  let wobble = 9
  let running = false
  let opened = false
  let grabbed: { x: number; turn: number; moved: boolean; id: number } | null = null
  /** Where the mouse rests on the glass: the homes move under it, so it's asked again on every frame. */
  let pointer: { clientX: number; clientY: number } | null = null

  const byCode = new Map(HOMES.map((h, i) => [h.code, i]))
  /** The nearest turn that brings an angle to the front. */
  const toward = (angle: number) => {
    const t = -angle
    return t + Math.round((turn - t) / (Math.PI * 2)) * Math.PI * 2
  }

  const applyLights = () => {
    lit.forEach((l, i) => {
      const pulse = l.beam && l.order === 0 && !opts.still ? 0.86 + 0.14 * Math.sin(clock * 3) : 1
      const on = gain[i] * l.glow * (i === hovered ? 1.35 : 1)
      glow[i].copy(l.color).multiplyScalar(on)
      beamColor[i].copy(l.color).multiplyScalar(l.beam ? gain[i] * pulse * (i === chosen || i === hovered ? 1.25 : 0.8) : 0)
      // The chosen home always has a thin line up to its name.
      if (i === chosen) beamColor[i].addScalar(0.16 * (1 - Math.min(1, storm * 4)))
      beamTall[i] += ((i === chosen ? nameAt - homeAt[i].y : 0.55) - beamTall[i]) * (raf ? 0.12 : 1)
      beamStyle[i] = l.broken ? 1 : 0
    })
    glow[CLINIC].copy(CLINIC_LIGHT)
    const mark = shared.uMark.value
    if (chosen >= 0) mark.set(homeAt[chosen].x, homeAt[chosen].y, homeAt[chosen].z, 1 - Math.min(1, storm * 2))
    else mark.w = 0
  }

  function draw() {
    if (!W0) return
    model.rotation.y = foot.rotation.y = turn
    model.updateMatrixWorld()
    // A knock rocks the whole thing on its foot.
    const rock = wobble < 1.4 ? Math.sin(wobble * 21) * Math.exp(-wobble * 4.2) * 0.035 : 0
    foot.rotation.z = rock
    applyLights()
    shared.uTime.value = clock
    glassUniforms.uTurn.value = turn
    glassUniforms.uFog.value = storm
    deskUniforms.uStorm.value = storm
    const tone = renderer.toneMapping
    renderer.toneMapping = THREE.NoToneMapping
    renderer.setRenderTarget(picture)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(inside, near)
    renderer.setRenderTarget(null)
    renderer.toneMapping = tone
    renderer.setClearColor(BAIZE, 1)
    renderer.render(room, camera)
    const hidden = storm > 0.16
    opts.onFrame(hidden ? null : label(chosen), hidden || hovered === chosen ? null : label(hovered))
  }

  const settle = () => {
    // Everything at once, for a still picture or while it's paused.
    if (next) lit = next
    next = null
    storm = held = 0
    changed = -99
    lit.forEach((l, i) => (gain[i] = l.glow > 0 ? 1 : 0))
    // What's still whirling comes down too, but for a thin snowfall.
    for (let i = 0, air = 0; i < FLAKES; i++) {
      if (flake.lie[i] >= 0 || air++ < AIRBORNE) continue
      flake.p[i * 3 + 1] = floorAt(flake.p[i * 3], flake.p[i * 3 + 2])
      flake.lie[i] = 0
      flake.size[i] = 0
    }
    snowAt.needsUpdate = true
    snowSize.needsUpdate = true
  }

  let raf = 0
  let last = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    clock += dt
    wobble += dt

    held -= dt
    if (held < 0) storm *= Math.exp(-dt / 0.62)
    if (storm < 0.004) storm = 0

    // Out in a moment; then back one at a time, the most urgent first, as the snow comes down.
    const since = clock - changed
    if (since < 0.4) for (let i = 0; i < gain.length; i++) gain[i] = from[i] * (1 - since / 0.4)
    else {
      if (next) {
        lit = next
        next = null
      }
      lit.forEach((l, i) => {
        const start = stormy ? 1.9 + l.order * 0.3 : 0.45 + l.order * 0.07
        gain[i] = l.glow > 0 ? ease((since - start) / 0.7) : 0
      })
    }

    if (!grabbed) {
      // It stays still under a hand that has found a home, and sways on when the hand leaves.
      if (pointer) hover(Math.abs(speed) < 0.3 ? pickAt(pointer) : -1)
      calm += ((hovered >= 0 ? 0 : 1) - calm) * Math.min(1, dt * (hovered >= 0 ? 12 : 1.2))
      const idle = ease((since - 4) / 4) * Math.sin(clock * 0.34) * 0.15
      speed += ((aim + idle - turn) * 7.5 * calm - speed * (5.2 + 9 * (1 - calm))) * dt
      turn += speed * dt
    }
    water += (speed - water) * Math.min(1, dt / 1.1)
    // The water lags behind the glass, so the snow swings the other way.
    moveSnow(dt, clock, storm, Math.max(-2.5, Math.min(2.5, water - speed)))
    draw()
  }

  const change = (lights: Light[], shaken: boolean) => {
    const list = HOMES.map(dark)
    lights.forEach((l, order) => {
      const i = byCode.get(l.code)
      if (i === undefined) return
      list[i] = { color: new THREE.Color(l.color), glow: l.glow, beam: l.beam !== "none", broken: l.beam === "broken", order }
    })
    next = list
    if (!running || opts.still) {
      settle()
      draw()
      return
    }
    from.set(gain)
    changed = clock
    stormy = shaken
    if (shaken) stir()
  }
  const stir = () => {
    storm = 1
    held = 0.55
    wobble = 0
  }

  const goTo = (angle: number) => {
    letGo()
    aim = toward(angle)
    if (!running || opts.still) {
      turn = aim
      speed = 0
      draw()
    }
  }

  /* ---------------------------------------------------------------- hands on the glass */

  const pickAt = (e: { clientX: number; clientY: number; pointerType?: string }) => {
    const a = host.getBoundingClientRect()
    const x = (e.clientX - a.left - cx) / radius
    const y = (cy - (e.clientY - a.top)) / radius
    if (Math.hypot(x, y) > 1 || storm > 0.16) return -1
    let best = -1
    let least = e.pointerType === "touch" ? 0.11 : 0.075
    homeAt.forEach((p, i) => {
      if (i === CLINIC) return
      const [hx, hy] = onGlass(p.x, p.y, p.z)
      // The home already found holds on a little longer, so the mark doesn't flicker between neighbours.
      const d = Math.hypot(hx - x, hy - y) * (i === hovered ? 0.7 : 1)
      if (d < least) {
        least = d
        best = i
      }
    })
    return best
  }
  const hover = (i: number) => {
    if (i === hovered) return
    hovered = i
    opts.slot.style.cursor = i >= 0 ? "pointer" : ""
    opts.onHover(i >= 0 ? HOMES[i].code : null)
    if (!raf) draw()
  }
  /** Forgets the mouse until it moves again: the globe is about to turn under it. */
  function letGo() {
    pointer = null
    calm = 1
    hover(-1)
  }
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return
    grabbed = { x: e.clientX, turn, moved: false, id: e.pointerId }
  }
  const move = (e: PointerEvent) => {
    if (!grabbed) {
      if (e.pointerType === "touch") return
      pointer = { clientX: e.clientX, clientY: e.clientY }
      if (!raf) hover(pickAt(pointer))
      return
    }
    const dx = e.clientX - grabbed.x
    if (!grabbed.moved && Math.abs(dx) < 5) return
    if (!grabbed.moved) {
      grabbed.moved = true
      opts.slot.setPointerCapture(grabbed.id)
      letGo()
    }
    const before = turn
    turn = grabbed.turn + dx / (radius * 0.92)
    speed = speed * 0.6 + Math.max(-6, Math.min(6, (turn - before) * 60)) * 0.4
    if (!raf) draw()
  }
  const up = (e: PointerEvent) => {
    if (!grabbed) return
    const { moved } = grabbed
    grabbed = null
    if (moved) {
      // It coasts a little, then stays where it was left.
      aim = turn + speed * 0.16
      return
    }
    const i = pickAt(e)
    if (i >= 0) opts.onPick(HOMES[i].code)
  }
  const cancel = () => {
    if (grabbed?.moved) aim = turn
    grabbed = null
  }
  const leave = () => {
    pointer = null
    hover(-1)
  }
  const { slot } = opts
  slot.addEventListener("pointerdown", down)
  slot.addEventListener("pointermove", move)
  slot.addEventListener("pointerup", up)
  slot.addEventListener("pointercancel", cancel)
  slot.addEventListener("pointerleave", leave)

  const watcher = new ResizeObserver(resize)
  watcher.observe(host)
  watcher.observe(slot)
  resize()

  let gone = false
  // The names are engraved in the page's own type, once it has arrived.
  document.fonts?.load('640 82px "Anek Latin Variable"', "Meena").then(() => {
    if (gone) return
    engrave()
    if (!raf) draw()
  })

  return {
    show: change,
    face(code) {
      chosen = code ? (byCode.get(code) ?? -1) : -1
      if (chosen >= 0) goTo(Math.atan2(SPOTS[chosen].x, SPOTS[chosen].z))
      else if (!raf) draw()
    },
    faceArea: (asha) => goTo(areaAngle(asha)),
    shake() {
      if (!running || opts.still) return
      from.set(gain)
      next = lit
      changed = clock
      stormy = true
      stir()
    },
    setRunning(on) {
      const run = on && !opts.still
      if (run === running) return
      running = run
      cancelAnimationFrame(raf)
      raf = 0
      last = performance.now()
      if (run) {
        if (!opened) {
          // The first look: it has just been shaken.
          opened = true
          gain.fill(0)
          from.fill(0)
          changed = clock
          stormy = true
          for (let i = 0; i < FLAKES; i++) {
            drop(i, true)
            flake.size[i] = flake.own[i]
          }
          stir()
        }
        raf = requestAnimationFrame(tick)
      } else {
        settle()
        turn = aim
        draw()
      }
    },
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      watcher.disconnect()
      slot.removeEventListener("pointerdown", down)
      slot.removeEventListener("pointermove", move)
      slot.removeEventListener("pointerup", up)
      slot.removeEventListener("pointercancel", cancel)
      slot.removeEventListener("pointerleave", leave)
      for (const x of bin) x.dispose()
      moon.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
