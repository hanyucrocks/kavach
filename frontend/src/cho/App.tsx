import { AlarmClock, Clock, Inbox, Loader2, MessageCircle, OctagonAlert, Phone, RefreshCw, Siren } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"

import { DemoBanner } from "@/components/DemoBanner"
import { KavachMark } from "@/components/KavachMark"
import { TriageBadge } from "@/components/TriageBadge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Triage } from "@/lib/api-types"
import {
  mayAnswer, minutesSince, sendReply, STAFF_NAME, useBlockLists, VIEWER_ID, type Viewer,
} from "@/lib/block"
import { demoQueue } from "@/lib/demo"
import { NOT_REACHED_REASONS } from "@/lib/emergency"
import { ADVICE, type ChoDecision, type ReferralStatus, type ReferralView } from "@/lib/referrals"
import { cn } from "@/lib/utils"

import { MissedPeople } from "./MissedPeople"
import { SupportNeeded } from "./SupportNeeded"

// Block view (v2 §1 feature 8, PLAN-CHANGES row 31): the referral lists for the CHO and the
// block officer. The CHO answers on WhatsApp; the buttons here are the backup and use the same
// path (referralsFn apply_decision). No login yet (D1): "Viewing as" picks the demo staff member.

const SECTIONS: { status: ReferralStatus; title: string; hint: string }[] = [
  { status: "EMERGENCY_OPEN", title: "Open emergencies", hint: "Ambulance called. Closes when the ASHA answers \"Reached hospital?\"." },
  { status: "ESCALATED_SLA", title: "No reply in time", hint: "The block officer was alerted. The CHO or the officer can still answer." },
  { status: "PENDING_CHO", title: "Waiting for the CHO", hint: "Sorted by triage, then the longest wait." },
  { status: "ADVISED", title: "Advised", hint: "The ASHA has the reply. Follow-up after 48 h (demo: 2 min)." },
  { status: "FOLLOW_UP_DUE", title: "Follow-up due", hint: "The ASHA was reminded to recheck." },
  { status: "NOT_COMPLETED", title: "Closed: care not received", hint: "Someone may need to call the family. The latest 5." },
  { status: "COMPLETED", title: "Closed: care received", hint: "As the ASHA reported. The latest 5." },
]

/** Closed cases pile up, so those two lists show only the latest. */
const CLOSED_SHOWN = 5
const isClosed = (status: ReferralStatus) => status === "COMPLETED" || status === "NOT_COMPLETED"
const closedAt = (r: ReferralView) => r.closedAt ?? r.hospitalAnsweredAt

const AGE_EN: Record<string, string> = {
  lt2m: "< 2 months", "2to12m": "2–12 months", "1to5y": "1–5 years", "60to74y": "60–74", "75plus": "75+",
}

const BUTTONS: { decision: ChoDecision; hi: string; en: string; variant: "default" | "outline" | "destructive" }[] = [
  { decision: "BRING", hi: "आज लाएँ", en: "Bring today", variant: "default" },
  { decision: "HOME", hi: "घर पर देखभाल", en: "Home care", variant: "outline" },
  { decision: "ESC", hi: "डॉक्टर को भेजें", en: "Send to doctor", variant: "destructive" },
]

export function App() {
  const { lists: live, loadedAt, error, offline, reload } = useBlockLists()
  const lists = offline ? SAMPLE : live
  const loaded = offline || loadedAt !== undefined
  // Until the lists have loaded once, a 0 would say there are no open cases, and we don't know that.
  const shown = (value: number | string) => (loaded ? String(value) : "—")
  const [viewer, setViewer] = useState<Viewer>("CHO")
  const now = useNow(30_000)

  const emergencies = lists.EMERGENCY_OPEN ?? []
  const waiting = lists.PENDING_CHO ?? []
  const escalated = lists.ESCALATED_SLA ?? []
  const open = [...waiting, ...escalated]
  const red = open.filter((r) => r.triage === "RED").length
  const oldest = Math.max(0, ...open.map((r) => minutesSince(r.createdAt, now) ?? 0))

  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <header className="text-frost">
        <div className="lamp-header">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <KavachMark className="size-11" />
              <div className="leading-tight">
                <p className="font-display text-2xl leading-tight font-semibold">
                  Kavach <span className="hindi font-semibold text-frost/90">कवच</span>
                </p>
                <p className="text-sm text-frost/80">Block view · Rampur health centre (demo)</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm xl:flex">
                <MessageCircle className="size-4" aria-hidden="true" />
                Replies come from WhatsApp; buttons here are the backup
              </span>
              <ViewerSwitch viewer={viewer} onChange={setViewer} />
            </div>
          </div>
        </div>
        <div className="painted-band" aria-hidden="true" />
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 sm:py-6">
        <Freshness offline={offline} error={error} loadedAt={loadedAt} now={now} onReload={reload} />

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-[repeat(4,1fr)_1.35fr]">
          <Stat icon={<Siren className="size-5 text-triage-emergency-ink" />} label="Open emergencies" value={shown(emergencies.length)} />
          <Stat icon={<Inbox className="size-5" />} label="Waiting for the CHO" value={shown(waiting.length)} />
          <Stat icon={<AlarmClock className="size-5" />} label="No reply in time" value={shown(escalated.length)} />
          <Stat icon={<OctagonAlert className="size-5 text-triage-red" />} label="Open RED cases" value={shown(red)} />
          <Stat icon={<Clock className="size-5" />} label="Longest open wait" value={shown(oldest ? forHowLong(oldest) : "None")} />
        </div>

        {SECTIONS.map((s) => (
          <Section
            key={s.status}
            {...s}
            rows={lists[s.status] ?? []}
            loaded={loaded}
            viewer={viewer}
            now={now}
            readOnly={offline}
            onAnswered={reload}
          />
        ))}

        <SupportNeeded />
        <MissedPeople />

        <p className="text-center text-xs text-muted-foreground">
          Counting aid, not a diagnosis. Rules from published guidelines, not reviewed by a clinician. Demo data only.
        </p>
      </main>
    </div>
  )
}

