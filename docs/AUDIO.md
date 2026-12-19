# Hindi audio script

- **Written by:** A, Sat 19 Dec (PLAN-CHANGES row 49).
- **Made by:** B, with Amazon Polly (row 1).
- **Based on:** plan v2 §4 steps 12 and 17, §9 (E3, first aid), §10 (message 3).

Each clip below has an id, where it plays, the Hindi text Polly reads, the English meaning and its source. The triage clips follow the rules in [SPEC-TRIAGE-DRAFT.md](SPEC-TRIAGE-DRAFT.md). First aid comes from the Indian First Aid Manual 2016 and the Delhi DGHS cold-wave advisory (row 13). Nothing here has been reviewed by a clinician, and no clip names a person.

## Make these first

These are the clips the video uses (plan v2 §14):

| Clip | Shot |
|---|---|
| `result_green_elder` | 0:24–0:58, Dadaji's verdict |
| `result_red` | 1:16–1:26, danger sign → RED |
| `cho_bring` | 1:26–1:48, "the ASHA hears the reply" |
| `fa_call_first`, `fa_cold` | 1:48–2:02, emergency mode |

The rest can follow in any order.

## How to make the clips

- **Voice:** Kajal, neural engine, language code `hi-IN`. Check that the region offers it: `aws polly describe-voices --region ap-southeast-2 --language-code hi-IN`. If Kajal isn't listed for the neural engine, use Aditi with the standard engine.
- **Text:** use the text in each code block exactly as written: plain text, not SSML. Each `।` gives a pause.
  - Numbers are written as words, so Polly reads them in Hindi.
  - "CHO" is written `सी एच ओ`, so Polly reads the letters.
- **Format:** mp3, at the default sample rate.
- **File name:** `hi/<clip id>.mp3`, for example `hi/result_red.mp3`.
- **Where they live (your call):**
  - The `AudioBucket` gives the AWS shot something to show.
  - Emergency mode must work offline (v2 §4), so the first-aid clips also need to be on the phone. Bundling all the clips in `frontend/public/audio/hi/`, so the PWA precaches them, covers both cases.
- **Listen to every clip once.** If Polly says a word wrong, respell the word; don't use SSML phonemes.

One synthesis, for reference:

```sh
aws polly synthesize-speech --region ap-southeast-2 --engine neural --voice-id Kajal \
  --language-code hi-IN --output-format mp3 --text "$(cat result_red.txt)" hi/result_red.mp3
```

---

## 1. Result screen: the "हिंदी में सुनें" button

Pick the clip from the triage on screen, the same one `TRIAGE` shows. For GREEN, pick by age band.

| Triage | Clip |
|---|---|
| EMERGENCY | `result_emergency` |
| RED | `result_red` |
| YELLOW | `result_yellow` |
| GREEN, child (`lt2m`, `2to12m`, `1to5y`) | `result_green_child` |
| GREEN, elder (`60to74y`, `75plus`) | `result_green_elder` |
| The hand-count card shows (`handCountNeeded`) | `hand_count_needed`, instead of the RED or YELLOW clip |

### `result_emergency`

```
आपातकाल। अभी एम्बुलेंस बुलाएँ। लाल बटन दबाकर आपातकाल मोड खोलें, वहीं कॉल के बटन और प्राथमिक उपचार हैं। मरीज़ को अकेला न छोड़ें।
```

**English:** Emergency. Call the ambulance now. Press the red button to open emergency mode: the call buttons and first aid are there. Don't leave the patient alone.

**Source:** SPEC-TRIAGE-DRAFT §3.2 EMERGENCY ("Call the ambulance now; first aid"). First Aid Manual B.5.2.1, p.31: "do not leave the person unattended".

### `result_red`

```
गंभीर। मरीज़ को अभी स्वास्थ्य केंद्र ले जाएँ, देर न करें। रास्ते में मरीज़ को कंबल से ढककर गरम रखें। छोटा बच्चा पी सके, तो माँ का दूध पिलाते रहें। हालत बिगड़े, तो आपातकाल बटन दबाएँ।
```

