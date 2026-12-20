// Every word on the landing page lives here, apart from the components that lay it out.
//
// Status labels say what exists in the code, not what the plan hopes for:
// - built:   in the repo and working in demo mode;
// - next:    being built for the submission. Of the P1b items (v2 §12), referral completion, the readiness
//            check and support needed were built on Sun 20 Dec; the block counts are still planned;
// - planned: after the hackathon. Never shown as working.
// Update STATUS_AS_OF and the statuses whenever something lands or is cut.
import {
  Activity,
  Ambulance,
  BellRing,
  CalendarCheck,
  Camera,
  ClipboardList,
  CloudOff,
  CloudSnow,
  EyeOff,
  FileCheck,
  Footprints,
  Gauge,
  HeartHandshake,
  House,
  LayoutDashboard,
  Link2Off,
  ListChecks,
  Lock,
  MessageCircle,
  PhoneOff,
  Route,
  Scale,
  ScanLine,
  SlidersHorizontal,
  Smartphone,
  Stethoscope,
  ThermometerSnowflake,
  TriangleAlert,
  UserCheck,
  Users,
  WifiOff,
  Wind,
  type LucideIcon,
} from "lucide-react"

export type Status = "built" | "next" | "planned"

export const STATUS_AS_OF = "Sun 20 Dec 2026"

export const STATUS_TEXT: Record<Status, { label: string; hint: string }> = {
  built: { label: "Built", hint: "In the code and working in demo mode" },
  next: { label: "In progress", hint: "Being built for the submission" },
  planned: { label: "Planned", hint: "After the hackathon; not built" },
}

export interface Item {
  text: string
  status: Status
}

/* ------------------------------------------------------------------ navigation */

export const NAV = [
  { id: "breath", label: "Breath count" },
  { id: "features", label: "Features" },
  { id: "how", label: "How it works" },
  { id: "command", label: "Block view" },
  { id: "safety", label: "Safety" },
] as const

/* ------------------------------------------------------------------ hero */

export const HERO = {
  /** Each phrase with a `does` works the scene behind it. `after` stays on its line. */
  title: [
    { text: "Know " },
    { text: "whose door", does: "list", hint: "Lights every home on the list" },
    { text: " to " },
    { text: "knock on first", does: "first", hint: "Goes to the first home to check", after: "," },
    { text: " before " },
    { text: "the cold", does: "cold", hint: "Breaks the ice headline, which freezes again" },
    { text: " does." },
  ] as { text: string; does?: "list" | "first" | "cold"; hint?: string; after?: string }[],
  sub: "Before a cold night, Kavach gives the village health worker, the ASHA, a short list of homes to check first.",
}

/* ------------------------------------------------------------------ problem */

export interface Problem {
  icon: LucideIcon
  title: string
  text: string
}

export const PROBLEMS: Problem[] = [
  {
    icon: EyeOff,
    title: "Vulnerable homes go unseen",
    text: "A newborn, an elder living alone, a home with thin bedding. The register knows they exist, but nothing flags them before a cold night.",
  },
  {
    icon: ThermometerSnowflake,
    title: "Cold nights raise the risk",
    text: "Chest infections in young children and cold injury in elders rise in winter. The forecast is public; turning it into a door-to-door plan is not.",
  },
  {
    icon: Footprints,
    title: "Many doors, a few hours",
    text: "An ASHA worker cannot visit every home with equal priority. Today the order of visits comes from memory and habit.",
  },
  {
    icon: Wind,
    title: "Early signs are easy to miss",
    text: "Fast breathing is hard to count by eye, and families may not recognise danger signs until the illness is advanced.",
  },
  {
    icon: Link2Off,
    title: "Referrals go quiet",
    text: "A case is passed on, then nothing. Without a follow-up nobody knows whether care was received, and silence gets read as “fine”.",
  },
  {
    icon: WifiOff,
    title: "Weak networks, shared phones",
    text: "Patchy signal and limited data mean a tool that needs a constant connection fails exactly where it is needed most.",
  },
]

export const BROKEN_CHAIN = ["Forecast", "Who to check", "Home visit", "Breath count", "Referral", "Care confirmed"]

/* ------------------------------------------------------------------ ecosystem */

export interface Module {
  id: string
  step: number
  icon: LucideIcon
  title: string
  short: string
  summary: string
  items: Item[]
  runsOn: string[]
  passes: string
}

