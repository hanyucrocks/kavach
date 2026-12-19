import { ArrowUpRight, Pause, Play, Snowflake } from "lucide-react"
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import {
  ASHAS,
  FEED,
  HOMES,
  OPEN_STATUSES,
  REFERRALS,
  REFERRAL_STATUS_TEXT,
  STATUS_WORD,
  homeByCode,
  homeLabel,
  type Asha,
  type FeedEvent,
  type Home,
  type Referral,
} from "../data/demo"
import type { Status } from "../data/content"
import { useOnScreen, useReducedMotion } from "../hooks"
import type { GlobeHandle, Light } from "../landing-globe"
import { BlockGlobe, type GlobeState } from "./BlockGlobe"
import { Container, DemoTag, SectionHeading, StatusChip } from "./ui"

type Scope = Asha | "all"
type ViewId = "cases" | "seen" | "order" | "support" | "evening"
type Look = Pick<Light, "color" | "glow" | "beam">

/** What each light in the globe means. A home that still needs somebody has a light standing over it. */
const LOOK = {
  emergency: { color: "#ff3f63", glow: 1, beam: "whole" },
  waiting: { color: "#ffa632", glow: 1, beam: "whole" },
  answered: { color: "#35cdb9", glow: 0.75, beam: "none" },
  urgent: { color: "#ff3f63", glow: 1, beam: "whole" },
  inTime: { color: "#ffb75e", glow: 0.7, beam: "none" },
  unreached: { color: "#ff3f63", glow: 0.9, beam: "broken" },
  notCovered: { color: "#8fb4ff", glow: 0.8, beam: "broken" },
  news: { color: "#8fdcef", glow: 0.9, beam: "whole" },
} as const satisfies Record<string, Look>

interface Row {
  key: string
  home: string | null
  look?: Look
  title: ReactNode
  text?: string
  aside?: ReactNode
}
interface Group {
  title: string
  look?: Look
  planned?: boolean
  /** Full rows, or only the codes of the homes. */
  rows?: Row[]
  codes?: string[]
}
interface View {
  id: ViewId
  label: string
  status: Status
  hint: string
  count: string
  groups: Group[]
}

const caseRow = (r: Referral, look?: Look): Row => ({
  key: r.id,
  home: r.home,
  look,
  title: homeLabel(r.home),
  text: r.note + (r.bpm ? `. ${r.bpm} a minute` : ""),
  aside: <TriageBadge triage={r.triage} size="sm" />,
})

const caseLook = (r: Referral): Look | undefined =>
  r.status === "EMERGENCY_OPEN" ? LOOK.emergency : r.status === "PENDING_CHO" || r.status === "ESCALATED_SLA" ? LOOK.waiting : OPEN_STATUSES.includes(r.status) ? LOOK.answered : undefined

const eventHome = (e: FeedEvent) => {
  const code = e.text.match(/[HRE]-\d+/)?.[0]
  return code?.startsWith("H") ? code : (REFERRALS.find((r) => r.id === code)?.home ?? null)
}

