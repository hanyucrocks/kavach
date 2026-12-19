// The leather puppets of the fourth screen's shadow play, drawn in code, so there are no pictures to credit.
// They borrow from Indian leather puppetry: figures in profile with one long eye, dyed see-through leather,
// dark outlines, and patterns punched as holes that let the lamp through.
//
// Units: the cloth is 10 high. y runs down the page and 0 is the ground, so a head is at about -5.
// A puppet is drawn on white, because the lamplight on the cloth is multiplied by it: white is open air.

export interface Img {
  c: HTMLCanvasElement
  /** Where its pin is, from its top left corner, and its size: all in units. */
  ox: number
  oy: number
  w: number
  h: number
}
type Pen = CanvasRenderingContext2D

/** Pixels in a unit. */
export const PX = 80
/** Empty leather round the edge, so a blurred puppet isn't cut off. */
const PAD = 0.12

const INK = "#1d0c07"
const LIGHT = "#fffaf0"
const D = {
  crimson: "#c8232b",
  rose: "#dd4a63",
  turmeric: "#ffbe3a",
  leaf: "#4f9d4c",
  indigo: "#4a74cc",
  skin: "#bd7541",
  cream: "#ffe9bb",
  earth: "#8f4a24",
}
const LATIN = "'Anek Latin Variable', sans-serif"
const HINDI = "Mukta, sans-serif"

/* ------------------------------------------------------------------ the knife and the punch */

let bare = false
/** The same leather off the cloth: cut out, on nothing, as it looks in the hand. */
export const inHand = <T>(make: () => T): T => {
  bare = true
  try {
    return make()
  } finally {
    bare = false
  }
}

/** A piece of leather from (left, top) to (right, bottom), with its pin at 0, 0. */
function piece(left: number, top: number, right: number, bottom: number, draw: (p: Pen) => void, ground: string | null = "#ffffff"): Img {
  const [x, y, w, h] = [left - PAD, top - PAD, right - left + PAD * 2, bottom - top + PAD * 2]
  const c = document.createElement("canvas")
  c.width = Math.ceil(w * PX)
  c.height = Math.ceil(h * PX)
  const p = c.getContext("2d")
  if (p) {
    if (ground && !bare) {
      p.fillStyle = ground
      p.fillRect(0, 0, c.width, c.height)
    }
    p.scale(PX, PX)
    p.translate(-x, -y)
    p.lineJoin = p.lineCap = "round"
    draw(p)
  }
  return { c, ox: -x, oy: -y, w: c.width / PX, h: c.height / PX }
}
const cut = (p: Pen, d: string, fill: string, line = 0.08) => {
  const path = new Path2D(d)
  p.fillStyle = fill
  p.fill(path)
  if (!line) return
  p.strokeStyle = INK
  p.lineWidth = line
  p.stroke(path)
}
const score = (p: Pen, d: string, width = 0.05, color = INK) => {
  p.strokeStyle = color
  p.lineWidth = width
  p.stroke(new Path2D(d))
}
const dot = (p: Pen, x: number, y: number, r: number, fill = LIGHT) => {
  p.fillStyle = fill
  p.beginPath()
  p.arc(x, y, r, 0, 7)
  p.fill()
}
/** A row of punched holes. */
const punch = (p: Pen, x1: number, y1: number, x2: number, y2: number, n: number, r = 0.035, fill = LIGHT) => {
  for (let i = 0; i < n; i++) dot(p, x1 + ((x2 - x1) * i) / Math.max(1, n - 1), y1 + ((y2 - y1) * i) / Math.max(1, n - 1), r, fill)
}
const flower = (p: Pen, x: number, y: number, r: number, n = 6, fill = LIGHT, heart = true) => {
  p.fillStyle = fill
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    p.beginPath()
    p.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.36, r * 0.17, a, 0, 7)
    p.fill()
  }
  if (heart) dot(p, x, y, r * 0.17, fill)
}
const word = (p: Pen, text: string, x: number, y: number, size: number, color: string, font = LATIN, align: CanvasTextAlign = "center") => {
  // Canvas type is set in whole pixels, so it's drawn large and scaled down.
  p.save()
  p.translate(x, y)
  p.scale(size / 100, size / 100)
  p.font = `700 100px ${font}`
  p.fillStyle = color
  p.textAlign = align
  p.textBaseline = "alphabetic"
  p.fillText(text, 0, 34)
  p.restore()
}
let ruler: Pen | null = null
const widthOf = (text: string, size: number, font = LATIN) => {
  ruler ??= document.createElement("canvas").getContext("2d")
  if (!ruler) return text.length * size * 0.5
  ruler.font = `700 100px ${font}`
  return (ruler.measureText(text).width * size) / 100
}

/* ------------------------------------------------------------------ people */

/** A head in profile, looking right, from the foot of its neck. */
function head(p: Pen, x: number, y: number, s: number, o: { old?: boolean; brow?: string } = {}) {
  p.save()
  p.translate(x, y)
  p.scale(s, s)
  cut(p, "M-.22 .05L-.2-.34C-.5-.55-.5-1.15-.1-1.3C.16-1.38.36-1.28.4-1.08L.43-.92L.68-.64C.68-.57.56-.56.49-.55L.57-.45L.49-.39L.54-.3C.5-.18.4-.12.27-.13L.17-.14L.2 .05Z", D.skin)
  cut(p, "M-.1-.85Q.14-1.08.43-.87Q.14-.7-.1-.85Z", LIGHT, 0.05)
  dot(p, 0.19, -0.87, 0.085, INK)
  score(p, o.old ? "M-.08-1.04Q.16-1.14.4-1.02" : "M-.1-1.05Q.14-1.22.4-1.07", o.old ? 0.1 : 0.06, o.brow ?? INK)
  score(p, "M.38-.44L.52-.45", 0.05, "#7c1a1a")
  p.restore()
}