export const MODULES: Module[] = [
  {
    id: "weather",
    step: 1,
    icon: CloudSnow,
    title: "Weather intelligence",
    short: "Is tonight a cold night?",
    summary:
      "At 6 PM Kavach reads tomorrow's minimum temperature for the village. At 10 °C or colder the night counts as cold, and the colder it is, the more each home's vulnerability weighs.",
    items: [
      { text: "Tomorrow's minimum from the Open-Meteo forecast; 10 °C or colder starts the list", status: "built" },
      { text: "The forecast's source and age are always shown; it counts as stale after 24 hours", status: "built" },
      { text: "No forecast? A tier-1-only list labelled “forecast unavailable”, never old data shown as live", status: "built" },
      { text: "Wind, humidity and feels-like temperature shown as context, never scored", status: "planned" },
      { text: "IMD cold-wave warnings, as a manual switch", status: "planned" },
    ],
    runsOn: ["EventBridge Scheduler · 6 PM IST", "watchlistFn · Lambda"],
    passes: "The night's temperature and a cold multiplier go to the risk engine.",
  },
  {
    id: "household",
    step: 2,
    icon: House,
    title: "Household vulnerability",
    short: "Who lives there, and how ready is the home?",
    summary:
      "Each person's age group and each home's details come from the household register: shelter, bedding, heating, outdoor exposure and whether someone can look after them.",
    items: [
      { text: "Age groups: under 2 months, 2–12 months, 1–5 years, 60–74, 75 and over", status: "built" },
      { text: "Home details: kutcha or temporary shelter, no warm bedding, unsafe heating, outdoor exposure, living alone", status: "built" },
      { text: "Long-term breathing or heart conditions from the register", status: "built" },
      { text: "Winter-readiness check at the door, with “support needed” recorded", status: "built" },
      { text: "Add-household form (the demo uses a seeded village of 30 households)", status: "planned" },
    ],
    runsOn: ["DynamoDB · People", "visitsFn · Lambda"],
    passes: "Vulnerability factors, each with its points, go to the risk engine.",
  },
  {
    id: "risk",
    step: 3,
    icon: Gauge,
    title: "Winter risk engine",
    short: "Four dimensions, kept apart, with reasons.",
    summary:
      "Environment, vulnerability, health now and uncertainty are scored separately. Acute cases go straight to tier 1; the rest are ranked by score. The rules are a file anyone can read, not a black-box model.",
    items: [
      { text: "Health now: fast breathing or a danger sign in the last 7 days, or an open referral, puts a person in tier 1", status: "built" },
      { text: "Vulnerability points multiplied by how cold the night is (×1.0 to ×1.6)", status: "built" },
      { text: "Uncertainty adds priority, never removes it: not seen for 7+ days, couldn't reach, missing details", status: "built" },
      { text: "Every home carries its reasons in plain words", status: "built" },
      { text: "Points are the team's choice, labelled as such; thresholds cite published guidelines", status: "built" },
    ],
    runsOn: ["watchlistFn · Lambda", "rules.json"],
    passes: "Tiers, scores and reasons go to the watch list.",
  },
  {
    id: "watchlist",
    step: 4,
    icon: ListChecks,
    title: "Automated watch list",
    short: "The homes to check first, in the time she has.",
    summary:
      "Tier 1 is always kept in full. The rest are added by risk per minute of walking until her time runs out, and the homes beyond it are shown as “not covered” rather than dropped.",
    items: [
      { text: "Ranked by risk per minute of walking, within her available time (3 hours by default)", status: "built" },
      { text: "Every listed home starts UNVERIFIED until someone sees the person", status: "built" },
      { text: "“Couldn't reach” records UNREACHABLE; the home returns on the next list with a reason", status: "built" },
      { text: "Sent once per list to the ASHA on WhatsApp; the full list is in the app", status: "built" },
    ],
    runsOn: ["DynamoDB · WatchLists", "waSendFn · WhatsApp Cloud API"],
    passes: "Tonight's list reaches the ASHA's phone and WhatsApp.",
  },
  {
    id: "field",
    step: 5,
    icon: Smartphone,
    title: "ASHA field operations",
    short: "Visit, count, check, decide, even offline.",
    summary:
      "A Hindi-first phone app with three screens: the watch list, the visit and the result. The camera counts breaths, a checklist records danger signs, and the triage is worked out on the phone so it works without signal.",
    items: [
      { text: "Camera breath count in 60 seconds, after consent, with a quality gate", status: "built" },
      { text: "Danger-sign checklist by age; EMERGENCY, RED, YELLOW or GREEN", status: "built" },
      { text: "Saved on the phone first, sent once when the network is back", status: "built" },
      { text: "Always-visible EMERGENCY button", status: "built" },
      { text: "Hindi audio for every result and the first-aid steps", status: "next" },
    ],
    runsOn: ["Amplify Hosting · PWA", "measureFn · visitsFn · Lambda"],
    passes: "A RED or YELLOW case card goes to the health officer.",
  },
  {
    id: "coordination",
    step: 6,
    icon: Stethoscope,
    title: "Healthcare coordination",
    short: "The CHO decides, with one tap on WhatsApp.",
    summary:
      "The community health officer gets the case on WhatsApp with three buttons. One tap chooses the care pathway and sends the advice back to the ASHA. Kavach waits for that tap, and escalates if it doesn't come.",
    items: [
      { text: "Case alert with three buttons: bring to the centre today, home care, or send to a doctor", status: "built" },
      { text: "A doctor teleconsultation is arranged by the CHO outside Kavach; Kavach records the pathway", status: "built" },
      { text: "No reply in time? The block officer is alerted", status: "built" },
      { text: "Emergency: ambulance numbers first, then the CHO and block officer alerted once", status: "built" },
      { text: "Backup reply button on the block view", status: "built" },
    ],
    runsOn: ["Step Functions · ReferralFlow", "waWebhookFn · task token"],
    passes: "The chosen pathway starts the follow-up clock.",
  },
  {
    id: "followup",
    step: 7,
    icon: CalendarCheck,
    title: "Follow-up and block view",
    short: "Every case ends with an answer.",
    summary:
      "Two days later the ASHA is reminded to recheck, and the block view shows what is still open. Her recheck closes the case, with whether care was received and a reason if it wasn't.",
    items: [
      { text: "48-hour follow-up reminder to recheck the person", status: "built" },
      { text: "Two-hour “reached hospital?” check after an emergency", status: "built" },
      { text: "Block view lists: open referrals, escalations and emergencies first", status: "built" },
      { text: "Referral closes as COMPLETED or NOT_COMPLETED, with a reason (no transport, fog, cost, refused)", status: "built" },
      { text: "Homes that need blankets, warm clothes or safer heating, listed and counted", status: "built" },
      { text: "Block counts: verified and unreached", status: "planned" },
      { text: "Map of the block and ASHA workload view", status: "planned" },
    ],
    runsOn: ["Step Functions · 48 h wait", "referralsFn · DynamoDB"],
    passes: "Unreached homes and open cases return on tomorrow's list.",
  },
]

