// Ramdeen's night, told in seven scenes by the puppets in landing-puppets.ts. A scene's `build` puts its puppets on
// the cloth and returns a function that poses them at a time `t` (seconds into the scene), so the same code plays the
// story and draws a still picture of it. Pictures only: everything they show is also said in words beside the cloth.
import * as P from "./landing-puppets"
import type { Img } from "./landing-puppets"

/** A puppet, or a joint that other pieces hang from. */
export interface Node {
  x: number
  y: number
  r: number
  sx: number
  sy: number
  img: Img | null
  /** 0: pressed to the cloth, sharp. 1: held back by the lamp, so it's large, soft and gone. */
  far: number
  a: number
  on: boolean
  kids: Node[]
}
export interface Mood {
  /** 0 day, 1 night */
  night: number
  red: number
  /** A patch of extra light: x, y and strength. */
  glow: [number, number, number]
}
export interface Cloth {
  /** Half the cloth's width in units: about 6 on a phone, 12 on a laptop. */
  half: number
  /** The same, as 0 (phone) to 1 (laptop). */
  wide: number
}
export interface Scene {
  len: number
  /** The moment that says it best, for a still picture. */
  still: number
  build: (get: (name: string, make: () => Img) => Img) => { root: Node; pose: (t: number, c: Cloth) => Mood }
}

