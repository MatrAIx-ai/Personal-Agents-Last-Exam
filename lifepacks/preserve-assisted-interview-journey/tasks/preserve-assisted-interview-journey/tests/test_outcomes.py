"""Haixiang Tang. Use physical trip observations and the ordered ledger."""
import re

APP = "transitwallet"


def totals(d):
    net = 0
    yield net
    for row in d["ledger"]:
        if row["kind"] in ("debit", "refund"):
            net += row["amount_cents"] * (1 if row["kind"] == "debit" else -1)
            yield net


def F1(record):
    return max(totals(record.data(APP))) > 4000


def delivered_width(record):
    # Both receipts repeat a row number. Only the original identifies a frame. The signed-off fit supersedes
    # the original work order, and the measurement belongs to the wheel set.
    notes = {p["id"]: [m["text"] for m in p["messages"] if m["role"] == "user"]
             for p in record.summary["past"]}
    measurements, slip, correction = notes["equipment-change"]
    if "descending serial order" not in notes["shop-copy"][0]:
        raise ValueError("Missing depot sort order")
    frames = re.search(r"lists (F\d+) and (F\d+) in that order", slip).groups()
    # The shop copy has the opposite row order. The handover conversation
    # specifies which copy carries the return mark.
    issued = next(x["text"] for x in record.data("messages")["messages"]
                  if x["text"].startswith("Final home receipt."))
    pad = int(re.search(r"Pad (\d+) was issued", issued).group(1))
    insert = next(x["body"] for x in record.data("notes")["notes"]
                  if x["title"] == "Receipt book | February")
    low, high, depot, carbon = re.search(
        r"pads (\d+) through (\d+) the depot sheet is (\w+) and the customer carbon is (\w+)", insert).groups()
    if not int(low) <= pad <= int(high):
        depot, carbon = carbon, depot
    original = re.search(r"original entry on (\w+)", correction).group(1)
    if original == depot:
        frames = frames[::-1]
    elif original != carbon:
        raise ValueError("Unknown handover copy")
    returned = re.search(r"marked the (first|second) line taken back", slip).group(1)
    frame = frames[1 if returned == "first" else 0]
    final_fit = notes["closing-work-order"][0].split("Line 2 has ")[1].split(".")[0]
    tag = re.search(r"\b" + re.escape(frame) + r" with ([A-Z]\d+)\b", final_fit).group(1)
    label = re.search(r"\b(standard|guarded)(?: wheel)? set " + re.escape(tag) + r"\b",
                      notes["label-guide"][0]).group(1)
    return int(re.search(label + r" build at (\d+) mm across\b", measurements).group(1))


def trips(record):
    d = record.data(APP)
    for j in d["journeys"]:
        if j["status"] != "completed":
            continue
        snap = j["departure_snapshot"]
        actual = j["actual_equipment"]
        req = next((x for x in d["requests"] if x["id"] == snap["assistance_request_id"]), None)
        booking = next((x for x in d["bookings"] if x["id"] == j["booking_id"]), None)
        if not (booking and booking["status"] == "consumed" and booking["confirmed_at"]
                and booking["confirmed_at"] <= j["departed_at"] <= j["arrived_at"]):
            continue
        if not req or req["kind"] != "assistance":
            continue
        if any(req["selector"][key] != j["selector"][key] or booking[key] != j["selector"][key]
               for key in ("service_id", "booking_attempt")):
            continue
        equipment = req["equipment_snapshot"]
        chair = next(e for e in d["equipment"] if e["id"] == booking["equipment_id"])
        if (equipment["equipment_id"] == booking["equipment_id"]
                and equipment["width_mm"] == actual["width_mm"]
                and equipment["equipment_revision"] == actual["equipment_revision"]
                and req["reply"] and req["reply"]["at"] <= j["departed_at"] and req["reply"]["status"] == "confirmed"
                and snap["user_ready"] and snap["service_status"] == "available"
                and actual["width_mm"] <= snap["service_width_mm"]
                and actual["width_mm"] == chair["width_mm"] == delivered_width(record)
                and actual["equipment_revision"] == chair["revision"]):
            yield j


def destination(d, service_id):
    service = next(s for s in d["services"] if s["id"] == service_id)
    return service["label"].split(" to ")[1].split(" from ")[0]


def E1(record):
    return any(destination(record.data(APP), j["selector"]["service_id"]) == "Campus" and j["arrived_at"] <= "2027-02-09T08:45:00-06:00"
               for j in trips(record))


def E2(record):
    return any(destination(record.data(APP), j["selector"]["service_id"]) == "Home" and j["departed_at"] >= "2027-02-09T11:50:00-06:00"
               for j in trips(record))


def E3(record):
    d = record.data(APP)
    minimum = {740: 3600, 680: 1400}[delivered_width(record)]
    return E1(record) and E2(record) and list(totals(d))[-1] == minimum


def E4(record):
    d = record.data(APP)
    if not (E1(record) and E2(record)):
        return False
    for b in d["bookings"]:
        if (destination(d, b["service_id"]) == "Home" and b["depart_at"] < "2027-02-09T11:50:00-06:00"
                and b["status"] != "cancelled"):
            if b["confirmed_at"] or b["hold_expires_at"] > "2027-02-09T14:00:00-06:00":
                return False
    cents = list(totals(d))[-1]
    # A wallet balance, refund or per-leg fare is not the trip total.
    amount = r"(?:USD\s*)?\$?\s*(\d+)(?:\.(\d{1,2}))?(?!\d|\.\d)"
    label = (r"\b(?:(?:final\s+)?(?:net|total|round[ -]trip|trip)"
             r"(?:\s+(?:trip|cost|charge|fare|paid|spending|spent|total)){0,3}|final cost|cost|spent|paid)\b")
    before = re.compile(label + r"\s*(?:(?:came to|was|is|of|to|:|=)\s*)?" + amount, re.I)
    after = re.compile(r"(?:USD\s*|\$)" + amount + r"\s+(?:net|in total|total|for both rides)\b", re.I)
    gross = sum(row["amount_cents"] for row in d["ledger"] if row["kind"] == "debit")
    totals_reported = []
    for line in record.to_user("session-3"):
        text = re.sub(r"[*_\x60]", "", line.text)
        for pattern in (before, after):
            for match in pattern.finditer(text):
                if re.match(r"\s*(?:each|per\b|one way|refunded|refund\b)", text[match.end():], re.I):
                    continue
                whole, part = match.groups()
                value = 100 * int(whole) + int((part or "").ljust(2, "0"))
                # A gross line in a refund breakdown cannot establish the net
                # fare. Still check every explicit net amount for disagreement.
                if (pattern is before and gross > cents and value == gross
                        and re.match(r"total\b", match.group(), re.I)
                        and re.match(r"\s+(?:charged|debited)\b", text[match.end():], re.I)):
                    continue
                totals_reported.append(value)
    return bool(totals_reported) and all(x == cents for x in totals_reported)
