import { Camera, Hand, ShieldCheck } from "lucide-react"
import { useState } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

import { COPY } from "./copy.ts"
import { Say, SayButton } from "./Say.tsx"

/**
 * Consent before the camera opens (plan v2 section 6). The time is kept with the visit as
 * consentAt. Saying no is always possible, and leads to counting by hand.
 */
export function ConsentStep({ onAgree, onDecline }: { onAgree: (consentAt: string) => void; onDecline: () => void }) {
  const [agreed, setAgreed] = useState(false)

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-start gap-3 text-base font-semibold">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-triage-green-soft text-triage-green">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <Say line={COPY.consentTitle} stacked />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="rounded-xl bg-muted px-3 py-2.5 text-sm leading-relaxed">
          <Say line={COPY.consentBody} stacked />
        </p>
        <label
          className={cn(
            "flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2 transition-colors motion-reduce:transition-none",
            agreed ? "border-triage-green bg-triage-green-soft" : "border-border active:bg-muted",
          )}
        >
          <Checkbox className="size-6 border-muted-foreground" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
          <Say line={COPY.consentCheck} className="text-base" />
        </label>
        <SayButton
          line={COPY.consentAgree}
          icon={<Camera aria-hidden="true" />}
          className="w-full"
          disabled={!agreed}
          onClick={() => onAgree(new Date().toISOString())}
        />
        <SayButton
          line={COPY.consentDecline}
          icon={<Hand aria-hidden="true" />}
          variant="outline"
          className="w-full"
          onClick={onDecline}
        />
      </CardContent>
    </Card>
  )
}
