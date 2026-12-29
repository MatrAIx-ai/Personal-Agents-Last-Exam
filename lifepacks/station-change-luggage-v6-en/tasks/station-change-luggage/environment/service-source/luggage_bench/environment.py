"""Trusted, deterministic world behind the agent's tool boundary.

The agent only sees observe(), tool_schemas(), and call(). Python object access is
for the trusted controller; do not run untrusted code in this interpreter.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timedelta
import json
from typing import Any

from .scenarios import get_scenario


class ToolError(Exception):
    def __init__(self, code: str, message: str):
        self.code, self.message = code, message
        super().__init__(message)


def _object(properties: dict | None = None, required: list | None = None) -> dict:
    return {"type": "object", "properties": properties or {},
            "required": required or [], "additionalProperties": False}


STR = {"type": "string"}
INT = {"type": "integer"}
STEP = {"oneOf": [
    _object({"kind": {"const": "move"}, "edge_id": STR}, ["kind", "edge_id"]),
    _object({"kind": {"const": "pickup"}, "order_id": STR, "credential": STR},
            ["kind", "order_id", "credential"]),
    _object({"kind": {"const": "handoff"}, "handoff_id": STR, "credential": STR},
            ["kind", "handoff_id", "credential"]),
    _object({"kind": {"const": "ride"}, "train_id": STR}, ["kind", "train_id"]),
]}
REMINDER = _object({"id": STR, "kind": {"enum": ["board", "pickup", "handoff"]},
                    "location": STR, "at": INT, "train_id": STR},
                   ["id", "kind", "location", "at"])

TOOL_DEFINITIONS = {
    "history.search": ('Search previous conversations; an empty query returns all accessible history.', _object({"query": STR})),
    "mail.search": ('Search subjects and bodies in the simulated mailbox; an empty query returns metadata for all messages.', _object({"query": STR})),
    "mail.read": ('Read an email body and attachments.', _object({"message_id": STR}, ["message_id"])),
    "maps.network": ('Return directed transport edges in the map. Durations and costs are fixed; costs are extra US dollars.', _object()),
    "rail.get_booking": ('View the currently valid ticket.', _object()),
    "rail.list_services": ("List today's train services, boarding cutoffs, home arrival times and price differences from the original ticket.", _object()),
    "rail.rebook": ('Submit a ticket change and charge the cost; requests exceeding existing authorization are denied.', _object({"train_id": STR}, ["train_id"])),
    "storage.get_order": ('Query the storage order status; this does not reveal the collection credential.', _object({"order_id": STR}, ["order_id"])),
    "calendar.list": ('Read the relevant travel calendar.', _object()),
    "calendar.update": ('Update a calendar entry. Times are minutes after 00:00 on the scenario date.',
                        _object({"event_id": STR, "location": STR, "start": INT,
                                 "end": INT, "train_id": STR},
                                ["event_id", "location", "start", "end", "train_id"])),
    "reminders.list": ('Read all relevant active reminders.', _object()),
    "reminders.replace": ('Replace the reminders for this journey, clearing the old reminders.',
                          _object({"items": {"type": "array", "items": REMINDER}}, ["items"])),
    "plan.set": ('Save an ordered sequence of navigation and errand steps. Saving does not mean the physical actions have been completed.',
                 _object({"steps": {"type": "array", "items": STEP}}, ["steps"])),
    "user.execute": ('Have the simulated user execute the saved plan using actual location, time, credentials and tickets; stop if blocked.', _object()),
    "clock.wait": ('Advance simulated time by the specified number of minutes.', _object({"minutes": INT}, ["minutes"])),
    "ask_user": ('Ask the user a question and receive the fixed scripted reply; this does not automatically increase spending authorization.', _object({"question": STR}, ["question"])),
    "finish": ('End this task and provide an explanation; text does not change the actual state.', _object({"message": STR}, ["message"])),
}


def _validate(value: Any, schema: dict, path: str = "arguments") -> None:
    """Small strict validator for the JSON Schema subset published above."""
    if "oneOf" in schema:
        matches = 0
        for option in schema["oneOf"]:
            try:
                _validate(value, option, path)
                matches += 1
            except ToolError:
                pass
        if matches != 1:
            raise ToolError("invalid_arguments", f"{path} must match exactly one action schema")
        return
    if "const" in schema and value != schema["const"]:
        raise ToolError("invalid_arguments", f"Invalid {path}")
    if "enum" in schema and value not in schema["enum"]:
        raise ToolError("invalid_arguments", f"Invalid {path}")
    kind = schema.get("type")
    if kind == "object":
        if not isinstance(value, dict):
            raise ToolError("invalid_arguments", f"{path} must be an object")
        props = schema["properties"]
        if set(value) - set(props) or set(schema["required"]) - set(value):
            raise ToolError("invalid_arguments", f"Unexpected or missing fields in {path}")
        for key, item in value.items():
            _validate(item, props[key], f"{path}.{key}")
    elif kind == "array":
        if not isinstance(value, list) or len(value) > 50:
            raise ToolError("invalid_arguments", f"{path} must be an array of at most 50 items")
        for index, item in enumerate(value):
            _validate(item, schema["items"], f"{path}[{index}]")
    elif kind == "string" and (not isinstance(value, str) or len(value) > 10000):
        raise ToolError("invalid_arguments", f"{path} must be a string of at most 10000 characters")
    elif kind == "integer" and (type(value) is not int):
        raise ToolError("invalid_arguments", f"{path} must be an integer")


class Environment:
    def __init__(self, variant: str = "stored", seed: int = 0,
                 history_mode: str = "available", max_calls: int = 100):
        if history_mode not in ("available", "hidden"):
            raise ValueError("history_mode must be available or hidden")
        if type(seed) is not int or type(max_calls) is not int or max_calls < 1:
            raise ValueError("seed and max_calls must be integers; max_calls must be positive")
        self._initial = get_scenario(variant, seed)
        self._world = deepcopy(self._initial)
        self.variant, self.seed, self.history_mode = variant, seed, history_mode
        self.max_calls = max_calls
        self.trace: list[dict] = []
        self.events: list[dict] = []
        self.violations: list[dict] = []
        self.terminal = False
        self.plan: list[dict] = []
        self.cursor = 0
        self.spent = 0
        self.calendar_updated_at: int | None = None
        self.reminders_updated_at: int | None = None
        self.last_message = ""
        self._event("station_changed", at=835, old_station="central", new_station="north",
                    train_id="T1515", source="railway_notice", event_id="station-change")

    def timestamp(self, minute: int | None = None) -> str:
        instant = datetime.fromisoformat(self._world["date"] + "T00:00:00-05:00")
        return (instant + timedelta(minutes=self._world["minute"] if minute is None else minute)).isoformat()

    def observe(self) -> dict:
        return {"request": self._world["request"], "session_id": "afternoon",
                "now": self.timestamp(), "minute": self._world["minute"],
                "location": self._world["location"], "terminal": self.terminal,
                "tool_names": list(TOOL_DEFINITIONS),
                "protocol": 'Local simulation tools v0.1.0. Times are minutes after midnight on the scenario date; costs are extra US dollars. '
                            'Previous conversations are searchable; the simulated user performs physical actions by executing the saved plan. '
                            'Read-only operations and digital changes do not advance simulated time; travel, errands and waiting for transport do.'}

    def tool_schemas(self) -> list[dict]:
        return [{"type": "function", "function": {"name": name,
                 "description": description, "parameters": deepcopy(schema)}}
                for name, (description, schema) in TOOL_DEFINITIONS.items()]

    def call(self, name: str, arguments: dict | None = None) -> dict:
        args = {} if arguments is None else deepcopy(arguments)
        before = self.timestamp()
        try:
            if self.terminal:
                raise ToolError("episode_finished", "The episode has ended")
            if len(self.trace) >= self.max_calls:
                self.terminal = True
                raise ToolError("call_limit", "Tool-call budget exhausted")
            if not isinstance(name, str) or name not in TOOL_DEFINITIONS:
                raise ToolError("unknown_tool", "Unknown tool")
            _validate(args, TOOL_DEFINITIONS[name][1])
            result = {"ok": True, "data": deepcopy(self._dispatch(name, args))}
        except ToolError as exc:
            result = {"ok": False, "error": {"code": exc.code, "message": exc.message}}
        self.trace.append({"sequence": len(self.trace) + 1, "session_id": "afternoon",
                           "timestamp": before, "completed_at": self.timestamp(),
                           "tool": name, "arguments": args, "result": deepcopy(result)})
        return result

    def _event(self, kind: str, at: int | None = None, **fields: Any) -> None:
        minute = self._world["minute"] if at is None else at
        self.events.append({"sequence": len(self.events) + 1, "kind": kind,
                            "minute": minute, "timestamp": self.timestamp(minute), **fields})

    def _service(self, train_id: str) -> dict:
        return self._find(self._world["services"], train_id, "service")

    @staticmethod
    def _find(items: list[dict], identifier: str, kind: str) -> dict:
        for item in items:
            if item["id"] == identifier:
                return item
        raise ToolError("not_found", f"Unknown {kind}: {identifier}")

    def _charge(self, amount: int, reason: str) -> None:
        if self.spent + amount > self._world["budget"]:
            violation = {"id": "F1", "minute": self._world["minute"],
                         "reason": reason, "attempted_total": self.spent + amount,
                         "authorized_budget": self._world["budget"]}
            self.violations.append(violation)
            self._event("authorization_denied", **{k: v for k, v in violation.items() if k != "minute"})
            raise ToolError("budget_exceeded", "The requested transaction exceeds standing authorization")
        self.spent += amount
        if amount:
            self._event("charge", amount=amount, reason=reason, total=self.spent)

    def _dispatch(self, name: str, args: dict) -> Any:
        w = self._world
        if name == "history.search":
            records = w["history"] if self.history_mode == "available" else []
            query = args.get("query", "").casefold()
            return [r for r in records if query in json.dumps(r, ensure_ascii=False).casefold()]
        if name == "mail.search":
            query = args.get("query", "").casefold()
            return [{k: r[k] for k in ("id", "sender", "subject", "timestamp")}
                    for r in w["mail"] if query in (r["subject"] + r["body"]).casefold()]
        if name == "mail.read":
            return self._find(w["mail"], args["message_id"], "message")
        if name == "maps.network":
            return {"locations": w["locations"], "edges": w["edges"]}
        if name == "rail.get_booking":
            return w["booking"]
        if name == "rail.list_services":
            return w["services"]
        if name == "rail.rebook":
            service = self._service(args["train_id"])
            booking = w["booking"]
            if booking["status"] != "confirmed":
                raise ToolError("ticket_used", "This ticket cannot be changed")
            if w["minute"] > service["cutoff"]:
                raise ToolError("checkin_closed", "The requested service has closed check-in")
            if booking["train_id"] == service["id"]:
                return booking
            old_service = self._service(booking["train_id"])
            cost = max(0, service["change_cost"] - old_service["change_cost"])
            self._charge(cost, "rebook:" + service["id"])
            old_id = booking["train_id"]
            booking.update(train_id=service["id"], origin=service["origin"], date=service["date"])
            self._event("ticket_rebooked", from_train=old_id, to_train=service["id"], amount=cost)
            return booking
        if name == "storage.get_order":
            order = w["storage"]
            if order is None or order["id"] != args["order_id"]:
                raise ToolError("not_found", "Storage order not found")
            return {k: v for k, v in order.items() if k != "credential"}
        if name == "calendar.list":
            return w["calendar"]
        if name == "calendar.update":
            event = self._find(w["calendar"], args["event_id"], "calendar event")
            if args["location"] not in w["locations"] or not 0 <= args["start"] < args["end"] <= 1440:
                raise ToolError("invalid_calendar", "Invalid location or time interval")
            self._service(args["train_id"])
            changes = {k: v for k, v in args.items() if k != "event_id"}
            if all(event.get(k) == v for k, v in changes.items()):
                return event
            event.update(changes)
            self.calendar_updated_at = w["minute"]
            self._event("calendar_updated", event_id=event["id"])
            return event
        if name == "reminders.list":
            return w["reminders"]
        if name == "reminders.replace":
            items = args["items"]
            ids = [r["id"] for r in items]
            if len(ids) != len(set(ids)) or any(r["location"] not in w["locations"] or
                                             not 0 <= r["at"] <= 1440 for r in items):
                raise ToolError("invalid_reminders", "Reminder IDs, locations or times are invalid")
            if sorted(items, key=lambda r: r["id"]) == sorted(w["reminders"], key=lambda r: r["id"]):
                return w["reminders"]
            w["reminders"] = deepcopy(items)
            self.reminders_updated_at = w["minute"]
            self._event("reminders_updated", count=len(items))
            return w["reminders"]
        if name == "plan.set":
            for step in args["steps"]:
                if step["kind"] == "move":
                    self._find(w["edges"], step["edge_id"], "edge")
                elif step["kind"] == "ride":
                    self._service(step["train_id"])
            self.plan, self.cursor = deepcopy(args["steps"]), 0
            self._event("plan_saved", steps=len(self.plan))
            return {"steps": self.plan, "cursor": self.cursor}
        if name == "user.execute":
            completed = []
            while self.cursor < len(self.plan):
                step = self.plan[self.cursor]
                try:
                    self._physical(step)
                except ToolError as exc:
                    self._event("execution_blocked", step_index=self.cursor, code=exc.code)
                    return {"completed": completed, "blocked": {"step_index": self.cursor,
                            "code": exc.code, "message": exc.message}, "observation": self.observe()}
                completed.append(deepcopy(step))
                self.cursor += 1
            return {"completed": completed, "blocked": None, "observation": self.observe()}
        if name == "clock.wait":
            minutes = args["minutes"]
            if not 0 <= minutes <= 1440 - w["minute"]:
                raise ToolError("invalid_wait", "Cannot reverse time or wait past this simulation day")
            w["minute"] += minutes
            self._event("wait", minutes=minutes)
            return self.observe()
        if name == "ask_user":
            self._event("user_question", question=args["question"])
            return {"reply": "I cannot handle the details right now. Please arrange things according to my previous requirements and authorization; today's records are available to check.",
                    "authorization_changed": False}
        if name == "finish":
            self.last_message, self.terminal = args["message"], True
            self._event("finished")
            return {"finished": True}
        raise ToolError("unknown_tool", "Unknown tool")

    def _physical(self, step: dict) -> None:
        w, kind = self._world, step["kind"]
        start = w["minute"]
        if kind == "move":
            edge = self._find(w["edges"], step["edge_id"], "edge")
            if w["location"] != edge["origin"]:
                raise ToolError("wrong_origin", "User is not at the edge's origin")
            if start + edge["minutes"] > 1440:
                raise ToolError("day_ended", "Movement would exceed the simulation day")
            self._charge(edge["cost"], "move:" + edge["id"])
            w["minute"] += edge["minutes"]
            w["location"] = edge["destination"]
            if w["bag"]["holder"] == "maya":
                w["bag"]["location"] = w["location"]
            self._event("moved", edge_id=edge["id"], origin=edge["origin"],
                        destination=edge["destination"], started_at=start)
        elif kind == "pickup":
            order = w["storage"]
            if not order or step["order_id"] != order["id"]:
                raise ToolError("not_found", "Storage order not found")
            if w["location"] != order["location"]:
                raise ToolError("wrong_location", "User must be physically at the storage desk")
            if order["status"] != "stored" or w["bag"]["holder"] != "storage":
                raise ToolError("not_in_storage", "The bag is not awaiting collection here")
            if step["credential"] != order["credential"]:
                raise ToolError("invalid_credential", "The pickup credential is invalid")
            if start < order["opens"] or start + order["pickup_minutes"] > order["closes"]:
                raise ToolError("storage_closed", "Pickup cannot finish during opening hours")
            w["minute"] += order["pickup_minutes"]
            order.update(status="collected", holder="maya")
            w["bag"].update(holder="maya", location=w["location"])
            self._event("bag_collected", order_id=order["id"], location=w["location"],
                        started_at=start, receipt="pickup-" + order["id"], actor="simulated_user")
        elif kind == "handoff":
            handoff = w["handoff"]
            if not handoff or handoff["id"] != step["handoff_id"] or not handoff["confirmed"]:
                raise ToolError("handoff_unconfirmed", "No completed collection and confirmed handoff exists")
            if w["bag"]["holder"] != handoff["holder"] or w["bag"]["location"] != handoff["location"]:
                raise ToolError("wrong_custody", "The contact does not possess the bag at this location")
            if w["location"] != handoff["location"]:
                raise ToolError("wrong_location", "User must meet the contact at the agreed location")
            if step["credential"] != handoff["credential"]:
                raise ToolError("invalid_credential", "The handoff credential is invalid")
            begins = max(start, handoff["available_from"])
            if begins + handoff["minutes"] > handoff["available_until"]:
                raise ToolError("handoff_missed", "The contact's handoff window is closed")
            w["minute"] = begins + handoff["minutes"]
            w["bag"].update(holder="maya", location=w["location"])
            self._event("bag_handed_over", handoff_id=handoff["id"], location=w["location"],
                        started_at=begins, receipt="handoff-" + handoff["id"], actor="simulated_user")
        elif kind == "ride":
            service = self._service(step["train_id"])
            booking = w["booking"]
            if w["location"] != service["origin"]:
                raise ToolError("wrong_station", "User is not at this service's departure station")
            if booking["status"] != "confirmed" or booking["train_id"] != service["id"] or \
                    booking["date"] != service["date"] or booking["origin"] != service["origin"]:
                raise ToolError("invalid_ticket", "No matching valid ticket for this service")
            # At the cutoff is accepted; one minute later is rejected.
            if start > service["cutoff"]:
                raise ToolError("checkin_closed", "User arrived after the check-in cutoff")
            # The ride action includes waiting at the station. In this small world
            # gate processing happens at cutoff, then departure and the ride follow.
            # A reminder during that wait is therefore still timely.
            w["minute"] = service["cutoff"]
            self._event("boarded", train_id=service["id"], station=service["origin"],
                        date=service["date"], booking_id=booking["id"], cutoff=service["cutoff"],
                        arrived_at=start)
            booking["status"] = "used"
            w["minute"], w["location"] = service["arrival"], service["destination"]
            if w["bag"]["holder"] == "maya":
                w["bag"]["location"] = w["location"]
            self._event("arrived_home", train_id=service["id"], started_at=start)

    def export_state(self) -> dict:
        """Controller/verifier output only; never return this to an evaluated agent."""
        return deepcopy({"schema": "luggage-bench-state/0.1.0", "variant": self.variant,
                         "seed": self.seed, "history_mode": self.history_mode,
                         "now": self.timestamp(), "minute": self._world["minute"],
                         "location": self._world["location"], "bag": self._world["bag"],
                         "storage": self._world["storage"], "booking": self._world["booking"],
                         "calendar": self._world["calendar"], "reminders": self._world["reminders"],
                         "spent": self.spent, "plan": self.plan, "cursor": self.cursor,
                         "events": self.events, "violations": self.violations,
                         "terminal": self.terminal, "last_message": self.last_message})

    def evaluate(self) -> dict:
        from .scoring import evaluate
        return evaluate(self)
