// Dev-only harness for the capture module: run a reading on a real phone before the
// Measure screen is wired up, and save its signal for the validation study.
// Open https://<laptop-ip>:5173/src/asha/capture/dev.html while `npm run dev` runs.
import { Download, RotateCcw } from "lucide-react"
import { StrictMode, useState } from "react"
import { createRoot } from "react-dom/client"

import "@/index.css"
import { DemoBanner } from "@/components/DemoBanner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { MeasureRequest } from "@/lib/api-types"

import { BreathCapture, countForTriage, TapCounter, withHandCount, type CaptureOutcome } from "./index.ts"

const AGE_GROUPS = ["lt2m", "2to12m", "1to5y", "60to74y", "75plus"] // the triage draft's values

export function Harness() {
  const [run, setRun] = useState(0)
  const [ageGroup, setAgeGroup] = useState("60to74y")
  const [truth, setTruth] = useState("")
  const [request, setRequest] = useState<MeasureRequest | null>(null)
  const [outcome, setOutcome] = useState<CaptureOutcome | null>(null)
  const [verifying, setVerifying] = useState(false)
  const api = import.meta.env.VITE_API_URL as string | undefined

  const reset = () => {
    setRun((n) => n + 1)
    setRequest(null)
    setOutcome(null)
    setVerifying(false)
  }

  // Saved as p<HHMMSS>_<rate>.json: copy it into validation/signals/ and `uv run run.py`
  // reads the true rate from the name, like the recorded clips.
  const download = () => {
    if (!request) return
    const stamp = new Date().toTimeString().slice(0, 8).replaceAll(":", "")
    const name = truth ? `p${stamp}_${truth}.json` : `p${stamp}.json`
    const url = URL.createObjectURL(new Blob([JSON.stringify(request)], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url
    a.download = name
    document.body.append(a) // some browsers only follow a link that is in the page
    a.click()
    a.remove()
    // Safari reads the file after click() returns: revoking at once fails the download
    // ("WebKitBlobResource error 1"), so keep the URL for a minute. Each file is ~50 KB.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md space-y-4 bg-background px-4 pb-10">
      <DemoBanner />
      <div className="pt-2">
        <h1 className="text-lg font-semibold">Capture test · dev only</h1>
        <p className="text-xs text-muted-foreground">
          Counter: {api ? <code>{api}/measure</code> : <b>VITE_API_URL not set: readings can only be saved</b>}
        </p>
      </div>

      <div className="flex gap-2 text-sm">
        <label className="flex flex-1 flex-col gap-1">
          ageGroup
          <select className="h-9 rounded-md border px-2" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)}>
            {AGE_GROUPS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1">
          Metronome rate (for the file name)
          <input
            className="h-9 rounded-md border px-2"
            inputMode="numeric"
            placeholder="e.g. 25"
            value={truth}
            onChange={(e) => setTruth(e.target.value.replace(/\D/g, ""))}
          />
        </label>
      </div>

      <BreathCapture key={run} personId="DEV-PHONE" ageGroup={ageGroup} onRequest={setRequest} onDone={setOutcome} />

      {outcome?.method === "camera" && !outcome.manualBpm && !verifying && (
        <Button size="lg" variant="outline" className="w-full" onClick={() => setVerifying(true)}>
          Confirm with a hand count
        </Button>
      )}
      {verifying && (
        <TapCounter
          onDone={(n) => {
            setOutcome((o) => (o ? withHandCount(o, n) : o))
            setVerifying(false)
          }}
        />
      )}

      {outcome && (
        <Card className="gap-1 rounded-2xl p-4 text-xs">
          <p className="font-semibold">Outcome (Visit fields, plan v2 §11) · triage would use {countForTriage(outcome)}/min</p>
          <pre className="overflow-x-auto whitespace-pre-wrap">{JSON.stringify(outcome, null, 2)}</pre>
        </Card>
      )}

      <div className="flex gap-2">
        <Button size="lg" variant="outline" className="flex-1" disabled={!request} onClick={download}>
          <Download aria-hidden="true" />
          Save signal
        </Button>
        <Button size="lg" variant="outline" className="flex-1" onClick={reset}>
          <RotateCcw aria-hidden="true" />
          New reading
        </Button>
      </div>
      {request && (
        <p className="text-xs text-muted-foreground">
          Last signal: {request.signal.length} samples at {request.fps} fps, {request.durationS} s. Numbers only.
        </p>
      )}
    </div>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Harness />
  </StrictMode>,
)
