// Every word on the landing page lives here, apart from the components that lay it out.
//
// Status labels say what exists in the code, not what the plan hopes for:
// - built:   in the repo and working in demo mode;
// - next:    being built for the submission. The Fri 23:00 checkpoint was missed, so the P1b items
//            (readiness check, support needed, referral completion, block counts) are planned (v2 §12);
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

export const STATUS_AS_OF = "Sat 19 Dec 2026"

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
  { id: "problem", label: "Problem" },
  { id: "ecosystem", label: "System" },
  { id: "features", label: "Features" },
  { id: "how", label: "How it works" },
  { id: "roles", label: "Who uses it" },
  { id: "command", label: "Block view" },
  { id: "safety", label: "Safety" },
  { id: "roadmap", label: "Roadmap" },
] as const

/* ------------------------------------------------------------------ hero */

export const HERO = {
  eyebrow: "Proactive community health · winter risk coordination",
  title: ["Protecting Communities ", "Before Winter", " Becomes a Health Emergency."],
  sub: "A winter healthcare coordination system that reads the local forecast, identifies vulnerable households and connects frontline health workers with timely action.",
  promises: ["Counting aid, not a diagnosis", "No video leaves the phone", "Demo mode never dials 108"],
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
      { text: "Winter-readiness check at the door, with “support needed” recorded", status: "planned" },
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
      "Two days later the ASHA is reminded to recheck, and the block view shows what is still open. Closing a referral with whether care was received, and a reason if it wasn't, is planned.",
    items: [
      { text: "48-hour follow-up reminder to recheck the person", status: "built" },
      { text: "Two-hour “reached hospital?” check after an emergency", status: "built" },
      { text: "Block view lists: open referrals, escalations and emergencies first", status: "built" },
      { text: "Referral closes as COMPLETED or NOT_COMPLETED, with a reason (no transport, fog, cost, refused)", status: "planned" },
      { text: "Block counts: verified, unreached, support needed", status: "planned" },
      { text: "Map of the block and ASHA workload view", status: "planned" },
    ],
    runsOn: ["Step Functions · 48 h wait", "referralsFn · DynamoDB"],
    passes: "Unreached homes and open cases return on tomorrow's list.",
  },
]

/* ------------------------------------------------------------------ features */

export interface Feature {
  id: string
  letter: string
  icon: LucideIcon
  title: string
  text: string
  status: Status
  details: Item[]
}