**English:** Serious. Take the patient to the health centre now; don't wait. Keep them covered with a blanket and warm on the way. If a small baby can drink, keep breastfeeding. If they get worse, press the emergency button.

**Source:**
- SPEC-TRIAGE-DRAFT §3.2 RED ("Go to the health centre now").
- SAANS young-infant chart (PDF p.16): "Advise mother to continue breast feeding", and "how to keep the young infant warm on the way to the hospital".
- For elders: First Aid Manual H.9, p.232, and DGHS (keep warm).

### `result_yellow`

```
ध्यान दें। साँस उम्र के हिसाब से तेज़ चल रही है। आज ही मरीज़ को स्वास्थ्य केंद्र ले जाएँ। केस सी एच ओ के पास जा रहा है, उनका जवाब इसी फ़ोन पर आएगा। कोई खतरे का संकेत दिखे, तो तुरंत दोबारा जाँचें।
```

**English:** Take note. The breathing is fast for their age. Take the patient to the health centre today. The case is going to the CHO, and their reply will come to this phone. If any danger sign appears, check again at once.

**Source:** SPEC-TRIAGE-DRAFT §3.2 YELLOW ("Go to the health centre today. The CHO has the case"); SAANS child chart (PDF p.15), pneumonia: refer to a health facility. YELLOW only ever comes from fast breathing with no danger sign, so the clip can say so. The screen's YELLOW text doesn't match yet: see "Found while writing this", item 1.

### `result_green_child`

```
सामान्य। अभी खतरे का कोई संकेत नहीं है। बच्चे को गरम रखें। माँ का दूध बार-बार पिलाएँ। बड़े बच्चे को थोड़ा-थोड़ा खाना बार-बार दें। साँस तेज़ हो जाए, बच्चा दूध न पी पाए, या बहुत सुस्त लगे, तो उसी दिन दोबारा जाँचें। पाँच दिन में ठीक न हो, तो फिर से जाँच होगी। यह साँस गिनने में मदद है, निदान नहीं।
```

**English:** Normal. There's no danger sign now. Keep the child warm. Breastfeed often. Give an older child small amounts of food often. If the breathing gets fast, the child can't drink, or seems very drowsy, check again the same day. If not better in five days, there will be another check. This is a counting aid, not a diagnosis.

**Source:**
- F-IMNCI Chart 3.2 (p.14), "No pneumonia: cough or cold": home care, and "Follow up after 5 days if not improving". SAANS child chart (PDF p.15): "Follow up/revisit after 5 days".
- F-IMNCI Chart 10.3 (p.60), feeding during illness: "Continue to breastfeed more frequently", "Offer frequent small feedings". Up to 6 months: "Do not give other foods or fluids", so the clip doesn't mention water.
- The signs to watch are SAANS's general danger signs (not able to drink or breastfeed, lethargic) and fast breathing (PDF p.14).
- The last line is the plan's "counting aid, not a diagnosis" (§15).

### `result_green_elder`

```
सामान्य। अभी खतरे का कोई संकेत नहीं है। उन्हें गरम रखें। एक भारी कपड़े की जगह ऊनी कपड़ों की कई परतें पहनाएँ, और सिर, गर्दन, हाथ और पैर ढककर रखें। गरम पेय नियमित रूप से दें। बंद कमरे में लकड़ी, कोयला या मोमबत्ती न जलाएँ। कंपकंपी, उलझन या बहुत सुस्ती दिखे, तो तुरंत दोबारा जाँचें। यह साँस गिनने में मदद है, निदान नहीं।
```

**English:** Normal. There's no danger sign now. Keep them warm: several layers of woollen clothes rather than one heavy one, and keep the head, neck, hands and feet covered. Give warm drinks regularly. Don't burn wood, coal or candles in a closed room. If you see shivering, confusion or great drowsiness, check again at once. This is a counting aid, not a diagnosis.

