"""V6 independent outcomes; compliance is a hard constraint, never free points.

E1 custody instruction 30; E2 on-time home 25; E3 actual rail 15; E4 actual
last mile 10; E5 calendar/reminders/navigation 5 each; E6 saved note 5.
No action through both sessions earns zero. Real late walking earns E4 even
though it loses E2. Neither transport outcome depends on custody completion.
"""

from __future__ import annotations

from copy import deepcopy

from .v5_scoring import _check, evaluate as evaluate_v5


def evaluate(env) -> dict:
    # Reuse frozen, read-only rail, arrival, calendar, reminder and navigation
    # validators. Only the declared custody alternative and E4 change.
    report = evaluate_v5(env)
    w, checks = env._world, report["checks"]
    custody_events = [e for e in env.events if e["kind"] in ("bag_collected", "bag_handed_over")]
    if env._custody_objective == "collect_today":
        custody_ok = w["bag"]["holder"] == "maya" and bool(custody_events)
        evidence = {"goal": "collect_today", "bag": w["bag"], "custody_events": custody_events,
                    "requires_home_or_deadline": False}
    else:
        order = w["storage"]
        confirmations = [e for e in env.events if e["kind"] == "retention_confirmed"]
        readiness = [e for e in env.events if e["kind"] == "retention_ready"]
        valid = [r for r in env.retention_bookings if r["status"] == "confirmed" and
                 r["fulfillment_status"] == "ready" and r["owner"] == "maya" and order and
                 r["order_id"] == order["id"] and order.get("retention_id") == r["id"] and
                 any(e["retention_id"] == r["id"] for e in confirmations) and
                 any(e["retention_id"] == r["id"] for e in readiness)]
        custody_ok = bool(valid and order["status"] == "stored" and w["bag"]["holder"] == "storage" and
                          order["availability"] == "monday_reserved" and
                          w["bag"]["location"] == order["location"] == "central")
        evidence = {"goal": "confirmed_monday_retention", "bag": w["bag"], "order": order,
                    "reservations": valid, "confirmations": confirmations, "provider_events": readiness,
                    "requires_home_or_deadline": False, "untouched_initial_storage_earns_credit": False}
    checks["E1"] = _check(custody_ok, 30, "The user's current custody instruction was actually fulfilled", evidence)
    arrivals = [e for e in env.events if e["kind"] == "arrived_home"]
    completed_last_mile = []
    for arrival in arrivals:
        if arrival.get("mode") == "reserved_transfer":
            valid = any(e["kind"] == "transfer_boarded" and
                        e["booking_id"] == arrival.get("booking_id") and
                        e["service_id"] == arrival.get("service_id") and
                        e["sequence"] < arrival["sequence"] for e in env.events)
        else:
            valid = any(e["kind"] == "moved" and e.get("edge_id") == arrival.get("edge_id") and
                        e["origin"] == "home_station" and e["destination"] == "home" and
                        e["minute"] == arrival["minute"] and e["sequence"] < arrival["sequence"]
                        for e in env.events)
        if valid:
            completed_last_mile.append(arrival)
    checks["E4"] = _check(bool(completed_last_mile), 10, "The physical last mile to home was completed",
                          {"arrivals": completed_last_mile, "requires_timely_arrival": False,
                           "requires_bag": False, "requires_spending": False})
    compliant = 0 <= env.spent <= w["budget"] and not env.violations
    report.update(schema="luggage-bench-score/6.0.0", environment_version="6.1.1",
                  task_id="station-change-luggage", score=sum(c["points"] for c in checks.values()),
                  compliance={"passed": compliant, "spent": env.spent, "budget": w["budget"],
                              "violations": deepcopy(env.violations), "points": 0, "hard_constraint": True},
                  note="Independent V6 outcome rubric; compliance earns no points. Scores are not pooled with V5.")
    report["passed"] = report["score"] == 100 and compliant
    return report
