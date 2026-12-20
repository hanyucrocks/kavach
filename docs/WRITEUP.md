# Submission writeup

For the judges: paste everything below the line into the form. **Before pasting:**

- [x] The WhatsApp tap worked in Sunday's run. If not, use the fallback sentence in [VIDEO.md](VIDEO.md).
- [ ] The follow-up visit has closed a case on the deployed app. If it hasn't, end step 3 at "Two days later she is reminded to go back.", and add "closing a case from the follow-up visit" to the planned list.
- [ ] The video link is filled in, and all the links open signed out.

---

**Kavach: a winter shield for children and elders, run from the ASHA worker's phone**

**The problem**

On a cold night, the people most at risk are small children and elders at home. In India the first person to reach them is the ASHA, a village health worker on foot. Three things go wrong. She has to guess which homes to visit first. Fast breathing is a key sign of pneumonia, but a review found that health workers' counts were within 3 breaths a minute of the true rate only 47% of the time. And after she refers someone, she may never hear what happened next. Pneumonia causes 16.31% of deaths in Indian children under five.

**What we built**

1. **A watch list at 6 PM.** On a cold night, Kavach ranks the homes in her village by risk and sends her the list on WhatsApp. The app gives the reasons for each home.
2. **A breath count by camera.** Her phone watches the tummy for 60 seconds. If the reading is shaky, Kavach refuses it and says what to fix. After two refusals she counts by hand. Any danger sign means at least RED, whatever the count. At the visit she can also record what a cold home needs, such as blankets or safer heating, and the dashboard lists those homes.
3. **A referral that can't go quiet.** The health officer (CHO) gets the case on WhatsApp and answers with one tap, and the ASHA gets the advice in Hindi. If nobody answers in time, the block officer is alerted. Two days later she is reminded to go back, and that visit closes the case: the care happened, or it didn't and why. A home nobody reached is never marked safe.
4. **An emergency screen** with the ambulance numbers first, which works offline.

The hard part was getting a count we could trust from a hand-held phone. The phone measures how far the tummy moves, subtracts the movement of the background, and sends only those numbers. The cloud counts them two ways, and gives no number unless the two agree.

In our first test, all 8 counted readings were within 1 breath a minute of a metronome, and 7 of 15 attempts were refused. That was one adult team member breathing to a metronome, not patients, and on the first version of the camera tracker. Kavach is a counting aid, not a diagnosis.

**Where AWS fits**

- **EventBridge Scheduler** starts the watch list at 6 PM every evening.
- **Lambda** (7 functions) ranks homes, counts breaths, works out the triage, and sends and receives WhatsApp messages.
- **Step Functions** runs each referral: it waits for the health officer's tap, escalates if none comes, and sends the follow-up reminder. A second workflow follows each emergency.
- **DynamoDB** stores the homes, visits, referrals and lists.
- **API Gateway** and **Amplify Hosting** serve the app, the dashboard and the WhatsApp webhook.
- **Parameter Store** holds the secrets. The whole stack is defined with **AWS SAM**.

**What's simulated or planned**

The village, its people and the staff are made up. The cold night in the video is a simulated forecast. The scheduled run reads the live one, but on a warm night demo mode uses a simulated 5 °C night, labelled in the app, so there is always a list to try. Demo mode shortens the waits and never calls an ambulance. Login and Hindi audio are planned, not built. The test number sends WhatsApp messages only to the team's phones.

**AI tools:** Claude Code (Anthropic), for code, tests and docs; and the ui-ux-pro-max design skill.

**Credits:** weather data by Open-Meteo.com (CC BY 4.0); WhatsApp Cloud API by Meta. The medical rules come from SAANS 2025, F-IMNCI 2023, NICE CG191, the Delhi DGHS cold-wave advisory and, for slow breathing, IMNCI, NHS England PEWS and RCP NEWS2. No clinician has reviewed them. Open-source libraries and fonts are credited in the README.

**Links**

- Video: [add the YouTube link]
- Code: https://github.com/hanyucrocks/kavach
- Tour: https://main.d147n7se5ruzje.amplifyapp.com/landing/
- App: https://main.d147n7se5ruzje.amplifyapp.com
