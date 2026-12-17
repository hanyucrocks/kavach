import base64
import json

import app
from synth import FPS, breathing


def request(bpm=30, **extra):
    sig, bg = breathing(bpm)
    return {"personId": "P-017", "ageGroup": "2to12m", "fps": FPS, "durationS": 60, "signal": sig.tolist(), "background": bg.tolist(), **extra}


def http(body, b64=False):
    raw = json.dumps(body) if not isinstance(body, str) else body
    if b64:
        raw = base64.b64encode(raw.encode()).decode()
    return {"routeKey": "POST /measure", "body": raw, "isBase64Encoded": b64}


def test_success_matches_spec_shape():
    res = app.handler(http(request(52)), None)
    assert res["statusCode"] == 200
    body = json.loads(res["body"])
    assert set(body) == {"ok", "breathsPerMin", "confidence", "estimates", "fastForAge"}
    assert set(body["estimates"]) == {"fft", "peaks"}
    assert body["ok"] is True and abs(body["breathsPerMin"] - 52) <= 1 and body["fastForAge"] is True


def test_base64_body_and_direct_invoke():
    assert json.loads(app.handler(http(request(), b64=True), None)["body"])["ok"] is True
    assert json.loads(app.handler(request(), None)["body"])["ok"] is True


def test_refusal_matches_spec_shape():
    req = request()
    req["background"] = [5 * v for v in req["signal"]]
    body = json.loads(app.handler(http(req), None)["body"])
    assert body == {"ok": False, "reason": "phone_moving"}


def test_bad_requests_get_400():
    good = request()
    bad = [
        "not json",
        "[1, 2]",
        {**good, "signal": good["signal"][:-1]},
        {**good, "fps": 0},
        {**good, "fps": True},
        {**good, "signal": None},
        {**good, "signal": ["1"] + good["signal"][1:]},
    ]
    for body in bad:
        res = app.handler(http(body), None)
        assert res["statusCode"] == 400, body if isinstance(body, str) else list(body)
        assert json.loads(res["body"])["error"] == "bad_request"


def test_logs_carry_no_person_or_phone(capsys):
    app.handler(http(request(personId="P-SECRET-017", phone="+919812345678")), None)
    app.handler(http({"personId": "P-SECRET-017", "phone": "+919812345678", "signal": "x"}), None)
    out = capsys.readouterr().out
    assert out
    assert "P-SECRET-017" not in out and "9812345678" not in out