function Section({
  status, title, hint, rows, loaded, viewer, now, readOnly, onAnswered,
}: {
  status: ReferralStatus
  title: string
  hint: string
  rows: ReferralView[]
  loaded: boolean
  viewer: Viewer
  now: number
  readOnly: boolean
  onAnswered: () => void
}) {
  // The server lists by createdAt; open lists show RED first, then the longest wait.
  const sorted = status === "PENDING_CHO" || status === "ESCALATED_SLA" || status === "EMERGENCY_OPEN"
    ? [...rows].sort((a, b) => triageRank(a.triage) - triageRank(b.triage) || a.createdAt.localeCompare(b.createdAt))
    : [...rows].sort((a, b) => (closedAt(b) ?? b.choActionAt ?? b.createdAt).localeCompare(closedAt(a) ?? a.choActionAt ?? a.createdAt))
  const shown = isClosed(status) ? sorted.slice(0, CLOSED_SHOWN) : sorted
  const answerable = status === "PENDING_CHO" || status === "ESCALATED_SLA"

  if (sorted.length === 0 && !answerable) return null

  return (
    <Card className={cn("gap-0 rounded-2xl py-0", status === "ESCALATED_SLA" && sorted.length > 0 && "border-triage-yellow")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4">
        <h2 className="font-display text-xl leading-tight font-semibold">
          {title} {loaded && <span className="text-muted-foreground tabular-nums">({sorted.length})</span>}
        </h2>
        <span className="text-sm text-muted-foreground">{hint}</span>
      </div>
      {sorted.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{loaded ? "Nothing here." : "Not loaded yet."}</p>
      ) : (
        <>
          <ul className="divide-y xl:hidden">
            {shown.map((r) => (
              <PhoneCase key={r.referralId} r={r} viewer={viewer} now={now} readOnly={readOnly} onAnswered={onAnswered} />
            ))}
          </ul>
          <div className="hidden xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Triage</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Age group</TableHead>
                  <TableHead className="text-right">Breaths/min</TableHead>
                  <TableHead className="text-right">{answerable || status === "EMERGENCY_OPEN" ? "Waiting" : isClosed(status) ? "Closed" : "Answered"}</TableHead>
                  <TableHead>ASHA</TableHead>
                  <TableHead className="pr-5 text-right">
                    {answerable ? "Reply" : status === "EMERGENCY_OPEN" ? "Calls" : isClosed(status) ? "Outcome" : "Decision"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r) => (
                  <Row key={r.referralId} r={r} viewer={viewer} now={now} readOnly={readOnly} onAnswered={onAnswered} />
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </Card>
  )
}

interface CaseProps {
  r: ReferralView
  viewer: Viewer
  now: number
  readOnly: boolean
  onAnswered: () => void
}

/** How long the case has waited, or when it was answered. */
function Wait({ r, now }: { r: ReferralView; now: number }) {
  if (r.status !== "PENDING_CHO" && r.status !== "ESCALATED_SLA" && r.status !== "EMERGENCY_OPEN") {
    return <span className="whitespace-nowrap">{forHowLong(minutesSince(closedAt(r) ?? r.choActionAt, now))} ago</span>
  }
  const overdue = r.status === "PENDING_CHO" && r.slaDueAt !== undefined && Date.parse(r.slaDueAt) < now
  return (
    <span className={cn("whitespace-nowrap", overdue && "font-semibold text-triage-red")}>
      {forHowLong(minutesSince(r.createdAt, now))}{overdue ? ", late" : ""}
    </span>
  )
}

/** The reply buttons while a case is open, the calls of an emergency, or the decision. */
function Action({ r, viewer, readOnly, onAnswered }: Omit<CaseProps, "now">) {
  const [busy, setBusy] = useState<ChoDecision>()
  const [msg, setMsg] = useState<string>()
  const allowed = mayAnswer(viewer, r.status)

  const answer = async (decision: ChoDecision) => {
    setBusy(decision)
    setMsg(undefined)
    const out = await sendReply(r.referralId, decision, VIEWER_ID[viewer])
    setBusy(undefined)
    if (out.ok) onAnswered()
    else setMsg(REPLY_ERRORS[out.reason] ?? `Not sent (${out.reason}).`)
  }

  if (r.status === "PENDING_CHO" || r.status === "ESCALATED_SLA") {
    return (
      <div className="flex flex-col gap-1 xl:items-end">
        <div className="grid grid-cols-3 gap-1.5 xl:flex xl:justify-end">
          {BUTTONS.map((b) => (
            <Button
              key={b.decision}
              variant={b.variant}
              className="h-auto min-h-12 flex-col gap-0 px-2.5 py-1 whitespace-normal xl:min-h-11"
              disabled={readOnly || !allowed || busy !== undefined}
              onClick={() => answer(b.decision)}
            >
              <span className="hindi flex items-center gap-1 leading-tight">
                {busy === b.decision && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {b.hi}
              </span>
              <span className="text-xs leading-tight font-normal">{b.en}</span>
            </Button>
          ))}
        </div>
        {!allowed && !readOnly && <p className="text-xs text-muted-foreground">Only the CHO answers while the case waits.</p>}
        {msg && <p role="alert" className="text-xs text-triage-red">{msg}</p>}
      </div>
    )
  }
  if (r.status === "EMERGENCY_OPEN") {
    return (
      <ul className="text-sm xl:text-right">
        {(r.calls ?? []).map((c, i) => (
          <li key={i} className="flex items-center gap-1.5 xl:justify-end">
            <Phone className="size-3.5" aria-hidden="true" />
            {c.line} at {istClock(c.at)}
          </li>
        ))}
      </ul>
    )
  }
  if (isClosed(r.status)) {
    const why = NOT_REACHED_REASONS.find((x) => x.id === r.notCompletedReason)
    return (
      <div className="xl:text-right">
        <p className="text-sm font-medium">
          {r.status === "COMPLETED" ? (r.triage === "EMERGENCY" ? "Reached hospital" : "Care received") : (why?.en ?? "No reason given")}
        </p>
        {r.choAction && <p className="text-xs text-muted-foreground">The CHO said: {ADVICE[r.choAction].en}</p>}
      </div>
    )
  }
  if (!r.choAction) return null
  return (
    <div className="xl:text-right">
      <p className="hindi text-sm font-medium">{ADVICE[r.choAction].hi}</p>
      <p className="text-xs text-muted-foreground">
        {ADVICE[r.choAction].en} · {STAFF_NAME[r.choActorId ?? ""] ?? r.choActorId ?? "—"}, {r.choVia === "dashboard" ? "dashboard" : "WhatsApp"}
      </p>
    </div>
  )
}

/** One case on a phone: the CHO's own device. The table would hide the reply off the right edge. */
function PhoneCase(props: CaseProps) {
  const { r, now } = props
  const p = r.person ?? {}
  const count = r.countForTriage ?? r.breathsPerMin
  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-xl leading-tight font-semibold">{p.firstName ?? "—"}</p>
          <p className="text-sm text-muted-foreground">
            {[p.householdId, AGE_EN[p.ageGroup ?? ""] ?? p.ageGroup].filter(Boolean).join(" · ")}
          </p>
        </div>
        <TriageBadge triage={(r.triage as Triage) ?? "YELLOW"} size="sm" />
      </div>
      <p className="text-sm">
        {count === undefined ? (
          "No breath count"
        ) : (
          <>
            <span className="font-display text-2xl leading-none font-semibold tabular-nums">{count}</span> breaths a minute
          </>
        )}
        <span className="text-muted-foreground">
          {methodNote(r) && ` · ${methodNote(r)}`} · <Wait r={r} now={now} />
        </span>
      </p>
      <Action {...props} />
    </li>
  )
}

function Row(props: CaseProps) {
  const { r, now } = props
  const p = r.person ?? {}
  return (
    <TableRow>
      <TableCell className="pl-5 align-top">
        <TriageBadge triage={(r.triage as Triage) ?? "YELLOW"} size="sm" />
      </TableCell>
      <TableCell className="align-top">
        <p className="font-medium">{p.firstName ?? "—"}</p>
        <p className="text-xs text-muted-foreground">
          {p.householdId ?? "—"} · {r.referralId.slice(0, 12)}
        </p>
      </TableCell>
      <TableCell className="align-top">{AGE_EN[p.ageGroup ?? ""] ?? p.ageGroup ?? "—"}</TableCell>
      <TableCell className="text-right align-top">
        <p className="font-display text-xl leading-tight font-semibold tabular-nums">{r.countForTriage ?? r.breathsPerMin ?? "—"}</p>
        <p className="text-xs text-muted-foreground">{methodNote(r)}</p>
      </TableCell>
      <TableCell className="text-right align-top tabular-nums">
        <Wait r={r} now={now} />
      </TableCell>
      <TableCell className="align-top">{STAFF_NAME[r.ashaId ?? ""] ?? r.ashaId ?? "—"}</TableCell>
      <TableCell className="pr-5 align-top">
        <Action {...props} />
      </TableCell>
    </TableRow>
  )
}

const REPLY_ERRORS: Record<string, string> = {
  already_answered: "Already answered, perhaps on WhatsApp. The list will refresh.",
  not_allowed: "You can't answer this case.",
  offline: "No connection. Try again.",
}

function ViewerSwitch({ viewer, onChange }: { viewer: Viewer; onChange: (v: Viewer) => void }) {
  return (
    <div role="radiogroup" aria-label="Viewing as" className="flex rounded-full bg-white/10 p-1 text-sm">
      {(["CHO", "BLOCK"] as Viewer[]).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={viewer === v}
          onClick={() => onChange(v)}
          className={cn("h-11 rounded-full px-4 font-semibold", viewer === v ? "bg-frost text-navy-deep" : "text-frost/90")}
        >
          {v === "CHO" ? "CHO" : "Block officer"}
        </button>
      ))}
    </div>
  )
}

function Freshness({
  offline, error, loadedAt, now, onReload,
}: {
  offline: boolean
  error?: string
  loadedAt?: number
  now: number
  onReload: () => void
}) {
  if (offline) {
    return (
      <p className="rounded-xl bg-triage-yellow-soft px-4 py-2 text-sm">
        Sample rows: the API URL isn't set (VITE_API_URL), so nothing is live and the buttons are off.
      </p>
    )
  }
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>
        {error
          ? <span className="font-semibold text-triage-emergency-ink">{loadedAt ? `Couldn't refresh (${error}). Showing the last lists.` : `Couldn't load the cases (${error}). Trying again every 15 s.`}</span>
          : loadedAt
            ? `Updated ${Math.max(0, Math.round((now - loadedAt) / 1000))} s ago · refreshes every 15 s`
            : "Loading…"}
      </span>
      <Button variant="outline" className="h-11 rounded-xl px-3 text-base font-semibold text-navy" onClick={onReload}>
        <RefreshCw aria-hidden="true" /> Refresh
      </Button>
    </div>
  )
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Card className="flex-row items-center gap-3 rounded-2xl px-4 py-3 last:col-span-2 md:gap-4 md:px-5 md:py-4 xl:last:col-span-1">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-navy">{icon}</span>
      <div>
        <p className="font-display text-3xl leading-none font-semibold whitespace-nowrap tabular-nums">{value}</p>
        <p className="mt-1 text-sm leading-tight text-muted-foreground">{label}</p>
      </div>
    </Card>
  )
}

