/**
 * Motion extraction on the phone: a step-for-step port of validation/extract.py
 * (plan v2 section 6; SPEC section 3.3, "On the phone").
 *
 * Each frame: average every row of the tummy box, and of the background box, into a
 * brightness profile; find how far each profile moved up or down (1-D cross-correlation,
 * sub-pixel); record tummy shift minus background shift. The result is a POST /measure body.
 *
 * Keep this file and extract.py in step: validation/tests/test_capture_parity.py runs both
 * on the same frames. No DOM here, so Node can run it for that test.
 */
import type { MeasureRequest } from "@/lib/api-types"

export const WORK_WIDTH = 480 // frames are scaled to this width first; boxes use these pixels
export const MAX_LAG = 6 // px searched each way between a frame and its key frame
export const REKEY_PX = 3.0 // take a new key frame once the shift passes this
export const TRIM_START_S = 2.0 // the "hold still" lead-in: drops the shake from tapping Start
export const MIN_BOX_H = 4 * MAX_LAG
export const MIN_BOX_W = 8

/** x, y, w, h in WORK_WIDTH pixels. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Grey level of each RGBA pixel, exactly as OpenCV's BGR2GRAY on 8-bit images, which
 * extract.py uses: 0.299 R + 0.587 G + 0.114 B in OpenCV 5's 15-bit fixed point, rounded.
 */
export function toGray(rgba: ArrayLike<number>): Float32Array {
  const n = rgba.length >> 2
  const out = new Float32Array(n)
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    out[i] = (rgba[j] * 9798 + rgba[j + 1] * 19235 + rgba[j + 2] * 3735 + 16384) >> 15
  }
  return out
}

/** Mean grey level of each row of a w × h crop stored row by row. */
export function rowMeans(gray: ArrayLike<number>, w: number, h: number): Float64Array {
  const out = new Float64Array(h)
  for (let r = 0; r < h; r++) {
    let s = 0
    const o = r * w
    for (let c = 0; c < w; c++) s += gray[o + c]
    out[r] = s / w
  }
  return out
}

/** Centre and scale to unit standard deviation (population std, as numpy's default). */
export function normalise(values: ArrayLike<number>): Float64Array {
  const n = values.length
  let mean = 0
  for (let i = 0; i < n; i++) mean += values[i]
  mean /= n
  const p = new Float64Array(n)
  let ss = 0
  for (let i = 0; i < n; i++) {
    p[i] = values[i] - mean
    ss += p[i] * p[i]
  }
  const s = Math.sqrt(ss / n)
  if (s > 0) for (let i = 0; i < n; i++) p[i] /= s
  return p
}

/** extract.row_profile: the brightness profile of one box. */
export function rowProfile(gray: ArrayLike<number>, w: number, h: number): Float64Array {
  return normalise(rowMeans(gray, w, h))
}

/**
 * Sub-pixel shift of cur against ref in px; positive means it moved down the image.
 *
 * Each lag is scored by normalised correlation, as extract.profile_shift: the stretch of cur it
 * compares is centred and scaled first. A raw dot product favours whichever stretch is
 * brightest, so on a smooth gradient it picked the end of the search every frame and the
 * tracker walked 6 px a frame while nothing moved.
 */
export function profileShift(ref: ArrayLike<number>, cur: ArrayLike<number>, maxLag: number = MAX_LAG): number {
  const m = ref.length - 2 * maxLag
  const core = new Float64Array(m)
  let coreMean = 0
  for (let j = 0; j < m; j++) coreMean += ref[maxLag + j]
  coreMean /= m
  for (let j = 0; j < m; j++) core[j] = ref[maxLag + j] - coreMean
  const scores = new Float64Array(2 * maxLag + 1)
  let best = 0
  for (let k = -maxLag; k <= maxLag; k++) {
    const o = maxLag + k
    let segMean = 0
    for (let j = 0; j < m; j++) segMean += cur[o + j]
    segMean /= m
    let dot = 0
    let ss = 0
    for (let j = 0; j < m; j++) {
      const d = cur[o + j] - segMean
      dot += core[j] * d
      ss += d * d
    }
    const s = ss > 0 ? dot / Math.sqrt(ss) : 0
    scores[k + maxLag] = s
    if (s > scores[best]) best = k + maxLag // strict: the first maximum wins, as np.argmax
  }
  let shift = best - maxLag
  if (best > 0 && best < scores.length - 1) {
    // parabolic refinement around the best whole-pixel lag
    const a = scores[best - 1]
    const b = scores[best]
    const c = scores[best + 1]
    const denom = a - 2 * b + c
    if (denom < 0) shift += (0.5 * (a - c)) / denom
  }
  return shift
}

