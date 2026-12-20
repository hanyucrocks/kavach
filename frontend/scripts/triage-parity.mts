// Checks the app's offline triage (src/lib/triage-core.ts) against cases computed by the
// server's triage.py. Run by backend/tests/test_triage_parity.py; needs Node 22.18+ (type stripping).
//   node frontend/scripts/triage-parity.mts <cases.json>
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { makeTriage, type TriageRules } from "../src/lib/triage-core.ts"

const rulesPath = fileURLToPath(new URL("../../backend/functions/visits/triage_rules.json", import.meta.url))
const t = makeTriage(JSON.parse(readFileSync(rulesPath, "utf8")) as TriageRules)
const cases = JSON.parse(readFileSync(process.argv[2], "utf8"))

const mismatches = []
for (const c of cases) {
  const out = t.triageCounts(c.ageGroup, c.counts, c.signs)
  if (out.triage !== c.triage || out.count !== c.count || JSON.stringify(out.reasons) !== JSON.stringify(c.reasons)) mismatches.push({ c, out })
}
console.log(JSON.stringify({ total: cases.length, mismatches: mismatches.slice(0, 5), count: mismatches.length }))
process.exit(mismatches.length ? 1 : 0)