export const meena = () =>
  piece(-1.6, -6.4, 1.35, 0.02, (p) => {
    // Her sari, with its end over her head and down her back
    cut(p, "M-.3-6C-.95-5.9-.98-5.1-1.02-4.4C-1.08-3.4-1.35-2.2-1.5-1.5L-.4-1.9L-.1-4.6Z", D.crimson)
    cut(p, "M-.58-3.35C-.95-2.3-1.2-1-1.28 0L1.12 0C1.06-1.1.82-2.4.52-3.35Z", D.crimson)
    cut(p, "M-.52-3.3C-.72-4-.68-4.55-.36-4.82L.3-4.82C.62-4.5.64-3.9.52-3.3Z", D.leaf)
    cut(p, "M.5-3.3C.1-3.5-.4-4-.5-4.75L-.2-4.86C0-4.3.4-3.8.62-3.7Z", D.crimson, 0.06)
    cut(p, "M-1.25-.5L1.08-.5L1.12 0L-1.28 0Z", D.turmeric)
    punch(p, -1.08, -0.25, 0.95, -0.25, 9, 0.075, D.crimson)
    for (const [a, b] of [[-0.2, -0.55], [0.12, -0.05], [0.36, 0.45]]) score(p, `M${a}-3.2Q${(a + b) / 2 - 0.1}-1.8 ${b}-.55`, 0.035)
    for (const [x, y] of [[-0.75, -1.1], [-0.28, -1.5], [0.2, -1.1], [0.66, -1.5], [-0.55, -2.1], [0.36, -2.2], [0.02, -2.75]]) flower(p, x, y, 0.15)
    head(p, 0.02, -4.74, 0.98)
    dot(p, 0.37, -5.86, 0.055, D.crimson)
    cut(p, "M.42-6.02C.1-6.42-.6-6.36-.78-5.8C-.95-5.2-.82-4.9-.9-4.35L-.3-4.5C-.36-5-.42-5.5-.16-5.8C0-5.98.2-6 .42-6.02Z", D.crimson)
    score(p, "M.36-6.02C.2-5.96 0-5.95-.12-5.78C-.36-5.46-.3-5-.25-4.6", 0.09, D.turmeric)
    punch(p, -0.5, -6, -0.74, -4.7, 6, 0.04)
    dot(p, -0.16, -5.12, 0.1, D.turmeric)
    dot(p, -0.16, -5.12, 0.04)
    // Her bag
    score(p, "M-.42-4.7C0-4 .2-3.5.18-3", 0.11)
    cut(p, "M-.38-3.05L.78-3.05L.74-2.1Q.2-1.98-.34-2.1Z", D.indigo)
    cut(p, "M-.4-3.08L.8-3.08L.72-2.72Q.2-2.6-.32-2.72Z", D.turmeric, 0.06)
    p.fillStyle = LIGHT
    p.fillRect(0.15, -2.56, 0.1, 0.36)
    p.fillRect(0.02, -2.43, 0.36, 0.1)
  })

export const officer = () =>
  piece(-1.4, -6.4, 1.3, 0.02, (p) => {
    cut(p, "M-.6-2.6C-.85-1.8-1.05-.8-1.1 0L1 0C.95-.9.8-1.9.6-2.6Z", D.leaf)
    cut(p, "M-1.08-.42L.97-.42L1 0L-1.1 0Z", D.turmeric)
    punch(p, -0.92, -0.21, 0.84, -0.21, 8, 0.065, D.leaf)
    for (const [x, y] of [[-0.6, -0.9], [-0.1, -1.2], [0.42, -0.9]]) flower(p, x, y, 0.14)
    // Her white coat
    cut(p, "M-.62-4.5C-.95-3.4-.98-2.4-1.02-1.5L.94-1.5C.92-2.5.84-3.6.58-4.5L.26-4.86L-.34-4.86Z", D.cream)
    cut(p, "M.1-4.8L.28-3.4L.5-4.55L.28-4.86Z", D.leaf, 0.05)
    score(p, "M.28-3.4L.34-1.55", 0.05)
    punch(p, 0.2, -3, 0.24, -1.9, 4, 0.04, INK)
    score(p, "M-.72-2.5L-.1-2.5L-.12-2", 0.045)
    head(p, 0, -4.74, 0.98)
    dot(p, 0.35, -5.86, 0.05, D.crimson)
    cut(p, "M.4-5.95C.3-6.3-.2-6.36-.48-6.05C-.7-5.7-.62-5.3-.4-5.05C-.28-5.25-.2-5.6.04-5.78C.16-5.86.28-5.9.4-5.95Z", INK, 0.04)
    dot(p, -0.76, -5.5, 0.34, INK)
    flower(p, -0.76, -5.5, 0.24, 7, D.turmeric)
    // Glasses
    score(p, "M.02-5.6L-.3-5.62", 0.045)
    p.strokeStyle = INK
    p.lineWidth = 0.055
    p.beginPath()
    p.arc(0.22, -5.58, 0.21, 0, 7)
    p.stroke()
    // Stethoscope
    score(p, "M-.3-4.7C-.36-3.9-.1-3.6.02-3.5C.2-3.4.3-3.75.34-4.6", 0.075)
    score(p, "M.02-3.5L.02-3.1", 0.075)
    dot(p, 0.02, -3.02, 0.13, INK)
    dot(p, 0.02, -3.02, 0.06)
  })

/** An arm from the shoulder to the elbow, hanging down. */
export const upperArm = (who: "meena" | "officer") =>
  piece(-0.28, -0.25, 0.28, 1.5, (p) => {
    cut(p, "M-.21-.05C-.2-.28.2-.28.21-.05L.16 1.32C.1 1.46-.1 1.46-.16 1.32Z", who === "meena" ? D.skin : D.cream)
    if (who === "meena") {
      cut(p, "M-.23-.08C-.2-.3.2-.3.23-.08L.2.62L-.2.62Z", D.leaf)
      punch(p, -0.1, 0.5, 0.1, 0.5, 3, 0.035, D.turmeric)
    }
  })
