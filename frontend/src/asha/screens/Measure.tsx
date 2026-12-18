import { ArrowLeft, Camera, ChevronRight, RotateCcw, X } from "lucide-react"
import { useState, type ReactNode } from "react"
import { Link, useLocation, useParams } from "wouter"

import { BreathCapture, COPY, withHandCount, TapCounter, type CaptureOutcome } from "@/asha/capture"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { usePerson } from "@/lib/people"
import { countForTriage, handCountNeeded, saveVisit, type Measurement } from "@/lib/outbox"
import { rules } from "@/lib/rules"
import type { Sign } from "@/lib/triage-core"
import { cn } from "@/lib/utils"

// Screen 2: 60 s breath count + danger signs. The count comes from A's capture module
// (frontend/src/asha/capture/): consent, aim, 60 s of camera motion, POST /measure, a plain
// instruction on each refusal and counting by hand after two (plan v2 §6). A count typed by hand
// is the fallback. When a camera count alone would raise the triage, the screen asks for a 60 s hand
// count before saving; the higher count wins and the CHO sees both. "See result" saves the visit
// on the phone (lib/outbox.ts) and opens the result, or emergency mode on any emergency sign.
export function Measure() {
  const { personId = "" } = useParams()
  const person = usePerson(personId)
  const [, navigate] = useLocation()
  const [signs, setSigns] = useState<Set<string>>(new Set())
  const [handCount, setHandCount] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const [outcome, setOutcome] = useState<CaptureOutcome | null>(null)
  const { emergency, danger } = rules.signsFor(person.ageGroup)

  const bpm = Number.parseInt(handCount, 10)
  const validCount = Number.isFinite(bpm) && bpm > 0 && bpm <= 150
  const measurement: Measurement | null =
    outcome ??
    (validCount ? { method: "tap", breathsPerMin: bpm, quality: "NOT_USED", refusals: [], verification: "MANUAL" } : null)
  const canSave = !cameraOn && (measurement !== null || signs.size > 0)
  const confirmByHand = needsHandCount(person.ageGroup, measurement, [...signs])

  const toggle = (id: string, on: boolean) =>
    setSigns((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const save = () => {
    const { visitId, triage } = saveVisit({
      personId: person.personId,
      ageGroup: person.ageGroup,
      dangerSigns: [...signs],
      measurement,
    })
    navigate(triage === "EMERGENCY" ? `/emergency/visit/${visitId}` : `/result/${visitId}`)
  }

  return (
    <div className="space-y-4 px-4 pt-4">
      <div className="flex items-center gap-3">
        <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "rounded-full")} aria-label="Back">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <p className="text-lg font-semibold">{person.name}</p>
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
        onToggle={toggle}
        tone="emergency"
      />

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
          <Button variant="ghost" className="w-full" onClick={() => setCameraOn(false)}>
            <X aria-hidden="true" />
            <span className="hindi">रोकें</span> · Stop
          </Button>
        </div>
      ) : outcome ? (
        <CountCard
          outcome={outcome}
          onAgain={() => {
            setOutcome(null)
            setCameraOn(true)
          }}
        />
      ) : (
        <>
          <Button size="xl" className="w-full" onClick={() => setCameraOn(true)}>
            <Camera aria-hidden="true" />
            <span className="hindi">{COPY.start.hi}</span>
          </Button>
          <p className="-mt-2 text-center text-xs text-muted-foreground">
            Camera count: {COPY.experimental.en.toLowerCase()} · or count by hand below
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
              className="h-14 w-32 rounded-xl border bg-background px-4 text-3xl font-bold tabular-nums"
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
              This count alone would send the case. Count by hand for 60 s first: the higher count is used, and the CHO sees both.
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

      <Button size="xl" className="w-full" disabled={!canSave} onClick={save}>
        <span className="hindi">नतीजा देखें</span>
        <ChevronRight aria-hidden="true" />
      </Button>
      {!canSave && <p className="-mt-2 text-center text-xs text-muted-foreground">Count the breaths or tick a sign first.</p>}
    </div>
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
            <Checkbox className="size-6" checked={checked.has(s.id)} onCheckedChange={(v) => onToggle(s.id, v === true)} />
            <span className="min-w-0">
              <span className="hindi block text-base">{s.hi}</span>
              <span className="block text-sm text-muted-foreground">{s.en}</span>
            </span>
          </label>
        ))}
        <p className="pt-2 text-xs text-muted-foreground">{note}</p>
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
    return handCountNeeded(m, signs, rules.triage(ageGroup, countForTriage(m), signs).triage)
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

/** The count, once there is one: the number, how it was made, and "count again". */
function CountCard({ outcome, onAgain }: { outcome: CaptureOutcome; onAgain: () => void }) {
  const camera = outcome.method === "camera"
  const how = !camera
    ? "Hand count"
    : outcome.verification === "CONFIRMED"
      ? `Camera count, hand-checked (${outcome.manualBpm})`
      : outcome.verification === "DISAGREED"
        ? `Camera ${outcome.breathsPerMin} · hand count ${outcome.manualBpm}: the higher is used`
        : "Camera count"
  return (
    <Card className="gap-2 rounded-2xl px-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl font-bold tabular-nums">{countForTriage(outcome)}</p>
          <p className="text-sm text-muted-foreground">
            <span className="hindi">{COPY.perMin.hi}</span> · {how}
          </p>
        </div>
        <Button variant="outline" onClick={onAgain}>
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
