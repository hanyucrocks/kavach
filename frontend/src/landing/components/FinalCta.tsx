import { ArrowRight, ArrowUpRight, LayoutDashboard } from "lucide-react"

import { Snow } from "./Snow"
import { Container, Reveal, WinterHacksBadge } from "./ui"

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="night-sky relative isolate overflow-hidden py-28 text-snow sm:py-36">
      <div aria-hidden="true" className="bg-grid-dark mask-fade absolute inset-0 -z-10" />
      <Snow className="-z-10" count={28} />
      <Container>
        <Reveal className="mx-auto max-w-3xl text-center">
          <WinterHacksBadge />
          <h2 id="cta-title" className="mt-7 text-4xl leading-[1.06] font-semibold tracking-[-0.03em] text-balance sm:text-6xl">
            Every Household Reached Is a <span className="text-ice-gradient">Risk Addressed.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-mist">
            KAVACH connects environmental intelligence, frontline healthcare and administrative action to build a more proactive
            community healthcare system.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="/"
              className="group inline-flex h-13 items-center justify-center gap-2 rounded-full bg-snow px-7 text-base font-semibold text-ink-900 shadow-[0_10px_40px_-10px_rgb(143_220_239/0.6)] transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"
            >
              Explore KAVACH
              <ArrowUpRight className="size-5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </a>
            <a
              href="#how"
              className="inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-base font-semibold text-snow ring-1 ring-white/20 transition hover:bg-white/[0.06] hover:ring-white/35 focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
            >
              View Platform Workflow
              <ArrowRight className="size-5" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-6 text-sm text-mist">
            “Explore KAVACH” opens the ASHA app in demo mode.{" "}
            <a href="/cho/" className="inline-flex items-center gap-1 font-semibold text-snow underline-offset-4 hover:underline">
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Or open the block view
            </a>
          </p>
        </Reveal>
      </Container>
    </section>
  )
}