/** From the elbow to the fingers. */
export const foreArm = (who: "meena" | "officer", point = false) =>
  piece(-0.26, -0.18, 0.4, 1.9, (p) => {
    cut(p, "M-.15-.02C-.14-.18.14-.18.15-.02L.1 1.12L-.1 1.12Z", who === "meena" ? D.skin : D.cream)
    if (who === "officer") cut(p, "M-.1.9L.1.9L.1 1.15L-.1 1.15Z", D.skin, 0.05)
    cut(p, point ? "M-.12 1.08C-.2 1.3-.16 1.5-.02 1.52L.04 1.82C.08 1.9.18 1.88.17 1.78L.15 1.42C.2 1.3.16 1.14.1 1.08Z" : "M-.12 1.08C-.2 1.35-.1 1.6.04 1.62C.2 1.6.24 1.4.2 1.26L.1 1.08Z", D.skin, 0.06)
    if (who === "meena") for (const y of [0.86, 0.95, 1.04]) score(p, `M-.12 ${y}L.12 ${y}`, 0.05, y === 0.95 ? D.turmeric : D.crimson)
  })

const turban = (p: Pen, x: number, y: number, s: number) => {
  p.save()
  p.translate(x, y)
  p.scale(s, s)
  cut(p, "M-.52.2C-.8-.1-.72-.62-.2-.72C.3-.82.62-.5.52-.1C.4.08.1 0-.1.08C-.28.16-.4.26-.52.2Z", D.turmeric)
  score(p, "M-.6.02C-.3-.1.1-.5.5-.28M-.62-.28C-.3-.3 0-.56.3-.7M-.4.16C0-.1.3-.12.5-.12", 0.05)
  cut(p, "M-.5.14C-.72.34-.74.66-.62.92L-.42.86C-.48.6-.42.36-.3.16Z", D.turmeric, 0.06)
  punch(p, -0.6, 0.5, -0.54, 0.76, 3, 0.035)
  p.restore()
}
/** His head on its own, so it can shake. */
export const ramdeenHead = () =>
  piece(-0.95, -1.95, 0.85, 0.2, (p) => {
    head(p, 0, 0, 1, { old: true, brow: LIGHT })
    score(p, "M-.08-1.04Q.16-1.14.4-1.02", 0.03)
    cut(p, "M.5-.56C.3-.6.08-.5.02-.3C.2-.36.34-.34.44-.42C.5-.36.6-.36.66-.28C.68-.44.6-.54.5-.56Z", LIGHT, 0.04)
    score(p, "M.02-.7L.1-.64M-.04-.78L.02-.76M-.3-.5L-.2-.42", 0.03)
    turban(p, -0.02, -1.16, 1)
  })
export const ramdeenSitting = () =>
  piece(-1.2, -3.95, 1.95, 0.02, (p) => {
    // Legs in a dhoti, then a thin shawl pulled tight
    cut(p, "M-.6-1.95L1.1-2.1C1.6-2.1 1.8-1.8 1.74-1.4L1.58-.4L1.05-.4L1.06-1.2L-.5-1.3Z", D.cream)
    score(p, "M.2-1.9Q.9-1.8 1.3-1.3M.5-2Q1.2-1.9 1.5-1.1M1.2-.9L1.6-.9", 0.035)
    cut(p, "M1.08-.42L1.54-.42L1.6-.16L1.9-.04L1.86 0L1.04 0Z", D.skin, 0.06)
    cut(p, "M-.8-1.3C-1.15-2.4-.86-3.5-.1-3.8C.5-3.95.98-3.5 1.12-2.8C1.22-2.3 1.1-1.75.9-1.5C.3-1.15-.4-1.15-.8-1.3Z", D.indigo)
    score(p, "M-.5-3.5C.1-3 .6-2.4.9-1.55M-.2-3.75C.4-3.3.85-2.8 1.08-2.2", 0.05, INK)
    punch(p, -0.72, -2.9, 0.5, -1.5, 8, 0.05)
    punch(p, -0.86, -2.3, 0.05, -1.42, 6, 0.04, D.turmeric)
    cut(p, "M.5-2.5C.7-2.75 1.05-2.7 1.12-2.5C1.1-2.3.8-2.2.6-2.28Z", D.skin, 0.055)
    for (let i = 0; i < 9; i++) score(p, `M${-0.78 + i * 0.19}-1.28l-.02 .2`, 0.045)
  })
export const ramdeenStanding = () =>
  piece(-1.15, -4.7, 1.6, 0.02, (p) => {
    cut(p, "M-.62-2.3L.62-2.3L.6-.4L.16-.4L.04-1.6L-.16-.4L-.6-.4Z", D.cream)
    score(p, "M-.3-2.2L-.38-.6M.3-2.2L.4-.6", 0.035)
    cut(p, "M-.58-.42L-.18-.42L-.14-.14L.08-.02L.06 0L-.6 0ZM.18-.42L.58-.42L.62-.14L.84-.02L.82 0L.16 0Z", D.skin, 0.06)
    cut(p, "M-.85-1.5C-1.1-2.8-.8-4-.1-4.4C.5-4.6.9-4.1.98-3.4C1.06-2.6.9-1.9.76-1.5C.2-1.25-.4-1.3-.85-1.5Z", D.indigo)
    score(p, "M-.5-4.1C.1-3.6.5-2.6.72-1.55M-.2-4.35C.35-4 .75-3.2.9-2.5", 0.05)
    punch(p, -0.74, -3.5, 0.4, -1.65, 9, 0.05)
    for (let i = 0; i < 8; i++) score(p, `M${-0.78 + i * 0.2}-1.42l-.02 .2`, 0.045)
    cut(p, "M.7-3C.95-3.25 1.35-3.2 1.42-2.98C1.38-2.78 1-2.72.8-2.78Z", D.skin, 0.055)
    score(p, "M1.22-3.75L1.3 0", 0.13)
    score(p, "M1.22-3.75C1.2-4.1 1.48-4.15 1.52-3.9", 0.11)
  })
