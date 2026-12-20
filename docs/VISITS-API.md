# `POST /visits`: the hand-off from the Measure screen to the Result screen

- **Status:** proposed by B, Thu 17 Dec. It goes into SPEC §1 with the D2 `spec:` commit, once A agrees.
- **Built in:** visitsFn on `b/api` ([app.py](../backend/functions/visits/app.py), `validate_visit()`).

A's Measure screen builds this body. B's Result screen sends it, or queues it when offline, and shows the response.

## Request

```jsonc
{
  "visitId": "V-01JF6Q8ZK3M2",       // made on the phone, "V-" + 6–64 letters, digits or dashes; reused on every retry
  "personId": "P-001",
  "ashaId": "S-ASHA-01",
  "ts": "2026-12-18T07:40:00+05:30",  // when the ASHA saved it, ISO-8601
  "outcome": "SEEN",                  // SEEN | UNREACHABLE (default SEEN)

  // SEEN only
  "dangerSigns": ["chest_indrawing"], // sign ids from backend/functions/visits/triage_rules.json; [] if none
  "measurement": { ...CaptureOutcome },  // A's type, frontend/src/asha/capture/outcome.ts, unchanged; null if no count
  "clientTriage": "RED",              // optional: the app's offline triage, only logged if it differs

  // SEEN only, a follow-up visit: see "Follow-up visits" below
  "referralId": "R-01JF6Q8ZK3M2",     // the earlier referral
  "careReceived": true,               // required with referralId: did the care the CHO advised happen?
  "notCompletedReason": "fog",        // required when careReceived is false: no_transport | fog | cost | refused | other

  // UNREACHABLE only
  "attemptNote": "nobody_home",       // nobody_home | refused | other
  "caregiverAsked": false
}
```

`measurement` is `CaptureOutcome` as it stands. The server checks the following:

- `method` is `camera` or `tap`.
- `breathsPerMin` is 1 to 150, and so is `manualBpm` when given.
- `quality` is `PASS`, `REFUSED` or `NOT_USED`.
- `verification` is `UNVERIFIED`, `CONFIRMED`, `DISAGREED` or `MANUAL`.
- `refusals[]` holds only the three refusal reasons.
- `confidence` is 0 to 1.
- A camera count needs `consentAt`.

It keeps `estimates` and `algoVersion` as they come.

## Response

`201` for a new visit. `200` with `"duplicate": true` when the same `visitId` comes again (a queue retry); the body is the stored result.

```jsonc
{
  "ok": true,
  "visitId": "V-01JF6Q8ZK3M2",
  "outcome": "SEEN",
  "triage": "RED",                  // EMERGENCY | RED | YELLOW | GREEN; null for UNREACHABLE
  "reasons": ["sign:chest_indrawing"],
  "countForTriage": 58,             // the count that gives the worse triage; if they agree, the higher (triage_counts)
  "referralId": "R-01JF6Q8ZK3M2",   // set on RED or YELLOW: ReferralFlow has started (once per visit)
  "closedReferral": null,           // a follow-up visit: {"referralId", "status"} of the referral it closed
  "openEmergency": false,           // true on EMERGENCY: the app opens emergency mode and calls POST /emergency
  "handCountNeeded": false,         // true: see "Hand-count backstop" below
  "rulesVersion": "draft-2026-12-20",
  "duplicate": false
}
```

The server recomputes triage from the person's stored `ageGroup`, so the app never sends `ageGroup` here.

**Times.** `ts` needs a time-zone offset (`+05:30` or `Z`). The server stores every time in UTC, so times compare correctly.

**Signs never cause a refusal** (PR #6 review). These cases still count as at least RED, and the server logs their ids:

- a sign from another age band, for example when the phone's copy of the age group is stale;
- a sign id the rules file doesn't know.

An emergency sign is always EMERGENCY.

**Hand-count backstop** (v2 §6: a camera count is never the only evidence for a referral). The backstop applies when all of these hold:

- the count comes from the camera;
- `verification` is `UNVERIFIED`;
- no sign is ticked;
- the count alone raises the triage to RED or YELLOW.

The visit is still saved (`referralHeld: "hand_count_needed"`), but no referral starts. The response has `handCountNeeded: true` and `referralId: null`. The app should take the 60 s hand count before saving, as the capture README says. If it didn't, the Result screen asks for the count, and a new visit that includes it starts the referral.

## Follow-up visits

A visit with `referralId` and `careReceived` closes that referral (PLAN-CHANGES row 30). Nothing else does, except that emergencies close with "Reached hospital?".

- `careReceived: true` sets `COMPLETED`. `false` sets `NOT_COMPLETED`, with `notCompletedReason`.
- The referral also gets `careReceived`, `closedAt` and `closedByVisitId`, and the change goes into `statusHistory`.
- It closes only if it belongs to the same person and the CHO has answered (`ADVISED` or `FOLLOW_UP_DUE`). Otherwise the visit is still saved, and `closedReferral` is `null`.
- If the person is still ill, the same visit also opens a new referral, as any visit does.

## Errors

The body is `{"ok": false, "reason", "detail"}`.

| Code | Reason | Cause |
|---|---|---|
| 400 | `bad_request` | A field is missing or out of range, or `ts` has no offset. `detail` names the field |
| 404 | `person_not_found` | |
| 409 | `conflict` | The `visitId` was already used for a different person |
| 500 | `bad_person_data` | The person's stored `ageGroup` isn't in the rules. This is a server-data bug, so the phone keeps the visit and retries |

## Values

- `ageGroup`: `lt2m`, `2to12m`, `1to5y`, `60to74y`, `75plus`.
- Sign ids: `triage_rules.json`, the same file the app mirrors for offline triage.

## The home check

Optional, on a `SEEN` visit (PLAN-CHANGES rows 29 and 77). Send only what was answered.

```jsonc
{
  "readiness": {
    "shelter": "kutcha",            // pucca | kutcha | temporary
    "warmBedding": false,
    "heating": "unsafe",            // safe | unsafe (a fire in a closed room) | none
    "outdoorExposure": false,       // sleeps or works outdoors at night
    "caregiver": true
  },
  "supportNeeded": [{"kind": "blanket"}, {"kind": "safe_heating"}]   // blanket | warm_clothes | safe_heating
}
```

- Any other field, value or kind gives `400`.
- `readiness` updates `People.homeRisk`, with `recordedAt`, for everyone in the same house, because the next cold-night list scores each of them by it. What wasn't answered keeps its old value. An older visit sent late changes nothing.
- `supportNeeded` adds `{kind, status: "REQUESTED", at}` to the person's `People.supportNeeded`, once per house and kind. Nothing marks a request as delivered yet.
- Neither one changes the triage.

`GET /summary?block=DEMO-BLOCK` lists the open requests for the block view, newest first. House codes only: the API has no login, so there are no names and no health details.

```jsonc
{
  "ok": true,
  "block": "DEMO-BLOCK",
  "supportNeeded": {
    "homes": 1,
    "byKind": {"blanket": 1, "safe_heating": 1},
    "requests": [{"householdId": "H-23", "village": "DEMO-RAMPUR", "villageName": "Rampur (demo village)", "kinds": ["blanket", "safe_heating"], "at": "2026-12-20T08:26:04+00:00"}]
  }
}
```

The demo is one block, so every village is counted whatever `block` says. Row 31's other counts (verified, unreachable, per-ASHA load) aren't built.
