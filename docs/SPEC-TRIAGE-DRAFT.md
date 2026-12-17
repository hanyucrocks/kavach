# Draft: SPEC §3 triage rules from published guidelines

**Status:** drafted by A on Thu 17 Dec, for B to agree. None of this is in SPEC yet. Once B agrees, a single `spec:` commit applies it to `docs/SPEC.md` and `frontend/src/lib/api-types.ts`, and this file is deleted. Background: [PLAN-CHANGES row 13](PLAN-CHANGES.md).

The plan wanted a doctor mentor to sign off the triage rules, but we have no doctor. Instead, each rule below cites a published guideline. The app and writeup must say "Rules from MoHFW's SAANS 2025 and F-IMNCI 2023, a state cold-wave advisory and NICE pneumonia guidance; not reviewed by a clinician." They must never say "reviewed by a doctor".

## What changes for B

1. **Safety fix: a baby under 2 months with fast breathing becomes RED, not YELLOW.** SAANS sends a young infant breathing 60 or more a minute urgently to hospital even when there is no other sign. The current SPEC would make that baby YELLOW.
2. **Three danger-sign checklists instead of two:** young infant, child, elder. Each sign has a fixed id for `Visits.dangerSigns[]`, so the app and visitsFn always reach the same triage.
3. **Two new count rules:** a child breathing over 70 a minute is RED, and an elder breathing 30 or more a minute is fast for age.
4. **`ageGroup` is settled** (SPEC §6 item 2) as `lt2m`, `2to12m`, `1to5y`, `60to74y`, `75plus`. These are the five age bands the watch-list score uses (plan §7, p.8), so watchlistFn needs no separate age field. measureFn already uses the first three.
5. **YELLOW wording.** SAANS refers fast-breathing children to the health facility, so "CHO will review today" becomes "Go to the health centre today. The CHO has the case." See open point 1.

The only shape change is `AgeGroup` in `api-types.ts`, which becomes a union instead of `string`.

## Sources