/** The five questions the block view answers, or will. Counts and groups follow the ASHA who is picked. */
function views(scope: Scope): View[] {
  const homes = scope === "all" ? HOMES : HOMES.filter((h) => h.asha === scope)
  const cases = scope === "all" ? REFERRALS : REFERRALS.filter((r) => r.asha === scope)
  const listed = homes.filter((h) => h.list !== "off")
  const codes = (keep: (h: Home) => boolean) => listed.filter(keep).map((h) => h.code)
  const inState = (...s: Referral["status"][]) => s.flatMap((x) => cases.filter((r) => r.status === x)).map((r) => caseRow(r, caseLook(r)))
  const seen = codes((h) => h.status === "VERIFIED")
  const urgent = codes((h) => h.list === "t1")
  const support = homes.filter((h) => h.supportNeeded)
  const events = FEED.filter((e) => scope === "all" || e.asha === null || e.asha === scope)
  return [
    {
      id: "cases",
      label: "Open cases",
      status: "built",
      hint: "Emergencies first, then cases nobody answered in time.",
      count: String(cases.filter((r) => OPEN_STATUSES.includes(r.status)).length),
      groups: [
        { title: "Waiting for an answer", rows: inState("EMERGENCY_OPEN", "ESCALATED_SLA", "PENDING_CHO") },
        { title: "Answered, still open", rows: inState("ADVISED", "FOLLOW_UP_DUE") },
        { title: "Closed tonight", planned: true, rows: inState("NOT_COMPLETED", "COMPLETED") },
      ],
    },
    {
      id: "seen",
      label: "Seen tonight",
      status: "planned",
      hint: "A home nobody reached is never marked safe.",
      count: `${seen.length} of ${listed.length}`,
      groups: [
        { title: STATUS_WORD.UNREACHABLE, look: LOOK.unreached, codes: codes((h) => h.status === "UNREACHABLE") },
        { title: STATUS_WORD.UNVERIFIED, look: LOOK.waiting, codes: codes((h) => h.status === "UNVERIFIED") },
        { title: STATUS_WORD.VERIFIED, look: LOOK.answered, codes: seen },
      ],
    },
    {
      id: "order",
      label: "Urgent homes",
      status: "planned",
      hint: "Urgent homes are always on the list. The rest fill the time the ASHA has.",
      count: String(urgent.length),
      groups: [
        { title: "Urgent, always on the list", look: LOOK.urgent, codes: urgent },
        { title: "Not covered tonight", look: LOOK.notCovered, codes: codes((h) => h.list === "nc") },
        { title: "Others she has time for", look: LOOK.inTime, codes: codes((h) => h.list === "t2") },
      ],
    },
    {
      id: "support",
      label: "Support needed",
      status: "planned",
      hint: "Blanket and heating needs, so partners can act on them.",
      count: String(support.length),
      groups: [
        {
          title: "Not enough to keep warm",
          rows: support.map((h) => ({ key: h.code, home: h.code, look: LOOK.waiting, title: homeLabel(h.code), text: h.reasons?.join(". ") })),
        },
      ],
    },
    {
      id: "evening",
      label: "The evening so far",
      status: "planned",
      hint: "What happened, in order. The lights come on in the same order.",
      count: String(events.length),
      groups: [
        {
          title: "Since 18:00",
          rows: events.map((e) => ({
            key: e.time,
            home: eventHome(e),
            look: eventHome(e) ? (e.tone === "alert" ? LOOK.emergency : e.tone === "warn" ? LOOK.waiting : e.tone === "good" ? { ...LOOK.answered, beam: "whole" } : LOOK.news) : undefined,
            title: <span className="numeral text-lg">{e.time}</span>,
            text: e.text,
          })),
        },
      ],
    },
  ]
}

const homesIn = (v: View) => v.groups.flatMap((g) => (g.codes ?? []).concat((g.rows ?? []).flatMap((r) => r.home ?? [])))

/** The plate in front of the globe: everything known about the chosen home. */
function about(code: string): { title: string; text: string } {
  const h = homeByCode(code)
  const r = REFERRALS.find((x) => x.home === code)
  if (!h) return { title: code, text: "" }
  const state = h.status
    ? STATUS_WORD[h.status] + (h.list === "t1" ? ", urgent" : h.list === "nc" ? ", not covered tonight" : h.score !== undefined ? `, score ${h.score}` : "")
    : "Not on tonight's list"
  return {
    title: homeLabel(code),
    text: [`${h.asha}'s area`, r && REFERRAL_STATUS_TEXT[r.status], state, ...(h.reasons ?? [])].filter(Boolean).join(". ").replace(/(\d)-(\d)/g, "$1\u2011$2") + ".",
  }
}

