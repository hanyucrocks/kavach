import { BellRing, CircleCheck, CircleDashed, ClipboardList, CloudSnow, Footprints, MapPin, Send, Snowflake, TriangleAlert } from "lucide-react"
import { useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import {
  ASHAS,
  FEED,
  HOMES,
  MEENA_ROUTE,
  NIGHTS,
  REFERRALS,
  REFERRAL_STATUS_TEXT,
  STATUS_WORD,
  homeByCode,
  homeLabel,
  type FeedEvent,
  type HomeStatus,
} from "../data/demo"
import { useInterval, useOnScreen, useReducedMotion } from "../hooks"
import { DemoTag } from "./ui"
import { StatusLegend, StatusShape, VillageMap } from "./VillageMap"

const PRIORITY = ["H-07", "H-03", "H-12", "H-06"]

export function HeroDashboard() {
  const reduced = useReducedMotion()
  const [ref, onScreen] = useOnScreen<HTMLDivElement>()
  const [tick, setTick] = useState(3)
  const [paused, setPaused] = useState(false)
  useInterval(() => setTick((t) => (t + 1) % FEED.length), 3200, onScreen && !reduced && !paused)

  const feed = [0, 1, 2].map((k) => FEED[(tick - k + FEED.length) % FEED.length])

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="glass-strong relative overflow-hidden rounded-[1.4rem] shadow-[0_40px_120px_-40px_rgb(58_165_194/0.45)]"
    >
      {/* window chrome */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </div>
        <p className="text-sm font-medium text-snow">
          Kavach <span className="text-mist">· block view · tonight</span>
        </p>
        <DemoTag tone="dark" className="ml-auto" />
      </div>

      <div className="grid grid-cols-1 gap-3 p-3 sm:p-4 lg:grid-cols-12">
        <WeatherCard />

        <Panel className="lg:col-span-5" title="Demo village" icon={MapPin} aside="Schematic, not a real map">
          <VillageMap homes={HOMES} route={MEENA_ROUTE} label="Schematic map of the demo village with each household's check status" />
          <StatusLegend className="mt-2" />
        </Panel>

        <Panel className="lg:col-span-4" title="Check first · Meena's list" icon={ClipboardList}>
          <ol className="space-y-2">
            {PRIORITY.map((code, i) => {
              const home = homeByCode(code)!
              return (
                <li key={code} className="flex gap-3 rounded-xl bg-white/[0.035] p-2.5 ring-1 ring-white/[0.06]">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-bold text-snow tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-sm font-semibold text-snow">{homeLabel(code)}</p>
                      <span className="text-xs text-mist">{home.who}</span>
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-mist">{home.reasons?.join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold",
                        home.list === "t1" ? "bg-ice/15 text-ice" : "bg-white/8 text-mist",
                      )}
                    >
                      {home.list === "t1" ? "Tier 1" : `Score ${home.score}`}
                    </span>
                    {home.status && <MiniStatus status={home.status} />}
                  </div>
                </li>
              )
            })}
          </ol>
        </Panel>

        <Panel className="lg:col-span-4" title="ASHA activity · homes seen" icon={Footprints}>
          <ul className="space-y-3">
            {ASHAS.map((asha) => {
              const listed = HOMES.filter((x) => x.asha === asha && x.list !== "off")
              const seen = listed.filter((x) => x.status === "VERIFIED").length
              const pct = Math.round((seen / listed.length) * 100)
              return (
                <li key={asha}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-snow">{asha}</span>
                    <span className="text-mist tabular-nums">
                      {seen} of {listed.length}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${asha}: ${seen} of ${listed.length} homes seen`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#1d3a52]"
                  >
                    <div className="h-full rounded-full bg-viz-bar transition-[width] duration-1000" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>

        <Panel className="lg:col-span-4" title="Referrals waiting" icon={Send}>
          <ul className="space-y-2">
            {REFERRALS.filter((r) => ["PENDING_CHO", "ESCALATED_SLA", "FOLLOW_UP_DUE"].includes(r.status)).map((r) => (
              <li key={r.id} className="flex items-center gap-2.5 rounded-xl bg-white/[0.035] p-2.5 ring-1 ring-white/[0.06]">
                <TriageBadge triage={r.triage} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-snow">{homeLabel(r.home)}</p>
                  <p className="truncate text-xs text-mist">
                    {REFERRAL_STATUS_TEXT[r.status]} · {r.note}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          className="lg:col-span-4"
          title="Alerts"
          icon={BellRing}
          aside={reduced ? "Demo events" : paused ? "Paused" : "Replaying demo events"}
        >
          <ul aria-live="off" className="space-y-2">
            {feed.map((e, i) => (
              <FeedRow key={`${tick}-${i}`} event={e} fresh={i === 0 && !reduced} />
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

function Panel({
  title,
  icon: Icon,
  aside,
  className,
  children,
}: {
  title: string
  icon: typeof MapPin
  aside?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("rounded-2xl bg-ink-850/80 p-3.5 ring-1 ring-white/[0.07] sm:p-4", className)}>
      <div className="mb-3 flex items-center gap-2">
        <Icon className="size-4 text-ice" aria-hidden="true" />
        <p className="text-sm font-semibold text-snow">{title}</p>
        {aside && <span className="ml-auto text-xs text-mist">{aside}</span>}
      </div>
      {children}
    </div>
  )
}

function WeatherCard() {
  const w = 150
  const hgt = 56
  const min = 2
  const max = 12
  const x = (i: number) => 8 + (i * (w - 16)) / (NIGHTS.length - 1)
  const y = (c: number) => 6 + ((max - c) / (max - min)) * (hgt - 14)
  const pts = NIGHTS.map((n, i) => `${x(i)},${y(n.minC)}`).join(" ")
  const tomorrow = NIGHTS[1]
  return (
    <div className="flex flex-col rounded-2xl bg-ink-850/80 p-4 ring-1 ring-white/[0.07] lg:col-span-3">
      <div className="flex items-center gap-2">
        <CloudSnow className="size-4 text-ice" aria-hidden="true" />
        <p className="text-sm font-semibold text-snow">Weather</p>
      </div>
      <p className="mt-4 text-xs text-mist">Tomorrow's minimum</p>
      <p className="mt-1 text-5xl font-semibold tracking-tight text-snow">
        {tomorrow.minC}
        <span className="text-2xl text-mist"> °C</span>
      </p>
      <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber/12 px-2.5 py-1 text-xs font-semibold text-amber ring-1 ring-amber/30">
        <Snowflake className="size-3.5" aria-hidden="true" />
        Cold night · watch list on
      </p>
      <p className="mt-2 text-xs text-mist">
        At or below 7 °C, vulnerability counts <span className="font-semibold text-snow">×1.3</span>
      </p>

      <svg viewBox={`0 0 ${w} ${hgt + 12}`} className="mt-4 w-full" role="img" aria-label="Next five nights' minimum: 9, 5, 4, 6 and 8 °C (fictional)">
        <line x1={4} x2={w - 4} y1={y(10)} y2={y(10)} stroke="#9aa9c2" strokeWidth={1} strokeDasharray="6 4" opacity={0.7} />
        <text x={w - 4} y={y(10) - 3} textAnchor="end" fontSize={7.5} fill="#9aa9c2">
          10 °C cold night
        </text>
        <polyline points={pts} fill="none" stroke="var(--color-ice)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {NIGHTS.map((n, i) => (
          <g key={n.day}>
            <circle cx={x(i)} cy={y(n.minC)} r={i === 1 ? 4 : 2.6} fill="var(--color-ice)" stroke="#0e1830" strokeWidth={2} />
            <text x={x(i)} y={hgt + 10} textAnchor="middle" fontSize={8} fill={i === 1 ? "#e8eef8" : "#9aa9c2"}>
              {n.day}
            </text>
          </g>
        ))}
      </svg>

      <p className="mt-auto pt-3 text-[0.7rem] leading-snug text-mist">
        Source: Open-Meteo · simulated forecast in demo mode · updated 2 h ago
      </p>
    </div>
  )
}

function MiniStatus({ status }: { status: HomeStatus }) {
  return (
    <span className="inline-flex items-center gap-1 text-[0.7rem] font-medium text-mist">
      <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden="true">
        <StatusShape status={status} x={5} y={5} r={3.4} />
      </svg>
      {STATUS_WORD[status]}
    </span>
  )
}

const FEED_ICON = { info: CircleDashed, good: CircleCheck, warn: TriangleAlert, alert: BellRing }
const FEED_TONE = {
  info: "text-ice",
  good: "text-[#7fe0d4]",
  warn: "text-amber",
  alert: "text-[#ff8fa6]",
}

function FeedRow({ event, fresh }: { event: FeedEvent; fresh: boolean }) {
  const Icon = FEED_ICON[event.tone]
  return (
    <li className={cn("flex gap-2.5 rounded-xl bg-white/[0.035] p-2.5 ring-1 ring-white/[0.06]", fresh && "animate-feed-in")}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", FEED_TONE[event.tone])} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs leading-snug text-snow">{event.text}</p>
        <p className="mt-0.5 text-[0.7rem] text-mist tabular-nums">{event.time}</p>
      </div>
    </li>
  )
}
