import { CircleCheck, OctagonAlert, Siren, TriangleAlert, type LucideIcon } from "lucide-react"

import type { Triage } from "./api-types"

export interface TriageStyle {
  icon: LucideIcon
  hindi: string
  english: string
  /** What the ASHA hears (docs/SPEC.md section 3.2). Copy to be checked by a native speaker. */
  action: string
  /** The same in English. */
  actionEn: string
  solid: string
  soft: string
}

export const TRIAGE: Record<Triage, TriageStyle> = {
  EMERGENCY: {
    icon: Siren,
    hindi: "आपातकाल",
    english: "Emergency",
    action: "अभी एम्बुलेंस बुलाएँ",
    actionEn: "Call an ambulance now",
    solid: "bg-triage-emergency text-white",
    soft: "bg-triage-emergency-soft text-triage-emergency-ink ring-triage-emergency/25",
  },
  RED: {
    icon: OctagonAlert,
    hindi: "गंभीर",
    english: "Red",
    action: "अभी स्वास्थ्य केंद्र जाएँ",
    actionEn: "Go to the health centre now",
    solid: "bg-triage-red text-white",
    soft: "bg-triage-red-soft text-triage-red ring-triage-red/25",
  },
  YELLOW: {
    icon: TriangleAlert,
    hindi: "ध्यान दें",
    english: "Yellow",
    action: "CHO आज देखेंगे",
    actionEn: "The CHO will look at this today",
    solid: "bg-triage-yellow text-navy-deep",
    soft: "bg-triage-yellow-soft text-triage-yellow-ink ring-triage-yellow/40",
  },
  GREEN: {
    icon: CircleCheck,
    hindi: "सामान्य",
    english: "Green",
    action: "घर पर देखभाल",
    actionEn: "Care at home",
    solid: "bg-triage-green text-white",
    soft: "bg-triage-green-soft text-triage-green ring-triage-green/25",
  },
}
