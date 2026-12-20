// What homes need, for the block view (GET /summary?block=, PLAN-CHANGES rows 29 and 31).
// House codes only, no names.
import { cachedResource } from "./cached"
import { BLOCK_ID } from "./config"
import { SUPPORT, type SupportKind } from "./homecheck"

export interface SupportRequest {
  householdId: string
  villageName?: string
  kinds: SupportKind[]
  at: string
}

/** The homes with an open request, newest first. */
export const supportNeeded = cachedResource<SupportRequest[]>(
  "kavach.support.v1",
  () => `/summary?block=${encodeURIComponent(BLOCK_ID)}`,
  (body) => {
    const list = (body as { supportNeeded?: { requests?: unknown } })?.supportNeeded?.requests
    if (!Array.isArray(list)) return null
    return (list as SupportRequest[]).map((r) => ({ ...r, kinds: r.kinds.filter((k) => k in SUPPORT) })).filter((r) => r.kinds.length > 0)
  },
)
