# Demo video: shooting script

For both members, Sun 20 Dec. Fourteen clips follow one winter night: the forecast, the list, the cold home, the patient, the care. Every Kavach feature is in it, and every clip carries a small label naming the AWS service behind it. **Target 2:50. The limit is 3:00**, and anything the video doesn't show doesn't count.

- **A films** the ASHA's phone, the block officer's phone and the patient, and records the voice-over in English.
- **B films** the CHO's phone and the laptop, and edits.
- Hindi stays on screen, with English subtitles.

| # | Time | Clip | Who films |
|---|---|---|---|
| 1 | 0:00–0:11 | A cold evening | A |
| 2 | 0:11–0:24 | Why winter | Slide ready |
| 3 | 0:24–0:40 | The 6 PM list | B, A |
| 4 | 0:40–0:58 | Is this home ready for the cold? | A, B |
| 5 | 0:58–1:11 | The camera counts breaths | A + volunteer |
| 6 | 1:11–1:17 | It refuses to guess | A + volunteer |
| 7 | 1:17–1:26 | Confusion in the cold | A |
| 8 | 1:26–1:43 | One tap wakes AWS | B, A |
| 9 | 1:43–1:56 | Nobody is forgotten | A |
| 10 | 1:56–2:04 | Emergency | A, B |
| 11 | 2:04–2:13 | No signal, nobody home | A, B |
| 12 | 2:13–2:21 | Our first test | Slide ready |
| 13 | 2:21–2:42 | It's all live on AWS | B |
| 14 | 2:42–2:50 | The close | B |

## Film in this order

This is the filming order, not the video order. Sunset is 17:17, and at 18:00 a new list replaces tonight's 5 °C one.

- [ ] **14:45–15:30, B alone:** the laptop clips. Clip 3 (the schedule), clip 13 (the AWS screens), clip 14 (the landing page).
- [ ] **14:45–15:30, A:** record the voice-over, one file per clip. These lines replace the earlier script's.
- [ ] **15:30–16:00, A and a volunteer, in daylight:** practise the camera count until it gives a number, and film the cot and the thin blanket for clip 4.
- [ ] **16:00–17:00, both on a call, every screen recording:** one visit to Kaushalya (H-23) covers clips 6, 5, 4, 7 and 8, in that order. Don't leave the visit screen until it's saved, or the count is lost. Then clips 9, 10 and 11.
- [ ] **17:00–17:25, A:** clip 1 at dusk, outdoors or at a doorway.
- [ ] **17:30:** everything is in the shared folder. B starts editing the laptop clips at 15:30.
- [ ] **19:00:** watch the cut together, then upload. **20:00:** submit. The form closes at midnight.

**Before the 16:00 call**

- [ ] Close Kavach fully on both phones and open it again, to get the new version.
- [ ] Turn on Do Not Disturb, but let WhatsApp through. Set the brightness to full.
- [ ] Open the app once while online, so it also works in airplane mode.
- [ ] Hold each phone upright and record its screen. Film every real-world shot sideways.

## The cold night (clips 1–4)

### 1. A cold evening, 0:00–0:11

**Say:** "Tonight this village drops to five degrees. Meena, its health worker, looks after thirty homes. Tomorrow she has three hours. Who does she check first?"

**Record (A):**

1. A wide shot at dusk: an adult in a shawl at a doorway, rubbing their hands.
2. Close on the phone as it buzzes and WhatsApp opens on "आज रात तापमान 5°C तक गिरने का अनुमान है". This morning's message is still in the chat.

**On screen:** "Recreated scene, played by the team" and "Simulated forecast"

**AWS label:** none yet.

### 2. Why winter, 0:11–0:24

**Say:** "Cold nights are hardest on small children and the elderly. Pneumonia causes about one in six deaths in Indian children under five. A key sign is fast breathing, and counts by eye are close only about half the time."

**Record:** nothing. Use the slide `docs/video/problem.png`, with two seconds of fog or a thin blanket before it if you have the shot.

### 3. The 6 PM list, 0:24–0:40

**Say:** "At six every evening, Amazon EventBridge Scheduler starts Kavach. A Lambda function reads the forecast, ranks the homes by risk in the cold, and sends Meena the list on WhatsApp. Urgent cases come first, and the app says why."

**Record (B, laptop, 5 seconds):** AWS console, EventBridge, Scheduler, Schedules, `WatchlistFnNightlyColdCheck`. Zoom in on `cron(0 18 * * ? *)` and `Asia/Kolkata`.

