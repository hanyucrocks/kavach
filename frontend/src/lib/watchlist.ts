// Tonight's cold-night watch list (GET /watchlist?village=), kept on the phone for offline use.
//
// watchlistFn is Member A's (hand-off Fri 23:00). The v2 plan (§7, §11) gives the top-level
// fields: forecastMinC, multiplier, forecast {source, fetchedAt, place, simulated}, uncovered[],
// generatedAt, and per item personId, score, reasons[], walkMin, tier, dimensions, status,
// attempts. The exact item shape isn't fixed yet, so this reads it defensively: a missing tier
// is tier 2, a missing status is UNVERIFIED. Until the route is live, the screen shows the last
// saved list or, failing that, a sample list that says so.
import { useMemo } from "react"

import type { TriageLevel } from "./triage-core"
import { cachedResource, type FetchState } from "./cached"
import { ASHA_VILLAGE } from "./config"
import { type OutboxEntry, useOutbox } from "./outbox"

export type HomeStatus = "UNVERIFIED" | "VERIFIED" | "UNREACHABLE"

export interface WatchItem {
  personId: string
  tier: 1 | 2
  /** Final score (vulnerability × cold + uncertainty); null when the server sends none (tier 1). */
  score: number | null
  reasons: string[]
  walkMin: number | null
  status: HomeStatus
  attempts: number
  /** Set when this phone has a visit for the person since the list was made. */
  triage?: TriageLevel | null
  /** The phone's newest visit for this person since the list was made. */
  visitId?: string
  /** That visit is still waiting to be sent. */
  queued?: boolean
}

export interface WatchListData {
  forecastMinC: number | null
  multiplier: number | null
  forecast: { source?: string; fetchedAt?: string; place?: string; simulated?: boolean }
  generatedAt: string | null
  items: WatchItem[]
  uncoveredCount: number
}

export interface WatchListView extends WatchListData {
  /** live: fetched now · saved: the last good copy · sample: the route isn't live yet. */
  origin: "live" | "saved" | "sample"
  state: FetchState
  fetchedAt: number | null
  seen: number
  unreachable: number
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined)

function parseItem(raw: unknown): WatchItem | null {
  const o = raw as Record<string, unknown>
  if (!o || typeof o.personId !== "string") return null
  const status = o.status === "VERIFIED" || o.status === "UNREACHABLE" ? o.status : "UNVERIFIED"
  return {
    personId: o.personId,
    tier: Number(o.tier) === 1 ? 1 : 2,
    score: num(o.score),
    reasons: Array.isArray(o.reasons) ? o.reasons.filter((r): r is string => typeof r === "string") : [],
    walkMin: num(o.walkMin),
    status,
    attempts: num(o.attempts) ?? 0,
  }
}

export function parseWatchList(body: unknown): WatchListData | null {
  const b = body as Record<string, unknown>
  // Either the list itself or {ok, watchlist: {...}}.
  const w = (b?.watchlist ?? b?.watchList ?? b) as Record<string, unknown>
  if (!w || !Array.isArray(w.items)) return null
  const f = (w.forecast ?? {}) as Record<string, unknown>
  return {
    forecastMinC: num(w.forecastMinC) ?? num(f.minC),
    multiplier: num(w.multiplier),
    forecast: { source: str(f.source), fetchedAt: str(f.fetchedAt), place: str(f.place), simulated: f.simulated === true },
    generatedAt: str(w.generatedAt) ?? null,
    items: w.items.map(parseItem).filter((i): i is WatchItem => i !== null),
    uncoveredCount: Array.isArray(w.uncovered) ? w.uncovered.length : 0,
  }
}

export const watchList = cachedResource<WatchListData>(
  "kavach.watchlist.v1",
  () => `/watchlist?village=${encodeURIComponent(ASHA_VILLAGE)}`,
  parseWatchList,
)

/**
 * Shown only while watchlistFn isn't live, and labelled "sample". The plan's example (§7 p.11),
 * on the seeded people, with the team's weights.
 */
export const SAMPLE: WatchListData = {
  forecastMinC: 5,
  multiplier: 1.3,
  forecast: { source: "Sample", simulated: true },
  generatedAt: null,
  uncoveredCount: 0,
  items: [
    { personId: "P-001", tier: 1, score: null, reasons: ["Fast breathing Mon", "Follow-up due"], walkMin: 3, status: "UNVERIFIED", attempts: 0 },
    { personId: "P-002", tier: 2, score: 15.6, reasons: ["Lives alone", "COPD", "Kutcha house"], walkMin: 4, status: "UNVERIFIED", attempts: 0 },
    { personId: "P-003", tier: 2, score: 11.4, reasons: ["Heart disease", "Kutcha house", "Check: not seen 9 days"], walkMin: 5, status: "UNVERIFIED", attempts: 0 },
    { personId: "P-004", tier: 2, score: 2.6, reasons: ["Age 1–5"], walkMin: 6, status: "UNVERIFIED", attempts: 0 },
  ],
}

/** Visits more than this before now don't change a sample list's statuses. */
const SAMPLE_WINDOW_MS = 24 * 3600_000

/**
 * The phone's own visits since the list was made change a home's status at once, even offline.
 * The newest visit decides the status; each "Couldn't reach" the server can't have counted yet
 * adds an attempt.
 */
export function withLocalVisits(data: WatchListData, outbox: Record<string, OutboxEntry>, fetchedAt: number | null): WatchItem[] {
  const since = data.generatedAt ? Date.parse(data.generatedAt) : Date.now() - SAMPLE_WINDOW_MS
  const byPerson = new Map<string, OutboxEntry[]>()
  for (const e of Object.values(outbox)) {
    if (e.savedAt < since) continue
    byPerson.set(e.personId, [...(byPerson.get(e.personId) ?? []), e])
  }
  return data.items.map((item) => {
    const visits = (byPerson.get(item.personId) ?? []).sort((a, b) => b.savedAt - a.savedAt)
    const newest = visits[0]
    if (!newest) return item
    const unseenByServer = visits.filter(
      (e) => e.body.outcome === "UNREACHABLE" && (e.state !== "sent" || fetchedAt === null || e.savedAt > fetchedAt),
    ).length
    const seen = newest.body.outcome !== "UNREACHABLE"
    return {
      ...item,
      status: seen ? "VERIFIED" : "UNREACHABLE",
      attempts: item.attempts + unseenByServer,
      triage: seen ? (newest.result?.triage ?? newest.local.triage) : null,
      visitId: newest.visitId,
      queued: newest.state === "queued",
    }
  })
}

export function useWatchList(): WatchListView {
  const snap = watchList.use()
  const outbox = useOutbox()
  return useMemo(() => {
    const data = snap.data ?? SAMPLE
    const origin = snap.data ? (snap.state === "ok" ? "live" : "saved") : "sample"
    const items = withLocalVisits(data, outbox, snap.data ? snap.at : null)
    return {
      ...data,
      items,
      origin,
      state: snap.state,
      fetchedAt: snap.at,
      seen: items.filter((i) => i.status === "VERIFIED").length,
      unreachable: items.filter((i) => i.status === "UNREACHABLE").length,
    }
  }, [snap, outbox])
}