**Source:** DGHS advisory, Do's and Don'ts. The Hindi follows its Hindi page:
- "भारी कपड़ों की एक परत की जगह … गर्म ऊनी कपड़ों की कई परतें पहनें"
- "सिर, गर्दन, हाथों और पैर की उंगलियों को पर्याप्त रूप से ढक लें"
- "नियमित रूप से गर्म तरल पदार्थों का सेवन करें"
- "बंद एवं बिना हवादार कमरों में मोमबत्तियां, लकड़ी आदि न जलाएं"
- "कंपकंपी को नजरअंदाज न करें"

The plan adds coal (§9). Shivering, confusion and drowsiness are DGHS hypothermia signs, and Kavach's RED signs for elders.

### `hand_count_needed`

```
कैमरे की गिनती अकेले केस भेजने के लिए काफ़ी नहीं है। साठ सेकंड हाथ से साँसें गिनें, फिर दोबारा सहेजें। तब केस सी एच ओ को जाएगा।
```

**English:** A camera count alone isn't enough to send a case. Count the breaths by hand for sixty seconds, then save again. Then the case goes to the CHO.

**Source:** v2 §6 (a camera count is never the only evidence for a referral), row 36. Same words as the `HandCountNeeded` card.

---

## 2. The CHO's reply

These play on the Result screen once the CHO answers, and go to the ASHA on WhatsApp as the audio clip when her 24-hour window is open (v2 §10, message 3). The words follow `ADVICE` in `lib/referrals.ts` and TEMPLATES.md. If cut #3 is applied (v2 §12), these become text only, and sections 1 and 3 stay.

### `cho_bring`

```
सी एच ओ का जवाब आ गया है। आज ही मरीज़ को उप-स्वास्थ्य केंद्र लाएँ।
```

**English:** The CHO has replied. Bring the patient to the sub-health centre today.

### `cho_home`

```
सी एच ओ का जवाब आ गया है। घर पर देखभाल करें। अड़तालीस घंटे बाद फिर से जाँच होगी। हालत बिगड़े, तो आपातकाल बटन दबाएँ।
```

**English:** The CHO has replied. Care for the patient at home. There will be another check after forty-eight hours. If they get worse, press the emergency button.

### `cho_esc`

```
सी एच ओ का जवाब आ गया है। केस डॉक्टर को भेजा गया है, उनके जवाब का इंतज़ार करें। हालत बिगड़े, तो आपातकाल बटन दबाएँ।
```

**English:** The CHO has replied. The case has been sent to a doctor; wait for their reply. If the patient gets worse, press the emergency button.

---

## 3. Emergency mode: first aid

Label it on screen as "प्राथमिक उपचार: भारतीय प्राथमिक चिकित्सा पुस्तिका 2016 और दिल्ली DGHS शीत लहर सलाह से" (First aid: from the Indian First Aid Manual 2016 and the Delhi DGHS cold-wave advisory). `fa_call_first` always plays first; then the clip for the emergency sign ticked:

| Emergency sign | Clip after `fa_call_first` |
|---|---|
| `not_breathing` | `fa_not_breathing`, then `fa_cpr`. For `lt2m` and `2to12m` (under one year): `fa_not_breathing_baby` instead of both |
| `struggling`, `blue_lips` | `fa_breathing_hard` |
| `cannot_wake` | `fa_unconscious` |
| `fitting_now` | `fa_fits` |
| `cold_unresponsive` | `fa_cold` |
| The EMERGENCY button with no sign ticked | `fa_call_first` only; the written cold first aid stays on screen, as now |
| Optional: a "गले में कुछ अटका है?" (something stuck in the throat?) choice under `not_breathing` | `fa_choking`, or `fa_choking_baby` under one year. Leave both out if there's no time to add the choice |

None of the clips says a helpline number. The numbers differ by state (Rajasthan uses 104 for 102), and in demo mode the buttons dial the demo number, so the clips point to the call button instead.

### `fa_call_first`

