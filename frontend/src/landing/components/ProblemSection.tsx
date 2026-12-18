import { ShieldCheck } from "lucide-react"

import { cn } from "@/lib/utils"

import { BROKEN_CHAIN, PROBLEMS } from "../data/content"
import { useInViewOnce } from "../hooks"
import { Container, Reveal, Section, SectionHeading } from "./ui"

export function ProblemSection() {
  return (
    <Section id="problem" tone="light" labelledBy="problem-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="bg-grid-light absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <Container>
        <SectionHeading
          id="problem-title"
          tone="light"
          eyebrow="The problem"
          title="Winter Risks Are Predictable. But Are We Reaching the People at Risk?"
          sub="Every winter, cold nights are forecast days ahead. The hard part is everything after the forecast: knowing which doors to knock on, noticing the warning signs, and making sure care actually arrives."
        />

        <ul className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROBLEMS.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 70}>
              <article className="group h-full rounded-2xl bg-card p-6 ring-1 ring-foreground/[0.08] transition hover:-translate-y-0.5 hover:shadow-[0_20px_50px_-24px_rgb(28_43_74/0.35)] hover:ring-navy/20">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-secondary text-navy transition group-hover:bg-navy group-hover:text-frost">
                    <p.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-navy-deep">{p.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">{p.text}</p>
              </article>
            </Reveal>
          ))}
        </ul>

        <Chain />
      </Container>
    </Section>
  )
}

/** The steps from forecast to care: gaps first, joined once the visitor scrolls to them. */
function Chain() {
  const [ref, seen] = useInViewOnce<HTMLDivElement>()
  return (
    <div ref={ref} className="mt-16 rounded-3xl bg-navy-deep p-6 text-snow sm:p-10">
      <ol className="flex flex-col gap-3 md:flex-row md:items-center md:gap-0">
        {BROKEN_CHAIN.map((step, i) => (
          <li key={step} className="flex items-center gap-3 md:flex-1 md:gap-0">
            <span
              className={cn(
                "flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl px-3 text-center text-sm font-semibold ring-1 transition-all duration-700 md:flex-none md:px-4",
                seen ? "bg-white/[0.08] text-snow ring-ice/40" : "bg-transparent text-mist ring-white/15",
              )}
              style={{ transitionDelay: `${i * 140}ms` }}
            >
              {step}
            </span>
            {i < BROKEN_CHAIN.length - 1 && (
              <span aria-hidden="true" className="relative hidden h-px flex-1 md:block">
                <span className="absolute inset-0 border-t border-dashed border-white/20" />
                <span
                  className="absolute inset-y-0 left-0 h-px bg-ice transition-[width] duration-700"
                  style={{ width: seen ? "100%" : "0%", transitionDelay: `${i * 140 + 200}ms` }}
                />
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-8 flex items-start gap-3 text-xl leading-snug font-semibold text-balance sm:text-2xl">
        <ShieldCheck className="mt-1 size-7 shrink-0 text-ice" aria-hidden="true" />
        KAVACH connects the missing steps between risk detection and real-world intervention.
      </p>
    </div>
  )
}