/** The block view, as the whole block under one glass. Every home in it is made up (data/demo.ts). */
export function AdminDashboardPreview() {
  const reduced = useReducedMotion()
  const [viewId, setView] = useState<ViewId>("cases")
  const [scope, setScope] = useState<Scope>("all")
  const [chosen, setChosen] = useState<string | null>("H-28")
  const [paused, setPaused] = useState(false)
  const [state, setState] = useState<GlobeState>("loading")
  const [box, onScreen] = useOnScreen<HTMLDivElement>()
  const slot = useRef<HTMLDivElement>(null)
  const globe = useRef<GlobeHandle | null>(null)

  const all = useMemo(() => views(scope), [scope])
  const view = all.find((v) => v.id === viewId) ?? all[0]
  const lights = useMemo(
    () =>
      view.groups.flatMap((g) => [
        ...(g.codes ?? []).flatMap((code) => (g.look ? [{ code, ...g.look }] : [])),
        ...(g.rows ?? []).flatMap((r) => (r.home && r.look ? [{ code: r.home, ...r.look }] : [])),
      ]),
    [view],
  )

  const ask = (id: ViewId) => {
    setView(id)
    setChosen(homesIn(all.find((v) => v.id === id) ?? all[0])[0] ?? null)
  }
  const pickArea = (s: Scope) => {
    setScope(s)
    // One ASHA: her side comes to the front, and the plate says how far she has got.
    setChosen(s === "all" ? (homesIn(views(s).find((v) => v.id === viewId) ?? all[0])[0] ?? null) : null)
  }
  const pick = useCallback((code: string) => setChosen(code), [])
  const pickRow = (code: string) => {
    setChosen(code)
    // On a phone the globe is further up: bring it back, so what was picked can be seen.
    const b = slot.current?.getBoundingClientRect()
    if (b && b.top + b.height * 0.6 < 96) slot.current?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" })
  }

  const tag = useCallback(
    (code: string) => {
      const r = REFERRALS.find((x) => x.home === code)
      if (viewId === "cases" && r) return REFERRAL_STATUS_TEXT[r.status]
      const h = homeByCode(code)
      if (!h?.status) return "Not on tonight's list"
      return viewId === "support" && h.supportNeeded ? "Support needed" : h.list === "t1" ? `Urgent, ${STATUS_WORD[h.status].toLowerCase()}` : STATUS_WORD[h.status]
    },
    [viewId],
  )

  const plate = chosen ? about(chosen) : scope === "all" ? null : areaPlate(scope)
  const moving = state === "ready" && !reduced

  return (
    <section id="command" aria-labelledby="command-title" className="relative isolate overflow-hidden bg-baize pt-20 pb-24 text-lime sm:pt-24 xl:pt-7 xl:pb-16">
      <Container className="grid grid-cols-1 gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:grid-cols-[21.5rem_minmax(0,1fr)_21.5rem] xl:gap-x-6">
        <div className="lg:max-xl:col-span-2 xl:pt-6">
          <SectionHeading
            id="command-title"
            tone="dark"
            title="Who is still waiting for an answer?"
            sub={`The block view shows the CHO and block officer every open case. ${
              reduced || state === "flat" ? "Here, the homes still waiting are lit." : "Shake this one: when the snow settles, the homes still waiting stay lit."
            }`}
          />
          <DemoTag tone="dark" className="mt-5">
            30 homes, all made up
          </DemoTag>
          <ul aria-label="What to look for" className="mt-7 border-b border-white/12 lg:max-xl:grid lg:max-xl:grid-cols-2 lg:max-xl:gap-x-10">
            {all.map((v) => (
              <li key={v.id} className="border-t border-white/12">
                <button
                  type="button"
                  aria-pressed={v.id === view.id}
                  onClick={() => ask(v.id)}
                  className="group grid min-h-12 w-full grid-cols-[5.4rem_1fr_auto] items-center gap-2 text-left focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
                >
                  <span className={cn("numeral text-2xl leading-none whitespace-nowrap transition-colors", v.id === view.id ? "text-[#ffcf8a]" : "text-[#d0d6c0] group-hover:text-lime")}>{v.count}</span>
                  <span className={cn("text-sm leading-tight transition-colors", v.id === view.id ? "font-bold text-[#ffcf8a]" : "font-semibold text-[#d0d6c0] group-hover:text-lime")}>{v.label}</span>
                  <StatusChip status={v.status} tone="dark" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div ref={box} className="relative flex flex-col items-center lg:static">
          <BlockGlobe
            slot={slot}
            globe={globe}
            lights={lights}
            view={view.id}
            chosen={chosen}
            area={scope === "all" ? null : scope}
            tag={tag}
            running={onScreen && !paused}
            state={state}
            onState={setState}
            onPick={pick}
          />
          <div
            ref={slot}
            data-ready={state === "ready"}
            className={cn("globe-slot w-full touch-pan-y", state === "ready" && "cursor-grab active:cursor-grabbing")}
          />
          <div className="mt-2 flex w-full max-w-[34rem] items-stretch justify-center gap-1.5 max-sm:flex-wrap max-sm:gap-x-8">
            {moving && (
              <button type="button" onClick={() => globe.current?.shake()} disabled={paused} className={round} title="Shake the globe">
                <Snowflake className="size-5" aria-hidden="true" />
                <span className="text-sm leading-none">Shake</span>
              </button>
            )}
            <div className="plate min-w-0 flex-1 max-sm:order-first max-sm:basis-full" aria-live="polite">
              {plate && (
                <>
                  <p className="text-base leading-tight font-bold">{plate.title}</p>
                  <p className="mt-0.5 text-sm leading-snug text-pretty">{plate.text}</p>
                </>
              )}
            </div>
            {moving && (
              <button type="button" onClick={() => setPaused((p) => !p)} className={round} title={paused ? "Let the snow fall" : "Pause the globe"}>
                {paused ? <Play className="size-5" aria-hidden="true" /> : <Pause className="size-5" aria-hidden="true" />}
                <span className="text-sm leading-none">{paused ? "Play" : "Pause"}</span>
              </button>
            )}
          </div>
        </div>

        <div className="xl:pt-6">
          <div role="group" aria-label="Whose homes" className="flex flex-wrap gap-1">
            {(["all", ...ASHAS] as Scope[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scope === s}
                onClick={() => pickArea(s)}
                className={cn(
                  "h-11 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                  scope === s ? "bg-[#ffcf8a] text-wall-deep" : "text-[#d0d6c0] hover:text-lime",
                )}
              >
                {s === "all" ? "All homes" : s}
              </button>
            ))}
          </div>
          <div className="mt-5">
            <h3 className="display text-3xl text-lime">{view.label}</h3>
            <p className="mt-1.5 text-sm text-pretty text-[#d0d6c0]">{view.hint}</p>
            {view.groups.map((g) => (
              <RegisterGroup key={g.title} group={g} chosen={chosen} onPick={pickRow} />
            ))}
          </div>
          <a
            href="/cho/"
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#ffcf8a] underline decoration-[#ffcf8a]/40 underline-offset-4 hover:decoration-[#ffcf8a] focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
          >
            Open the real block view
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </div>
      </Container>
    </section>
  )
}

const round =
  "inline-flex w-14 min-h-16 shrink-0 flex-col items-center justify-center gap-1.5 self-center rounded-2xl font-semibold text-[#dfe3cd] transition-colors hover:text-lime focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none disabled:opacity-60"

function areaPlate(asha: Asha) {
  const listed = HOMES.filter((h) => h.asha === asha && h.list !== "off")
  const seen = listed.filter((h) => h.status === "VERIFIED").length
  return { title: `${asha}'s area`, text: `${seen} of the ${listed.length} homes on her list seen tonight.` }
}

function RegisterGroup({ group, chosen, onPick }: { group: Group; chosen: string | null; onPick: (code: string) => void }) {
  const count = group.codes?.length ?? group.rows?.length ?? 0
  if (count === 0)
    return (
      <p className="mt-5 flex items-center gap-2 border-t border-white/12 pt-3 text-sm text-[#d0d6c0]">
        {group.look && <Lamp look={group.look} />}
        {group.title}: none
      </p>
    )
  return (
    <div className="mt-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#d0d6c0]">
        {group.look && <Lamp look={group.look} />}
        {group.title}
        <span className="text-lime tabular-nums">{count}</span>
        {group.planned && <StatusChip status="planned" tone="dark" className="ml-auto" />}
      </p>
      {group.codes && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {group.codes.map((code) => (
            <li key={code}>
              <button
                type="button"
                aria-pressed={chosen === code}
                onClick={() => onPick(code)}
                className={cn(
                  "h-11 rounded-lg px-2.5 text-sm font-semibold tabular-nums ring-1 transition-colors ring-inset focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                  chosen === code ? "bg-snow text-wall-deep ring-snow" : "text-lime ring-white/15 hover:bg-white/8",
                )}
              >
                {code}
              </button>
            </li>
          ))}
        </ul>
      )}
      {group.rows && (
        <ul className="mt-1.5 border-b border-white/12">
          {group.rows.map((r) => {
            const inner = (
              <>
                <span className="mt-1 w-3.5 shrink-0">{r.look && <Lamp look={r.look} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="text-sm leading-tight font-semibold text-lime">{r.title}</span>
                    {r.aside}
                  </span>
                  {r.text && <span className="block text-sm leading-snug text-pretty text-[#d0d6c0]">{r.text}</span>}
                </span>
              </>
            )
            const line = "flex min-h-11 w-full items-start gap-2 py-2 text-left"
            return (
              <li key={r.key} className="border-t border-white/12">
                {r.home ? (
                  <button
                    type="button"
                    aria-pressed={chosen === r.home}
                    onClick={() => r.home && onPick(r.home)}
                    className={cn(
                      line,
                      "-mx-2.5 w-[calc(100%+1.25rem)] rounded-lg px-2.5 transition-colors focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                      chosen === r.home ? "bg-white/10" : "hover:bg-white/5",
                    )}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className={line}>{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** The same light as in the globe, small: a window, with a light standing over it if the home still needs somebody. */
function Lamp({ look }: { look: Look }) {
  return (
    <svg viewBox="0 0 14 20" className="inline-block h-5 w-3.5 shrink-0" aria-hidden="true">
      {look.beam !== "none" && <path d="M7 1V13" stroke={look.color} strokeWidth={2} strokeLinecap="round" strokeDasharray={look.beam === "broken" ? "2.4 3.4" : undefined} />}
      <rect x={3} y={12} width={8} height={7} rx={1.4} fill={look.color} />
    </svg>
  )
}
