// The triage rules the app uses offline: the same file visitsFn reads, bundled at build time.
import rulesJson from "../../../backend/functions/visits/triage_rules.json"

import { makeTriage, type TriageRules } from "./triage-core"

export const rules = makeTriage(rulesJson as unknown as TriageRules)
