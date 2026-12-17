# WhatsApp templates: final Hindi text

- **Drafted by:** A, Thu 17 Dec.
- **Submitted by:** B, in Meta's template manager.
- **Based on:** plan §10 (p.13) and SPEC §4.

What changed from the plan's draft, and why, is listed [at the end](#what-changed-from-the-plans-draft). Changes to SPEC §4 wait for B's OK.

**Settings for all six templates:**

| Setting | Value |
|---|---|
| Category | Utility |
| Language | Hindi (`hi`) |
| Header | None |

Copy each body exactly as written, line breaks included.

---

## 1. `kavach_watchlist`: to the ASHA at 6 PM on cold nights

```
आज रात तापमान {{1}}°C तक गिरने का अनुमान है।
कल सुबह सबसे पहले इन घरों में जाएँ: {{2}}
हर घर का कारण और रास्ता ऐप में देखें: {{3}}
यह सूची मौसम और पिछली जाँच के आधार पर बनी है।
```

There are no buttons.

| Variable | Meaning | Sample for Meta |
|---|---|---|
| `{{1}}` | Lowest temperature forecast tonight | `5` |
| `{{2}}` | The homes in visiting order, on one line | `1. सुनीता का शिशु (D-01), 2. रामदीन (D-02), 3. कमला देवी (D-03)` |
| `{{3}}` | Link to the app | `https://main.example.amplifyapp.com` |

## 2. `kavach_case_alert`: to the CHO, with 3 buttons

```
नया केस (आशा की जाँच से):
{{1}}, उम्र {{2}}
साँस: {{3}}/मिनट
स्थिति: {{4}}
आशा: {{5}}
कृपया नीचे दिए किसी एक बटन से सलाह भेजें।
```

Footer: `साँस गिनने में मदद, यह निदान नहीं है`

These are quick-reply buttons. Each payload is set at send time, in the SPEC §4 format `{referralId}:{BRING|HOME|ESC}`.

| Button | Payload suffix |
|---|---|
| `आज लाएँ` | `BRING` |
| `घर पर देखभाल` | `HOME` |
| `डॉक्टर को भेजें` | `ESC` |

| Variable | Meaning | Sample |
|---|---|---|
| `{{1}}` | First name and household code | `सुनीता का शिशु (D-01)` |
| `{{2}}` | Age | `6 हफ़्ते` |
| `{{3}}` | Breaths per minute | `58` |
| `{{4}}` | Triage: icon, Hindi word, English word | `🔴 गंभीर (RED)` |
| `{{5}}` | The ASHA's first name and village | `मीना, रामपुर` |

## 3. `kavach_cho_reply`: to the ASHA, once the CHO answers

```
CHO का जवाब आ गया है।
{{1}} के लिए सलाह: {{2}}
पूरी जानकारी ऐप में देखें।
```

There are no buttons. When the ASHA's 24-hour window is open, the Hindi audio clip goes as a free-form message instead (§10).

| Variable | Meaning | Sample |
|---|---|---|
| `{{1}}` | First name and household code | `सुनीता का शिशु (D-01)` |
| `{{2}}` | The advice for the button the CHO tapped | `आज ही उप-स्वास्थ्य केंद्र लाएँ।` |

The advice text sent in `{{2}}` depends on the CHO's choice:

| Choice | Advice sent |
|---|---|
| BRING | `आज ही उप-स्वास्थ्य केंद्र लाएँ।` |
| HOME | `घर पर देखभाल करें, 48 घंटे बाद फिर से जाँच होगी।` |
| ESC | `केस डॉक्टर को भेजा गया है, उनके जवाब का इंतज़ार करें।` |

The last one is A's suggestion, so check it.

## 4. `kavach_followup`: to the ASHA, 48 hours later

```
आज {{1}} का फ़ॉलो-अप है।
घर जाकर साँस दोबारा गिनें और ऐप में दर्ज करें।
```

There are no buttons.

| Variable | Meaning | Sample |
|---|---|---|
| `{{1}}` | First name and household code | `सुनीता का शिशु (D-01)` |

