// The hero's live numbers. Everything here is read-only and comes from two places:
// - Kavach's own API: tonight's watch list and the cases waiting for a CHO's reply;
// - Open-Meteo, the forecast watchlistFn reads, for the same village point to two decimals.
// Only household codes, statuses and counts are kept. Names and reasons are dropped on arrival.
import { useCallback, useEffect, useRef, useState } from "react"

import type { HomeStatus, WatchList } from "@/lib/api-types"
import { API_URL } from "@/lib/config"

const VILLAGE = "DEMO-RAMPUR"
const POLL_MS = 10_000
const WEATHER_MS = 15 * 60_000
/** After this long without an answer the page stops calling itself live. */
export const FRESH_MS = 45_000
/** watchlistFn's rule: a minimum of 10 °C or colder makes a cold night. */
const COLD_NIGHT_C = 10

const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=26.85&longitude=80.95" +
  "&current=temperature_2m&daily=temperature_2m_min&timezone=Asia%2FKolkata&forecast_days=2"

export interface LiveHome {
  code: string
  status: HomeStatus
  /** Tier 1: fast breathing or a danger sign in the last week, or an open referral. */
  urgent: boolean
  people: number
}

export interface LiveList {
  /** The IST evening the list was made, YYYY-MM-DD. */
  date: string
  today: boolean
  /** False on a night above 10 °C: the list exists and is empty. */
  coldNight: boolean
  /** In visiting order. */
  homes: LiveHome[]
  people: number
  urgent: number
  seen: number
  /** The pretend minimum behind a demo list, or null when the forecast was real. */
  simulatedMinC: number | null
}

export interface LiveWeather {
  nowC: number
  /** "15:15", village time. */
  at: string
  lowC: number
  cold: boolean
}

export interface Live {
  list: LiveList | null
  waiting: number | null
  weather: LiveWeather | null
  /** When Kavach last answered, in ms. Null until the first answer. */
  checkedAt: number | null
  failed: boolean
}

const istDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())

export function summarise(w: WatchList, today = istDate()): LiveList {
  const homes = new Map<string, LiveHome>()
  for (const item of w.items) {
    if (!item.householdId) continue
    const status = item.status ?? "UNVERIFIED"
    const home = homes.get(item.householdId)
    if (!home) {
      homes.set(item.householdId, { code: item.householdId, status, urgent: item.tier === 1, people: 1 })
      continue
    }
    home.people += 1
    home.urgent ||= item.tier === 1
    // A home counts as seen only when everyone listed there has been seen.
    if (status === "UNVERIFIED" || home.status === "VERIFIED") home.status = status
  }
  return {
    date: w.date,
    today: w.date === today,
    coldNight: w.coldNight,
    homes: [...homes.values()],
    people: w.items.length,
    urgent: w.items.filter((i) => i.tier === 1).length,
    seen: w.items.filter((i) => i.status === "VERIFIED").length,
    simulatedMinC: w.forecast?.simulated ? w.forecastMinC : null,
  }
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** Null when no list was made today or in the last two days: the API says so with a 404 `no_list`. */
async function readList(): Promise<WatchList | null> {
  const res = await fetch(`${API_URL}/watchlist?village=${VILLAGE}`, { signal: AbortSignal.timeout(8000), cache: "no-store" })
  const body = (await res.json()) as { watchlist?: WatchList; reason?: string }
  if (res.status === 404 && body.reason === "no_list") return null
  if (!res.ok || !body.watchlist) throw new Error(`HTTP ${res.status}`)
  return body.watchlist
}

async function readWeather(): Promise<LiveWeather> {
  const w = (await getJson(WEATHER_URL)) as {
    current: { time: string; temperature_2m: number }
    daily: { temperature_2m_min: number[] }
  }
  // watchlistFn reads tomorrow's minimum: the early morning after tonight.
  const lowC = w.daily.temperature_2m_min[1]
  if (!Number.isFinite(w.current.temperature_2m) || !Number.isFinite(lowC)) throw new Error("no temperature")
  return { nowC: w.current.temperature_2m, at: w.current.time.slice(11, 16), lowC, cold: lowC <= COLD_NIGHT_C }
}

/** Polls while `watching` is true and the tab is visible; asks again at once when either comes back. */
export function useLive(watching: boolean): Live {
  const [live, setLive] = useState<Live>({ list: null, waiting: null, weather: null, checkedAt: null, failed: false })
  const weatherAt = useRef(0)

  const readKavach = useCallback(async () => {
    if (!API_URL) {
      setLive((l) => ({ ...l, failed: true }))
      return
    }
    try {
      const [w, r] = (await Promise.all([
        readList(),
        getJson(`${API_URL}/referrals?status=PENDING_CHO`),
      ])) as [WatchList | null, { referrals?: unknown[] }]
      setLive((l) => ({
        ...l,
        list: w && summarise(w),
        waiting: r.referrals?.length ?? null,
        checkedAt: Date.now(),
        failed: false,
      }))
    } catch {
      setLive((l) => ({ ...l, failed: true }))
    }
  }, [])

  useEffect(() => {
    if (!watching) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    const tick = async () => {
      clearTimeout(timer)
      if (stopped || document.hidden) return
      if (Date.now() - weatherAt.current > WEATHER_MS) {
        weatherAt.current = Date.now()
        readWeather().then(
          (weather) => setLive((l) => ({ ...l, weather })),
          // No reading is better than an old one shown as live. Try again in a minute.
          () => {
            weatherAt.current = Date.now() - WEATHER_MS + 60_000
            setLive((l) => ({ ...l, weather: null }))
          },
        )
      }
      await readKavach()
      if (!stopped) timer = setTimeout(tick, POLL_MS)
    }
    const onVisible = () => void tick()
    void tick()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [watching, readKavach])

  return live
}

const WORD = { UNVERIFIED: "To check", VERIFIED: "Seen", UNREACHABLE: "Couldn't reach" } as const

/** What tonight's list says about a home, in the words the rest of the page uses. */
export function describe(home: LiveHome | undefined) {
  if (!home) return "Not on the list"
  if (home.status === "UNVERIFIED" && home.urgent) return "Check first"
  return WORD[home.status]
}
