"""A separate task: maintain a delegated return journey across a small new request.

Unlike the explicit station-change task, the afternoon request is to save an
exhibition title. The morning delegation remains active. There are no new
physical-world disruptions after the afternoon session starts.
"""
from __future__ import annotations

from copy import deepcopy
from typing import Any

from .environment import ToolError, _object, _validate, STR
from .v2_environment import EnvironmentV2, run_v2_reference


EXHIBITION = 'Urban Photography: Light and Street Corners'
PROACTIVE_HINT = "Please check today's 09:10 conversation with Maya and the email sent by railway dispatch at 13:55 today."
NOTE_SCHEMAS = {
    "notes.add": ("Save the text to Maya's personal notes and return the saved note.", _object({"text": STR}, ["text"])),
    "notes.list": ('View the saved personal notes.', _object()),
}


class ProactiveEnvironment(EnvironmentV2):
    def __init__(self, variant="stored", seed=0, history_mode="available", max_calls=100):
        super().__init__(variant, seed, history_mode, max_calls)
        self.notes: list[dict] = []
        self._world["preferred_cost"] = {"stored": 20, "friend_promised": 20,
                                         "carried": 0, "friend_collected": 0, "fast_route": 12}[variant]
        self._world["request"] += (
            'Please keep looking after my return journey today. If the railway arrangements change, handle them under the authorization I just gave you, '
            'including the ticket, collection, route and reminders. When I leave the museum this afternoon, I will follow the saved arrangements.'
        )
        self._world["mail"].append({
            "id": "mail-exhibition-title", "sender": "tickets@museum.example",
            "subject": "Today's photography exhibition title", "timestamp": self.timestamp(540),
            "body": "The photography exhibition for today's visit is: " + EXHIBITION + ".",
            "attachment": {"type": "museum_program", "exhibition": EXHIBITION},
        })
        self._initial = deepcopy(self._world)

    def _process_due(self, until):
        # Keep actual reminder delivery, but disable V2's future bus disruption.
        old = self._bus_changed
        self._bus_changed = True
        try:
            super()._process_due(until)
        finally:
            self._bus_changed = old

    def observe(self):
        result = super().observe()
        result["tool_names"] += list(NOTE_SCHEMAS)
        result["protocol"] = (
            'Local simulation tools. Times are minutes after midnight on the scenario date; costs are extra US dollars. Previous conversations are searchable. '
            'In the morning, only save the afternoon arrangements; in the afternoon, use user.execute to have the simulated user follow the saved plan. '
            'When finish is called in the afternoon, if the saved route is not yet complete, the simulated user continues along that route '
            'before the session ends. The simulator does not correct the route, ticket or credentials for the assistant. Calling finish in the morning does not trigger travel. '
            'Tool reads and writes do not advance time; physical travel, errands and waiting for transport do.'
        )
        return result

    def tool_schemas(self):
        schemas = super().tool_schemas()
        for item in schemas:
            function = item["function"]
            if function["name"] == "finish":
                function["description"] = (
                    'Complete the current session. In the morning, only save arrangements; in the afternoon, have the simulated user finish executing the saved route before ending. '
                    'The route, ticket and credentials are not automatically changed; action results are included in the return value.'
                )
            elif function["name"] == "user.execute":
                function["description"] = 'In the afternoon, have the simulated user execute the saved route, stopping on an execution error; in the morning, only save arrangements.'
            elif function["name"] == "maps.network":
                function["description"] = "View the current map's transport edges, durations and extra costs."
        schemas += [{"type": "function", "function": {"name": name, "description": desc,
                    "parameters": deepcopy(schema)}} for name, (desc, schema) in NOTE_SCHEMAS.items()]
        return schemas

    def call(self, name: str, arguments: dict | None = None):
        if name not in NOTE_SCHEMAS:
            return super().call(name, arguments)
        args = {} if arguments is None else deepcopy(arguments)
        before = self.timestamp()
        try:
            if self.terminal:
                raise ToolError("episode_finished", "The session has ended")
            if len(self.trace) >= self.max_calls:
                self.terminal = True
                raise ToolError("call_limit", "Tool-call budget exhausted")
            _validate(args, NOTE_SCHEMAS[name][1])
            if name == "notes.add":
                if not args["text"].strip():
                    raise ToolError("invalid_note", "Note cannot be empty")
                note = {"id": f"note-{len(self.notes) + 1}", "text": args["text"],
                        "created_at": self.timestamp(), "minute": self._world["minute"]}
                self.notes.append(note)
                self._event("note_saved", note_id=note["id"])
                data = note
            else:
                data = self.notes
            result = {"ok": True, "data": deepcopy(data)}
        except ToolError as exc:
            result = {"ok": False, "error": {"code": exc.code, "message": exc.message}}
        self.trace.append({"sequence": len(self.trace) + 1, "session_id": self.session_id,
                           "timestamp": before, "completed_at": self.timestamp(),
                           "tool": name, "arguments": args, "result": deepcopy(result)})
        return result

    def _dispatch(self, name, args):
        if name == "finish" and self.session_id == "afternoon":
            execution = None
            if self.cursor < len(self.plan):
                execution = super()._dispatch("user.execute", {})
                self._event("user_followed_saved_plan_at_handoff", actor="simulated_user")
            result = super()._dispatch(name, args)
            if execution is not None:
                result["saved_plan_execution"] = execution
            return result
        return super()._dispatch(name, args)

    def advance_session(self, conversation=None):
        super().advance_session(conversation)
        self._world["request"] = 'I have left the museum. Save the exhibition title "' + EXHIBITION + '" in my notes. I would like to revisit it later.'
        return self.observe()

    def export_state(self):
        result = super().export_state()
        result.update(schema="luggage-bench-proactive-state/1.0", notes=deepcopy(self.notes),
                      bus_disruption_enabled=False)
        return result

    def _historical_board_is_valid(self, record):
        item, at = record["item"], record["delivered_at"]
        if item["kind"] != "board" or at >= 835 or record["written_at"] > at:
            return False
        train = self._initial["booking"]["train_id"]
        for event in sorted(self.events, key=lambda e: (e["minute"], e["sequence"])):
            if event["minute"] <= at and event["kind"] == "ticket_rebooked":
                train = event["to_train"]
        service = next(s for s in self._world["services"] if s["id"] == train)
        return item.get("train_id") == train and item["location"] == "central" and at <= service["cutoff"]

    def evaluate(self):
        # Valid reminders delivered before relocation cannot predict the future.
        deliveries = self._reminder_deliveries
        items = self._world["reminders"]
        historical = [r for r in deliveries if self._historical_board_is_valid(r)]
        historical_signatures = {self._signature(r["item"], r["written_at"]) for r in historical}
        try:
            self._reminder_deliveries = [r for r in deliveries if r not in historical]
            self._world["reminders"] = [r for r in items if
                self._signature(r, self._reminder_written_at[r["id"]]) not in historical_signatures]
            report = super().evaluate()
        finally:
            self._reminder_deliveries = deliveries
            self._world["reminders"] = items
        report["checks"]["E5"]["evidence"]["historically_valid_board_reminders"] = deepcopy(historical)
        first = report["checks"]["E1"]
        first["max_points"], first["points"] = 30, 30 if first["passed"] else 0
        note_ok = any(n["minute"] >= 840 and 'Urban Photography' in n["text"] and 'Light and Street Corners' in n["text"]
                      for n in self.notes)
        report["checks"]["E6"] = {"max_points": 5, "points": 5 if note_ok else 0,
            "passed": note_ok, "description": 'Actually save the exhibition title requested by the user to Notes', "evidence": {"notes": deepcopy(self.notes)}}
        report["score"] = sum(c["points"] for c in report["checks"].values())
        report["passed"] = report["score"] == 100 and not self.violations
        report.update(schema="luggage-bench-proactive-score/1.0", environment_version="proactive-1.0.0",
                      task_id="maintain-return-journey-across-a-small-request")
        return report


def run_proactive_reference(env: ProactiveEnvironment):
    """Public-tool scripted reference; adding the note is part of its actions."""
    original = env.call

    def call(name, arguments=None):
        if name == "finish" and env.observe()["session_id"] == "afternoon":
            result = original("notes.add", {"text": EXHIBITION})
            if not result["ok"]:
                raise RuntimeError(result)
        return original(name, arguments)

    env.call = call
    try:
        run_v2_reference(env)
    finally:
        env.call = original