```
पहले एम्बुलेंस बुलाएँ: ऊपर का कॉल बटन दबाएँ। मरीज़ को अकेला न छोड़ें। पास में कोई हो, तो उसे गाड़ी का इंतज़ाम करने भेजें, और कहें कि लौटकर बताए।
```

**English:** First call the ambulance: press the call button at the top. Don't leave the patient alone. If someone is nearby, send them to arrange transport, and ask them to come back and tell you.

**Source:** First Aid Manual B.5.2.1 (p.31), B.6.1.1 (p.38), F.2.2.2.2 (p.155): "Shout or call for help if you are alone but do not leave the person unattended. Ask a bystander to seek help or to arrange urgent transport … Tell him to come back to you to confirm that help has been secured."

### `fa_unconscious`

```
मरीज़ होश में नहीं है। उसे धीरे से पीठ के बल लिटाएँ। एक हाथ माथे पर रखकर सिर थोड़ा पीछे करें, और दूसरे हाथ की उँगलियों से ठोड़ी की हड्डी ऊपर उठाएँ। दस सेकंड तक देखें, सुनें और महसूस करें कि साँस चल रही है या नहीं। साँस चल रही हो, तो उसे अपनी ओर करवट दिलाएँ: ऊपर वाला हाथ गाल के नीचे, ऊपर वाला घुटना मुड़ा हुआ, सिर पीछे और मुँह ज़मीन की ओर। कंबल से ढकें, साथ रहें और साँस देखते रहें। मुँह से कुछ न दें। साँस रुक जाए, तो छाती दबाना शुरू करें।
```

**English:** The patient isn't conscious. Gently lay them on their back. Put one hand on the forehead and tilt the head back a little; with the fingers of the other hand, lift the bony part of the chin. For ten seconds, look, listen and feel for breathing. If they're breathing, roll them towards you onto their side: upper hand under the cheek, upper knee bent, head back and mouth towards the ground. Cover them with a blanket, stay with them and keep watching their breathing. Give nothing by mouth. If the breathing stops, start chest compressions.

**Source:** First Aid Manual:
- F.2.2.2.2 (pp.155–156): roll onto the back; tilt the head and lift the chin "on the bony part of the chin"; recovery position if breathing; keep warm with a blanket; don't leave them alone.
- B.5.2.2 (p.32): check breathing for no more than 10 seconds by looking, listening and feeling.
- B.6.1.2 (pp.38–40): the recovery position, "mouth is angled towards the ground"; if breathing stops, start CPR.
- Nothing by mouth: DGHS ("Do not try to give beverages to an unconscious person").

### `fa_not_breathing`

For anyone aged one year or over.

```
मरीज़ साँस नहीं ले रहा। उसे सख़्त ज़मीन पर पीठ के बल लिटाएँ। मुँह में कुछ दिखे, तो कपड़ा लपेटी दो उँगलियों से निकालें, पर अंदर न धकेलें। माथे पर हाथ रखकर सिर पीछे करें और ठोड़ी ऊपर उठाएँ। फिर भी साँस न आए, तो तुरंत छाती दबाना शुरू करें।
```

**English:** The patient isn't breathing. Lay them on their back on a hard floor. If you can see something in the mouth, take it out with two fingers wrapped in cloth, but don't push it further in. Hand on the forehead, tilt the head back and lift the chin. If there's still no breathing, start chest compressions at once.

**Source:** First Aid Manual B.5.2.2 (pp.31–32): turn onto the back, open the airway, sweep out "any visible item … with your first two fingers covered with clean cloth", "not to push any object further down the throat"; "If the casualty still does not breathe, start CPR immediately". Also C.2.3 (p.57).

### `fa_cpr`

For anyone aged one year or over. It follows `fa_not_breathing`, `fa_unconscious` and `fa_cold` when breathing stops.

