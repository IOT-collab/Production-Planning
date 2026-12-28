"""Shared approval gating for three-round review chains."""

REVIEW_RESULTS = ("Approved", "Failed")


def latest_review_results(records, review_key="reviewNo", result_key="reviewResult"):
    """Return the newest result for each review number from newest-first records."""
    results = {}
    for record in records:
        try:
            number = int(record.get(review_key))
        except (TypeError, ValueError):
            continue
        if number not in (1, 2, 3) or number in results:
            continue
        result = record.get(result_key)
        results[number] = result if result in REVIEW_RESULTS else None
    return results


def review_state(results):
    """Return the only open review, or the terminal approval/on-hold state."""
    for number in (1, 2, 3):
        result = results.get(number)
        if result == "Approved":
            return {"activeReview": None, "approvedAt": number, "onHold": False, "failedAt": None}
        if result != "Failed":
            return {"activeReview": number, "approvedAt": None, "onHold": False, "failedAt": None}
    return {"activeReview": None, "approvedAt": None, "onHold": True, "failedAt": 3}


def event_review_results(events, decision_numbers):
    """Extract latest results from review events already ordered newest first."""
    import json

    records = []
    for event in events:
        number = decision_numbers.get(event.get("decision"))
        if number is None:
            continue
        try:
            snapshot = json.loads(event.get("snapshot") or "{}")
        except (TypeError, ValueError):
            snapshot = {}
        records.append({"reviewNo": number, "reviewResult": snapshot.get("reviewResult")})
    return latest_review_results(records)
