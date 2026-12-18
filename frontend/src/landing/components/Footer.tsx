import { AWS_SERVICES, NAV, STATUS_AS_OF } from "../data/content"
import { Container, WinterHacksBadge, Wordmark } from "./ui"

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-ink-950 text-snow">
      <Container className="py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">
              A winter shield for children and elders, run from the ASHA worker's phone.
            </p>
            <WinterHacksBadge className="mt-5" />
          </div>

          <nav aria-label="Footer">
            <p className="text-sm font-semibold">On this page</p>
            <ul className="mt-3 space-y-2 text-sm">
              {NAV.map((n) => (
                <li key={n.id}>
                  <a href={`#${n.id}`} className="text-mist transition hover:text-snow">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-sm font-semibold">Open the demo</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="/" className="text-mist transition hover:text-snow">
                  ASHA app
                </a>
              </li>
              <li>
                <a href="/cho/" className="text-mist transition hover:text-snow">
                  Block view
                </a>
              </li>
            </ul>
            <p className="mt-5 text-sm font-semibold">Built on AWS</p>
            <p className="mt-2 text-sm leading-relaxed text-mist">{AWS_SERVICES.join(" · ")}</p>
          </div>

          <div>
            <p className="text-sm font-semibold">Credits</p>
            <ul className="mt-3 space-y-2 text-sm text-mist">
              <li>
                Weather data by{" "}
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-snow">
                  Open-Meteo.com
                </a>{" "}
                (CC BY 4.0)
              </li>
              <li>Inter and Noto Sans Devanagari fonts (SIL Open Font License)</li>
              <li>Lucide icons (ISC) · shadcn/ui (MIT)</li>
              <li>WhatsApp Cloud API by Meta</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs leading-relaxed text-mist sm:flex-row sm:justify-between">
          <p className="max-w-3xl">
            Counting aid, not a diagnosis. Triage rules come from published guidelines (SAANS, F-IMNCI, the DGHS cold-wave advisory,
            NICE CRB-65) and have not been reviewed by a clinician. All data shown is fictional demo data. In demo mode Kavach never
            dials 108, 102 or 112.
          </p>
          <p className="shrink-0">Feature status as of {STATUS_AS_OF}</p>
        </div>
      </Container>
    </footer>
  )
}
