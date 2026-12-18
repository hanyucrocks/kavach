// The ASHA's side of a referral: poll GET /referrals?asha= until the CHO's answer arrives.
// WhatsApp also brings her the reply (kavach_cho_reply); this shows it in the app as well.
import { useEffect, useState } from "react"

import { API_URL, ASHA_ID } from "./config"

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