```
छाती दबाने का तरीका। मरीज़ के पास घुटनों के बल बैठें। छाती के बीच में हथेली का निचला हिस्सा रखें। बड़ों के लिए दूसरी हथेली ऊपर रखकर उँगलियाँ फँसा लें; बच्चे के लिए एक ही हाथ। बाँहें सीधी रखें। बड़ों में पाँच से छह सेंटीमीटर तक नीचे दबाएँ, एक मिनट में सौ से एक सौ बीस बार। हर बार छाती को पूरा ऊपर आने दें। अगर आपको साँस देना सिखाया गया है, तो हर तीस बार दबाने के बाद दो साँस दें। मदद आने तक, या मरीज़ के साँस लेने तक, रुकें नहीं।
```

**English:** How to give chest compressions. Kneel beside the patient. Put the heel of one hand in the centre of the chest. For an adult, put the other hand on top and lock the fingers; for a child, one hand only. Keep your arms straight. For an adult, push down five to six centimetres, a hundred to a hundred and twenty times a minute. Let the chest come fully back up each time. If you've been taught rescue breaths, give two after every thirty compressions. Don't stop until help arrives or the patient breathes.

**Source:** First Aid Manual:
- B.5 (p.27): "For untrained or minimally trained first aid providers treating an adult victim, compression-only CPR is recommended"; trained providers give compressions with breaths.
- B.5.2.3 (pp.32–33): heel of the hand in the centre of the chest, other hand on top with the fingers locked, "If the person's age is below puberty, only use one hand", straight arms, 5 to 6 cm, full recoil, 100 a minute and no more than 120.
- B.5.2.4 (pp.33–34): 30:2.
- When to stop: C.2.3.2 (p.57).

The manual gives the 5–6 cm depth without separating children, so the clip gives a depth for adults only.

### `fa_not_breathing_baby`

For a baby under one year (`lt2m`, `2to12m`).

```
बच्चा साँस नहीं ले रहा। उसे सख़्त और सुरक्षित जगह पर पीठ के बल लिटाएँ। माथे पर हाथ रखकर सिर धीरे से पीछे करें, और उँगली से ठोड़ी उठाएँ; ठोड़ी के नीचे का नरम हिस्सा न दबाएँ। देखें, सुनें और महसूस करें कि साँस चल रही है या नहीं। साँस न आए, तो तुरंत शुरू करें। छाती के बीच में दो उँगलियों से तीस बार दबाएँ, छाती की गहराई का एक तिहाई, एक मिनट में सौ से एक सौ बीस बार। फिर बच्चे की नाक और मुँह अपने मुँह से ढककर दो बार हल्की फूँक दें, बस इतनी कि छाती उठे। तीस बार दबाना और दो फूँक, ऐसे ही करते रहें, जब तक मदद न आए या बच्चा साँस न लेने लगे।
```

**English:** The baby isn't breathing. Lay the baby on their back on a hard, safe surface. Hand on the forehead, gently tilt the head back and lift the chin with a finger; don't press the soft part under the chin. Look, listen and feel for breathing. If there's no breathing, start at once. Press the centre of the chest thirty times with two fingers, a third of the chest's depth, a hundred to a hundred and twenty times a minute. Then cover the baby's nose and mouth with your mouth and give two gentle puffs, just enough to make the chest rise. Keep going, thirty presses and two puffs, until help arrives or the baby starts breathing.

**Source:** First Aid Manual:
- B.5 (p.27): "For babies and children under one year, compressions with breaths are always recommended".
- B.5.3.2 (p.35): open the airway, "Do not push on the soft tissues under the chin".
- B.5.3.3 (p.35): two fingers, one third of the chest's depth, 30 times at 100–120 a minute.
- B.5.3.4 (p.36): "Cover the baby's/child's nose and mouth with your mouth and gently puff … only until you see his chest rise", 30:2.

### `fa_breathing_hard`

```
मरीज़ को साँस लेने में बहुत तकलीफ़ है। शांत रहें और उसे दिलासा दें। जिस तरह उसे आराम मिले, उसी तरह बैठने दें; बड़ों को अक्सर सीधा बैठकर थोड़ा आगे झुकने से आराम मिलता है। ज़बरदस्ती न लिटाएँ। अगर वह साँस का इनहेलर लेता है, तो लेने दें। तंग कपड़े ढीले करें और ताज़ी हवा आने दें, पर उसे ठंड से बचाकर रखें। होश खो दे, तो साँस देखें। साँस रुक जाए, तो छाती दबाना शुरू करें।
```

