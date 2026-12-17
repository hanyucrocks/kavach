// The capture module (Member A): what Member B imports into the Measure and Result screens.
// See README.md in this folder.
export { BreathCapture, COUNT_SECONDS, type BreathCaptureProps } from "./BreathCapture.tsx"
export { TapCounter } from "./TapCounter.tsx"
export { LiveWave } from "./LiveWave.tsx"
export { REFUSAL_HELP, PREFLIGHT_HELP, COPY, type Line } from "./copy.ts"
export {
  AGREE_BPM,
  ALGO_VERSION,
  countForTriage,
  withHandCount,
  type CaptureOutcome,
  type Quality,
  type Verification,
} from "./outcome.ts"
export { postMeasure, MeasureUnreachable } from "./api.ts"
