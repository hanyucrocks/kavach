import { ChevronDown, Flame, House } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { answer, QUESTIONS, SUPPORT, SUPPORT_KINDS, toggleNeed, type HomeAnswers } from "@/lib/homecheck"
import { cn } from "@/lib/utils"

const choice = (on: boolean) => cn("h-auto min-h-12 flex-col gap-0 rounded-xl px-2 py-1.5 whitespace-normal", on && "ring-2 ring-ember")

/** Is the home ready for the cold? Folded until she opens it: the person's health comes first. */
export function HomeCheck({ value, onChange }: { value: HomeAnswers; onChange: (a: HomeAnswers) => void }) {
  const [open, setOpen] = useState(false)
  const done = QUESTIONS.filter((q) => value.readiness[q.field] !== undefined).length
  return (
    <Card className="gap-0 rounded-2xl py-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="home-check"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left"
      >
        <House className="size-6 shrink-0 text-ember" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="hindi block text-base leading-snug font-semibold">घर ठंड के लिए तैयार है?</span>
          <span className="block text-sm text-muted-foreground">
            Is the home ready for the cold? · {done === 0 && value.needs.length === 0 ? "optional" : `${done} of ${QUESTIONS.length} answered`}
          </span>
        </span>
        <ChevronDown className={cn("size-5 shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
      </button>

      <div id="home-check" hidden={!open} className="space-y-5 border-t px-4 py-4">
        {QUESTIONS.map((q) => (
          <fieldset key={q.field} className="space-y-2">
            <legend className="text-base leading-snug font-semibold">
              <span className="hindi block">{q.hi}</span>
              <span className="block text-sm font-normal text-muted-foreground">{q.en}</span>
            </legend>
            <div className={cn("grid gap-2", q.options.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
              {q.options.map((o) => {
                const on = value.readiness[q.field] === o.value
                return (
                  <Button key={String(o.value)} variant="outline" className={choice(on)} aria-pressed={on} onClick={() => onChange(answer(value, q.field, o.value))}>
                    <span className="hindi text-base leading-tight">{o.hi}</span>
                    <span className="text-sm leading-tight text-muted-foreground">{o.en}</span>
                  </Button>
                )
              })}
            </div>
            {q.field === "heating" && value.readiness.heating === "unsafe" && (
              // Delhi DGHS cold-wave advisory, the source of the list's "Unsafe heating" points (rules.json).
              <p role="alert" className="flex gap-2 rounded-xl bg-triage-yellow-soft px-3 py-2.5 ring-1 ring-triage-yellow">
                <Flame className="mt-0.5 size-5 shrink-0 text-triage-yellow" aria-hidden="true" />
                <span>
                  <span className="hindi block text-base leading-snug font-semibold">अभी बताएँ: बंद कमरे में अँगीठी या कोयला न जलाएँ। इसकी गैस से जान जा सकती है।</span>
                  <span className="block text-sm">Tell them now: no coal or wood fire in a closed room. Its gas can kill.</span>
                </span>
              </p>
            )}
          </fieldset>
        ))}

        <fieldset className="space-y-2 border-t pt-4">
          <legend className="sr-only">What does this home need?</legend>
          <p className="text-base leading-snug font-semibold" aria-hidden="true">
            <span className="hindi block">इस घर को क्या चाहिए?</span>
            <span className="block text-sm font-normal text-muted-foreground">What does this home need?</span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            {SUPPORT_KINDS.map((k) => {
              const on = value.needs.includes(k)
              return (
                <Button key={k} variant="outline" className={choice(on)} aria-pressed={on} onClick={() => onChange(toggleNeed(value, k))}>
                  <span className="hindi text-base leading-tight">{SUPPORT[k].hi}</span>
                  <span className="text-sm leading-tight text-muted-foreground">{SUPPORT[k].en}</span>
                </Button>
              )
            })}
          </div>
          <p className="text-sm text-muted-foreground">Saved with this visit, and the CHO sees it. Kavach records the request; it doesn't deliver anything.</p>
        </fieldset>
      </div>
    </Card>
  )
}
