import { ArrowUpRight, Menu, X } from "lucide-react"
import { useEffect, useState } from "react"

import { DemoBanner } from "@/components/DemoBanner"
import { cn } from "@/lib/utils"

import { NAV } from "../data/content"
import { useScrollSpy } from "../hooks"
import { WinterHacksBadge, Wordmark } from "./ui"

const IDS = NAV.map((n) => n.id)

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useScrollSpy(IDS)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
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
            ? "border-b border-white/10 bg-ink-950/85 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent",
        )}
      >
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-5 sm:px-8">
          <a href="#top" className="rounded-lg focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none" aria-label="Kavach, back to top">
            <Wordmark />
          </a>

          <ul className="ml-4 hidden items-center gap-0.5 xl:flex">
            {NAV.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  aria-current={active === n.id ? "true" : undefined}
                  className={cn(
                    "rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none",
                    active === n.id ? "bg-white/10 text-snow" : "text-mist hover:text-snow",
                  )}
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-3">
            <WinterHacksBadge className="hidden sm:inline-flex xl:hidden" />
            <a
              href="/"
              className="hidden h-10 shrink-0 items-center gap-1.5 rounded-full bg-snow px-4 text-sm font-semibold whitespace-nowrap text-ink-900 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none md:inline-flex"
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
                    active === n.id ? "bg-white/10 text-snow" : "text-mist hover:bg-white/5 hover:text-snow",
                  )}
                >
                  {n.label}
                </a>
              </li>
            ))}
            <li className="pt-2 sm:col-span-2">
              <a
                href="/"
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-snow px-4 text-base font-semibold text-ink-900"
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
