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

export interface WatchListItem {
  personId: string
  score: number
  reasons: string[]
  walkMin: number
}

export interface WatchList {
  /** "{villageId}#{YYYY-MM-DD}" */
  villageDate: string
  forecastMinC: number
  multiplier: number
  items: WatchListItem[]
  generatedAt: string
  waSentAt?: string
}
