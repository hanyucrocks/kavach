import { ArrowLeft, Camera, ChevronRight, Hand } from "lucide-react"
import { Link, useParams } from "wouter"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { demoPerson } from "@/lib/demo"
import { cn } from "@/lib/utils"

const DANGER_SIGNS = {
  child: [
    { hi: "पी नहीं पा रहा", en: "Cannot drink" },
    { hi: "दौरे / झटके", en: "Convulsions" },
    { hi: "बहुत सुस्त", en: "Very drowsy" },
    { hi: "छाती अंदर धँसना", en: "Chest indrawing" },
  ],
  elder: [
    { hi: "कंपकंपी", en: "Shivering" },
    { hi: "उलझन", en: "Confusion" },
    { hi: "लड़खड़ाती बोली", en: "Slurred speech" },
    { hi: "सुस्ती", en: "Drowsiness" },
  ],
}

// Screen 2: 60 s breath count + danger signs (POST /measure, then triage). Shell only.
export function Measure() {
  const { personId = "" } = useParams()
  const person = demoPerson(personId)

  return (
    <div className="space-y-4 px-4 pt-4">
      <div className="flex items-center gap-3">
        <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "rounded-full")} aria-label="Back">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <p className="text-lg font-semibold">{person.name}</p>
          <p className="text-sm text-muted-foreground">
            {person.age} · {person.kind === "child" ? "Child" : "Elder"}
          </p>
        </div>
      </div>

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
      <p className="-mt-2 text-center text-xs text-muted-foreground">Camera module: Member A · tap-assisted fallback if needed</p>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            <span className="hindi">खतरे के संकेत</span> <span className="text-muted-foreground">· Danger signs</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {DANGER_SIGNS[person.kind].map((s) => (
            <label key={s.en} className="flex min-h-12 items-center gap-3 rounded-lg px-1 active:bg-muted">
              <Checkbox className="size-6" />
              <span className="hindi text-base">{s.hi}</span>
              <span className="text-sm text-muted-foreground">{s.en}</span>
            </label>
          ))}
          <p className="pt-2 text-xs text-muted-foreground">Any danger sign makes the case at least RED.</p>
        </CardContent>
      </Card>

      <Link href={`/result/${person.personId}`} className={cn(buttonVariants({ size: "xl" }), "w-full")}>
        <span className="hindi">नतीजा देखें</span>
        <ChevronRight aria-hidden="true" />
      </Link>
    </div>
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
