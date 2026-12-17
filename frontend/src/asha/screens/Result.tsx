import { CheckCircle2, Circle, Send, Volume2 } from "lucide-react"
import { Link, useParams } from "wouter"

import { TriageBadge } from "@/components/TriageBadge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { Triage } from "@/lib/api-types"
import { demoPerson } from "@/lib/demo"
import { TRIAGE } from "@/lib/triage"
import { cn } from "@/lib/utils"

const LEVELS: Triage[] = ["EMERGENCY", "RED", "YELLOW", "GREEN"]

// Screen 3: triage result, Hindi audio, case card to the CHO. Shows a sample RED result.
export function Result() {
  const { personId = "" } = useParams()
  const person = demoPerson(personId)
  const sample: Triage = "RED"
  const Icon = TRIAGE[sample].icon

  return (
    <div className="space-y-4 px-4 pt-4">
      <Card className="gap-0 overflow-hidden rounded-2xl py-0">
        <div className="flex items-center gap-4 bg-triage-red p-5 text-white">
          <Icon className="size-12 shrink-0" aria-hidden="true" />
          <div>
            <p className="hindi text-2xl font-bold">{TRIAGE[sample].hindi}</p>
            <p className="hindi text-lg">{TRIAGE[sample].action}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x">
          <div className="p-4">
            <p className="text-xs text-muted-foreground">Breaths / min</p>
            <p className="text-3xl font-bold tabular-nums">64</p>
            <p className="text-xs text-muted-foreground">fast for age (≥ 60)</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-muted-foreground">Patient</p>
            <p className="truncate text-base font-semibold">{person.name}</p>
            <p className="text-xs text-muted-foreground">sample result · demo</p>
          </div>
        </div>
      </Card>

      <Button size="xl" variant="outline" className="w-full" disabled>
        <Volume2 aria-hidden="true" />
        <span className="hindi">हिंदी में सुनें</span>
      </Button>

      <Card className="gap-3 rounded-2xl">
        <p className="px-4 text-sm font-semibold">Case card → CHO on WhatsApp</p>
        <ol className="space-y-2 px-4">
          {["Case card saved", "CHO alerted on WhatsApp", "CHO's reply, read out in Hindi"].map((step, i) => (
            <li key={step} className="flex items-center gap-2.5 text-sm">
              {i === 0 ? (
                <CheckCircle2 className="size-5 text-triage-green" aria-hidden="true" />
              ) : (
                <Circle className="size-5 text-muted-foreground/50" aria-hidden="true" />
              )}
              <span className={i === 0 ? "" : "text-muted-foreground"}>{step}</span>
            </li>
          ))}
        </ol>
        <div className="px-4">
          <Button size="xl" className="w-full" disabled>
            <Send aria-hidden="true" />
            <span className="hindi">CHO को भेजें</span>
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap justify-center gap-2 pt-1">
        {LEVELS.map((t) => (
          <TriageBadge key={t} triage={t} size="sm" variant="soft" />
        ))}
      </div>

      <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full")}>
        Back to watch list
      </Link>
    </div>
  )
}
