import { ArrowDown, ArrowRight, Check, PlayCircle } from "lucide-react"

import { HERO } from "../data/content"
import { HeroDashboard } from "./HeroDashboard"
import { Snow } from "./Snow"
import { Container, Reveal, WinterHacksBadge } from "./ui"

export function HeroSection() {
  return (
    <section id="top" aria-labelledby="hero-title" className="night-sky relative isolate overflow-hidden text-snow">
      <div aria-hidden="true" className="bg-grid-dark mask-fade absolute inset-0 -z-10" />
      <div aria-hidden="true" className="absolute -top-40 right-[-10%] -z-10 size-[42rem] rounded-full bg-ice/10 blur-3xl" />
      <Snow className="-z-10" />

      <Container className="pt-32 pb-10 sm:pt-36 lg:pt-36">
        <Reveal className="max-w-5xl">
          <div className="flex flex-wrap items-center gap-3">
            <WinterHacksBadge />
            <span className="text-sm font-medium text-mist">{HERO.eyebrow}</span>
          </div>
          <h1
            id="hero-title"
            className="mt-6 text-[2.6rem] leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.4rem]"
          >
            {HERO.title[0]}
            <span className="text-ice-gradient">{HERO.title[1]}</span>
            {HERO.title[2]}
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-pretty text-mist sm:text-xl">{HERO.sub}</p>
          <p className="hindi mt-3 text-base text-ice/75">ठंड की रातों में बच्चों और बुज़ुर्गों के लिए कवच</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#ecosystem"
              className="group inline-flex h-13 items-center justify-center gap-2 rounded-full bg-snow px-7 text-base font-semibold text-ink-900 shadow-[0_10px_40px_-10px_rgb(143_220_239/0.6)] transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"
            >
              Explore the Platform
              <ArrowRight className="size-5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
            <a
              href="#how"
              className="inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-base font-semibold text-snow ring-1 ring-white/20 transition hover:bg-white/[0.06] hover:ring-white/35 focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
            >
              <PlayCircle className="size-5 text-ice" aria-hidden="true" />
              See How It Works
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-mist">
            {HERO.promises.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Check className="size-4 text-glacier" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </Reveal>

        {/* In the first screen, so it fades in on load: a scroll reveal would wait until most of it is in view. */}
        <div className="mt-14 motion-safe:animate-rise">
          <HeroDashboard />
        </div>

        <div className="mt-12 flex justify-center">
          <a
            href="#problem"
            className="group flex flex-col items-center gap-2 rounded-xl p-2 text-xs font-medium tracking-[0.2em] text-mist uppercase transition hover:text-snow focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none"
          >
            Scroll
            <span className="grid size-9 place-items-center rounded-full ring-1 ring-white/20 group-hover:ring-white/40">
              <ArrowDown className="size-4 motion-safe:animate-bob" aria-hidden="true" />
            </span>
          </a>
        </div>
      </Container>
    </section>
  )
}