/** Position of one box over time: shift against a key frame, re-keyed as it drifts. */
export class Tracker {
  key: ArrayLike<number>
  offset = 0

  constructor(first: ArrayLike<number>) {
    this.key = first
  }

  update(profile: ArrayLike<number>): number {
    const s = profileShift(this.key, profile)
    const pos = this.offset + s
    if (Math.abs(s) > REKEY_PX) {
      this.key = profile
      this.offset = pos
    }
    return pos
  }
}

/** np.interp: linear interpolation at x over increasing xp, clamped at both ends. */
export function interp(x: ArrayLike<number>, xp: ArrayLike<number>, fp: ArrayLike<number>): number[] {
  const out = new Array<number>(x.length)
  const last = xp.length - 1
  let j = 0
  for (let i = 0; i < x.length; i++) {
    const v = x[i]
    if (v <= xp[0]) {
      out[i] = fp[0]
      continue
    }
    if (v >= xp[last]) {
      out[i] = fp[last]
      continue
    }
    while (xp[j + 1] < v) j++
    const t = (v - xp[j]) / (xp[j + 1] - xp[j])
    out[i] = fp[j] + t * (fp[j + 1] - fp[j])
  }
  return out
}

export interface Finished {
  fps: number
  /** Tummy shift minus background shift, evenly spaced. */
  signal: number[]
  /** Background shift, evenly spaced. */
  background: number[]
}

/**
 * extract.finish_signal: resample onto an even time grid when the timestamps are real,
 * then trim. The phone trims only the lead-in (trimEndS = 0): nobody taps a stop button.
 */
export function finishSignal(
  times: ArrayLike<number>,
  tum: ArrayLike<number>,
  bg: ArrayLike<number>,
  nominalFps: number,
  trimStartS: number = TRIM_START_S,
  trimEndS: number = 0,
): Finished {
  const n = times.length
  if (n < 2) throw new Error("no frames recorded")
  let increasing = true
  for (let i = 1; i < n; i++) if (!(times[i] > times[i - 1])) increasing = false

  let fps = nominalFps
  let T: ArrayLike<number> = tum
  let B: ArrayLike<number> = bg
  if (times[n - 1] > times[0] && increasing) {
    fps = (n - 1) / (times[n - 1] - times[0])
    const grid = Array.from({ length: n }, (_, i) => times[0] + i / fps)
    T = interp(grid, times, tum)
    B = interp(grid, times, bg)
  }
  let lo = Math.trunc(trimStartS * fps)
  let hi = n - Math.trunc(trimEndS * fps)
  if (hi - lo < fps * 10) {
    // too short to trim: keep it all and let the gate decide
    lo = 0
    hi = n
  }
  const signal: number[] = []
  const background: number[] = []
  for (let i = lo; i < hi; i++) {
    signal.push(T[i] - B[i])
    background.push(B[i])
  }
  return { fps, signal, background }
}

const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places

/** The POST /measure body, rounded as extract.py writes it. Numbers only: no video, no image. */
export function toRequest(personId: string, ageGroup: string, f: Finished): MeasureRequest {
  return {
    personId,
    ageGroup,
    fps: round(f.fps, 3),
    durationS: round(f.signal.length / f.fps, 1),
    signal: f.signal.map((v) => round(v, 4)),
    background: f.background.map((v) => round(v, 4)),
  }
}
