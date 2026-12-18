import { CircleCheck, CircleHelp, CloudOff, DoorClosed, Footprints, RefreshCw, Snowflake, UserX } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "wouter"

import { TriageBadge } from "@/components/TriageBadge"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { saveUnreachable } from "@/lib/outbox"
import { people, usePerson } from "@/lib/people"
import { cn } from "@/lib/utils"
import { type WatchItem, type WatchListView, useWatchList, watchList } from "@/lib/watchlist"

// Screen 1: tonight's cold-night watch list (GET /watchlist), plan v2 §7.
// Tier 1 (acute) first, then tier 2 by score per minute of walking. Every home is UNVERIFIED
// until someone sees the person; "Couldn't reach" records UNREACHABLE and keeps it on the list.
export function WatchList() {
  const list = useWatchList()

  useEffect(() => {
    void watchList.refresh()
    void people.refresh()
    const again = () => {
      void watchList.refresh()
      void people.refresh()
    }
    window.addEventListener("online", again)
    return () => window.removeEventListener("online", again)
  }, [])

  const tier1 = list.items.filter((i) => i.tier === 1)
  const tier2 = list.items.filter((i) => i.tier === 2)

  return (
    <div className="-mt-3 space-y-4 px-4">
      <ForecastCard list={list} />
      <Freshness list={list} />
      <Progress list={list} />

      {tier1.length > 0 && (
        <Tier title="पहले ये घर" subtitle="Tier 1 · urgent health concern, always first">
          {tier1.map((item, i) => (
            <Home key={item.personId} item={item} n={i + 1} />
          ))}
        </Tier>
      )}
      {tier2.length > 0 && (
        <Tier title="फिर ये घर" subtitle="Tier 2 · ordered by risk per minute of walking">
          {tier2.map((item, i) => (
            <Home key={item.personId} item={item} n={tier1.length + i + 1} />
          ))}
        </Tier>
      )}
      {list.items.length === 0 && (
        <Card className="rounded-2xl p-5 text-center">
          <p className="hindi text-base font-semibold">आज रात कोई सूची नहीं</p>
          <p className="text-sm text-muted-foreground">No homes on tonight's list.</p>
        </Card>
      )}

      <div className="space-y-1 pb-2 text-center text-[11px] text-muted-foreground">
        {list.uncoveredCount > 0 && (
          <p className="text-sm">+ {list.uncoveredCount} more homes don't fit tonight's walk: shown to the CHO</p>
        )}
        <p>Walking times are straight-line estimates. Seen means seen, not safe: the triage says how they are.</p>
        <p>Weather data by Open-Meteo.com</p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- header cards

function ForecastCard({ list }: { list: WatchListView }) {
  const { forecastMinC, multiplier, forecast } = list
  const source = forecast.simulated
    ? list.origin === "sample"
      ? "Sample list · simulated forecast"
      : "Simulated forecast"
    : [forecast.source ?? "Open-Meteo", forecast.fetchedAt && `fetched ${istTime(forecast.fetchedAt)}`, forecast.place]
        .filter(Boolean)
        .join(" · ")

  return (
    <Card className="gap-0 rounded-2xl border-0 bg-card py-0 shadow-md">
      <div className="flex items-center gap-4 p-4">
        <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-secondary text-navy">
          <Snowflake className="size-5" aria-hidden="true" />
          <span className="text-xl font-bold tabular-nums">{forecastMinC === null ? "?" : `${forecastMinC}°`}</span>
        </div>
        <div className="min-w-0">
          {forecastMinC === null ? (
            <>
              <p className="hindi text-lg font-bold">मौसम की जानकारी नहीं मिली</p>
              <p className="text-sm text-muted-foreground">Forecast unavailable: only urgent homes are listed</p>
            </>
          ) : (
            <>
              <p className="hindi text-lg font-bold">कल रात {forecastMinC}°C तक ठंड</p>
              <p className="hindi text-sm text-muted-foreground">पहले इन {list.items.length} घरों में जाएँ</p>
            </>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {source}
            {multiplier !== null && ` · risk ×${multiplier}`}
          </p>
          <p className="text-[11px] text-muted-foreground/80">A home can be colder than the forecast.</p>
        </div>
      </div>
    </Card>
  )
}

function Freshness({ list }: { list: WatchListView }) {
  const now = useNow(30_000)
  const loading = list.state === "loading"
  let text: string
  let Icon = CircleCheck
  if (list.origin === "sample") {
    text = list.state === "offline" ? "Offline · sample list until the first download" : "Sample list · tonight's list isn't ready yet"
    Icon = CircleHelp
  } else if (list.origin === "saved") {
    text = `${list.state === "offline" ? "Offline" : "Couldn't refresh"} · saved list from ${ago(list.fetchedAt, now)}`
    Icon = CloudOff
  } else {
    text = `Updated ${ago(list.fetchedAt, now)}${list.generatedAt ? ` · list made ${istTime(list.generatedAt)}` : ""}`
  }
  return (
    <div className="flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
      <span className="flex min-w-0 items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{text}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          void watchList.refresh()
          void people.refresh()
        }}
        disabled={loading}
        className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-navy hover:bg-secondary disabled:opacity-50"
      >
        <RefreshCw className={cn("size-3.5", loading && "animate-spin")} aria-hidden="true" />
        Refresh
      </button>
    </div>
  )
}

function Progress({ list }: { list: WatchListView }) {
  const total = list.items.length
  if (!total) return null
  const pct = Math.round((list.seen / total) * 100)
  return (
    <div className="px-1">
      <div className="flex items-baseline justify-between text-sm">
        <span className="hindi font-semibold">
          {list.seen} / {total} देखे गए
        </span>
        <span className="text-xs text-muted-foreground">
          {list.seen} seen{list.unreachable > 0 && ` · ${list.unreachable} couldn't reach`} · {total - list.seen - list.unreachable} to go
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-triage-green transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function Tier({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="px-1">
        <h2 className="hindi text-base font-bold">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <ol className="space-y-3">{children}</ol>
    </section>
  )
}

// ---------------------------------------------------------------- one home

const NOT_REACHED = [
  { id: "nobody_home", hi: "घर पर कोई नहीं", en: "Nobody home", icon: DoorClosed },
  { id: "refused", hi: "मना कर दिया", en: "Refused", icon: UserX },
  { id: "other", hi: "कुछ और", en: "Other", icon: CircleHelp },
] as const

function Home({ item, n }: { item: WatchItem; n: number }) {
  const person = usePerson(item.personId)
  const [asking, setAsking] = useState(false)
  const [caregiverAsked, setCaregiverAsked] = useState(false)
  const done = item.status === "VERIFIED"

  return (
    <li>
      <Card className={cn("gap-3 rounded-2xl py-4", done && "opacity-80")}>
        <div className="flex items-start gap-3 px-4">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
              item.tier === 1 ? "bg-triage-red text-white" : "bg-navy text-primary-foreground",
            )}
            aria-label={`Number ${n}, tier ${item.tier}`}
          >
            {n}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">
              {person.name}
              {person.age && <span className="font-normal text-muted-foreground"> · {person.age}</span>}
            </p>
            <p className="text-xs text-muted-foreground">{person.householdId && `House ${person.householdId}`}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {item.reasons.map((r) => (
                <Badge key={r} variant="secondary" className="h-6 rounded-md px-2">
                  {r}
                </Badge>
              ))}
            </div>
          </div>
          <div className="text-right">
            {item.tier === 1 ? (
              <p className="text-xs font-bold tracking-wide text-triage-red uppercase">Urgent</p>
            ) : (
              item.score !== null && (
                <>
                  <p className="text-lg leading-none font-bold tabular-nums">{item.score.toFixed(1)}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">score</p>
                </>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4">
          <Status item={item} />
          {item.walkMin !== null && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Footprints className="size-4" aria-hidden="true" />
              {item.walkMin} min
              {item.tier === 2 && item.score !== null && item.walkMin > 0 && ` · ${(item.score / item.walkMin).toFixed(1)}/min`}
            </span>
          )}
        </div>

        {asking ? (
          <div className="mx-4 space-y-2 rounded-xl bg-secondary/60 p-3">
            <p className="hindi text-sm font-semibold">क्यों नहीं मिल पाए? · Why couldn't you see them?</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-navy" checked={caregiverAsked} onChange={(e) => setCaregiverAsked(e.target.checked)} />
              <span>
                <span className="hindi">परिवार या पड़ोसी से पूछा</span> · asked family or a neighbour
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {NOT_REACHED.map((r) => (
                <Button
                  key={r.id}
                  variant="outline"
                  className="h-auto flex-col gap-1 rounded-xl bg-card py-2.5"
                  onClick={() => {
                    saveUnreachable({ personId: item.personId, ageGroup: person.ageGroup, attemptNote: r.id, caregiverAsked })
                    setAsking(false)
                    setCaregiverAsked(false)
                  }}
                >
                  <r.icon className="size-5" aria-hidden="true" />
                  <span className="hindi text-sm leading-tight">{r.hi}</span>
                  <span className="text-[11px] text-muted-foreground">{r.en}</span>
                </Button>
              ))}
            </div>
            <button type="button" className="w-full py-1 text-sm text-muted-foreground" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex gap-2 px-4">
            <Button variant="outline" className="h-11 flex-1 rounded-xl text-sm" onClick={() => setAsking(true)}>
              <span className="hindi">नहीं मिले</span>
              <span className="text-xs text-muted-foreground">Couldn't reach</span>
            </Button>
            <Link
              href={`/measure/${item.personId}`}
              className={cn(buttonVariants({ size: "lg" }), "h-11 flex-[1.4] rounded-xl px-4 text-sm font-semibold")}
            >
              <span className="hindi">{done ? "फिर से विज़िट" : "विज़िट शुरू करें"}</span>
            </Link>
          </div>
        )}
      </Card>
    </li>
  )
}

function Status({ item }: { item: WatchItem }) {
  const pending = item.queued && <span className="text-[11px] text-muted-foreground">· waiting to send</span>
  if (item.status === "VERIFIED") {
    return (
      <Link href={item.visitId ? `/result/${item.visitId}` : "/"} className="flex items-center gap-1.5">
        <span className="hindi rounded-full bg-triage-green-soft px-2.5 py-0.5 text-xs font-semibold text-triage-green">देखा · Seen</span>
        {item.triage && <TriageBadge triage={item.triage} size="sm" variant="soft" />}
        {pending}
      </Link>
    )
  }
  if (item.status === "UNREACHABLE") {
    return (
      <span className="flex items-center gap-1.5">
        <span className="hindi rounded-full bg-triage-yellow-soft px-2.5 py-0.5 text-xs font-semibold text-[oklch(0.45_0.1_70)]">
          नहीं मिले · Couldn't reach{item.attempts > 1 && ` ×${item.attempts}`}
        </span>
        {pending}
      </span>
    )
  }
  return (
    <span className="hindi rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
      अभी नहीं देखा · Not seen yet
    </span>
  )
}

// ---------------------------------------------------------------- time

function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}

function ago(at: number | null, now: number): string {
  if (!at) return "never"
  const min = Math.max(0, Math.round((now - at) / 60_000))
  if (min < 1) return "just now"
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

/** HH:MM in IST; every stored time is UTC. */
function istTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })
}
