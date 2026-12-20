import {
  CheckCircle2, Circle, CloudOff, HeartHandshake, Loader2, MessageCircleReply, RefreshCw, Siren, TriangleAlert,
} from "lucide-react"
import type { ReactNode } from "react"
import { Link, useParams } from "wouter"

import { TriageBadge } from "@/components/TriageBadge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { SUPPORT } from "@/lib/homecheck"
import { usePerson } from "@/lib/people"
import { retry, useVisit, type OutboxEntry } from "@/lib/outbox"
import { ADVICE, isAnswered, useReferral } from "@/lib/referrals"
import { rules } from "@/lib/rules"
import { TRIAGE } from "@/lib/triage"
import type { TriageLevel } from "@/lib/triage-core"
import { cn } from "@/lib/utils"

// Screen 3: the result of one visit, from the phone's queue (lib/outbox.ts).
// Shows the phone's own triage at once, works offline, and switches to the server's
// answer once the visit is sent. RED and YELLOW then follow the case to the CHO's reply.
export function Result() {
  const { visitId = "" } = useParams()
  const entry = useVisit(visitId)

  if (!entry) {
    return (
      <div className="space-y-4 px-4 pt-8 text-center">
        <p className="hindi text-lg font-semibold">यह जाँच इस फ़ोन पर नहीं मिली</p>
        <p className="text-sm text-muted-foreground">This visit isn't saved on this phone.</p>
        <BackLink />
      </div>
    )
  }
  if (entry.body.outcome === "UNREACHABLE") return <Unreachable entry={entry} />
  return <Seen entry={entry} />
}

