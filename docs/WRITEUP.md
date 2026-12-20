# Submission writeup

For the judges: paste everything below the line into the form. **Before pasting:**

- [x] The WhatsApp tap worked on the deployed app (Sun 20 Dec, 11:47).
- [x] A follow-up visit closed a case on the deployed app (Sun 20 Dec, 21:57: care didn't happen, fog).
- [x] The video link is filled in, and it opens signed out (Sun 20 Dec, 23:40). So do the other links.

---

Kavach: a winter shield for children and elders, run from the ASHA worker's phone

The problem

On a cold night, small children and elders at home are most at risk. In India the first person to reach them is often the ASHA, a village health worker on foot. Three things go wrong:

- She has to guess which homes to visit first.
- Fast breathing is a key sign of pneumonia, which causes 16.31% of deaths in Indian children under five. But in a review of studies, health workers' counts by eye were within 3 breaths a minute of the true rate only 47% of the time.
- After she refers someone, she may never hear what happened next.

What we built

1. A watch list at 6 PM. On a cold night, Kavach ranks the homes in her village by risk and sends her the list on WhatsApp. The app gives the reasons for each home.
2. A visit that checks the person and the home. Her phone camera watches the tummy for 60 seconds and counts the breaths. If the reading is shaky, Kavach refuses it and says what to fix; after two refusals she counts by hand. Any danger sign means at least RED, whatever the count. She can also record what a cold home needs, such as blankets or safer heating.
3. A referral that can't go quiet. The health officer (CHO) gets the case on WhatsApp and answers with one tap, and the ASHA gets the advice in Hindi. If nobody answers in time, the block officer is alerted. Two days later she is reminded to go back, and that visit closes the case: the care happened, or it didn't and why. A home nobody reached is never marked safe.
4. An emergency screen with the ambulance numbers first. It opens offline, and one tap alerts both officers.

The hard part was getting a count we could trust from a hand-held phone. The phone measures how far the tummy moves, subtracts the movement of the background, and sends only those numbers. No video leaves the phone. The cloud counts the breaths two ways, and gives no number unless the two agree.

Does it work?

- On Saturday and Sunday the 6 PM run read the real forecast (9.3 °C, then 9.7 °C), made the list and sent it on WhatsApp by itself.
- One RED case went through every step on the live app. The CHO answered on WhatsApp 28 seconds after it was saved, the ASHA got the advice and then the reminder, and her follow-up closed it as "care didn't happen: fog".
- In our first camera test, all 8 counted readings were within 1 breath a minute of a metronome, and 7 of 15 attempts were refused. That was one adult team member, not patients, on the first version of the camera tracker. The app now runs a newer one, which hasn't had its own test yet.
- 303 automated tests pass.

Where AWS fits

- EventBridge Scheduler starts the watch list at 6 PM every evening.
- Lambda (7 functions) ranks homes, counts breaths, works out the triage, and sends and receives WhatsApp messages.
- Step Functions runs each referral. It waits for the CHO's tap, escalates if none comes, and sends the follow-up reminder. A second workflow follows each emergency.
- DynamoDB stores the homes, visits, referrals and lists.
- API Gateway takes every call from the app, the dashboard and WhatsApp. Amplify Hosting serves the app and the dashboard.
- Parameter Store holds the secrets, and a CloudWatch alarm goes off if a night's list fails.
- The whole backend is one AWS SAM template.

What's simulated or planned

- Kavach is a counting aid, not a diagnosis. No clinician has reviewed its rules, and no ASHA has used it yet.
- The village, its people and the staff are made up. The WhatsApp messages are real, but the test number reaches only the team's phones.
- Demo mode shortens the waits (1 minute for the CHO's reply, 2 minutes for the follow-up) and never calls an ambulance. On a warm night it uses a 5 °C night, labelled as simulated, so there is always a list to try.
- Login and Hindi audio are planned, not built.

AI tools

Claude Code (Anthropic), for code, tests, docs and editing the video; and the ui-ux-pro-max design skill. Kavach itself has no AI model in it: the count is signal processing, and the triage is a short list of published rules.

Credits

Weather data by Open-Meteo.com (CC BY 4.0). WhatsApp Cloud API by Meta. The medical rules come from SAANS 2025, F-IMNCI 2023, NICE CG191, the Delhi DGHS cold-wave advisory and, for slow breathing, IMNCI, NHS England PEWS and RCP NEWS2. Open-source libraries, fonts and icons are credited in the README.

Links

- Video: https://youtu.be/uyXqnCikTss
- App: https://main.d147n7se5ruzje.amplifyapp.com (the README has a 90-second walkthrough)
- CHO dashboard: https://main.d147n7se5ruzje.amplifyapp.com/cho/
- Tour: https://main.d147n7se5ruzje.amplifyapp.com/landing/
- Code: https://github.com/hanyucrocks/kavach