**Record (A, phone, 10 seconds):**

1. Open the app. Hold on the 5 °C window and "Simulated forecast".
2. Scroll slowly past the "ज़रूरी · Urgent" homes.
3. Stop on Kaushalya, house H-23, so her reasons can be read: COPD, heart disease, no warm bedding.

**On screen:** "Runs when the night drops to 10 °C or colder"

**AWS label:** EventBridge Scheduler, Lambda, DynamoDB

### 4. Is this home ready for the cold? 0:40–0:58

**Say:** "On the list is Kaushalya: seventy-five plus, lung disease, no warm bedding. Meena checks the home for the cold, and asks for blankets. For a fire in a closed room, Kavach warns her: the gas can kill. The health centre sees the request."

**Record (A, room, 4 seconds):** the cot and one thin blanket. Don't light a fire indoors for this; the app's warning is enough.

**Record (A, phone, 9 seconds):**

1. On Kaushalya's visit, scroll to "घर ठंड के लिए तैयार है?" and open it.
2. Warm bedding: tap "नहीं · No". Blankets ticks itself.
3. Heating: tap "बंद कमरे में आग · Fire in a closed room". Hold on the yellow warning.
4. Scroll to "इस घर को क्या चाहिए?" and show both needs ticked. Don't save yet.

**Record (B, laptop, 4 seconds), after clip 7 is saved:** the block view, "Support needed", house H-23.

**On screen:** "Kavach records the request. It doesn't deliver."

**AWS label:** API Gateway, Lambda, DynamoDB

## The patient (clips 5–7)

The patient is a consenting adult, lying down, with the face out of the picture. If the volunteer is a man, change "her" to "his" in the lines, or keep the shot on the tummy only.

### 5. The camera counts breaths, 0:58–1:11

**Say:** "Then, her breathing. With permission, the camera watches her tummy for sixty seconds. The video never leaves the phone. Only movement numbers go to AWS, where Lambda counts them two ways."

**Record (A, phone screen and a second camera from the side):**

1. The permission screen: tick "मरीज़ या परिवार ने अनुमति दी", then open the camera.
2. Tap the top edge of the tummy. Keep the bed in the picture too.
3. The full 60 seconds, about 20 breaths a minute, with the metronome in the second camera's shot.
4. The number at the end. Hold it for two seconds.

**On screen:** split screen, "60 seconds, sped up". Keep "कैमरा चालू · वीडियो सेव नहीं होता" readable.

**AWS label:** API Gateway, Lambda

### 6. It refuses to guess, 1:11–1:17

**Say:** "If the phone shakes, Kavach won't guess. It says what to fix."

**Record (A):** film this before clip 5. Shake the phone during a count until it refuses, then hold on "फ़ोन हिल रहा था। कोहनी टिकाकर फ़ोन स्थिर रखें।"

**On screen:** "After two refusals, she counts by hand"

### 7. Confusion in the cold, 1:17–1:26

**Say:** "Her count is normal, but she's confused, which can mean hypothermia. Any danger sign means red, whatever the count."

**Record (A, phone), on the same visit:**

1. Tick "उलझन · Confusion".
2. Call "saving now" to B, then tap "नतीजा देखें · See the result".
3. Hold on the red "गंभीर · Red" card, and the line saying what the home needs.

**On screen:** "Danger signs from Delhi's cold-wave advisory"

**AWS label:** Lambda, DynamoDB

## Care that can't go quiet (clips 8–11)

### 8. One tap wakes AWS, 1:26–1:43

The most important clip: it shows the product and AWS working in the same moment. Never cut it.

**Say:** "Red starts an AWS Step Functions workflow. It sends the case to the health officer on WhatsApp, and waits. One tap: bring her in today. The tap wakes the workflow, and Meena gets the answer in Hindi."

**Record (B, laptop and the CHO's phone; A, the ASHA's phone):**

1. B, before the call: open Step Functions, State machines, `kavach-dev-ReferralFlow`, Executions. Start the laptop and phone recordings.
2. A saves the visit (clip 7).
3. B refreshes, opens the top "Running" execution, and shows the graph with `NotifyCHO` lit.
4. B taps "आज लाएँ" in WhatsApp **within 60 seconds** of the save, then films the graph moving to `RecordAdvice` and `WaitFollowUp`.
5. A holds on the result screen as "CHO का जवाब" arrives.

**On screen:** three panes side by side. "Demo timer: 1 minute. Real use: 2 hours for a red case"

