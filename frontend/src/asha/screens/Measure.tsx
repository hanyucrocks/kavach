import { ArrowLeft, Camera, ChevronRight, Hand } from "lucide-react"
import { useState, type ReactNode } from "react"
import { Link, useLocation, useParams } from "wouter"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { usePerson } from "@/lib/people"
import { saveVisit } from "@/lib/outbox"
import { rules } from "@/lib/rules"
import type { Sign } from "@/lib/triage-core"
import { cn } from "@/lib/utils"

// Screen 2: 60 s breath count + danger signs. The camera block is a placeholder for A's capture
// module (frontend/src/asha/capture/), which will hand this screen a CaptureOutcome. Until then the
// hand count below is the count (the plan's tap fallback). "See result" saves the visit on the phone
// (lib/outbox.ts) and opens the result, or emergency mode on any emergency sign.
export function Measure() {
  const { personId = "" } = useParams()
  const person = usePerson(personId)
  const [, navigate] = useLocation()
  const [signs, setSigns] = useState<Set<string>>(new Set())
  const [handCount, setHandCount] = useState("")
  const { emergency, danger } = rules.signsFor(person.ageGroup)

  const bpm = Number.parseInt(handCount, 10)
  const validCount = Number.isFinite(bpm) && bpm > 0 && bpm <= 150
  const canSave = validCount || signs.size > 0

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
      measurement: validCount
        ? { method: "tap", breathsPerMin: bpm, quality: "NOT_USED", refusals: [], verification: "MANUAL" }
        : null,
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

      <Card className="gap-0 overflow-hidden rounded-2xl py-0">
        <div className="relative aspect-[4/3] bg-navy-deep">
          <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_45%,oklch(0.35_0.06_255),transparent)]" />
          <div className="absolute top-[30%] left-1/2 h-[38%] w-[44%] -translate-x-1/2 rounded-xl border-2 border-dashed border-ember/80" />
          <div className="absolute top-4 right-4 h-[18%] w-[20%] rounded-lg border border-dashed border-frost/40" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-4 text-frost">
            <span className="flex items-center gap-2 text-sm">
              <Hand className="size-4" aria-hidden="true" />
              <span className="hindi">पेट पर टैप करें</span>
            </span>
            <span className="flex size-14 items-center justify-center rounded-full border-4 border-ember/70 text-lg font-bold tabular-nums">
              60
            </span>
          </div>
        </div>
        <LiveWavePlaceholder />
      </Card>

      <Button size="xl" className="w-full" disabled>
        <Camera aria-hidden="true" />
        <span className="hindi">60 सेकंड गिनती शुरू करें</span>
      </Button>
      <p className="-mt-2 text-center text-xs text-muted-foreground">Camera module: Member A · until then, count by hand below</p>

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

/** Static stand-in for the live breathing wave canvas. */
function LiveWavePlaceholder() {
  const points = Array.from({ length: 121 }, (_, i) => {
    const x = (i / 120) * 320
    const y = 40 + Math.sin(i / 6.5) * 18 + Math.sin(i / 1.7) * 2
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(" ")

  return (
    <div className="bg-navy px-4 pt-3 pb-4">
      <div className="mb-1 flex items-center justify-between text-xs text-frost/70">
        <span>Live wave</span>
        <span className="tabular-nums">— /min</span>
      </div>
      <svg viewBox="0 0 320 80" className="h-16 w-full" aria-hidden="true">
        {[20, 40, 60].map((y) => (
          <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="var(--frost)" strokeOpacity="0.08" />
        ))}
        <polyline points={points} fill="none" stroke="var(--ember)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