function Seen({ entry }: { entry: OutboxEntry }) {
  const person = usePerson(entry.personId)
  const server = entry.result
  const triage = (server?.triage ?? entry.local.triage ?? "GREEN") as TriageLevel
  const reasons = server?.reasons ?? entry.local.reasons
  const count = server?.countForTriage ?? entry.local.countForTriage
  const t = TRIAGE[triage]
  const Icon = t.icon
  const fastBpm = rules.fastBpm(entry.ageGroup)
  const m = entry.body.measurement

  return (
    <div className="space-y-4 px-4 pt-4">
      <Card className="gap-0 overflow-hidden rounded-2xl py-0">
        <div className={cn("flex items-center gap-4 p-5", t.solid)}>
          <Icon className="size-12 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-3xl font-bold">
              <span className="hindi">{t.hindi}</span> <span className="text-xl font-semibold">· {t.english}</span>
            </p>
            <p className="hindi text-xl leading-snug">{t.action}</p>
            <p className="text-base">{t.actionEn}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x">
          <div className="p-4">
            <p className="text-sm text-muted-foreground">Breaths a minute</p>
            <p className="font-display text-4xl leading-tight font-semibold tabular-nums">{count ?? "—"}</p>
            <p className="text-sm text-muted-foreground">
              {methodLabel(m)}
              {fastBpm !== null && ` · fast is ${fastBpm} or more`}
            </p>
          </div>
          <div className="p-4">
            <p className="text-sm text-muted-foreground">Patient</p>
            <p className="truncate font-display text-xl font-semibold">{person.name}</p>
            <p className="text-sm text-muted-foreground">{person.age}</p>
            <p className="text-sm whitespace-nowrap text-muted-foreground">{person.householdId && `House ${person.householdId}`}</p>
          </div>
        </div>
        {reasons.length > 0 && (
          <ul className="space-y-1 border-t px-4 py-3">
            {reasons.map((r) => (
              <li key={r} className="flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>
                  <span className="hindi block">{rules.reasonHi(r, entry.ageGroup)}</span>
                  <span className="block text-muted-foreground">{rules.reasonEn(r, entry.ageGroup)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {m?.verification === "DISAGREED" && (
          <p className="border-t px-4 py-2 text-sm text-muted-foreground">
            Camera {m.breathsPerMin} · hand count {m.manualBpm}: {count} sets the triage.
          </p>
        )}
      </Card>

      {triage === "EMERGENCY" && (
        <Link
          href={`/emergency/visit/${entry.visitId}`}
          className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-triage-emergency text-xl font-bold text-white shadow-lg"
        >
          <Siren className="size-7" aria-hidden="true" />
          <span className="hindi">आपातकाल मोड खोलें</span>
          <span className="text-base font-semibold">· Open emergency mode</span>
        </Link>
      )}

      {(server?.handCountNeeded ?? entry.local.handCountNeeded) ? (
        <HandCountNeeded personId={entry.personId} />
      ) : (
        (triage === "RED" || triage === "YELLOW") && <CaseCard entry={entry} />
      )}
      {triage === "GREEN" && <HomeCare />}
      {entry.body.referralId && <EarlierCase entry={entry} />}
      {entry.body.supportNeeded && <SupportAsked entry={entry} />}

      <SyncStatus entry={entry} />

      {server && entry.local.triage && server.triage !== entry.local.triage && (
        <p className="text-center text-sm text-muted-foreground">
          The phone said <TriageBadge triage={entry.local.triage} size="sm" variant="soft" />; the server's result is
          shown.
        </p>
      )}

      <p className="text-center text-sm text-muted-foreground">
        <span className="hindi block">साँस गिनने में मदद, यह निदान नहीं है</span>
        Counting aid, not a diagnosis
      </p>
      <BackLink />
    </div>
  )
}

/** RED or YELLOW: the case card's path to the CHO and back (ReferralFlow). */
function CaseCard({ entry }: { entry: OutboxEntry }) {
  const referralId = entry.result?.referralId
  const ref = useReferral(referralId)
  const answered = isAnswered(ref)
  const sent = entry.state === "sent"

  const steps: { done: boolean; label: ReactNode }[] = [
    { done: true, label: <><span className="hindi">केस कार्ड फ़ोन पर सहेजा</span> · saved on the phone</> },
    { done: sent && !!referralId, label: <><span className="hindi">CHO को WhatsApp पर भेजा</span> · CHO alerted</> },
    { done: answered, label: <><span className="hindi">CHO का जवाब</span> · CHO's reply</> },
  ]

  return (
    <Card className="gap-3 rounded-2xl">
      <p className="px-4 font-display text-lg leading-tight font-semibold">Case card to the CHO</p>
      <ol className="space-y-2 px-4">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-2.5 text-sm">
            {s.done ? (
              <CheckCircle2 className="size-5 shrink-0 text-triage-green" aria-hidden="true" />
            ) : (
              <Circle className="size-5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
            )}
            <span className={s.done ? "" : "text-muted-foreground"}>{s.label}</span>
          </li>
        ))}
      </ol>

      {answered && ref?.choAction && (
        <div className="mx-4 rounded-xl bg-triage-green-soft p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-triage-green">
            <MessageCircleReply className="size-4" aria-hidden="true" />
            CHO {ref.choVia === "dashboard" ? "(dashboard)" : "(WhatsApp)"}
          </p>
          <p className="hindi mt-1 text-xl font-bold">{ADVICE[ref.choAction].hi}</p>
          <p className="text-sm text-muted-foreground">{ADVICE[ref.choAction].en}</p>
        </div>
      )}
      {!answered && ref?.status === "ESCALATED_SLA" && (
        <div className="mx-4 rounded-xl bg-triage-yellow-soft p-3 text-sm">
          <p className="hindi">
            CHO ने समय पर जवाब नहीं दिया: ब्लॉक अधिकारी को सूचना भेजी गई है। मरीज़ की हालत बिगड़े तो आपातकाल बटन दबाएँ।
          </p>
          <p className="mt-1 text-muted-foreground">
            The CHO didn't reply in time, so the block officer was told. If the patient gets worse, press the emergency button.
          </p>
        </div>
      )}
      {sent && referralId && !answered && ref?.status !== "ESCALATED_SLA" && (
        <p className="flex items-center gap-2 px-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span>
            <span className="hindi">CHO के जवाब का इंतज़ार</span> · Waiting for the CHO's reply
          </span>
        </p>
      )}
    </Card>
  )
}

/** The camera count alone raised the triage: no referral until a hand count confirms it (v2 §6). */
function HandCountNeeded({ personId }: { personId: string }) {
  return (
    <Card className="gap-2 rounded-2xl border-triage-yellow px-4">
      <p className="hindi text-lg font-semibold">60 सेकंड हाथ से साँसें गिनें</p>
      <p className="hindi text-sm">
        कैमरे की गिनती अकेले केस भेजने के लिए काफ़ी नहीं है। हाथ से गिनकर दोबारा सहेजें, तब केस CHO को जाएगा।
      </p>
      <p className="text-sm text-muted-foreground">
        A camera count alone never sends a case. Count by hand for 60 s and save again; then the case goes to the CHO.
      </p>
      <Link href={`/measure/${personId}`} className={cn(buttonVariants({ size: "lg" }), "h-12 w-full text-base")}>
        <span className="hindi">हाथ से गिनें</span> · Count by hand
      </Link>
    </Card>
  )
}

/** What she recorded that the home needs. */
function SupportAsked({ entry }: { entry: OutboxEntry }) {
  const needs = (entry.body.supportNeeded ?? []).map((n) => SUPPORT[n.kind])
  return (
    <Card className="flex-row items-start gap-3 rounded-2xl px-4">
      <HeartHandshake className="mt-1 size-5 shrink-0 text-ember" aria-hidden="true" />
      <div>
        <p className="hindi text-base font-semibold">इस घर को चाहिए: {needs.map((n) => n.hi).join(", ")}</p>
        <p className="text-sm text-muted-foreground">
          This home needs: {needs.map((n) => n.en.toLowerCase()).join(", ")}. {entry.state === "sent" ? "The CHO can see it." : "The CHO sees it once this visit is sent."}
        </p>
      </div>
    </Card>
  )
}

/** A follow-up visit: whether it closed the earlier case. */
function EarlierCase({ entry }: { entry: OutboxEntry }) {
  const sent = entry.state === "sent"
  const closed = entry.result?.closedReferral
  const [hi, en] = !sent
    ? ["नेटवर्क मिलते ही पिछला केस बंद होगा", "The earlier case closes when this visit is sent."]
    : !closed
      ? ["पिछला केस बंद नहीं हुआ", "The earlier case didn't close. It may be closed already."]
      : closed.status === "COMPLETED"
        ? ["पिछला केस बंद: देखभाल मिली", "Earlier case closed: the care happened."]
        : ["पिछला केस बंद: देखभाल नहीं मिली", "Earlier case closed: the care didn't happen. The CHO can see why."]
  return (
    <Card className="flex-row items-start gap-3 rounded-2xl px-4">
      {closed ? (
        <CheckCircle2 className="mt-1 size-5 shrink-0 text-triage-green" aria-hidden="true" />
      ) : (
        <Circle className="mt-1 size-5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
      )}
      <div>
        <p className="hindi text-base font-semibold">{hi}</p>
        <p className="text-sm text-muted-foreground">{en}</p>
      </div>
    </Card>
  )
}

function HomeCare() {
  return (
    <Card className="gap-1 rounded-2xl px-4">
      <p className="hindi text-lg font-semibold">घर पर देखभाल</p>
      <p className="hindi text-sm">गरम रखें, दूध / पानी पिलाते रहें। हालत बिगड़े या कोई खतरे का संकेत दिखे तो दोबारा जाँचें।</p>
      <p className="text-sm text-muted-foreground">Keep warm, keep feeding. Recheck if worse or if any danger sign appears.</p>
    </Card>
  )
}

/** Where the visit is: on the phone only, sent, or refused by the server. */
function SyncStatus({ entry }: { entry: OutboxEntry }) {
  if (entry.state === "sent") {
    return (
      <p className="glass mx-auto flex w-fit items-center justify-center gap-2 rounded-full px-4 py-1.5 text-sm text-triage-green">
        <CheckCircle2 className="size-4" aria-hidden="true" />
        <span className="hindi">भेजा गया</span> · saved on the server
      </p>
    )
  }
  if (entry.state === "rejected") {
    return (
      <div className="rounded-xl border border-triage-red/30 bg-triage-red-soft p-3 text-sm">
        <p className="font-semibold text-triage-red">The server refused this visit ({entry.error}).</p>
        <p className="text-muted-foreground">It is still saved on this phone. Tell your CHO if this keeps happening.</p>
        <Button variant="outline" className="mt-2 h-11 px-3" onClick={() => retry(entry.visitId)}>
          <RefreshCw aria-hidden="true" /> Try again
        </Button>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl glass p-3 text-sm">
      <span className="flex items-center gap-2">
        <CloudOff className="size-4 shrink-0" aria-hidden="true" />
        <span>
          <span className="hindi">फ़ोन पर सहेजा, नेटवर्क मिलते ही भेजा जाएगा</span>
          <span className="block text-sm text-muted-foreground">
            Saved on the phone; sends when online{entry.attempts > 0 ? ` · ${entry.attempts} ${entry.attempts === 1 ? "try" : "tries"}` : ""}
            {entry.error === "no_api_url" ? " · API URL not set" : ""}
          </span>
        </span>
      </span>
      <Button variant="outline" className="h-11 px-3" onClick={() => retry(entry.visitId)}>
        <RefreshCw aria-hidden="true" /> Send
      </Button>
    </div>
  )
}

function Unreachable({ entry }: { entry: OutboxEntry }) {
  const person = usePerson(entry.personId)
  return (
    <div className="space-y-4 px-4 pt-6">
      <Card className="gap-1 rounded-2xl px-4">
        <p className="hindi text-xl font-bold">संपर्क नहीं हो सका</p>
        <p className="text-sm text-muted-foreground">Couldn't reach {person.name}.</p>
        <p className="hindi pt-2 text-sm">यह घर अगली सूची में फिर आएगा। दो बार संपर्क न होने पर CHO को दिखेगा।</p>
        <p className="text-sm text-muted-foreground">The home stays on the next list; after 2 tries the CHO sees it.</p>
      </Card>
      <SyncStatus entry={entry} />
      <BackLink />
    </div>
  )
}

function BackLink() {
  return (
    <Link href="/" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full rounded-xl text-base")}>
      <span className="hindi">सूची पर वापस</span> · Back to the list
    </Link>
  )
}

function methodLabel(m: OutboxEntry["body"]["measurement"]): string {
  if (!m) return "no count"
  if (m.method === "tap") return "hand count"
  if (m.verification === "CONFIRMED") return "camera, hand-checked"
  if (m.manualBpm !== undefined) return "camera + hand count"
  return "camera"
}
