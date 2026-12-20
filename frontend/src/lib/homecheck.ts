// The winter-readiness check at the door and what the home needs (plan v2 §4 step 7, PLAN-CHANGES
// row 29). It goes with the visit: visitsFn updates the home's details, which tonight's list scores,
// and the block view shows the requests. The values are visitsFn's READINESS and SUPPORT_KINDS.

export interface Readiness {
  warmBedding?: boolean
  heating?: "none" | "safe" | "unsafe"
  shelter?: "pucca" | "kutcha" | "temporary"
  outdoorExposure?: boolean
  caregiver?: boolean
}

export type SupportKind = "blanket" | "warm_clothes" | "safe_heating"

export interface HomeAnswers {
  readiness: Readiness
  needs: SupportKind[]
}

export const NO_ANSWERS: HomeAnswers = { readiness: {}, needs: [] }

export const SUPPORT: Record<SupportKind, { hi: string; en: string }> = {
  blanket: { hi: "कंबल", en: "Blankets" },
  warm_clothes: { hi: "गरम कपड़े", en: "Warm clothes" },
  safe_heating: { hi: "सुरक्षित हीटिंग", en: "Safer heating" },
}
export const SUPPORT_KINDS = Object.keys(SUPPORT) as SupportKind[]

interface Question {
  field: keyof Readiness
  hi: string
  en: string
  options: { value: boolean | string; hi: string; en: string }[]
}

const YES = { value: true, hi: "हाँ", en: "Yes" }
const NO = { value: false, hi: "नहीं", en: "No" }

export const QUESTIONS: Question[] = [
  { field: "warmBedding", hi: "सबके लिए गरम बिस्तर या कंबल है?", en: "Enough warm bedding for everyone?", options: [YES, NO] },
  {
    field: "heating", hi: "कमरा कैसे गरम करते हैं?", en: "How do they heat the room?",
    options: [
      { value: "safe", hi: "सुरक्षित हीटर", en: "Safe heater" },
      { value: "unsafe", hi: "बंद कमरे में आग", en: "Fire in a closed room" },
      { value: "none", hi: "कुछ नहीं", en: "No heating" },
    ],
  },
  {
    field: "shelter", hi: "घर कैसा है?", en: "What is the house like?",
    options: [
      { value: "pucca", hi: "पक्का", en: "Brick" },
      { value: "kutcha", hi: "कच्चा", en: "Mud or thatch" },
      { value: "temporary", hi: "अस्थायी", en: "Temporary" },
    ],
  },
  { field: "outdoorExposure", hi: "रात में बाहर सोते या काम करते हैं?", en: "Outdoors at night, to sleep or work?", options: [YES, NO] },
  { field: "caregiver", hi: "देखभाल करने वाला कोई है?", en: "Is there someone to look after them?", options: [YES, NO] },
]

/** One answer. No bedding, or a fire in a closed room, also ticks what the home needs; she can change it. */
export function answer(a: HomeAnswers, field: keyof Readiness, value: boolean | string): HomeAnswers {
  const readiness = { ...a.readiness, [field]: value } as Readiness
  const set = (kind: SupportKind, on: boolean) => SUPPORT_KINDS.filter((k) => (k === kind ? on : a.needs.includes(k)))
  if (field === "warmBedding") return { readiness, needs: set("blanket", value === false) }
  if (field === "heating") return { readiness, needs: set("safe_heating", value === "unsafe") }
  return { ...a, readiness }
}

export function toggleNeed(a: HomeAnswers, kind: SupportKind): HomeAnswers {
  return { ...a, needs: SUPPORT_KINDS.filter((k) => a.needs.includes(k) !== (k === kind)) }
}
