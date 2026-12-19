# Validation session log

Written during each session, reading by reading: the record of what happened at the time (plan v2 §14; PLAN-CHANGES rows 12 and 43). A reading can be left out of the results only for a slip written here when it happened.

Columns:
- **Saved (IST):** when Save signal was tapped; the file name carries the same time (`p133008_25.json` = 13:30:08).
- **Hand:** the volunteer's 60 s count of tummy rises.
- **Refusals before:** refusals on the same consent, before this result.

## Fri 18 Dec, set 1: lying, black t-shirt, plain light wall, daylight; phone hand-held by the volunteer

The metronome played on the Mac's speakers, so everyone in the room heard the tones: hand counts in this set are **not blind** to the metronome.

| # | Saved (IST) | Rate | Result | FFT | Peaks | Conf | Samples @ fps | Hand | Refusals before | File | Slips / notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | before 13:17 | 20 | refused: person moving | | | | | ? | | not saved | First attempt of the session |
| 1 | 13:21:38 | 20 | **20** | 20.1 | 20.1 | 0.96 | 1799 @ 29.97 | 20* | none | `p132138_20` | Consent 13:17:54. Go/no-go passed |
| 2 | 13:30:08 | 25 | **25** | 24.9 | 25.3 | 0.90 | 1801 @ 30.00 | 25* | 1 × person moving (not saved) | `p133008_25` | Consent 13:25:59 |
| 3 | 13:38:56 | 16 | **15** | 15.9 | 13.4 | 0.51 | 1801 @ 30.01 | 16* | none | `p133856_16` | Consent 13:36:43. Weak pass: the estimates are 2.5 apart; peak counting probably missed shallow breaths |
| 4 | 13:43:33 | 30 | **30** | 30.0 | 29.9 | 0.68 | 1801 @ 30.02 | 30* | none | `p134333_30` | Consent 13:41:37. The estimates agree; confidence is lower because the breathing peak was less dominant |
| 5 | 13:50:05 | 12 | **13** | 12.1 | 13.2 | 0.47 | 1801 @ 30.01 | 12* | none | `p135005_12` | Consent 13:46:21. At the counter's lower limit (12/min) and still passed. FFT within 0.1 of the rate; the error is from peak counting (as in #3). Tuning idea (row 19): trust the FFT more when the two disagree; test it on Saturday's sets, not these |
| 6a | 13:53:59 | 35 | refused: person moving | 35.0 | 28.1 | | 1801 | 35* | | `p135359_35` | Tiny breaths for the first ~20 s, then big ones: the peak counter's one threshold for the whole minute missed the small breaths. Rhythm on pace (halves 0.2) |
| 6b | 13:57:19 | 35 | refused: **phone moving** | 35.0 | 34.1 | | 1801 | 35* | 1 | `p135719_35` | Background ratio 0.94 (limit 0.6): the phone moved nearly as much as the small breaths. A remembered "person moved"; the counter says phone |
| 6c | 13:59:31 | 35 | refused: person moving | 34.8 | 20.1 | | 1801 | 35* | 2 | `p135931_35` | Big and small breaths mixed; only the big ones counted. Saved twice: duplicate `p140043_35` removed (identical bytes) |
| 6d | 14:09:04 | 35 | refused: person moving | 35.2 | 22.3 | | 1801 @ 30.01 | 35* | new consent | `p140904_35` | Last try at 35, after a rest, aiming for even moderate breaths. Even and on pace for ~48 s, then 3 swings ~10× a breath at 48–56 s (a shift or a sigh): halves 17.4 apart, so this refusal was **correct**. The swings also raised the peak threshold for the whole minute, hiding the earlier breaths. 4 of 4 attempts at 35 refused: moved on to 40 |
| 6e | 14:25–14:28 | 35 | refused: phone moving | | | | | | none | not saved | Retry of 35 after set 1, with light even breaths. Refused on phone movement (volunteer's hands), then retried |
| 6f | 14:28:36 | 35 | **34** | 34.8 | 32.9 | 0.48 | 1802 @ 30.01 | 35* | 1 × phone moving | `p142836_35` | Consent 14:25:07. Passed with even breaths, which confirms the diagnosis: depth, not rate. Peak counting still a little low (32.9). Saved twice: duplicate `p142904_35` removed (identical bytes) |
| 7 | 14:12:27 | 40 | **40** | 40.0 | 40.0 | 0.89 | 1801 @ 30.01 | 40* | none | `p141227_40` | Consent 14:10:26. First try, after 2–3 min rest; light, even breaths. Faster than 35 and clean, so the 35 refusals came from uneven depth, not from the rate |
| 8 | 14:15:29 | 45 | **44** | 44.9 | 43.8 | 0.76 | 1800 @ 30.01 | 45* | none | `p141529_45` | Consent 14:13:46. First try; light, even breaths. Fastest rate passed |
| 9 | 14:23:14 | 25 shaken | refused: **phone moving** (correct) | 12.8 | 8.5 | | 1801 @ 30.01 | 25* | none | `p142314_25` | Volunteer wobbled the phone gently for the whole minute. Refused with "The phone moved. Rest your elbow and hold it still." Expect: refuse |

\* Hand counts: the volunteer and A both counted every reading, and both counts matched the metronome every time (confirmed by A after the set). Tones on speakers, so the counts are not blind.

**Check at 14:05, after 6a–6c.** The FFT estimate was within 0.2 of the metronome in all 8 saved readings, refusals included, and the halves always agreed, so the rhythm was on pace. The errors and refusals come from the peak counter: with one prominence threshold for the whole minute (1 × the std of the trace), uneven breath depth hides the small breaths. For the rest of set 1: even, moderate breaths. To test after the session (row 19): a prominence threshold that adapts across the minute, and autocorrelation as a third estimate; judge any change on Saturday's sets. Also: a disagreement between the two estimates is reported as "person moving" even when nobody moved; the mapping is SPEC §6 item 5, to settle with B.

**Set 1 summary (14:30).** 16 attempts. Steady readings: **8 counted, every one within ±1/min** of the metronome (12–45/min; 4 exact); 7 refused: 2 at 35/min from uneven breath depth (6a, 6c; no one moved), 1 at 35/min from a real movement (6d; correct), 2 at 35/min from phone movement (6b saved, 6e not), and 2 first attempts at 20 and 25 that weren't saved. Refusal rate: 7 of 15 attempts (47%); the writeup should give this attempts figure. Shaken: 1 of 1 refused, as it should be. 35/min passed once breaths were even, as 40 and 45 did first time. Sets 2–3 and the rig: Saturday 8–14, after tuning on this set, so they are a fair test.

**Results (`run.py --plot`, 14:35).** 13 saved readings; 2 duplicate saves removed (`p140043_35`, `p142904_35`). Counted: 8 of 12 steady readings; mean absolute error 0.5/min, worst 1/min; within ±2, ±3 and ±5/min: 100% (health workers: 39%, 47%, 67%). Refusal rate over saved readings: 4 of 12 (33%); over all attempts, including the 3 refused attempts that weren't saved: 7 of 15 (47%). Shaken: 1 of 1 refused. Hand counts: 12 of 12. Fri 12:00 go/no-go (plan v2 §6): **PASS**, 8 of 8 phone readings within ±3/min. Validation set: 13 of 30+.

**Tracker note (added Fri 18 Dec, 17:40).** Set 1 ran on `camera-v1`. Its tracker scored each shift by a raw dot product, which on a smooth gradient, such as the plain light wall here, picks the end of the search every frame: the background in `p135005_12` walked 6 px a frame, 10,799 px in the minute. The counts above stand, because the counter keeps only 12–90/min and a steady walk falls outside that. But the phone's "hold it still" warning would have shown for 99.9% of `p135005_12` and 51% of `p133856_16`, both accepted, and the live wave drifted. From set 2 on, readings are `camera-v2`: normalised correlation (PLAN-CHANGES row 46). Don't pool v1 and v2 numbers without saying so.
