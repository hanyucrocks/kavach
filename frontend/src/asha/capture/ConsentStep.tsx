import { Camera, Hand, ShieldCheck } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"

import { COPY } from "./copy.ts"
import { Say } from "./Say.tsx"

/**
 * Consent before the camera opens (plan v2 section 6). The time is kept with the visit as
 * consentAt. Saying no is always possible, and leads to counting by hand.
 */
export function ConsentStep({ onAgree, onDecline }: { onAgree: (consentAt: string) => void; onDecline: () => void }) {
  const [agreed, setAgreed] = useState(false)

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-5 text-triage-green" aria-hidden="true" />
          <Say line={COPY.consentTitle} stacked />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-relaxed">
          <Say line={COPY.consentBody} stacked />
        </p>
        <label className="flex min-h-12 items-center gap-3 rounded-lg px-1 active:bg-muted">
          <Checkbox className="size-6" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
          <Say line={COPY.consentCheck} className="text-base" />
        </label>
        <Button size="xl" className="w-full" disabled={!agreed} onClick={() => onAgree(new Date().toISOString())}>
          <Camera aria-hidden="true" />
          <span className="hindi">{COPY.consentAgree.hi}</span>
        </Button>
        <Button size="lg" variant="ghost" className="w-full" onClick={onDecline}>
          <Hand aria-hidden="true" />
          <Say line={COPY.consentDecline} />
        </Button>
      </CardContent>
    </Card>
  )
}
