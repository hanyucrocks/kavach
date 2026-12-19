import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react"

const REDUCED = "(prefers-reduced-motion: reduce)"

function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(REDUCED)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}

/** True when the visitor asked the system for less motion. Autoplay and timers stop when it is. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  )
}

/** Old browsers without IntersectionObserver just show everything and run the timers. */
const noObserver = () => typeof window === "undefined" || !("IntersectionObserver" in window)

/** Becomes true the first time the element scrolls into view, and stays true. */
export function useInViewOnce<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(noObserver)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen]
}

/** True while the element is on screen: used to pause timers that nobody is watching. */
export function useOnScreen<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [on, setOn] = useState(noObserver)
  useEffect(() => {
    const el = ref.current
    if (!el || noObserver()) return
    // The newest entry is the last one: after a quick jump, one batch can say both "on screen" and "gone".
    const io = new IntersectionObserver((entries) => setOn(entries[entries.length - 1].isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, on]
}

/** The id of the section nearest the top of the screen, for the navbar's active link. */
export function useScrollSpy(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return
    const visible = new Map<string, number>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top)
          else visible.delete(e.target.id)
        }
        let best: string | null = null
        let bestTop = Infinity
        for (const [id, top] of visible) {
          if (Math.abs(top) < bestTop) {
            best = id
            bestTop = Math.abs(top)
          }
        }
        setActive(best)
      },
      { rootMargin: "-30% 0px -60% 0px" },
    )
    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [ids])
  return active
}

/** setInterval that runs only while `running` is true, and always calls the latest callback. */
export function useInterval(callback: () => void, ms: number, running: boolean) {
  const saved = useRef(callback)
  useEffect(() => {
    saved.current = callback
  }, [callback])
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => saved.current(), ms)
    return () => clearInterval(t)
  }, [ms, running])
}
