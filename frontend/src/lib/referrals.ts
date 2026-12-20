// The ASHA's side of a referral: poll GET /referrals?asha= until the CHO's answer arrives.
// WhatsApp also brings her the reply (kavach_cho_reply); this shows it in the app as well.
import { useEffect, useMemo, useState } from "react"

import { cachedResource } from "./cached"
import { API_URL, ASHA_ID } from "./config"
import { useOutbox } from "./outbox"

export type ReferralStatus =
  | "PENDING_CHO" | "ADVISED" | "ESCALATED_SLA" | "FOLLOW_UP_DUE" | "COMPLETED" | "NOT_COMPLETED" | "EMERGENCY_OPEN"
export type ChoDecision = "BRING" | "HOME" | "ESC"

/** What referralsFn returns per referral (PLAN-CHANGES row 28). */
export interface ReferralView {
  referralId: string
  status: ReferralStatus
  triage: string
  createdAt: string
  slaDueAt?: string
  choAction?: ChoDecision
  choActionAt?: string
  choVia?: "whatsapp" | "dashboard"
  replySentAt?: string
  escalatedAt?: string
  ashaId?: string
  choActorId?: string
  pathway?: string
  countForTriage?: number
  breathsPerMin?: number
  manualBpm?: number
  method?: "camera" | "tap"
  verification?: string
  /** Set when a follow-up visit closed it; emergencies have hospitalAnsweredAt instead. */
  closedAt?: string
  careReceived?: boolean
  notCompletedReason?: string
  hospitalAnsweredAt?: string
  /** First name and household code for the block view (behind the dashboard). */
  /** Emergencies (kind EMERGENCY): the calls made and the signs ticked. */
  calls?: { line: string; at: string }[]
  signs?: string[]
  person?: { firstName?: string; householdId?: string; ageGroup?: string; village?: string; villageName?: string }
}

/** The advice the ASHA gets for each button: the same words as the WhatsApp reply (docs/TEMPLATES.md). */
export const ADVICE: Record<ChoDecision, { hi: string; en: string }> = {
  BRING: { hi: "आज ही उप-स्वास्थ्य केंद्र लाएँ।", en: "Bring to the health centre today." },
  HOME: { hi: "घर पर देखभाल करें, 48 घंटे बाद फिर से जाँच होगी।", en: "Home care; recheck in 48 hours." },
  ESC: { hi: "केस डॉक्टर को भेजा गया है, उनके जवाब का इंतज़ार करें।", en: "Sent to a doctor; wait for their reply." },
}

const ANSWERED = new Set<ReferralStatus>(["ADVISED", "FOLLOW_UP_DUE", "COMPLETED", "NOT_COMPLETED"])
const POLL_MS = 10_000

/** A referral the CHO has answered and no follow-up visit has closed yet. */
export interface OpenFollowUp {
  referralId: string
  personId: string
  /** The recheck is due (48 h; demo 2 min), not only answered. */
  due: boolean
  choAction: ChoDecision
  choActionAt?: string
}

// Kept on the phone, so the question also shows offline. Ids and the advice only, no names.
const followUps = cachedResource<OpenFollowUp[]>(
  "kavach.followups.v1",
  () => `/referrals?asha=${encodeURIComponent(ASHA_ID)}`,
  (body) => {
    const list = (body as { referrals?: unknown })?.referrals
    if (!Array.isArray(list)) return null
    return (list as (ReferralView & { personId: string })[])
      .filter((r) => (r.status === "ADVISED" || r.status === "FOLLOW_UP_DUE") && r.choAction && r.choAction in ADVICE)
      .map((r) => ({ referralId: r.referralId, personId: r.personId, due: r.status === "FOLLOW_UP_DUE", choAction: r.choAction!, choActionAt: r.choActionAt }))
  },
)

export const refreshFollowUps = () => followUps.refresh()

/** The open follow-ups, newest first, without those a visit on this phone already answered. */
export function useFollowUps(): OpenFollowUp[] {
  const { data } = followUps.use()
  const outbox = useOutbox()
  useEffect(() => void followUps.refresh(), [])
  return useMemo(() => {
    const answered = new Set(Object.values(outbox).filter((e) => e.state !== "rejected").map((e) => e.body.referralId))
    return (data ?? []).filter((r) => !answered.has(r.referralId))
  }, [data, outbox])
}

/** This person's newest open follow-up. */
export function useFollowUp(personId: string): OpenFollowUp | undefined {
  return useFollowUps().find((r) => r.personId === personId)
}

/** Polls while the CHO hasn't answered; stops once there is an answer. Returns undefined until the first load. */
export function useReferral(referralId: string | null | undefined): ReferralView | undefined {
  const [ref, setRef] = useState<ReferralView>()

  useEffect(() => {
    if (!referralId || !API_URL) return
    let stop = false
    let timer: ReturnType<typeof setTimeout>

    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/referrals?asha=${encodeURIComponent(ASHA_ID)}`)
        const data = await res.json()
        const found = (data.referrals as ReferralView[] | undefined)?.find((r) => r.referralId === referralId)
        if (!stop && found) setRef(found)
        if (found && ANSWERED.has(found.status)) return
      } catch {
        // Offline: try again later.
      }
      if (!stop) timer = setTimeout(load, POLL_MS)
    }
    void load()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [referralId])

  return ref
}

export function isAnswered(r: ReferralView | undefined): boolean {
  return !!r && ANSWERED.has(r.status) && !!r.choAction
}
