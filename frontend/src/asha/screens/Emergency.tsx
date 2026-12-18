import { BellOff, BellRing, CheckCircle2, Clock, CloudOff, Hospital, Phone, RefreshCw, X } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, Redirect, useParams } from "wouter"

import { DEMO_DIAL } from "@/lib/config"
import { DEMO } from "@/lib/demo"
import { lookupPerson, people, usePerson } from "@/lib/people"
import { useWatchList } from "@/lib/watchlist"
import {
  alertState,
  answerHospital,
  CHECK_AFTER_MS,
  type Emergency as EmergencyState,
  NOT_REACHED_REASONS,
  openEmergency,
  recordCall,
  resendAlert,
  setPerson,
  useEmergency,
} from "@/lib/emergency"
import { dialHref, helplinesFor } from "@/lib/helplines"
import { useJobs, useVisit } from "@/lib/outbox"
import { cn } from "@/lib/utils"

// Emergency mode (plan v2 §9). Works offline; the call comes first.
// Safety (CLAUDE.md): in demo mode there is no tel: link to 108, 102 or 112. The buttons dial
// VITE_DEMO_DIAL (a team phone) or nothing, and the DEMO banner stays on screen.

const FIRST_AID = [
  { hi: "गरम कमरे में ले जाएँ, गीले कपड़े उतारें।", en: "Move the person to a warm room and remove wet clothes." },
  { hi: "त्वचा से त्वचा का संपर्क और सूखे कंबल से गरम करें।", en: "Warm with skin-to-skin contact and dry blankets." },
  { hi: "पूरी तरह होश में हो तभी गरम पेय दें; बेहोश हो तो मुँह से कुछ न दें।", en: "Warm drinks only if fully alert; nothing by mouth if unconscious." },
  { hi: "ठंड से जमी त्वचा को न रगड़ें। बंद कमरे में लकड़ी या कोयला न जलाएँ।", en: "Do not rub frostbitten skin. No wood or coal fire in a closed room." },
]

/** /emergency: from the always-on button. The patient is chosen on the screen. */
export function EmergencyStart() {
  const [id] = useState(() => openEmergency(null, []))
  return <Redirect to={`/emergency/e/${id}`} replace />
}

/** /emergency/visit/:visitId: from a visit with an emergency sign. */
export function EmergencyFromVisit() {
  const { visitId = "" } = useParams()
  const visit = useVisit(visitId)
  const [id] = useState(() => openEmergency(visit?.personId ?? null, visit?.body.dangerSigns ?? []))
  return <Redirect to={`/emergency/e/${id}`} replace />
}

