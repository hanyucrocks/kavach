/**
 * Every word the capture screens show. Hindi first, English second, as on the other screens.
 * The Hindi is a draft by A's assistant: check it in Saturday's UI copy check (v2 section 12).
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
    hi: "60 सेकंड तक फ़ोन पेट की हलचल देखेगा। वीडियो इसी फ़ोन पर रहता है और सेव नहीं होता। चेहरा फ़्रेम में न रखें।",
    en: "For 60 seconds the phone watches the tummy move. The video stays on this phone and is not saved. Keep the face out of the picture.",
  },
  consentCheck: { hi: "परिवार ने अनुमति दी", en: "The family agreed" },
  consentAgree: { hi: "कैमरा खोलें", en: "Open the camera" },
  consentDecline: { hi: "कैमरा नहीं, हाथ से गिनें", en: "No camera: count by hand" },
  indicator: { hi: "कैमरा चालू · वीडियो सेव नहीं होता", en: "Camera on · video not saved" },
  opening: { hi: "कैमरा खुल रहा है…", en: "Opening the camera…" },
  aim: { hi: "बगल से, पेट के ऊपरी किनारे पर टैप करें", en: "From the side, tap the top edge of the tummy" },
  start: { hi: "60 सेकंड गिनती शुरू करें", en: "Start the 60-second count" },
  startAnyway: { hi: "फिर भी शुरू करें", en: "Start anyway" },
  torch: { hi: "टॉर्च", en: "Torch" },
  holdStill: { hi: "फ़ोन स्थिर रखें…", en: "Hold the phone still…" },
  shaking: { hi: "फ़ोन हिल रहा है, स्थिर रखें", en: "The phone is moving: hold it still" },
  counting: { hi: "गिनती हो रही है…", en: "Counting…" },
  tryAgain: { hi: "फिर से कोशिश करें", en: "Try again" },
  byHand: { hi: "हाथ से गिनें", en: "Count by hand" },
  experimental: { hi: "प्रयोगात्मक गिनती · निदान नहीं", en: "Experimental count · not a diagnosis" },
  perMin: { hi: "साँस / मिनट", en: "breaths / min" },
  noCamera: { hi: "कैमरा नहीं खुला। हाथ से गिनें।", en: "The camera didn't open. Count by hand." },
  offline: { hi: "इंटरनेट नहीं है। कैमरे की गिनती के लिए इंटरनेट चाहिए, अभी हाथ से गिनें।", en: "No internet. The camera count needs a connection; count by hand for now." },
  unreachable: { hi: "गिनती का सर्वर नहीं मिला। फिर से कोशिश करें या हाथ से गिनें।", en: "Couldn't reach the counter. Try again, or count by hand." },
  tapTitle: { hi: "हाथ से गिनती", en: "Count by hand" },
  tapHelp: { hi: "पूरे 60 सेकंड, हर साँस पर एक बार टैप करें", en: "For the full 60 seconds, tap once for every breath" },
  tapStart: { hi: "शुरू करें", en: "Start" },
  tapButton: { hi: "साँस", en: "Breath" },
  tapRestart: { hi: "दोबारा", en: "Restart" },
} satisfies Record<string, Line>

/** Before counting: what to fix, in plain words. */
export const PREFLIGHT_HELP: Record<PreflightIssue, Line> = {
  too_dark: { hi: "रोशनी कम है। टॉर्च चालू करें या रोशनी में जाएँ।", en: "Too dark. Turn the torch on, or move to the light." },
  nothing_to_track: { hi: "पेट का किनारा दिखाएँ, कंबल हटाएँ।", en: "Show the tummy's edge; move the blanket." },
  no_still_area: { hi: "बिस्तर या तकिया भी फ़्रेम में रखें।", en: "Keep the bed or a pillow in the picture too." },
}

/** After a refusal from POST /measure: what to do differently next time. */
export const REFUSAL_HELP: Record<RefusalReason, Line> = {
  phone_moving: { hi: "फ़ोन हिल रहा था। कोहनी टिकाकर फ़ोन स्थिर रखें।", en: "The phone moved. Rest your elbow and hold it still." },
  person_moving: { hi: "व्यक्ति हिल रहे थे। शांत होने पर फिर से गिनें।", en: "The person moved. Count again once they are calm." },
  weak_signal: { hi: "साँस साफ़ नहीं दिखी। बगल से, लगभग 45° पर फ़िल्म करें।", en: "The breathing wasn't clear. Film from the side, at about 45°." },
}