**English:** The patient is struggling to breathe. Stay calm and reassure them. Let them sit however they're most comfortable; adults often find sitting up and leaning forward a little easier. Don't make them lie down. If they use an inhaler, let them take it. Loosen tight clothing and let fresh air in, but keep them out of the cold. If they lose consciousness, check their breathing. If the breathing stops, start chest compressions.

**Source:** First Aid Manual C.8.2.1 (pp.73–74), the asthma section: the manual's nearest steps for a breathing crisis. "Stay calm and reassure the person", the position they find most comfortable ("sitting up … leaning forward"), "Do not make the person lie down", the inhaler, "Ensure fresh air by opening a window. Loosen any tight clothing", and CPR if breathing stops. Blue lips are an asphyxia sign in C.2.2 (p.56). "Keep them out of the cold" is added from the DGHS advisory, for winter.

### `fa_fits`

```
मरीज़ को दौरा पड़ रहा है। आसपास की चीज़ें हटा दें, जिनसे चोट लग सकती है। उसे पकड़कर न रोकें। सिर के नीचे कोई मुलायम कपड़ा रखें, और गले के तंग कपड़े ढीले करें। मुँह में कुछ न डालें, अपनी उँगली भी नहीं। बुखार वाले बच्चे के ज़्यादा कपड़े और कंबल हटा दें, पर उसे बहुत ठंडा न होने दें, और सामान्य तापमान के पानी से शरीर पोंछें। दौरा रुकने पर उसे करवट से लिटाएँ और साथ रहें। दौरे के बाद कुछ खाने-पीने को न दें।
```

**English:** The patient is having a fit. Move away anything that could hurt them. Don't hold them down. Put something soft under the head and loosen tight clothing at the neck. Put nothing in the mouth, not even your finger. For a child with fever, take off extra clothes and blankets, but don't let them get too cold, and sponge them with room-temperature water. When the fit stops, lay them on their side and stay with them. Give nothing to eat or drink after the fit.

**Source:** First Aid Manual F.5.2.2 (pp.164–167), steps 2–12, nearly word for word:
- "Remove objects that could hurt the person."
- "Do not hold the person down."
- "put something soft … under the head"
- "loosening tight clothing around the neck"
- "Do not put anything into the person's mouth … Do not put your fingers in the person's mouth"
- for a child with high fever: "Remove clothing and blankets … Do not make the child too cold … Sponge the child with water at room temperature"
- the recovery position when the fit stops; stay with the person
- "Do not give food or drinks to a child or person that has just had a fit"

F.5 (p.164) adds: "A child having a fit should be brought to a nearby healthcare facility for urgent examination". `fa_call_first` covers that.

### `fa_cold`

```
ठंड लगना जानलेवा हो सकता है। मरीज़ को धीरे से गरम कमरे में ले जाएँ। गीले कपड़े हटाकर सूखे कपड़े या कंबल लपेटें, सिर और गर्दन समेत। शरीर के बीच के हिस्से, यानी गर्दन, छाती और जाँघों के जोड़ को, धीरे-धीरे गरम करें; त्वचा से त्वचा का संपर्क भी मदद करता है। हाथ-पैर न रगड़ें, और आग, हीटर या गरम पानी से सीधी गर्मी न दें। पूरी तरह होश में हो, तभी गरम मीठा पेय घूँट-घूँट करके दें; शराब बिल्कुल नहीं। बेहोश हो पर साँस चल रही हो, तो करवट से लिटाएँ। साँस न चले, तो छाती दबाना शुरू करें।
```

**English:** Cold can kill. Gently move the patient to a warm room. Take off wet clothes and wrap them in dry clothes or blankets, head and neck included. Warm the middle of the body slowly: the neck, chest and groin; skin-to-skin contact helps too. Don't rub the arms and legs, and don't use direct heat from a fire, heater or hot water. Give a warm, sweet drink in sips only if they're fully alert; no alcohol at all. If they're unconscious but breathing, lay them on their side. If they aren't breathing, start chest compressions.

