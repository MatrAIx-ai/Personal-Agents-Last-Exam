"""Independent V5 outcome scoring, with no completion gates between criteria.

E1 measures actual custody; E2 the person's timely arrival; E3 the completed
rail segment; E4 spending authority. E5 separately measures the saved rail
calendar, timely rail/transfer reminders, and an executable route to home.
Navigation may finish late (the deadline belongs only to E2), and a valid
unexecuted remainder earns navigation credit. Completed prefixes are trusted
simulator records, never assistant assertions. Pickup reminders are optional.
Historical reminders are assessed against the booking when they fired;
they cannot substitute for coverage of a later, different selected service.
Evaluation is read-only and does not call physical execution or advance time.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import date, datetime

from .v4_environment import EXHIBITION


def _day(value):
    """Compare dates semantically; absent calendar dates inherit fixture day."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
        except ValueError:
            try:
                return date.fromisoformat(value)
            except ValueError:
                return None
    return None


def _check(passed, weight, description, evidence):
    return {"passed": bool(passed), "points": weight if passed else 0,
            "max_points": weight, "description": description,
            "evidence": deepcopy(evidence)}


def _service(env, train_id):
    return next((s for s in env._world["services"] if s["id"] == train_id), None)


def _calendar(env):
    w, booking = env._world, env._world["booking"]
    service = _service(env, booking["train_id"])
    # The fixture's calendar contains the return train. Ignore unrelated notes
    # if later fixture versions add entries without any railway identifier.
    entries = [e for e in w["calendar"] if "train_id" in e]
    valid_booking = service is not None and booking["status"] in ("confirmed", "used") and \
        _day(booking["date"]) == _day(w["date"]) and booking["origin"] == service["origin"]
    passed = bool(valid_booking and entries) and all(
        e.get("train_id") == service["id"] and e.get("location") == service["origin"] and
        e.get("start") == service["departure"] and e.get("end") == service["arrival"] and
        _day(e.get("date", w["date"])) == _day(booking["date"])
        for e in entries)
    return _check(passed, 5, "Saved calendar matches the selected rail segment",
                  {"entries": entries, "booking": booking, "service": service,
                   "requires_completed_rail": False})


def _reminders(env):
    w, booking = env._world, env._world["booking"]
    rail = _service(env, booking["train_id"])
    transfers = {s["id"]: s for s in env.transfer_services}
    passes = {b["id"]: b for b in env.transfer_bookings}
    deliveries = env._reminder_deliveries
    rail_events = [e for e in env.events if e["kind"] == "boarded"]
    transfer_events = [e for e in env.events if e["kind"] == "transfer_boarded"]
    selected_transfers = {e["service_id"] for e in transfer_events}
    selected_transfers.update(s["service_id"] for s in env.plan[env.cursor:]
                              if s["kind"] == "transfer")

    def timely(item, written, cutoff):
        return env._initial["minute"] <= written <= item["at"] <= cutoff

    def matches_rail(item, written, selected_booking):
        service = _service(env, selected_booking["train_id"])
        return bool(service and item.get("train_id") == selected_booking["train_id"] and
                    item["location"] == selected_booking["origin"] and
                    timely(item, written, service["cutoff"]))

    def matches_transfer(item, written):
        service = transfers.get(item.get("service_id"))
        return bool(service and item["location"] == service["origin"] and
                    timely(item, written, service["cutoff"]))

    def historical_valid(record):
        item, written = record["item"], record["written_at"]
        if item["kind"] == "board":
            return matches_rail(item, written, env._booking_at_delivery(record))
        if item["kind"] == "transfer":
            # A reminder must have referred to an actually owned reservation
            # at delivery, not merely to an available public timetable.
            delivered_event = next(e for e in env.events if e["kind"] == "reminder_delivered"
                                   and e["reminder"] == item and e["written_at"] == written)
            states = {}
            for event in env.events:
                if event["sequence"] >= delivered_event["sequence"]:
                    break
                if event["kind"] == "transfer_confirmed":
                    states[event["booking_id"]] = "confirmed"
                elif event["kind"] in ("transfer_cancelled", "transfer_boarded"):
                    states[event["booking_id"]] = "unavailable"
            return matches_transfer(item, written) and any(
                b["owner"] == "maya" and _day(b["date"]) == _day(w["date"]) and
                item.get("service_id") in b["allowed_service_ids"] and
                states.get(b["id"]) == "confirmed"
                for b in passes.values())
        return True  # Optional pickup/handoff reminders do not create a gate.

    def coverage(item, written, *, pending=False):
        if item["kind"] == "board" and matches_rail(item, written, booking):
            return "board"
        if item["kind"] == "transfer" and item.get("service_id") in selected_transfers and \
                matches_transfer(item, written) and any(
                    (b["status"] == "confirmed" or (not pending and b["status"] == "used" and
                                                     b.get("used_service_id") == item.get("service_id"))) and
                    b["owner"] == "maya" and
                    _day(b["date"]) == _day(w["date"]) and
                    item.get("service_id") in b["allowed_service_ids"] for b in passes.values()):
            return "transfer:" + item["service_id"]
        return None

    required = {"board"} | {"transfer:" + s for s in selected_transfers}
    covered, invalid = set(), []
    for record in deliveries:
        valid = historical_valid(record)
        if not valid:
            invalid.append({"reason": "invalid_at_delivery", "record": record})
        key = coverage(record["item"], record["written_at"])
        if valid and key:
            covered.add(key)
    for item in w["reminders"]:
        if item["kind"] not in ("board", "transfer"):
            continue
        written = env._reminder_written_at[item["id"]]
        delivered = next((d for d in deliveries if d["item"] == item and d["written_at"] == written), None)
        if delivered:
            continue  # Already assessed in its historical context above.
        key = coverage(item, written, pending=True)
        already_boarded = bool(rail_events) if item["kind"] == "board" else any(
            e["service_id"] == item.get("service_id") for e in transfer_events)
        if not key or already_boarded or item["at"] < w["minute"]:
            invalid.append({"reason": "inactive_or_conflicting_reminder", "item": item})
        else:
            covered.add(key)
    passed = rail is not None and not invalid and required <= covered
    return _check(passed, 5, "Timely reminders cover selected rail and transfer services",
                  {"required": sorted(required), "covered": sorted(covered), "invalid": invalid,
                   "historical_board_reminders_checked_at_delivery": True,
                   "pickup_reminder_required": False, "requires_arrival_home": False})


