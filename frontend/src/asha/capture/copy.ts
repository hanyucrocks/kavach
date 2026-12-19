/**
 * Every word the capture screens show. Hindi first, English second, as on the other screens.
 * Checked in Saturday's UI copy check (v2 section 12; PLAN-CHANGES row 49, Sat 19 Dec).
 */
import type { RefusalReason } from "@/lib/api-types"

import type { PreflightIssue } from "./preflight.ts"

export interface Line {
  hi: string
  en: string
}

export const COPY = {
  consentTitle: { hi: "कैमरे से साँस गिनने की अनुमति", en: "Permission to count breaths with the camera" },
  consentBody: {
    hi: "60 सेकंड तक फ़ोन पेट की हलचल देखेगा। वीडियो न सेव होता है, न कहीं भेजा जाता है; सिर्फ़ हलचल के अंक भेजे जाते हैं। चेहरा फ़्रेम में न रखें।",
    en: "For 60 seconds the phone watches the tummy move. The video is never saved or sent anywhere; only the movement numbers are sent. Keep the face out of the picture.",
  },
  // An elder consents for themself; the family consents for a child.
  consentCheck: { hi: "मरीज़ या परिवार ने अनुमति दी", en: "The patient or the family agreed" },
  consentAgree: { hi: "कैमरा खोलें", en: "Open the camera" },
  consentDecline: { hi: "कैमरा नहीं, हाथ से गिनें", en: "No camera: count by hand" },
  indicator: { hi: "कैमरा चालू · वीडियो सेव नहीं होता", en: "Camera on · video not saved" },
  opening: { hi: "कैमरा खुल रहा है…", en: "Opening the camera…" },
  aim: { hi: "बगल से फ़िल्म करें, स्क्रीन पर पेट के ऊपरी किनारे पर टैप करें", en: "Film from the side; tap the top edge of the tummy on screen" },
  start: { hi: "60 सेकंड की गिनती शुरू करें", en: "Start the 60-second count" },
  startAnyway: { hi: "फिर भी शुरू करें", en: "Start anyway" },
  torch: { hi: "टॉर्च", en: "Torch" },
  holdStill: { hi: "फ़ोन स्थिर रखें…", en: "Hold the phone still…" },
  shaking: { hi: "फ़ोन हिल रहा है, स्थिर रखें", en: "The phone is moving: hold it still" },
  counting: { hi: "गिनती हो रही है…", en: "Counting…" },
  tryAgain: { hi: "फिर से कोशिश करें", en: "Try again" },
  byHand: { hi: "हाथ से गिनें", en: "Count by hand" },
  // The name is kept because Measure.tsx uses it. The Fri 12:00 go/no-go passed (v2 section 6;
  // validation/session-log.md), so the camera count is no longer labelled experimental. The line
  // is the one the Result screen and the WhatsApp footer use.
  experimental: { hi: "साँस गिनने में मदद, यह निदान नहीं है", en: "Counting aid, not a diagnosis" },
  perMin: { hi: "साँस / मिनट", en: "breaths / min" },
  noCamera: { hi: "कैमरा नहीं खुला। हाथ से गिनें।", en: "The camera didn't open. Count by hand." },
  offline: { hi: "इंटरनेट नहीं है। कैमरे की गिनती के लिए इंटरनेट चाहिए, अभी हाथ से गिनें।", en: "No internet. The camera count needs a connection; count by hand for now." },
  unreachable: { hi: "कैमरे की गिनती अभी नहीं हो पाई। फिर से कोशिश करें या हाथ से गिनें।", en: "The camera count didn't go through. Try again, or count by hand." },
  tapTitle: { hi: "हाथ से गिनती", en: "Count by hand" },
  tapHelp: { hi: "पूरे 60 सेकंड, हर बार पेट ऊपर उठने पर एक बार टैप करें", en: "For the full 60 seconds, tap once each time the tummy rises" },
  tapStart: { hi: "शुरू करें", en: "Start" },
  tapButton: { hi: "साँस", en: "Breath" },
  tapRestart: { hi: "दोबारा गिनें", en: "Count again" },
  // Added in the capture polish (Sat 19 Dec): labels on the camera picture and screen-reader lines.
  tummyBox: { hi: "पेट", en: "Tummy" },
  ready: { hi: "तैयार है, गिनती शुरू करें", en: "Ready: start the count" },
  waveCaption: { hi: "पेट की हलचल", en: "Tummy movement" },
  countStarted: { hi: "गिनती शुरू हो गई", en: "The count has started" },
  // Added after the judge review (Sat 19 Dec). The Hindi still needs a native check.
  stillBox: { hi: "स्थिर", en: "Still" },
  interrupted: { hi: "गिनती बीच में रुक गई। यह स्क्रीन खुली रखें और फिर से गिनें।", en: "The count was interrupted. Keep this screen open and count again." },
} satisfies Record<string, Line>

/** Lines with a number in them. */
export const COPY_N = {
  secondsLeft: (n: number): Line => ({ hi: `${n} सेकंड बाकी`, en: `${n} seconds left` }),
  tryOf: (n: number, of: number): Line => ({ hi: `कोशिश ${n} / ${of}`, en: `Try ${n} of ${of}` }),
  perMin: (n: number): Line => ({ hi: `${n} ${COPY.perMin.hi}`, en: `${n} ${COPY.perMin.en}` }),
}

/** Before counting: what to fix, in plain words. */
export const PREFLIGHT_HELP: Record<PreflightIssue, Line> = {
  too_dark: { hi: "रोशनी कम है। टॉर्च चालू करें या रोशनी में जाएँ।", en: "Too dark. Turn the torch on, or move to the light." },
  // Winter: only move the blanket for the count, then cover the person again.
  nothing_to_track: { hi: "कंबल थोड़ा सरकाएँ ताकि पेट का किनारा दिखे; गिनती के बाद फिर ढक दें।", en: "Move the blanket a little to show the tummy's edge; cover them again after." },
  no_still_area: { hi: "बिस्तर या तकिया भी फ़्रेम में रखें।", en: "Keep the bed or a pillow in the picture too." },
}

/** Too dark on a phone whose torch the browser can't switch: there is no torch button to point at. */
export const TOO_DARK_NO_TORCH: Line = { hi: "रोशनी कम है। उजाले में जाएँ या बत्ती जलाएँ।", en: "Too dark. Move to the light, or switch a light on." }

/** After a refusal from POST /measure: what to do differently next time. */
export const REFUSAL_HELP: Record<RefusalReason, Line> = {
  phone_moving: { hi: "फ़ोन हिल रहा था। कोहनी टिकाकर फ़ोन स्थिर रखें।", en: "The phone moved. Rest your elbow and hold it still." },
  // measureFn also gives this reason when the breaths are uneven and nobody moved (session log, set 1).
  person_moving: { hi: "मरीज़ हिल रहे थे, या साँसें एक जैसी नहीं थीं। शांत होने पर फिर से गिनें।", en: "The patient moved, or the breaths were uneven. Count again once they are calm." },
  weak_signal: { hi: "साँस साफ़ नहीं दिखी। बगल से, तिरछा (लगभग 45° पर) फ़िल्म करें।", en: "The breathing wasn't clear. Film from the side, at an angle of about 45°." },
}
