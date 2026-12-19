import { useEffect, useRef, useState, type RefObject } from "react"

import { cn } from "@/lib/utils"

import { useOnScreen, useReducedMotion } from "../hooks"
import type { Mood, RoomHandle } from "../landing-room"

/**
 * The room behind the second screen. A picture only: everything it shows is also said in words on top of it. Until the
 * 3D arrives, and where a browser can't draw it, the same room stands as a still picture.
 */
export function BreathRoom({
  section,
  closeUp,
  phone,
  rate,
  mood,
  cameraOn,
  shaking,
}: {
  section: RefObject<HTMLElement | null>
  /** Scrolling this in moves the camera over to the child and the lamp. */
  closeUp: RefObject<HTMLElement | null>
  /** The canvas inside the phone. */
  phone: RefObject<HTMLCanvasElement | null>
  rate: number
  mood: Mood
  cameraOn: boolean
  shaking: boolean
}) {
  const reduced = useReducedMotion()
  const host = useRef<HTMLDivElement>(null)
  const room = useRef<RoomHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [box, onScreen] = useOnScreen<HTMLDivElement>()

  useEffect(() => {
    const el = host.current
    const screen = phone.current
    const whole = section.current
    if (!el || !screen || !whole) return
    let gone = false
    const open = () =>
      import("../landing-room")
        .then(({ createRoomScene }) => {
          if (gone) return
          room.current = createRoomScene(el, {
            still: reduced,
            light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches,
            phone: screen,
          })
          setReady(true)
        })
        // No WebGL, or the file didn't arrive: the still picture stays.
        .catch(() => {})
    // Built as the reader gets near, so it doesn't slow the first screen down.
    let io: IntersectionObserver | undefined
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return
          io?.disconnect()
          open()
        },
        { rootMargin: "50% 0px" },
      )
      io.observe(whole)
    } else open()
    return () => {
      gone = true
      io?.disconnect()
      room.current?.dispose()
      room.current = null
      setReady(false)
    }
  }, [reduced, phone, section])

  useEffect(() => room.current?.setRunning(ready && onScreen), [ready, onScreen])
  useEffect(() => room.current?.setRate(rate), [ready, rate])
  useEffect(() => room.current?.setMood(mood), [ready, mood])
  useEffect(() => room.current?.setCamera(cameraOn), [ready, cameraOn])
  useEffect(() => room.current?.setShaking(shaking), [ready, shaking])

  useEffect(() => {
    if (!ready) return
    const clamp = (v: number) => Math.max(0, Math.min(1, v))
    const place = () => {
      const vh = window.innerHeight
      const top = section.current?.getBoundingClientRect().top ?? 0
      const next = closeUp.current?.getBoundingClientRect().top ?? vh
      // In through the door while the screen scrolls up, then over to the child as the danger signs arrive.
      room.current?.setPlace(clamp((0.66 - top / vh) / 0.62), clamp((vh * 0.9 - next) / (vh * 0.6)))
    }
    place()
    window.addEventListener("scroll", place, { passive: true })
    window.addEventListener("resize", place)
    return () => {
      window.removeEventListener("scroll", place)
      window.removeEventListener("resize", place)
    }
  }, [ready, section, closeUp])

  return (
    <div ref={box} aria-hidden="true" className="room-still absolute inset-0 select-none">
      {/* The still picture's lamp answers too. */}
      {!ready && (
        <div
          className={cn(
            "absolute inset-0 mix-blend-multiply transition-colors duration-500",
            mood === "danger" ? "bg-[#ff6a5c]" : mood === "dim" ? "bg-[#8a6f7c]" : "bg-white",
          )}
        />
      )}
      <div ref={host} className={cn("absolute inset-0 transition-opacity duration-700", ready ? "opacity-100" : "opacity-0")} />
    </div>
  )
}
