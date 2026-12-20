import { useEffect } from "react"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { SUPPORT, SUPPORT_KINDS } from "@/lib/homecheck"
import { supportNeeded } from "@/lib/summary"

const REFRESH_MS = 60_000

/** The homes that asked for blankets, warm clothes or safer heating at a visit. Nothing shows until the server has answered. */
export function SupportNeeded() {
  const { data } = supportNeeded.use()
  useEffect(() => {
    void supportNeeded.refresh()
    const timer = setInterval(() => void supportNeeded.refresh(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  if (!data) return null
  const counts = SUPPORT_KINDS.map((k) => ({ k, n: data.filter((r) => r.kinds.includes(k)).length })).filter((c) => c.n > 0)
  return (
    <Card className="gap-0 rounded-2xl py-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4">
        <h2 className="font-display text-xl leading-tight font-semibold">
          Support needed <span className="text-muted-foreground tabular-nums">({data.length} {data.length === 1 ? "home" : "homes"})</span>
        </h2>
        <span className="text-sm text-muted-foreground">Recorded at visits. Kavach doesn't deliver: pass these on to the panchayat or a partner.</span>
      </div>
      {data.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No home has asked yet.</p>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 border-b px-5 py-4">
            {counts.map(({ k, n }) => (
              <div key={k} className="flex items-baseline gap-2">
                <dd className="font-display text-2xl leading-none font-semibold tabular-nums">{n}</dd>
                <dt className="text-sm text-muted-foreground">{SUPPORT[k].en}</dt>
              </div>
            ))}
          </dl>
          <ul className="divide-y">
            {data.map((r) => (
              <li key={`${r.villageName}-${r.householdId}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
                <div>
                  <p className="font-medium">House {r.householdId}</p>
                  <p className="text-sm text-muted-foreground">{[r.villageName, asked(r.at)].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.kinds.map((k) => (
                    <Badge key={k} variant="secondary" className="h-auto min-h-7 rounded-full px-3 py-0.5 text-sm">
                      <span className="hindi">{SUPPORT[k].hi}</span> · {SUPPORT[k].en}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

/** "asked Sun 20 Dec, 14:05" in IST. */
function asked(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ""
  const zone = { timeZone: "Asia/Kolkata" } as const
  const day = new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...zone })
  return `asked ${day}, ${new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...zone })}`
}
