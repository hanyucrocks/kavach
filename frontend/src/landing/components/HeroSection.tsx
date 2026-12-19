import { FlaskConical, Pause, Play } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { HERO } from "../data/content"
import { EXAMPLE_NIGHT } from "../data/example-night"
import { useOnScreen, useReducedMotion } from "../hooks"
import type { Phrase, VillageSceneHandle } from "../landing-scene"
import { describe, useLive, type LiveHome } from "../live"
import { LiveStrip } from "./LiveStrip"
import { VillageScene, type SceneState } from "./VillageScene"

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ice focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 focus-visible:outline-none"
const NO_HOMES: LiveHome[] = []
const NO_LIST = "There's no list to show right now."

export function HeroSection() {
  const [ref, onScreen] = useOnScreen<HTMLElement>()
  const live = useLive(onScreen)
  // Kavach answered and has no homes to show. When it doesn't answer, the page says that instead.
  const example = live.checkedAt !== null && !live.list?.homes.length
  const homes = example ? EXAMPLE_NIGHT.homes : (live.list?.homes ?? NO_HOMES)
  const news = useNews(homes, example)

  const reduced = useReducedMotion()
  const scene = useRef<VillageSceneHandle | null>(null)
  const [state, setState] = useState<SceneState>("loading")
  const [paused, setPaused] = useState(false)
  /** The camera is down at a home, so the words step aside. */
  const [away, setAway] = useState(false)
  /** A letter has been clicked, so the hint has done its job. */
  const [tried, setTried] = useState(false)
  /** What the last click did, for a screen reader. */
  const [said, setSaid] = useState("")
  const latest = useRef(homes)
  useEffect(() => {
    latest.current = homes
  }, [homes])
  const onKnock = useCallback((code: string | null, letter: boolean) => {
    const home = latest.current.find((h) => h.code === code)
    setSaid(home ? `${home.code}: ${describe(home)}` : NO_LIST)
    if (letter) setTried(true)
    setPaused(false)
  }, [setPaused])
  const act = (does: Phrase) => {
    setPaused(false)
    if (does === "first") return scene.current?.visit()
    if (does === "cold") {
      scene.current?.gust()
      return setSaid("The letters shatter, then freeze again.")
    }
    scene.current?.light()
    setSaid(homes.length ? `On the list: ${homes.map((h) => h.code).join(", ")}` : NO_LIST)
  }

  return (
    <section ref={ref} id="top" aria-labelledby="hero-title" className="hero-night relative isolate flex flex-col overflow-hidden text-snow xl:min-h-svh">
      {/* The scene fills the whole section on a wide screen, and everything above the numbers on a narrow one. */}
      <div className="flex min-h-[54rem] flex-1 flex-col justify-end max-xl:relative xl:min-h-[38rem]">
        <VillageScene
          homes={homes}
          example={example}
          running={onScreen && !paused}
          state={state}
          scene={scene}
          onState={setState}
          onKnock={onKnock}
          onFly={setAway}
          className="absolute inset-0"
        />

        {/* Down in the village the ice passes behind the menu, so the menu gets something dark to sit on. */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-night from-45% to-transparent transition-opacity duration-500",
            !away && "opacity-0",
          )}
        />

        {state === "ready" && (
          <button
            type="button"
            onClick={() => scene.current?.knock()}
            className={cn(
              "absolute top-[6.6rem] left-1/2 z-10 inline-flex h-11 -translate-x-1/2 items-center rounded-full px-5 text-base whitespace-nowrap text-snow ring-1 ring-ice/35 transition duration-500 hover:bg-ice/10 hover:ring-ice/70 focus-visible:bg-night",
              FOCUS,
              // Once someone has tried it, it only comes back for the keyboard.
              (tried || away) && "pointer-events-none opacity-0 focus-visible:opacity-100",
            )}
          >
            <span className="pointer-coarse:hidden">Click any letter</span>
            <span className="hidden pointer-coarse:inline">Tap any letter</span>
            <span className="sr-only">, or press this to knock on the next one and see a home on the list</span>
          </button>
        )}
        <p aria-live="polite" className="sr-only">
          {said}
        </p>

        <div aria-hidden="true" className="hero-ground pointer-events-none absolute inset-x-0 bottom-0 h-28 xl:h-[18rem]" />

        <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-6 xl:flex-row xl:items-end xl:justify-between xl:px-8">
          <div
            className={cn(
              "hero-words relative px-5 pt-28 pb-7 transition-opacity duration-500 sm:px-8 sm:pt-20 xl:px-0 xl:pt-0",
              away && "opacity-0 has-focus-visible:opacity-100",
            )}
          >
            <h1 id="hero-title" className="display text-[2rem] leading-[1.16] text-balance xl:max-w-[35rem] xl:text-[2.4rem]">
              <span className="sr-only">Knock first. </span>
              {HERO.title.map(({ text, does, hint, after }) => (
                <span key={text} className={cn(does && "whitespace-nowrap")}>
                  {does && state === "ready" ? (
                    <button
                      type="button"
                      aria-description={hint}
                      onClick={() => act(does)}
                      onPointerEnter={(e) => e.pointerType === "mouse" && scene.current?.point(does)}
                      onPointerLeave={(e) => e.pointerType === "mouse" && scene.current?.point(null)}
                      onFocus={(e) => e.currentTarget.matches(":focus-visible") && scene.current?.point(does)}
                      onBlur={() => scene.current?.point(null)}
                      className={cn("phrase", does === "cold" && "phrase-cold", !away && "pointer-events-auto")}
                    >
                      {text}
                    </button>
                  ) : (
                    text
                  )}
                  {after}
                </span>
              ))}
            </h1>
            <p className="mt-3 max-w-[35rem] text-[1.0625rem] text-pretty text-[#e3ebf8]">{HERO.sub}</p>
            <div className={cn("mt-5 flex flex-wrap gap-3", !away && "pointer-events-auto")}>
              <a
                href="/"
                className={`inline-flex h-12 items-center justify-center rounded-full bg-snow px-5 text-base font-semibold text-ink-900 transition-colors hover:bg-white sm:px-6 ${FOCUS}`}
              >
                Open the app
              </a>
              <a
                href="#how"
                className={`inline-flex h-12 items-center justify-center rounded-full px-5 text-base font-semibold text-snow ring-1 ring-ice/45 transition-colors hover:bg-ice/10 sm:px-6 ${FOCUS}`}
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="flex flex-col items-end gap-3 px-5 pb-5 max-xl:absolute max-xl:right-0 max-xl:bottom-full max-xl:-mb-24 sm:max-xl:-mb-12 max-xl:pb-0 sm:px-8 xl:px-0 xl:pb-7">
            <p role="status">
              {news && (
                <span key={news} className="inline-block rounded-full bg-snow px-4 py-2 text-sm font-semibold whitespace-nowrap text-ink-900 motion-safe:animate-feed-in">
                  {news}
                </span>
              )}
            </p>
            <div className="flex items-center gap-2">
              {example && (
                <p className="inline-flex h-11 items-center gap-2 rounded-full bg-night/80 px-4 text-sm font-semibold text-[#ffc56b] ring-1 ring-amber/50">
                  <FlaskConical className="size-4" aria-hidden="true" />
                  Example night
                </p>
              )}
              {state === "ready" && !reduced && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className={`pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full bg-night/60 px-4 text-sm font-medium text-snow ring-1 ring-ice/35 hover:bg-night ${FOCUS}`}
                >
                  {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
                  {paused ? "Play" : "Pause"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <LiveStrip live={live} example={example} />
    </section>
  )
}

/** Says what just changed between two answers, for a few seconds. Going to or from the example night isn't news. */
function useNews(homes: LiveHome[], example: boolean): string | null {
  const before = useRef<LiveHome[]>([])
  const wasExample = useRef(example)
  const [news, setNews] = useState<string | null>(null)
  useEffect(() => {
    if (wasExample.current !== example) before.current = []
    wasExample.current = example
    const changed = homes.filter((h) => {
      const old = before.current.find((x) => x.code === h.code)
      return old && old.status !== h.status && h.status !== "UNVERIFIED"
    })
    before.current = homes
    if (changed.length === 0) return
    const names = changed.map((h) => h.code).join(", ")
    if (changed.every((h) => h.status === "VERIFIED")) setNews(`${names} ${changed.length > 1 ? "were" : "was"} just seen`)
    else if (changed.every((h) => h.status === "UNREACHABLE")) setNews(`Couldn't reach ${names}`)
    else setNews(`${names} were just updated`)
  }, [homes, example])
  useEffect(() => {
    if (!news) return
    const t = setTimeout(() => setNews(null), 9000)
    return () => clearTimeout(t)
  }, [news])
  return news
}
