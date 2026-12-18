import { Info } from "lucide-react"

import { cn } from "@/lib/utils"

import { AWS_SERVICES, IMPACT, ROADMAP, SCALE_POINTS, STATUS_AS_OF } from "../data/content"
import { Container, Reveal, Section, SectionHeading, StatusChip } from "./ui"

export function ImpactSection() {
  return (
    <Section id="roadmap" tone="light" labelledBy="roadmap-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="bg-grid-light absolute inset-0 -z-10 [mask-image:linear-gradient(to_top,black,transparent_60%)]" />
      <Container>
        <SectionHeading
          id="roadmap-title"
          tone="light"
          eyebrow="Impact and scale"
          title="Designed for Winter. Built for Community Resilience."
          sub="What Kavach is designed to change for a block, and how the same engine can grow beyond winter."
        />

        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <div className="h-full rounded-3xl bg-card p-6 ring-1 ring-foreground/[0.08] sm:p-8">
              <p className="text-sm font-semibold text-muted-foreground">Designed to bring</p>
              <ul className="mt-5 space-y-4">
                {IMPACT.map((x) => (
                  <li key={x.text} className="flex items-center gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-navy">
                      <x.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-base font-medium text-foreground/90">{x.text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 flex items-start gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden="true" />
                These are design goals for a block that uses Kavach, not measured outcomes. Kavach has not been deployed.
              </p>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="flex h-full flex-col rounded-3xl bg-navy-deep p-6 text-snow sm:p-8">
              <p className="text-sm font-semibold text-ice">Why it can scale</p>
              <ul className="mt-5 space-y-5">
                {SCALE_POINTS.map((x) => (
                  <li key={x.title} className="flex gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.08] text-ice">
                      <x.icon className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-base font-semibold">{x.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-mist">{x.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8">
                <p className="text-xs font-semibold tracking-wider text-mist uppercase">Runs on AWS today</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {AWS_SERVICES.map((x) => (
                    <li key={x} className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-sm text-snow ring-1 ring-white/10">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>

        <div className="mt-16">
          <Reveal>
            <h3 className="text-2xl font-semibold tracking-tight text-navy-deep">Roadmap</h3>
            <p className="mt-2 text-base text-muted-foreground">
              Phase 1 is what this hackathon builds. Phases 2 and 3 are plans, not features. Status as of {STATUS_AS_OF}.
            </p>
          </Reveal>
          <ol className="relative mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <span aria-hidden="true" className="absolute top-7 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-navy via-navy/30 to-navy/10 lg:block" />
            {ROADMAP.map((p, i) => (
              <Reveal as="li" key={p.n} delay={i * 100}>
                <article
                  className={cn(
                    "relative h-full rounded-3xl p-6 ring-1",
                    i === 0 ? "bg-navy-deep text-snow ring-navy" : "bg-card ring-foreground/[0.08]",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        "grid size-14 place-items-center rounded-2xl text-sm font-bold",
                        i === 0 ? "bg-ice text-ink-900" : "bg-secondary text-navy ring-1 ring-navy/10",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase ring-1",
                        i === 0 ? "bg-ice/12 text-ice ring-ice/30" : "bg-muted text-muted-foreground ring-foreground/10",
                      )}
                    >
                      {p.tag}
                    </span>
                  </div>
                  <p className={cn("mt-5 text-xs font-semibold tracking-wider uppercase", i === 0 ? "text-ice" : "text-muted-foreground")}>{p.n}</p>
                  <h4 className={cn("mt-1 text-xl font-semibold", i === 0 ? "text-snow" : "text-navy-deep")}>{p.title}</h4>
                  <p className={cn("mt-2 text-sm leading-relaxed", i === 0 ? "text-mist" : "text-muted-foreground")}>{p.text}</p>
                  <ul className={cn("mt-5 space-y-2 border-t pt-4", i === 0 ? "border-white/10" : "border-border")}>
                    {p.items.map((it) => (
                      <li key={it.text} className="flex items-start justify-between gap-3">
                        <span className={cn("text-sm", i === 0 ? "text-snow/90" : "text-foreground/85")}>{it.text}</span>
                        <StatusChip status={it.status} tone={i === 0 ? "dark" : "light"} />
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </ol>
        </div>
      </Container>
    </Section>
  )
}
