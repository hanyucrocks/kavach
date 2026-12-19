// The example night: what the first screen shows when Kavach has no homes to show, because it isn't
// cold or no list has been made. It is always labelled as an example, next to the village and on each
// of its numbers. The homes are the demo village's, and the statuses are invented: urgent homes come
// first, as on a real list, so the ASHA has been to two of them and the third is next.
import type { LiveHome, LiveList } from "../live"

const HOMES: LiveHome[] = [
  { code: "H-20", status: "VERIFIED", urgent: true, people: 1 },
  { code: "H-19", status: "UNREACHABLE", urgent: true, people: 1 },
  { code: "H-07", status: "UNVERIFIED", urgent: true, people: 1 },
  { code: "H-24", status: "UNVERIFIED", urgent: false, people: 1 },
  { code: "H-23", status: "UNVERIFIED", urgent: false, people: 1 },
  { code: "H-01", status: "UNVERIFIED", urgent: false, people: 2 },
  { code: "H-14", status: "UNVERIFIED", urgent: false, people: 1 },
  { code: "H-27", status: "UNVERIFIED", urgent: false, people: 2 },
]

const count = (homes: LiveHome[]) => homes.reduce((n, h) => n + h.people, 0)

export const EXAMPLE_NIGHT: Pick<LiveList, "homes" | "people" | "urgent" | "seen"> & { minC: number } = {
  homes: HOMES,
  people: count(HOMES),
  urgent: count(HOMES.filter((h) => h.urgent)),
  seen: count(HOMES.filter((h) => h.status === "VERIFIED")),
  minC: 5,
}
