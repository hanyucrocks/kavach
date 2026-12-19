// The fourth screen's shadow play: a cloth strung between two poles in the courtyard, with a lamp behind it. The puppets
// (landing-puppets.ts) are posed by the scenes (landing-shadow-scenes.ts). Here their leather is laid over the lamplight
// on the cloth, then the cloth, its poles, the people watching and the snow are drawn round it.
// Without WebGL the same puppets are laid on the same cloth with plain canvas drawing.
import * as THREE from "three"

import * as P from "./landing-puppets"
import type { Img } from "./landing-puppets"
import { node, SCENES, type Cloth, type Mood, type Node } from "./landing-shadow-scenes"

export interface ShadowOptions {
  /** One still picture for each scene, for people who asked for less motion. */
  still: boolean
  light: boolean
  /** The scene has played to its end, and the story may go on. */
  onEnd: () => void
}
export interface ShadowHandle {
  /** Play scene `i` from its start. */
  show: (i: number) => void
  /** Go on from scene to scene, or stop after this one. */
  setAuto: (on: boolean) => void
  /** Stop where it is. */
  freeze: () => void
  dispose: () => void
}

/** What the canvas shows, in the puppets' units: y runs down from the top of the poles to the watchers' laps. */
const TOP = -10.4
export const HIGH = 12.6
const BOTTOM = TOP + HIGH
/** The cloth's own edges, as `cloth()` cuts them. */
const EDGE = { top: -9.07, bottom: 1.07, side: 0.12 }
const SWAP = 0.5

type Affine = [number, number, number, number, number, number]
interface Shadow {
  img: Img
  m: Affine
  far: number
  a: number
}

/** Every piece of leather under `n`, with its place on the cloth. */
function lay(n: Node, m: Affine, far: number, a: number, out: Shadow[]) {
  if (!n.on) return
  const f = Math.min(1, far + n.far)
  const alpha = a * n.a
  if (f >= 0.995 || alpha < 0.01) return
  const grow = 1 + 0.4 * n.far
  const [cos, sin] = [Math.cos(n.r), Math.sin(n.r)]
  const [sx, sy] = [n.sx * grow, n.sy * grow]
  const [p, q, r, s] = [cos * sx, sin * sx, -sin * sy, cos * sy]
  const t: Affine = [m[0] * p + m[2] * q, m[1] * p + m[3] * q, m[0] * r + m[2] * s, m[1] * r + m[3] * s, m[0] * n.x + m[2] * n.y + m[4], m[1] * n.x + m[3] * n.y + m[5]]
  if (n.img) out.push({ img: n.img, m: t, far: f, a: alpha })
  for (const k of n.kids) lay(k, t, f, alpha, out)
}

interface Look extends Mood {
  time: number
  flick: number
}
interface Painter {
  fit: (w: number, h: number, half: number, unit: number) => void
  paint: (shadows: Shadow[], look: Look, lean: { x: number; y: number }) => void
  /** The machine can't keep up: draw fewer pixels. False when there's nothing left to give. */
  ease: () => boolean
  dispose: () => void
}

/* ------------------------------------------------------------------ with WebGL */

const LEATHER_V = /* glsl */ `
  uniform mat3 uPlace;
  uniform vec4 uBox;   // left, top, width, height
  uniform float uSoft;
  uniform vec4 uView;  // left, top, right, bottom
  varying vec2 vUv;
  void main() {
    vec2 grown = (position.xy * (uBox.zw + 2.0 * uSoft) - uSoft);
    vec2 at = (uPlace * vec3(uBox.xy + grown, 1.0)).xy;
    vUv = vec2(grown.x / uBox.z, 1.0 - grown.y / uBox.w);
    gl_Position = vec4((at.x - uView.x) / (uView.z - uView.x) * 2.0 - 1.0, 1.0 - (at.y - uView.y) / (uView.w - uView.y) * 2.0, 0.0, 1.0);
  }`
