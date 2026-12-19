import { useEffect, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

import { EXAMPLE_NIGHT } from "../data/example-night"
import { FRESH_MS, type Live } from "../live"

const day = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))
const clock = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(ms)

/**
 * Real readings, set straight on the snow at the foot of the scene. A number Kavach hasn't sent shows as a dash, never as a zero or a guess. On the example
 * night the three list numbers are the example's and each says so; the weather and waiting cases stay real.
 */
export function LiveStrip({ live, example }: { live: Live; example: boolean }) {
  const { waiting, weather } = live
  const real = example ? null : live.list
  const list = example ? EXAMPLE_NIGHT : live.list
  const homes = list?.homes.length ?? 0
  return (
    <div className="relative z-10">
      <div className="mx-auto w-full max-w-7xl px-5 pt-2 pb-7 sm:px-8">
        <div className="flex flex-col gap-x-8 gap-y-2 lg:flex-row lg:items-baseline lg:justify-between">
          <Freshness live={live} example={example} />
          <p className="text-sm text-[#c9d6ee] max-lg:order-last">
            The system is real. The people are made up.
            {real && !real.today && ` This is the latest list, from ${day(real.date)}.`}
            {real?.simulatedMinC != null && ` This list imagines a ${real.simulatedMinC} °C night.`} Weather from{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-snow">
              Open-Meteo
            </a>
            .
          </p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 xl:grid-cols-6">
          <Reading
            label={weather ? `in the village at ${weather.at}` : "in the village now"}
            value={weather && `${weather.nowC.toFixed(1)} °C`}
          />
          <Reading
            label={weather ? (weather.cold ? "low tomorrow, a cold night" : "low tomorrow, not cold") : "low tomorrow"}
            value={weather && `${weather.lowC.toFixed(1)} °C`}
          />
          <Reading
            label={example ? `in ${homes} example homes` : list ? `to check, in ${homes} ${homes === 1 ? "home" : "homes"}` : "to check"}
            value={list && `${list.people} people`}
          />
          <Reading
            label={example ? "urgent in the example" : "urgent, to see first"}
            value={list && String(list.urgent)}
            mark={list && list.urgent > 0 ? "bg-[#ff4d73]" : undefined}
          />
          <Reading
            label={example ? "seen in the example" : real?.today === false ? "seen since that list" : "seen so far tonight"}
            value={list && `${list.seen} of ${list.people}`}
            mark={list && list.seen > 0 ? "bg-[#35d6c0]" : undefined}
          />
          <Reading label="cases waiting for a reply" value={waiting === null ? null : String(waiting)} />
        </dl>
      </div>
    </div>
  )
}

function Reading({ label, value, mark }: { label: string; value: string | null; mark?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-1 text-sm leading-snug text-[#c9d6ee]">{label}</dt>
      <dd className="flex items-center gap-2 numeral text-[1.9rem] leading-none text-snow sm:text-[2.1rem]">
        {mark && <span aria-hidden="true" className={cn("size-2.5 rounded-full", mark)} />}
        {/* A new key replays the entrance, so a changed number catches the eye. */}
        <span key={value} className="motion-safe:animate-feed-in">
          {value ?? <span className="text-[#c9d6ee]">–</span>}
        </span>
      </dd>
    </div>
  )
}

function Freshness({ live, example }: { live: Live; example: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const { checkedAt, failed, list, weather } = live
  const age = checkedAt === null ? null : Math.max(0, now - checkedAt)
  const fresh = age !== null && age < FRESH_MS
  let text: ReactNode = "Asking Kavach for tonight's list…"
  if (fresh) text = <>Live from Kavach. Checked {Math.round(age / 1000)} s ago.</>
  if (!fresh && checkedAt !== null) text = <>Kavach isn't answering. These numbers are from {clock(checkedAt)} IST.</>
  if (example) {
    // A warm list says so itself; before 6 PM there's only the forecast to go by.
    const warm = (list?.today && !list.coldNight) || (weather && !weather.cold)
    const why = !fresh ? "Kavach isn't answering" : warm ? "It isn't cold tonight" : "There's no list for tonight"
    text = `Example night. ${why}, so the homes show a ${EXAMPLE_NIGHT.minC} °C night.`
  }
  if (checkedAt === null && failed) text = "Kavach isn't answering, so there's no list to show right now."
  return (
    <p className="flex items-center gap-2.5 text-sm font-medium text-snow">
      <span aria-hidden="true" className="relative grid size-2.5 place-items-center">
        {fresh && !example && <span className="absolute size-2.5 rounded-full bg-[#35d6c0] motion-safe:animate-ping-slow" />}
        <span className={cn("size-2.5 rounded-full", example ? "bg-amber" : fresh ? "bg-[#35d6c0]" : failed ? "bg-amber" : "bg-mist")} />
      </span>
      {text}
    </p>
  )
}
