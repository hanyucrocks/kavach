import { Clock, Inbox, MessageCircle, OctagonAlert } from "lucide-react"
import type { ReactNode } from "react"

import { DemoBanner } from "@/components/DemoBanner"
import { KavachMark } from "@/components/KavachMark"
import { TriageBadge } from "@/components/TriageBadge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { demoQueue } from "@/lib/demo"

// Read-only CHO dashboard (GET /referrals?status=PENDING_CHO). Static demo rows for now.
// The reply buttons are the backup for WhatsApp (POST /referrals/{id}/reply).
export function App() {
  const red = demoQueue.filter((r) => r.triage === "RED").length
  const oldest = Math.max(...demoQueue.map((r) => r.waitingMin))

  return (
    <div className="min-h-dvh bg-background">
      <DemoBanner />
      <header className="frost-header text-primary-foreground">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <KavachMark className="size-10" />
            <div className="leading-tight">
              <p className="text-xl font-bold tracking-tight">
                Kavach <span className="hindi font-semibold text-frost/80">कवच</span>
              </p>
              <p className="text-sm text-frost/70">CHO dashboard · Rampur health centre (demo)</p>
            </div>
          </div>
          <span className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm sm:flex">
            <MessageCircle className="size-4" aria-hidden="true" />
            Replies come from WhatsApp; buttons here are the backup
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat icon={<Inbox className="size-5" />} label="Waiting for your reply" value={String(demoQueue.length)} />
          <Stat icon={<OctagonAlert className="size-5 text-triage-red" />} label="RED cases" value={String(red)} />
          <Stat icon={<Clock className="size-5" />} label="Longest wait" value={`${oldest} min`} />
        </div>

        <Card className="gap-0 rounded-2xl py-0">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h1 className="text-base font-semibold">Pending cases</h1>
            <span className="text-sm text-muted-foreground">Sorted by triage, then wait time</span>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Triage</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Age group</TableHead>
                <TableHead className="text-right">Breaths/min</TableHead>
                <TableHead className="text-right">Waiting</TableHead>
                <TableHead>ASHA</TableHead>
                <TableHead className="pr-5 text-right">Reply</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {demoQueue.map((r) => (
                <TableRow key={r.referralId}>
                  <TableCell className="pl-5">
                    <TriageBadge triage={r.triage} size="sm" />
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{r.firstName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.household} · {r.referralId}
                    </p>
                  </TableCell>
                  <TableCell>{r.ageGroup}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{r.breathsPerMin ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.waitingMin} min</TableCell>
                  <TableCell>{r.asha}</TableCell>
                  <TableCell className="pr-5">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" disabled>
                        Aaj laayein
                      </Button>
                      <Button size="sm" variant="outline" disabled>
                        Ghar par dekhbhaal
                      </Button>
                      <Button size="sm" variant="destructive" disabled>
                        Escalate
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </main>
    </div>
  )
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Card className="flex-row items-center gap-4 rounded-2xl px-5 py-4">
      <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-navy">{icon}</span>
      <div>
        <p className="text-2xl font-bold tabular-nums">{value}</p>
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </Card>
  )
}
