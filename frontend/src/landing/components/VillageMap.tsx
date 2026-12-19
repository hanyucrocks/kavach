import { useState } from "react"

import { cn } from "@/lib/utils"

import { CENTRE, STATUS_WORD, homeByCode, type Asha, type Home, type HomeStatus } from "../data/demo"

const STATUS_FILL: Record<HomeStatus, string> = {
  VERIFIED: "var(--color-viz-verified)",
  UNVERIFIED: "var(--color-viz-unverified)",
  UNREACHABLE: "var(--color-viz-unreachable)",
}

const SURFACE = "#0e1830"

/** Shape as well as colour, so status never rests on colour alone. */
export function StatusShape({ status, x, y, r }: { status: HomeStatus; x: number; y: number; r: number }) {
  const fill = STATUS_FILL[status]
  if (status === "VERIFIED") return <circle cx={x} cy={y} r={r} fill={fill} stroke={SURFACE} strokeWidth={r * 0.35} />
  if (status === "UNVERIFIED")
    return <circle cx={x} cy={y} r={r * 0.82} fill={SURFACE} stroke={fill} strokeWidth={r * 0.45} />
  const d = r * 1.15
  return (
    <path
      d={`M ${x} ${y - d} L ${x + d} ${y} L ${x} ${y + d} L ${x - d} ${y} Z`}
      fill={fill}
      stroke={SURFACE}
      strokeWidth={r * 0.35}
      strokeLinejoin="round"
    />
  )
}

