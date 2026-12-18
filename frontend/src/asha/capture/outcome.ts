/**
 * What one breath count produces: the measurement fields plan v2 adds to Visits
 * (section 11, proposed: consentAt, quality, refusals, manualBpm, verification, algoVersion).
 *
 * The camera count is experimental screening support, never a diagnosis and never the
 * only evidence for a referral (v2 section 6): when it alone would raise the triage, the
 * app asks for a 60 s hand count, and the higher of the two counts sets the triage.
 */
import type { RefusalReason } from "@/lib/api-types"

/**
 * Which counter produced a camera number, so a reading can be traced to its code.
 * camera-v1: validation set 1 (Fri 18 Dec). camera-v2: the tracker scores shifts by normalised
 * correlation (PLAN-CHANGES row 46), so a still background no longer drifts.
 */
export const ALGO_VERSION = "camera-v2"

/** A hand count within this many breaths/min of the camera's confirms it (as the gate's own tolerance). */
export const AGREE_BPM = 3

export type Quality = "PASS" | "REFUSED" | "NOT_USED"
export type Verification = "UNVERIFIED" | "CONFIRMED" | "DISAGREED" | "MANUAL"

export interface CaptureOutcome {
  method: "camera" | "tap"
  /** The count itself: the camera's when method is "camera", the hand count when "tap". */
  breathsPerMin: number
  /** A hand count taken to confirm a camera count. */
  manualBpm?: number
  confidence?: number
  estimates?: { fft: number; peaks: number }
  /** When the family agreed to filming. Absent when the camera wasn't used. */
  consentAt?: string
  /** PASS: the camera count passed the gate. REFUSED: it failed every try. NOT_USED: no camera count. */
  quality: Quality
  /** Reasons for the refused camera tries, in order. */
  refusals: RefusalReason[]
  verification: Verification
  algoVersion?: string
}

/** Adds a hand count to a camera count: CONFIRMED within AGREE_BPM, otherwise DISAGREED. */
export function withHandCount(o: CaptureOutcome, manualBpm: number): CaptureOutcome {
  if (o.method !== "camera") return o
  const agree = Math.abs(manualBpm - o.breathsPerMin) <= AGREE_BPM
  return { ...o, manualBpm, verification: agree ? "CONFIRMED" : "DISAGREED" }
}

/** The count the triage uses: the higher of the camera and hand counts (the safer side). */
export function countForTriage(o: CaptureOutcome): number {
  return Math.max(o.breathsPerMin, o.manualBpm ?? 0)
}