/* ------------------------------------------------------------------ features */

export interface Feature {
  id: string
  icon: LucideIcon
  title: string
  text: string
  status: Status
  details: Item[]
}

export const FEATURES: Feature[] = [
  {
    id: "weather",
    icon: CloudSnow,
    title: "The evening forecast",
    text: "At 6 PM Kavach reads tomorrow's low for the village. At 10 °C or colder, it makes a list.",
    status: "built",
    details: [
      { text: "Runs by itself every evening at 6 PM", status: "built" },
      { text: "10 °C or colder counts as a cold night", status: "built" },
      { text: "Every list shows where its forecast came from, and when", status: "built" },
      { text: "A pretend forecast for demos, labelled as one", status: "built" },
      { text: "Wind, humidity and feels-like temperature", status: "planned" },
    ],
  },
  {
    id: "household",
    icon: House,
    title: "Who lives where",
    text: "The household register holds who lives in each home and how exposed they are to the cold.",
    status: "built",
    details: [
      { text: "Age group of each person", status: "built" },
      { text: "Shelter, bedding, heating, exposure and caregiver for each home", status: "built" },
      { text: "A winter-readiness check at the visit", status: "built" },
      { text: "A form to add new households", status: "planned" },
    ],
  },
  {
    id: "risk",
    icon: Gauge,
    title: "A score that explains itself",
    text: "Every home on the list comes with its reasons in plain words. The rules sit in a file anyone can read.",
    status: "built",
    details: [
      { text: "Cold, vulnerability, health now and uncertainty, each scored apart", status: "built" },
      { text: "Plain-word reasons for every home", status: "built" },
      { text: "Not knowing about a home raises its place, never lowers it", status: "built" },
      { text: "All the limits in one file, ready for review", status: "built" },
    ],
  },
  {
    id: "watchlist",
    icon: ClipboardList,
    title: "The watch list",
    text: "Urgent cases come first. After them, the most vulnerable homes she can reach in the time she has.",
    status: "built",
    details: [
      { text: "Urgent cases always stay on; the rest fill her time", status: "built" },
      { text: "Every home is marked not seen, seen or couldn't reach", status: "built" },
      { text: "A home she couldn't reach comes back next time, never marked safe", status: "built" },
      { text: "Homes beyond her time are shown as not covered", status: "built" },
    ],
  },
  {
    id: "field",
    icon: Smartphone,
    title: "An app for the ASHA",
    text: "Hindi first, three screens, and big buttons she can read outdoors.",
    status: "built",
    details: [
      { text: "Tonight's list, with the reasons", status: "built" },
      { text: "The visit: breath count, danger signs, triage", status: "built" },
      { text: "The result, with the health officer's reply", status: "built" },
      { text: "Installs on the phone and works offline", status: "built" },
    ],
  },
  {
    id: "camera",
    icon: Camera,
    title: "Camera breath count",
    text: "Counts breaths in 60 seconds. If the reading isn't good enough, it says why and asks for another try.",
    status: "built",
    details: [
      { text: "Asks for consent before the camera opens", status: "built" },
      { text: "Sends motion numbers, never video", status: "built" },
      { text: "Counts two ways and checks that they agree", status: "built" },
      { text: "A hand count after failed tries, or to confirm a count that would raise the triage", status: "built" },
    ],
  },
  {
    id: "triage",
    icon: TriangleAlert,
    title: "Danger signs",
    text: "A checklist for each age group, from published guidelines. Any danger sign means at least RED, whatever the breath count says.",
    status: "built",
    details: [
      { text: "Checklists for young infants, children and elders", status: "built" },
      { text: "EMERGENCY, RED, YELLOW or GREEN, each with a colour, an icon and a word", status: "built" },
      { text: "The same rules on the phone and in the cloud", status: "built" },
      { text: "An emergency sign opens emergency mode at once", status: "built" },
    ],
  },
  {
    id: "support",
    icon: HeartHandshake,
    title: "Blankets and safer heating",
    text: "At the visit, the ASHA records which homes need blankets, warm clothes or safer heating. The block view lists them, so they can be passed to whoever can help.",
    status: "built",
    details: [
      { text: "“Support needed” recorded at the visit", status: "built" },
      { text: "A safe-heating question, with a warning about fires in closed rooms", status: "built" },
      { text: "Requests listed and counted on the block view, by house code", status: "built" },
      { text: "One shared list for panchayat and NGO partners", status: "planned" },
    ],
  },
  {
    id: "referral",
    icon: MessageCircle,
    title: "A health officer decides",
    text: "RED and YELLOW cases reach the community health officer (CHO) on WhatsApp. One tap chooses the care.",
    status: "built",
    details: [
      { text: "Bring to the centre today, care at home, or send to a doctor", status: "built" },
      { text: "The reply goes straight to the ASHA's phone", status: "built" },
      { text: "No answer in time? The block officer is alerted", status: "built" },
      { text: "Emergencies alert both of them", status: "built" },
    ],
  },
  {
    id: "followup",
    icon: CalendarCheck,
    title: "Checking back",
    text: "Two days after a referral, the ASHA is reminded to recheck. Two hours after an emergency, she's asked if they reached hospital.",
    status: "built",
    details: [
      { text: "A reminder to recheck after 48 hours", status: "built" },
      { text: "“Reached hospital?” two hours after an emergency", status: "built" },
      { text: "Whether care was received, and why if it wasn't", status: "built" },
      { text: "Open cases stay on the block view", status: "built" },
    ],
  },
  {
    id: "offline",
    icon: CloudOff,
    title: "Works without signal",
    text: "The phone works out the triage by itself. Visits are saved first and sent when the signal returns.",
    status: "built",
    details: [
      { text: "The same triage rules offline and online", status: "built" },
      { text: "Saved visits send themselves, and only once", status: "built" },
      { text: "The emergency screen works without signal", status: "built" },
      { text: "SMS and voice-call access", status: "planned" },
    ],
  },
  {
    id: "block",
    icon: LayoutDashboard,
    title: "The block view",
    text: "The CHO and block officer see open referrals, escalations and emergencies, most urgent first.",
    status: "built",
    details: [
      { text: "Referral and emergency lists, most urgent first", status: "built" },
      { text: "Homes that need blankets or safer heating", status: "built" },
      { text: "Counts of homes seen and not reached", status: "planned" },
      { text: "A map of the block and each ASHA's workload", status: "planned" },
      { text: "A login for each role", status: "planned" },
    ],
  },
]

