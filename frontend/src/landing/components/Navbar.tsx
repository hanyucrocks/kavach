import { ArrowUpRight, Menu, X } from "lucide-react"
import { useEffect, useState } from "react"

import { DemoBanner } from "@/components/DemoBanner"
import { cn } from "@/lib/utils"

import { NAV } from "../data/content"
import { useScrollSpy } from "../hooks"
import { WinterHacksBadge, Wordmark } from "./ui"

const IDS = NAV.map((n) => n.id)
/** The wire's ends and how far it hangs in the middle, in pixels of a 64 px bar. */
const WIRE = { top: 7, sag: 13 }
const onWire = (t: number) => WIRE.top + 4 * WIRE.sag * t * (1 - t)

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  /** Out of the first screen's night, so the bar takes the colour of the home */
  const [inside, setInside] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useScrollSpy(IDS)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      setInside((document.getElementById("breath")?.getBoundingClientRect().top ?? Infinity) < 200)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    const onResize = () => window.innerWidth >= 1280 && setOpen(false)
    window.addEventListener("keydown", onKey)
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("resize", onResize)
    }
  }, [open])

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <DemoBanner />
      <div
        className={cn(
          "transition-[background-color,border-color,backdrop-filter] duration-300",
          scrolled || open
            ? cn("border-b border-white/10 backdrop-blur-xl", inside ? "bg-teak/96" : "bg-night/95")
            : "border-b border-transparent bg-transparent",
        )}
      >
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-5 sm:px-8">
          <a href="#top" className="rounded-lg focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none">
            <Wordmark warm={inside} />
            <span className="sr-only">, back to top</span>
          </a>

          {/* Lamps on a wire across the night sky, one for each section. */}
          <div className="relative mx-4 hidden h-16 flex-1 xl:block">
            <svg viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
              <path d={`M0 ${WIRE.top} Q50 ${WIRE.top + 2 * WIRE.sag} 100 ${WIRE.top}`} fill="none" stroke={inside ? "#d9b27a" : "#8fa6d6"} strokeOpacity="0.55" className="transition-[stroke] duration-300" vectorEffect="non-scaling-stroke" />
            </svg>
            <ul className="relative grid h-full grid-cols-5">
              {NAV.map((n, i) => (
                <li key={n.id}>
                  <a
                    href={`#${n.id}`}
                    aria-current={active === n.id ? "true" : undefined}
                    className={cn(
                      "relative flex h-full items-end justify-center rounded-lg pb-2 font-display text-[1.0625rem] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none focus-visible:ring-inset",
                      active === n.id ? "text-[#ffdca6]" : inside ? "text-[#f3e2c6] hover:text-[#ffdca6]" : "text-[#dbe5f6] hover:text-[#ffdca6]",
                    )}
                  >
                    <span aria-hidden="true" className="lamp absolute left-1/2 -translate-1/2" style={{ top: onWire((i + 0.5) / NAV.length) }} />
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <WinterHacksBadge className="hidden sm:inline-flex xl:hidden" />
            <a
              href="/"
              className={cn(
                "hidden h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition duration-300 focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none md:inline-flex",
                // The first screen has its own button, so this one waits until that's gone.
                scrolled ? (inside ? "bg-lime text-wall-deep hover:bg-white" : "bg-snow text-ink-900 hover:bg-white") : "bg-night/40 text-snow ring-1 ring-ice/45 hover:bg-night/80",
              )}
            >
              Open the app
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="grid size-11 place-items-center rounded-full text-snow ring-1 ring-white/15 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none xl:hidden"
            >
              {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </nav>

        <div id="mobile-menu" hidden={!open} className="border-t border-white/10 xl:hidden">
          <ul className="mx-auto grid grid-cols-1 max-w-7xl gap-1 px-5 py-4 sm:grid-cols-2 sm:px-8">
            {NAV.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-12 items-center rounded-xl px-4 text-base font-medium",
                    active === n.id ? "bg-white/10 text-snow" : cn("hover:bg-white/5 hover:text-snow", inside ? "text-straw" : "text-mist"),
                  )}
                >
                  {n.label}
                </a>
              </li>
            ))}
            <li className="pt-2 sm:col-span-2">
              <a
                href="/"
                className={cn("flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold", inside ? "bg-lime text-wall-deep" : "bg-snow text-ink-900")}
              >
                Open the ASHA app (demo)
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
      </div>
    </header>
  )
}