export const FEATURES: Feature[] = [
  {
    id: "weather",
    letter: "A",
    icon: CloudSnow,
    title: "Weather monitoring",
    text: "A forecast check every evening decides whether tonight needs a list, and shows where the number came from.",
    status: "built",
    details: [
      { text: "6 PM run on a schedule, every evening", status: "built" },
      { text: "Tomorrow's minimum; 10 °C or colder is a cold night", status: "built" },
      { text: "Source and last-updated time on every list", status: "built" },
      { text: "Simulated forecast in demo mode, labelled", status: "built" },
      { text: "Wind, humidity and feels-like as context", status: "planned" },
    ],
  },
  {
    id: "household",
    letter: "B",
    icon: House,
    title: "Household vulnerability profiling",
    text: "Who lives in each home and how exposed they are, from the household register.",
    status: "built",
    details: [
      { text: "Age group per person", status: "built" },
      { text: "Shelter, bedding, heating, exposure and caregiver per home", status: "built" },
      { text: "Winter-readiness check during the visit", status: "planned" },
      { text: "Registration form for new households", status: "planned" },
    ],
  },
  {
    id: "risk",
    letter: "C",
    icon: Gauge,
    title: "Explainable risk scoring",
    text: "Environment, vulnerability, health now and uncertainty, kept apart. Rules you can read, not a black box, and never a diagnosis.",
    status: "built",
    details: [
      { text: "Four dimensions scored separately", status: "built" },
      { text: "Reasons in plain words for every home", status: "built" },
      { text: "Uncertainty raises priority, never lowers it", status: "built" },
      { text: "Thresholds in one reviewable rules file", status: "built" },
    ],
  },
  {
    id: "watchlist",
    letter: "D",
    icon: ClipboardList,
    title: "Automated winter watch list",
    text: "Acute cases first, then the most vulnerable homes she can reach, sent to her phone before the cold night.",
    status: "built",
    details: [
      { text: "Tier 1 kept in full; the rest fill her time", status: "built" },
      { text: "UNVERIFIED, VERIFIED and UNREACHABLE for every home", status: "built" },
      { text: "Unreached homes carry forward, never marked safe", status: "built" },
      { text: "Homes beyond her time shown as “not covered”", status: "built" },
    ],
  },
  {
    id: "field",
    letter: "E",
    icon: Smartphone,
    title: "ASHA field app",
    text: "A Hindi-first phone app with three screens and large tap targets, readable outdoors.",
    status: "built",
    details: [
      { text: "Today's watch list with reasons", status: "built" },
      { text: "Visit: breath count, danger signs, triage", status: "built" },
      { text: "Result with the CHO's reply", status: "built" },
      { text: "Installable; works offline", status: "built" },
    ],
  },
  {
    id: "camera",
    letter: "F",
    icon: Camera,
    title: "Camera breath count",
    text: "The phone camera counts breaths in 60 seconds. When it isn't sure, it says why and asks for a retry instead of guessing.",
    status: "built",
    details: [
      { text: "Consent before the camera opens", status: "built" },
      { text: "Only motion numbers are sent; no video leaves the phone", status: "built" },
      { text: "Two independent counts and a quality gate in the cloud", status: "built" },
      { text: "Hand count to retry, or to confirm a count that would raise the triage", status: "built" },
    ],
  },
  {
    id: "triage",
    letter: "G",
    icon: TriangleAlert,
    title: "Danger signs and triage",
    text: "Age-specific checklists from published guidelines. Any danger sign means at least RED, whatever the breath count says.",
    status: "built",
    details: [
      { text: "Young-infant, child and elder checklists", status: "built" },
      { text: "EMERGENCY, RED, YELLOW, GREEN, each with colour, icon and word", status: "built" },
      { text: "Same rules on the phone and in the cloud", status: "built" },
      { text: "Emergency signs open emergency mode at once", status: "built" },
    ],
  },
  {
    id: "support",
    letter: "H",
    icon: HeartHandshake,
    title: "Preventive winter support",
    text: "Records which homes need blankets, warm clothes or safer heating. Partners deliver; Kavach keeps the request visible.",
    status: "planned",
    details: [
      { text: "“Support needed” recorded at the visit", status: "planned" },
      { text: "Safe-heating check in the readiness questions", status: "planned" },
      { text: "Support requests counted on the block view", status: "planned" },
      { text: "Shared list for panchayat and NGO partners", status: "planned" },
    ],
  },
  {
    id: "referral",
    letter: "I",
    icon: MessageCircle,
    title: "Referral coordination",
    text: "Case card to the CHO on WhatsApp, one tap to choose the pathway, escalation if no one answers.",
    status: "built",
    details: [
      { text: "Bring to the centre today, home care, or send to a doctor", status: "built" },
      { text: "Reply reaches the ASHA's phone", status: "built" },
      { text: "Time limit, then the block officer is alerted", status: "built" },
      { text: "Emergency path with instant alerts", status: "built" },
    ],
  },
  {
    id: "followup",
    letter: "J",
    icon: CalendarCheck,
    title: "Follow-up tracking",
    text: "A 48-hour recheck for every referral, and a reason recorded whenever care wasn't received.",
    status: "built",
    details: [
      { text: "48-hour follow-up reminder", status: "built" },
      { text: "Two-hour hospital check after an emergency", status: "built" },
      { text: "COMPLETED or NOT_COMPLETED with a reason", status: "planned" },
      { text: "Unresolved cases stay on the block view", status: "built" },
    ],
  },
  {
    id: "offline",
    letter: "K",
    icon: CloudOff,
    title: "Offline-first",
    text: "Triage runs on the phone. Visits are saved first and sent exactly once when the network returns.",
    status: "built",
    details: [
      { text: "Offline triage with the same rules as the server", status: "built" },
      { text: "Send-when-online queue, safe to retry", status: "built" },
      { text: "Emergency screen works without signal", status: "built" },
      { text: "SMS and voice-call access", status: "planned" },
    ],
  },
  {
    id: "block",
    letter: "L",
    icon: LayoutDashboard,
    title: "Block view",
    text: "For the CHO and block officer: open referrals, escalations, emergencies and the homes nobody has reached.",
    status: "built",
    details: [
      { text: "Referral and emergency lists, most urgent first", status: "built" },
      { text: "Counts: verified, unreached, support needed", status: "planned" },
      { text: "Block map and ASHA workload", status: "planned" },
      { text: "Login with separate roles", status: "planned" },
    ],
  },
]

/* ------------------------------------------------------------------ breath count */