/* ------------------------------------------------------------------ breath count */

export const BREATH_STEPS = [
  { title: "Ask first", text: "The camera opens only after the family agrees." },
  { title: "Tap the tummy", text: "Kavach watches that spot, and a still patch of background beside it." },
  { title: "Hold for 60 seconds", text: "The phone sends movement numbers, never video." },
  { title: "Check the reading", text: "Two methods count the breaths. If they don't agree, she tries again." },
]

/** Behind "How the check works". */
export const BREATH_CHECKS = [
  "The background's movement is taken away from the tummy's, which evens out small hand movements.",
  "Two methods count the breaths on AWS Lambda. One finds the main rhythm (FFT), the other counts the peaks.",
  "Both counts must agree, both halves of the minute must match, and the background must be still.",
  "If a check fails, she's told what to fix. After two failed tries, she counts by hand.",
]

/** Child 1–5 years: the WHO fast-breathing cut-off used by SAANS and F-IMNCI. */
export const CHILD_FAST_BPM = 40
export const CHILD_DANGER_SIGNS = ["Chest indrawing", "Very drowsy (lethargic)", "Not able to drink or breastfeed"]

/* ------------------------------------------------------------------ workflow */

export interface WorkflowStep {
  n: string
  title: string
  text: string
  story: string
  note?: string
}

