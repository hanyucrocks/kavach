import { CircleX } from "lucide-react"

import { NOT_LIST, PRINCIPLES } from "../data/content"
import { Container, Reveal, Section, SectionHeading } from "./ui"

export function SafetySection() {
  return (
    <Section id="safety" tone="dark" labelledBy="safety-title" className="py-24 sm:py-32">
      <div aria-hidden="true" className="absolute right-[-10%] bottom-[-20%] -z-10 size-[36rem] rounded-full bg-glacier/[0.07] blur-3xl" />
      <Container>
        <SectionHeading
          id="safety-title"
          tone="dark"
          eyebrow="Safety, privacy and responsible design"
          title="Technology That Supports People. Never Replaces Human Judgement."
          sub="Kavach works with sick children and frail elders, so its limits are written into the software, not left to good intentions."
        />

        <ul className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRINCIPLES.map((p, i) => (
            <Reveal as="li" key={p.title} delay={(i % 3) * 60}>
              <div className="glass flex h-full gap-4 rounded-2xl p-5 transition hover:bg-white/[0.07]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ice/10 text-ice ring-1 ring-ice/20">
                  <p.icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-snow">{p.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-mist">{p.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>

        <Reveal className="mt-10">
          <div className="rounded-3xl bg-ink-950/60 p-6 ring-1 ring-white/10 sm:p-8">
            <p className="text-sm font-semibold tracking-wider text-amber uppercase">What Kavach is not</p>
            <ul className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {NOT_LIST.map((n) => (
                <li key={n.title} className="flex gap-3">
                  <CircleX className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden="true" />
                  <div>
                    <p className="text-base font-semibold text-snow">{n.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-mist">{n.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </Container>
    </Section>
  )
}
