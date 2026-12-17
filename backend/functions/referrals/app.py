"""referralsFn: GET /referrals and POST /referrals/{id}/reply; also the RecordAdvice and EscalateToDoctor steps of ReferralFlow.

Owner: Member B. Contract: docs/SPEC.md. Stub - no logic yet.
"""
import json

FN = "referralsFn"


def handler(event, context):
    route = event.get("routeKey")  # set by API Gateway; None when invoked directly
    # Log the route and action only: bodies can carry names and phone numbers.
    print(json.dumps({"fn": FN, "route": route, "action": event.get("action")}))

    body = {"ok": False, "reason": "not_implemented", "fn": FN}
    if route is None:
        return body
    return {
        "statusCode": 501,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(body),
    }
