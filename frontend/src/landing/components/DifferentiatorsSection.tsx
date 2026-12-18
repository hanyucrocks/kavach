import { ArrowRight, Handshake } from "lucide-react"

import { cn } from "@/lib/utils"

import { COMPARE, DIFFERENTIATORS } from "../data/content"
import { Container, Reveal, Section, SectionHeading } from "./ui"

export function DifferentiatorsSection() {
  return (
    <Section id="different" tone="light" labelledBy="different-title" className="py-24 sm:py-32">
      <Container>
        <SectionHeading
          id="different-title"
          tone="light"
          eyebrow="What makes Kavach different"
          title="Not Just Detection. Not Just Consultation. Coordinated Action."
          sub="Kavach does not replace the health centre, the doctor or teleconsultation. It covers the steps around them that nobody owns today."
        />

        {/* Where Kavach sits in the journey */}
        <Reveal className="mt-14">
          <div className="rounded-3xl bg-card p-6 ring-1 ring-foreground/[0.08] sm:p-8">
            <p className="text-sm font-semibold text-muted-foreground">Where Kavach acts, along one person's path to care</p>
            <ol className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
              {COMPARE.phases.map((p, i) => (
                <li key={p.label} className="relative">
                  <div
                    className={cn(
                      "h-full rounded-2xl p-4 ring-1",
                      p.kavach ? "bg-navy-deep text-snow ring-navy" : "border-2 border-dashed border-navy/20 bg-background ring-0",
                    )}
                  >
                    <p className={cn("text-xs font-semibold tracking-wider uppercase", p.kavach ? "text-ice" : "text-muted-foreground")}>
                      {p.label}
                    </p>
                    <p className={cn("mt-1.5 text-base font-semibold", p.kavach ? "text-snow" : "text-navy-deep")}>{p.text}</p>
                    <p className={cn("mt-2 text-xs", p.kavach ? "text-mist" : "text-muted-foreground")}>
                      {p.kavach ? "Kavach" : "Existing services: Kavach hands off and records the CHO's decision"}
                    </p>
                  </div>
                  {i < COMPARE.phases.length - 1 && (
                    <ArrowRight
                      className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-background text-navy md:block"
                      aria-hidden="true"
                    />
                  )}
                </li>
              ))}
            </ol>
          </div>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-3xl bg-secondary/60 p-6 ring-1 ring-navy/10 sm:p-8">
              <p className="text-sm font-semibold tracking-wider text-muted-foreground uppercase">{COMPARE.them.title}</p>
              <p className="mt-3 text-lg leading-relaxed text-foreground/85">{COMPARE.them.text}</p>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div className="h-full rounded-3xl bg-navy-deep p-6 text-snow ring-1 ring-navy sm:p-8">
              <p className="flex items-center gap-2 text-sm font-semibold tracking-wider text-ice uppercase">
                <Handshake className="size-4" aria-hidden="true" />
                {COMPARE.us.title}
              </p>
              <p className="mt-3 text-lg leading-relaxed text-snow/90">{COMPARE.us.text}</p>
            </div>
          </Reveal>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DIFFERENTIATORS.map((d, i) => (
            <Reveal as="li" key={d.title} delay={(i % 4) * 60}>
              <div className="group h-full rounded-2xl bg-card p-5 ring-1 ring-foreground/[0.08] transition hover:-translate-y-0.5 hover:ring-navy/25">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-navy transition group-hover:bg-navy group-hover:text-frost">
                  <d.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-navy-deep">{d.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d.text}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </Container>
    </Section>
  )
}