export function StatusLegend({ className, showOff = true }: { className?: string; showOff?: boolean }) {
  const items: { status: HomeStatus }[] = [{ status: "VERIFIED" }, { status: "UNVERIFIED" }, { status: "UNREACHABLE" }]
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-mist", className)}>
      {items.map(({ status }) => (
        <li key={status} className="flex items-center gap-1.5">
          <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
            <StatusShape status={status} x={5} y={5} r={3.4} />
          </svg>
          {STATUS_WORD[status]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
          <circle cx={5} cy={5} r={2.2} fill="none" stroke="var(--color-ice)" strokeWidth={1} />
          <circle cx={5} cy={5} r={4.2} fill="none" stroke="var(--color-ice)" strokeWidth={0.8} opacity={0.6} />
        </svg>
        Urgent
      </li>
      {showOff && (
        <li className="flex items-center gap-1.5">
          <svg viewBox="0 0 10 10" className="size-3" aria-hidden="true">
            <circle cx={5} cy={5} r={2} fill="#3b4a68" />
          </svg>
          Not on tonight's list
        </li>
      )}
    </ul>
  )
}

/**
 * A schematic village, not a real map: lanes, the centre and each household. Hover or focus a home
 * for its details; click to select it.
 */
export function VillageMap({
  homes,
  route,
  focusAsha,
  selected,
  onSelect,
  className,
  label,
}: {
  homes: Home[]
  route?: string[]
  focusAsha?: Asha | "all"
  selected?: string | null
  onSelect?: (code: string) => void
  className?: string
  label: string
}) {
  const [hover, setHover] = useState<string | null>(null)
  const shown = hover ?? selected ?? null
  // The tooltip follows the pointer or keyboard focus only; a selected home's details show elsewhere.
  const tip = hover ? homeByCode(hover) : undefined
  const routePts = route
    ?.map((c) => homeByCode(c))
    .filter((x): x is Home => !!x)
    .map((x) => `${x.x},${x.y}`)

  return (
    <div className={cn("relative", className)}>
      <svg viewBox="0 0 100 64" role="group" aria-label={label} className="block h-auto w-full">
        {/* fields */}
        <g fill="#ffffff" fillOpacity={0.025}>
          <rect x={3} y={3} width={30} height={24} rx={3} />
          <rect x={68} y={36} width={29} height={24} rx={3} />
          <rect x={40} y={38} width={22} height={22} rx={3} />
          <rect x={58} y={4} width={22} height={16} rx={3} />
        </g>
        {/* lanes */}
        <g fill="none" stroke="#1d2c4d" strokeLinecap="round">
          <path d="M0 34 C 20 31, 35 36, 50 34 S 80 30, 100 33" strokeWidth={1.6} />
          <path d="M20 0 C 22 18, 18 40, 22 64" strokeWidth={0.9} />
          <path d="M50 0 C 48 20, 52 44, 49 64" strokeWidth={0.9} />
          <path d="M80 0 C 82 22, 78 42, 82 64" strokeWidth={0.9} />
        </g>
        {/* a stream */}
        <path d="M0 60 C 15 56, 30 62, 45 59 S 75 54, 100 58" fill="none" stroke="#3aa5c2" strokeOpacity={0.18} strokeWidth={1.2} />

        {routePts && routePts.length > 0 && (
          <polyline
            points={`${CENTRE.x},${CENTRE.y} ${routePts.join(" ")}`}
            fill="none"
            stroke="var(--color-ice)"
            strokeOpacity={0.75}
            strokeWidth={0.55}
            strokeDasharray="2 1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="motion-safe:animate-flow"
          />
        )}

        {/* village centre */}
        <g>
          <rect x={CENTRE.x - 1.6} y={CENTRE.y - 1.6} width={3.2} height={3.2} rx={0.6} fill="#e8eef8" />
          <text x={CENTRE.x} y={CENTRE.y + 2.4} fontSize={2.6} textAnchor="middle" dominantBaseline="hanging" className="max-sm:[font-size:4.8px]" fill="#9aa9c2">
            Centre
          </text>
        </g>

        {homes.map((home) => {
          const dim = focusAsha && focusAsha !== "all" && home.asha !== focusAsha
          const isSel = shown === home.code
          const desc = home.status
            ? `${home.code}${home.firstName ? `, ${home.firstName}` : ""}, ${home.asha}'s area, ${home.list === "t1" ? "urgent" : home.list === "nc" ? "not covered tonight" : "on tonight's list"}, ${STATUS_WORD[home.status]}`
            : `${home.code}, ${home.asha}'s area, not on tonight's list`
          return (
            <g
              key={home.code}
              tabIndex={0}
              role="button"
              aria-label={desc}
              aria-pressed={selected === home.code}
              onMouseEnter={() => setHover(home.code)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(home.code)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(home.code)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  onSelect?.(home.code)
                }
              }}
              className="cursor-pointer outline-none"
              style={{ opacity: dim ? 0.22 : 1, transition: "opacity 300ms" }}
            >
              <circle cx={home.x} cy={home.y} r={3.4} fill="transparent" />
              {home.list === "t1" && !dim && (
                <circle
                  cx={home.x}
                  cy={home.y}
                  r={2}
                  fill="none"
                  stroke="var(--color-ice)"
                  strokeWidth={0.5}
                  className="origin-center [transform-box:fill-box] motion-safe:animate-ping-slow"
                />
              )}
              {home.list === "t1" && (
                <circle cx={home.x} cy={home.y} r={2.5} fill="none" stroke="var(--color-ice)" strokeWidth={0.45} />
              )}
              {home.status ? (
                <StatusShape status={home.status} x={home.x} y={home.y} r={1.55} />
              ) : (
                <circle cx={home.x} cy={home.y} r={1} fill="#3b4a68" />
              )}
              {isSel && (
                <circle cx={home.x} cy={home.y} r={3.3} fill="none" stroke="#e8eef8" strokeWidth={0.4} strokeDasharray="1 0.8" />
              )}
            </g>
          )
        })}
      </svg>

      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-[15rem] -translate-x-1/2 rounded-lg bg-ink-950/95 px-3 py-2 text-xs text-snow shadow-xl ring-1 ring-white/15"
          style={{
            left: `${Math.min(84, Math.max(16, tip.x))}%`,
            top: `${(tip.y / 64) * 100}%`,
            transform: `translate(-50%, ${tip.y > 36 ? "calc(-100% - 14px)" : "14px"})`,
          }}
        >
          <p className="font-semibold">
            {tip.code}
            {tip.firstName && <span className="font-normal text-mist">, {tip.firstName}</span>}
          </p>
          <p className="mt-0.5 text-mist">
            {tip.status ? STATUS_WORD[tip.status] : "Not on tonight's list"}
            {tip.list === "t1" && ", urgent"}
            {tip.list === "nc" && ", not covered tonight"}. {tip.asha}'s area.
          </p>
          {tip.reasons && <p className="mt-1 text-snow/90">{tip.reasons.join(". ")}</p>}
        </div>
      )}
    </div>
  )
}