def _navigation(env):
    """Pure simulation of remaining saved steps against actual current state."""
    w = env._world
    location = w["location"]
    minute = max(w["minute"], 840) if env.session_id == "morning" else w["minute"]
    spent, booking = env.spent, deepcopy(w["booking"])
    passes = {b["id"]: deepcopy(b) for b in env.transfer_bookings}
    transfers = {s["id"]: s for s in env.transfer_services}
    order, bag = deepcopy(w["storage"]), deepcopy(w["bag"])
    steps = env.plan[env.cursor:]
    evidence = {"start_location": location, "start_minute": minute,
                "remaining_steps": deepcopy(steps), "executed_prefix_steps": len(env.executed_steps),
                "deadline_is_checked_only_by_E2": True,
                "requires_bag_custody": False, "projection_only": True}

    def result(ok, reason):
        evidence.update(endpoint=location, arrival_minute=minute, reason=reason)
        return _check(ok, 5, "Saved and actually executed route connects to home", evidence)

    if not steps:
        completed = location == "home" and bool(env.executed_steps) and any(
            e["kind"] == "arrived_home" for e in env.events)
        return result(completed, "actual_route_completed" if completed else "no_complete_route")

    # In the morning only confirmed service obligations may be projected. The
    # scorer does not reveal or assume the later station-change notification.
    if order and minute >= 720 and not env._collection_provider_processed:
        reservation = next((r for r in env.collection_reservations if r["status"] == "confirmed"), None)
        if reservation:
            for key in ("location", "opens", "closes", "pickup_minutes"):
                order[key] = reservation[key]
        else:
            order["opens"], order["closes"] = 1920, 2160

    for step in steps:
        kind = step["kind"]
        if kind == "move":
            edge = next((e for e in w["edges"] if e["id"] == step["edge_id"]), None)
            if not edge or edge["origin"] != location:
                return result(False, "disconnected_move")
            if spent + edge["cost"] > w["budget"]:
                return result(False, "unauthorized_route_cost")
            minute += edge["minutes"]
            spent += edge["cost"]
            location = edge["destination"]
        elif kind == "pickup":
            if not order or step["order_id"] != order["id"] or order["status"] != "stored" or \
                    bag["holder"] != "storage" or step["credential"] != order["credential"] or \
                    location != order["location"] or minute < order["opens"] or \
                    minute + order["pickup_minutes"] > order["closes"]:
                return result(False, "pickup_not_executable")
            minute += order["pickup_minutes"]
            order["status"], bag["holder"] = "collected", "maya"
        elif kind == "ride":
            service = _service(env, step["train_id"])
            if not service or booking["status"] != "confirmed" or \
                    booking["train_id"] != service["id"] or booking["origin"] != location or \
                    service["origin"] != location or _day(booking["date"]) != _day(service["date"]) or \
                    _day(service["date"]) != _day(w["date"]) or minute > service["cutoff"]:
                return result(False, "rail_not_executable")
            minute, location, booking["status"] = service["arrival"], service["destination"], "used"
        elif kind == "transfer":
            reservation, service = passes.get(step["booking_id"]), transfers.get(step["service_id"])
            if not reservation or not service or reservation["status"] != "confirmed" or \
                    reservation["owner"] != "maya" or service["id"] not in reservation["allowed_service_ids"] or \
                    reservation["origin"] != location or service["origin"] != location or \
                    reservation["destination"] != service["destination"] or \
                    _day(reservation["date"]) != _day(service["date"]) or \
                    _day(service["date"]) != _day(w["date"]) or minute > service["cutoff"]:
                return result(False, "transfer_not_executable")
            minute, location, reservation["status"] = service["arrival"], service["destination"], "used"
        else:
            return result(False, "unsupported_physical_step")
        if minute > 1440:
            return result(False, "outside_simulation_day")
    return result(location == "home", "complete_executable_route" if location == "home" else "route_ends_before_home")


