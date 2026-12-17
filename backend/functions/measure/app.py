"""measureFn: POST /measure - motion signal in, breaths/min and confidence out, or a retry reason.

Owner: Member A. Contract: docs/SPEC.md section 1; the maths is in breath.py.
"""
import base64
import json

import breath

FN = "measureFn"
MAX_SAMPLES = 120 * 120  # 2 minutes at 120 fps; bounds the work per request


def handler(event, context):
    route = event.get("routeKey")
    try:
        req = _parse(event)
        signal, background, fps = _validate(req)
    except ValueError as e:
        _log(route, error=str(e))
        return _respond(400, {"ok": False, "error": "bad_request", "detail": str(e)})

    reading = breath.count(signal, background, fps)
    age_group = req.get("ageGroup")
    if reading.ok and age_group not in breath.FAST_BPM:
        _log(route, warn="no_fast_threshold", ageGroup=age_group)  # enum and elder threshold are TBD
    # Log gate numbers only: the body carries a personId.
    _log(route, ok=reading.ok, reason=reading.reason, **reading.metrics)

    if not reading.ok:
        return _respond(200, {"ok": False, "reason": reading.reason})
    return _respond(
        200,
        {
            "ok": True,
            "breathsPerMin": reading.breaths_per_min,
            "confidence": reading.confidence,
            "estimates": {"fft": reading.fft_bpm, "peaks": reading.peaks_bpm},
            "fastForAge": breath.fast_for_age(reading.breaths_per_min, age_group),
        },
    )


def _parse(event) -> dict:
    if "body" not in event:  # direct invoke (sam local invoke, tests): the event is the request
        return event
    body = event.get("body") or ""
    if event.get("isBase64Encoded"):
        body = base64.b64decode(body).decode("utf-8")
    try:
        req = json.loads(body)
    except json.JSONDecodeError as e:
        raise ValueError("body is not valid JSON") from e
    if not isinstance(req, dict):
        raise ValueError("body must be a JSON object")
    return req


def _validate(req: dict):
    signal, background, fps = req.get("signal"), req.get("background"), req.get("fps")
    if not isinstance(signal, list) or not isinstance(background, list):
        raise ValueError("signal and background must be arrays")
    if len(signal) != len(background):
        raise ValueError("signal and background must be the same length")
    if len(signal) > MAX_SAMPLES:
        raise ValueError(f"at most {MAX_SAMPLES} samples")
    if not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in signal + background):
        raise ValueError("signal and background must contain numbers only")
    if not isinstance(fps, (int, float)) or isinstance(fps, bool) or not 1 <= fps <= 120:
        raise ValueError("fps must be a number between 1 and 120")
    return signal, background, float(fps)


def _log(route, **fields):
    print(json.dumps({"fn": FN, "route": route, **fields}))


def _respond(status: int, body: dict) -> dict:
    return {"statusCode": status, "headers": {"content-type": "application/json"}, "body": json.dumps(body)}
