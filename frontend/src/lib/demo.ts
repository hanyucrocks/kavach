// Static placeholder content for the skeleton screens, labelled demo.
// Replace with API data once the endpoints exist (docs/SPEC.md section 1).
import type { Triage } from "./api-types"

/** Demo mode is on unless VITE_DEMO_MODE=false (mirrors the backend's DemoMode). */
export const DEMO = import.meta.env.VITE_DEMO_MODE !== "false"

export interface DemoWatchItem {
  personId: string
  kind: "child" | "elder"
  /** As in the seed data and triage_rules.json: lt2m, 2to12m, 1to5y, 60to74y, 75plus. */
  ageGroup: string
  name: string
  age: string
  reasons: string[]
  baseScore: number
  walkMin: number
}

// The example from plan section 7.
export const demoWatchList = {
  forecastMinC: 5,
  multiplier: 1.3,
  homesTotal: 6,
  items: [
    { personId: "P-001", kind: "child", ageGroup: "lt2m", name: "Baby of Sunita", age: "6 weeks", reasons: ["Fast breathing Mon"], baseScore: 10, walkMin: 3 },
    { personId: "P-002", kind: "elder", ageGroup: "75plus", name: "Ramdeen", age: "82", reasons: ["Lives alone", "COPD"], baseScore: 10, walkMin: 4 },
    { personId: "P-003", kind: "elder", ageGroup: "75plus", name: "Kamla Devi", age: "77", reasons: ["Heart disease", "Unseen 9 d"], baseScore: 7, walkMin: 5 },
  ] satisfies DemoWatchItem[],
}

export interface DemoQueueRow {
  referralId: string
  firstName: string
  household: string
  ageGroup: string
  breathsPerMin: number | null
  triage: Triage
  waitingMin: number
  asha: string
}

// Sorted by triage, then wait time, as the dashboard will be.
export const demoQueue: DemoQueueRow[] = [
  { referralId: "R-042", firstName: "Baby of Sunita", household: "H-07", ageGroup: "< 2 months", breathsPerMin: 64, triage: "RED", waitingMin: 18, asha: "Meena" },
  { referralId: "R-043", firstName: "Ramdeen", household: "H-12", ageGroup: "75+", breathsPerMin: 26, triage: "RED", waitingMin: 6, asha: "Meena" },
  { referralId: "R-039", firstName: "Guddu", household: "H-03", ageGroup: "1–5 years", breathsPerMin: 44, triage: "YELLOW", waitingMin: 41, asha: "Meena" },
]

export function demoPerson(personId: string): DemoWatchItem {
  return demoWatchList.items.find((p) => p.personId === personId) ?? demoWatchList.items[0]
}
