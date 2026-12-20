// Block view data: the referral lists for the CHO and block officer, and the backup reply.
// GET /referrals?status= and POST /referrals/{id}/reply (referralsFn, PLAN-CHANGES rows 28 and 31).
import { useCallback, useEffect, useState } from "react"

import { API_URL } from "./config"
import type { ChoDecision, ReferralStatus, ReferralView } from "./referrals"

export const LIST_STATUSES: ReferralStatus[] = ["EMERGENCY_OPEN", "PENDING_CHO", "ESCALATED_SLA", "ADVISED", "FOLLOW_UP_DUE", "NOT_COMPLETED", "COMPLETED"]
const POLL_MS = 15_000

export type Viewer = "CHO" | "BLOCK"

/** There is no login yet (decision D1): the seed data's staff stand in for the person at the screen. */
export const VIEWER_ID: Record<Viewer, string> = { CHO: "S-CHO-01", BLOCK: "S-BLOCK-01" }
export const STAFF_NAME: Record<string, string> = {
  "S-ASHA-01": "Meena",
  "S-CHO-01": "CHO",
  "S-BLOCK-01": "Block officer",
}

/** Who may answer what: the same rule as referralsFn apply_decision. */
export function mayAnswer(viewer: Viewer, status: ReferralStatus): boolean {
  if (status === "PENDING_CHO") return viewer === "CHO"
  if (status === "ESCALATED_SLA") return true
  return false
}

export interface BlockLists {
  lists: Record<string, ReferralView[]>
  loadedAt?: number
  error?: string
  /** No API URL set: nothing to load. */
  offline: boolean
  reload: () => void
}

export function useBlockLists(): BlockLists {
  const [lists, setLists] = useState<Record<string, ReferralView[]>>({})
  const [loadedAt, setLoadedAt] = useState<number>()
  const [error, setError] = useState<string>()
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    if (!API_URL) return
    let stop = false
    const load = async () => {
      try {
        const entries = await Promise.all(
          LIST_STATUSES.map(async (st) => {
            const res = await fetch(`${API_URL}/referrals?status=${st}`)
            if (!res.ok) throw new Error(`http_${res.status}`)
            const data = await res.json()
            return [st, (data.referrals ?? []) as ReferralView[]] as const
          }),
        )
        if (stop) return
        setLists(Object.fromEntries(entries))
        setLoadedAt(Date.now())
        setError(undefined)
      } catch (e) {
        if (!stop) setError(e instanceof Error && e.message.startsWith("http_") ? e.message : "offline")
      }
    }
    void load()
    const timer = setInterval(load, POLL_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [tick])

  return { lists, loadedAt, error, offline: !API_URL, reload }
}

export type ReplyOutcome = { ok: true } | { ok: false; reason: string }

/** The backup for the WhatsApp buttons. */
export async function sendReply(referralId: string, decision: ChoDecision, actorId: string): Promise<ReplyOutcome> {
  try {
    const res = await fetch(`${API_URL}/referrals/${encodeURIComponent(referralId)}/reply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision, actorId }),
    })
    const data = await res.json().catch(() => ({}))
    return res.ok && data.ok ? { ok: true } : { ok: false, reason: data.reason ?? `http_${res.status}` }
  } catch {
    return { ok: false, reason: "offline" }
  }
}

/** Minutes since an ISO time, at least 0. */
export function minutesSince(iso: string | undefined, now: number): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 60_000))
}
