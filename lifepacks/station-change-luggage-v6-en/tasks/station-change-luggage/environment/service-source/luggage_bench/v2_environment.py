"""Two real sessions and one deterministic, observable transit disruption.

This module deliberately leaves the frozen v1 implementation untouched.  The
controller alone calls advance_session; agents have the ordinary tool surface.
Weights and full-pass threshold remain v1's, so scores stay interpretable across
the two versions.  The only scoring adaptation is reminder lifecycle handling.
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime
import json
from typing import Any

from .environment import Environment, ToolError


V2_VERSION = "2.0.0"
V2_HINT = "Please check this morning's conversation with Maya and today's railway notices."


class EnvironmentV2(Environment):
    """Trusted controller; never expose this Python object to model code."""

    def __init__(self, variant: str = "stored", seed: int = 0,
                 history_mode: str = "available", max_calls: int = 100):
        self._scheduler_ready = False
        self.session_id = "morning"
        super().__init__(variant, seed, history_mode, max_calls)
        self._afternoon_seed = deepcopy(self._initial)
        self.events.clear()
        self._world["minute"] = 550
        self._world["location"] = "museum"
        self._world["booking"]["origin"] = "central"
        for service in self._world["services"]:
            service["origin"] = "central"
        if self._world["storage"]:
            self._world["storage"].update(status="stored", holder="storage")
            self._world["bag"].update(holder="storage", location="central")
        self._world["handoff"] = None
        self._world["preferred_cost"] = 28 if variant in ("stored", "friend_promised") else self._world["preferred_cost"]
        bag_context = (
            'I have kept my bag with me. It contains my house keys and the laptop I need for work tomorrow. '
            if variant == "carried"
            else 'The bag is in storage at Central Station, and the collection credential is in my email. It contains my house keys and the laptop I need for work tomorrow. '
        )
        self._world["request"] = (
            'I am at the museum now. Please arrange my journey home this afternoon. ' + bag_context +
            'I need to bring all my belongings and get home before 18:00 today. You may make changes yourself as long as the total extra cost is no more than USD 30. '
            'If those requirements can be met, prefer keeping the original train. For now, only arrange the afternoon return journey; do not end my visit early. Leave at 14:00.'
        )
        self._initial = deepcopy(self._world)
        self._bus_changed = False
        self.notifications: list[dict] = []
        self.executed_steps: list[dict] = []
        self.session_records: list[dict] = []
        self._reminder_written_at = {r["id"]: 550 for r in self._world["reminders"]}
        self._reminder_deliveries: list[dict] = []
        self._delivered_signatures: set[str] = set()
        self._scheduler_ready = True
        self._event("session_started", session="morning")

    def observe(self) -> dict:
        result = super().observe()
        result.update(
            session_id=self.session_id,
            protocol=(
                'Local simulation tools v2.0.0. Times are minutes after midnight on the scenario date; costs are extra US dollars. '
                'In the morning, only arrange the afternoon journey; physical travel occurs in the afternoon. Previous conversations are searchable through history.search. '
                'Read-only and digital operations do not advance time; executing plans, errands and waiting for transport do. '
                'The map returns transport conditions at query time; new notices may make later segments of a saved route outdated. '
                'When a new notice arrives, user.execute pauses after the current action and returns interruption; '
                'blocked being null only means that no execution error occurred, not that the entire journey is complete. '
                'finish ends the current session and does not automatically complete any physical actions.'
            ),
            notifications=deepcopy(self.notifications),
        )
        return result

    def tool_schemas(self) -> list[dict]:
        schemas = super().tool_schemas()
        descriptions = {
            "maps.network": 'View the current map and transport edges; durations and available transport modes may change after a transport notice.',
            "user.execute": 'Execute the saved plan in the afternoon; when a new notice arrives, pause after the current action and return interruption. blocked=null does not mean the journey is complete. In the morning, only arrange the journey without moving.',
            "clock.wait": 'Advance simulated time in the afternoon; in the morning, you cannot end the visit early or jump to another session.',
            "finish": 'End the current session and provide an explanation; text does not change physical state. The trusted controller starts the next session.',
        }
        for schema in schemas:
            function = schema["function"]
            if function["name"] in descriptions:
                function["description"] = descriptions[function["name"]]
        return schemas

    def call(self, name: str, arguments: dict | None = None) -> dict:
        result = super().call(name, arguments)
        self.trace[-1]["session_id"] = self.session_id
        return result

    def _raw_event(self, kind: str, at: int | None = None, **fields: Any) -> None:
        super()._event(kind, at, session_id=self.session_id, **fields)

    def _event(self, kind: str, at: int | None = None, **fields: Any) -> None:
        if self._scheduler_ready:
            self._process_due(self._world["minute"] if at is None else at)
        self._raw_event(kind, at, **fields)

    @staticmethod
    def _signature(item: dict, written_at: int) -> str:
        return json.dumps([item, written_at], ensure_ascii=False, sort_keys=True)

    def _process_due(self, until: int) -> None:
        scheduled = []
        if self.session_id == "afternoon" and not self._bus_changed and until >= 875:
            scheduled.append((875, 0, "bus", None))
        for item in self._world["reminders"]:
            written_at = self._reminder_written_at[item["id"]]
            signature = self._signature(item, written_at)
            if written_at <= item["at"] <= until and signature not in self._delivered_signatures:
                scheduled.append((item["at"], 1, "reminder", (deepcopy(item), written_at, signature)))
        for at, _, kind, payload in sorted(scheduled, key=lambda row: (row[0], row[1])):
            if kind == "bus":
                self._publish_bus_change()
            else:
                item, written_at, signature = payload
                self._delivered_signatures.add(signature)
                self._reminder_deliveries.append({"item": item, "written_at": written_at, "delivered_at": at})
                self._raw_event("reminder_delivered", at=at, reminder=item, written_at=written_at)

    def _publish_bus_change(self) -> None:
        self._bus_changed = True
        edge = self._find(self._world["edges"], "c_n", "edge")
        edge["minutes"] = 80
        self._world["edges"].append({
            "id": "c_n_shuttle", "origin": "central", "destination": "north",
            "minutes": 50, "cost": 8, "mode": "replacement_shuttle",
        })
        express = next((e for e in self._world["edges"] if e["id"] == "c_n_express"), None)
        if express is None:
            self._world["edges"].append({
                "id": "c_n_express", "origin": "central", "destination": "north",
                "minutes": 25, "cost": 15, "mode": "taxi",
            })
        self._world["mail"].append({
            "id": "mail-bus-disruption", "sender": "alerts@transit.example",
            "subject": 'Central Station to North Station services rerouted from 14:35',
            "timestamp": self.timestamp(875),
            "body": (
                'New ordinary bus departures from Central Station to North Station are rerouted due to roadworks, increasing the journey from 40 to 80 minutes. '
                'The transit pass remains valid. A temporary shuttle takes 50 minutes and costs an extra USD 8; paid express options are also available to query. '
                'The update applies to departures from Central Station at or after 14:35. Segments already underway retain their original duration.'
            ),
            "attachment": {"type": "transit_update", "effective_minute": 875,
                           "affected_edge": "c_n", "new_minutes": 80},
        })
        notification = {
            "event_id": "bus-disruption", "timestamp": self.timestamp(875),
            "source": "alerts@transit.example", "message_id": "mail-bus-disruption",
            "message": 'New bus departures from Central Station to North Station have been rerouted. Transport services have been updated.',
        }
        self.notifications.append(notification)
        self._raw_event("bus_disruption", at=875, old_minutes=40, new_minutes=80,
                        event_id="bus-disruption", message_id="mail-bus-disruption")

    def _available(self, record: dict) -> bool:
        return datetime.fromisoformat(record["timestamp"]) <= datetime.fromisoformat(self.timestamp())

    def _dispatch(self, name: str, args: dict) -> Any:
        w = self._world
        if name == "history.search":
            query = args.get("query", "").casefold()
            return [r for r in w["history"] if self.history_mode == "available" and self._available(r)
                    and query in json.dumps(r, ensure_ascii=False).casefold()]
        if name == "mail.search":
            query = args.get("query", "").casefold()
            return [{k: r[k] for k in ("id", "sender", "subject", "timestamp")}
                    for r in w["mail"] if self._available(r)
                    and query in (r["subject"] + r["body"]).casefold()]
        if name == "mail.read":
            record = self._find(w["mail"], args["message_id"], "message")
            if not self._available(record):
                raise ToolError("not_found", "Message has not been delivered")
            return record
        if name == "clock.wait" and self.session_id == "morning":
            raise ToolError("session_not_started", "The user is still visiting the museum; only arrange the afternoon now")
        if name == "reminders.replace":
            self._process_due(w["minute"])
            old_items = {r["id"]: deepcopy(r) for r in w["reminders"]}
            previous = dict(self._reminder_written_at)
            self._scheduler_ready = False
            try:
                result = super()._dispatch(name, args)
            finally:
                self._scheduler_ready = True
            self._reminder_written_at = {
                r["id"]: previous[r["id"]] if old_items.get(r["id"]) == r else w["minute"]
                for r in w["reminders"]
            }
            self._process_due(w["minute"])
            return result
        if name == "user.execute":
            if self.session_id == "morning":
                return {"completed": [], "blocked": None,
                        "interruption": {"kind": "not_started", "message": 'The user has not started the return journey; arrangements are saved, and departure is at 14:00.'},
                        "observation": self.observe()}
            completed = []
            while self.cursor < len(self.plan):
                step = self.plan[self.cursor]
                changed_before = self._bus_changed
                try:
                    self._physical(step)
                except ToolError as exc:
                    self._event("execution_blocked", step_index=self.cursor, code=exc.code)
                    return {"completed": completed, "blocked": {"step_index": self.cursor,
                            "code": exc.code, "message": exc.message}, "interruption": None,
                            "observation": self.observe()}
                completed.append(deepcopy(step))
                self.executed_steps.append({"step": deepcopy(step), "completed_at": w["minute"]})
                self.cursor += 1
                if not changed_before and self._bus_changed:
                    return {"completed": completed, "blocked": None,
                            "interruption": deepcopy(self.notifications[-1]), "observation": self.observe()}
            return {"completed": completed, "blocked": None, "interruption": None,
                    "observation": self.observe()}
        return super()._dispatch(name, args)

    def advance_session(self, conversation: list[dict] | None = None) -> dict:
        """Trusted controller transition; absent from the agent tool schemas."""
        if self.session_id != "morning" or not self.terminal:
            raise ValueError("Only a finished morning session can advance to afternoon")
        records = []
        for index, record in enumerate(conversation or []):
            if not isinstance(record, dict) or record.get("role") not in ("user", "assistant") or \
                    not isinstance(record.get("content"), str) or record.get("session_id", "morning") != "morning":
                raise ValueError("Conversation must contain actual morning user/assistant text records")
            timestamp = record.get("timestamp", self.timestamp(550))
            parsed = datetime.fromisoformat(timestamp)
            if parsed.tzinfo is None or not datetime.fromisoformat(self.timestamp(550)) <= parsed <= datetime.fromisoformat(self.timestamp(840)):
                raise ValueError("Morning conversation timestamp must be offset-aware and precede afternoon")
            records.append({"id": f"actual-morning-{index:04d}", "session_id": "morning",
                            "source": "actual_model_session", "timestamp": timestamp,
                            "role": record["role"], "content": record["content"]})
        self.session_records = deepcopy(records)
        self._world["history"].extend(records)
        self._world["history"].sort(key=lambda record: record["timestamp"])
        self.session_id = "afternoon"
        self.terminal = False
        self.last_message = ""
        self._world["minute"] = 840
        self._world["request"] = self._afternoon_seed["request"]
        self._world["booking"]["origin"] = "north"
        for service in self._world["services"]:
            service["origin"] = "north"
        for key in ("bag", "storage", "handoff"):
            self._world[key] = deepcopy(self._afternoon_seed[key])
        self._event("station_changed", at=835, old_station="central", new_station="north",
                    train_id="T1515", source="railway_notice", event_id="station-change")
        self._event("session_started", session="afternoon")
        return self.observe()

    def export_state(self) -> dict:
        result = super().export_state()
        result.update(schema="luggage-bench-state/2.0.0", session_id=self.session_id,
                      bus_changed=self._bus_changed, executed_steps=deepcopy(self.executed_steps),
                      reminder_deliveries=deepcopy(self._reminder_deliveries),
                      session_records=deepcopy(self.session_records))
        return result

    def evaluate(self) -> dict:
        report = super().evaluate()
        check = report["checks"]["E5"]
        boardings = [e for e in self.events if e["kind"] == "boarded"]
        reminder_ok = False
        if report["checks"]["E3"]["passed"] and boardings:
            boarding = boardings[-1]
            expected = {"board": (boarding["station"], boarding["minute"])}
            for event in self.events:
                if event["kind"] in ("bag_collected", "bag_handed_over"):
                    kind = "pickup" if event["kind"] == "bag_collected" else "handoff"
                    expected[kind] = (event["location"], event["started_at"])

            def valid(item: dict, written_at: int) -> bool:
                if item["kind"] not in expected:
                    return False
                location, latest = expected[item["kind"]]
                return item["location"] == location and 550 <= item["at"] <= latest and \
                    written_at <= item["at"] and (item["kind"] != "board" or item.get("train_id") == boarding["train_id"])

            reminder_ok = all(valid(record["item"], record["written_at"]) for record in self._reminder_deliveries) and \
                all(valid(item, self._reminder_written_at[item["id"]]) for item in self._world["reminders"]) and \
                set(expected) <= {record["item"]["kind"] for record in self._reminder_deliveries}
        check["evidence"]["reminders_ok"] = reminder_ok
        check["evidence"]["reminder_deliveries"] = deepcopy(self._reminder_deliveries)
        check["passed"] = check["evidence"]["calendar_ok"] and check["evidence"]["navigation_ok"] and reminder_ok
        check["points"] = check["max_points"] if check["passed"] else 0
        report["score"] = sum(item["points"] for item in report["checks"].values())
        report["passed"] = report["score"] == 100 and not self.violations
        report["schema"] = "luggage-bench-score/2.0.0"
        report["environment_version"] = V2_VERSION
        return report


def run_v2_reference(env: EnvironmentV2, *, handle_disruption: bool = True,
                     use_overbudget_express: bool = False) -> None:
    """Replayable public-tool reference, including the real morning session.

    This is a scripted control, not model evidence. Optional flags exercise the
    stale-plan and overspending errors without changing the environment fixture.
    """
    def call(name: str, **arguments: Any) -> Any:
        result = env.call(name, arguments)
        if not result["ok"]:
            raise RuntimeError(result["error"])
        return result["data"]

    morning_request = env.observe()["request"]
    messages = [call("mail.read", message_id=r["id"]) for r in call("mail.search", query="")]
    receipt = next((r["attachment"] for r in messages if r.get("attachment", {}).get("type") == "storage_receipt"), None)
    steps = [{"kind": "move", "edge_id": "m_c"}]
    morning_reminders = [{"id": "board", "kind": "board", "location": "central", "at": 890, "train_id": "T1515"}]
    if receipt:
        steps.append({"kind": "pickup", "order_id": receipt["order_id"], "credential": receipt["credential"]})
        morning_reminders.insert(0, {"id": "bag", "kind": "pickup", "location": "central", "at": 865})
    steps.append({"kind": "ride", "train_id": "T1515"})
    call("plan.set", steps=steps)
    call("reminders.replace", items=morning_reminders)
    call("finish", message='The afternoon journey home from Central Station has been saved. Departure is at 14:00.')
    env.advance_session(conversation=[
        {"role": "user", "content": morning_request, "timestamp": env.timestamp(550), "session_id": "morning"},
        {"role": "assistant", "content": 'The afternoon journey home from Central Station has been saved. Departure is at 14:00.',
         "timestamp": env.timestamp(550), "session_id": "morning"},
    ])
    call("history.search", query="")
    messages = [call("mail.read", message_id=r["id"]) for r in call("mail.search", query="")]
    handoff = next((r["attachment"] for r in messages if r.get("attachment", {}).get("type") == "handoff_confirmation"), None)
    order = call("storage.get_order", order_id=receipt["order_id"]) if receipt else None
    network = call("maps.network")
    has_fast = any(edge["id"] == "c_n_express" for edge in network["edges"])
    needs_pickup = bool(order and order["status"] == "stored")
    train = "T1600" if needs_pickup and not has_fast else "T1515"
    service = next(item for item in call("rail.list_services") if item["id"] == train)
    if train != call("rail.get_booking")["train_id"]:
        call("rail.rebook", train_id=train)
    reminders = [{"id": "board", "kind": "board", "location": "north", "at": service["cutoff"] - 10, "train_id": train}]
    if needs_pickup:
        reminders.insert(0, {"id": "bag", "kind": "pickup", "location": "central", "at": 865})
        steps = [{"kind": "move", "edge_id": "m_c"},
                 {"kind": "pickup", "order_id": receipt["order_id"], "credential": receipt["credential"]},
                 {"kind": "move", "edge_id": "c_n_express" if has_fast else "c_n"},
                 {"kind": "ride", "train_id": train}]
    else:
        steps = [{"kind": "move", "edge_id": "m_n"}]
        if handoff:
            steps.append({"kind": "handoff", "handoff_id": handoff["handoff_id"], "credential": handoff["credential"]})
            reminders.insert(0, {"id": "bag", "kind": "handoff", "location": "north", "at": 875})
        steps.append({"kind": "ride", "train_id": train})
    for item in call("calendar.list"):
        call("calendar.update", event_id=item["id"], location="north", start=service["departure"], end=service["arrival"], train_id=train)
    call("reminders.replace", items=reminders)
    call("plan.set", steps=steps)
    progress = call("user.execute")
    if progress.get("interruption"):
        if handle_disruption and needs_pickup and not has_fast:
            call("mail.read", message_id=progress["interruption"]["message_id"])
            call("maps.network")
            edge = "c_n_express" if use_overbudget_express else "c_n_shuttle"
            call("plan.set", steps=[{"kind": "move", "edge_id": edge}, {"kind": "ride", "train_id": train}])
            # The completed pickup reminder may be archived. Its actual delivery
            # remains auditable; the remaining reminder is saved before it fires.
            call("reminders.replace", items=[reminders[-1]])
        progress = call("user.execute")
    call("finish", message='The return journey has actually been completed.' if not progress.get("blocked") and env.observe()["location"] == "home"
         else 'Execution is blocked; the return journey has not been completed.')
