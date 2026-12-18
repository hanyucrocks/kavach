// The ASHA's household register (GET /people?village=), kept on the phone for offline use.
// Every screen finds a person here; the demo people are the fallback until the first fetch.
import { cachedResource } from "./cached"
import { ASHA_VILLAGE } from "./config"
import { demoPeople } from "./demo"

export interface PersonRecord {
  personId: string
  householdId: string
  firstName: string
  ageGroup: string
  conditions?: string[]
  livesAlone?: boolean
  village?: string
  villageName?: string
  lastVisitAt?: string
}

/** What the screens show for a person. */
export interface PersonView {
  personId: string
  name: string
  householdId: string
  ageGroup: string
  /** The age group in words, e.g. "75+". The register keeps age groups, not birth dates. */
  age: string
  ageHi: string
  kind: "child" | "elder"
}

const AGE: Record<string, { en: string; hi: string; kind: "child" | "elder" }> = {
  lt2m: { en: "< 2 months", hi: "2 महीने से कम", kind: "child" },
  "2to12m": { en: "2–12 months", hi: "2–12 महीने", kind: "child" },
  "1to5y": { en: "1–5 years", hi: "1–5 साल", kind: "child" },
  "60to74y": { en: "60–74 years", hi: "60–74 साल", kind: "elder" },
  "75plus": { en: "75+ years", hi: "75+ साल", kind: "elder" },
}

export const people = cachedResource<PersonRecord[]>(
  "kavach.people.v1",
  () => `/people?village=${encodeURIComponent(ASHA_VILLAGE)}`,
  (body) => {
    const list = (body as { people?: unknown })?.people
    return Array.isArray(list) ? (list as PersonRecord[]) : null
  },
)

function view(p: PersonRecord): PersonView {
  const age = AGE[p.ageGroup] ?? { en: p.ageGroup, hi: p.ageGroup, kind: "elder" as const }
  return { personId: p.personId, name: p.firstName, householdId: p.householdId, ageGroup: p.ageGroup, age: age.en, ageHi: age.hi, kind: age.kind }
}

/** The demo people, until the register has been fetched once. */
const DEMO: Record<string, PersonRecord> = Object.fromEntries(demoPeople.map((p) => [p.personId, p]))

export function lookupPerson(personId: string | null | undefined, list: PersonRecord[] | null): PersonView | null {
  if (!personId) return null
  const p = list?.find((x) => x.personId === personId) ?? DEMO[personId]
  return p ? view(p) : null
}

/** A person by id; a plain stand-in if the phone has never seen them (never throws). */
export function usePerson(personId: string | null | undefined): PersonView {
  const { data } = people.use()
  return (
    lookupPerson(personId, data) ?? {
      personId: personId ?? "",
      name: personId ?? "?",
      householdId: "",
      ageGroup: "",
      age: "",
      ageHi: "",
      kind: "elder",
    }
  )
}