const LEATHER_F = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec4 uBox;
  uniform float uSoft;
  uniform float uDark;
  varying vec2 vUv;
  vec3 seen(vec2 at, float b) {
    // Past its edge there's no leather, only light.
    vec2 in2 = step(vec2(0.0), at) * step(at, vec2(1.0));
    return mix(vec3(1.0), texture2D(uMap, at, b).rgb, in2.x * in2.y);
  }
  void main() {
    vec3 c;
    if (uSoft < 0.02) c = seen(vUv, 0.0);
    else {
      // Away from the cloth a shadow loses its edge.
      vec2 r = uSoft / uBox.zw;
      float b = log2(max(1.0, uSoft * ${P.PX.toFixed(1)} * 0.22));
      c = vec3(0.0);
      for (int i = 0; i < 26; i++) {
        float a = float(i) * 2.399963;
        c += seen(vUv + vec2(cos(a), sin(a)) * r * sqrt((float(i) + 0.5) / 26.0), b);
      }
      c /= 26.0;
    }
    gl_FragColor = vec4(mix(vec3(1.0), c, uDark), 1.0);
  }`

const CLOTH_V = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec2 vAt;
  void main() {
    vUv = uv;
    vec3 p = position;
    vAt = p.xy;
    p.z += 0.1 * sin(p.x * 0.6 + uTime * 0.9) * (0.3 + 0.7 * (1.0 - uv.y));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`
const CLOTH_F = /* glsl */ `
  uniform sampler2D uShade;
  uniform sampler2D uDye;
  uniform sampler2D uWeave;
  uniform vec2 uSize;
  uniform float uTime;
  uniform float uNight;
  uniform float uRed;
  uniform float uFlick;
  uniform vec3 uGlow;
  varying vec2 vUv;
  varying vec2 vAt;
  void main() {
    // The night air moves the cloth a little, and everything on it.
    float fold = sin(vAt.x * 0.62 + uTime * 0.9) + 0.6 * sin(vAt.x * 1.37 - uTime * 0.65 + vAt.y * 0.35);
    vec2 uv = vUv + vec2(0.017 * fold, 0.012 * sin(vAt.x * 0.8 + uTime * 0.8)) / uSize;
    vec4 dye = texture2D(uDye, vUv);
    if (dye.a < 0.01) discard;
    vec3 shade = mix(texture2D(uShade, uv).rgb, texture2D(uShade, uv, 4.0).rgb, 0.16);

    // The lamp stands on the ground behind the middle of the cloth.
    vec2 off = (vAt - vec2(0.0, 2.9)) / vec2(uSize.x * 0.56, 8.4);
    float lamp = exp(-dot(off, off) * 1.5);
    vec3 day = mix(vec3(0.74, 0.36, 0.13), vec3(1.0, 0.9, 0.66), smoothstep(0.02, 0.92, lamp));
    // At night the top of the cloth is dyed with dusk, and the lamp keeps the bottom of it warm.
    float high = smoothstep(1.2, 8.6, vAt.y + 0.05 * vAt.x * sin(vAt.x * 0.2));
    vec3 ember = mix(vec3(0.52, 0.24, 0.24), vec3(1.0, 0.84, 0.6), smoothstep(0.05, 0.95, lamp));
    vec3 dusk = mix(vec3(0.30, 0.12, 0.17), vec3(0.88, 0.58, 0.58), smoothstep(0.0, 0.8, lamp));
    vec3 night = mix(ember, dusk, high);
    vec3 light = mix(day, night, uNight);
    light = mix(light, light * vec3(1.0, 0.5, 0.4), uRed * 0.85);
    vec2 near = vAt - uGlow.xy;
    light += uGlow.z * mix(vec3(0.16, 0.13, 0.07), vec3(0.55, 0.45, 0.28), uNight) * exp(-dot(near, near) / 6.5);
    light *= uFlick * (1.0 + 0.035 * fold) * (0.9 + 0.16 * texture2D(uWeave, vAt * 0.42).r);

    vec3 c = light * shade * dye.rgb;
    gl_FragColor = vec4(min(c, 1.0) * dye.a, dye.a);
  }`
