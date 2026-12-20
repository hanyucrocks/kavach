# Demo video: script and shot list

For both members, Sun 20 Dec. It follows plan v2 §14 (p.25), changed where the app differs from the plan. **Target 2:45. The limit is 3:00.**

- **Voice-over:** A, in English, recorded by 14:00. Hindi stays on screen, with English subtitles.
- **Footage:** everything in the shared folder by 15:00. Shoot the camera shots in daylight (sunset is 17:17).
- **Edit:** B. First cut watched together at 18:00.

## Script

| # | Time | On screen | Voice-over | Who films |
|---|---|---|---|---|
| 1 | 0:00–0:14 | The ASHA's phone buzzes; the WhatsApp list opens. Captions: "Recreated scene, played by the team" and "Simulated forecast" | It will drop to five degrees tonight. At six, Meena, a village health worker, gets a WhatsApp message: these are the homes to check first. | A |
| 2 | 0:14–0:30 | The ASHA app's watch list, then the slide `docs/video/problem.png` | Pneumonia causes about one in six deaths among Indian children under five. Fast breathing is a key sign, but health workers counting by eye get close only about half the time. | A; slide ready |
| 3 | 0:30–0:42 | Scroll the list: urgent home first, the reasons, "Simulated forecast" | Kavach ranks the homes by who is most at risk in the cold, and says why. Urgent cases always come first. | A |
| 4 | 0:42–1:08 | Split screen: the phone and a second camera. Consent, the "Camera on · video not saved" label, the wave beside the metronome, then the number | At the door, she asks permission. Her phone camera watches the tummy rise and fall for sixty seconds, and evens out small hand movements. The video never leaves the phone. Only movement numbers go to AWS, which counts them two ways. | A + volunteer |
| 5 | 1:08–1:18 | The phone is shaken; the refusal and its instruction | If the phone shakes, it refuses to guess. It tells her what to fix, and after two tries she counts by hand. | A + volunteer |
| 6 | 1:18–1:28 | Same elder: a danger sign is ticked, See result, RED | The count is normal, but the patient is confused. Any danger sign means red, whatever the count. | A |
| 7 | 1:28–1:50 | Three panes: the CHO's WhatsApp, the Step Functions graph, the ASHA's phone. The CHO taps **आज लाएँ**; the graph moves; the reply arrives | The health officer gets the case on WhatsApp, and taps once: bring the patient in today. That tap wakes a waiting Step Functions workflow, and Meena gets the answer in Hindi. | B films WhatsApp and the graph; A the ASHA's phone |
| 8 | 1:50–2:02 | The block officer's phone gets the escalation; then "Couldn't reach" on another home | If nobody answers, the block officer is told. And a home nobody could reach is never marked safe. | B, then A |
| 9 | 2:02–2:12 | An emergency sign is ticked; the emergency screen opens with the DEMO banner; a call button is tapped; the CHO's alert arrives | In an emergency, the ambulance numbers come first, and the health officer is alerted at once. | A, B for the alert |
| 10 | 2:12–2:22 | `validation/accuracy.png`, full screen | We tested the camera on one adult with a metronome. All eight counts were within one breath. It refused seven of fifteen attempts. | Ready |
| 11 | 2:22–2:42 | Laptop: the architecture diagram (README, on GitHub), the 6 PM schedule, a DynamoDB item changing status, the webhook log | It all runs on AWS: Amplify and API Gateway, seven Lambda functions, DynamoDB, Step Functions for every referral, and EventBridge Scheduler at six each evening. | B |
| 12 | 2:42–2:47 | The landing page's first screen, or the watch list. Caption: "Counting aid, not a diagnosis" | Kavach. Knock first, where the cold hits hardest. | B |

## Filming notes

- **Shots 4 to 7 are one visit.** Pick one elder on the list (aged 60+), breathe at about 20 a minute, tick one danger sign ("उलझन · Confusion" matches the voice-over), and the same case goes to the CHO.
- **The CHO has 60 seconds to tap** after the visit is saved. After that, the demo escalates to the block officer. That is what shot 8 needs, so use a second case for it and don't answer.
- **Film adults only.** The patient is a consenting adult, with the face out of the camera's frame.
- **Shot 9 is safe.** Demo mode records the tap and dials nothing.
- **Finish the app footage before 18:00.** The 6 PM run replaces the simulated list with the real forecast.

## If something isn't ready

- **The WhatsApp tap doesn't work by 11:30:** in shot 7, film the case alert arriving, then the CHO answering with **आज लाएँ** on the block view. Change the voice-over to: "The health officer gets the case on WhatsApp, and answers from the dashboard with one tap: bring the patient in today." Say the same in the writeup and README.
- **The video runs long:** shorten shot 2, then drop "Couldn't reach" from shot 8. Never cut shots 7 and 11.

## Before uploading

- [ ] Under 3:00
- [ ] Phone numbers, the AWS account ID and ARNs are blurred in every shot
- [ ] "Recreated scene", "Simulated forecast" and the DEMO banner can be read
- [ ] Any music has a licence, and is credited in the README and the video description
- [ ] Uploaded to YouTube as unlisted, and the link opens in a signed-out browser
