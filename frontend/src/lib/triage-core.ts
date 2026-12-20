// Offline triage: a line-for-line mirror of backend/functions/visits/triage.py.
// Pure and import-free, so a Node script can check it against the Python version.
// The rules themselves come from the one shared file, triage_rules.json (see rules.ts).
//
// Order, first match wins:
//   EMERGENCY  any emergency sign
//   RED        any danger sign for the age band; an infant with fast breathing;
//              an infant or child above 70/min; or very slow breathing for age
//   YELLOW     fast breathing for age, or slow breathing in a child, no danger sign
//   GREEN      otherwise
// Danger signs always override the count. A count alone never gives EMERGENCY.
// A visit is never refused for its signs: one from another age band, or one this rules file
// doesn't know, still counts as at least RED (PR #6 review; same as the server).

export type TriageLevel = "EMERGENCY" | "RED" | "YELLOW" | "GREEN"
export type Band = "infant" | "child" | "elder"

export interface Sign {
  id: string
  en: string
  hi: string
}

export interface TriageRules {
  version: string
  ageGroups: Record<string, { band: Band; fastBpm: number; slowBpm?: number; verySlowBpm: number; source: string }>
  fastIsRed: { bands: Band[] }
  veryFastRed: { bands: Band[]; aboveBpm: number }
  emergencySigns: { signs: Sign[] }
  dangerSigns: Record<Band, { signs: Sign[] }>
}

export interface TriageOutcome {
  triage: TriageLevel
  /** Sign ids and rule names, as the server returns them: "sign:chest_indrawing", "rule:fast_for_age". */
  reasons: string[]
}

const SEVERITY: TriageLevel[] = ["GREEN", "YELLOW", "RED", "EMERGENCY"]

export function makeTriage(rules: TriageRules) {
  const emergencyIds = new Set(rules.emergencySigns.signs.map((s) => s.id))
  function bandOf(ageGroup: string): Band {
    const g = rules.ageGroups[ageGroup]
    if (!g) throw new Error(`unknown ageGroup ${ageGroup}`)
    return g.band
  }

  /** The signs the ASHA may tick for this age group: emergency signs first, then the band's danger signs. */
  function signsFor(ageGroup: string): { emergency: Sign[]; danger: Sign[] } {
    return { emergency: rules.emergencySigns.signs, danger: rules.dangerSigns[bandOf(ageGroup)].signs }
  }

  /**
   * For a visit with a camera count, a hand count, both or neither: the count that gives the worse
   * triage, so a slow hand count isn't hidden by a higher camera count. If they agree, the one with
   * more reasons, then the higher.
   */
  function triageCounts(ageGroup: string, counts: number[], signs: string[]): TriageOutcome & { count: number | null } {
    const ordered: (number | null)[] = counts.length ? [...counts].sort((a, b) => b - a) : [null]
    return ordered
      .map((count) => ({ count, ...triage(ageGroup, count, signs) }))
      .reduce((best, r) => {
        const worse = SEVERITY.indexOf(r.triage) - SEVERITY.indexOf(best.triage) || r.reasons.length - best.reasons.length
        return worse > 0 ? r : best
      })
  }

  /** Throws only for an unknown age group. */
  function triage(ageGroup: string, bpm: number | null, signs: string[]): TriageOutcome {
    const band = bandOf(ageGroup)
    const unique = [...new Set(signs)]

    const emergency = unique.filter((s) => emergencyIds.has(s))
    if (emergency.length) return { triage: "EMERGENCY", reasons: emergency.map((s) => `sign:${s}`) }

    // Every other sign is a danger sign: this band's, another band's, or one we don't know.
    const reasons = unique.filter((s) => !emergencyIds.has(s)).map((s) => `sign:${s}`)
    const group = rules.ageGroups[ageGroup]
    const fast = bpm !== null && bpm >= group.fastBpm
    if (fast && rules.fastIsRed.bands.includes(band)) reasons.push("rule:infant_fast_breathing")
    const vf = rules.veryFastRed
    if (bpm !== null && vf.bands.includes(band) && bpm > vf.aboveBpm) reasons.push("rule:very_fast_breathing")
    if (bpm !== null && bpm <= group.verySlowBpm) reasons.push("rule:very_slow_breathing")
    if (reasons.length) return { triage: "RED", reasons }

    if (fast) return { triage: "YELLOW", reasons: ["rule:fast_for_age"] }
    if (bpm !== null && bpm <= (group.slowBpm ?? 0)) return { triage: "YELLOW", reasons: ["rule:slow_for_age"] }
    return { triage: "GREEN", reasons: [] }
  }

  const allSigns = new Map<string, Sign>(
    [rules.emergencySigns.signs, ...Object.values(rules.dangerSigns).map((g) => g.signs)].flat().map((s) => [s.id, s]),
  )

  /** A reason as the ASHA reads it, in Hindi. */
  function reasonHi(reason: string, ageGroup: string): string {
    const [kind, id] = reason.split(":")
    if (kind === "sign") return allSigns.get(id)?.hi ?? id
    const { fastBpm, slowBpm, verySlowBpm } = rules.ageGroups[ageGroup] ?? {}
    if (id === "very_slow_breathing") return `बहुत धीमी साँस (${verySlowBpm} या कम)`
    if (id === "slow_for_age") return `उम्र के हिसाब से धीमी साँस (${slowBpm} या कम)`
    if (id === "infant_fast_breathing") return `2 महीने से छोटे शिशु की तेज़ साँस (${fastBpm} या अधिक)`
    if (id === "very_fast_breathing") return `बहुत तेज़ साँस (${vf()} से अधिक)`
    if (id === "fast_for_age") return `उम्र के हिसाब से तेज़ साँस (${fastBpm} या अधिक)`
    return reason
  }

  /** The same reason in English. */
  function reasonEn(reason: string, ageGroup: string): string {
    const [kind, id] = reason.split(":")
    if (kind === "sign") return allSigns.get(id)?.en ?? id
    const { fastBpm, slowBpm, verySlowBpm } = rules.ageGroups[ageGroup] ?? {}
    if (id === "very_slow_breathing") return `Very slow breathing (${verySlowBpm} or fewer)`
    if (id === "slow_for_age") return `Slow breathing for this age (${slowBpm} or fewer)`
    if (id === "infant_fast_breathing") return `Fast breathing in a baby under 2 months (${fastBpm} or more)`
    if (id === "very_fast_breathing") return `Very fast breathing (over ${vf()})`
    if (id === "fast_for_age") return `Fast breathing for this age (${fastBpm} or more)`
    return reason
  }
  const vf = () => rules.veryFastRed.aboveBpm

  /** The fast-breathing threshold for an age group, or null if the group is unknown. */
  function fastBpm(ageGroup: string): number | null {
    return rules.ageGroups[ageGroup]?.fastBpm ?? null
  }

  return { triage, triageCounts, signsFor, bandOf, fastBpm, reasonHi, reasonEn, version: rules.version }
}