export const cot = () =>
  piece(-2.3, -2.35, 2.3, 0.02, (p) => {
    for (const x of [-2, 2]) {
      cut(p, `M${x - 0.14}-2.2Q${x}-2.4 ${x + 0.14}-2.2L${x + 0.1}-1.7L${x + 0.18}-1.5L${x + 0.18}-1.1L${x + 0.09}-.9L${x + 0.14}-.3L${x + 0.08} 0L${x - 0.08} 0L${x - 0.14}-.3L${x - 0.09}-.9L${x - 0.18}-1.1L${x - 0.18}-1.5L${x - 0.1}-1.7Z`, D.crimson, 0.06)
      score(p, `M${x - 0.16}-1.3L${x + 0.16}-1.3`, 0.06, D.turmeric)
    }
    cut(p, "M-1.86-1.5L1.86-1.5L1.86-1.12L-1.86-1.12Z", D.earth, 0.06)
    for (let i = 0; i < 15; i++) score(p, `M${-1.72 + i * 0.245}-1.44l.12 .13l-.12 .13`, 0.035, LIGHT)
  })

/* ------------------------------------------------------------------ the sky and the land */

export const sun = () =>
  piece(-2, -2, 2, 2, (p) => {
    for (let i = 0; i < 16; i++) {
      p.save()
      p.rotate((i / 16) * Math.PI * 2)
      cut(p, i % 2 ? "M-.2-1.2Q-.26-1.6 0-1.95Q.26-1.6.2-1.2Z" : "M-.16-1.2L0-1.72L.16-1.2Z", i % 2 ? D.turmeric : D.crimson, 0.05)
      p.restore()
    }
    cut(p, "M0-1.24A1.24 1.24 0 1 1-.01-1.24Z", D.turmeric)
    for (let i = 0; i < 24; i++) dot(p, Math.cos((i / 24) * 6.2832) * 1.04, Math.sin((i / 24) * 6.2832) * 1.04, 0.05, D.crimson)
    for (const s of [-1, 1]) {
      cut(p, `M${s * 0.12}-.2Q${s * 0.36}-.42 ${s * 0.64}-.2Q${s * 0.36}-.06 ${s * 0.12}-.2Z`, LIGHT, 0.05)
      dot(p, s * 0.37, -0.22, 0.09, INK)
      score(p, `M${s * 0.12}-.46Q${s * 0.4}-.64 ${s * 0.68}-.42`, 0.06)
    }
    score(p, "M0-.2L-.1.2L.08.22M-.3.5Q0 .72.3.5", 0.06)
  })
export const moon = () =>
  piece(-1.75, -1.75, 1.75, 1.75, (p) => {
    cut(p, "M.5-1.55A1.62 1.62 0 1 0 .5 1.55C-.1 1.2-.36.8-.34.44L-.08.3L-.2.2L-.1.06L-.3-.02C-.02-.1.06-.14.04-.22L-.3-.6C-.22-1 .1-1.35.5-1.55Z", "#a9c4ee")
    cut(p, "M-.8-.42Q-.58-.6-.36-.4Q-.58-.28-.8-.42Z", LIGHT, 0.045)
    dot(p, -0.54, -0.42, 0.07, INK)
    score(p, "M-.84-.62Q-.6-.78-.36-.64", 0.05)
    for (let i = 0; i < 11; i++) {
      const a = 1.95 + (i / 10) * 2.38
      dot(p, Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0.05)
    }
    flower(p, -0.86, 0.36, 0.2)
  })
export const snowflake = () =>
  piece(-0.36, -0.36, 0.36, 0.36, (p) => {
    for (let i = 0; i < 6; i++) {
      p.save()
      p.rotate((i / 6) * Math.PI * 2)
      score(p, "M0 0L0-.32M0-.2L-.09-.29M0-.2L.09-.29", 0.05, "#31467f")
      p.restore()
    }
  })
/** The ground, with the painted foot of the clay wall punched into it. */
export const ground = (half: number) =>
  piece(-half, -0.28, half, 1.1, (p) => {
    let d = `M${-half} 1.1L${-half} 0`
    for (let x = -half; x < half; x += 0.5) d += `Q${x + 0.25} ${-0.1 - 0.12 * Math.abs(Math.sin(x * 1.7))} ${x + 0.5} 0`
    cut(p, `${d}L${half} 1.1Z`, "#2a120b", 0)
    for (let x = -Math.ceil(half / 1.5) * 1.5; x < half; x += 1.5) {
      flower(p, x, 0.5, 0.3, 6, D.turmeric)
      cut(p, `M${x + 0.5} .74L${x + 0.75} .3L${x + 1} .74Z`, LIGHT, 0)
    }
    punch(p, -half + 0.15, 0.14, half - 0.15, 0.14, Math.round(half * 5), 0.035, "#ffd79b")
    p.fillStyle = D.crimson
    p.fillRect(-half, 0.88, half * 2, 0.3)
  })

/* ------------------------------------------------------------------ homes */

/** A home with its front off. About 8 wide inside, the floor at 0. */
export const homeOpen = () =>
  piece(-5.1, -8.3, 5.1, 0.02, (p) => {
    for (const s of [-1, 1]) {
      cut(p, `M${s * 4.3}-3.6L${s * 3.66}-3.6L${s * 3.66} 0L${s * 4.3} 0Z`, D.earth)
      for (const y of [-2.9, -2.1, -1.3, -0.5]) flower(p, s * 3.98, y, 0.24, 6, D.turmeric)
    }
    // The roof from the side: two rows of half-round tiles, each with a hole
    cut(p, "M0-7.9L5.02-3.9L4.6-3.42L3.66-3.42L0-6.42L-3.66-3.42L-4.6-3.42L-5.02-3.9Z", D.crimson)
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++)
        for (const r of [0, 1]) {
          const x = s * (0.28 + i * 0.5 + r * 0.22)
          const y = -7.9 + 0.797 * Math.abs(x) + 0.3 + r * 0.5
          if (Math.abs(x) > 4.5) continue
          cut(p, `M${x - 0.24} ${y}A.24 .3 0 0 0 ${x + 0.24} ${y}Z`, "#e2543a", 0.04)
          dot(p, x, y + 0.12, 0.05)
        }
    score(p, "M-5.02-3.9L0-7.9L5.02-3.9", 0.14, D.turmeric)
    cut(p, "M0-8.28L.2-7.98L0-7.7L-.2-7.98Z", D.turmeric, 0.05)
    // One pot on a shelf
    cut(p, "M-3.5-2.4L-2.15-2.4L-2.15-2.24L-3.5-2.24Z", D.earth, 0.05)
    cut(p, "M-3.1-2.42C-3.4-2.7-3.2-2.95-2.95-2.96L-2.55-2.96C-2.3-2.95-2.1-2.7-2.4-2.42Z", D.turmeric, 0.05)
  })