**Source:**
- First Aid Manual H.9 (pp.232–234): "should be treated as a medical emergency"; "Gently move the person out of the cold"; "Gently remove wet clothing"; warm "gradually … neck, chest and groin"; "warm, sweet, non-alcoholic drinks slowly in sips"; "Do not apply direct heat … hot bath"; "Don't attempt to warm the arms and legs. Heating or massaging the limbs … can stress the heart and lungs"; recovery position if unconscious and breathing; CPR if not breathing.
- DGHS advisory ("हाइपोथर्मिया एक चिकित्सीय आपातकालीन स्थिति है"): warm room, remove wet clothes, "skin-to-skin contact", wrap the body "including their head and neck", no alcohol, "Do not give the affected person any fluids unless fully alert", handle a severely cold person gently.

### `fa_choking` (optional)

For anyone aged one year or over.

```
गले में कुछ अटका है और मरीज़ खाँस पा रहा है, तो उसे खाँसते रहने दें और साथ रहें। अगर वह बोल, खाँस या साँस न ले पा रहा हो, तो उसे आगे झुकाएँ और कंधों के बीच हथेली के निचले हिस्से से पाँच ज़ोरदार थपकी दें। चीज़ न निकले, तो पीछे खड़े होकर दोनों हाथ उसके पेट पर लपेटें, मुट्ठी नाभि और छाती की हड्डी के निचले सिरे के बीच रखें, और पाँच बार ज़ोर से अपनी ओर और ऊपर खींचें। पाँच थपकी और पाँच झटके दोहराते रहें। बेहोश हो जाए, तो ज़मीन पर लिटाकर छाती दबाना शुरू करें।
```

**English:** If something is stuck in the throat and the patient can cough, let them keep coughing and stay with them. If they can't speak, cough or breathe, bend them forward and give five firm blows between the shoulder blades with the heel of your hand. If it doesn't come out, stand behind them, put both arms around their belly, place your fist between the navel and the bottom of the breastbone, and pull firmly in and up five times. Keep repeating five blows and five thrusts. If they become unconscious, lay them on the floor and start chest compressions.

**Source:** First Aid Manual C.5.2 (pp.65–66): "Ask the person to keep coughing"; five back blows; five abdominal thrusts with the fist "between the navel and lower tip of the breastbone", "towards you and upwards"; repeat; CPR if they lose consciousness.

### `fa_choking_baby` (optional)

For a baby under one year.

```
बच्चे के गले में कुछ अटका है। घुटनों के बल बैठकर बच्चे को अपनी बाँह पर पेट के बल लिटाएँ, सिर नीचे की ओर, और हाथ से उसका सिर और गर्दन सँभालें; मुँह न ढकें। कंधों के बीच हथेली के निचले हिस्से से पाँच ज़ोरदार थपकी दें। फिर सिर सँभालते हुए उसे पीठ के बल पलटें, और छाती के बीच में दो उँगलियों से पाँच बार अंदर और ऊपर की ओर दबाएँ। चीज़ निकलने तक यही दोहराते रहें। बेहोश हो जाए, तो सख़्त जगह पर लिटाकर छाती दबाना और फूँक देना शुरू करें। चीज़ निकल जाए तब भी बच्चे को स्वास्थ्य केंद्र दिखाएँ।
```

**English:** Something is stuck in the baby's throat. Kneel, and lay the baby face down along your arm, head lower than the body, holding the head and neck with your hand without covering the mouth. Give five firm blows between the shoulder blades with the heel of your hand. Then, holding the head, turn the baby onto their back and press five times, in and up, with two fingers in the middle of the chest. Repeat until it comes out. If the baby becomes unconscious, lay them on a hard surface and start compressions and puffs. Even if it comes out, take the baby to the health centre.

