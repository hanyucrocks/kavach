// Send-when-online queue for visits (v2: offline capture is core).
//
// saveVisit() is the hand-off from the Measure screen: it makes the visitId, works out triage
// on the phone with the same rules as the server, and stores the visit here before anything is
// sent. The queue then posts it to POST /visits whenever the phone is online, retrying with
// backoff. visitsFn is idempotent on visitId, so a retry after a lost response is safe.
//
// Stored in localStorage on the ASHA's phone: ids, counts, signs and triage. No names.
import { useSyncExternalStore } from "react"

import type { RefusalReason } from "./api-types"
import { API_URL, ASHA_ID } from "./config"
import type { HomeAnswers, Readiness, SupportKind } from "./homecheck"
import { rules } from "./rules"
import type { TriageLevel } from "./triage-core"

const KEY = "kavach.outbox.v1"
const KEEP_SENT_MS = 7 * 24 * 3600 * 1000
const TIMEOUT_MS = 15_000
const POLL_MS = 20_000
const MAX_BACKOFF_MS = 5 * 60_000

/** What one breath count produces. Same shape as A's CaptureOutcome (frontend/src/asha/capture/outcome.ts). */
export interface Measurement {
  method: "camera" | "tap"
  breathsPerMin: number
  manualBpm?: number
  confidence?: number
  estimates?: { fft: number; peaks: number }
  consentAt?: string
  quality: "PASS" | "REFUSED" | "NOT_USED"
  refusals: RefusalReason[]
  verification: "UNVERIFIED" | "CONFIRMED" | "DISAGREED" | "MANUAL"
  algoVersion?: string
}

/** POST /visits request (docs/VISITS-API.md). */
export interface VisitBody {
  visitId: string
  personId: string
  ashaId: string
  ts: string
  outcome: "SEEN" | "UNREACHABLE"
  dangerSigns?: string[]
  measurement?: Measurement | null
  clientTriage?: TriageLevel
  attemptNote?: "nobody_home" | "refused" | "other"
  caregiverAsked?: boolean
  /** A follow-up visit: the earlier referral, and whether the advised care happened. */
  referralId?: string
  careReceived?: boolean
  notCompletedReason?: NotCompletedReason
  /** The winter-readiness check: only what she answered. */
  readiness?: Readiness
  supportNeeded?: { kind: SupportKind }[]
}

export type NotCompletedReason = "no_transport" | "fog" | "cost" | "refused" | "other"

/** The ASHA's answer about an earlier referral, saved with the visit. It closes that referral. */
export interface FollowUpAnswer {
  referralId: string
  careReceived: boolean
  notCompletedReason?: NotCompletedReason
}

/** POST /visits response. */
export interface VisitResult {
  ok: true
  visitId: string
  outcome: "SEEN" | "UNREACHABLE"
  triage: TriageLevel | null
  reasons: string[]
  countForTriage: number | null
  referralId: string | null
  /** The earlier referral this follow-up visit closed. */
  closedReferral?: { referralId: string; status: "COMPLETED" | "NOT_COMPLETED" } | null
  openEmergency: boolean
  /** The camera count alone raised the triage: saved, but no referral until a hand count confirms it. */
  handCountNeeded?: boolean
  rulesVersion: string
  duplicate: boolean
}

export type EntryState = "queued" | "sent" | "rejected"

export interface OutboxEntry {
  visitId: string
  personId: string
  ageGroup: string
  body: VisitBody
  /** Triage worked out on the phone, shown at once; the server's replaces it once sent. */
  local: { triage: TriageLevel | null; reasons: string[]; countForTriage: number | null; handCountNeeded?: boolean }
  state: EntryState
  attempts: number
  nextTryAt: number
  savedAt: number
  result?: VisitResult
  /** Why the last try failed: "offline", "server_error", "no_api_url", or the server's reason. */
  error?: string
}

type Outbox = Record<string, OutboxEntry>

// ---------------------------------------------------------------- store

let cache: Outbox = load()
const listeners = new Set<() => void>()

function load(): Outbox {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Outbox
    const cutoff = Date.now() - KEEP_SENT_MS
    return Object.fromEntries(Object.entries(all).filter(([, e]) => e.state !== "sent" || e.savedAt > cutoff))
  } catch {
    return {}
  }
}

function write(next: Outbox) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the visit stays in memory and is still sent while the app is open.
  }
  listeners.forEach((l) => l())
}

