import { ChevronRight, Footprints, Snowflake } from "lucide-react"
import { Link } from "wouter"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { demoWatchList } from "@/lib/demo"
import { cn } from "@/lib/utils"

// Screen 1: tonight's cold-night watch list (GET /watchlist). Static demo data for now.
export function WatchList() {
  const { forecastMinC, multiplier, homesTotal, items } = demoWatchList

  return (
    <div className="-mt-3 space-y-4 px-4">
      <Card className="gap-0 rounded-2xl border-0 bg-card py-0 shadow-md">
        <div className="flex items-center gap-4 p-4">
          <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-secondary text-navy">
            <Snowflake className="size-5" aria-hidden="true" />
            <span className="text-xl font-bold tabular-nums">{forecastMinC}°</span>
          </div>
          <div className="min-w-0">
            <p className="hindi text-lg font-bold text-foreground">कल रात {forecastMinC}°C</p>
            <p className="hindi text-sm text-muted-foreground">पहले इन {homesTotal} घरों में जाएँ</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Risk ×{multiplier} for {forecastMinC}°C · fits a 3-hour walk
            </p>
          </div>
        </div>
      </Card>

      <ol className="space-y-3">
        {items.map((p, i) => {
          const score = p.baseScore * multiplier
          return (
            <li key={p.personId}>
              <Card className="gap-3 rounded-2xl py-4">
                <div className="flex items-start gap-3 px-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-semibold">
                      {p.name} <span className="font-normal text-muted-foreground">({p.age})</span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {p.reasons.map((r) => (
                        <Badge key={r} variant="secondary" className="h-6 rounded-md px-2">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg leading-none font-bold tabular-nums">{score.toFixed(1)}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                      {p.baseScore} × {multiplier}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 px-4">
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Footprints className="size-4" aria-hidden="true" />
                    {p.walkMin} min · {(score / p.walkMin).toFixed(1)}/min
                  </span>
                  <Link
                    href={`/measure/${p.personId}`}
                    className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-4 text-sm font-semibold")}
                  >
                    <span className="hindi">विज़िट शुरू करें</span>
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            </li>
          )
        })}
      </ol>

      <p className="text-center text-sm text-muted-foreground">
        + {homesTotal - items.length} more homes · ordered by score per minute of walking
      </p>
      <p className="text-center text-[11px] text-muted-foreground/80">Weather data by Open-Meteo.com</p>
    </div>
  )
}
