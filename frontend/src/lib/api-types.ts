// Types for the frozen contract in docs/SPEC.md. Types only: no API calls yet.
// Where SPEC says TBD, the type is left loose and marked; tighten it after the freeze.

export type Triage = "EMERGENCY" | "RED" | "YELLOW" | "GREEN"

/** TBD at the freeze: only "2to12m" appears in the plan. */
export type AgeGroup = string

export type RefusalReason = "phone_moving" | "person_moving" | "weak_signal"

// POST /measure ------------------------------------------------------------

export interface MeasureRequest {
  personId: string
  ageGroup: AgeGroup
  fps: number
  durationS: number
  /** Tummy shift minus background shift, one value per frame (~1,800 numbers). */
  signal: number[]
  /** Background-box shift per frame. */
  background: number[]
}

export interface MeasureSuccess {
  ok: true
  breathsPerMin: number
  confidence: number
  estimates: { fft: number; peaks: number }
  fastForAge: boolean
}

export interface MeasureRefusal {
  ok: false
  reason: RefusalReason
}

export type MeasureResponse = MeasureSuccess | MeasureRefusal

// DynamoDB items -----------------------------------------------------------

export interface Person {
  personId: string
  householdId: string
  village: string
  firstName: string
  ageGroup: AgeGroup
  livesAlone: boolean
  conditions: string[]
  /** Type TBD. */
  homeRisk: unknown
  lastVisitAt?: string
  lastTriage?: Triage
}

export type StaffRole = "ASHA" | "CHO" | "BLOCK"

export interface Staff {
  staffId: string
  role: StaffRole
  name: string
  waPhone: string
  /** "village or block" in the plan; attribute name TBD. */
  village?: string
  block?: string
  /** For the state's helpline numbers. */
  state: string
  optedInAt?: string
}

export type VisitMethod = "camera" | "tap"

export interface Visit {
  visitId: string
  personId: string
  ashaId: string
  ts: string
  breathsPerMin?: number
  confidence?: number
  method: VisitMethod
  dangerSigns: string[]
  triage: Triage
}

export type ReferralKind = "CASE" | "EMERGENCY"

/** Button payload actions: "{referralId}:{ChoDecision}". */
export type ChoDecision = "BRING" | "HOME" | "ESC"

export interface Referral {
  referralId: string
  kind: ReferralKind
  visitId: string
  personId: string
  /** Only "PENDING_CHO" is defined; other values TBD. */
  status: string
  createdAt: string
  taskToken?: string
  executionArn?: string
  /** Presumably a ChoDecision; TBD. */
  choAction?: string
  choNote?: string
  slaDueAt?: string
  waMessageIds?: string[]
  ambulanceCalledAt?: string
  reachedHospital?: boolean
}

// GET /watchlist (SPEC "GET /watchlist") ------------------------------------

/** Worked out from Visits when the list is read; never stored. UNVERIFIED is the default, not "safe". */
export type HomeStatus = "UNVERIFIED" | "VERIFIED" | "UNREACHABLE"

/** The four risk dimensions, kept apart (PLAN-CHANGES row 20). */
export interface WatchListDimensions {
  environment: { minC: number | null; multiplier: number | null }
  vulnerability: { points: number; factors: { name: string; points: number }[] }
  healthNow: { tier1: boolean; triage: Triage | null; reasons: string[] }
  uncertainty: { points: number; reasons: string[] }
}

export interface WatchListItem {
  /** Visiting order, from 1. Only on `items`, not on `uncovered`. */
  order?: number
  personId: string
  householdId: string | null
  tier: 1 | 2
  /** Vulnerability x multiplier + uncertainty; null for tier 1, which always comes first. */
  score: number | null
  /** Shown as written: health reasons, then risk factors, then "Check: ...". */
  reasons: string[]
  /** Straight-line minutes from the previous stop at route.walkKmh (an assumption the app labels). Only on `items`. */
  walkMin?: number
  dimensions: WatchListDimensions
  // Only in GET /watchlist answers, worked out when read:
  status?: HomeStatus
  attempts?: number
  /** The VERIFIED visit's triage and id. */
  triage?: Triage | null
  visitId?: string
  /** Tier 1, not seen after 2 attempts or by noon IST the next day: the block view's "unreached, high risk". */
  unreachedHighRisk?: boolean
}

export interface WatchListForecast {
  /** "Open-Meteo", "Simulated forecast", or null when no forecast could be read. */
  source: string | null
  fetchedAt: string | null
  place: string | null
  simulated: boolean | null
  /** The IST date whose minimum was read (the morning after the list). */
  forDate: string | null
  minC: number | null
  maxC?: number | null
  apparentMinC?: number | null
  windMaxKmh?: number | null
  /** GET only: more than 24 h old. */
  stale?: boolean
}

export interface WatchList {
  /** "{villageId}#{YYYY-MM-DD}", the IST evening the list was made. */
  villageDate: string
  village: string
  date: string
  /** False: the minimum is above 10 C, so there is no list (items is empty). */
  coldNight: boolean
  /** False: no forecast, so a tier-1-only list with forecastMinC and multiplier null. */
  forecastAvailable: boolean
  forecastMinC: number | null
  multiplier: number | null
  forecast: WatchListForecast
  generatedAt: string
  /** Visits from this time on set the statuses; a re-run the same evening keeps it. */
  since: string
  rulesVersion: string
  ashaId?: string | null
  route: {
    budgetMin: number
    usedMin: number
    visitMin: number
    walkKmh: number
    start: string
    /** Tier 1 alone overran her time: still listed in full, flagged to the CHO. */
    tier1Overrun: boolean
  }
  items: WatchListItem[]
  /** Homes that didn't fit her time: block view information, not a WhatsApp task. */
  uncovered: WatchListItem[]
  waSentAt?: string
}

export interface WatchListResponse {
  ok: true
  watchlist: WatchList
}