**AWS label:** Step Functions, Lambda, API Gateway

**If the minute runs out:** the case goes to the block officer. Use that for clip 9, and save a new case for this one.

### 9. Nobody is forgotten, 1:43–1:56

**Say:** "No answer? The block officer is told. Two days later, Meena is reminded to go back. The case closes when she says the care happened, or why not: no transport, the cost, the fog."

**Record (A, 3 seconds each):**

1. The block officer's WhatsApp with the "no reply" message. Today's 12:03 message will do.
2. The ASHA's WhatsApp with the recheck reminder. It comes about 2 minutes after the CHO's tap.
3. In the app, open Savitri, house H-01, whose recheck is already due. At "क्या यह देखभाल मिली?", tap "नहीं मिली" and then "कोहरा · Fog".
4. Type 18 as the hand count and save. Hold on "पिछला केस बंद: देखभाल नहीं मिली".

Saving closes Savitri's case, so there is one take. Start recording first.

**On screen:** "Demo timer: 2 minutes. Real use: 48 hours"

**AWS label:** Step Functions, DynamoDB

### 10. Emergency, 1:56–2:04

**Say:** "In an emergency, the ambulance numbers come first, with first aid for the cold. One tap alerts both officers."

**Record (A; B films the CHO's alert):**

1. Start a visit for Shanti Devi, house H-20, and tick "बहुत ठंडा और कोई प्रतिक्रिया नहीं · Very cold and unresponsive". The emergency screen opens by itself.
2. Tap one call button. Demo mode records the tap and calls nobody.
3. Scroll to "प्राथमिक उपचार · First aid (cold)".
4. The alert arrives on the CHO's and the block officer's phones.
5. Afterwards, answer "अस्पताल पहुँचे" so the case closes.

**On screen:** keep the DEMO line readable.

**AWS label:** Lambda, Step Functions

### 11. No signal, nobody home, 2:04–2:13

**Say:** "No signal? The visit is saved, and sent later. Nobody home? It's never marked safe. The block view shows every open case."

**Record (3 seconds each):**

1. **A:** in airplane mode, save a visit for the Kaushalya in house H-27 with a hand count of 18 and no signs. Hold on "फ़ोन पर सहेजा, नेटवर्क मिलते ही भेजा जाएगा". Turn the signal back on and hold on "भेजा गया".
2. **A:** on Bablu, house H-19, tap "नहीं मिले · Couldn't reach", then "घर पर कोई नहीं · Nobody home".
3. **B:** scroll the block view from the top to "Not seen on the cold-night list".

Airplane mode hasn't been tried on a real phone yet. If the visit doesn't send itself, tell B, and cut the first two sentences.

**AWS label:** Amplify, DynamoDB

## Proof, AWS and the close (clips 12–14)

### 12. Our first test, 2:13–2:21

**Say:** "In our first test, on one adult, all eight counts were within one breath a minute. It refused seven of fifteen tries."

**Record:** nothing. Use `validation/accuracy.png` full screen, and keep the small print readable.

### 13. It's all live on AWS, 2:21–2:42

**Say:** "It's all live on AWS, built with SAM: Amplify, API Gateway, seven Lambda functions, DynamoDB, and Parameter Store for the secrets. CloudWatch raises an alarm if a night's list fails. And on Saturday it ran for real: nine point three degrees forecast, and the list went out by itself, at six."

**Record (B, laptop):** set the browser to 125% zoom and the region to Sydney. Record each screen for 5 seconds and cut it to 2 or 3.

| # | Open in the AWS console | Zoom in on |
|---|---|---|
| 1 | CloudFormation, Stacks, `kavach-dev`, Resources. Or `template.yaml` in VS Code | The long list of resources |
| 2 | Amplify, `kavach`, branch `main` | "Deployed" |
| 3 | API Gateway, `kavach-dev`, Routes | `/visits`, `/measure`, `/whatsapp/webhook` |
| 4 | Lambda, Functions, filter `kavach-dev` | All seven functions |
| 5 | DynamoDB, Explore items, `kavach-dev-Referrals` | The `status` column only, with `waMessageIds` hidden (see below) |
| 6 | Systems Manager, Parameter Store | The four `/kavach/wa/` names. Don't open any of them |
| 7 | CloudWatch, Alarms, the one with `NightlyListFailed` in its name | "OK" |
| 8 | DynamoDB, Explore items, `kavach-dev-WatchLists`, item `DEMO-RAMPUR#2026-12-19` | `forecastMinC` 9.3, source `Open-Meteo`, `waSentAt`. Hold this one for 4 seconds |

`waSentAt` shows 12:30 because it's in UTC. Add the caption "12:30 UTC = 6:00 PM in India".

**Hide in every AWS shot:**

- The account number, in the top right corner and inside any long name starting with `arn:`.
- Every phone number, and every WhatsApp message id: `waMessageIds` and anything starting with `wamid`. The ids have the phone number inside them (#54). In the Referrals table, hide that column with the table's settings before recording, and don't open an item.
- Two tables, never to be opened: `kavach-dev-Staff` (phone numbers) and `kavach-dev-WaEvents` (message ids).
- The values in Parameter Store.

### 14. The close, 2:42–2:50

**Say:** "The breath count and the emergency screen help all year. But Kavach means shield, and we built it for nights like this."

**Record (B, laptop):** the landing page's first screen, the ice village, with the pointer out of the way. Then a still end card.

**On screen:** "Kavach, a winter shield", the live link, and "Counting aid, not a diagnosis. Demo data."

## Every feature, its clip and its AWS service

All twelve parts on the landing page, plus emergency mode.

| Feature | Clip | AWS behind it |
|---|---|---|
| The evening forecast | 3, 13 | EventBridge Scheduler, Lambda |
| Who lives where | 3 | DynamoDB |
| A score that explains itself | 3 | Lambda |
| The watch list, in the app and on WhatsApp | 1, 3 | Lambda, DynamoDB |
| Hindi-first app for the ASHA | 3–11 | Amplify Hosting, API Gateway |
| Blankets and safer heating | 4 | API Gateway, Lambda, DynamoDB |
| Camera breath count, with refusals | 5, 6, 12 | API Gateway, Lambda |
| Danger signs | 7 | Lambda |
| A health officer decides | 8 | Step Functions, Lambda |
| Checking back, and who to tell if nobody answers | 9 | Step Functions |
| Emergency mode and first aid for the cold | 10 | Lambda, Step Functions |
| Works without signal | 11 | Amplify Hosting |
| The block view | 4, 11 | API Gateway, Lambda, DynamoDB |
| Secrets, alarm and infrastructure as code | 13 | Parameter Store, CloudWatch, SAM |

Don't name S3, SNS or Polly: Kavach doesn't use them today.

## If something isn't ready

- **The WhatsApp tap fails while filming:** in clip 8, film the case alert arriving, then the CHO answering with **आज लाएँ** on the block view. Change the voice-over to: "The health officer gets the case on WhatsApp, and answers from the dashboard with one tap: bring her in today." Say the same in the writeup and README.
- **The video runs long:** shorten clip 2, then clip 12, then drop the airplane-mode shot in clip 11. Never cut clips 4, 8 or 13.

## Before uploading

- [ ] The length is 2:55 or less
- [ ] English subtitles are on, and every Hindi screen can be read for a second or more
- [ ] "Recreated scene", "Simulated forecast" and the DEMO lines can be read
- [ ] No phone number, WhatsApp message id, AWS account number, `arn:` or location link is visible. Check frame by frame in clips 1, 3, 8, 9, 10 and 13
- [ ] Any music has a licence, and is credited in the README and the video description
- [ ] Uploaded to YouTube as unlisted, and the link opens in a signed-out browser

**YouTube title:** Kavach: a winter shield for children and elders | Winter Hacks 2026

**YouTube description:**

> On a cold night in an Indian village, an ASHA health worker has thirty homes and a few hours. Kavach tells her which homes to check first, helps her count breaths with her phone's camera, records which homes need blankets or safer heating, and follows each case until she reports whether the care happened.
>
> Runs on AWS: Amplify Hosting, API Gateway, Lambda, Step Functions, EventBridge Scheduler, DynamoDB, Systems Manager Parameter Store and CloudWatch, built with AWS SAM.
>
> Try it: https://main.d147n7se5ruzje.amplifyapp.com/landing/
>
> Code: https://github.com/hanyucrocks/kavach
>
> Recreated scene, played by the team. The village, people and cases are made up, and the 5 °C night is simulated. Demo mode never calls an ambulance. Kavach is a counting aid, not a diagnosis.
>
> Weather data by Open-Meteo.com (CC BY 4.0). Messages through the WhatsApp Cloud API by Meta. Built with Claude Code (Anthropic) and the ui-ux-pro-max design skill.