export const STORY_HOME = { code: "H-12", name: "Ramdeen" }

export const WORKFLOW: WorkflowStep[] = [
  {
    n: "1",
    title: "Check the forecast",
    text: "At 6 PM, Kavach looks up tomorrow's low for the village.",
    story: "It will be 5 °C. That's a cold night, so everyone's risk points count 1.3 times.",
  },
  {
    n: "2",
    title: "See who's at risk",
    text: "The register shows who lives in each home and what the home is like.",
    story: "Ramdeen is over 75, lives alone and has no warm bedding. Nobody has seen him for 9 days.",
  },
  {
    n: "3",
    title: "Put homes in order",
    text: "Each home gets its place on the list, and the reasons for it.",
    story: "He scores 12.7, which puts him second tonight. Only an urgent case comes before him.",
  },
  {
    n: "4",
    title: "Send the list",
    text: "The ASHA gets the list on WhatsApp.",
    story: "Meena, his ASHA, gets it at 6 PM with his first name and house code. The reasons are in the app.",
  },
  {
    n: "5",
    title: "Visit",
    text: "She checks for danger signs and counts breaths.",
    story: "The camera counts 26 breaths a minute, under the limit of 30 for elders. But he's shivering and confused. Those are two danger signs, so the result is RED.",
  },
  {
    n: "6",
    title: "Get a decision",
    text: "The community health officer (CHO) chooses the care.",
    story: "His case reaches the CHO on WhatsApp. She taps “आज लाएँ” (bring today), and the advice goes to Meena's phone.",
  },
  {
    n: "7",
    title: "Check back",
    text: "Two days later, the ASHA is reminded to visit again.",
    story: "After 48 hours, Kavach reminds Meena to recheck him. His case is still listed on the block view.",
    note: "At that visit she records whether he got care, or why not, and the case closes.",
  },
]

/* ------------------------------------------------------------------ stakeholders */

export interface Stakeholder {
  id: "asha" | "cho" | "block"
  icon: LucideIcon
  role: string
  focus: string
  where: string
  does: string[]
  sees: string
  link: { href: string; label: string }
}

