// The headline's ice: "Knock first" as real 3D letters standing in the snow above the village. The
// outlines are Climate Crisis, a typeface drawn from melting Arctic ice (SIL Open Font License), kept
// as plain shapes, so the page never downloads the font and every browser draws the same letters.
import * as THREE from "three"
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js"
import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js"
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js"

import ICE from "./data/ice-letters.json"

export interface IceWord {
  count: number
  /** The letter under the pointer. */
  hit: (ray: THREE.Raycaster) => number | null
  hover: (letter: number | null) => void
  /** True while a letter is still coming apart. */
  busy: (letter: number, clock: number) => boolean
  /** Shatters a letter, and sends a light down to a home when there is one. */
  knock: (letter: number, clock: number, home: THREE.Vector3 | null, arrived: () => void) => void
  /** Breaks every letter, left to right. */
  gust: (clock: number) => void
  shiver: (on: boolean) => void
  layout: (stacked: boolean) => void
  /** Returns true while a letter is moving, so the shadows follow. */
  tick: (dt: number, clock: number) => boolean
  dispose: () => void
}

interface Letter {
  group: THREE.Group
  target: THREE.Mesh
  line: number
  width: number
  knockedAt: number
  rippleAt: number
  snowAt: number
  lean: number
  burst: { value: number }
  glow: { value: number }
}

const LINES = ["Knock", "first"]
const HEIGHT = 10.4
const GAP = 0.8
const SPACE = 4
const SHELF = 0.9
const REST_GLOW = 0.1
const GLYPHS = ICE.glyphs as Record<string, { ha: number; x_min: number; x_max: number; y_max: number; o: string }>
const SIZE = (HEIGHT * ICE.resolution) / Math.max(...Object.values(GLYPHS).map((g) => g.y_max))

const ease = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1)

/** Ice: pale and glassy, bright at its edges, snow on whatever faces up. Each triangle can fly off as a shard. */
function iceMaterial(burst: { value: number }, glow: { value: number }) {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#8fd0f5",
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: 0.9,
    flatShading: true,
    side: THREE.DoubleSide,
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBurst: burst, uGlow: glow })
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aCentre;
        attribute vec4 aThrow;
        uniform float uBurst;
        varying vec3 vAt;
        varying vec3 vUp;
        mat3 turn(vec3 a, float t) {
          float c = cos(t), s = sin(t), k = 1. - c;
          return mat3(k*a.x*a.x+c, k*a.x*a.y+s*a.z, k*a.x*a.z-s*a.y, k*a.x*a.y-s*a.z, k*a.y*a.y+c, k*a.y*a.z+s*a.x, k*a.x*a.z+s*a.y, k*a.y*a.z-s*a.x, k*a.z*a.z+c);
        }`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vUp = objectNormal;
        mat3 shardTurn = turn(normalize(aThrow.xyz + .001), uBurst * aThrow.w * 5.);
        objectNormal = shardTurn * objectNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vAt = position;
        transformed = aCentre + shardTurn * (position - aCentre) * (1. - uBurst * .25) + aThrow.xyz * uBurst * (7. + aThrow.w * 9.);
        transformed.y += uBurst * (1.6 - uBurst) * 5. * aThrow.w;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uGlow;\nvarying vec3 vAt;\nvarying vec3 vUp;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .82, .97), smoothstep(.35, .62, normalize(vUp).y) * .9);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.2);
        totalEmissiveRadiance += vec3(.28, .72, 1.) * rim * .85;
        totalEmissiveRadiance += vec3(.05, .2, .42) * (.5 + .5 * sin(vAt.y * .9 + vAt.x * .7)) * .5;
        totalEmissiveRadiance += diffuseColor.rgb * uGlow;`,
      )
  }
  m.customProgramCacheKey = () => "ice"
  return m
}

/** One letter, cut into small triangles that each know their own centre and where they'd fly. */
function iceGeometry(char: string, font: Font) {
  const g = GLYPHS[char]
  const solid = new TextGeometry(char, {
    font,
    size: SIZE,
    depth: 3,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.5,
    bevelSize: 0.4,
    bevelOffset: -0.4,
    bevelSegments: 2,
  })
  const width = ((g.x_max - g.x_min) / ICE.resolution) * SIZE
  solid.translate(-(g.x_min / ICE.resolution) * SIZE - width / 2, 0, 0)
  const cut = new TessellateModifier(1.5, 5).modify(solid.index ? solid.toNonIndexed() : solid)
  const p = cut.attributes.position
  const centre = new Float32Array(p.count * 3)
  const fling = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i += 3) {
    const mid = [0, 1, 2].map((axis) => (p.getComponent(i, axis) + p.getComponent(i + 1, axis) + p.getComponent(i + 2, axis)) / 3)
    const way = [Math.random() - 0.5, Math.random() * 0.9 - 0.15, Math.random() * 0.9 + 0.05, Math.random()]
    for (let k = 0; k < 3; k++) {
      centre.set(mid, (i + k) * 3)
      fling.set(way, (i + k) * 4)
    }
  }
  cut.setAttribute("aCentre", new THREE.BufferAttribute(centre, 3))
  cut.setAttribute("aThrow", new THREE.BufferAttribute(fling, 4))
  cut.computeVertexNormals()
  solid.dispose()
  return { geometry: cut, width }
}