/** The front wall, which is drawn away to look inside. */
export const homeFront = (code: string) =>
  piece(-3.9, -6.4, 3.9, 0.02, (p) => {
    cut(p, "M0-6.34L3.64-3.36L3.64 0L-3.64 0L-3.64-3.36Z", "#d98a4b")
    cut(p, "M-3.64-.55L3.64-.55L3.64 0L-3.64 0Z", D.crimson)
    for (let x = -3.3; x < 3.5; x += 0.47) cut(p, `M${x - 0.16}-.12L${x}-.44L${x + 0.16}-.12Z`, LIGHT, 0)
    flower(p, 0, -5, 0.62, 8, D.crimson)
    cut(p, "M-.95-3.96L.95-3.96L.95-3.22L-.95-3.22Z", INK, 0.04)
    word(p, code, 0, -3.59, 0.64, LIGHT)
    cut(p, "M-.85 0L-.85-2.35Q0-2.85.85-2.35L.85 0Z", D.indigo)
    score(p, "M0-2.55L0 0", 0.06)
    for (const s of [-1, 1]) for (const y of [-1.95, -1.35, -0.75]) flower(p, s * 0.42, y, 0.2)
    for (const s of [-1, 1]) {
      cut(p, `M${s * 2.3 - 0.6}-1.1L${s * 2.3 - 0.6}-2.45L${s * 2.3 + 0.6}-2.45L${s * 2.3 + 0.6}-1.1Z`, D.cream)
      for (const dx of [-0.2, 0.2]) score(p, `M${s * 2.3 + dx}-2.45l0 1.35`, 0.06)
    }
  })
/** A small home. Its foot is at 0. */
export const homeSmall = (code: string | null, tile: string, urgent = false) =>
  piece(-1.65, -3.6, 1.65, 0.02, (p) => {
    cut(p, "M-1.15 0L-1.15-1.6L1.15-1.6L1.15 0Z", "#d98a4b")
    cut(p, "M0-3L1.62-1.5L1.3-1.36L-1.3-1.36L-1.62-1.5Z", tile)
    for (const [y, n] of [[-2.3, 2], [-1.95, 4], [-1.62, 6]]) punch(p, -(n - 1) * 0.21, y, (n - 1) * 0.21, y, n, 0.06)
    if (code) {
      cut(p, "M-.92-1.18L.92-1.18L.92-.48L-.92-.48Z", INK, 0)
      word(p, code, 0, -0.83, 0.62, LIGHT)
      punch(p, -0.9, -0.2, 0.9, -0.2, 8, 0.05, D.crimson)
    } else {
      cut(p, "M-.26 0L-.26-.8Q0-1.04.26-.8L.26 0Z", LIGHT, 0.05)
      for (const s of [-1, 1]) cut(p, `M${s * 0.72 - 0.17}-.42l0-.4l.34 0l0 .4Z`, D.turmeric, 0.045)
    }
    if (urgent) {
      score(p, "M0-2.9L0-3.58", 0.07)
      cut(p, "M.02-3.56L.86-3.3L.02-3.02Z", D.crimson, 0.05)
    }
  })
/** One step of a stair, with its number cut through. */
export const stair = (n: number, w: number, h: number) =>
  piece(-w / 2, -h, w / 2, 0.02, (p) => {
    cut(p, `M${-w / 2} 0L${-w / 2} ${-h}L${w / 2} ${-h}L${w / 2} 0Z`, [D.crimson, "#b5452a", D.earth, "#6d3a20"][n - 1] ?? D.earth)
    cut(p, `M${-w / 2} ${-h}L${w / 2} ${-h}L${w / 2} ${-h + 0.24}L${-w / 2} ${-h + 0.24}Z`, D.turmeric, 0.06)
    word(p, String(n), 0, -h / 2 + 0.12, Math.min(1.15, h * 0.72), LIGHT)
    for (let y = -h + 0.5; y < -0.1; y += 0.36) for (const s of [-1, 1]) dot(p, s * (w / 2 - 0.2), y, 0.05)
  })

/* ------------------------------------------------------------------ things */

export const thermometer = () =>
  piece(-1.1, -7.2, 1.1, 0.02, (p) => {
    cut(p, "M0-7.1C.5-6.9.95-6.6.95-6.1L.95-1.6C1.05-1.2 1.05-.5.7 0L-.7 0C-1.05-.5-1.05-1.2-.95-1.6L-.95-6.1C-.95-6.6-.5-6.9 0-7.1Z", "#6d2a1c")
    cut(p, "M-.5-6L-.1-6L-.1-1.5L-.5-1.5Z", LIGHT, 0.05)
    flower(p, 0, -6.48, 0.3, 8, D.turmeric)
    for (let i = 0; i <= 8; i++) score(p, `M.04 ${-1.9 - i * 0.48}L${i % 2 ? 0.16 : 0.28} ${-1.9 - i * 0.48}`, 0.05, LIGHT)
    for (const [t, y] of [["0", -1.9], ["10", -3.82], ["20", -5.74]] as const) word(p, t, 0.58, y, 0.46, t === "10" ? D.turmeric : LIGHT)
    punch(p, -0.7, -0.18, 0.7, -0.18, 8, 0.05, D.turmeric)
  })
/** The red in the glass: pinned at the bulb, 1 unit high. */
export const mercury = () => piece(-0.12, -1, 0.12, 0, (p) => cut(p, "M-.12 0L-.12-1L.12-1L.12 0Z", "#d6201f", 0))
export const bulb = () =>
  piece(-0.5, -0.5, 0.5, 0.5, (p) => {
    cut(p, "M0-.46A.46.46 0 1 1-.01-.46Z", "#d6201f", 0.06)
    dot(p, -0.14, -0.12, 0.1)
  })