const SNOW_V = /* glsl */ `
  attribute vec4 aFlake; // place across, phase, speed, size
  uniform float uTime;
  uniform vec2 uField;
  uniform float uPx;
  uniform float uHalf;
  varying float vA;
  void main() {
    float fall = fract(aFlake.y + uTime * aFlake.z / uField.y);
    vec3 p = vec3(aFlake.x * uField.x * 0.6 + 0.35 * sin(uTime * 0.5 + aFlake.y * 40.0), ${(-TOP).toFixed(1)} - fall * uField.y, position.z);
    vA = smoothstep(0.0, 0.08, fall) * smoothstep(1.0, 0.82, fall);
    // Against the lit cloth a flake hardly shows.
    vA *= mix(0.3, 1.0, smoothstep(uHalf - 0.2, uHalf + 0.5, abs(p.x)));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aFlake.w * uPx;
  }`
const SNOW_F = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.12, d) * vA * 0.62;
    gl_FragColor = vec4(vec3(0.91, 0.94, 1.0) * a, a);
  }`

/** The people on either side: who, how far in from the edge of the cloth, size, and whether they're turned round. */
const CROWD: { make: () => Img; in: number; y: number; z: number; s: number; flip?: boolean; small?: boolean }[] = [
  { make: P.man, in: -0.5, y: 2.3, z: 2.4, s: 0.86 },
  { make: P.granny, in: -4.2, y: 2.3, z: 2, s: 0.9 },
  { make: P.child, in: 2, y: 2.4, z: 3.2, s: 0.82, small: true },
  { make: P.man, in: -7.6, y: 2.4, z: 2.8, s: 0.92 },
]
const CROWD_RIGHT: typeof CROWD = [
  { make: P.granny, in: -0.6, y: 2.3, z: 2.2, s: 0.84, flip: true },
  { make: P.girl, in: 2, y: 2.4, z: 3, s: 0.84, flip: true, small: true },
  { make: P.man, in: -4.1, y: 2.3, z: 2.6, s: 0.9, flip: true },
  { make: P.child, in: -7, y: 2.4, z: 3, s: 0.94, flip: true },
]

function withWebGL(canvas: HTMLCanvasElement, light: boolean): Painter {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, powerPreference: "low-power" })
  // Everything is mixed as dyes and lamplight on the screen's own scale, so nothing is converted on the way out.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  let sharp = Math.min(window.devicePixelRatio, light ? 1.75 : 2)
  renderer.setPixelRatio(sharp)
  renderer.autoClear = false

  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => (bin.push(x), x)
  const textures = new Map<Img, THREE.Texture>()
  const textureOf = (img: Img) => {
    let t = textures.get(img)
    if (!t) {
      t = new THREE.CanvasTexture(img.c)
      t.colorSpace = THREE.NoColorSpace
      t.anisotropy = 4
      textures.set(img, t)
    }
    return t
  }
  const forget = (img: Img | null) => {
    if (!img) return
    textures.get(img)?.dispose()
    textures.delete(img)
  }

  /* ---------------------------------------------------------------- the shadows */

  const quad = keep(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0))
  const shade = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace })
  const view = new THREE.Vector4()
  const shadows = new THREE.Scene()
  const flat = new THREE.Camera()
  const pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = []
  const leather = (i: number) => {
    const had = pool[i]
    if (had) return had
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        vertexShader: LEATHER_V,
        fragmentShader: LEATHER_F,
        uniforms: { uMap: { value: null }, uPlace: { value: new THREE.Matrix3() }, uBox: { value: new THREE.Vector4() }, uSoft: { value: 0 }, uDark: { value: 1 }, uView: { value: view } },
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        // What gets through one piece of leather is what the next one has to work with.
        blending: THREE.CustomBlending,
        blendSrc: THREE.ZeroFactor,
        blendDst: THREE.SrcColorFactor,
      }),
    )
    m.frustumCulled = false
    shadows.add(m)
    pool[i] = m
    return m
  }

  /* ---------------------------------------------------------------- the courtyard */

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()

  const tile = document.createElement("canvas")
  tile.width = tile.height = 256
  const g = tile.getContext("2d")
  if (g) {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 64; i++)
      for (const across of [true, false]) {
        const v = 70 + ((i * 97 + (across ? 0 : 41)) % 37) * 4
        g.fillStyle = `rgb(${v} ${v} ${v} / 0.5)`
        if (across) g.fillRect(0, i * 4, 256, 2)
        else g.fillRect(i * 4, 0, 2, 256)
      }
  }
  const weave = keep(new THREE.CanvasTexture(tile))
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping
  weave.anisotropy = 4

  const look = {
    uShade: { value: shade.texture },
    uDye: { value: null as THREE.Texture | null },
    uWeave: { value: weave },
    uSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uRed: { value: 0 },
    uFlick: { value: 1 },
    uGlow: { value: new THREE.Vector3() },
  }
  const over = { transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false }
  const clothStuff = keep(new THREE.ShaderMaterial({ vertexShader: CLOTH_V, fragmentShader: CLOTH_F, uniforms: look, ...over }))
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), clothStuff)
  sheet.renderOrder = 2
  scene.add(sheet)

  /** A flat picture standing in the courtyard. */
  const stand = (img: Img, x: number, y: number, z: number, s: number, flip: boolean, order: number) => {
    const m = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ map: textureOf(img), side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false }))
    const w = img.w * s * (flip ? -1 : 1)
    m.scale.set(w, img.h * s, 1)
    m.position.set(x - img.ox * s * (flip ? -1 : 1), -y - (img.h - img.oy) * s, z)
    m.renderOrder = order
    scene.add(m)
    return m
  }
  let standing: { m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; img: Img; lit: boolean }[] = []
  let dyed: Img | null = null

  const flakes = light ? 60 : 130
  const snowShape = keep(new THREE.BufferGeometry())
  const rnd = (i: number) => (Math.sin(i * 91.7) * 43758.5453) % 1
  const [spots, how] = [new Float32Array(flakes * 3), new Float32Array(flakes * 4)]
  for (let i = 0; i < flakes; i++) {
    const z = -3 + Math.abs(rnd(i + 5)) * 9
    spots[i * 3 + 2] = z
    how.set([rnd(i + 1), Math.abs(rnd(i + 2)), 0.7 + Math.abs(rnd(i + 3)) * 0.8, 0.07 + (z + 3) * 0.009 + Math.abs(rnd(i + 4)) * 0.05], i * 4)
  }
  snowShape.setAttribute("position", new THREE.BufferAttribute(spots, 3))
  snowShape.setAttribute("aFlake", new THREE.BufferAttribute(how, 4))
  const field = { uTime: look.uTime, uField: { value: new THREE.Vector2(1, HIGH) }, uPx: { value: 1 }, uHalf: { value: 1 } }
  const snow = new THREE.Points(snowShape, keep(new THREE.ShaderMaterial({ vertexShader: SNOW_V, fragmentShader: SNOW_F, uniforms: field, ...over })))
  snow.frustumCulled = false
  snow.renderOrder = 6
  scene.add(snow)

  // Poles and people go down into the dark in front of them: the last strip of the picture fades out.
  const fade = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(2, 0.17).translate(0, -0.915, 0)),
    keep(
      new THREE.ShaderMaterial({
        vertexShader: "varying float vA; void main() { vA = uv.y; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: "varying float vA; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vA); }",
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.ZeroFactor,
        blendDst: THREE.SrcAlphaFactor,
      }),
    ),
  )
  fade.frustumCulled = false
  fade.renderOrder = 9
  scene.add(fade)

  const size = { w: 1, h: 1, wide: 1, half: 0, unit: 1 }
  const cut = () => {
    renderer.setPixelRatio(sharp)
    renderer.setSize(size.w, size.h, false)
    const px = size.unit * sharp
    // A shadow on cloth is never quite sharp, so it needs fewer pixels than the cloth.
    const soft = Math.min(px, Math.max(size.unit, px * 0.8))
    shade.setSize(Math.max(8, Math.round((size.half + EDGE.side) * 2 * soft)), Math.round((EDGE.bottom - EDGE.top) * soft))
    field.uPx.value = px * 1.6
  }

  return {
    fit(w, h, half, unit) {
      Object.assign(size, { w, h, wide: w / unit, unit })
      field.uField.value.x = size.wide
      if (half !== size.half) {
        size.half = half
        field.uHalf.value = half
        const side = half + EDGE.side
        view.set(-side, EDGE.top, side, EDGE.bottom)
        look.uSize.value.set(side * 2, EDGE.bottom - EDGE.top)
        sheet.geometry.dispose()
        sheet.geometry = new THREE.PlaneGeometry(side * 2, EDGE.bottom - EDGE.top, 48, 1).translate(0, -(EDGE.bottom + EDGE.top) / 2, 0)
        forget(dyed)
        dyed = P.cloth(half)
        look.uDye.value = textureOf(dyed)
        for (const s of standing) {
          scene.remove(s.m)
          s.m.material.dispose()
          forget(s.img)
        }
        standing = []
        const add = (img: Img, x: number, y: number, z: number, s: number, flip: boolean, order: number, lit: boolean) => standing.push({ m: stand(img, x, y, z, s, flip, order), img, lit })
        const roomy = half > 8
        if (roomy) {
          add(P.roofs(1), -half - 0.6, 0.4, -5, 1.15, true, 0, false)
          add(P.roofs(2), half + 0.6, 0.4, -5, 1.15, false, 0, false)
        }
        add(P.frame(half), 0, 0, 0.2, 1, false, 3, true)
        for (const [side, people] of [[-1, CROWD], [1, CROWD_RIGHT]] as const)
          for (const c of people) {
            if (!roomy && !c.small) continue
            add(c.make(), side * (half - (roomy ? c.in : 0.9)), roomy ? c.y : 1.85, c.z, c.s * (roomy ? 1 : 0.62), !!c.flip, 4 + c.z / 10, true)
          }
      }
      cut()
    },
    paint(list, mood, lean) {
      list.forEach((s, i) => {
        const m = leather(i)
        const u = m.material.uniforms
        m.visible = true
        u.uMap.value = textureOf(s.img)
        u.uPlace.value.set(s.m[0], s.m[2], s.m[4], s.m[1], s.m[3], s.m[5], 0, 0, 1)
        u.uBox.value.set(-s.img.ox, -s.img.oy, s.img.w, s.img.h)
        u.uSoft.value = 1.1 * s.far
        u.uDark.value = s.a * (1 - s.far) ** 1.15
      })
      for (let i = list.length; i < pool.length; i++) pool[i].visible = false
      renderer.setRenderTarget(shade)
      renderer.setClearColor("#ffffff", 1)
      renderer.clear()
      renderer.render(shadows, flat)

      look.uTime.value = mood.time
      look.uNight.value = mood.night
      look.uRed.value = mood.red
      look.uFlick.value = mood.flick
      look.uGlow.value.set(mood.glow[0], -mood.glow[1], mood.glow[2])
      for (const s of standing) if (s.lit) s.m.material.color.setRGB(mood.flick, mood.flick * (1 - 0.12 * mood.night - 0.2 * mood.red), mood.flick * (1 - 0.3 * mood.red))

      // The cloth fills the same place on the page wherever the eye is; what stands in front of it slides past.
      const [D, n] = [26, 1]
      const [ex, ey] = [lean.x * 2.2, 4 + lean.y * 1.4]
      camera.position.set(ex, ey, D)
      camera.projectionMatrix.makePerspective(((-size.wide / 2 - ex) * n) / D, ((size.wide / 2 - ex) * n) / D, ((-TOP - ey) * n) / D, ((-BOTTOM - ey) * n) / D, n, 60)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      renderer.setRenderTarget(null)
      renderer.setClearColor("#000000", 0)
      renderer.clear()
      renderer.render(scene, camera)
    },
    ease() {
      if (sharp <= 1) return false
      sharp = Math.max(1, sharp - 0.25)
      cut()
      return true
    },
    dispose() {
      for (const m of pool) m.material.dispose()
      for (const s of standing) s.m.material.dispose()
      for (const t of textures.values()) t.dispose()
      for (const x of bin) x.dispose()
      sheet.geometry.dispose()
      shade.dispose()
      renderer.dispose()
      // Give the WebGL context back at once: browsers allow only a few.
      renderer.forceContextLoss()
    },
  }
}

/* ------------------------------------------------------------------ without */

const draw2d = (p: CanvasRenderingContext2D, list: Shadow[], unit: number, x: number, y: number) => {
  for (const s of list) {
    p.setTransform(unit * s.m[0], unit * s.m[1], unit * s.m[2], unit * s.m[3], x + unit * s.m[4], y + unit * s.m[5])
    p.globalAlpha = s.a * (1 - s.far) ** 1.15
    p.drawImage(s.img.c, -s.img.ox, -s.img.oy, s.img.w, s.img.h)
  }
  p.globalAlpha = 1
}

function withoutWebGL(canvas: HTMLCanvasElement): Painter {
  const p = canvas.getContext("2d")
  if (!p) throw new Error("no canvas")
  const on = document.createElement("canvas")
  const q = on.getContext("2d")
  if (!q) throw new Error("no canvas")
  const at = { half: 0, unit: 1, w: 1, h: 1 }
  let dye: Img | null = null
  let poles: Img | null = null
  const mix = (a: number[], b: number[], t: number, k: number) => `rgb(${a.map((v, i) => Math.min(255, Math.round((v + (b[i] - v) * t) * k))).join(" ")})`
  return {
    fit(w, h, half, unit) {
      if (half !== at.half) {
        dye = P.cloth(half)
        poles = P.frame(half)
      }
      Object.assign(at, { half, unit, w, h })
      canvas.width = w
      canvas.height = h
      on.width = w
      on.height = h
    },
    paint(list, mood) {
      if (!dye || !poles) return
      const { w, h, unit, half } = at
      const [x, y] = [w / 2, -TOP * unit]
      const here = (img: Img): Shadow => ({ img, m: [1, 0, 0, 1, 0, 0], far: 0, a: 1 })
      q.setTransform(1, 0, 0, 1, 0, 0)
      q.globalCompositeOperation = "source-over"
      q.clearRect(0, 0, w, h)
      const lamp = q.createRadialGradient(x, y - 2.6 * unit, 0, x, y - 2.6 * unit, half * 1.05 * unit)
      const k = mood.flick
      const red = (c: number[]) => [c[0], c[1] * (1 - 0.46 * mood.red), c[2] * (1 - 0.52 * mood.red)]
      lamp.addColorStop(0, mix(red([255, 230, 168]), red([228, 186, 168]), mood.night, k))
      lamp.addColorStop(0.55, mix(red([240, 178, 98]), red([168, 100, 104]), mood.night, k))
      lamp.addColorStop(1, mix(red([190, 104, 46]), red([70, 28, 40]), mood.night, k))
      q.fillStyle = lamp
      q.fillRect(0, 0, w, h)
      q.globalCompositeOperation = "multiply"
      draw2d(q, list, unit, x, y)
      draw2d(q, [here(dye)], unit, x, y)
      q.globalCompositeOperation = "destination-in"
      draw2d(q, [here(dye)], unit, x, y)
      p.setTransform(1, 0, 0, 1, 0, 0)
      p.clearRect(0, 0, w, h)
      p.drawImage(on, 0, 0)
      draw2d(p, [here(poles)], unit, x, y)
    },
    ease: () => false,
    dispose() {},
  }
}

/* ------------------------------------------------------------------ the play */

const WIDEST = 12.4
const NARROWEST = 5.6

export async function createShadow(canvas: HTMLCanvasElement, opts: ShadowOptions): Promise<ShadowHandle> {
  // Some puppets carry words, so the type has to be there before they're cut.
  await Promise.all(
    [
      ["700 40px 'Anek Latin Variable'", "Ab9°"],
      ["700 40px Mukta", "आज Ab"],
    ].map(([font, text]) => document.fonts?.load(font, text).catch(() => [])),
  )
  let painter: Painter
  try {
    painter = withWebGL(canvas, opts.light)
  } catch {
    painter = withoutWebGL(canvas)
  }

  const cache = new Map<string, Img>()
  const get = (name: string, make: () => Img) => {
    let img = cache.get(name)
    if (!img) cache.set(name, (img = make()))
    return img
  }
  const built = new Map<number, ReturnType<(typeof SCENES)[number]["build"]>>()
  const play = (i: number) => {
    let s = built.get(i)
    if (!s) built.set(i, (s = SCENES[i].build(get)))
    return s
  }

  const cloth: Cloth = { half: NARROWEST, wide: 0 }
  const floor = node()
  let now: { i: number; t: number } = { i: 0, t: opts.still ? SCENES[0].still : 0 }
  let was: { i: number; t: number } | null = null
  let swap = 1
  let time = 0
  let auto = true
  let frozen = false
  let ended = false
  let seen = false
  let gone = false
  let raf = 0
  let last = 0
  let slow = 0
  const eye = { x: 0, y: 0 }
  const want = { x: 0, y: 0 }

  const fit = () => {
    const box = canvas.getBoundingClientRect()
    if (!box.width || !box.height) return false
    const unit = box.height / HIGH
    const half = Math.round(Math.max(NARROWEST, Math.min(WIDEST, box.width / unit / 2 - 0.86)) * 10) / 10
    if (half !== cloth.half || !floor.img) floor.img = P.ground(half + 0.12)
    cloth.half = half
    cloth.wide = Math.max(0, Math.min(1, (half - 6) / 5.4))
    painter.fit(Math.round(box.width), Math.round(box.height), half, unit)
    return true
  }

  const draw = () => {
    const list: Shadow[] = []
    const flip: Affine = [1, 0, 0, 1, 0, 0]
    const s = play(now.i)
    const mood = s.pose(now.t, cloth)
    // Puppets come up to the cloth from the lamp, and go back to it.
    const come = swap * swap * (3 - 2 * swap)
    let look = mood
    if (was && swap < 1) {
      const before = play(was.i)
      const m = before.pose(was.t, cloth)
      before.root.far = Math.min(1, come * 2)
      lay(before.root, flip, 0, 1, list)
      const k = (a: number, b: number) => a + (b - a) * come
      look = { night: k(m.night, mood.night), red: k(m.red, mood.red), glow: [mood.glow[0], mood.glow[1], mood.glow[2] * come] }
    }
    s.root.far = Math.max(0, 1 - Math.max(0, come * 2 - 1))
    if (swap >= 1) s.root.far = 0
    lay(s.root, flip, 0, 1, list)
    lay(floor, flip, 0, 1, list)
    const flick = opts.still ? 1 : 1 + 0.028 * Math.sin(time * 9.3) * Math.sin(time * 3.1) + 0.014 * Math.sin(time * 19)
    painter.paint(list, { ...look, time, flick }, eye)
    canvas.dataset.drawn = "true"
  }

  const loop = (at: number) => {
    raf = requestAnimationFrame(loop)
    const took = (at - last) / 1000
    const dt = Math.min(0.05, took)
    last = at
    time += dt
    now.t += dt
    swap = Math.min(1, swap + dt / (SWAP * 2))
    if (was) was.t += dt
    eye.x = THREE.MathUtils.damp(eye.x, want.x, 3, dt)
    const box = canvas.getBoundingClientRect()
    want.y = Math.max(-1, Math.min(1, (box.top + box.height / 2) / window.innerHeight - 0.5)) * -1.6
    eye.y = THREE.MathUtils.damp(eye.y, want.y, 5, dt)
    slow = THREE.MathUtils.damp(slow, took > 0.024 && took < 0.2 ? 1 : 0, 0.8, dt)
    if (slow > 0.7) slow = painter.ease() ? 0 : -1e6
    draw()
    if (!ended && now.t >= SCENES[now.i].len) {
      ended = true
      if (auto) opts.onEnd()
      else {
        frozen = true
        run()
      }
    }
  }
  const run = () => {
    const should = !gone && !opts.still && !frozen && seen
    if (should && !raf) {
      last = performance.now()
      raf = requestAnimationFrame(loop)
    } else if (!should) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }

  fit()
  draw()
  const onScreen = new IntersectionObserver(
    (entries) => {
      seen = entries[entries.length - 1].isIntersecting
      run()
    },
    { threshold: 0.3 },
  )
  onScreen.observe(canvas)
  const resized = new ResizeObserver(() => {
    if (fit()) draw()
  })
  resized.observe(canvas)
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") want.x = (e.clientX / window.innerWidth) * 2 - 1
  }
  if (!opts.still) window.addEventListener("pointermove", onMove, { passive: true })

  return {
    show(i) {
      was = i === now.i || opts.still ? null : now
      swap = was ? 0 : 1
      // While the last scene's puppets leave, this one waits.
      now = { i, t: opts.still ? SCENES[i].still : was ? -SWAP : 0 }
      ended = false
      frozen = false
      if (opts.still) draw()
      run()
    },
    setAuto(on) {
      auto = on
      if (!on) return
      frozen = false
      if (ended) opts.onEnd()
      run()
    },
    freeze() {
      auto = false
      frozen = true
      run()
    },
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      onScreen.disconnect()
      resized.disconnect()
      window.removeEventListener("pointermove", onMove)
      painter.dispose()
    },
  }
}

/* ------------------------------------------------------------------ the puppets waiting in the log */

/** One small puppet for each step, drawn as cut leather in the lamplight. */
export function drawWaiting(canvases: (HTMLCanvasElement | null)[]) {
  P.inHand(() => {
    const child = (parent: Node, img: Img, x = 0, y = 0, r = 0) => {
      const n = node(img, x, y)
      n.r = r
      parent.kids.push(n)
      return n
    }
    const person = (who: "meena" | "officer") => {
      const body = node(who === "meena" ? P.meena() : P.officer())
      const arm = child(body, P.upperArm(who), 0.02, -4.5, who === "meena" ? -0.5 : -0.2)
      const fore = child(arm, P.foreArm(who), 0, 1.3, -1.2)
      child(fore, P.phone(), 0.16, 1.5, Math.PI * 0.94)
      return body
    }
    const stairs = node()
    ;[2, 2.9, 1.3].forEach((h, i) => child(stairs, P.stair([2, 1, 3][i], 1.7, h), (i - 1) * 1.7, 0))
    const bird = node(P.bird())
    child(bird, P.wing(), 0.12, -0.16, -0.1)
    const trees = [node(P.moon()), node(P.homeSmall("H-12", P.DYE.crimson)), stairs, bird, person("meena"), person("officer"), node(P.bell())]
    canvases.forEach((c, i) => {
      const p = c?.getContext("2d")
      if (!c || !p) return
      const list: Shadow[] = []
      lay(trees[i], [1, 0, 0, 1, 0, 0], 0, 1, list)
      let [l, t, r, b] = [99, 99, -99, -99]
      for (const s of list)
        for (const [x, y] of [[-s.img.ox, -s.img.oy], [s.img.w - s.img.ox, -s.img.oy], [-s.img.ox, s.img.h - s.img.oy], [s.img.w - s.img.ox, s.img.h - s.img.oy]]) {
          const [X, Y] = [s.m[0] * x + s.m[2] * y + s.m[4], s.m[1] * x + s.m[3] * y + s.m[5]]
          l = Math.min(l, X)
          r = Math.max(r, X)
          t = Math.min(t, Y)
          b = Math.max(b, Y)
        }
      const scale = Math.min(c.width / (r - l), c.height / (b - t))
      p.clearRect(0, 0, c.width, c.height)
      draw2d(p, list, scale, c.width / 2 - ((l + r) / 2) * scale, c.height - b * scale)
      p.setTransform(1, 0, 0, 1, 0, 0)
      c.dataset.drawn = "true"
    })
  })
}