export function createIceWord(stage: {
  scene: THREE.Scene
  glow: THREE.Texture
  still: boolean
  light: boolean
  at: THREE.Vector3
}): IceWord {
  const bin: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    bin.push(x)
    return x
  }
  const font = new Font(ICE as unknown as FontData)
  const root = new THREE.Group()
  root.position.copy(stage.at)

  const unseen = keep(new THREE.MeshBasicMaterial({ visible: false }))
  const letters: Letter[] = LINES.flatMap((text, line) =>
    [...text].map((char) => {
      const burst = { value: 0 }
      const glow = { value: REST_GLOW }
      const { geometry, width } = iceGeometry(char, font)
      const group = new THREE.Group()
      const ice = new THREE.Mesh(keep(geometry), keep(iceMaterial(burst, glow)))
      ice.castShadow = ice.receiveShadow = true
      const target = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 0.4, HEIGHT + 1, 5)), unseen)
      target.position.y = HEIGHT / 2
      group.add(ice, target)
      root.add(group)
      return { group, target, line, width, knockedAt: -Infinity, rippleAt: -Infinity, snowAt: Infinity, lean: 0, burst, glow }
    }),
  )
  // On a narrow screen the top line stands on a snowy shelf.
  const shelf = new THREE.Mesh(
    keep(new THREE.BoxGeometry(1, SHELF, 4.4)),
    keep(new THREE.MeshStandardMaterial({ color: "#c6d4ec", roughness: 1, flatShading: true })),
  )
  shelf.castShadow = shelf.receiveShadow = true
  root.add(shelf)

  // Cold lamps at their feet, so the night doesn't swallow them.
  const lamps = (stage.light ? [-0.34, 0, 0.34] : [-0.42, -0.21, 0, 0.21, 0.42]).map((k) => {
    const lamp = new THREE.PointLight("#8fd8ff", stage.light ? 230 : 150, 34, 1.5)
    root.add(lamp)
    return { lamp, k }
  })
  const front = new THREE.DirectionalLight("#bfe6ff", 0.3)
  front.position.set(6, 20, 60)
  front.target = root
  root.add(front)

  /* Snow knocked off a letter, and the light that runs from it to a home. */
  const FLAKES = 420
  const at = new Float32Array(FLAKES * 3).fill(-999)
  const speed = new Float32Array(FLAKES * 3)
  const flakeGeometry = keep(new THREE.BufferGeometry())
  flakeGeometry.setAttribute("position", new THREE.BufferAttribute(at, 3))
  const flakes = new THREE.Points(
    flakeGeometry,
    keep(new THREE.PointsMaterial({ map: stage.glow, color: "#eaf3ff", size: 1.5, transparent: true, opacity: 0.85, depthWrite: false })),
  )
  flakes.frustumCulled = false
  const spark = new THREE.Sprite(
    keep(
      new THREE.SpriteMaterial({ map: stage.glow, color: "#ffc56b", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    ),
  )
  spark.visible = false
  const sparkLight = new THREE.PointLight("#ffb455", 0, 18, 1.6)
  stage.scene.add(root, flakes, spark, sparkLight)

  let nextFlake = 0
  let over: number | null = null
  let run: { from: THREE.Vector3; to: THREE.Vector3; startAt: number; arrived: () => void } | null = null
  let rise = [0, 0]
  let cold = false
  let chill = 0

  const throwSnow = (l: Letter) => {
    const from = l.group.getWorldPosition(new THREE.Vector3())
    for (let i = 0; i < 46; i++) {
      const j = (nextFlake++ % FLAKES) * 3
      at.set(
        [
          from.x + (Math.random() - 0.5) * l.width * root.scale.x * 1.2,
          from.y + HEIGHT * root.scale.x + Math.random() * 1.5,
          from.z + 1 + Math.random() * 3,
        ],
        j,
      )
      speed.set([(Math.random() - 0.5) * 9, Math.random() * 6, Math.random() * 7], j)
    }
  }

  return {
    count: letters.length,
    hit(ray) {
      const found = ray.intersectObjects(letters.map((l) => l.target))[0]
      const i = found ? letters.findIndex((l) => l.target === found.object) : -1
      return i < 0 ? null : i
    },
    hover(letter) {
      over = letter
    },
    busy: (letter, clock) => clock - letters[letter].knockedAt < 900,
    knock(letter, clock, home, arrived) {
      const l = letters[letter]
      if (stage.still) {
        // Less motion asked for: the letter lights up and its home is labelled, and nothing flies.
        letters.forEach((x) => (x.glow.value = x === l ? 0.5 : REST_GLOW))
        return
      }
      l.knockedAt = clock
      letters.forEach((x, i) => (x.rippleAt = i === letter ? -Infinity : clock + Math.abs(i - letter) * 90))
      throwSnow(l)
      const from = l.group.getWorldPosition(new THREE.Vector3())
      from.y += HEIGHT * root.scale.x * 0.5
      from.z += 3
      run = home && { from, to: home, startAt: clock + 1000, arrived }
    },
    gust(clock) {
      if (stage.still) {
        letters.forEach((l) => (l.glow.value = 0.4))
        return
      }
      letters.forEach((l, i) => {
        l.knockedAt = l.snowAt = clock + i * 75
        l.rippleAt = -Infinity
      })
    },
    shiver(on) {
      cold = on
    },
    layout(stacked) {
      const widths = LINES.map((_, line) => letters.filter((l) => l.line === line).reduce((w, l) => w + l.width + GAP, -GAP))
      const full = stacked ? Math.max(...widths) : widths[0] + SPACE + GAP + widths[1]
      let x = -full / 2
      let line = 0
      for (const l of letters) {
        if (stacked && (l.line !== line || l === letters[0])) x = -widths[l.line] / 2
        else if (l.line !== line) x += SPACE
        line = l.line
        l.group.position.x = x + l.width / 2
        x += l.width + GAP
      }
      rise = [stacked ? HEIGHT + SHELF : 0, 0]
      for (const l of letters) l.group.position.y = rise[l.line]
      root.scale.setScalar(Math.min(1.12, (stacked ? 46 : 80) / full))
      shelf.visible = stacked
      shelf.scale.x = widths[0] + 1.5
      shelf.position.set(0, HEIGHT + SHELF / 2, 1.5)
      for (const { lamp, k } of lamps) lamp.position.set(k * full, 7, 14)
    },
    tick(dt, clock) {
      if (stage.still) return false
      let moving = false
      chill += ((cold ? 1 : 0) - chill) * Math.min(1, dt * 0.01)
      letters.forEach((l, i) => {
        const since = (clock - l.knockedAt) / 1000
        const ripple = (clock - l.rippleAt) / 1000
        const shake = ripple > 0 && ripple < 1.4 ? Math.sin(ripple * 7) * Math.exp(-ripple * 3) : 0
        moving ||= since < 4.8 || (ripple > 0 && ripple < 1.5)
        l.lean += ((i === over ? 1 : 0) - l.lean) * Math.min(1, dt * 0.012)
        l.glow.value = REST_GLOW + l.lean * 0.22 + chill * 0.12
        if (clock >= l.snowAt) {
          throwSnow(l)
          l.snowAt = Infinity
        }
        l.group.position.y = rise[l.line] + l.lean * 0.7 + Math.max(0, shake) * 1.6
        l.group.rotation.z = shake * 0.06 + Math.sin(clock * 0.055 + i * 2) * 0.012 * chill
        // Apart in half a second, then it freezes back together.
        l.burst.value = since < 4.6 ? ease(since / 0.45) * (1 - ease((since - 2.7) / 1.7)) : 0
      })
      if (dt > 0) {
        for (let i = 0; i < at.length; i += 3) {
          if (at[i + 1] < -900) continue
          speed[i + 1] -= dt * 0.011
          for (let axis = 0; axis < 3; axis++) at[i + axis] += speed[i + axis] * dt * 0.001
          if (at[i + 1] < stage.at.y - 2) at[i + 1] = -999
        }
        flakeGeometry.attributes.position.needsUpdate = true
      }
      const t = run ? (clock - run.startAt) / 1300 : -1
      spark.visible = t > 0 && t < 1
      sparkLight.intensity = spark.visible ? 160 : 0
      if (run && spark.visible) {
        const k = ease(t)
        spark.position.lerpVectors(run.from, run.to, k)
        spark.position.y += Math.sin(k * Math.PI) * 7
        spark.scale.setScalar(6 + Math.sin(clock * 0.03) * 1.2)
        sparkLight.position.copy(spark.position)
      } else if (run && t >= 1) {
        run.arrived()
        run = null
      }
      return moving
    },
    dispose() {
      stage.scene.remove(root, flakes, spark, sparkLight)
      for (const b of bin) b.dispose()
    },
  }
}
