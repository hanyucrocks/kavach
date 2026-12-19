import { AWS_SERVICES, NAV, STATUS_AS_OF } from "../data/content"
import { Container, Wordmark } from "./ui"

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-ink-950 text-snow">
      <Container className="py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">
              A winter shield for children and elders, carried on a health worker's phone.
            </p>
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
            <p className="mt-2 text-sm leading-relaxed text-mist">{AWS_SERVICES.join(", ")}</p>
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
              <li>Anek and Mukta typefaces by Ek Type (SIL Open Font License)</li>
              <li>Ice letters from Climate Crisis by The Climate Crisis Project Authors (SIL Open Font License)</li>
              <li>Lucide icons (ISC), shadcn/ui and three.js (MIT)</li>
              <li>WhatsApp Cloud API by Meta</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs leading-relaxed text-mist sm:flex-row sm:justify-between">
          <p className="max-w-3xl">
            Kavach is a counting aid, not a diagnosis. Its triage rules come from published guidelines (SAANS, F{"-\u2060"}IMNCI, the DGHS cold-wave
            advisory and NICE CRB-65), and no clinician has reviewed them yet. All people and homes shown are made up. In demo mode, Kavach
            never dials 108, 102 or 112.
          </p>
          <p className="shrink-0">Built and Planned labels as of {STATUS_AS_OF}</p>
        </div>
      </Container>
    </footer>
  )
}
