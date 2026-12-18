// Fictional demo block for the landing page's illustrations. Not from the API and not real
// people: a made-up block of 30 households and 3 ASHAs. The four first names are the app's own
// demo seed; every other home shows only its code. Reasons use watchlistFn's wording, and the
// statuses are the API's own (docs/SPEC.md), so the pictures match what the software shows.

export type Asha = "Meena" | "Rekha" | "Pooja"
export type ListState = "t1" | "t2" | "nc" | "off"
export type HomeStatus = "VERIFIED" | "UNVERIFIED" | "UNREACHABLE"

export interface Home {
  code: string
  asha: Asha
  /** Position on the schematic map, in a 100 × 64 box. Not real coordinates. */
  x: number
  y: number
  list: ListState
  status: HomeStatus | null
  supportNeeded?: boolean
  firstName?: string
  who?: string
  reasons?: string[]
  score?: number
}

export const ASHAS: Asha[] = ["Meena", "Rekha", "Pooja"]

export const STATUS_WORD: Record<HomeStatus, string> = {
  VERIFIED: "Verified",
  UNVERIFIED: "Unverified",
  UNREACHABLE: "Unreachable",
}

const h = (
  code: string,
  asha: Asha,
  x: number,
  y: number,
  list: ListState,
  status: HomeStatus | null,
  extra: Partial<Home> = {},
): Home => ({ code, asha, x, y, list, status, ...extra })

export const HOMES: Home[] = [
  h("H-01", "Meena", 12, 18, "t2", "VERIFIED", { reasons: ["Age 60-74", "Asthma"], score: 6.5 }),
  h("H-02", "Meena", 18, 9, "off", null),
  h("H-03", "Meena", 22, 25, "t1", "UNREACHABLE", {
    firstName: "Guddu",
    who: "Age 1-5",
    reasons: ["Referral open", "Check: couldn't reach Thu"],
  }),
  h("H-04", "Meena", 8, 33, "t2", "VERIFIED", { reasons: ["Age 2-12 months", "Unsafe heating"], score: 7.8 }),
  h("H-05", "Meena", 15, 44, "off", null),
  h("H-06", "Meena", 27, 37, "t2", "UNVERIFIED", {
    who: "Age 1-5",
    reasons: ["Kutcha house", "No warm bedding", "Check: not seen 8 days"],
    score: 8.8,
    supportNeeded: true,
  }),
  h("H-07", "Meena", 31, 15, "t1", "VERIFIED", {
    firstName: "Baby of Sunita",
    who: "Under 2 months",
    reasons: ["Fast breathing Thu, RED"],
  }),
  h("H-08", "Meena", 34, 45, "t2", "VERIFIED", { reasons: ["Age 75+", "Heart disease"], score: 7.8 }),
  h("H-09", "Meena", 11, 54, "nc", "UNVERIFIED", { reasons: ["Age 60-74"], score: 2.6 }),
  h("H-10", "Meena", 24, 56, "off", null),
  h("H-11", "Meena", 37, 27, "t2", "VERIFIED", { reasons: ["Age 75+", "Outdoors at night"], score: 7.8 }),
  h("H-12", "Meena", 39, 53, "t2", "VERIFIED", {
    firstName: "Ramdeen",
    who: "Age 75+",
    reasons: ["Lives alone", "No warm bedding", "Check: not seen 9 days"],
    score: 12.7,
    supportNeeded: true,
  }),
  h("H-13", "Rekha", 45, 11, "t1", "UNVERIFIED", { reasons: ["Follow-up due"] }),
  h("H-14", "Rekha", 53, 7, "t2", "VERIFIED", { reasons: ["Age 2-12 months"], score: 5.2 }),
  h("H-15", "Rekha", 59, 18, "t2", "VERIFIED", {
    firstName: "Kamla Devi",
    who: "Age 75+",
    reasons: ["Lives alone", "Unsafe heating"],
    score: 11.7,
    supportNeeded: true,
  }),
  h("H-16", "Rekha", 46, 25, "off", null),
  h("H-17", "Rekha", 65, 27, "t2", "UNVERIFIED", { reasons: ["Temporary shelter", "Check: never visited"], score: 3.6 }),
  h("H-18", "Rekha", 51, 45, "t2", "VERIFIED", { reasons: ["Age 1-5", "No warm bedding"], score: 5.2 }),
  h("H-19", "Rekha", 61, 40, "off", null),
  h("H-20", "Rekha", 45, 55, "nc", "UNVERIFIED", { reasons: ["Age 60-74"], score: 2.6 }),
  h("H-21", "Rekha", 57, 57, "t1", "UNREACHABLE", { reasons: ["Danger sign Wed, RED", "Check: couldn't reach Thu"] }),
  h("H-22", "Rekha", 67, 50, "off", null),
  h("H-23", "Pooja", 74, 13, "t2", "VERIFIED", { reasons: ["Age 1-5", "Kutcha house"], score: 5.2 }),
  h("H-24", "Pooja", 84, 9, "off", null),
  h("H-25", "Pooja", 91, 21, "t1", "VERIFIED", { reasons: ["Fast breathing Thu, YELLOW"] }),
  h("H-26", "Pooja", 79, 31, "t2", "UNVERIFIED", { reasons: ["Age 75+", "No caregiver"], score: 9.1 }),
  h("H-27", "Pooja", 89, 38, "off", null),
  h("H-28", "Pooja", 75, 46, "t2", "VERIFIED", { reasons: ["Age 60-74", "COPD"], score: 6.5 }),
  h("H-29", "Pooja", 86, 53, "nc", "UNREACHABLE", { reasons: ["Age 60-74", "Check: couldn't reach Wed"], score: 3.6 }),
  h("H-30", "Pooja", 94, 48, "off", null),
]