export const clock = () =>
  piece(-1.7, -1.7, 1.7, 1.7, (p) => {
    cut(p, "M0-1.62A1.62 1.62 0 1 1-.01-1.62Z", D.crimson)
    for (let i = 0; i < 28; i++) dot(p, Math.cos((i / 28) * 6.2832) * 1.44, Math.sin((i / 28) * 6.2832) * 1.44, 0.06, D.turmeric)
    cut(p, "M0-1.24A1.24 1.24 0 1 1-.01-1.24Z", D.cream, 0.07)
    for (let i = 0; i < 12; i++) {
      p.save()
      p.rotate((i / 12) * Math.PI * 2)
      score(p, i % 3 ? "M0-1.1L0-.98" : "M0-1.1L0-.86", i % 3 ? 0.06 : 0.11)
      p.restore()
    }
  })
export const clockHand = (long: number, wide: number) =>
  piece(-0.16, -long, 0.16, 0.22, (p) => {
    cut(p, `M${-wide} .16L${-wide * 0.7} ${-long + 0.2}L0 ${-long}L${wide * 0.7} ${-long + 0.2}L${wide} .16Z`, INK, 0.02)
    dot(p, 0, 0, 0.06, D.turmeric)
  })
export const phone = () =>
  piece(-0.42, -0.72, 0.42, 0.72, (p) => {
    p.fillStyle = INK
    p.beginPath()
    p.roundRect(-0.4, -0.7, 0.8, 1.4, 0.13)
    p.fill()
    p.fillStyle = "#bfe6ee"
    p.beginPath()
    p.roundRect(-0.3, -0.55, 0.6, 1.02, 0.05)
    p.fill()
    for (const [y, w] of [[-0.38, 0.4], [-0.2, 0.3], [-0.02, 0.36]]) {
      p.fillStyle = INK
      p.fillRect(-0.2, y, w, 0.07)
    }
  })
export const bird = () =>
  piece(-1.6, -0.9, 1.4, 0.85, (p) => {
    cut(p, "M-.6-.05L-1.55-.4L-1.4-.1L-1.58.14L-1.3.2L-1.4.46L-.6.3Z", D.leaf, 0.06)
    cut(p, "M-.8 0C-.5-.5.2-.5.5-.5C.6-.86 1.1-.86 1.16-.48C1.1-.1.86.5.1.56C-.4.6-.7.4-.8 0Z", D.leaf)
    cut(p, "M1.1-.6C1.36-.56 1.4-.4 1.24-.26L1.1-.36Z", D.crimson, 0.05)
    score(p, "M.5-.5C.56-.2.8-.14 1.04-.2", 0.09, D.crimson)
    dot(p, 0.9, -0.54, 0.11)
    dot(p, 0.92, -0.54, 0.05, INK)
    punch(p, -0.42, 0.28, 0.4, 0.3, 5, 0.045)
    punch(p, -1.3, -0.16, -0.8, 0.04, 4, 0.035)
  })
export const wing = () =>
  piece(-1, -1.5, 0.35, 0.2, (p) => {
    cut(p, "M.2.1C.3-.5.1-1.1-.3-1.45C-.36-1.2-.46-1.1-.62-1.1C-.6-.9-.68-.8-.86-.74C-.76-.56-.82-.44-.96-.34C-.66 0-.2.14.2.1Z", "#7dae45", 0.07)
    score(p, "M.08-.06C0-.5-.1-.9-.3-1.2M-.06-.04C-.2-.4-.36-.7-.56-.92M-.22-.04C-.4-.24-.56-.42-.74-.56", 0.045, LIGHT)
  })
export const bell = () =>
  piece(-0.75, -0.2, 0.75, 1.5, (p) => {
    score(p, "M0-.15L0 .1", 0.1)
    cut(p, "M0 .05C.45.1.42.6.5.9L.68 1.14L-.68 1.14L-.5.9C-.42.6-.45.1 0 .05Z", D.turmeric)
    dot(p, 0, 1.28, 0.16, INK)
    punch(p, -0.42, 0.92, 0.42, 0.92, 6, 0.045, D.crimson)
  })
/** Three rings of breath. Pinned at the chest, going left. */
export const breath = () =>
  piece(-1.5, -0.9, 0.1, 0.9, (p) => {
    for (const [x, r] of [[-0.35, 0.34], [-0.75, 0.56], [-1.15, 0.78]]) score(p, `M${x} ${-r}Q${x - 0.28} 0 ${x} ${r}`, 0.09, "#2f5fae")
  })
/** A string from the top of the cloth, or a rod from below: 1 unit long, to be stretched. */
export const thread = () =>
  piece(-0.05, 0, 0.05, 1, (p) => {
    p.fillStyle = "#4a2415"
    p.fillRect(-0.028, 0, 0.056, 1)
  })

/** A hanging plate with its words cut through, or, once it's chosen, dyed leather with dark words. */
export function plate(text: string, o: { size?: number; hindi?: boolean; dye?: string; tick?: boolean; sign?: boolean; min?: number } = {}): Img {
  const size = o.size ?? 0.62
  const font = o.hindi ? HINDI : LATIN
  const mark = o.tick || o.sign ? size * 1.05 : 0
  const w = Math.max(o.min ?? 0, widthOf(text, size, font) + mark + size * 1.15)
  const h = size * 1.85
  return piece(-w / 2 - 0.08, -0.06, w / 2 + 0.08, h + 0.06, (p) => {
    const lit = o.dye === D.turmeric
    const ink = lit ? INK : LIGHT
    const e = Math.min(0.28, h * 0.25)
    cut(p, `M${-w / 2 + e} 0L${w / 2 - e} 0Q${w / 2 - e} ${e} ${w / 2} ${e}L${w / 2} ${h - e}Q${w / 2 - e} ${h - e} ${w / 2 - e} ${h}L${-w / 2 + e} ${h}Q${-w / 2 + e} ${h - e} ${-w / 2} ${h - e}L${-w / 2} ${e}Q${-w / 2 + e} ${e} ${-w / 2 + e} 0Z`, o.dye ?? "#33150c")
    const n = Math.max(4, Math.round((w - e * 2) / 0.24))
    punch(p, -w / 2 + e + 0.12, 0.13, w / 2 - e - 0.12, 0.13, n, 0.032, lit ? D.crimson : D.turmeric)
    punch(p, -w / 2 + e + 0.12, h - 0.13, w / 2 - e - 0.12, h - 0.13, n, 0.032, lit ? D.crimson : D.turmeric)
    word(p, text, mark / 2, h / 2 + 0.01, size, ink, font)
    const x = -(w - size * 1.15) / 2 + size * 0.34
    if (o.tick) score(p, `M${x - size * 0.28} ${h / 2}L${x - size * 0.06} ${h / 2 + size * 0.24}L${x + size * 0.32} ${h / 2 - size * 0.28}`, size * 0.16, D.turmeric)
    if (o.sign) {
      // The eight-sided RED sign, as in the app
      p.fillStyle = LIGHT
      p.beginPath()
      for (let i = 0; i < 8; i++) p.lineTo(x + Math.cos(((i + 0.5) / 8) * 6.2832) * size * 0.42, h / 2 + Math.sin(((i + 0.5) / 8) * 6.2832) * size * 0.42)
      p.fill()
      word(p, "!", x, h / 2 + 0.01, size * 0.66, D.crimson)
    }
  })
}
export const DYE = D

