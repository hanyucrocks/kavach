import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleDashed, Clock3, Pause, Play } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import { STORY_HOME, WORKFLOW } from "../data/content"
import { useReducedMotion } from "../hooks"
import type { ShadowHandle } from "../landing-shadow"
import { Container, DemoTag, SectionHeading } from "./ui"

/**
 * The fourth screen: the courtyard, and a shadow play of one cold night. Each step of Kavach is a scene on the cloth.
 * The puppets only act: everything they show is also said in words under the cloth.
 */
export function WorkflowTimeline() {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const waiting = useRef<(HTMLCanvasElement | null)[]>([])
  const shadow = useRef<ShadowHandle | null>(null)
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState(0)
  const [auto, setAuto] = useState(true)
  const last = WORKFLOW.length - 1

  useEffect(() => {
    const el = section.current
    if (!el || !("IntersectionObserver" in window)) return
    let gone = false
    // Fetched as the reader gets near, so it doesn't slow the first screen down.
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        import("../landing-shadow")
          .then(async ({ createShadow, drawWaiting }) => {
            if (gone || !canvas.current) return
            const made = await createShadow(canvas.current, {
              still: reduced,
              light: window.matchMedia("(max-width: 1023px), (pointer: coarse)").matches,
              onEnd: () => setStep((s) => (s + 1) % WORKFLOW.length),
            })
            if (gone) return made.dispose()
            drawWaiting(waiting.current)
            shadow.current = made
            setReady(true)
          })
          // The file didn't arrive: the cloth stays empty, and the words still tell the story.
          .catch(() => {})
      },
      { rootMargin: "60% 0px" },
    )
    io.observe(el)
    return () => {
      gone = true
      io.disconnect()
      shadow.current?.dispose()
      shadow.current = null
      setReady(false)
    }
  }, [reduced])

  useEffect(() => shadow.current?.show(step), [ready, step])
  useEffect(() => shadow.current?.setAuto(auto), [ready, auto])

  /** Choosing a scene plays it once and stops there, so there's time to read. */
  const pick = (i: number) => {
    setAuto(false)
    if (i === step) shadow.current?.show(i)
    setStep(i)
  }
  const toggle = () => {
    if (auto) shadow.current?.freeze()
    setAuto(!auto)
  }

  return (
    <section ref={section} id="how" aria-labelledby="how-title" className="courtyard relative isolate overflow-hidden pt-6 pb-6 text-lime sm:pt-10">
      <Container>
        <SectionHeading
          id="how-title"
          tone="dark"
          title={<span className="text-lime">One cold night, one home</span>}
          sub={
            <span className="text-straw">
              Follow {STORY_HOME.name} through all seven steps. He's made up: over 75, living alone in home {STORY_HOME.code}.
            </span>
          }
        />
      </Container>

      <div className="play mt-6" data-ready={ready}>
        <canvas key={String(reduced)} ref={canvas} aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 sm:bottom-1">
          <button type="button" onClick={() => pick(step ? step - 1 : last)} className={cn(button, "w-11")} aria-label="Previous step">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          {!reduced && (
            <button type="button" onClick={toggle} disabled={!ready} className={cn(button, "w-28")}>
              {auto ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              {auto ? "Pause" : "Play"}
            </button>
          )}
          <button type="button" onClick={() => pick((step + 1) % WORKFLOW.length)} className={cn(button, "w-11")} aria-label="Next step">
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Container className="relative flex flex-col">
        {/* All seven captions share one space, so the page doesn't jump when the scene changes. */}
        <div className="mt-6 grid" aria-live={auto && !reduced ? "off" : "polite"}>
          {WORKFLOW.map((w, i) => (
            <div
              key={w.n}
              className={cn(
                "col-start-1 row-start-1 grid content-start gap-x-16 gap-y-7 transition-opacity duration-500 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]",
                i === step ? "opacity-100" : "invisible opacity-0",
              )}
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <h3 className="display w-full text-4xl text-lime sm:w-auto sm:text-[2.6rem]">{w.title}</h3>
                  <p className="text-sm text-straw">
                    Step {w.n} of {WORKFLOW.length}
                  </p>
                  <DemoTag tone="dark">Made-up home</DemoTag>
                </div>
                <p className="mt-2 text-base text-pretty text-straw">{w.text}</p>
                <p className="mt-3 text-lg text-pretty text-lime">{w.story}</p>
                {w.note && (
                  <p className="mt-3 flex items-start gap-2 text-sm text-straw">
                    <Clock3 className="mt-1 size-4 shrink-0" aria-hidden="true" />
                    {w.note}
                  </p>
                )}
              </div>
              <Facts step={i} />
            </div>
          ))}
        </div>

        {/* The other puppets wait their turn, stuck in a banana stem by their rods, as puppeteers keep them. On a phone
            they stand right under the cloth, so it stays in view while you choose. */}
        <div className="relative mx-auto mt-4 w-full max-w-[68rem] max-sm:-order-1 sm:mt-10">
          <div aria-hidden="true" className="stem absolute inset-x-0 top-[4.4rem] z-10 sm:top-[6.9rem]" />
          <ol className="grid grid-cols-7 px-1 sm:px-4">
            {WORKFLOW.map((w, i) => (
              <li key={w.n}>
                <Waiting
                  title={w.title}
                  now={i === step}
                  onPick={() => pick(i)}
                  canvas={(el) => {
                    waiting.current[i] = el
                  }}
                />
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}

const button =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold text-lime ring-1 ring-lime/35 transition-colors hover:bg-lime/10 focus-visible:ring-2 focus-visible:ring-[#ffcf8a] focus-visible:outline-none disabled:opacity-60"

/** A puppet on its rod. The one whose scene is on is lifted into the light. */
function Waiting({ title, now, onPick, canvas }: { title: string; now: boolean; onPick: () => void; canvas: (el: HTMLCanvasElement | null) => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={now ? "step" : undefined}
      title={title}
      className="group flex w-full flex-col items-center rounded-2xl focus-visible:ring-2 focus-visible:ring-[#ffcf8a] focus-visible:outline-none"
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-[4.4rem] items-start justify-center transition duration-500 ease-out sm:h-[6.9rem]",
          now ? "drop-shadow-[0_0_0.9rem_rgb(255_190_104/0.8)]" : "translate-y-2 brightness-[0.62] saturate-[0.85] group-hover:translate-y-1 group-hover:brightness-100",
        )}
      >
        <span className="absolute top-1/2 bottom-[-1rem] w-[3px] rounded-full bg-gradient-to-b from-[#f0c98c] to-[#8a6238]" />
        <canvas ref={canvas} width={200} height={200} className="relative h-13 w-11 object-contain object-bottom sm:size-[5.4rem]" />
      </span>
      <span className="block h-[1.9rem]" aria-hidden="true" />
      <span className={cn("sr-only text-sm leading-tight text-balance sm:not-sr-only sm:mt-2.5 sm:min-h-10 sm:px-1", now ? "font-bold text-lime" : "font-semibold text-straw")}>{title}</span>
    </button>
  )
}

/** A name and what belongs to it, joined by dots put on with a fingertip, as round the alcoves above. */
function Row({ icon, children, value }: { icon?: ReactNode; children: ReactNode; value: ReactNode }) {
  return (
    <li className="flex items-baseline gap-3">
      {icon && <span className="self-center">{icon}</span>}
      <span className="text-base text-lime">{children}</span>
      <span aria-hidden="true" className="min-w-6 flex-1 translate-y-[-0.25em] border-b-[3px] border-dotted border-straw/35" />
      <span className="text-base font-semibold whitespace-nowrap text-[#ffcf8a]">{value}</span>
    </li>
  )
}
const small = "text-sm text-pretty text-straw"

/** What Kavach itself shows or does at each step. The wording and the numbers match the app and the rules. */
function Facts({ step }: { step: number }) {
  switch (step) {
    case 0:
      return (
        <div>
          <div className="flex items-end gap-5">
            <p className="numeral text-[5.5rem] leading-[0.82] text-lime">5 °C</p>
            <p className="pb-1 text-base text-straw">Tomorrow's low</p>
          </div>
          <ul className="mt-6 space-y-2">
            <Row value="10 °C or colder">Cold night</Row>
            <Row value="1.3 times">Risk counts</Row>
          </ul>
          <p className={cn(small, "mt-4")}>Amazon EventBridge Scheduler starts this at 6 PM, India time.</p>
        </div>
      )
    case 1:
      return (
        <div>
          <p className={small}>
            From the household register: {STORY_HOME.name}, {STORY_HOME.code}
          </p>
          <ul className="mt-3 space-y-2">
            <Row value="4 points">Age 75+</Row>
            <Row value="3 points">Lives alone</Row>
            <Row value="2 points">No warm bedding</Row>
            <Row value="+1 check">Not seen for 9 days</Row>
          </ul>
          <p className={cn(small, "mt-4")}>Our team chose these points. They aren't clinical weights.</p>
        </div>
      )
    case 2:
      return (
        <ol className="space-y-4">
          {[
            { who: "Baby of Sunita, H-07", tag: "Urgent", why: "Fast breathing on Thursday, RED" },
            { who: "Ramdeen, H-12", tag: "Score 12.7", why: "Lives alone, no warm bedding, not seen for 9 days" },
            { who: "Kamla Devi, H-15", tag: "Score 11.7", why: "Lives alone, unsafe heating" },
          ].map((x, i) => (
            <li key={x.who} className="flex gap-5">
              <span className={cn("numeral w-8 shrink-0 text-5xl leading-[0.95]", i === 1 ? "text-lime" : "text-straw/80")}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <ul>
                  <Row value={x.tag}>
                    <span className={cn(i === 1 && "font-bold")}>{x.who}</span>
                  </Row>
                </ul>
                <p className={small}>{x.why}</p>
              </div>
            </li>
          ))}
        </ol>
      )
    case 3:
      return (
        <div>
          <Message from="Kavach to Meena" time="18:00">
            Cold night tomorrow (5 °C). Check these homes first:
            <br />
            1. Baby of Sunita (H-07)
            <br />
            2. Ramdeen (H-12)
            <br />…
          </Message>
          <p className={cn(small, "mt-4")}>The real message is in Hindi and names up to 10 people. The reasons stay in the app.</p>
        </div>
      )
    case 4:
      return (
        <div>
          <ul className="space-y-2">
            <Row value="26 a minute">The camera counts</Row>
            <Row value="30 a minute">Limit for elders</Row>
            {["Shivering", "Confusion"].map((x) => (
              <Row key={x} value={<Check className="inline size-5" strokeWidth={3} aria-label="Yes" />}>
                {x}
              </Row>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <TriageBadge triage="RED" size="lg" />
            <p className="text-base font-semibold text-lime">A danger sign outranks a normal count.</p>
          </div>
        </div>
      )
    case 5:
      return (
        <div className="space-y-4">
          <Message from="Kavach to the CHO" time="10:12">
            RED case from Meena: Ramdeen (H-12), 75+, 26 breaths a minute
            <span className="mt-2 flex flex-wrap gap-2">
              {["आज लाएँ", "घर पर देखभाल", "डॉक्टर को भेजें"].map((b, i) => (
                <span key={b} className={cn("hindi rounded-full px-3 py-1 text-sm font-semibold", i === 0 ? "bg-[#ffcf8a] text-wall-deep" : "text-straw ring-1 ring-straw/40")}>
                  {b}
                </span>
              ))}
            </span>
          </Message>
          <Message from="Kavach to Meena" time="10:16">
            <span className="hindi">आज ही उप-स्वास्थ्य केंद्र लाएँ।</span> <span className="text-straw">(Bring him to the sub-centre today.)</span>
          </Message>
          <p className={small}>No tap in time? AWS Step Functions alerts the block officer.</p>
        </div>
      )
    default: {
      const done = <CircleCheck className="size-5 text-[#ffcf8a]" aria-hidden="true" />
      return (
        <ul className="space-y-2.5">
          <Row icon={done} value="10:12">
            Case sent
          </Row>
          <Row icon={done} value="10:16">
            The CHO says: bring today
          </Row>
          <Row icon={done} value="48 hours later">
            Reminder to recheck
          </Row>
          <Row icon={<CircleDashed className="size-5 text-straw" aria-hidden="true" />} value={<span className="font-normal text-straw">Planned</span>}>
            Reached the health centre?
          </Row>
        </ul>
      )
    }
  }
}

function Message({ from, time, children }: { from: string; time: string; children: ReactNode }) {
  return (
    <div className="border-l-[3px] border-dotted border-[#ffcf8a]/70 pl-5">
      <p className="text-sm text-straw">
        {from}, <span className="tabular-nums">{time}</span>
      </p>
      <p className="mt-1 text-base text-lime">{children}</p>
    </div>
  )
}