export const BREATH_STEPS = [
  { title: "Consent", text: "The ASHA asks first. The camera opens only after the family agrees." },
  { title: "Tap the tummy", text: "She taps the edge of the tummy. The app places a tummy box and a still background box." },
  { title: "60 seconds", text: "Each frame becomes a motion number. Background movement cancels out the hand's shake." },
  { title: "Only numbers leave", text: "About 1,800 numbers per reading are sent. No video leaves the phone." },
  { title: "Two counts", text: "In the cloud the signal is filtered and breaths are counted two independent ways." },
  { title: "Quality gate", text: "The two counts must agree, both halves of the minute must match and the background must be still." },
  { title: "Retry or count by hand", text: "If a check fails she gets a plain instruction instead of a number. After two refusals she counts by hand." },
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

export const STORY_HOME = { code: "H-12", name: "Ramdeen", who: "75+, lives alone" }

export const WORKFLOW: WorkflowStep[] = [
  {
    n: "01",
    title: "Monitor",
    text: "Weather conditions and forecasts are evaluated every evening.",
    story: "6 PM: tomorrow's minimum is forecast at 5 °C. That is a cold night, so the vulnerability points count ×1.3.",
  },
  {
    n: "02",
    title: "Identify",
    text: "Household vulnerability information is combined with environmental conditions.",
    story: "Ramdeen is over 75, lives alone, and the register shows no warm bedding. Nobody has seen him for 9 days.",
  },
  {
    n: "03",
    title: "Prioritise",
    text: "The risk engine identifies households requiring attention and explains why.",
    story: "Score 12.7: age 75+, lives alone, no warm bedding, and “Check: not seen 9 days”. He ranks second on the list.",
  },
  {
    n: "04",
    title: "Assign",
    text: "The ASHA worker receives an actionable, prioritised watch list.",
    story: "Meena, his ASHA, gets the list on WhatsApp at 6 PM, with his first name, household code and reasons. Nothing more.",
  },
  {
    n: "05",
    title: "Screen",
    text: "The ASHA visits, checks danger signs and counts breaths where appropriate.",
    story: "The camera counts 26 breaths a minute, below the elder threshold of 30. But he is shivering and confused: two danger signs, so the triage is RED.",
  },
  {
    n: "06",
    title: "Intervene",
    text: "CHO coordination, a referral or emergency escalation is started.",
    story: "The case reaches the CHO on WhatsApp. She taps “आज लाएँ” (bring today), and Meena gets the advice back on her phone.",
  },
  {
    n: "07",
    title: "Verify",
    text: "A follow-up recheck asks whether care was actually received.",
    story: "48 hours later Meena is reminded to recheck. She records that he reached the health centre, and the case closes as COMPLETED.",
    note: "Recording the outcome at the follow-up visit is planned. The 48-hour reminder is built.",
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
    sees: "Lists across the block; block counts are planned.",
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
  { icon: HeartHandshake, title: "Support needs on record", text: "Planned: blanket and heating needs recorded at the visit, so partners can act." },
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
  { icon: EyeOff, title: "No video leaves the phone", text: "Only motion numbers are sent for counting." },
  { icon: Stethoscope, title: "Screening, not diagnosis", text: "A counting aid for the WHO fast-breathing method, plus a checklist." },
  { icon: TriangleAlert, title: "Danger signs win", text: "Any danger sign means at least RED, whatever the count." },
  { icon: Users, title: "People decide", text: "The ASHA ticks the signs, a hand count confirms the camera, the CHO chooses the care." },
  { icon: FileCheck, title: "Reasons, always", text: "Every list entry and triage says why." },
  { icon: SlidersHorizontal, title: "Reviewable rules", text: "Thresholds live in one file and cite SAANS, F-IMNCI, the DGHS cold-wave advisory and NICE CRB-65." },
  { icon: Lock, title: "Data kept small", text: "First name and household code on WhatsApp. Request bodies and phone numbers are never logged." },
  { icon: CloudSnow, title: "Forecast freshness shown", text: "Source and age on every list; stale or missing data is labelled, never shown as live." },
  { icon: CloudOff, title: "Safe offline sync", text: "Saved on the phone first, sent once, safe to retry." },
  { icon: Ambulance, title: "Call first in an emergency", text: "The app's first job is getting the ambulance called. No model stands in the way." },
  { icon: PhoneOff, title: "Demo never dials 108", text: "In demo mode the call buttons ring a dummy number and a DEMO banner stays on screen." },
]

export const NOT_LIST = [
  { title: "Not a diagnosis", text: "Rules from published guidelines, not yet reviewed by a clinician." },
  { title: "Not new telemedicine", text: "When a doctor is needed the CHO arranges it; Kavach records it." },
  { title: "Not a replacement for 108", text: "In an emergency it gets the ambulance called first." },
  { title: "Not a distributor", text: "It records that a home needs blankets; partners deliver." },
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
      { text: "Readiness check, support needed, block counts", status: "planned" },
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