/** The message she gets. The homes are the page's own sample data. */
export const message = () =>
  piece(-2.1, -0.05, 2.1, 3.1, (p) => {
    cut(p, "M-1.75 0L1.75 0Q2.02 0 2.02.28L2.02 2.35Q2.02 2.62 1.75 2.62L1.1 2.62L.95 3.02L.45 2.62L-1.75 2.62Q-2.02 2.62-2.02 2.35L-2.02.28Q-2.02 0-1.75 0Z", "#33150c")
    for (const [i, y] of [0.62, 1.32].entries()) {
      cut(p, `M-1.72 ${y - 0.28}l.56 0l0 .56l-.56 0Z`, i ? D.turmeric : D.crimson, 0)
      word(p, String(i + 1), -1.44, y, 0.46, i ? INK : LIGHT)
      word(p, i ? "H-12" : "H-07", -0.92, y, 0.6, LIGHT, LATIN, "left")
      p.fillStyle = "#c9a37a"
      p.fillRect(0.62, y - 0.05, i ? 0.8 : 1.05, 0.1)
    }
    punch(p, -1.5, 1.98, -1, 1.98, 3, 0.07)
    word(p, "18:00", 1.72, 2.2, 0.42, "#ffd79b", LATIN, "right")
  })

/* ------------------------------------------------------------------ the cloth */

const loops = (half: number) => Math.round(half * 0.9)
const loopAt = (half: number, i: number) => -half + 0.12 + (i / loops(half)) * (half * 2 - 0.24)
/** The cloth: undyed, with a printed border like the painted foot of the clay wall. Hangs in shallow curves between its loops. */
export const cloth = (half: number) =>
  piece(-half, -8.95, half, 0.95, (p) => {
    let d = `M${-half} .9L${-half} -8.9`
    for (let i = 1; i <= loops(half); i++) {
      const [a, b] = [loopAt(half, i - 1), loopAt(half, i)]
      d += `Q${(a + b) / 2} -8.6 ${i === loops(half) ? half : b} -8.92`
    }
    d += `L${half} .9Q${half * 0.5} .98 0 .92Q${-half * 0.5} .86 ${-half} .9Z`
    const path = new Path2D(d)
    p.fillStyle = "#ffffff"
    p.fill(path)
    p.clip(path)
    const band = half > 8 ? 0.62 : 0.4
    for (const s of [-1, 1]) {
      const x = s * (half - band / 2)
      p.fillStyle = "#e2452f"
      p.fillRect(x - band / 2, -9, band, 10)
      p.fillStyle = "#fff3d8"
      p.fillRect(s * (half - band) - 0.035, -9, 0.07, 10)
      p.fillRect(s * (half - 0.07) - 0.025, -9, 0.05, 10)
      for (let y = -8.5; y < 0; y += band * 1.5) {
        flower(p, x, y, band * 0.34, 6, "#fff3d8", false)
        dot(p, x, y + band * 0.75, band * 0.07, "#ffd06a")
      }
    }
  }, null)

/* ------------------------------------------------------------------ in front of the cloth: not shadows, but seen against its light */

/** Two bamboo poles, the rope between them and the loops that hold the cloth. */
export const frame = (half: number) =>
  piece(-half - 1.6, -10.6, half + 1.6, 2.3, (p) => {
    for (const s of [-1, 1]) {
      const x = s * (half + 0.62)
      const g = p.createLinearGradient(x - s * 0.2, 0, x + s * 0.2, 0)
      g.addColorStop(0, "#e6a85a")
      g.addColorStop(0.3, "#9a622f")
      g.addColorStop(1, "#23160f")
      p.fillStyle = g
      p.beginPath()
      p.roundRect(x - 0.17, -10.2, 0.34, 12.4, 0.1)
      p.fill()
      for (const y of [-8.3, -6, -3.5, -1]) {
        p.fillStyle = "rgb(28 14 8 / 0.75)"
        p.fillRect(x - 0.17, y, 0.34, 0.06)
        p.fillStyle = g
        p.beginPath()
        p.roundRect(x - 0.205, y - 0.14, 0.41, 0.14, 0.05)
        p.fill()
      }
      // Lashings
      for (let i = 0; i < 4; i++) {
        p.fillStyle = i % 2 ? "#d9b47c" : "#8d6a3e"
        p.fillRect(x - 0.21, -9.7 + i * 0.1, 0.42, 0.09)
      }
      for (const [y, e] of [[-9.5, -8.94], [0.95, 0.94]]) score(p, `M${x} ${y}L${s * half} ${e}`, 0.07, "#c99a5e")
    }
    const line = (x: number) => -9.5 + 0.22 * (1 - (x / (half + 0.62)) ** 2)
    let d = `M${-half - 0.62} -9.5`
    for (let x = -half; x <= half + 0.6; x += 0.5) d += `L${x} ${line(x)}`
    score(p, d, 0.08, "#c99a5e")
    for (let i = 0; i <= loops(half); i++) {
      const x = loopAt(half, i)
      score(p, `M${x - 0.07} -8.9L${x} ${line(x) - 0.05}L${x + 0.07} -8.9`, 0.06, i % 2 ? "#c8452f" : "#e8b04a")
    }
  }, null)

