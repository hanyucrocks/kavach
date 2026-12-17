// Runs the phone's motion code (frontend/src/asha/capture/motion.ts) on inputs from
// tests/test_capture_parity.py, so the test can compare it with extract.py.
// Node 23.6+ runs the TypeScript file directly (type stripping); no packages needed.
//
// stdin:  {"gray": {"rgba": [...]},
//          "track": {"w": W, "h": H, "crops": [[...], ...]},
//          "finish": {"times": [...], "tum": [...], "bg": [...], "nominal": 30, "trimStart": 2, "trimEnd": 1}}
// stdout: the same keys with the phone's results.
import { readFileSync } from "node:fs"

import { finishSignal, rowProfile, toGray, Tracker } from "../frontend/src/asha/capture/motion.ts"

const input = JSON.parse(readFileSync(0, "utf8"))
const out = {}

if (input.gray) out.gray = Array.from(toGray(input.gray.rgba))

if (input.track) {
  const { w, h, crops } = input.track
  let tracker = null
  out.track = crops.map((crop) => {
    const p = rowProfile(crop, w, h)
    tracker ??= new Tracker(p)
    return tracker.update(p)
  })
}

if (input.finish) {
  const f = input.finish
  out.finish = finishSignal(f.times, f.tum, f.bg, f.nominal, f.trimStart, f.trimEnd)
}

process.stdout.write(JSON.stringify(out))