## 5. `kavach_emergency`: to the CHO and block officer

```
🚨 आपातकाल: {{1}}
लक्षण: {{2}}
आशा ने {{3}} बजे {{4}} पर कॉल किया।
लोकेशन: {{5}}
कृपया तुरंत ध्यान दें।
```

There are no buttons.

| Variable | Meaning | Sample |
|---|---|---|
| `{{1}}` | First name and household code | `रामदीन (D-02)` |
| `{{2}}` | The emergency signs that were ticked | `बेहोश, होंठ नीले` |
| `{{3}}` | Time of the call, IST | `07:42` |
| `{{4}}` | Number dialled: `108`, `102`, `104` or `112`. In demo mode, the dummy number | `108` |
| `{{5}}` | Map link for the location pin | `https://maps.google.com/?q=26.85,80.95` |

## 6. `kavach_sla_escalation`: to the block officer when the CHO misses the SLA

This template is new: PLAN-CHANGES row 2.

```
समय पर जवाब नहीं मिला।
{{1}} का केस ({{2}}, साँस {{3}}/मिनट) CHO को भेजा गया था, पर {{4}} में जवाब नहीं आया।
आशा: {{5}}
कृपया आज ही देखें।
```

There are no buttons.

| Variable | Meaning | Sample |
|---|---|---|
| `{{1}}` | First name and household code | `सुनीता का शिशु (D-01)` |
| `{{2}}` | Triage | `🔴 गंभीर (RED)` |
| `{{3}}` | Breaths per minute | `58` |
| `{{4}}` | The SLA that was missed. In demo mode, `1 मिनट` | `2 घंटे` |
| `{{5}}` | The ASHA's first name and village | `मीना, रामपुर` |

---

## Sending rules for `send_whatsapp()`

- **Variable values must be single-line.** Meta refuses any value that contains a newline or a tab, or more than 4 spaces in a row. That's why the watch list in `{{2}}` is one comma-separated line.
- **Privacy:** values carry only first name, household code, age, triage, count, the ASHA's first name and village, and times. They never carry phone numbers or full names (CLAUDE.md, §10).
- **Button payloads** are set at send time, one per button, as `{referralId}:BRING`, `:HOME` and `:ESC`.
- **Demo mode:** in emergency `{{4}}`, send the dummy number, never pretend 108 was dialled. In SLA `{{4}}`, send `1 मिनट`.

## What changed from the plan's draft

| Change | Why |
|---|---|
| Devanagari instead of romanized Hindi | It matches the app's UI and the template's `hi` language setting. It's also what ASHAs read in Hindi-medium training material. The plan's romanized text is the fallback if a reviewer objects |
| No body starts or ends on a variable; every body has enough fixed text around its variables | Meta rejects templates with a variable at the start or end, or with too many variables for their length. The plan's case alert, CHO reply, follow-up, emergency and watch list all broke the first rule |
| `kavach_emergency`: the number dialled is now a variable (`{{4}}`), so the location moves to `{{5}}` | The plan's text said "108" always. That's false when the ASHA calls 102, 104 or 112, and false in demo mode, where only the dummy number is dialled |
| Button labels in Hindi: `आज लाएँ`, `घर पर देखभाल`, `डॉक्टर को भेजें` | The plan's "Escalate" is English jargon; "send to doctor" says what happens (ReferralFlow's EscalateToDoctor). The payloads are unchanged |
| Case alert gets the footer "साँस गिनने में मदद, यह निदान नहीं है" | The plan's line "counting aid, not a diagnosis" (§15), shown to the CHO |
| The app is called "ऐप", never by name, in the bodies | The final name is still open (PLAN-CHANGES row 5). A name in the text would mean resubmitting all six templates and waiting for approval again. Template ids keep the `kavach_` prefix, which users never see |
| The household code goes in `{{1}}`, next to the first name | §10 allows first name and household code. The plan's case alert had no code, so the CHO couldn't tell two people with the same first name apart |
