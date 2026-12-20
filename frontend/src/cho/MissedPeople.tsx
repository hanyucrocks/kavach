import { useEffect, useState, type ReactNode } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { lookupPerson, people } from "@/lib/people"
import { missed, watchList, type UncoveredItem, type WatchItem } from "@/lib/watchlist"

// The people on the latest cold-night list whom nobody has seen (GET /watchlist, plan v2 §7).
// The ASHA's screens say the CHO sees them: here they are. Information only, with no reply to send.

const REFRESH_MS = 60_000
const FIRST = 5

export function MissedPeople() {
  const { data } = watchList.use()
  const [all, setAll] = useState(false)

  useEffect(() => {
    const load = () => {
      void watchList.refresh()
      void people.refresh()
    }
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  if (!data || data.items.length === 0) return null
  const notReached = missed(data.items)
  const noTime = data.uncovered ?? []

  return (
    <Card className="gap-0 rounded-2xl py-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4">
        <h2 className="font-display text-xl leading-tight font-semibold">Not seen on the cold-night list</h2>
        <span className="text-sm text-muted-foreground">
          {data.generatedAt && `List made ${istDay(data.generatedAt)}`}
          {data.forecast.simulated && " · simulated forecast"}
        </span>
      </div>

      <Group title="Not reached" count={notReached.length} hint="Tried twice, or urgent and still not seen by noon.">
        {notReached.map((i) => (
          <Person key={i.personId} item={i} note={triesNote(i)} />
        ))}
      </Group>

      {noTime.length > 0 && (
        <Group title="No time on the walk" count={noTime.length} hint="They didn't fit the ASHA's hours, and nobody has been asked to visit them.">
          {(all ? noTime : noTime.slice(0, FIRST)).map((i) => (
            <Person key={i.personId} item={i} note={i.score === null ? "" : `Risk score ${i.score.toFixed(1)}`} />
          ))}
          {noTime.length > FIRST && (
            <li className="px-5 py-2">
              <Button variant="ghost" className="h-11 px-3" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? "Show fewer" : `Show all ${noTime.length}`}
              </Button>
            </li>
          )}
        </Group>
      )}
    </Card>
  )
}

function Group({ title, count, hint, children }: { title: string; count: number; hint: string; children: ReactNode }) {
  return (
    <section className="border-b last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-5 pt-4 pb-1">
        <h3 className="text-base font-semibold">
          {title} <span className="text-muted-foreground tabular-nums">({count})</span>
        </h3>
        <span className="text-sm text-muted-foreground">{hint}</span>
      </div>
      {count === 0 ? <p className="px-5 pt-1 pb-4 text-sm text-muted-foreground">Nobody so far.</p> : <ul className="divide-y">{children}</ul>}
    </section>
  )
}

function Person({ item, note }: { item: UncoveredItem; note: string }) {
  const { data } = people.use()
  const p = lookupPerson(item.personId, data)
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
      <div>
        <p className="font-medium">{p?.name ?? item.personId}</p>
        <p className="text-sm text-muted-foreground">{[p?.householdId, p?.age, note].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {item.reasons.map((r) => (
          <Badge key={r} variant="secondary" className="h-auto min-h-7 rounded-full px-3 py-0.5 text-sm whitespace-normal">
            {r}
          </Badge>
        ))}
      </div>
    </li>
  )
}

function triesNote(i: WatchItem): string {
  const tries = i.attempts === 0 ? "No visit recorded" : `${i.attempts} ${i.attempts === 1 ? "try" : "tries"}`
  return i.tier === 1 ? `Urgent · ${tries}` : tries
}

/** "Sat 19 Dec, 18:00" in IST. */
function istDay(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ""
  const zone = { timeZone: "Asia/Kolkata" } as const
  const day = new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...zone })
  return `${day}, ${new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...zone })}`
}