/* ------------------------------------------------------------------ time */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/** 0 before `a`, 1 after `b`, smoothly between. */
const span = (t: number, a: number, b: number) => {
  const x = clamp01((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const lerp = (a: number, b: number, x: number) => a + (b - a) * x
/** Swings and settles after a knock at `a`. */
const ring = (t: number, a: number, speed: number, fade: number) => (t < a ? 0 : Math.sin((t - a) * speed) * Math.exp(-(t - a) * fade))
const TURN = Math.PI * 2

/* ------------------------------------------------------------------ joints */

export const node = (img: Img | null = null, x = 0, y = 0): Node => ({ x, y, r: 0, sx: 1, sy: 1, img, far: 0, a: 1, on: true, kids: [] })
const put = (parent: Node, img: Img | null = null, x = 0, y = 0) => {
  const n = node(img, x, y)
  parent.kids.push(n)
  return n
}
const size = (n: Node, s: number) => {
  n.sx = Math.sign(n.sx || 1) * s
  n.sy = s
}

type Get = Parameters<Scene["build"]>[0]

/** Meena or the officer: a body, one working arm, and the rod that moves it. */
function person(get: Get, parent: Node, who: "meena" | "officer", holds: "phone" | "finger") {
  const at = put(parent)
  const body = put(at, get(who, who === "meena" ? P.meena : P.officer))
  const arm = put(body, get(`${who}-arm`, () => P.upperArm(who)), 0.02, -4.5)
  const fore = put(arm, get(`${who}-fore-${holds}`, () => P.foreArm(who, holds === "finger")), 0, 1.3)
  const hand = put(fore, null, 0.06, 1.42)
  if (holds === "phone") put(hand, get("phone", P.phone), 0.1, 0.12).r = Math.PI * 0.94
  const rod = put(hand, get("thread", P.thread))
  rod.sy = 8
  return {
    at,
    hand,
    /** `lift` 0: arm down. 1: held out in front. */
    pose(lift: number, steps: number, stir: number) {
      body.y = -0.14 * Math.abs(Math.sin(steps))
      body.r = 0.035 * Math.sin(steps) + 0.008 * Math.sin(stir)
      arm.r = lerp(0.08, -0.95, lift) + 0.1 * Math.sin(steps) * (1 - lift)
      fore.r = lerp(-0.3, -1.05, lift)
      rod.r = -(body.r + arm.r + fore.r) + 0.12
    },
  }
}
const bird = (get: Get, parent: Node) => {
  const at = put(parent)
  // It flies on a string, so nothing crosses what it carries.
  const string = put(at, get("thread", P.thread), 0.1, -0.42)
  string.sy = -14
  put(at, get("bird", P.bird))
  const wing = put(at, get("wing", P.wing), 0.12, -0.16)
  return {
    at,
    flap(t: number, rate = 11) {
      const f = Math.sin(t * rate)
      wing.sy = 0.35 + 0.75 * (0.5 + 0.5 * f)
      wing.r = -0.15 + 0.35 * f
      string.r = 0.04 * Math.sin(t * 2) - at.r
    },
  }
}
/** A plate let down on two strings. */
const hang = (get: Get, parent: Node, img: Img) => {
  const at = put(parent)
  const pull = img.w / 2 - 0.55
  for (const x of [-pull, pull]) {
    const s = put(at, get("thread", P.thread), x, 0.08)
    s.sy = -12
  }
  put(at, img)
  return {
    at,
    drop(t: number, when: number, x: number, y: number) {
      const down = span(t, when, when + 0.75)
      at.x = x
      at.y = lerp(-13, y, down) + 0.22 * ring(t, when + 0.72, 9, 3.4)
      at.r = 0.035 * ring(t, when + 0.6, 4.6, 1.1)
    },
  }
}
const flakes = (get: Get, parent: Node, n: number) => {
  const all = Array.from({ length: n }, (_, i) => ({ n: put(parent, get("flake", P.snowflake)), x: ((i * 0.618) % 1) * 2 - 1, v: 0.5 + ((i * 0.37) % 1) * 0.35, p: (i * 0.73) % 1, s: 0.7 + ((i * 0.51) % 1) * 0.7 }))
  return (t: number, c: Cloth, from: number) => {
    for (const f of all) {
      const y = f.p * 10 + (t - from) * f.v - 10
      f.n.on = t > from && y < 0 && y > -10
      f.n.x = f.x * c.half * 0.96 + Math.sin(t * 0.7 + f.p * 9) * 0.2
      f.n.y = y
      f.n.r = t * 0.4 + f.p * 6
      size(f.n, f.s)
      f.n.far = 0.04 + 0.1 * f.p
    }
  }
}
const NONE: [number, number, number] = [0, 0, 0]

/* ------------------------------------------------------------------ 1. check the forecast */

const forecast: Scene = {
  len: 9.5,
  still: 8,
  build(get) {
    const root = node()
    const sun = put(root, get("sun", P.sun))
    const moon = put(root, get("moon", P.moon))
    const snow = flakes(get, root, 16)
    const homes = [
      put(root, get("home-a", () => P.homeSmall(null, P.DYE.crimson))),
      put(root, get("home-b", () => P.homeSmall(null, P.DYE.indigo))),
      put(root, get("home-c", () => P.homeSmall(null, P.DYE.leaf))),
    ]
    const glass = put(root, get("thermometer", P.thermometer))
    const red = put(glass, get("mercury", P.mercury), -0.3, -1.42)
    put(glass, get("bulb", P.bulb), -0.3, -1.1)
    const five = hang(get, root, get("five", () => P.plate("5 °C", { size: 1.35 })))
    return {
      root,
      pose(t, c) {
        sun.x = lerp(1, -0.6, c.wide)
        sun.y = lerp(-5.6, 2.6, span(t, 0.2, 3.2))
        sun.r = t * 0.12
        moon.x = lerp(-2.7, -2.6, c.wide)
        moon.y = -6.4
        moon.r = 0.06 * Math.sin(t * 0.9)
        moon.far = 1 - span(t, 2.7, 4.2)
        homes.forEach((h, i) => {
          h.x = lerp([-4.4, -2.1, 0][i], -c.half * 0.8 + i * 2.95, c.wide)
          h.on = i < 2 || c.wide > 0.4
          size(h, lerp(0.68, [0.86, 0.72, 0.92][i], c.wide))
        })
        glass.x = lerp(4, c.half * 0.66, c.wide)
        size(glass, lerp(0.92, 1.06, c.wide))
        // 0 on its scale is at -1.9, and a degree is 0.192.
        const deg = lerp(17, 5, span(t, 2.2, 5.4)) + 0.25 * ring(t, 5.4, 9, 3)
        red.sy = 0.48 + deg * 0.192
        five.drop(t, 5.7, lerp(0.35, c.half * 0.22, c.wide), lerp(-5.2, -5.9, c.wide))
        snow(t, c, 3)
        return { night: span(t, 1.4, 4.6), red: 0, glow: [moon.x, moon.y, 0.5 * span(t, 3.4, 5)] }
      },
    }
  },
}

/* ------------------------------------------------------------------ 2. see who's at risk */

const risk: Scene = {
  len: 10.5,
  still: 8.6,
  build(get) {
    const root = node()
    const home = put(root)
    put(home, get("home-open", P.homeOpen))
    const cot = put(home, get("cot", P.cot), 0.5, 0)
    const him = put(cot, get("ramdeen-sitting", P.ramdeenSitting), -0.35, 0.28)
    const head = put(him, get("ramdeen-head", P.ramdeenHead), 0.42, -3.62)
    const front = put(home, get("home-front", () => P.homeFront("H-12")))
    const tags = ["75+", "Lives alone", "No warm bedding", "Not seen: 9 days"].map((w, i) => hang(get, root, get(`tag-${i}`, () => P.plate(w, { size: i ? 0.6 : 0.78 }))))
    return {
      root,
      pose(t, c) {
        size(home, lerp(0.69, 0.98, c.wide))
        front.far = span(t, 1.1, 2.3)
        cot.a = span(t, 1.2, 1.9)
        const cold = span(t, 2, 2.6)
        him.x = -0.35 + 0.022 * cold * Math.sin(t * 34)
        head.r = 0.16 + 0.03 * cold * Math.sin(t * 31) + 0.05 * Math.sin(t * 0.8)
        const far = Math.min(c.half - 2.3, 8.1)
        const at: [number, number][] = [
          [lerp(-3.9, -far, c.wide), lerp(-8, -7.1, c.wide)],
          [lerp(1.9, far, c.wide), lerp(-8, -7.1, c.wide)],
          [lerp(-2.5, -far, c.wide), lerp(-6.5, -4.3, c.wide)],
          [lerp(3, far, c.wide), lerp(-6.5, -4.3, c.wide)],
        ]
        tags.forEach((g, i) => g.drop(t, 3 + i * 1.15, ...at[i]))
        return { night: 1, red: 0, glow: [0.6 * home.sx, -2.2, 0.35 * span(t, 1.4, 2.6)] }
      },
    }
  },
}

/* ------------------------------------------------------------------ 3. put homes in order */

const order: Scene = {
  len: 10,
  still: 8,
  build(get) {
    const root = node()
    const HIGH = [3.5, 2.75, 2, 1.25]
    const steps = HIGH.map(() => put(root))
    // Sample homes from data/demo.ts, so the block view further down agrees: an urgent one, then by score.
    const homes = [
      put(root, get("h15", () => P.homeSmall("H-15", P.DYE.leaf))),
      put(root, get("h26", () => P.homeSmall("H-26", P.DYE.indigo))),
      put(root, get("h12", () => P.homeSmall("H-12", P.DYE.turmeric))),
      put(root, get("h07", () => P.homeSmall("H-07", P.DYE.crimson, true))),
    ]
    const score = hang(get, root, get("score", () => P.plate("12.7", { size: 0.9 })))
    // Where each home stands after each move: the urgent one goes first, then the next most at risk.
    const moves: [number, number[]][] = [
      [0, [0, 1, 2, 3]],
      [1.5, [1, 2, 3, 0]],
      [3.9, [2, 3, 1, 0]],
    ]
    return {
      root,
      pose(t, c) {
        const gap = lerp(2.78, 4.5, c.wide)
        const s = lerp(0.82, 1.06, c.wide)
        const x = (i: number) => (i - 1.5) * gap
        steps.forEach((n, i) => {
          n.x = x(i)
          n.img = get(`stair-${i}-${gap.toFixed(1)}`, () => P.stair(i + 1, gap, HIGH[i]))
        })
        homes.forEach((h, i) => {
          let place = moves[0][1][i]
          let hop = 0
          for (const [at, to] of moves.slice(1)) {
            const up = place > to[i]
            const go = span(t, at + (up ? 0 : 0.15), at + 1.35)
            hop += Math.sin(go * Math.PI) * (up ? 2.5 : to[i] === place ? 0 : 0.5)
            place = lerp(place, to[i], go)
          }
          const a = Math.floor(Math.min(place, 2.999))
          h.x = x(place)
          h.y = -lerp(HIGH[a], HIGH[a + 1], place - a) - hop
          h.far = Math.min(0.16, hop * 0.06)
          h.r = 0.03 * Math.sin(t * 1.3 + i)
          size(h, s)
        })
        const picked = span(t, 5.6, 6.4)
        score.drop(t, 5.9, x(1), lerp(-8.4, -8.5, c.wide))
        return { night: 1, red: 0, glow: [x(1), -4.4, 0.75 * picked] }
      },
    }
  },
}

/* ------------------------------------------------------------------ 4. send the list */

const send: Scene = {
  len: 10,
  still: 8.4,
  build(get) {
    const root = node()
    const clock = put(root)
    const line = put(clock, get("thread", P.thread), 0, -1.5)
    line.sy = -10
    put(clock, get("clock", P.clock))
    const hour = put(clock, get("hour", () => P.clockHand(0.7, 0.09)))
    const minute = put(clock, get("minute", () => P.clockHand(1.02, 0.065)))
    const meena = person(get, root, "meena", "phone")
    meena.at.sx = -1
    const list = put(root, get("message", P.message))
    const b = bird(get, root)
    return {
      root,
      pose(t, c) {
        clock.x = lerp(-3.9, -c.half * 0.66, c.wide)
        clock.y = lerp(-6.6, -5.8, c.wide)
        size(clock, lerp(0.95, 1.25, c.wide))
        const late = lerp(-0.42, 0, span(t, 0.3, 1.7))
        minute.r = late * TURN
        hour.r = Math.PI + (late * TURN) / 12
        clock.r = 0.07 * ring(t, 1.75, 15, 2.6)
        const mx = lerp(3.7, c.half * 0.62, c.wide)
        meena.at.x = mx
        meena.pose(span(t, 4.4, 5.6), 0, t * 1.1)
        // The bird brings the list across, sets it down by her, and flies on.
        const go = span(t, 1.9, 5)
        const off = span(t, 5.5, 7.6)
        const tx = mx - lerp(3.5, 5.6, c.wide)
        const from = clock.x + lerp(2.6, 3.4, c.wide)
        const y = lerp(clock.y + 1, -7.4, go) - Math.sin(go * Math.PI) * 0.9
        b.at.on = t > 1.7 && off < 1
        b.at.x = lerp(from, tx, go) + off * (c.half + 6)
        b.at.y = y - off * 2.2 + 0.12 * Math.sin(t * 5)
        b.at.r = -0.1 * Math.cos(go * Math.PI) - 0.16 * off
        b.at.far = 0.6 * (1 - span(t, 1.7, 2.4))
        b.flap(t)
        list.on = b.at.on || t > 5
        const down = span(t, 5.1, 5.9)
        list.x = lerp(from, tx, go)
        list.y = lerp(b.at.y + 0.5, lerp(-8.2, -7.5, c.wide), down)
        list.far = (1 - span(t, 1.7, 2.4)) * 0.6
        list.r = lerp(0.07 * Math.sin(t * 2.6), 0, down)
        size(list, lerp(0.72, lerp(0.95, 1.24, c.wide), down))
        return { night: 1, red: 0, glow: [list.x, list.y + 1.2, 0.5 * down] }
      },
    }
  },
}

/* ------------------------------------------------------------------ 5. visit */

const visit: Scene = {
  len: 12.5,
  still: 11,
  build(get) {
    const root = node()
    const sun = put(root, get("sun", P.sun))
    const home = put(root, get("home-big", () => P.homeSmall(null, P.DYE.crimson)))
    const cot = put(root, get("cot", P.cot))
    const him = put(cot, get("ramdeen-sitting", P.ramdeenSitting), 0.35, 0.28)
    him.sx = -1
    const head = put(him, get("ramdeen-head", P.ramdeenHead), 0.42, -3.62)
    const air = put(root, get("breath", P.breath))
    const meena = person(get, root, "meena", "phone")
    const count = hang(get, root, get("count", () => P.plate("26 a minute", { size: 0.78 })))
    const signs = ["Shivering", "Confusion"].map((w) => hang(get, root, get(w, () => P.plate(w, { size: 0.62, tick: true }))))
    const red = hang(get, root, get("red", () => P.plate("RED", { size: 1.15, sign: true, dye: "#7c0c14" })))
    return {
      root,
      pose(t, c) {
        const hx = lerp(3, c.half * 0.4, c.wide)
        sun.x = lerp(-4.2, -c.half * 0.74, c.wide)
        sun.y = -1.2 - 0.12 * t
        sun.r = t * 0.06
        sun.far = 0.16
        home.x = lerp(4.6, c.half * 0.72, c.wide)
        home.on = c.wide > 0.3
        size(home, 1.75)
        home.far = 0.13
        cot.x = hx
        size(cot, lerp(0.8, 1.05, c.wide))
        size(meena.at, lerp(0.84, 1, c.wide))
        const cold = 0.7
        him.x = 0.35 + 0.02 * cold * Math.sin(t * 34)
        head.r = 0.14 + 0.03 * cold * Math.sin(t * 31) + 0.06 * Math.sin(t * 0.7)
        const go = span(t, 0.2, 3.9)
        meena.at.x = lerp(-c.half - 2, hx - lerp(4.1, 5, c.wide), go)
        const walking = go > 0 && go < 1
        meena.pose(span(t, 4, 4.9), walking ? t * 5.4 : 0, t * 1.1)
        const breathing = span(t, 4.8, 5.2) * (1 - span(t, 8.6, 9.2))
        air.x = hx - 1.15
        air.y = lerp(-2.4, -2.9, c.wide)
        air.on = breathing > 0.02
        air.a = breathing * (0.35 + 0.65 * Math.max(0, Math.sin(t * 2.72)))
        air.sx = 0.75 + 0.25 * Math.sin(t * 2.72)
        const mid = lerp(0, -c.half * 0.08, c.wide)
        count.drop(t, 6, lerp(-2.4, mid - 5.6, c.wide), lerp(-8.5, -8.3, c.wide))
        signs[0].drop(t, 7.3, lerp(-3, mid, c.wide), lerp(-6.8, -8.3, c.wide))
        signs[1].drop(t, 8.1, lerp(1.1, mid + 4.3, c.wide), lerp(-6.8, -8.3, c.wide))
        red.drop(t, 9.3, lerp(3.1, c.half * 0.74, c.wide), lerp(-8.6, -8.5, c.wide))
        size(red.at, lerp(0.78, 1, c.wide))
        return { night: 0.12, red: span(t, 9.2, 10), glow: NONE }
      },
    }
  },
}

/* ------------------------------------------------------------------ 6. get a decision */

const decide: Scene = {
  len: 12,
  still: 5.66,
  build(get) {
    const root = node()
    const meena = person(get, root, "meena", "phone")
    const cho = person(get, root, "officer", "finger")
    cho.at.sx = -1
    const words = ["आज लाएँ", "घर पर देखभाल", "डॉक्टर को भेजें"]
    const picks = words.map((w, i) => hang(get, root, get(`pick-${i}`, () => P.plate(w, { size: 0.72, hindi: true, min: 4.4 }))))
    const lit = put(root, get("picked", () => P.plate(words[0], { size: 0.72, hindi: true, min: 4.4, dye: P.DYE.turmeric })))
    const card = put(root, get("case", () => P.plate("H-12", { size: 0.78, sign: true, dye: "#b3121c" })))
    const b = bird(get, root)
    return {
      root,
      pose(t, c) {
        const side = lerp(3.95, c.half * 0.62, c.wide)
        const s = lerp(0.84, 1.1, c.wide)
        meena.at.x = -side
        cho.at.x = side
        const back = span(t, 6.9, 9.4)
        meena.pose(Math.max(1 - span(t, 1.6, 2.4), span(t, 8.2, 9)) * 0.9, 0, t * 1.1)
        const tap = span(t, 4.7, 5.4) * (1 - span(t, 6.4, 7.2))
        cho.pose(0.35 + 0.65 * tap, 0, t * 1.2 + 1)
        cho.hand.x = 0.06
        // Over with the case, back with the answer.
        const over = span(t, 0.5, 2.9)
        const home = t > 5
        b.at.on = t < 3.9 || t > 6.3
        b.at.sx = home ? -1 : 1
        const high = -8.1
        b.at.x = home ? lerp(c.half + 2, 1.2, span(t, 6.3, 7)) - back * (side + 0.4) : lerp(-side + 1.2, side - lerp(2, 3.4, c.wide), over) + span(t, 3.1, 3.9) * (c.half + 3)
        b.at.y = high + 0.5 * Math.cos((home ? back : over) * TURN) + 0.12 * Math.sin(t * 5) - 4 * span(t, 9.5, 10.8)
        b.at.r = home ? 0.05 : -0.05
        b.flap(t)
        card.x = lerp(-side + 1.2, side - lerp(2, 3.4, c.wide), over)
        card.y = lerp(b.at.y + 0.55, -7, span(t, 2.9, 3.5))
        card.on = t < 6.6
        card.a = 1 - span(t, 4, 4.5)
        size(card, 0.8)
        const ys = [-7.3, -5.5, -3.7]
        picks.forEach((g, i) => {
          g.drop(t, 3 + (2 - i) * 0.4, 0, ys[i])
          size(g.at, s)
          g.at.far = i ? span(t, 5.7, 6.8) : 0
          g.at.on = i > 0 || t < 5.45
        })
        lit.on = t >= 5.45
        const beat = 1 + 0.07 * ring(t, 5.45, 12, 4)
        lit.x = lerp(0, -side + lerp(1.6, 3.4, c.wide), back)
        lit.y = lerp(ys[0], lerp(b.at.y + 0.6, -7.6, span(t, 9, 9.8)), span(t, 6.7, 7.1))
        size(lit, s * beat)
        return { night: 0, red: 0.75 * (1 - span(t, 4.9, 5.6)), glow: [lit.x, lit.y + 0.7, 0.9 * span(t, 5.4, 5.8)] }
      },
    }
  },
}

/* ------------------------------------------------------------------ 7. check back */

const recheck: Scene = {
  len: 12,
  still: 10.4,
  build(get) {
    const root = node()
    const sun = put(root, get("sun", P.sun))
    const moon = put(root, get("moon", P.moon))
    const home = put(root, get("home-big", () => P.homeSmall(null, P.DYE.crimson)))
    const him = put(root, get("ramdeen-standing", P.ramdeenStanding))
    him.sx = -1
    const head = put(him, get("ramdeen-head", P.ramdeenHead), 0.34, -4.2)
    const meena = person(get, root, "meena", "phone")
    const bell = put(root, get("bell", P.bell))
    const line = put(bell, get("thread", P.thread), 0, -0.1)
    line.sy = -10
    const hours = hang(get, root, get("hours", () => P.plate("48 hours", { size: 0.95 })))
    return {
      root,
      pose(t, c) {
        // Two days go over the roof.
        const day = lerp(0, 2, span(t, 0.3, 5.4))
        const a = (day - 0.09) * TURN
        const rx = lerp(4.6, c.half * 0.78, c.wide)
        for (const [n, o] of [[sun, 0], [moon, Math.PI]] as const) {
          n.x = Math.sin(a + o) * rx
          n.y = 1.4 - Math.cos(a + o) * 8.1
          n.r = 0.1 * Math.sin(a)
          n.far = 0.1
          n.a = 1 - span(n.y, -4.4, -2.6)
          size(n, lerp(0.76, 1, c.wide))
        }
        const dark = 0.5 - 0.5 * Math.cos(a)
        const hx = lerp(2.6, c.half * 0.36, c.wide)
        home.x = lerp(4.7, c.half * 0.7, c.wide)
        size(home, lerp(1.3, 1.85, c.wide))
        home.far = 0.12
        him.x = hx
        size(him, lerp(0.95, 1.08, c.wide))
        head.r = 0.1 + 0.03 * Math.sin(t * 0.9)
        const start = lerp(-4.2, -c.half * 0.72, c.wide)
        const go = span(t, 7.4, 10)
        meena.at.x = lerp(start, hx - lerp(3.4, 4.2, c.wide), go)
        const walking = go > 0 && go < 1
        meena.pose(0.9 * span(t, 5.9, 6.5) * (1 - span(t, 7.2, 7.8)) + 0.75 * span(t, 10, 10.6), walking ? t * 5.4 : 0, t * 1.1)
        const down = span(t, 5.5, 6.1) * (1 - span(t, 7.6, 8.4))
        bell.x = start + lerp(1.2, 1, c.wide)
        bell.y = lerp(-13, -8.2, down)
        bell.r = 0.42 * Math.sin(t * 13) * span(t, 6.1, 6.3) * (1 - span(t, 7.2, 7.8))
        hours.drop(t, 5.2, lerp(2, 0.6, c.wide), -8.5)
        return { night: clamp01(dark * 1.2 - 0.1), red: 0, glow: NONE }
      },
    }
  },
}

export const SCENES: Scene[] = [forecast, risk, order, send, visit, decide, recheck]
