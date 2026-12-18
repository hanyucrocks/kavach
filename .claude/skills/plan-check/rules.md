# Winter Hacks 2026: rules and judging

This summarises the official pages, read on Thu 17 Dec 2026. The rules page says it was last updated on 16 Dec. Re-read both pages before submitting, because they can change:

- https://www.wemakedevs.org/aws/winter
- https://www.wemakedevs.org/aws/winter/rules

## Judging criteria

There are five criteria, with no published weights. One panel scores every project against the same criteria. There is no live demo: judges score only what is submitted.

| Criterion | What the page asks | Where Kavach scores it |
|---|---|---|
| Idea and impact | Who it is for, and why they would use it this season | Cover-page numbers (§0): pneumonia deaths, SAANS, 10.40 lakh ASHAs, the 47% benchmark. Use them in the video's first 25 s and at the top of the writeup |
| Built on AWS | "Using an AWS open-source project or AWS services is mandatory to win a prize." It must be shown in the video, not just named in the writeup | The Step Functions graph moving, the 6 PM Scheduler, DynamoDB items and webhook logs, live in the video (v2 §14, 2:24–2:55). SAM itself is an AWS open-source tool |
| Design and usability | "Would someone who isn't on your team know what to do with it?" | 3-screen ASHA flow; colour + icon + word; Hindi audio; the quality gate's plain retry message. Test with someone outside the team |
| Execution | "Does it work? Not perfect, not polished. Working." and "One feature that runs beats five that almost do." | The full loop working end to end beats breadth. Use the cut order in §12 early |
| Demo video | Up to 3 minutes: what it does, who it's for, where AWS fits | Shot list in §14, aiming for under 2:55 |

Projects built locally and projects deployed on AWS are scored with the same care.

## Submission

The submission has three parts:

1. **Public repository.**
2. **Demo video:** on YouTube, public or unlisted, under 3 minutes, and it must show AWS. Check that the link opens in a signed-out browser.
3. **Short writeup:** the problem, the build, and where AWS fits. List the AI coding tools used, and credit everything not made by the team, with a licence that allows its use.

| Item | Rule | Kavach status (17 Dec) |
|---|---|---|
| Deadline | The form closes at midnight IST on Sun 20 Dec, and deadlines are strict. The plan's own target is 20:00 | Keep 20:00. The 4 hours after it are buffer |
| Clock start | Thu 17 Dec, 08:00 IST. Work begun before then doesn't qualify | Repo created 08:53 IST, first commit 08:52 IST: OK |
| Repo history | A history that doesn't match the event dates disqualifies the whole team | Don't rebase onto, or import, anything older |
| Repo visibility | Must be public at submission | **Private now.** Make it public before submitting, and decide first whether the plans (`docs/kavach-plan.pdf`, v1, and `docs/kavach-plan-v2.pdf`) should be public. Deleting it later leaves it in history |
| Student status | Mandatory for each member; faking it disqualifies. Can be done before or after submitting | Both members to check |
| Team | 1 to 4 people, each registered with their own account; 18 or older; university students in India | |
| Submitting | Once per team, through the hackathon's form | |

## Prizes

Prizes are AWS credits: $3,000 for first place, and $1,000 each for 2nd to 8th. Everyone who submits gets a certificate. The top 10 students get fast-track Amazon interviews, but that is decided separately from the prizes.