| Key | Document | Used for |
|---|---|---|
| SAANS | NCDC / MoHFW, *SAANS 2025 Guidance Note for Childhood Pneumonia Management*, annexure: the charts for ASHA home visits (plan ref [2]). [PDF](https://ncdc.mohfw.gov.in/uploads/pdf/SAANS%202025%20Guidance%20Note.pdf) | Child and young-infant danger signs, fast-breathing cut-offs, referral |
| F-IMNCI | MoHFW Child Health Division, *F-IMNCI Chart Booklet 2023*: Chart 2.1 (triage, p.9), Charts 3.1–3.2 (cough or difficult breathing, pp.13–14). [PDF](https://nhm.gov.in/images/pdf/programmes/child-health/guidelines/Revised-F-IMNCI-Modules-2023/FIMNCI-Chart-Booklet-2023.pdf) | Emergency signs (India's version of WHO's ETAT, its emergency triage guideline for sick children), stridor, the over-70 rule, the 2-day follow-up |
| DGHS | Delhi DGHS, *Protect yourself from cold wave* (plan ref [10]). [PDF](https://dgehs.delhi.gov.in/sites/default/files/DGHS/circulars-orders/phii.pdf) | Elder hypothermia signs; severe hypothermia as an emergency |
| CRB-65 | NICE CG191, *Pneumonia in adults*, which recommends the CRB-65 score in primary care. Its breathing criterion is 30 or more a minute. [NICE](https://www.nice.org.uk/guidance/CG191/chapter/recommendations), [MDCalc](https://www.mdcalc.com/calc/10604/crb-65-score-pneumonia-severity-crb-65) | The elder fast-breathing threshold |

The SAANS, F-IMNCI and DGHS rules were checked against the text of those PDFs. The NICE site blocks automated reading, so the CRB-65 definition comes from MDCalc and AAFP summaries.

---

## Proposed SPEC text

This replaces SPEC §3.1 and §3.2 and the sentence above them. §3.3 (quality gate) keeps its number.

> Kavach is a counting aid for the WHO fast-breathing method plus a checklist, not a diagnosis. Every rule below cites a published guideline (SAANS 2025, F-IMNCI 2023, the Delhi DGHS cold-wave advisory, NICE CRB-65). No clinician has reviewed them.
>
> Kavach covers children under 5 and elders aged 60 and over. Nobody else has an age group.

### 3.1 Fast-breathing thresholds

| `ageGroup` | Who | Fast breathing (breaths/min) | Source |
|---|---|---|---|
| `lt2m` | Young infant, under 2 months | 60 or more | SAANS; F-IMNCI Chart 3.1 |
| `2to12m` | Child, 2 to 12 months | 50 or more | SAANS; F-IMNCI Chart 3.1 |
| `1to5y` | Child, 1 to 5 years | 40 or more | SAANS; F-IMNCI Chart 3.1 |
| `60to74y`, `75plus` | Elder, 60 and over | 30 or more | CRB-65. Its breathing criterion applies to any adult. |

measureFn sets `fastForAge` from this table.

### 3.2 Triage levels

| Triage | Rule | What the ASHA hears | What happens next | Source |
|---|---|---|---|---|
| **EMERGENCY** | Any emergency sign, or the EMERGENCY button | Call the ambulance now; first aid | Full-screen emergency mode; CHO and block officer alerted at once | F-IMNCI Chart 2.1; DGHS |
| **RED** | Any danger sign for the age group; **or** `lt2m` with fast breathing; **or** a child (`lt2m`, `2to12m`, `1to5y`) over 70/min | Go to the health centre now; route shown | Case card saved; ReferralFlow starts | SAANS "severe pneumonia or very severe disease" and "possible serious bacterial infection"; F-IMNCI Chart 3.2 (over 70); DGHS |
| **YELLOW** | Fast breathing for age, no danger sign (`2to12m`, `1to5y`, `60to74y`, `75plus`) | Go to the health centre today. The CHO has the case. | Case card saved; ReferralFlow starts | SAANS "pneumonia"; CRB-65 |
| **GREEN** | Normal count, no danger sign | Home-care advice; come back if worse, or in 5 days if not better | Hindi advice played; visit saved | SAANS "no pneumonia: cough or cold"; F-IMNCI Chart 3.2 |

- **Order:** check from the top; the first match wins (EMERGENCY, then RED, then YELLOW, then GREEN).
- **Danger signs override the count.** Any danger sign makes the case at least RED, whatever the breath count.
- **Where:** in visitsFn, mirrored in the app so triage works offline. Both use the ids below.
- **Follow-up:** the 48 h follow-up matches F-IMNCI's "Follow-up in 2 days" for pneumonia (Chart 3.2).

#### Emergency signs, any age → EMERGENCY

| id | Sign | Source |
|---|---|---|
| `not_breathing` | Not breathing, gasping, or airway blocked | F-IMNCI 2.1 |
| `struggling` | Struggling to breathe | F-IMNCI 2.1 "severe respiratory distress" |
| `blue_lips` | Blue lips or tongue | F-IMNCI 2.1 "central cyanosis"; SAANS "bluish discoloration of lips/hands" |
| `cannot_wake` | Cannot be woken | F-IMNCI 2.1 "coma" |
| `fitting_now` | Fitting now | F-IMNCI 2.1 "convulsing (now)" |
| `cold_unresponsive` | Very cold and unresponsive, or no pulse or breathing can be felt | DGHS: severe hypothermia "may be unconscious and may not seem to have a pulse or breathing … get emergency assistance immediately" |

F-IMNCI's triage chart is written for children. The first five signs are applied to elders too.

#### Danger signs, young infant (`lt2m`) → RED

SAANS "possible serious bacterial infection": refer urgently to hospital.

| id | Sign | Hindi (draft) |
|---|---|---|
| `cannot_feed` | Not able to feed | दूध नहीं पी पा रहा |
| `convulsions` | Convulsions in this illness | दौरे / झटके |
| `severe_indrawing` | Severe chest indrawing | छाती बहुत ज़्यादा अंदर धँसना |
| `hot_to_touch` | Hot to touch (37.5 °C or more under the arm) | छूने पर गरम |
| `cold_to_touch` | Cold to touch (below 35.5 °C under the arm) | छूने पर ठंडा |
| `moves_only_stimulated` | Moves only when stimulated, or not at all | छूने पर ही हिलता है, या बिल्कुल नहीं |

#### Danger signs, child (`2to12m`, `1to5y`) → RED

SAANS general danger signs and chest indrawing ("severe pneumonia or very severe disease": refer urgently). Stridor comes from F-IMNCI Chart 3.2.

| id | Sign | Hindi (draft) | |
|---|---|---|---|
| `cannot_drink` | Not able to drink or breastfeed | पी नहीं पा रहा / स्तनपान नहीं कर पा रहा | in the app now |
| `vomits_everything` | Vomits everything | सब कुछ उल्टी कर देता है | new |
| `convulsions` | Convulsions in this illness | दौरे / झटके | in the app now |
| `lethargic` | Very drowsy (lethargic) | बहुत सुस्त | in the app now |
| `grunting` | Grunting or groaning with each breath | साँस के साथ घुरघुराहट या कराहना | new |
| `chest_indrawing` | Chest indrawing | छाती अंदर धँसना | in the app now |
| `stridor` | Harsh sound when breathing in, while calm (stridor) | शांत होने पर भी साँस लेते समय कर्कश आवाज़ | new |

The two sources disagree on chest indrawing. F-IMNCI, a hospital protocol, counts plain chest indrawing as non-severe pneumonia. SAANS, the protocol for home visits, refers it urgently. Kavach follows SAANS.

#### Danger signs, elder (`60to74y`, `75plus`) → RED

DGHS hypothermia signs in adults ("Hypothermia is a medical emergency").

| id | Sign | Hindi (draft) | |
|---|---|---|---|
| `shivering` | Shivering | कंपकंपी | in the app now |
| `confusion` | Confusion | उलझन | in the app now |
| `slurred_speech` | Slurred speech | लड़खड़ाती बोली | in the app now |
| `drowsy` | Drowsiness | सुस्ती | in the app now |
| `memory_loss` | Memory loss | याददाश्त खोना | new |
| `fumbling_hands` | Fumbling hands | हाथों से चीज़ें ठीक से न पकड़ पाना | new |
| `exhausted` | Exhaustion, feeling very tired | बहुत ज़्यादा थकान | new; see open point 2 |

The Hindi for the new signs is a draft, for A to check before Saturday's UI copy check.

---

## Other SPEC edits in the same commit

- **§1 `POST /measure`:** replace "`ageGroup`: values **TBD**" with "`ageGroup`: `lt2m` | `2to12m` | `1to5y` | `60to74y` | `75plus` (§3.1)".
- **`api-types.ts`:** `export type AgeGroup = "lt2m" | "2to12m" | "1to5y" | "60to74y" | "75plus"`.
- **§5, SLA row:** replace "(examples; agree with the mentor)" with "(the team's choice: no guideline sets a reply time for the CHO)". The values stay 2 h and 12 h.
- **§6:** close item 2 (ageGroup), item 4 (elder threshold) and item 9 (SLA hours).

## Open points for B

1. **YELLOW wording.** SAANS refers a fast-breathing child to the health facility, not only to a review, so the draft changes YELLOW's text to "Go to the health centre today". This changes a string on the result screen.
2. **`exhausted`.** The advisory lists it as a hypothermia sign. Many elders are tired, though, so it could push a lot of them to RED. The draft keeps it to follow the source. If too many elders turn RED in Saturday's bug bash, drop it.
3. **A child over 70/min is RED, not EMERGENCY.** F-IMNCI counts very fast breathing (over 70) as severe respiratory distress, which its triage chart treats as an emergency sign. The draft makes it RED so that a camera count alone never opens emergency mode. If the child is visibly struggling, the ASHA ticks `struggling` and the case becomes EMERGENCY.

## Not covered, and why

- **Oxygen saturation below 90%** (SAANS, F-IMNCI): needs a pulse oximeter, and the app has no input for one.
- **Shock and severe dehydration** (F-IMNCI 2.1): these need facility checks (capillary refill, pulse) and are outside a breathing-and-cold app.
- **Cough for more than 14 days, refer for TB assessment** (SAANS): could become one more checkbox later.
- **Medicines.** SAANS has the ASHA give a first dose of amoxicillin, but Kavach gives no medicine advice: it is a counting aid, not a diagnosis.

## After B agrees

- **A and B together:** one `spec:` commit with the text above.
- **A:** add `"60to74y": 30, "75plus": 30` to `FAST_BPM` in `backend/functions/measure/breath.py`.
- **B:**
  - change the danger-sign lists in `Measure.tsx` to the three groups and ids above;
  - update the triage function in visitsFn and its offline mirror with the two count rules;
  - change the YELLOW text.
