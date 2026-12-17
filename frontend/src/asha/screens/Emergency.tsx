import { BellRing, Clock, Hospital, Phone, X } from "lucide-react"
import { Link } from "wouter"

import { DEMO } from "@/lib/demo"

// Emergency mode (plan section 9). Must work offline; the call comes first.
// Safety: the skeleton has no tel: links. Real numbers are dialled only when demo mode is off.
const LINES = [
  { number: "108", hi: "एम्बुलेंस", en: "Ambulance" },
  { number: "102", hi: "मरीज़ परिवहन", en: "Patient transport (104 in Rajasthan)" },
  { number: "112", hi: "आपात सेवा", en: "Emergency services" },
]

const FIRST_AID = [
  "Move the person to a warm room and remove wet clothes.",
  "Warm with skin-to-skin contact and dry blankets.",
  "Warm drinks only if fully alert; nothing by mouth if unconscious.",
  "Do not rub frostbitten skin. No wood or coal fire in a closed room.",
]

export function Emergency() {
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

      <div className="mt-6 space-y-3">
        {LINES.map((l) => (
          <button
            key={l.number}
            type="button"
            className="flex h-20 w-full items-center gap-4 rounded-2xl bg-white px-5 text-left text-triage-emergency shadow-lg active:scale-[0.98]"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-triage-emergency text-white">
              <Phone className="size-6" aria-hidden="true" />
            </span>
            <span className="text-4xl font-black tabular-nums">{l.number}</span>
            <span className="min-w-0 leading-tight">
              <span className="hindi block text-lg font-bold">{l.hi}</span>
              <span className="block text-xs text-triage-emergency/70">{l.en}</span>
            </span>
          </button>
        ))}
        {DEMO && (
          <p className="text-center text-xs font-semibold text-white/80">DEMO: buttons will dial a dummy number, never 108 or 112</p>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
          <BellRing className="size-5 shrink-0" aria-hidden="true" />
          CHO + block officer alerted
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/10 p-3">
          <Hospital className="size-5 shrink-0" aria-hidden="true" />
          Nearest 24-hour facility
        </div>
      </div>

      <section className="mt-6 rounded-2xl bg-white/10 p-4">
        <p className="font-semibold">
          <span className="hindi">प्राथमिक उपचार</span> · First aid (cold)
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-white/90">
          {FIRST_AID.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-white/60">Hindi script and audio: Member A, doctor-approved.</p>
      </section>

      <div className="mt-4 flex items-center gap-2 text-sm text-white/80">
        <Clock className="size-4" aria-hidden="true" />
        <span className="hindi">2 घंटे बाद: अस्पताल पहुँचे?</span>
      </div>
    </div>
  )
}