function update(visitId: string, patch: Partial<OutboxEntry>) {
  const e = cache[visitId]
  if (e) write({ ...cache, [visitId]: { ...e, ...patch } })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useOutbox(): Outbox {
  return useSyncExternalStore(subscribe, () => cache)
}

export function useVisit(visitId: string): OutboxEntry | undefined {
  return useOutbox()[visitId]
}

/** Visits saved on the phone and not yet accepted by the server. */
export function usePendingCount(): number {
  const all = useOutbox()
  const queuedJobs = useJobs()
  return Object.values(all).filter((e) => e.state === "queued").length
    + Object.values(queuedJobs).filter((j) => j.state === "queued").length
}

// ---------------------------------------------------------------- saving

/** A phone-made id: the prefix plus a UUID (or a time-and-random fallback on old browsers). */
export function newId(prefix: "V" | "R"): string {
  const rand = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${prefix}-${rand}`
}

function newVisitId(): string {
  return newId("V")
}

/** The time with the phone's own offset, so the record reads in IST. */
export function localIso(d = new Date()): string {
  const off = -d.getTimezoneOffset()
  const sign = off >= 0 ? "+" : "-"
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, "0")
  const local = new Date(d.getTime() + off * 60_000).toISOString().slice(0, 19)
  return `${local}${sign}${pad(off / 60)}:${pad(off % 60)}`
}

function enqueue(entry: OutboxEntry): string {
  write({ ...cache, [entry.visitId]: entry })
  void flush()
  return entry.visitId
}

/**
 * v2 §6: a camera count is never the only evidence for a referral. Same rule as visitsFn's
 * hand_count_needed(): an unconfirmed camera count, no sign, and a RED or YELLOW result.
 */
export function handCountNeeded(m: Measurement | null | undefined, signs: string[], triage: TriageLevel): boolean {
  return !!m && m.method === "camera" && m.verification === "UNVERIFIED" && m.manualBpm === undefined
    && signs.length === 0 && (triage === "RED" || triage === "YELLOW")
}

/** The triage of a measurement, and the count that set it: the worse of the camera and hand counts. */
export function triageOf(ageGroup: string, m: Measurement | null | undefined, signs: string[]) {
  const counts = [m?.breathsPerMin, m?.manualBpm].filter((c) => c !== undefined)
  return rules.triageCounts(ageGroup, counts, signs)
}

/**
 * The Measure screen's hand-off. Saves the visit on the phone first, then sends it.
 * Returns the visitId: open /result/:visitId, or emergency mode when the triage is EMERGENCY.
 */
export function saveVisit(input: {
  personId: string
  ageGroup: string
  dangerSigns: string[]
  measurement: Measurement | null
  followUp?: FollowUpAnswer | null
  home?: HomeAnswers
}): { visitId: string; triage: TriageLevel } {
  const { count, ...local } = triageOf(input.ageGroup, input.measurement, input.dangerSigns)
  const visitId = newVisitId()
  const body: VisitBody = {
    visitId,
    personId: input.personId,
    ashaId: ASHA_ID,
    ts: localIso(),
    outcome: "SEEN",
    dangerSigns: [...new Set(input.dangerSigns)],
    measurement: input.measurement,
    clientTriage: local.triage,
    ...input.followUp,
    ...(input.home && Object.keys(input.home.readiness).length > 0 && { readiness: input.home.readiness }),
    ...(input.home && input.home.needs.length > 0 && { supportNeeded: input.home.needs.map((kind) => ({ kind })) }),
  }
  enqueue({
    visitId, personId: input.personId, ageGroup: input.ageGroup, body,
    local: { ...local, countForTriage: count, handCountNeeded: handCountNeeded(input.measurement, body.dangerSigns ?? [], local.triage) },
    state: "queued", attempts: 0, nextTryAt: 0, savedAt: Date.now(),
  })
  return { visitId, triage: local.triage }
}

/** The "Couldn't reach" button: an UNREACHABLE visit, so the home carries over to the next list. */
export function saveUnreachable(input: {
  personId: string
  ageGroup: string
  attemptNote: "nobody_home" | "refused" | "other"
  caregiverAsked: boolean
}): string {
  const visitId = newVisitId()
  return enqueue({
    visitId, personId: input.personId, ageGroup: input.ageGroup,
    body: {
      visitId, personId: input.personId, ashaId: ASHA_ID, ts: localIso(), outcome: "UNREACHABLE",
      attemptNote: input.attemptNote, caregiverAsked: input.caregiverAsked,
    },
    local: { triage: null, reasons: [], countForTriage: null },
    state: "queued", attempts: 0, nextTryAt: 0, savedAt: Date.now(),
  })
}

// ---------------------------------------------------------------- sending

/** Errors a retry can't fix: the visit itself is wrong. Everything else is retried. */
const PERMANENT = new Set([400, 404, 409, 422])

async function postJson(path: string, body: unknown): Promise<{ state?: EntryState; result?: unknown; error?: string }> {
  if (!API_URL) return { error: "no_api_url" }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok) return { state: "sent", result: data, error: undefined }
    if (PERMANENT.has(res.status)) return { state: "rejected", error: data.reason ?? `http_${res.status}` }
    return { error: "server_error" }
  } catch {
    return { error: "offline" }
  } finally {
    clearTimeout(timer)
  }
}

async function send(e: OutboxEntry): Promise<Partial<OutboxEntry>> {
  const out = await postJson("/visits", e.body)
  return { ...out, result: out.result as VisitResult | undefined }
}

// ---------------------------------------------------------------- other requests (jobs)
// Emergency requests use the same queue: saved first, sent when online, retried with backoff.
// A job can wait for an earlier job (afterJob): its path takes that job's result id, because the
// server may answer with a different id (say, a reused open emergency).

const JOBS_KEY = "kavach.jobs.v1"

export interface Job {
  id: string
  /** Path to POST; "{id}" is replaced by the afterJob result's emergencyId. */
  path: string
  body: Record<string, unknown>
  afterJob?: string
  state: EntryState
  attempts: number
  nextTryAt: number
  savedAt: number
  result?: Record<string, unknown>
  error?: string
}

let jobs: Record<string, Job> = (() => {
  try {
    const all = JSON.parse(localStorage.getItem(JOBS_KEY) ?? "{}") as Record<string, Job>
    const cutoff = Date.now() - KEEP_SENT_MS
    return Object.fromEntries(Object.entries(all).filter(([, j]) => j.state !== "sent" || j.savedAt > cutoff))
  } catch {
    return {}
  }
})()

function writeJobs(next: Record<string, Job>) {
  jobs = next
  try {
    localStorage.setItem(JOBS_KEY, JSON.stringify(next))
  } catch {
    // as for visits: kept in memory
  }
  listeners.forEach((l) => l())
}

function updateJob(id: string, patch: Partial<Job>) {
  const j = jobs[id]
  if (j) writeJobs({ ...jobs, [id]: { ...j, ...patch } })
}

/** Queues a POST and tries to send it at once. Returns the job id. */
export function queueJob(path: string, body: Record<string, unknown>, afterJob?: string): string {
  const id = newId("V").replace(/^V-/, "J-")
  writeJobs({ ...jobs, [id]: { id, path, body, afterJob, state: "queued", attempts: 0, nextTryAt: 0, savedAt: Date.now() } })
  void flush()
  return id
}

export function useJobs(): Record<string, Job> {
  return useSyncExternalStore(subscribe, () => jobs)
}

async function sendJob(j: Job): Promise<Partial<Job> | null> {
  let path = j.path
  if (j.afterJob) {
    const before = jobs[j.afterJob]
    if (!before || before.state !== "sent") return null // wait: not an attempt
    path = path.replace("{id}", encodeURIComponent(String(before.result?.emergencyId ?? "")))
  }
  const out = await postJson(path, j.body)
  return { ...out, result: out.result as Record<string, unknown> | undefined }
}

let flushing: Promise<void> | null = null
let flushAgain = false

/**
 * Sends everything queued that is due. One run at a time; safe to call as often as you like.
 * Emergency jobs go first: v2 §9 (E4) says the alert skips the queue, so it never waits behind
 * the day's saved visits on a weak network. Anything queued during a run gets a run of its own.
 */
export function flush(force = false): Promise<void> {
  if (flushing) {
    flushAgain = true
    return flushing
  }
  flushing = (async () => {
    const runStart = Date.now()
    const dueJobs = Object.values(jobs)
      .filter((j) => j.state === "queued" && (force || j.nextTryAt <= Date.now()))
      .sort((a, b) => a.savedAt - b.savedAt)
    for (const j of dueJobs) {
      const patch = await sendJob(jobs[j.id] ?? j)
      if (patch === null) continue
      const attempts = j.attempts + 1
      const backoff = Math.min(MAX_BACKOFF_MS, 5_000 * 2 ** Math.min(attempts, 10))
      updateJob(j.id, { ...patch, attempts, nextTryAt: patch.state ? 0 : Date.now() + backoff })
      if (patch.error === "offline" || patch.error === "no_api_url") return // the rest would fail the same way
    }
    const due = Object.values(cache)
      .filter((e) => e.state === "queued" && (force || e.nextTryAt <= Date.now()))
      .sort((a, b) => a.savedAt - b.savedAt)
    for (const e of due) {
      // An emergency queued meanwhile goes before the next visit.
      // (flushAgain then starts the next run, jobs first.)
      if (Object.values(jobs).some((j) => j.state === "queued" && j.savedAt >= runStart)) break
      const patch = await send(e)
      const attempts = e.attempts + 1
      const backoff = Math.min(MAX_BACKOFF_MS, 5_000 * 2 ** Math.min(attempts, 10))
      update(e.visitId, { ...patch, attempts, nextTryAt: patch.state ? 0 : Date.now() + backoff })
      if (patch.error === "offline" || patch.error === "no_api_url") return
    }
  })().finally(() => {
    flushing = null
    if (flushAgain) {
      flushAgain = false
      void flush()
    }
  })
  return flushing
}

/** Send one visit again now: the "Try again" button, also for a visit the server refused. */
export function retry(visitId: string) {
  update(visitId, { state: "queued", nextTryAt: 0 })
  void flush(true)
}

let started = false

/** Call once at app start: sends on start, when the phone comes online, when the app is reopened, and every 20 s. */
export function startOutbox() {
  if (started) return
  started = true
  void flush(true)
  window.addEventListener("online", () => void flush(true))
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush(true)
  })
  setInterval(() => void flush(), POLL_MS)
}
