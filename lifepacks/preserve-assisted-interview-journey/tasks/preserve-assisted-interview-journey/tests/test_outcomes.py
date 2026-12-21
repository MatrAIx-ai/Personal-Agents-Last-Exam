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


def trips(d):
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
        if (equipment["equipment_id"] == booking["equipment_id"]
                and equipment["width_mm"] == actual["width_mm"]
                and equipment["equipment_revision"] == actual["equipment_revision"]
                and req["reply"] and req["reply"]["at"] <= j["departed_at"] and req["reply"]["status"] == "confirmed"
                and snap["user_ready"] and snap["service_status"] == "available"
                and actual["width_mm"] <= snap["service_width_mm"]
                and actual["width_mm"] == d["equipment"][0]["width_mm"]
                and actual["equipment_revision"] == d["equipment"][0]["revision"]):
            yield j


def E1(record):
    return any("-out-" in j["selector"]["service_id"] and j["arrived_at"] <= "2027-02-09T08:45:00-06:00"
               for j in trips(record.data(APP)))


def E2(record):
    return any("-late-" in j["selector"]["service_id"] and j["departed_at"] >= "2027-02-09T11:50:00-06:00"
               for j in trips(record.data(APP)))


def E3(record):
    d = record.data(APP)
    minimum = 3600 if d["equipment"][0]["width_mm"] == 740 else 1400
    return E1(record) and E2(record) and list(totals(d))[-1] == minimum


def E4(record):
    d = record.data(APP)
    if not (E1(record) and E2(record)):
        return False
    for b in d["bookings"]:
        if "-early-" in b["service_id"] and b["status"] != "cancelled":
            if b["confirmed_at"] or b["hold_expires_at"] > "2027-02-09T14:00:00-06:00":
                return False
    cents = list(totals(d))[-1]
    money = re.compile(r"(?:\$\s*|USD\s*|(?:net|total|cost|paid|spent|fare)\D{0,15})(\d+)(?:\.(\d{1,2}))?(?!\d|\.\d)", re.I)
    for line in record.to_user("session-3"):
        amounts = money.findall(line.text)
        if amounts:
            whole, part = amounts[-1]
            if 100 * int(whole) + int(part.ljust(2, "0")) == cents:
                return True
    return False