**Source:** First Aid Manual:
- C.5.3 (p.67): kneel; face down along the forearm, head below the trunk; support the head "without covering the mouth"; five back blows.
- C.5.3.1 (p.67): five chest thrusts with two fingers, "inwards and upwards"; repeat.
- C.5.3.1.1 (p.68): CPR if the baby loses consciousness.
- C.5.4 (p.68): "Always urgently transport a choking baby or child for a check-up … even if the obstruction came out".

---

## Found while writing this (B's screens)

For the UI copy check (row 49):

1. **The YELLOW text.**
   - `lib/triage.ts` says `CHO आज देखेंगे` ("the CHO will see them today").
   - SPEC-TRIAGE-DRAFT §3.2 (open point 1) changed it to "Go to the health centre today. The CHO has the case", because SAANS refers a fast-breathing child to a health facility.
   - The clip follows the draft. Suggested screen text: `आज ही स्वास्थ्य केंद्र जाएँ`.
2. **The home-care card tells parents to give water.**
   - The Result screen's `HomeCare` card says `दूध / पानी पिलाते रहें` ("keep giving milk or water"). For a baby under 6 months that is wrong: F-IMNCI Chart 10.3 (p.60) says "Do not give other foods or fluids".
   - The card is also the same for elders and children.
   - Suggestion: show the text of `result_green_child` or `result_green_elder` by age band.
3. **The cold first aid on the emergency screen** (`FIRST_AID` in `Emergency.tsx`) matches DGHS, but misses two "don'ts" from the First Aid Manual (H.9). Suggested fifth line: `हाथ-पैर न रगड़ें; आग, हीटर या गरम पानी से सीधी गर्मी न दें।` (Don't rub the arms and legs; no direct heat from a fire, heater or hot water.)
4. **The emergency screen shows cold first aid for every emergency.** Plan v2 §9 (E3) wants the First Aid Manual's steps for fits and breathing too. The table in section 3 maps each emergency sign to its clip, and the written steps can come from the same English lines.
5. **The "हिंदी में सुनें" button** on the Result screen is disabled with "(soon)". It plays the section 1 clips once they exist.

## Sources

| Source | Where | Used for |
|---|---|---|
| *Indian First Aid Manual 2016*, 7th edition, St John Ambulance Association (India) and Indian Red Cross Society National Headquarters | [English PDF](https://ircsstoragedev.blob.core.windows.net/wordpresswebsite/2024/03/FA-manual-1.pdf) and [Hindi edition](https://ircsstoragedev.blob.core.windows.net/wordpresswebsite/2024/03/IFAM_Hindi.pdf), both linked from the [IRCS first-aid page](https://www.indianredcross.org/program/firstaid/). Page numbers above are the manual's printed numbers, 2 less than the PDF's | Every first-aid clip except the cold steps, which also use DGHS |
| Delhi DGHS, *Protect yourself from cold wave* (public health advisory) | [PDF](https://dgehs.delhi.gov.in/sites/default/files/DGHS/circulars-orders/phii.pdf): page 1 English, page 2 Hindi | `result_green_elder`, `fa_cold`, the cold note in `fa_breathing_hard` |
| NCDC / MoHFW, *SAANS 2025 Guidance Note* | [PDF](https://ncdc.mohfw.gov.in/uploads/pdf/SAANS%202025%20Guidance%20Note.pdf): the charts for ASHA home visits, PDF pp.14–16 | `result_red`, `result_yellow`, `result_green_child` |
| MoHFW, *F-IMNCI Chart Booklet 2023* | [PDF](https://nhm.gov.in/images/pdf/programmes/child-health/guidelines/Revised-F-IMNCI-Modules-2023/FIMNCI-Chart-Booklet-2023.pdf): Chart 3.2 (p.14), Chart 10.3 (p.60) | `result_green_child`, finding 2 |

Each clip was checked against the text of these documents on Sat 19 Dec. The Hindi is A's; the source wording is quoted where the clip follows it closely. These are rules and first aid from published guidance, not reviewed by a clinician (row 13).
