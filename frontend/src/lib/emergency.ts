// Emergency mode on the phone (plan v2 §9). Works offline: the dial buttons are tel: links (the
// dialer needs no data), and every request to emergencyFn goes through the queue in outbox.ts.
//
// Flow: open → the ASHA taps a dial button (the call comes first) → the time is stamped and
// POST /emergency is queued, which alerts the CHO and block officer once → later calls are
// recorded → after 2 h (demo: 2 min) the app asks "Reached hospital?".
import { useSyncExternalStore } from "react"

import { ASHA_ID } from "./config"
import { DEMO } from "./demo"
import { type Job, localIso, newId, queueJob } from "./outbox"

const KEY = "kavach.emergencies.v1"
/** Matches emergencyFn's CHECK_AFTER_S. */
export const CHECK_AFTER_MS = (DEMO ? 120 : 7200) * 1000
export const NOT_REACHED_REASONS = [
  { id: "no_transport", hi: "वाहन नहीं मिला", en: "No transport" },
  { id: "fog", hi: "कोहरा", en: "Fog" },
  { id: "cost", hi: "खर्च", en: "Cost" },
  { id: "refused", hi: "परिवार ने मना किया", en: "Family refused" },
  { id: "other", hi: "अन्य", en: "Other" },
] as const

export interface Call {
  line: string
  at: string
  /** ms since epoch, for the check timer. */
  ts: number
}

export interface Emergency {
  id: string
  personId: string | null
  signs: string[]
  openedAt: number
  calls: Call[]
  location?: { lat: number; lon: number }
  /** The queued POST /emergency; later requests wait for it. */
  startJob?: string
  /** "Send the alert again" taps: the same POST /emergency, which retries a failed alert. */
  resendJobs?: string[]
  hospital?: { reached: boolean; reason?: string }
}

let store: Record<string, Emergency> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}")
  } catch {
    return {}
  }
})()
const listeners = new Set<() => void>()

function write(next: Record<string, Emergency>) {
  store = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // kept in memory
  }
  listeners.forEach((l) => l())
}

function patch(id: string, p: Partial<Emergency>) {
  const e = store[id]
  if (e) write({ ...store, [id]: { ...e, ...p } })
}

export function useEmergency(id: string): Emergency | undefined {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => store[id],
  )
}

/** Opens emergency mode, reusing the person's open emergency if there is one (one per person). */
export function openEmergency(personId: string | null, signs: string[]): string {
  // With no patient yet (the always-on button), reuse a fresh untouched one: a double tap, or
  // React running the opener twice in development, shouldn't leave an orphan behind.
  const open = personId
    ? Object.values(store).find((e) => e.personId === personId && !e.hospital)
    : Object.values(store).find((e) => !e.personId && !e.calls.length && Date.now() - e.openedAt < 60_000)
  if (open) {
    if (signs.length) patch(open.id, { signs: [...new Set([...open.signs, ...signs])] })
    return open.id
  }
  const id = newId("R")
  write({ ...store, [id]: { id, personId, signs, openedAt: Date.now(), calls: [] } })
  locate(id)
  return id
}

/**
 * Best effort: the phone's pin for the alert. Without it, the household's location is used.
 * Never in demo mode: the API has no login yet, so a visitor's real position would be public.
 */
function locate(id: string) {
  if (DEMO) return
  navigator.geolocation?.getCurrentPosition(
    (pos) => patch(id, { location: { lat: pos.coords.latitude, lon: pos.coords.longitude } }),
    () => {},
    { enableHighAccuracy: false, timeout: 8_000, maximumAge: 300_000 },
  )
}

function queueStart(e: Emergency) {
  const first = e.calls[0]
  const job = queueJob("/emergency", {
    emergencyId: e.id, personId: e.personId, ashaId: ASHA_ID, signs: e.signs,
    line: first.line, calledAt: first.at, ...(e.location ? { location: e.location } : {}),
  })
  patch(e.id, { startJob: job })
  // Later calls made before the start was queued (no patient chosen yet) follow it.
  for (const c of e.calls.slice(1)) queueJob("/emergency/{id}/called", { line: c.line, calledAt: c.at }, job)
}

/** A dial button was tapped: stamp the time; the first call alerts the CHO and block officer. */
export function recordCall(id: string, line: string) {
  const e = store[id]
  if (!e) return
  const call = { line, at: localIso(), ts: Date.now() }
  patch(id, { calls: [...e.calls, call] })
  const now = store[id]
  if (!now.personId) return // waits for "Who is the patient?"
  if (!now.startJob) queueStart(now)
  else queueJob("/emergency/{id}/called", { line: call.line, calledAt: call.at }, now.startJob)
}

export function setPerson(id: string, personId: string) {
  const e = store[id]
  if (!e || e.personId) return
  patch(id, { personId })
  const now = store[id]
  if (now.calls.length && !now.startJob) queueStart(now)
}

export function answerHospital(id: string, reached: boolean, reason?: string) {
  const e = store[id]
  if (!e || e.hospital) return
  patch(id, { hospital: { reached, reason } })
  if (e.startJob) {
    queueJob("/emergency/{id}/hospital", { reached, ...(reason ? { reason } : {}), actorId: ASHA_ID }, e.startJob)
  }
}

/**
 * The ASHA tapped "send the alert again". The same POST /emergency again: the server sees the
 * same id and tries the alert again if it hadn't gone out (A's PR #8 review).
 */
export function resendAlert(id: string, jobs: Record<string, Job>) {
  const e = store[id]
  const start = e?.startJob ? jobs[e.startJob] : undefined
  if (!e || !start) return
  const job = queueJob("/emergency", start.body)
  patch(id, { resendJobs: [...(e.resendJobs ?? []), job] })
}

export type AlertState =
  | "no_call" // nothing dialled yet
  | "no_patient" // dialled, waiting for "Who is the patient?"
  | "waiting" // saved on the phone, not answered yet
  | "sent" // the CHO or the block officer has it
  | "already_reported" // an earlier emergency for this person alerted them
  | "not_delivered" // the server answered: the alert didn't go out
  | "refused" // the server refused the request itself

/** Where the alert stands, from the newest server answer that says (start, later calls, resends). */
export function alertState(e: Emergency, jobs: Record<string, Job>): { state: AlertState; retrying: boolean; error?: string } {
  if (!e.calls.length) return { state: "no_call", retrying: false }
  if (!e.personId || !e.startJob) return { state: "no_patient", retrying: false }
  const start = jobs[e.startJob]
  if (!start) return { state: "waiting", retrying: false }
  if (start.state === "rejected") return { state: "refused", retrying: false, error: start.error }
  const mine = Object.values(jobs).filter((j) => j.id === e.startJob || j.afterJob === e.startJob || e.resendJobs?.includes(j.id))
  const retrying = (e.resendJobs ?? []).some((jid) => jobs[jid]?.state === "queued")
  const answered = mine
    .filter((j) => j.state === "sent" && typeof j.result?.alertSent === "boolean")
    .sort((a, b) => a.savedAt - b.savedAt)
  const newest = answered.at(-1)
  if (!newest) {
    // An answer from before the server reported alertSent on every reply.
    if (start.state === "sent" && start.result?.reused) return { state: "already_reported", retrying }
    return { state: "waiting", retrying }
  }
  if (newest.result?.alertSent) return { state: newest.result.reused ? "already_reported" : "sent", retrying }
  return { state: "not_delivered", retrying }
}