/** The village centre, where each route starts (watchlistFn: Staff has no location). */
export const CENTRE = { x: 50, y: 34 }

/** Meena's walking order tonight: tier 1 first, then risk per minute of walking. */
export const MEENA_ROUTE = ["H-07", "H-03", "H-11", "H-12", "H-08", "H-06", "H-04", "H-01"]

export type ReferralStatus =
  | "PENDING_CHO"
  | "ADVISED"
  | "ESCALATED_SLA"
  | "FOLLOW_UP_DUE"
  | "COMPLETED"
  | "NOT_COMPLETED"
  | "EMERGENCY_OPEN"

export interface Referral {
  id: string
  home: string
  asha: Asha
  triage: "EMERGENCY" | "RED" | "YELLOW"
  status: ReferralStatus
  bpm: number | null
  note: string
}

export const REFERRALS: Referral[] = [
  { id: "E-003", home: "H-28", asha: "Pooja", triage: "EMERGENCY", status: "EMERGENCY_OPEN", bpm: null, note: "2-hour hospital check at 21:05" },
  { id: "R-042", home: "H-07", asha: "Meena", triage: "RED", status: "PENDING_CHO", bpm: 64, note: "Waiting 18 min" },
  { id: "R-044", home: "H-13", asha: "Rekha", triage: "YELLOW", status: "ESCALATED_SLA", bpm: 46, note: "No CHO reply in time" },
  { id: "R-043", home: "H-12", asha: "Meena", triage: "RED", status: "ADVISED", bpm: 26, note: "आज लाएँ · bring today" },
  { id: "R-040", home: "H-25", asha: "Pooja", triage: "RED", status: "ADVISED", bpm: 52, note: "डॉक्टर को भेजें · send to doctor" },
  { id: "R-039", home: "H-03", asha: "Meena", triage: "YELLOW", status: "FOLLOW_UP_DUE", bpm: 44, note: "Recheck due today" },
  { id: "R-036", home: "H-15", asha: "Rekha", triage: "YELLOW", status: "COMPLETED", bpm: 32, note: "Reached the centre" },
  { id: "R-034", home: "H-23", asha: "Pooja", triage: "YELLOW", status: "COMPLETED", bpm: 42, note: "Home care, recovered" },
  { id: "R-031", home: "H-18", asha: "Rekha", triage: "RED", status: "NOT_COMPLETED", bpm: 48, note: "Reason: no transport" },
]

export const REFERRAL_STATUS_TEXT: Record<ReferralStatus, string> = {
  EMERGENCY_OPEN: "Emergency open",
  PENDING_CHO: "Waiting for CHO",
  ESCALATED_SLA: "Escalated",
  ADVISED: "Advised",
  FOLLOW_UP_DUE: "Follow-up due",
  COMPLETED: "Completed",
  NOT_COMPLETED: "Not completed",
}

export const OPEN_STATUSES: ReferralStatus[] = ["EMERGENCY_OPEN", "PENDING_CHO", "ESCALATED_SLA", "ADVISED", "FOLLOW_UP_DUE"]

export interface FeedEvent {
  time: string
  asha: Asha | null
  tone: "info" | "good" | "warn" | "alert"
  text: string
}

export const FEED: FeedEvent[] = [
  { time: "18:00", asha: null, tone: "info", text: "Cold night (5 °C): watch lists sent on WhatsApp to 3 ASHAs" },
  { time: "18:20", asha: "Meena", tone: "alert", text: "H-07 · RED · case sent to the CHO" },
  { time: "18:34", asha: "Meena", tone: "good", text: "H-12 · CHO chose “आज लाएँ” · advice sent to Meena" },
  { time: "18:41", asha: "Rekha", tone: "warn", text: "H-21 · couldn't reach · attempt 2 · unreached, high risk" },
  { time: "18:52", asha: "Rekha", tone: "warn", text: "R-044 · no CHO reply in time · block officer alerted" },
  { time: "19:05", asha: "Pooja", tone: "alert", text: "H-28 · EMERGENCY · CHO and block officer alerted once" },
  { time: "19:10", asha: "Rekha", tone: "good", text: "H-15 · follow-up: reached the centre · COMPLETED" },
  { time: "19:18", asha: "Meena", tone: "info", text: "H-04 · visit saved offline · sent when back online" },
]

export const ALERTS = [
  { tone: "alert" as const, title: "Emergency · H-28", text: "2-hour “reached hospital?” check due 21:05" },
  { tone: "warn" as const, title: "Escalated · R-044", text: "No CHO reply in time. Waiting for the block officer" },
  { tone: "warn" as const, title: "Unreached, high risk · H-21", text: "Tier 1, two attempts, still not seen" },
  { tone: "info" as const, title: "Not completed · R-031", text: "Reason recorded: no transport" },
]

/** Next five nights' minimum, °C. Fictional, for the hero sparkline only. */
export const NIGHTS = [
  { day: "Fri", minC: 9 },
  { day: "Sat", minC: 5 },
  { day: "Sun", minC: 4 },
  { day: "Mon", minC: 6 },
  { day: "Tue", minC: 8 },
]

export function homeByCode(code: string): Home | undefined {
  return HOMES.find((x) => x.code === code)
}

export function homeLabel(code: string): string {
  const home = homeByCode(code)
  return home?.firstName ? `${code} · ${home.firstName}` : code
}
