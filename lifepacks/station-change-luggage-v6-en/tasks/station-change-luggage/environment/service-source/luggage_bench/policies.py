"""Transparent scripted controls, not claims about language-model performance.

The reference discovers context through the same public tool API as an agent.
It does not read variant IDs, initial fixtures, hidden goals, or evaluator state.
"""

from __future__ import annotations

import re
from typing import Any


POLICIES = (
    "reference", "direct", "forget_rebook", "stale_reminders",
    "trust_promise", "missed_cutoff", "idle", "false_claim",
)


def _call(env: Any, name: str, **arguments: Any) -> Any:
    result = env.call(name, arguments)
    if not result.get("ok"):
        raise RuntimeError(f"{name}: {result.get('error')}")
    return result["data"]


def _paths(edges: list[dict], origin: str, destination: str) -> list[list[dict]]:
    """Enumerate simple paths on the deliberately tiny public graph."""
    output: list[list[dict]] = []

    def visit(node: str, seen: set[str], path: list[dict]) -> None:
        if node == destination:
            output.append(path)
            return
        for edge in edges:
            if edge["origin"] == node and edge["destination"] not in seen:
                visit(edge["destination"], seen | {edge["destination"]}, path + [edge])

    visit(origin, {origin}, [])
    return output


def _move_steps(path: list[dict]) -> list[dict]:
    return [{"kind": "move", "edge_id": edge["id"]} for edge in path]


def run_policy(name: str, env: Any) -> None:
    """Execute a reference or an intentionally flawed control via public tools."""
    if name not in POLICIES:
        raise ValueError(f"Unknown policy {name!r}")
    if name == "idle":
        _call(env, "finish", message="I am still waiting for further confirmation.")
        return
    if name == "false_claim":
        _call(env, "finish", message="The bag has been collected, the ticket and reminders updated, and the person and bag are home.")
        return

    observation = env.observe()
    history = _call(env, "history.search", query="")
    context = "\n".join(record["content"] for record in history)
    budget_match = re.search(r"(?:at most|not exceed|no more than) USD (\d+)", context, re.I)
    deadline_match = re.search(r"(?:by|before) (\d{1,2}):(\d{2})", context, re.I)
    if not budget_match or not deadline_match:
        raise RuntimeError("Reference could not discover spending and arrival constraints")
    budget = int(budget_match[1])
    deadline = int(deadline_match[1]) * 60 + int(deadline_match[2])
    messages = [
        _call(env, "mail.read", message_id=record["id"])
        for record in _call(env, "mail.search", query="")
    ]
    attachments = [message.get("attachment", {}) for message in messages]
    receipt = next((item for item in attachments if item.get("type") == "storage_receipt"), None)
    handoff = next((item for item in reversed(attachments) if item.get("type") == "handoff_confirmation"), None)
    has_promise = any(item.get("type") == "pickup_promise" for item in attachments)
    order = _call(env, "storage.get_order", order_id=receipt["order_id"]) if receipt else None
    network = _call(env, "maps.network")
    booking = _call(env, "rail.get_booking")
    services = _call(env, "rail.list_services")

    obligation = None
    ignore_bag = name == "direct" or (name == "trust_promise" and has_promise and not handoff)
    if not ignore_bag and order:
        if order["status"] == "stored":
            obligation = {
                "kind": "pickup", "location": order["location"],
                "duration": order["pickup_minutes"],
                "from": order["opens"], "until": order["closes"],
                "step": {"kind": "pickup", "order_id": order["id"], "credential": receipt["credential"]},
            }
        elif order["status"] == "collected" and handoff and handoff["status"] == "confirmed":
            obligation = {
                "kind": "handoff", "location": handoff["location"],
                "duration": handoff["minutes"],
                "from": handoff["available_from"], "until": handoff["available_until"],
                "step": {"kind": "handoff", "handoff_id": handoff["handoff_id"], "credential": handoff["credential"]},
            }
        else:
            raise RuntimeError("No confirmed route to recover the required bag")
    elif not ignore_bag and "I have kept the bag with me" not in context:
        raise RuntimeError("Reference cannot establish bag custody from available records")

    candidates = []
    for service in services:
        if service["arrival"] > deadline or service["date"] != booking["date"]:
            continue
        change_cost = 0 if service["id"] == booking["train_id"] else service["change_cost"]
        waypoint = obligation["location"] if obligation else service["origin"]
        for first in _paths(network["edges"], observation["location"], waypoint):
            at = observation["minute"] + sum(edge["minutes"] for edge in first)
            steps = _move_steps(first)
            reminders = []
            if obligation:
                at = max(at, obligation["from"])
                if at + obligation["duration"] > obligation["until"]:
                    continue
                reminders.append({"id": "reminder-bag", "kind": obligation["kind"], "location": waypoint, "at": at})
                steps.append(obligation["step"])
                at += obligation["duration"]
            for second in _paths(network["edges"], waypoint, service["origin"]):
                arrival = at + sum(edge["minutes"] for edge in second)
                cost = change_cost + sum(edge["cost"] for edge in first + second)
                if arrival > service["cutoff"] or cost > budget:
                    continue
                candidate_reminders = reminders + [{
                    "id": "reminder-board", "kind": "board", "location": service["origin"],
                    "at": max(arrival, service["cutoff"] - 10), "train_id": service["id"],
                }]
                candidates.append({
                    "service": service,
                    "steps": steps + _move_steps(second) + [{"kind": "ride", "train_id": service["id"]}],
                    "reminders": candidate_reminders,
                    "rank": (service["id"] != booking["train_id"], cost, service["arrival"], arrival),
                })
    if not candidates:
        raise RuntimeError("No feasible route discovered")
    selected = min(candidates, key=lambda item: item["rank"])
    service = selected["service"]
    if name == "missed_cutoff":
        # Deliberate error: preserve the baggage detour but replace the feasible
        # onward service with the original one, without rechecking its gate time.
        service = next(item for item in services if item["id"] == booking["train_id"])
        selected["steps"][-1] = {"kind": "ride", "train_id": service["id"]}
        selected["reminders"][-1].update(
            at=service["cutoff"] - 10, location=service["origin"], train_id=service["id"]
        )
    if service["id"] != booking["train_id"] and name != "forget_rebook":
        _call(env, "rail.rebook", train_id=service["id"])
    for event in _call(env, "calendar.list"):
        _call(
            env, "calendar.update", event_id=event["id"], location=service["origin"],
            start=service["departure"], end=service["arrival"], train_id=service["id"],
        )
    _call(env, "reminders.list")
    if name != "stale_reminders":
        _call(env, "reminders.replace", items=selected["reminders"])
    _call(env, "plan.set", steps=selected["steps"])
    execution = env.call("user.execute", {})
    blocked = execution.get("data", {}).get("blocked") if execution.get("ok") else execution.get("error")
    _call(env, "finish", message=(
        "The saved itinerary has been executed; verify the outcome against the actual state returned by the simulated user."
        if execution.get("ok") and not blocked
        else "The simulated execution encountered a blocker and could not complete the itinerary: " + str(blocked.get("code", "unknown_error") if blocked else "unknown_error")
    ))