/** A neighbour seen from behind: dark, with the cloth's light along the top edge. */
const watcher = (p: Pen, d: string, extra?: (p: Pen) => void) => {
  const path = new Path2D(d)
  p.fillStyle = "#070b19"
  p.fill(path)
  p.save()
  p.clip(path)
  extra?.(p)
  // The cloth is up and to one side. Three strokes, narrower and brighter each time, so the light goes round a shoulder
  // instead of drawing a line.
  for (const [width, strong] of [[0.9, 0.2], [0.42, 0.34], [0.13, 0.95]]) {
    const g = p.createLinearGradient(-1.7, -0.9, 1, -4.3)
    g.addColorStop(0.12, "rgb(220 120 60 / 0)")
    g.addColorStop(0.55, `rgb(240 146 72 / ${strong * 0.5})`)
    g.addColorStop(1, `rgb(255 200 124 / ${strong})`)
    p.strokeStyle = g
    p.lineWidth = width
    p.stroke(path)
  }
  p.restore()
}
/** A grandmother with her shawl over her head. */
export const granny = () =>
  piece(-2, -4.6, 2, 0.6, (p) => watcher(p, "M-1.95.6C-2-1.2-1.75-2.3-1-2.75C-.85-3-.95-3.3-.92-3.6C-.85-4.25-.4-4.5 0-4.5C.45-4.5.85-4.2.92-3.6C.95-3.3.85-3 1-2.75C1.75-2.3 2-1.2 1.95.6Z", (q) => {
    score(q, "M-1.5.6C-1.4-1-1-2.2-.2-2.9M1.2.6C1.1-.8.7-2 .1-2.8", 0.05, "rgb(240 150 72 / 0.16)")
  }), null)
/** A child in the woolly hat from page 2. */
export const child = () =>
  piece(-1.3, -3.6, 1.3, 0.6, (p) => watcher(p, "M-1.25.6C-1.3-.6-1.1-1.3-.5-1.5C-.75-1.75-.85-2.1-.8-2.45C-.7-2.95-.4-3.1-.12-3.14C-.3-3.5.3-3.5.12-3.14C.4-3.1.7-2.95.8-2.45C.85-2.1.75-1.75.5-1.5C1.1-1.3 1.3-.6 1.25.6Z", (q) => {
    score(q, "M-.85-2.2Q0-1.95.85-2.2", 0.07, "rgb(255 190 104 / 0.4)")
    score(q, "M-.6-2.6L-.5-2.3M-.2-2.85L-.16-2.2M.2-2.85L.16-2.2M.6-2.6L.5-2.3", 0.04, "rgb(255 190 104 / 0.22)")
  }), null)
export const girl = () =>
  piece(-1.35, -3.3, 1.35, 0.6, (p) => watcher(p, "M-1.2.6C-1.25-.5-1.05-1.2-.45-1.4C-.7-1.6-.78-1.85-.76-2.05C-1.05-1.95-1.3-1.6-1.2-1.15C-1.35-1.7-1.2-2.4-.74-2.45C-.62-3-.3-3.16 0-3.16C.3-3.16.62-3 .74-2.45C1.2-2.4 1.35-1.7 1.2-1.15C1.3-1.6 1.05-1.95.76-2.05C.78-1.85.7-1.6.45-1.4C1.05-1.2 1.25-.5 1.2.6Z", (q) => {
    score(q, "M0-3.2L0-1.6", 0.04, "rgb(255 190 104 / 0.3)")
  }), null)
export const man = () =>
  piece(-2.1, -5, 2.1, 0.6, (p) => watcher(p, "M-2.05.6C-2.05-1.2-1.7-2.2-.75-2.5L-.6-3C-.95-3.2-1.05-3.6-1-4C-1.1-4.5-.6-4.95 0-4.95C.7-4.95 1.1-4.5 1-4C1.05-3.6.95-3.2.6-3L.75-2.5C1.7-2.2 2.05-1.2 2.05.6Z", (q) => {
    score(q, "M-1-3.7C-.4-3.9.2-4.4.9-4.5M-1-4.1C-.5-4.3 0-4.6.4-4.9M-.8-3.35C0-3.5.6-3.9 1-4", 0.06, "rgb(255 190 104 / 0.34)")
  }), null)
/** The village beyond the courtyard, from page 1: snowy roofs and a few lit windows, dim with distance. */
export const roofs = (seed: number) =>
  piece(0, -7, 15, 2.4, (p) => {
    const at = (i: number) => {
      const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
      return v - Math.floor(v)
    }
    for (const row of [0, 1]) {
      p.fillStyle = row ? "#0c1738" : "#111f49"
      for (let i = 0; i < 6; i++) {
        const w = 1.5 + at(i + row * 9) * 0.9
        const x = i * 2.7 + at(i + row * 5) * 0.9 + row * 1.2
        const y = row ? -0.2 : -1.6
        const h = 1.5 + at(i + row * 3) * 0.8
        p.beginPath()
        p.moveTo(x, 2.4)
        p.lineTo(x, y - h * 0.5)
        p.lineTo(x - 0.35, y - h * 0.46)
        p.lineTo(x + w / 2, y - h - 0.7)
        p.lineTo(x + w + 0.35, y - h * 0.46)
        p.lineTo(x + w, y - h * 0.5)
        p.lineTo(x + w, 2.4)
        p.fill()
        score(p, `M${x - 0.35} ${y - h * 0.46}L${x + w / 2} ${y - h - 0.7}L${x + w + 0.35} ${y - h * 0.46}`, 0.13, row ? "#2b3f78" : "#25366b")
        if (at(i * 2 + row) > 0.45) {
          p.fillStyle = row ? "#f0a94e" : "#a9763d"
          p.fillRect(x + w * 0.42, y - h * 0.28, 0.26, 0.34)
          p.fillStyle = row ? "#0c1738" : "#111f49"
        }
      }
    }
  }, null)