function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/** 35 min, 3 h 10 min, 1 day 2 h. */
function forHowLong(min: number | null | undefined): string {
  if (min === null || min === undefined) return "—"
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`
  const d = Math.floor(h / 24)
  return `${d} ${d === 1 ? "day" : "days"}${h % 24 ? ` ${h % 24} h` : ""}`
}

function istClock(iso: string): string {
  const t = Date.parse(iso)
  return Number.isNaN(t) ? "—" : new Date(t).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })
}

function triageRank(t: string): number {
  return { EMERGENCY: 0, RED: 1, YELLOW: 2, GREEN: 3 }[t] ?? 9
}

function methodNote(r: ReferralView): string {
  if (r.method === "tap") return "hand count"
  if (r.method === "camera" && r.manualBpm !== undefined) return `camera ${r.breathsPerMin} · hand ${r.manualBpm}`
  if (r.method === "camera") return "camera"
  return ""
}

/** Shown only when VITE_API_URL isn't set, so the layout can still be reviewed. */
const SAMPLE: Record<string, ReferralView[]> = {
  PENDING_CHO: demoQueue.map((d) => ({
    referralId: d.referralId,
    status: "PENDING_CHO",
    triage: d.triage,
    createdAt: new Date(Date.now() - d.waitingMin * 60_000).toISOString(),
    countForTriage: d.breathsPerMin ?? undefined,
    ashaId: "S-ASHA-01",
    person: { firstName: d.firstName, householdId: d.household, ageGroup: d.ageGroup },
  })),
}
