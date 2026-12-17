import { FlaskConical } from "lucide-react"

import { DEMO } from "@/lib/demo"

/** Shown whenever demo mode is on: timers are shortened and dial buttons never reach 108/112. */
export function DemoBanner() {
  if (!DEMO) return null
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-ember px-3 py-1 text-xs font-bold tracking-wide text-navy-deep"
    >
      <FlaskConical className="size-3.5" aria-hidden="true" />
      DEMO · डेमो डेटा, असली कॉल नहीं
    </div>
  )
}
