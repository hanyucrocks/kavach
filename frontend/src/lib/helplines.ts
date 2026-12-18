// Emergency numbers by state: the same file emergencyFn reads, bundled so the buttons work offline.
import data from "../../../backend/functions/emergency/helplines.json"

import { ASHA_STATE, DEMO_DIAL } from "./config"
import { DEMO } from "./demo"

export interface Helpline {
  line: string
  hi: string
  en: string
}

const overrides = data.stateOverrides as Record<string, Record<string, string>>

export function helplinesFor(state: string = ASHA_STATE): Helpline[] {
  const o = overrides[state] ?? {}
  return data.lines.map(({ line, hi, en }) => ({ line: o[line] ?? line, hi, en }))
}

/**
 * The tel: link for a button. CLAUDE.md: in demo mode there is never a tel: link to 108, 102 or
 * 112. Demo dials the team phone in VITE_DEMO_DIAL, or nothing (undefined) if it isn't set.
 */
export function dialHref(line: string): string | undefined {
  if (DEMO) return DEMO_DIAL ? `tel:${DEMO_DIAL}` : undefined
  return `tel:${line}`
}
