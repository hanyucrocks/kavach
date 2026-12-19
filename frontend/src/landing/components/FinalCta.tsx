import { DoorClosed, DoorOpen } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { useOnScreen, useReducedMotion } from "../hooks"
import type { DoorHandle } from "../landing-door"
import { Footer } from "./Footer"
import { Container, Reveal } from "./ui"

const FOCUS = "focus-visible:ring-2 focus-visible:ring-[#3a120c] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f3e2bf] focus-visible:outline-none"

/**
 * The last screen: the morning after, outside the first door. The words are painted on its wall, and the footer lies on the
 * snow in front. The door is a picture you can knock on; nothing on the page depends on it. Until it's drawn, or without
 * WebGL, a still picture of it stands there.
 */
export function FinalCta() {
  const reduced = useReducedMotion()
  const [place, onScreen] = useOnScreen<HTMLDivElement>()
  const host = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const door = useRef<DoorHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el || !("IntersectionObserver" in window)) return
    let gone = false
    // Fetched as the reader gets near, so it doesn't slow the first screen down.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        import("../landing-door")
          .then(({ createDoor }) => {
            if (gone || !slot.current) return
            door.current = createDoor(el, { still: reduced, light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches, slot: slot.current })
            setReady(true)
          })
          // No WebGL, or the file didn't arrive: the still picture stays.
          .catch(() => {})
      },
      { rootMargin: "60% 0px" },
    )
    io.observe(el)
    return () => {
      gone = true
      io.disconnect()
      door.current?.dispose()
      door.current = null
      setReady(false)
      setOpen(false)
    }
  }, [reduced])
  useEffect(() => door.current?.setRunning(onScreen), [ready, onScreen])
  useEffect(() => door.current?.set(open), [ready, open])

  return (
    <div ref={place} className="morning relative isolate text-[#3a120c]" data-ready={ready}>
      <div ref={host} aria-hidden="true" className="morning-scene" />
      <section aria-labelledby="cta-title">
        <Container className="grid grid-cols-1 pt-36 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end lg:gap-10 lg:pt-32">
          <Reveal className="max-w-xl self-center pb-10 lg:pb-40">
            <h2 id="cta-title" className="display wall-paint text-[3.3rem] text-balance text-[#6a1f10] sm:text-[4.6rem] xl:text-[5.4rem]">
              Knock on the first door yourself
            </h2>
            <p className="mt-6 max-w-[30rem] text-lg text-pretty text-[#3a1a10]">
              Open the app in demo mode and check a home. The people are made up, and no button calls a real emergency number.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href="/"
                className={cn("inline-flex h-13 items-center justify-center rounded-full bg-[#5c1a10] px-7 text-base font-semibold text-[#fff1d8] transition-colors hover:bg-[#45120a]", FOCUS)}
              >
                Open the app
              </a>
              <a
                href="/cho/"
                className={cn("inline-flex h-13 items-center justify-center rounded-full px-7 text-base font-semibold text-[#4a160d] ring-2 ring-[#5c1a10]/60 transition-colors ring-inset hover:bg-[#5c1a10]/10", FOCUS)}
              >
                Open the block view
              </a>
            </div>
            <p className="mt-9 text-sm font-semibold text-[#4a160d]">Made for Winter Hacks 2026</p>
          </Reveal>

          <div ref={slot} className="door-slot" data-ready={ready}>
            {ready && (
              <>
                {/* The whole door takes a knock; the button under it is the same thing for the keyboard. */}
                <div aria-hidden="true" onClick={() => setOpen((o) => !o)} className="absolute inset-x-[18%] top-[8%] bottom-[12%] cursor-pointer" />
                <button
                  type="button"
                  onClick={() => setOpen((o) => !o)}
                  className={cn("absolute bottom-3 left-1/2 inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-[#fff6e3] px-5 text-base font-semibold whitespace-nowrap text-[#4a160d] shadow-[0_0.5rem_1.4rem_rgb(60_24_8/0.4)] transition-colors hover:bg-white", FOCUS)}
                >
                  {open ? <DoorClosed className="size-5" aria-hidden="true" /> : <DoorOpen className="size-5" aria-hidden="true" />}
                  {open ? "Close the door" : "Knock"}
                </button>
              </>
            )}
          </div>
        </Container>
      </section>
      <Footer />
    </div>
  )
}
