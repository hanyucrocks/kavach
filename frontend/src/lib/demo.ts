// Static placeholder content for the skeleton screens, labelled demo.
// Replace with API data once the endpoints exist (docs/SPEC.md section 1).
import type { Triage } from "./api-types"

/** Demo mode is on unless VITE_DEMO_MODE=false (mirrors the backend's DemoMode). */
export const DEMO = import.meta.env.VITE_DEMO_MODE !== "false"

/** The seeded people the sample watch list and the screens fall back to before the register loads. */
export const demoPeople = [
  { personId: "P-001", householdId: "H-07", firstName: "Baby of Sunita", ageGroup: "lt2m" },
  { personId: "P-002", householdId: "H-12", firstName: "Ramdeen", ageGroup: "75plus" },
  { personId: "P-003", householdId: "H-15", firstName: "Kamla Devi", ageGroup: "75plus" },
  { personId: "P-004", householdId: "H-03", firstName: "Guddu", ageGroup: "1to5y" },
]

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