export function Emergency() {
  const { id = "" } = useParams()
  const em = useEmergency(id)
  const now = useNow(1000)
  if (!em) return <Redirect to="/emergency" replace />

  const lines = helplinesFor()
  const first = em.calls[0]

  return (
    <div className="flex flex-1 flex-col bg-triage-emergency px-4 pt-4 pb-8 text-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="hindi text-3xl font-bold">आपातकाल</p>
          <p className="text-sm font-semibold tracking-widest text-white/70">EMERGENCY</p>
        </div>
        <Link
          href="/"
          aria-label="Close emergency mode"
          className="flex size-12 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
        >
          <X className="size-6" />
        </Link>
      </div>

      <PersonLine em={em} />

      <div className="mt-4 space-y-3">
        {lines.map((l) => {
          const href = dialHref(l.line)
          const inner = (
            <>
              <span className="flex size-12 items-center justify-center rounded-full bg-triage-emergency text-white">
                <Phone className="size-6" aria-hidden="true" />
              </span>
              <span className="text-4xl font-black tabular-nums">{l.line}</span>
              <span className="min-w-0 leading-tight">
                <span className="hindi block text-lg font-bold">{l.hi}</span>
                <span className="block text-xs text-triage-emergency/70">{l.en}</span>
              </span>
            </>
          )
          const cls = "flex h-20 w-full items-center gap-4 rounded-2xl bg-white px-5 text-left text-triage-emergency shadow-lg active:scale-[0.98]"
          return href ? (
            <a key={l.line} href={href} className={cls} onClick={() => recordCall(em.id, l.line)}>
              {inner}
            </a>
          ) : (
            <button key={l.line} type="button" className={cls} onClick={() => recordCall(em.id, l.line)}>
              {inner}
            </button>
          )
        })}
        {DEMO && (
          <p className="text-center text-xs font-semibold text-white/80">
            {DEMO_DIAL
              ? "DEMO: these buttons ring the team's demo phone, never 108, 102 or 112"
              : "DEMO: no call is placed (VITE_DEMO_DIAL not set); the tap is recorded"}
          </p>
        )}
      </div>

      {em.calls.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-2xl bg-white/10 p-3 text-sm">
          {em.calls.map((c, i) => (
            <li key={i} className="flex items-center gap-2">
              <Clock className="size-4 shrink-0" aria-hidden="true" />
              <span className="hindi">{c.line} पर कॉल · {clock(c.ts)}</span>
              <span className="text-white/70">· called {c.line}{DEMO ? " (demo)" : ""}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <AlertStatus em={em} />
        <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3 text-white/70">
          <Hospital className="size-5 shrink-0" aria-hidden="true" />
          Nearest 24-hour facility: planned
        </div>
      </div>

      {first && <HospitalCheck em={em} due={first.ts + CHECK_AFTER_MS} now={now} />}

      <section className="mt-6 rounded-2xl bg-white/10 p-4">
        <p className="font-semibold">
          <span className="hindi">प्राथमिक उपचार</span> · First aid (cold)
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
          {FIRST_AID.map((f) => (
            <li key={f.en}>
              <span className="hindi block">{f.hi}</span>
              <span className="block text-white/70">{f.en}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-white/60">From the Delhi DGHS cold-wave advisory. Not reviewed by a clinician.</p>
      </section>
    </div>
  )
}

/** Who the emergency is for. The always-on button starts without one: the alert waits for it. */
function PersonLine({ em }: { em: EmergencyState }) {
  if (em.personId) return <Patient personId={em.personId} />
  return <ChoosePatient em={em} />
}

function Patient({ personId }: { personId: string }) {
  const p = usePerson(personId)
  return (
    <p className="mt-3 text-lg font-semibold">
      {p.name}
      {p.age && ` · ${p.age}`}
      {p.householdId && <span className="text-base font-normal text-white/75"> · House {p.householdId}</span>}
    </p>
  )
}

/** Tonight's list first: the patient is almost always one of these homes. */
function ChoosePatient({ em }: { em: EmergencyState }) {
  const list = useWatchList()
  const register = people.use().data
  return (
    <div className="mt-3 rounded-2xl bg-white/10 p-3">
      <p className="text-sm font-semibold">
        <span className="hindi">मरीज़ कौन है?</span> · Who is the patient?
        {em.calls.length > 0 && <span className="block text-xs text-white/70">The CHO is alerted once you choose.</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {list.items.map((item) => {
          const p = lookupPerson(item.personId, register)
          return (
            <button
              key={item.personId}
              type="button"
              onClick={() => setPerson(em.id, item.personId)}
              className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-triage-emergency"
            >
              {p?.name ?? item.personId}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Whether the CHO and block officer have been told, and never "alerted" when they weren't. */
function AlertStatus({ em }: { em: EmergencyState }) {
  const jobs = useJobs()
  const { state, retrying, error } = alertState(em, jobs)

  if (state === "not_delivered" || state === "refused") {
    return (
      <div className="col-span-2 space-y-2 rounded-xl bg-white p-3 text-base text-triage-emergency" role="alert">
        <p className="flex items-start gap-2 font-semibold">
          <BellOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>
            <span className="hindi block">अलर्ट नहीं पहुँचा: CHO को अभी फ़ोन करें</span>
            <span className="block text-sm font-normal">
              Alert not delivered: call the CHO now{state === "refused" && error ? ` (${error})` : ""}
            </span>
          </span>
        </p>
        {state === "not_delivered" && (
          <button
            type="button"
            disabled={retrying}
            onClick={() => resendAlert(em.id, jobs)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-triage-emergency text-sm font-semibold text-white disabled:opacity-60"
          >
            <RefreshCw className={cn("size-4", retrying && "animate-spin")} aria-hidden="true" />
            <span className="hindi">फिर से भेजें</span> · {retrying ? "Sending…" : "Send the alert again"}
          </button>
        )}
      </div>
    )
  }

  const shown: Record<string, { text: string; Icon: typeof BellRing }> = {
    no_call: { text: "CHO + block officer are alerted when you call", Icon: BellRing },
    no_patient: { text: "Choose the patient to alert the CHO", Icon: BellRing },
    waiting: { text: "Alert saved; sends when online", Icon: CloudOff },
    sent: { text: "CHO + block officer alerted", Icon: CheckCircle2 },
    already_reported: { text: "Already reported: CHO and officer know", Icon: CheckCircle2 },
  }
  const { text, Icon } = shown[state]
  return (
    <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {text}
    </div>
  )
}

/** E7: "Reached hospital?" 2 h after the first call (demo: 2 min). */
function HospitalCheck({ em, due, now }: { em: EmergencyState; due: number; now: number }) {
  const [askReason, setAskReason] = useState(false)
  if (em.hospital) {
    return (
      <p className="mt-4 flex items-center gap-2 rounded-2xl bg-white/10 p-3 text-sm">
        <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
        {em.hospital.reached ? (
          <span><span className="hindi">अस्पताल पहुँचे</span> · reached hospital, recorded</span>
        ) : (
          <span><span className="hindi">अस्पताल नहीं पहुँचे</span> · not reached ({em.hospital.reason}), recorded</span>
        )}
      </p>
    )
  }
  if (now < due) {
    const s = Math.ceil((due - now) / 1000)
    return (
      <p className="mt-4 flex items-center gap-2 text-sm text-white/80">
        <Clock className="size-4" aria-hidden="true" />
        <span className="hindi">अस्पताल पहुँचे?</span> · asked in {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
      </p>
    )
  }
  return (
    <div className="mt-4 rounded-2xl bg-white p-4 text-triage-emergency">
      <p className="hindi text-xl font-bold">क्या मरीज़ अस्पताल पहुँचे?</p>
      <p className="text-sm">Did the patient reach the hospital?</p>
      {!askReason ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => answerHospital(em.id, true)} className="h-12 rounded-xl bg-triage-green font-bold text-white">
            <span className="hindi">हाँ</span> · Yes
          </button>
          <button type="button" onClick={() => setAskReason(true)} className="h-12 rounded-xl bg-triage-emergency font-bold text-white">
            <span className="hindi">नहीं</span> · No
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {NOT_REACHED_REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => answerHospital(em.id, false, r.id)}
              className={cn("rounded-full border border-triage-emergency px-3 py-1.5 text-sm font-semibold")}
            >
              <span className="hindi">{r.hi}</span> · {r.en}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function clock(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })
}

function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}
