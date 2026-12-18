import { ArrowUpRight, Check, Eye, House, Lock, MapPin, Smartphone } from "lucide-react"

import { TriageBadge } from "@/components/TriageBadge"
import { cn } from "@/lib/utils"

import { ACCESS_NOTE, STAKEHOLDERS, type Stakeholder } from "../data/content"
import { HOMES, REFERRALS, REFERRAL_STATUS_TEXT, homeLabel } from "../data/demo"
import { Container, DemoTag, Reveal, Section, SectionHeading } from "./ui"

export function StakeholderSection() {
  return (
    <Section id="roles" tone="light" labelledBy="roles-title" className="py-24 sm:py-32">
      <Container>
        <SectionHeading
          id="roles-title"
          tone="light"
          eyebrow="Who uses it"
          title="Every Stakeholder Gets the Intelligence They Need."
          sub="Three people act on Kavach, each in the tool they already carry. Families need no phone at all: the ASHA brings Kavach to the door."
        />

        <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {STAKEHOLDERS.map((s, i) => (
            <Reveal key={s.id} delay={i * 90}>
              <Card s={s} />
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-6">
          <div className="flex flex-col gap-4 rounded-2xl bg-secondary/70 p-6 ring-1 ring-navy/10 sm:flex-row sm:items-start">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-frost">
              <Lock className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-semibold text-navy-deep">{ACCESS_NOTE.title}</p>
              <p className="mt-1 text-base leading-relaxed text-muted-foreground">{ACCESS_NOTE.text}</p>
            </div>
          </div>
        </Reveal>
      </Container>
    </Section>
  )
}

function Card({ s }: { s: Stakeholder }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-card ring-1 ring-foreground/[0.08] transition hover:shadow-[0_24px_60px_-28px_rgb(28_43_74/0.4)]">
      <div className="relative bg-navy-deep px-5 pt-5 pb-0">
        <div aria-hidden="true" className="bg-grid-dark absolute inset-0 opacity-60" />
        <div className="relative flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wider text-ice uppercase">{s.focus}</span>
          <DemoTag tone="dark">Preview</DemoTag>
        </div>
        <div className="relative mt-4 h-60 overflow-hidden">
          {s.id === "asha" ? <AshaPreview /> : s.id === "cho" ? <ChoPreview /> : <BlockPreview />}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-secondary text-navy">
            <s.icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-lg font-semibold text-navy-deep">{s.role}</h3>
            <p className="text-sm text-muted-foreground">{s.where}</p>
          </div>
        </div>
        <ul className="mt-5 space-y-2">
          {s.does.map((d) => (
            <li key={d} className="flex gap-2.5 text-base text-foreground/85">
              <Check className="mt-1 size-4 shrink-0 text-triage-green" aria-hidden="true" />
              {d}
            </li>
          ))}
        </ul>
        <p className="mt-5 flex gap-2.5 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          <Eye className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden="true" />
          <span>
            <span className="font-semibold text-foreground">Sees: </span>
            {s.sees}
          </span>
        </p>
        <a
          href={s.link.href}
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 self-start rounded-full bg-navy px-5 text-sm font-semibold text-primary-foreground transition hover:bg-navy-deep focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          {s.link.label}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </article>
  )
}

/* A phone with the watch list, in the app's own light styling. */
function AshaPreview() {
  const rows = ["H-07", "H-03", "H-12", "H-06"].map((c) => HOMES.find((h) => h.code === c)!)
  return (
    <div className="mx-auto w-52 rounded-t-[2rem] border-[6px] border-b-0 border-[#0b1222] bg-background shadow-2xl">
      <div className="mx-auto mt-1.5 h-1.5 w-14 rounded-full bg-[#0b1222]" />
      <div className="frost-header mt-2 px-3 py-2.5 text-primary-foreground">
        <p className="hindi text-sm font-bold">आज की सूची</p>
        <p className="text-[0.65rem] text-frost/80">Tonight 5 °C · 6 of 9 seen</p>
      </div>
      <ul className="space-y-1.5 p-2">
        {rows.map((h) => (
          <li
            key={h.code}
            className={cn(
              "rounded-lg bg-card p-2 ring-1 ring-foreground/10",
              h.status === "VERIFIED" && "border-l-4 border-triage-green",
              h.list === "t1" && h.status !== "VERIFIED" && "border-l-4 border-triage-red",
            )}
          >
            <p className="flex items-center gap-1 text-[0.7rem] font-semibold text-foreground">
              <House className="size-3 text-navy" aria-hidden="true" />
              {homeLabel(h.code)}
            </p>
            <p className="truncate text-[0.6rem] text-muted-foreground">{h.reasons?.[0]}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* The CHO's queue of referrals, most urgent first. */
function ChoPreview() {
  const rows = REFERRALS.filter((r) => ["PENDING_CHO", "ESCALATED_SLA", "ADVISED"].includes(r.status)).slice(0, 4)
  return (
    <div className="rounded-t-2xl bg-background p-3 shadow-2xl">
      <p className="px-1 text-xs font-semibold text-navy-deep">Referral queue</p>
      <ul className="mt-2 space-y-1.5">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-lg bg-card p-2 ring-1 ring-foreground/10">
            <TriageBadge triage={r.triage} size="sm" variant="soft" className="h-5 px-1.5 text-[0.6rem] [&_svg]:size-3" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.7rem] font-semibold text-foreground">{homeLabel(r.home)}</span>
              <span className="block truncate text-[0.6rem] text-muted-foreground">
                {REFERRAL_STATUS_TEXT[r.status]} · {r.bpm ? `${r.bpm}/min` : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* The block officer's desktop view: counts and unreached homes. */
function BlockPreview() {
  const listed = HOMES.filter((h) => h.status)
  const v = listed.filter((h) => h.status === "VERIFIED").length
  const u = listed.filter((h) => h.status === "UNVERIFIED").length
  const r = listed.filter((h) => h.status === "UNREACHABLE").length
  return (
    <div className="rounded-t-xl bg-ink-850 shadow-2xl ring-1 ring-white/10">
      <div className="flex gap-1 border-b border-white/10 px-3 py-2" aria-hidden="true">
        <span className="size-1.5 rounded-full bg-white/20" />
        <span className="size-1.5 rounded-full bg-white/20" />
        <span className="size-1.5 rounded-full bg-white/20" />
      </div>
      <div className="grid grid-cols-3 gap-1.5 p-2.5">
        {[
          { k: "Verified", n: v },
          { k: "Unverified", n: u },
          { k: "Unreachable", n: r },
        ].map((x) => (
          <div key={x.k} className="rounded-lg bg-white/[0.05] p-2">
            <p className="text-[0.6rem] text-mist">{x.k}</p>
            <p className="text-lg font-semibold text-snow">{x.n}</p>
          </div>
        ))}
      </div>
      <div className="mx-2.5 flex h-1.5 gap-[2px] overflow-hidden rounded-full">
        <span className="rounded-l-full" style={{ flex: v, background: "var(--color-viz-verified)" }} />
        <span style={{ flex: u, background: "var(--color-viz-unverified)" }} />
        <span className="rounded-r-full" style={{ flex: r, background: "var(--color-viz-unreachable)" }} />
      </div>
      <ul className="space-y-1 p-2.5">
        {["H-21 · unreached, high risk", "R-044 · escalated", "H-28 · emergency open"].map((t) => (
          <li key={t} className="flex items-center gap-1.5 rounded-md bg-white/[0.04] px-2 py-1.5 text-[0.65rem] text-snow">
            <MapPin className="size-3 text-amber" aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>
      <p className="flex items-center gap-1 px-2.5 pb-2 text-[0.6rem] text-mist">
        <Smartphone className="size-3" aria-hidden="true" />
        Opens on a phone or a laptop
      </p>
    </div>
  )
}
