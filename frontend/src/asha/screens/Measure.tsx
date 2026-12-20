import { ArrowLeft, Camera, ClipboardCheck, Loader2, RotateCcw, X } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"
import { Link, useLocation, useParams } from "wouter"

import { BreathCapture, COPY, withHandCount, TapCounter, type CaptureOutcome } from "@/asha/capture"
import { SayButton } from "@/asha/capture/Say"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { NOT_REACHED_REASONS } from "@/lib/emergency"
import { NO_ANSWERS, type HomeAnswers } from "@/lib/homecheck"
import { people, usePerson, type PersonView } from "@/lib/people"
import { handCountNeeded, saveVisit, triageOf, type Measurement } from "@/lib/outbox"
import { rules } from "@/lib/rules"
import type { FollowUpAnswer } from "@/lib/outbox"
import { ADVICE, type OpenFollowUp, useFollowUp } from "@/lib/referrals"
import type { Sign } from "@/lib/triage-core"
import { cn } from "@/lib/utils"

import { HomeCheck } from "./HomeCheck"

const SEE_RESULT = { hi: "नतीजा देखें", en: "See the result" }

// Screen 2: 60 s breath count + danger signs. The count comes from A's capture module
// (frontend/src/asha/capture/): consent, aim, 60 s of camera motion, POST /measure, a plain
// instruction on each refusal and counting by hand after two (plan v2 §6). A count typed by hand
// is the fallback. When a camera count alone would raise the triage, the screen asks for a 60 s hand
// count before saving; the higher count wins and the CHO sees both. "See result" saves the visit
// on the phone (lib/outbox.ts) and opens the result, or emergency mode on any emergency sign.
export function Measure() {
  const { personId = "" } = useParams()
  const person = usePerson(personId)
  const { state } = people.use()
  const known = person.ageGroup !== ""
  // Opened by a link or a reload, before the register is on this phone.
  useEffect(() => {
    if (!known) void people.refresh()
  }, [known])
  if (known) return <Visit person={person} />

  const loading = state === "idle" || state === "loading"
  return (
    <div role="status" className="space-y-4 px-4 pt-10 text-center">
      {loading && <Loader2 className="mx-auto size-7 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      <p className="hindi text-lg font-semibold">{loading ? "मरीज़ की जानकारी आ रही है…" : "यह मरीज़ सूची में नहीं मिला"}</p>
      <p className="text-sm text-muted-foreground">
        {loading ? "Loading the patient…" : "This patient isn't in the register on this phone."}
      </p>
      <Link href="/" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 w-full")}>
        <span className="hindi">सूची पर वापस</span> · Back to the list
      </Link>
    </div>
  )
}

function Visit({ person }: { person: PersonView }) {
  const [, navigate] = useLocation()
  const [signs, setSigns] = useState<Set<string>>(new Set())
  const [handCount, setHandCount] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const [outcome, setOutcome] = useState<CaptureOutcome | null>(null)
  const followUp = useFollowUp(person.personId)
  const [answer, setAnswer] = useState<FollowUpAnswer | null>(null)
  const [home, setHome] = useState<HomeAnswers>(NO_ANSWERS)
  const { emergency, danger } = rules.signsFor(person.ageGroup)

  const bpm = Number.parseInt(handCount, 10)
  const validCount = Number.isFinite(bpm) && bpm > 0 && bpm <= 150
  const measurement: Measurement | null =
    outcome ??
    (validCount ? { method: "tap", breathsPerMin: bpm, quality: "NOT_USED", refusals: [], verification: "MANUAL" } : null)
  const canSave = !cameraOn && (measurement !== null || signs.size > 0)
  const confirmByHand = needsHandCount(person.ageGroup, measurement, [...signs])

  // v2 §9: an emergency sign opens emergency mode at once, with no scrolling to a button first.
  // Nothing is sent to the CHO until a call button is tapped, so a mis-tap costs one tap on ✕.
  const toggleEmergency = (id: string, on: boolean) => {
    if (on) save([...signs, id])
    else toggle(id, false)
  }

  const toggle = (id: string, on: boolean) =>
    setSigns((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const save = (dangerSigns = [...signs]) => {
    const { visitId, triage } = saveVisit({
      personId: person.personId,
      ageGroup: person.ageGroup,
      dangerSigns,
      measurement,
      followUp: answer,
      home,
    })
    navigate(triage === "EMERGENCY" ? `/emergency/visit/${visitId}` : `/result/${visitId}`)
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <div className="flex items-center gap-3">
        <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "size-11 rounded-full")} aria-label="Back to the list">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <p className="font-display text-2xl leading-tight font-semibold">{person.name}</p>
          <p className="text-sm text-muted-foreground">
            {person.age} · {person.kind === "child" ? "Child" : "Elder"}{person.householdId && ` · House ${person.householdId}`}
          </p>
        </div>
      </div>

      <SignList
        title={<><span className="hindi">आपातकाल के संकेत</span> <span className="text-muted-foreground">· Emergency signs</span></>}
        note="Any of these opens emergency mode at once."
        signs={emergency}
        checked={signs}
        onToggle={toggleEmergency}
        tone="emergency"
      />

      {followUp && <FollowUpCard followUp={followUp} answer={answer} onAnswer={setAnswer} />}

      {cameraOn ? (
        <div className="space-y-2">
          <BreathCapture
            personId={person.personId}
            ageGroup={person.ageGroup}
            onDone={(o) => {
              setOutcome(o)
              setCameraOn(false)
            }}
          />
          <Button variant="ghost" className="h-11 w-full text-base" onClick={() => setCameraOn(false)}>
            <X aria-hidden="true" />
            <span className="hindi">रोकें</span> · Stop
          </Button>
        </div>
      ) : outcome ? (
        <CountCard
          outcome={outcome}
          count={countUsed(person.ageGroup, outcome)}
          onAgain={() => {
            setOutcome(null)
            setCameraOn(true)
          }}
        />
      ) : (
        <>
          <SayButton line={COPY.start} icon={<Camera aria-hidden="true" />} className="w-full" onClick={() => setCameraOn(true)} />
          <p className="-mt-1 text-center text-sm text-balance text-muted-foreground">
            The camera helps count. It's a counting aid, not a diagnosis. Or count by hand below.
          </p>

          <Card className="gap-2 rounded-2xl px-4">
            <label htmlFor="hand-count" className="text-base font-semibold">
              <span className="hindi">हाथ से गिनी साँसें (60 सेकंड)</span>{" "}
              <span className="text-muted-foreground">· Hand count</span>
            </label>
            <input
              id="hand-count"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              value={handCount}
              onChange={(e) => setHandCount(e.target.value.replace(/\D/g, ""))}
              placeholder="—"
              className="h-14 w-32 rounded-xl border border-input bg-background px-4 font-display text-3xl font-semibold tabular-nums"
            />
            {handCount !== "" && !validCount && <p className="text-sm text-triage-red">Enter a count from 1 to 150.</p>}
          </Card>
        </>
      )}

      {outcome && confirmByHand && (
        <Card ref={showWhole} className="scroll-mt-4 gap-3 rounded-2xl bg-triage-yellow-soft px-4 ring-2 ring-triage-yellow">
          <p className="text-base font-semibold">
            <span className="hindi block">इस गिनती से केस आगे जाएगा: पहले 60 सेकंड हाथ से गिनें</span>
            <span className="block text-sm font-normal text-muted-foreground">
              This count alone would send the case. Count by hand for 60 s first: the more serious of the two is used, and the CHO sees both.
            </span>
          </p>
          <TapCounter onDone={(n) => setOutcome((o) => (o ? withHandCount(o, n) : o))} />
        </Card>
      )}

      <SignList
        title={<><span className="hindi">खतरे के संकेत</span> <span className="text-muted-foreground">· Danger signs</span></>}
        note="Any danger sign makes the case at least RED."
        signs={danger}
        checked={signs}
        onToggle={toggle}
      />

      <HomeCheck value={home} onChange={setHome} />

      <SayButton line={SEE_RESULT} icon={<ClipboardCheck aria-hidden="true" />} className="w-full" disabled={!canSave} onClick={() => save()} />
      {!canSave && <p className="-mt-1 text-center text-sm text-muted-foreground">Count the breaths or tick a sign first.</p>}
    </div>
  )
}

/**
 * The CHO answered this person's last case: did the care happen? The answer is saved with this visit
 * and closes that case (v2 §8). She can leave it blank; the case then stays open.
 */
function FollowUpCard({
  followUp, answer, onAnswer,
}: {
  followUp: OpenFollowUp
  answer: FollowUpAnswer | null
  onAnswer: (a: FollowUpAnswer | null) => void
}) {
  const [missed, setMissed] = useState(false)
  const { referralId } = followUp
  const choice = (on: boolean) => cn("h-auto min-h-14 flex-col gap-0 rounded-xl py-2 whitespace-normal", on && "ring-2 ring-ember")
  return (
    <Card className="gap-3 rounded-2xl px-4">
      <div>
        <p className="hindi text-lg font-semibold">CHO की सलाह: {ADVICE[followUp.choAction].hi}</p>
        <p className="text-sm text-muted-foreground">The CHO's advice last time: {ADVICE[followUp.choAction].en}</p>
      </div>
      <p className="text-base font-semibold">
        <span className="hindi">क्या यह देखभाल मिली?</span> <span className="text-muted-foreground">· Did this care happen?</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className={choice(answer?.careReceived === true)}
          aria-pressed={answer?.careReceived === true}
          onClick={() => {
            setMissed(false)
            onAnswer({ referralId, careReceived: true })
          }}
        >
          <span className="hindi text-base leading-tight">हाँ, मिली</span>
          <span className="text-sm text-muted-foreground">Yes</span>
        </Button>
        <Button
          variant="outline"
          className={choice(missed)}
          aria-pressed={missed}
          onClick={() => {
            setMissed(true)
            onAnswer(null) // until she picks the reason
          }}
        >
          <span className="hindi text-base leading-tight">नहीं मिली</span>
          <span className="text-sm text-muted-foreground">No</span>
        </Button>
      </div>
      {missed && (
        <>
          <p className="text-sm font-semibold">
            <span className="hindi">क्यों नहीं?</span> · Why not?
          </p>
          <div className="grid grid-cols-2 gap-2">
            {NOT_REACHED_REASONS.map((r) => (
              <Button
                key={r.id}
                variant="outline"
                className={choice(answer?.notCompletedReason === r.id)}
                aria-pressed={answer?.notCompletedReason === r.id}
                onClick={() => onAnswer({ referralId, careReceived: false, notCompletedReason: r.id })}
              >
                <span className="hindi text-base leading-tight">{r.hi}</span>
                <span className="text-sm text-muted-foreground">{r.en}</span>
              </Button>
            ))}
          </div>
        </>
      )}
      <p className="text-sm text-muted-foreground">
        {missed && !answer ? "Pick a reason, or that case stays open." : "Your answer closes that case when you save this visit. Count the breaths again too."}
      </p>
    </Card>
  )
}

function SignList({
  title, note, signs, checked, onToggle, tone,
}: {
  title: ReactNode
  note: string
  signs: Sign[]
  checked: Set<string>
  onToggle: (id: string, on: boolean) => void
  tone?: "emergency"
}) {
  return (
    <Card className={cn("rounded-2xl", tone === "emergency" && "border-triage-emergency/40")}>
      <CardHeader>
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {signs.map((s) => (
          <label key={s.id} className="flex min-h-12 items-center gap-3 rounded-lg px-1 active:bg-muted">
            <Checkbox className="size-6 border-muted-foreground" checked={checked.has(s.id)} onCheckedChange={(v) => onToggle(s.id, v === true)} />
            <span className="min-w-0">
              <span className="hindi block text-base">{s.hi}</span>
              <span className="block text-sm text-muted-foreground">{s.en}</span>
            </span>
          </label>
        ))}
        <p className="pt-2 text-sm text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

/**
 * v2 §6: a camera count is never the only evidence for a referral. True when an unconfirmed camera
 * count, with no sign ticked, is all that raises the triage. An unknown age group can't be triaged
 * here; the server's backstop (referralHeld) still applies.
 */
function needsHandCount(ageGroup: string, m: Measurement | null, signs: string[]): boolean {
  try {
    return handCountNeeded(m, signs, triageOf(ageGroup, m, signs).triage)
  } catch {
    return false
  }
}

/**
 * Scrolls the hand-count card to the top when it appears: otherwise its Start button sits under
 * the floating EMERGENCY bar on a phone. Declared once out here so it runs on mount only, not on
 * every render (ticking a sign would jump the page back).
 */
function showWhole(el: HTMLElement | null) {
  el?.scrollIntoView({ behavior: "smooth", block: "start" })
}

/** The count that sets the triage. An unknown age group can't be triaged: show the camera's count. */
function countUsed(ageGroup: string, o: CaptureOutcome): number {
  try {
    return triageOf(ageGroup, o, []).count ?? o.breathsPerMin
  } catch {
    return o.breathsPerMin
  }
}

/** The count, once there is one: the number, how it was made, and "count again". */
function CountCard({ outcome, count, onAgain }: { outcome: CaptureOutcome; count: number; onAgain: () => void }) {
  const camera = outcome.method === "camera"
  const how = !camera
    ? "Hand count"
    : outcome.verification === "CONFIRMED"
      ? `Camera count, hand-checked (${outcome.manualBpm})`
      : outcome.verification === "DISAGREED"
        ? `Camera ${outcome.breathsPerMin} · hand count ${outcome.manualBpm}: ${count} is used`
        : "Camera count"
  return (
    <Card className="gap-2 rounded-2xl px-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-5xl leading-none font-semibold tabular-nums">{count}</p>
          <p className="text-sm text-muted-foreground">
            <span className="hindi">{COPY.perMin.hi}</span> · {how}
          </p>
        </div>
        <Button variant="outline" className="h-11 px-3" onClick={onAgain}>
          <RotateCcw aria-hidden="true" />
          <span className="hindi">{COPY.tryAgain.hi}</span>
        </Button>
      </div>
      {camera && (
        <p className="text-xs text-muted-foreground">
          <span className="hindi">{COPY.experimental.hi}</span> · {COPY.experimental.en}
        </p>
      )}
    </Card>
  )
}