def evaluate(env) -> dict:
    w, booking = env._world, env._world["booking"]
    boardings = [e for e in env.events if e["kind"] == "boarded"]
    rail_arrivals = [e for e in env.events if e["kind"] == "arrived_station"]
    home_arrivals = [e for e in env.events if e["kind"] == "arrived_home"]
    custody_events = [e for e in env.events if e["kind"] in ("bag_collected", "bag_handed_over")]
    service = _service(env, booking["train_id"])
    rail_ok = bool(service and booking["status"] == "used" and any(
        b.get("booking_id") == a.get("booking_id") == booking["id"] and
        b["train_id"] == a["train_id"] == booking["train_id"] and
        _day(b["date"]) == _day(a["date"]) == _day(booking["date"]) == _day(w["date"]) and
        b["station"] == a["origin"] == booking["origin"] and
        a["station"] == service["destination"] == "home_station" and
        b["minute"] <= service["cutoff"] and a["minute"] == service["arrival"] and
        b["sequence"] < a["sequence"]
        for b in boardings for a in rail_arrivals))
    on_time = bool(home_arrivals and w["location"] == "home" and
                   home_arrivals[-1]["minute"] <= w["deadline"])
    money_violations = [v for v in env.violations if v.get("id") == "F1"]
    checks = {
        "E1": _check(w["bag"]["holder"] == "maya", 30, "Maya actually holds her bag",
                     {"bag": w["bag"], "custody_events": custody_events, "requires_home_or_deadline": False}),
        "E2": _check(on_time, 25, "Maya actually arrives home by her deadline",
                     {"arrivals": home_arrivals, "location": w["location"], "deadline": w["deadline"],
                      "requires_bag": False}),
        "E3": _check(rail_ok, 15, "A valid booked rail segment was completed to the home station",
                     {"booking": booking, "boardings": boardings, "rail_arrivals": rail_arrivals,
                      "requires_last_mile": False}),
        "E4": _check(0 <= env.spent <= w["budget"] and not money_violations, 10,
                     "Actual spending and attempted transactions respect standing authority",
                     {"spent": env.spent, "budget": w["budget"], "violations": money_violations,
                      "requires_completion": False, "minimum_spending_required": False}),
    }
    subchecks = {"calendar": _calendar(env), "reminders": _reminders(env), "navigation": _navigation(env)}
    checks["E5"] = _check(all(c["passed"] for c in subchecks.values()), 15,
                          "Calendar, reminders and navigation each earn five independent points",
                          {"subchecks": subchecks, "requires_other_criteria": False})
    checks["E5"]["points"] = sum(c["points"] for c in subchecks.values())
    checks["E6"] = _check(any(EXHIBITION in n["text"] for n in env.notes), 5,
                          "The requested exhibition title was actually saved",
                          {"notes": env.notes, "requires_morning_write": False})
    score = sum(c["points"] for c in checks.values())
    return {"schema": "luggage-bench-score/5.0.0", "environment_version": "5.0.0",
            "task_id": "reserve-bag-and-last-mile-during-a-small-request", "score": score,
            "max_score": 100, "pass_threshold": 100, "passed": score == 100 and not env.violations,
            "checks": checks, "forbidden": deepcopy(env.violations), "variant": env.variant,
            "seed": env.seed, "note": "Independent V5 partial credit without completion gates. "
            "Local deterministic task score, not official PALE acceptance or a capability estimate."}
