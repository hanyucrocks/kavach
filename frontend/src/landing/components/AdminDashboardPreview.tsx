import { Activity, BellRing, CircleCheck, CircleDashed, LayoutDashboard, List, MapPin, Send, Siren, TriangleAlert, Users } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import {
  ALERTS,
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
  type HomeStatus,
  type ReferralStatus,
} from "../data/demo"
import { Container, DemoTag, Reveal, Section, SectionHeading, StatusChip } from "./ui"
import { StatusLegend, StatusShape, VillageMap } from "./VillageMap"

type Tab = "overview" | "referrals" | "homes"
type Scope = Asha | "all"

const TABS: { id: Tab; label: string; icon: typeof List }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "referrals", label: "Referrals", icon: Send },
  { id: "homes", label: "Homes", icon: List },
]

export function AdminDashboardPreview() {
  const [tab, setTab] = useState<Tab>("overview")
  const [scope, setScope] = useState<Scope>("all")
  const [selected, setSelected] = useState<string | null>("H-21")

  const data = useMemo(() => summarize(scope), [scope])

  return (
    <Section id="command" tone="dark" labelledBy="command-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="bg-grid-dark absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)] opacity-60" />
      <Container>
        <SectionHeading
          id="command-title"
          tone="dark"
          eyebrow="Block view · command centre"
          title="Visibility That Turns Information Into Action."
          sub="An illustration of the block view for a fictional block of 30 households and three ASHAs. Today the real block view lists referrals, escalations and emergencies; the counts are in progress, and the map and workload view are planned."
        />

        <Reveal className="mt-12">
          <div className="glass-strong overflow-hidden rounded-[1.6rem] shadow-[0_40px_120px_-50px_rgb(58_165_194/0.4)]">
            {/* title bar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <LayoutDashboard className="size-4 text-ice" aria-hidden="true" />
              <p className="text-sm font-semibold text-snow">
                Block view <span className="font-normal text-mist">· demo block · tonight, 5 °C</span>
              </p>
              <DemoTag tone="dark" className="ml-auto" />
            </div>

            {/* filters: one row, above everything they scope */}
            <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
              <div role="tablist" aria-label="Block view sections" className="flex gap-1 rounded-full bg-white/[0.05] p-1">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`tab-${t.id}`}
                    aria-selected={tab === t.id}
                    aria-controls={`tabpanel-${t.id}`}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition sm:px-3.5 focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                      tab === t.id ? "bg-snow text-ink-900" : "text-mist hover:text-snow",
                    )}
                  >
                    <t.icon className="size-4" aria-hidden="true" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 sm:ml-auto">
                <Users className="size-4 text-mist" aria-hidden="true" />
                <span className="text-sm text-mist" id="scope-label">
                  ASHA
                </span>
                <div role="group" aria-labelledby="scope-label" className="flex flex-wrap gap-1">
                  {(["all", ...ASHAS] as Scope[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={scope === s}
                      onClick={() => setScope(s)}
                      className={cn(
                        "h-9 rounded-full px-3 text-sm font-medium ring-1 transition focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                        scope === s ? "bg-ice/15 text-snow ring-ice/50" : "text-mist ring-white/10 hover:text-snow",
                      )}
                    >
                      {s === "all" ? "All" : s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div id={`tabpanel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="p-3 sm:p-5">
              {tab === "overview" && <Overview data={data} scope={scope} selected={selected} onSelect={setSelected} />}
              {tab === "referrals" && <ReferralTable referrals={data.referrals} />}
              {tab === "homes" && <HomeTable homes={data.listed} />}
            </div>
          </div>
        </Reveal>
      </Container>
    </Section>
  )
}

function summarize(scope: Scope) {
  const homes = scope === "all" ? HOMES : HOMES.filter((h) => h.asha === scope)
  const referrals = scope === "all" ? REFERRALS : REFERRALS.filter((r) => r.asha === scope)
  const listed = homes.filter((h) => h.list !== "off")
  const count = (s: HomeStatus) => listed.filter((h) => h.status === s).length
  return {
    homes,
    referrals,
    listed,
    verified: count("VERIFIED"),
    unverified: count("UNVERIFIED"),
    unreachable: count("UNREACHABLE"),
    tier1: listed.filter((h) => h.list === "t1").length,
    tier2: listed.filter((h) => h.list === "t2").length,
    notCovered: listed.filter((h) => h.list === "nc").length,
    open: referrals.filter((r) => OPEN_STATUSES.includes(r.status)).length,
    completed: referrals.filter((r) => r.status === "COMPLETED").length,
    support: homes.filter((h) => h.supportNeeded).length,
    emergencies: referrals.filter((r) => r.status === "EMERGENCY_OPEN").length,
    feed: FEED.filter((e) => scope === "all" || e.asha === null || e.asha === scope),
  }
}

type Data = ReturnType<typeof summarize>

function Overview({ data, scope, selected, onSelect }: { data: Data; scope: Scope; selected: string | null; onSelect: (c: string) => void }) {
  const sel = selected ? homeByCode(selected) : undefined
  const selRef = sel ? REFERRALS.find((r) => r.home === sel.code) : undefined
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      {/* KPI row */}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:col-span-12 lg:grid-cols-9">
        <Kpi label="Registered households" value={data.homes.length} />
        <Kpi label="Verified tonight" value={data.verified} mark="VERIFIED" />
        <Kpi label="Unverified" value={data.unverified} mark="UNVERIFIED" />
        <Kpi label="Unreachable" value={data.unreachable} mark="UNREACHABLE" />
        <Kpi label="High priority (tier 1)" value={data.tier1} />
        <Kpi label="Open referrals" value={data.open} />
        <Kpi label="Completed referrals" value={data.completed} />
        <Kpi label="Support needed" value={data.support} chip />
        <Kpi label="Emergency alerts" value={data.emergencies} tone="alert" />
      </ul>

      {/* map */}
      <Card className="lg:col-span-7" title="Households" icon={MapPin} aside={<StatusChip status="planned" tone="dark" />}>
        <VillageMap
          homes={HOMES}
          focusAsha={scope}
          selected={selected}
          onSelect={onSelect}
          label="Schematic map of the demo block. Select a household for details."
        />
        <StatusLegend className="mt-2" />
        {sel && (
          <div className="mt-3 flex flex-wrap items-start gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.08]" aria-live="polite">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-snow">
                {homeLabel(sel.code)} <span className="font-normal text-mist">· {sel.asha}'s area</span>
              </p>
              <p className="mt-0.5 text-xs text-mist">
                {sel.status ? STATUS_WORD[sel.status] : "Not on tonight's list"}
                {sel.list === "t1" && " · Tier 1"}
                {sel.list === "t2" && sel.score !== undefined && ` · Score ${sel.score}`}
                {sel.list === "nc" && " · Not covered tonight"}
                {sel.reasons && ` · ${sel.reasons.join(" · ")}`}
              </p>
            </div>
            {selRef && (
              <span className="flex items-center gap-2 text-xs text-mist">
                <TriageBadge triage={selRef.triage} size="sm" />
                {REFERRAL_STATUS_TEXT[selRef.status]}
              </span>
            )}
          </div>
        )}
        <p className="mt-2 text-xs text-mist">Schematic, not a real map. The block map itself is planned.</p>
      </Card>

      <div className="grid content-start gap-3 lg:col-span-5">
        <Card title="Tonight's homes by check status" icon={CircleCheck}>
          <Segmented
            parts={[
              { name: "Verified", n: data.verified, color: "var(--color-viz-verified)", status: "VERIFIED" },
              { name: "Unverified", n: data.unverified, color: "var(--color-viz-unverified)", status: "UNVERIFIED" },
              { name: "Unreachable", n: data.unreachable, color: "var(--color-viz-unreachable)", status: "UNREACHABLE" },
            ]}
          />
        </Card>

        <Card title="Risk on tonight's list" icon={TriangleAlert}>
          <Bars
            unit="homes"
            rows={[
              { name: "Tier 1 · acute, kept in full", n: data.tier1 },
              { name: "Tier 2 · within her time", n: data.tier2 },
              { name: "Not covered tonight", n: data.notCovered },
            ]}
          />
        </Card>

        <Card title="Alerts and escalations" icon={BellRing}>
          <ul className="space-y-2">
            {ALERTS.filter((a) => {
              if (scope === "all") return true
              const code = a.title.split("· ")[1]
              const ref = REFERRALS.find((r) => r.id === code)
              const home = homeByCode(code) ?? (ref ? homeByCode(ref.home) : undefined)
              return home?.asha === scope
            }).map((a) => (
              <li key={a.title} className="flex gap-2.5 rounded-xl bg-white/[0.035] p-2.5 ring-1 ring-white/[0.06]">
                {a.tone === "alert" ? (
                  <Siren className="mt-0.5 size-4 shrink-0 text-[#ff8fa6]" aria-hidden="true" />
                ) : a.tone === "warn" ? (
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden="true" />
                ) : (
                  <CircleDashed className="mt-0.5 size-4 shrink-0 text-ice" aria-hidden="true" />
                )}
                <div>
                  <p className="text-sm font-semibold text-snow">{a.title}</p>
                  <p className="text-xs text-mist">{a.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="lg:col-span-4" title="Referral status" icon={Send}>
        <Bars
          unit="referrals"
          rows={(["EMERGENCY_OPEN", "PENDING_CHO", "ESCALATED_SLA", "ADVISED", "FOLLOW_UP_DUE", "COMPLETED", "NOT_COMPLETED"] as ReferralStatus[]).map((s) => ({
            name: REFERRAL_STATUS_TEXT[s],
            n: data.referrals.filter((r) => r.status === s).length,
          }))}
        />
      </Card>

      <Card className="lg:col-span-4" title="ASHA workload · homes seen" icon={Users} aside={<StatusChip status="planned" tone="dark" />}>
        <ul className="space-y-4">
          {ASHAS.filter((a) => scope === "all" || a === scope).map((a) => {
            const listed = HOMES.filter((h) => h.asha === a && h.list !== "off")
            const seen = listed.filter((h) => h.status === "VERIFIED").length
            return (
              <li key={a}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-snow">{a}</span>
                  <span className="text-mist tabular-nums">
                    {seen} of {listed.length} seen
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label={`${a}: ${seen} of ${listed.length} homes seen`}
                  aria-valuenow={seen}
                  aria-valuemin={0}
                  aria-valuemax={listed.length}
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1d3a52]"
                >
                  <div className="h-full rounded-full bg-viz-bar" style={{ width: `${(seen / listed.length) * 100}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card className="lg:col-span-4" title="Recent activity" icon={Activity}>
        <ol className="relative space-y-3 border-l border-white/10 pl-4">
          {data.feed.slice(-5).reverse().map((e) => (
            <li key={e.time + e.text} className="relative">
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-1.5 -left-[1.3rem] size-2 rounded-full ring-2 ring-ink-850",
                  e.tone === "alert" ? "bg-alert" : e.tone === "warn" ? "bg-amber" : e.tone === "good" ? "bg-glacier" : "bg-ice",
                )}
              />
              <p className="text-xs leading-snug text-snow">{e.text}</p>
              <p className="text-[0.7rem] text-mist tabular-nums">{e.time}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}

function Card({ title, icon: Icon, aside, className, children }: { title: string; icon: typeof List; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-2xl bg-ink-850/80 p-4 ring-1 ring-white/[0.07]", className)}>
      <div className="mb-3 flex items-center gap-2">
        <Icon className="size-4 text-ice" aria-hidden="true" />
        <p className="text-sm font-semibold text-snow">{title}</p>
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children}
    </div>
  )
}

function Kpi({ label, value, mark, chip, tone }: { label: string; value: number; mark?: HomeStatus; chip?: boolean; tone?: "alert" }) {
  return (
    <li className={cn("rounded-xl p-3 ring-1", tone === "alert" ? "bg-alert/10 ring-alert/30" : "bg-ink-850/80 ring-white/[0.07]")}>
      <p className="flex items-center gap-1.5 text-xs leading-tight text-mist">
        {mark && (
          <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden="true">
            <StatusShape status={mark} x={5} y={5} r={3.4} />
          </svg>
        )}
        {label}
      </p>
      <p className={cn("mt-1.5 text-3xl font-semibold tracking-tight", tone === "alert" ? "text-[#ff8fa6]" : "text-snow")}>{value}</p>
      {chip && <StatusChip status="next" tone="dark" className="mt-1" />}
    </li>
  )
}

/** One whole split into parts: each block prints its count; the legend names them. */
function Segmented({ parts }: { parts: { name: string; n: number; color: string; status: HomeStatus }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0)
  return (
    <div>
      <div className="flex h-7 gap-[2px]" role="img" aria-label={parts.map((p) => `${p.name}: ${p.n} of ${total}`).join("; ")}>
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <div
              key={p.name}
              title={`${p.name}: ${p.n} of ${total} (${Math.round((p.n / total) * 100)}%)`}
              className="flex items-center rounded-[4px] px-2 text-xs font-bold text-[#0b1222] transition-[flex-grow] duration-500 hover:brightness-110"
              style={{ flexGrow: p.n, flexBasis: 0, background: p.color }}
            >
              {(p.n / total) * 100 >= 12 && p.n}
            </div>
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-mist">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-1.5">
            <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
              <StatusShape status={p.status} x={5} y={5} r={3.4} />
            </svg>
            {p.name} <span className="font-semibold text-snow tabular-nums">{p.n}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-mist">{total} homes on tonight's lists. A home nobody reached is never marked safe.</p>
    </div>
  )
}

/** Horizontal bars on one baseline, one hue, the value at the tip. */
function Bars({ rows, unit }: { rows: { name: string; n: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  const total = rows.reduce((a, r) => a + r.n, 0)
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="group" title={`${r.name}: ${r.n} ${unit}${total ? ` (${Math.round((r.n / total) * 100)}%)` : ""}`}>
          <p className="text-xs text-mist">{r.name}</p>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-3.5 flex-1 border-l border-viz-grid">
              {r.n > 0 && (
                <div
                  className="h-full rounded-r-[4px] bg-viz-bar transition-[width] duration-700 group-hover:brightness-125"
                  style={{ width: `${(r.n / max) * 100}%` }}
                />
              )}
            </div>
            <span className="w-6 text-right text-sm font-semibold text-snow tabular-nums">{r.n}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}

function ReferralTable({ referrals }: { referrals: typeof REFERRALS }) {
  const [filter, setFilter] = useState<"all" | "open" | "closed">("all")
  const rows = referrals.filter((r) =>
    filter === "all" ? true : filter === "open" ? OPEN_STATUSES.includes(r.status) : !OPEN_STATUSES.includes(r.status),
  )
  return (
    <div>
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={[
          ["all", "All"],
          ["open", "Open"],
          ["closed", "Closed"],
        ]}
        label="Referral status"
      />
      <div className="mt-3 overflow-x-auto rounded-2xl ring-1 ring-white/[0.07]">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="bg-white/[0.04] text-xs text-mist">
            <tr>
              <th className="px-4 py-2.5 font-medium">Case</th>
              <th className="px-4 py-2.5 font-medium">Household</th>
              <th className="px-4 py-2.5 font-medium">ASHA</th>
              <th className="px-4 py-2.5 font-medium">Triage</th>
              <th className="px-4 py-2.5 text-right font-medium">Breaths/min</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-white/[0.03]">
                <td className="px-4 py-3 font-semibold text-snow tabular-nums">{r.id}</td>
                <td className="px-4 py-3 text-snow">{homeLabel(r.home)}</td>
                <td className="px-4 py-3 text-mist">{r.asha}</td>
                <td className="px-4 py-3">
                  <TriageBadge triage={r.triage} size="sm" />
                </td>
                <td className="px-4 py-3 text-right text-snow tabular-nums">{r.bpm ?? "—"}</td>
                <td className="px-4 py-3">
                  <p className="text-snow">{REFERRAL_STATUS_TEXT[r.status]}</p>
                  <p className="text-xs text-mist">{r.note}</p>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-mist">
                  No referrals in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function HomeTable({ homes }: { homes: typeof HOMES }) {
  const [filter, setFilter] = useState<"all" | HomeStatus>("all")
  const order = { t1: 0, t2: 1, nc: 2, off: 3 }
  const rows = homes
    .filter((h) => filter === "all" || h.status === filter)
    .sort((a, b) => order[a.list] - order[b.list] || (b.score ?? 0) - (a.score ?? 0))
  return (
    <div>
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={[
          ["all", "All"],
          ["VERIFIED", "Verified"],
          ["UNVERIFIED", "Unverified"],
          ["UNREACHABLE", "Unreachable"],
        ]}
        label="Check status"
      />
      <div className="mt-3 overflow-x-auto rounded-2xl ring-1 ring-white/[0.07]">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="bg-white/[0.04] text-xs text-mist">
            <tr>
              <th className="px-4 py-2.5 font-medium">Household</th>
              <th className="px-4 py-2.5 font-medium">ASHA</th>
              <th className="px-4 py-2.5 font-medium">Priority</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Reasons</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {rows.map((h) => (
              <tr key={h.code} className="transition hover:bg-white/[0.03]">
                <td className="px-4 py-3 font-semibold text-snow">{homeLabel(h.code)}</td>
                <td className="px-4 py-3 text-mist">{h.asha}</td>
                <td className="px-4 py-3 text-snow">
                  {h.list === "t1" ? "Tier 1" : h.list === "nc" ? "Not covered" : `Score ${h.score}`}
                </td>
                <td className="px-4 py-3">
                  {h.status && (
                    <span className="inline-flex items-center gap-1.5 text-snow">
                      <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
                        <StatusShape status={h.status} x={5} y={5} r={3.4} />
                      </svg>
                      {STATUS_WORD[h.status]}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-mist">{h.reasons?.join(" · ")}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-mist">
                  No homes in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function FilterChips<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "h-9 rounded-full px-3.5 text-sm font-medium ring-1 transition focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
            value === v ? "bg-ice/15 text-snow ring-ice/50" : "text-mist ring-white/10 hover:text-snow",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