export const STAKEHOLDERS: Stakeholder[] = [
  {
    id: "asha",
    icon: Smartphone,
    role: "ASHA worker",
    focus: "Field operations",
    where: "Kavach app on her phone + WhatsApp",
    does: [
      "Gets the cold-night watch list",
      "Visits priority homes first",
      "Counts breaths with the camera, or by hand",
      "Ticks danger signs and sees the triage",
      "Marks homes she couldn't reach",
      "Hears the CHO's reply and records follow-ups",
      "Starts an emergency",
    ],
    sees: "Her own homes and the people in them.",
    link: { href: "/", label: "Open the ASHA app (demo)" },
  },
  {
    id: "cho",
    icon: Stethoscope,
    role: "Community health officer",
    focus: "Referral coordination",
    where: "WhatsApp + block view",
    does: [
      "Receives RED and YELLOW cases on WhatsApp",
      "Reviews the count, method and danger signs",
      "Chooses the pathway with one tap",
      "Answers late cases from the block view",
      "Sees unreached homes in her area",
    ],
    sees: "Case cards with first name, household code, triage and count.",
    link: { href: "/cho/", label: "Open the block view (demo)" },
  },
  {
    id: "block",
    icon: LayoutDashboard,
    role: "Block officer",
    focus: "Oversight and escalation",
    where: "WhatsApp + block view",
    does: [
      "Gets escalations when a CHO doesn't answer in time",
      "Gets emergency alerts at once",
      "Sees unverified and unreachable homes",
      "Tracks open referrals and emergencies",
      "Spots where to step in",
    ],
    sees: "Lists across the block, with the homes that need support; the other counts are planned.",
    link: { href: "/cho/", label: "Open the block view (demo)" },
  },
]

export const ACCESS_NOTE = {
  title: "Access, honestly",
  text: "The demo has no login and holds synthetic data only. Separate sign-in for ASHA, CHO and block roles is planned. What each person receives is already kept small: WhatsApp messages carry a first name, a household code, the triage and the breath count, and a CHO's tap only counts on referrals sent to that CHO.",
}

/* ------------------------------------------------------------------ differentiators */

export interface Differentiator {
  icon: LucideIcon
  title: string
  text: string
}

export const DIFFERENTIATORS: Differentiator[] = [
  { icon: House, title: "Household-level risk, found early", text: "Starts from the register, not from who walks into a clinic." },
  { icon: CloudSnow, title: "Weather-aware priority", text: "The colder the night, the more each home's vulnerability counts." },
  { icon: Users, title: "Built around the ASHA", text: "Her phone, her language, her walking time." },
  { icon: ScanLine, title: "Camera-assisted breath count", text: "A counting aid with a quality gate that refuses rather than guesses." },
  { icon: FileCheck, title: "Explainable recommendations", text: "Every home and every triage comes with its reasons." },
  { icon: HeartHandshake, title: "Support needs on record", text: "Blanket and heating needs are recorded at the visit and listed for the block." },
  { icon: Route, title: "Care checked, not just sent", text: "A 48-hour recheck for every referral, and a “reached hospital?” check after every emergency." },
  { icon: Activity, title: "Nothing goes quiet", text: "Unreached homes and unanswered cases stay visible to the block." },
]

export const COMPARE = {
  them: {
    title: "Consultation services",
    text: "Teleconsultation, such as India's eSanjeevani, connects a patient with a doctor once care is sought. CHOs already use it.",
  },
  us: {
    title: "Kavach",
    text: "Works one step earlier and one step later: deciding which homes to check before a cold night, and following each case with a recheck. It hands off to existing services and records the CHO's decision.",
  },
  phases: [
    { label: "Before", text: "Forecast, risk, watch list", kavach: true },
    { label: "At the door", text: "Visit, breath count, danger signs", kavach: true },
    { label: "Care", text: "Health centre, doctor, teleconsultation", kavach: false },
    { label: "After", text: "A recheck 48 hours later", kavach: true },
  ],
}

/* ------------------------------------------------------------------ safety */

export interface Principle {
  icon: LucideIcon
  title: string
  text: string
}

