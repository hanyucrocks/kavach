/**
 * Where the boxes go, and the checks the phone makes before and during a reading
 * (plan v2 section 6, "What v2 adds around the counter"; PLAN-UPDATE 2.2).
 *
 * The thresholds are starting guesses for the signal, not medical thresholds. Tune them
 * on the validation clips, the same way as the constants at the top of breath.py.
 * The reasons stay on the phone: they never reach POST /measure, so the contract's
 * refusal reasons don't change.
 */
import { MIN_BOX_H, MIN_BOX_W, rowMeans, type Box } from "./motion.ts"

export const DARK_MEAN = 45 // mean grey level (0–255) of the tummy box below this: too dark
export const FLAT_STD = 2.5 // spread of the row means below this: nothing for the tracker to follow
export const SHAKE_PX = 2.5 // background moved more than this within SHAKE_WINDOW frames: phone moving
export const SHAKE_WINDOW = 15

export type PreflightIssue = "too_dark" | "nothing_to_track" | "no_still_area"

export interface BoxStats {
  /** Mean grey level, 0–255. */
  mean: number
  /** Standard deviation of the row means: how much there is to track. */
  texture: number
}

export function boxStats(gray: ArrayLike<number>, w: number, h: number): BoxStats {
  const means = rowMeans(gray, w, h)
  let mean = 0
  for (const m of means) mean += m
  mean /= means.length
  let ss = 0
  for (const m of means) ss += (m - mean) ** 2
  return { mean, texture: Math.sqrt(ss / means.length) }
}

/** The first problem to fix before counting, or null when the picture is usable. */
export function preflightIssue(tummy: BoxStats, background: BoxStats | null): PreflightIssue | null {
  if (tummy.mean < DARK_MEAN) return "too_dark"
  if (tummy.texture < FLAT_STD) return "nothing_to_track"
  if (!background || background.texture < FLAT_STD) return "no_still_area"
  return null
}

/** True when the background box moved more than SHAKE_PX over the last SHAKE_WINDOW frames. */
export function isShaking(bgPositions: readonly number[]): boolean {
  const recent = bgPositions.slice(-SHAKE_WINDOW)
  if (recent.length < 2) return false
  return Math.max(...recent) - Math.min(...recent) > SHAKE_PX
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/**
 * The tummy box, centred where the ASHA tapped: she taps the tummy's upper edge, so the
 * box holds the edge and the background just above it, which is what moves with each breath.
 */
export function tummyBoxAt(x: number, y: number, frameW: number, frameH: number): Box {
  const w = Math.max(MIN_BOX_W, Math.round(frameW * 0.5))
  const h = Math.min(frameH, Math.max(2 * MIN_BOX_H, Math.round(frameH * 0.22)))
  return {
    x: Math.round(clamp(x - w / 2, 0, frameW - w)),
    y: Math.round(clamp(y - h / 2, 0, frameH - h)),
    w,
    h,
  }
}

const overlaps = (a: Box, b: Box, margin: number) =>
  a.x < b.x + b.w + margin && b.x < a.x + a.w + margin && a.y < b.y + b.h + margin && b.y < a.y + a.h + margin

/** Places the background box may go: corners and edge centres that keep clear of the tummy box. */
export function backgroundCandidates(frameW: number, frameH: number, tummy: Box): Box[] {
  const w = Math.max(MIN_BOX_W, Math.round(frameW * 0.28))
  const h = Math.min(frameH, Math.max(2 * MIN_BOX_H, Math.round(frameH * 0.14)))
  const m = Math.round(frameW * 0.03)
  const xs = [m, Math.round((frameW - w) / 2), frameW - w - m]
  const ys = [m, frameH - h - m]
  const all = ys.flatMap((y) => xs.map((x) => ({ x, y, w, h })))
  const clear = all.filter((b) => !overlaps(b, tummy, m))
  return clear.length > 0 ? clear : [all[0]]
}

/** The candidate with the most to track; ties go to the one farthest from the tummy. */
export function pickBackground(candidates: readonly Box[], stats: readonly BoxStats[], tummy: Box): number {
  const cx = tummy.x + tummy.w / 2
  const cy = tummy.y + tummy.h / 2
  let best = 0
  let bestKey = -Infinity
  candidates.forEach((b, i) => {
    const dist = Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy)
    const key = Math.round(stats[i].texture * 10) * 1e6 + dist
    if (key > bestKey) {
      bestKey = key
      best = i
    }
  })
  return best
}
