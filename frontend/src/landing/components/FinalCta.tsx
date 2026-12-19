import { Snow } from "./Snow"
import { Container, Reveal, WinterHacksBadge } from "./ui"

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="night-sky relative isolate overflow-hidden py-28 text-snow sm:py-36">
      <Snow className="-z-10" count={28} />
      <Container>
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 id="cta-title" className="display tracking-[-0.014em] text-[3.1rem] text-balance sm:text-7xl">
            Knock on the first door yourself
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-[#b9c6dc]">
            Open the app in demo mode and check a home. The people are made up, and no button calls a real emergency number.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="/"
              className={`inline-flex h-13 items-center justify-center rounded-full bg-snow px-7 text-base font-semibold text-ink-900 transition-colors hover:bg-white ${FOCUS}`}
            >
              Open the app
            </a>
            <a
              href="/cho/"
              className={`inline-flex h-13 items-center justify-center rounded-full px-7 text-base font-semibold text-snow ring-1 ring-white/25 transition-colors hover:bg-white/[0.06] ${FOCUS}`}
            >
              Open the block view
            </a>
          </div>
          <WinterHacksBadge className="mt-12" />
        </Reveal>
      </Container>
    </section>
  )
}