export const PRINCIPLES: Principle[] = [
  { icon: UserCheck, title: "Consent first", text: "The camera opens only after the family agrees." },
  { icon: EyeOff, title: "Video stays on the phone", text: "Only motion numbers are sent for counting." },
  { icon: Stethoscope, title: "Screening, not diagnosis", text: "It helps count breaths and runs a checklist of signs. It never names an illness." },
  { icon: TriangleAlert, title: "Danger signs win", text: "Any danger sign means at least RED, whatever the count." },
  { icon: Users, title: "People make the call", text: "The ASHA ticks the signs, a hand count confirms the camera, and the CHO chooses the care." },
  { icon: FileCheck, title: "Always a reason", text: "Every home on the list and every triage says why." },
  { icon: SlidersHorizontal, title: "Rules you can check", text: "The limits sit in one file and cite SAANS, F-\u2060IMNCI, the DGHS cold-wave advisory and NICE CRB-65." },
  { icon: Lock, title: "Little is shared", text: "WhatsApp messages use a first name and a house code. Phone numbers and the data the app sends are never logged." },
  { icon: CloudSnow, title: "Honest about the weather", text: "Every list shows where its forecast came from and how old it is. Old or missing data is labelled." },
  { icon: CloudOff, title: "Nothing lost offline", text: "A visit is saved on the phone first, then sent once, however many tries it takes." },
  { icon: Ambulance, title: "Ambulance first", text: "In an emergency, the app's first job is getting the ambulance called." },
  { icon: PhoneOff, title: "The demo never calls 108", text: "In demo mode the call buttons never ring an emergency number, and the DEMO banner stays on screen." },
]

export const NOT_LIST = [
  { title: "A diagnosis", text: "Its rules come from published guidelines. No clinician has reviewed them yet." },
  { title: "A telemedicine service", text: "When a doctor is needed, the CHO arranges it. Kavach keeps the record." },
  { title: "A replacement for 108", text: "In an emergency, it gets the ambulance called first." },
  { title: "A delivery service", text: "It will record which homes need blankets. Partners will deliver them." },
]

/* ------------------------------------------------------------------ impact and roadmap */

export const IMPACT = [
  { icon: EyeOff, text: "Vulnerable homes identified before the cold night, not after" },
  { icon: Route, text: "Frontline visits ordered by risk and walking time" },
  { icon: Gauge, text: "Less time spent working out who to check" },
  { icon: BellRing, text: "Homes that stay unreached are visible, not forgotten" },
  { icon: CalendarCheck, text: "Referrals followed until care is confirmed" },
  { icon: HeartHandshake, text: "Support needs recorded where partners can see them" },
  { icon: LayoutDashboard, text: "A clearer picture for the block every morning" },
]

export interface Phase {
  n: string
  title: string
  text: string
  tag: string
  status: Status
  items: Item[]
}

export const ROADMAP: Phase[] = [
  {
    n: "Phase 1",
    title: "Winter health intelligence",
    text: "Winter risk, household monitoring, ASHA workflows and referral coordination.",
    tag: "This build",
    status: "built",
    items: [
      { text: "Cold-night watch list and statuses", status: "built" },
      { text: "Camera breath count and triage", status: "built" },
      { text: "WhatsApp referral loop with escalation", status: "built" },
      { text: "Winter-readiness check and support needed", status: "built" },
      { text: "Block counts of homes seen and not reached", status: "planned" },
    ],
  },
  {
    n: "Phase 2",
    title: "Year-round community health",
    text: "Extend the risk engine to other seasonal environmental health risks.",
    tag: "Roadmap",
    status: "planned",
    items: [
      { text: "Login and roles for ASHA, CHO and block", status: "planned" },
      { text: "Block map and ASHA workload", status: "planned" },
      { text: "SMS and voice-call access", status: "planned" },
      { text: "Shared support list for partners", status: "planned" },
    ],
  },
  {
    n: "Phase 3",
    title: "Climate-responsive public health",
    text: "Heatwaves, floods and other climate-related public-health challenges.",
    tag: "Roadmap",
    status: "planned",
    items: [
      { text: "Heatwave module on the same risk engine", status: "planned" },
      { text: "Flood and displacement alerts", status: "planned" },
      { text: "IMD warning integration", status: "planned" },
    ],
  },
]

export const AWS_SERVICES = [
  "Amplify Hosting",
  "API Gateway",
  "Lambda",
  "Step Functions",
  "DynamoDB",
  "EventBridge Scheduler",
  "Parameter Store",
]

export const SCALE_POINTS = [
  { icon: Scale, title: "Serverless", text: "Lambda, Step Functions and DynamoDB scale with use and cost little when idle." },
  { icon: SlidersHorizontal, title: "Rules as data", text: "A new season or a new risk is a new rules file, reviewed by clinicians." },
  { icon: MessageCircle, title: "Zero install for officers", text: "CHOs and block officers work from WhatsApp." },
]
