import { CalendarClock, CircleCheck, CircleHelp, CloudOff, CloudUpload, DoorClosed, Footprints, OctagonAlert, RefreshCw, Snowflake, UserX } from "lucide-react"
import { useEffect, useState } from "react"
import { Link } from "wouter"

import { TriageBadge } from "@/components/TriageBadge"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { saveUnreachable } from "@/lib/outbox"
import { people, usePerson } from "@/lib/people"
import { refreshFollowUps, useFollowUps } from "@/lib/referrals"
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
      void refreshFollowUps()
    }
    window.addEventListener("online", again)
    return () => window.removeEventListener("online", again)
  }, [])

  const tier1 = list.items.filter((i) => i.tier === 1)
  const tier2 = list.items.filter((i) => i.tier === 2)
  const warm = list.coldNight === false

  return (
    <div className="space-y-4 px-4 pt-4">
      {list.origin === "none" ? <NoListCard /> : <ForecastCard list={list} />}
      <Freshness list={list} />
      <Progress list={list} />

      {tier1.length > 0 && (
        <Tier title="पहले ये घर" subtitle="Urgent health concern, always first">
          {tier1.map((item, i) => (
            <Home key={item.personId} item={item} n={i + 1} />
          ))}
        </Tier>
      )}
      {tier2.length > 0 && (
        <Tier title="फिर ये घर" subtitle="Most risk for the least walking, in this order">
          {tier2.map((item, i) => (
            <Home key={item.personId} item={item} n={tier1.length + i + 1} />
          ))}
        </Tier>
      )}
      {list.items.length === 0 && list.origin !== "none" && !warm && (
        <Card className="rounded-2xl p-5 text-center">
          <p className="hindi text-base font-semibold">आज रात कोई सूची नहीं</p>
          <p className="text-sm text-muted-foreground">No homes on tonight's list.</p>
        </Card>
      )}

      <OtherFollowUps listed={list.items} />

      <div className="space-y-1.5 pb-2 text-center text-sm leading-snug text-muted-foreground">
        {list.uncoveredCount > 0 && (
          <p className="text-sm">+ {list.uncoveredCount} more {list.uncoveredCount === 1 ? "person doesn't" : "people don't"} fit tonight's walk: shown to the CHO</p>
        )}
        {list.items.length > 0 && (
          <p>Walking times are straight-line estimates. Seen means seen, not safe: the triage says how they are.</p>
        )}
        <p>Weather data by Open-Meteo.com</p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- header cards

/** The route is live and tonight's list isn't made yet (404 `no_list`). */
function NoListCard() {
  return (
    <Card className="gap-0 rounded-2xl border-0 py-0">
      <div className="flex items-center gap-4 p-4">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-secondary text-navy">
          <CalendarClock className="size-7" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="hindi text-lg font-bold">आज की सूची अभी नहीं बनी</p>
          <p className="text-sm text-muted-foreground">Tonight's list isn't made yet</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            Lists are made at 6 PM on cold nights (10 °C or colder). Tap Refresh to check again.
          </p>
        </div>
      </div>
    </Card>
  )
}

function ForecastCard({ list }: { list: WatchListView }) {
  const { forecastMinC, multiplier, forecast } = list
  const warm = list.coldNight === false
  const source = forecast.simulated
    ? list.origin === "sample"
      ? "Sample list · simulated forecast"
      : "Simulated forecast"
    : [forecast.source ?? "Open-Meteo", forecast.fetchedAt && `fetched ${istTime(forecast.fetchedAt)}`, forecast.place]
        .filter(Boolean)
        .join(" · ")

  return (
    <Card className="gap-0 rounded-2xl border-0 py-0">
      <div className="flex items-center gap-4 p-4">
        <div className="night-window flex h-24 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg pb-2 text-white">
          <Snowflake className="size-5" aria-hidden="true" />
          <span className="font-display text-3xl leading-none font-semibold tabular-nums">{forecastMinC === null ? "?" : `${forecastMinC}°`}</span>
        </div>
        <div className="min-w-0">
          {warm ? (
            <>
              <p className="hindi text-lg font-bold">आज रात ठंड कम है: कोई सूची नहीं</p>
              <p className="text-sm text-muted-foreground">
                Warm night{forecastMinC !== null && `, ${forecastMinC}°C at the coldest`}: no cold-night list tonight
              </p>
            </>
          ) : forecastMinC === null ? (
            <>
              <p className="hindi text-lg font-bold">मौसम की जानकारी नहीं मिली</p>
              <p className="text-sm text-muted-foreground">Forecast unavailable: only urgent homes are listed</p>
            </>
          ) : (
            <>
              <p className="hindi text-xl leading-snug font-bold">आज रात {forecastMinC}°C तक ठंड</p>
              <p className="hindi text-sm text-muted-foreground">पहले इन {list.items.length} लोगों से मिलें</p>
            </>
          )}
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            {source}
            {multiplier !== null && multiplier > 1 && ` · cold night: risk counts ${multiplier} times`}
          </p>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">A home can be colder than the forecast.</p>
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
  if (list.origin === "none") {
    text = list.state === "offline" ? `Offline · no list as of ${ago(list.fetchedAt, now)}` : `Checked ${ago(list.fetchedAt, now)}`
    Icon = CircleHelp
  } else if (list.origin === "sample") {
    text = list.state === "offline" ? "Offline · sample list until the first download" : "Sample list · tonight's list isn't ready yet"
    Icon = CircleHelp
  } else if (list.origin === "saved") {
    text = `${list.state === "offline" ? "Offline" : "Couldn't refresh"} · saved list from ${ago(list.fetchedAt, now)}`
    Icon = CloudOff
  } else {
    text = `Updated ${ago(list.fetchedAt, now)}${list.generatedAt ? ` · list made ${istTime(list.generatedAt)}` : ""}`
  }
  return (
    <div className="flex items-center justify-between gap-3 px-1 text-sm text-muted-foreground">
      <span className="flex min-w-0 items-start gap-1.5 leading-snug" role="status" aria-live="polite">
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          void watchList.refresh()
          void people.refresh()
          void refreshFollowUps()
        }}
        disabled={loading}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3 font-semibold text-navy transition-colors hover:bg-secondary active:bg-secondary disabled:opacity-50"
      >
        <RefreshCw className={cn("size-4", loading && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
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
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="hindi text-base font-semibold">
          {list.seen} / {total} देखे गए
        </span>
        <span className="text-sm text-muted-foreground">
          {list.seen} seen{list.unreachable > 0 && ` · ${list.unreachable} couldn't reach`} · {total - list.seen - list.unreachable} to go
        </span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label="People seen" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-triage-green transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function Tier({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="px-1">
        <h2 className="hindi text-xl font-bold">{title}</h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <ol className="space-y-3">{children}</ol>
    </section>
  )
}

/**
 * Follow-ups for people who aren't on tonight's list, so she can still open them and close the
 * case: on a warm night there is no list at all.
 */
function OtherFollowUps({ listed }: { listed: WatchItem[] }) {
  const ids = new Set(listed.map((i) => i.personId))
  const due = [...new Set(useFollowUps().filter((f) => f.due).map((f) => f.personId))].filter((id) => !ids.has(id))
  if (due.length === 0) return null
  return (
    <section className="space-y-2">
      <div className="px-1">
        <h2 className="hindi text-xl font-bold">फ़ॉलो-अप</h2>
        <p className="text-sm text-muted-foreground">Due now: these people need a recheck</p>
      </div>
      <ul className="space-y-2">
        {due.map((id) => (
          <FollowUpLink key={id} personId={id} />
        ))}
      </ul>
    </section>
  )
}

function FollowUpLink({ personId }: { personId: string }) {
  const person = usePerson(personId)
  return (
    <li>
      <Card className="flex-row items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <p className="font-display text-lg leading-snug font-semibold [overflow-wrap:anywhere]">{person.name}</p>
          <p className="text-sm text-muted-foreground">
            {[person.householdId && `House ${person.householdId}`, person.age].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Link href={`/measure/${personId}`} className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-12 shrink-0 flex-col gap-0 rounded-xl px-4 py-1.5")}>
          <span className="hindi text-base leading-tight font-semibold">जाँच करें</span>
          <span className="text-sm leading-tight opacity-85">Recheck</span>
        </Link>
      </Card>
    </li>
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
      <Card
        className={cn(
          "gap-3 rounded-2xl border-l-4 py-4",
          done ? "border-l-triage-green" : item.tier === 1 ? "border-l-triage-red" : "border-l-transparent",
        )}
      >
        <div className="flex items-start gap-3 px-4">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full pt-0.5 font-display text-lg leading-none font-semibold",
              item.tier === 1 ? "bg-triage-red text-white" : "bg-navy text-frost ring-1 ring-ember/60",
            )}
          >
            <span aria-hidden="true">{n}</span>
            <span className="sr-only">{`Number ${n}, tier ${item.tier}`}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-snug font-semibold [overflow-wrap:anywhere]">{person.name}</p>
            <p className="text-sm text-muted-foreground">
              {[person.householdId && `House ${person.householdId}`, person.age].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="text-right">
            {item.tier === 1 ? (
              <>
                <p className="flex items-center justify-end gap-1 text-sm font-bold text-triage-red">
                  <OctagonAlert className="size-4" aria-hidden="true" />
                  <span className="hindi">ज़रूरी</span>
                </p>
                <p className="text-sm font-semibold text-triage-red">Urgent</p>
              </>
            ) : (
              item.score !== null && (
                <>
                  <p className="font-display text-2xl leading-none font-semibold tabular-nums">{item.score.toFixed(1)}</p>
                  <p className="mt-1 text-sm leading-none text-muted-foreground">risk score</p>
                </>
              )
            )}
          </div>
        </div>

        {item.reasons.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-4">
            {item.reasons.map((r) => (
              <Badge key={r} variant="secondary" className="h-auto min-h-7 rounded-full px-3 py-0.5 text-sm whitespace-normal">
                {r}
              </Badge>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 px-4">
          <Status item={item} />
          {item.walkMin !== null && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Footprints className="size-4" aria-hidden="true" />
              {item.walkMin > 0 ? `${item.walkMin} min walk` : "Under 1 min walk"}
            </span>
          )}
        </div>

        {asking ? (
          <div className="mx-4 space-y-3 rounded-xl bg-secondary/60 p-3">
            <p className="hindi text-base font-semibold">क्यों नहीं मिल पाए? · Why couldn't you see them?</p>
            <label className="flex min-h-12 items-center gap-3 rounded-lg bg-card px-3 text-sm">
              <Checkbox className="size-6 border-muted-foreground" checked={caregiverAsked} onCheckedChange={(v) => setCaregiverAsked(v === true)} />
              <span>
                <span className="hindi">परिवार या पड़ोसी से पूछा</span> · asked family or a neighbour
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {NOT_REACHED.map((r) => (
                <Button
                  key={r.id}
                  variant="outline"
                  className="h-auto min-h-20 flex-col gap-1 rounded-xl bg-card py-3 whitespace-normal"
                  onClick={() => {
                    saveUnreachable({ personId: item.personId, ageGroup: person.ageGroup, attemptNote: r.id, caregiverAsked })
                    setAsking(false)
                    setCaregiverAsked(false)
                  }}
                >
                  <r.icon className="size-5" aria-hidden="true" />
                  <span className="hindi text-base leading-tight">{r.hi}</span>
                  <span className="text-sm text-muted-foreground">{r.en}</span>
                </Button>
              ))}
            </div>
            <button
              type="button"
              className="h-11 w-full rounded-lg text-base font-medium text-muted-foreground transition-colors hover:bg-card active:bg-card"
              onClick={() => setAsking(false)}
            >
              <span className="hindi">रद्द करें</span> · Cancel
            </button>
          </div>
        ) : (
          <div className="flex gap-3 px-4">
            <Button
              variant="outline"
              className="h-auto min-h-14 flex-1 flex-col gap-0 rounded-xl py-1.5 whitespace-normal"
              onClick={() => setAsking(true)}
            >
              <span className="hindi text-base leading-tight">नहीं मिले</span>
              <span className="text-sm leading-tight whitespace-nowrap text-muted-foreground">Couldn't reach</span>
            </Button>
            <Link
              href={`/measure/${item.personId}`}
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-auto min-h-14 flex-1 flex-col gap-0 rounded-xl px-3 py-1.5 whitespace-normal",
              )}
            >
              <span className="hindi text-base leading-tight font-semibold">{done ? "फिर से विज़िट" : "विज़िट शुरू करें"}</span>
              <span className="text-sm leading-tight whitespace-nowrap opacity-85">{done ? "Visit again" : "Start visit"}</span>
            </Link>
          </div>
        )}
      </Card>
    </li>
  )
}

function Status({ item }: { item: WatchItem }) {
  const pending = item.queued && (
    <span className="flex items-center gap-1 text-sm text-muted-foreground">
      <CloudUpload className="size-4" aria-hidden="true" />
      waiting to send
    </span>
  )
  if (item.status === "VERIFIED") {
    const chips = (
      <>
        <span className="hindi flex items-center gap-1 rounded-full bg-triage-green-soft px-2.5 py-1 text-sm font-semibold text-triage-green">
          <CircleCheck className="size-4" aria-hidden="true" />
          देखा · Seen
        </span>
        {item.triage && <TriageBadge triage={item.triage} size="sm" variant="soft" />}
        {pending}
      </>
    )
    // Only a visit on this phone has a Result screen; one from another phone just shows its triage.
    if (!item.local || !item.visitId) return <div className="flex flex-wrap items-center gap-1.5">{chips}</div>
    return (
      <Link
        href={`/result/${item.visitId}`}
        className="-my-1.5 flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg py-1.5"
        aria-label="Seen: open the result"
      >
        {chips}
      </Link>
    )
  }
  if (item.status === "UNREACHABLE") {
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="hindi flex items-center gap-1 rounded-full bg-triage-yellow-soft px-2.5 py-1 text-sm font-semibold text-triage-yellow-ink">
          <DoorClosed className="size-4" aria-hidden="true" />
          नहीं मिले · Couldn't reach{item.attempts > 1 && ` ×${item.attempts}`}
        </span>
        {pending}
      </span>
    )
  }
  return (
    <span className="hindi rounded-full bg-secondary px-2.5 py-1 text-sm font-semibold text-muted-foreground">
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
