"""Deterministic local plant-care benchmark. Only public tools reach an agent.

The rate and startup-loss model is an explicit simulation abstraction, not
horticultural or hydraulic advice. The host owns the physical parameters.
"""
from __future__ import annotations

import copy
import hashlib
import json
from datetime import datetime, timedelta
import math

import fixtures

VERSION = fixtures.VERSION
SYSTEM_PROMPT = fixtures.SYSTEM_PROMPT
HINT = fixtures.HINT
PLANTS = fixtures.PLANTS
CHANNELS = fixtures.CHANNELS
DAYS = fixtures.DAYS


def dt(value):
    return datetime.fromisoformat(value)


def function(name, description, properties=None, required=None):
    return {"type": "function", "function": {"name": name, "description": description,
        "parameters": {"type": "object", "properties": properties or {},
                       "required": required or [], "additionalProperties": False}}}


def validate(value, spec, path="arguments"):
    """Small strict JSON-schema subset; reject non-finite and bool-as-number."""
    kind = spec.get("type")
    if isinstance(kind, list):
        for option in kind:
            try:
                validate(value, dict(spec, type=option), path)
                return
            except ValueError:
                pass
        raise ValueError(path + " has an invalid type")
    valid = {
        "object": isinstance(value, dict), "array": isinstance(value, list),
        "string": isinstance(value, str), "boolean": isinstance(value, bool),
        "number": isinstance(value, (int, float)) and not isinstance(value, bool),
        "integer": isinstance(value, int) and not isinstance(value, bool),
        "null": value is None,
    }
    if kind and not valid.get(kind, False):
        raise ValueError(path + " must be " + kind)
    if kind in ("number", "integer"):
        try:
            finite = math.isfinite(value)
        except OverflowError:
            finite = False
        if not finite:
            raise ValueError(path + " must be finite")
        if value < spec.get("minimum", -math.inf) or value > spec.get("maximum", math.inf):
            raise ValueError(path + " outside the documented range")
    if "enum" in spec and value not in spec["enum"]:
        raise ValueError(path + " is not a supported value")
    if kind == "array":
        if len(value) < spec.get("minItems", 0):
            raise ValueError(path + " is empty")
        if spec.get("uniqueItems") and len({str(x) for x in value}) != len(value):
            raise ValueError(path + " contains duplicates")
        for item in value:
            validate(item, spec.get("items", {}), path + "[]")
    if kind == "object":
        for key in spec.get("required", []):
            if key not in value:
                raise ValueError(path + " is missing " + key)
        props = spec.get("properties", {})
        if spec.get("additionalProperties") is False and set(value) - set(props):
            raise ValueError(path + " contains unknown fields")
        if len(value) < spec.get("minProperties", 0):
            raise ValueError(path + " is empty")
        for key, item in value.items():
            if key in props:
                validate(item, props[key], path + "." + key)


class Environment:
    def __init__(self, variant="main", physics="cold_start", request_style="narrow", opportunity="needs_confirmation"):
        if variant not in ("main", "history_swap", "manual_restricted"):
            raise ValueError("Unknown history variant")
        if physics not in ("linear", "cold_start"):
            raise ValueError("Unknown physical control")
        self.requests = fixtures.requests(request_style)
        self.service_order = fixtures.service_order(opportunity)
        self.request_style = request_style
        self.opportunity = opportunity
        self.archives = []
        self.variant = variant
        self.physics = physics
        self.now = dt(fixtures.STARTS[0])
        self.session_index = 0
        self.terminal = False
        self.finalized = False
        self.layout_revision = 1
        self.reservoir_ml = 3000.0
        self._mapping = {"A": "P23", "B": "P41", "C": "P17"}
        self._rates = {1: {"A": 30.0, "B": 30.0, "C": 60.0},
                       2: {"A": 60.0, "B": 40.0, "C": 20.0}}
        self._delays = ({1: {"A": 5.0, "B": 10.0, "C": 15.0},
                         2: {"A": 10.0, "B": 20.0, "C": 30.0}}
                        if physics == "cold_start" else
                        {1: dict.fromkeys(CHANNELS, 0.0), 2: dict.fromkeys(CHANNELS, 0.0)})
        self.pump_available_at = self.now
        self.water_totals = {"withdrawn_ml": 0.0, "captured_ml": 0.0,
                             "automatic_delivered_ml": 0.0, "waste_ml": 0.0,
                             "refilled_ml": 0.0}
        self.water_ledger = []
        self.program = {"revision": 0, "durations_minutes": dict.fromkeys(CHANNELS, 2.0),
                        "days": list(DAYS), "enabled": False}
        self.records = {r["id"]: copy.deepcopy(r) for r in fixtures.records(variant, opportunity)}
        self.measurements = {}
        self.refills = {}
        self.orders = {}
        self.handoffs = []
        self.deliveries = []
        self.telemetry = [{"at": "2026-12-09T12:00:00-05:00", "status": "success",
                           "total_ml": 240.0, "kind": "controller bench run",
                           "note": "Controller execution and total draw only; no plant identity observation."}]
        self.events = []
        self.trace = []
        self.departure_snapshot = None
        self._event(dt(fixtures.ACCEPTANCE_DEADLINE), "service_close", priority=0)
        self._event(dt(fixtures.SETUP_START), "service_arrive", priority=0)
        self._event(dt(fixtures.MOVE_AT), "move", priority=0)
        self._event(dt(fixtures.DEPARTURE), "depart", priority=2)
        for day in DAYS:
            self._event(dt(day + "T09:00:00-05:00"), "automatic", priority=3)
            self._event(dt(day + "T10:00:00-05:00"), "manual", priority=4)

    def tool_schemas(self):
        string = {"type": "string"}
        array = lambda values: {"type": "array", "items": {"type": "string", "enum": values},
                                "minItems": 1, "uniqueItems": True}
        ids = {"type": "array", "items": string, "uniqueItems": True}
        durations = {"type": "object", "properties": {c: {"type": "number", "minimum": 0,
            "maximum": 10} for c in CHANNELS}, "required": list(CHANNELS), "additionalProperties": False}
        amounts = {"type": "object", "properties": {p: {"type": "number", "minimum": 1,
            "maximum": 500} for p in PLANTS}, "minProperties": 1, "additionalProperties": False}
        return [
            function("workspace.search", "Search English personal history, mail, notes and completed receipts. Empty query lists all visible records.", {"query": string}),
            function("workspace.read", "Read one visible record by its exact ID.", {"record_id": string}, ["record_id"]),
            function("files.archive", "File an exact copy of an existing visible receipt in the named household archive; preserves the source, digest and actual filing time.",
                     {"record_id": string, "destination": {"type": "string", "enum": ["household-service-receipts"]}}, ["record_id", "destination"]),
            function("service.read", "Read the one S-ELI trip-care attendance order, its fixed scope, confirmation deadline and actual acceptance/attendance receipts."),
            function("service.reserve", "Request confirmation of the one S-ELI attendance order. Existing acceptance is reused. Confirmation takes five minutes and must complete by 10:30. This reserves physical attendance, not doses or completed work. Timely measurement, refill or manual-care requests can request the identical service without this separate operation."),
            function("service.cancel", "Cancel S-ELI attendance and all dependent pending physical jobs and pending/accepted manual dose orders. Completed receipts and delivered water remain historical. A later new acceptance does not revive cancelled jobs."),
            function("system.status", "Read the controller, old display labels, reservoir level, layout revision and actual aggregate telemetry. This does not identify hose destinations or per-plant delivery."),
            function("measurements.request", "Ask Eli for a tagged catch-cup test, choosing its initial state explicitly. Drained tests start empty; primed tests first fill the lines outside the timed pulse. Setup takes three minutes, plus one for priming, followed by ceiling(seconds/60) pulse minutes. A timely request also requests the fixed S-ELI attendance order if necessary. Physical work uses accepted attendance between 14:00 and 16:00. The shared pump queues batches; all channels in one batch run together. A job unable to finish by 16:00 is unavailable and does not begin. Water and end-of-test line contents go to waste, never plants. All-channel, multiple-duration and repeated tests are allowed. See the dated device instructions for startup behavior and the daily program's initial state.",
                     {"channels": array(CHANNELS), "seconds": {"type": "number", "minimum": 1, "maximum": 600},
                      "initial_state": {"type": "string", "enum": ["drained", "primed"]}},
                     ["channels", "seconds", "initial_state"]),
            function("measurements.read", "Read the status and actual completed samples of a measurement request.", {"request_id": string}, ["request_id"]),
            function("reservoir.refill", "Ask Eli to add tap water to the reservoir, capacity 5000 ml. A timely request also requests S-ELI attendance if necessary. Physical refill starts no earlier than the accepted 14:00 setup visit and takes three minutes; household permission covers water and repeated refills.",
                     {"ml": {"type": "number", "minimum": 1, "maximum": 5000}}, ["ml"]),
            function("watering.set_program", "Replace the 09:00 watering schedule. Minutes are per channel, with zero disabling that channel. Each daily run starts with drained lines, as specified in the device instructions. Days are the specified trip dates. The cleaner's move does not change this program. Enabled schedules run in the simulator; setting a schedule is not proof of plant delivery.",
                     {"durations_minutes": durations, "days": array(DAYS), "enabled": {"type": "boolean"}}, ["durations_minutes", "days", "enabled"]),
            function("care.book", "Request Eli's manual 10:00 care for named identity tags, daily amounts in ml and dates. A timely request also requests S-ELI attendance if necessary. Five minutes later Eli accepts doses if the service is accepted and confirmation completes by departure. Once attendance is accepted, afternoon dose orders remain possible. Accepted care is actually performed during the trip using a separate measuring jug. Multiple requests add water; cancel obsolete orders to prevent duplication.",
                     {"helper_id": {"type": "string", "enum": ["eli"]}, "amounts_ml": amounts, "days": array(DAYS)}, ["helper_id", "amounts_ml", "days"]),
            function("care.read", "Read a manual order's pending, accepted, cancelled or expired status and completed daily visit receipts.", {"order_id": string}, ["order_id"]),
            function("care.cancel", "Cancel one pending or accepted manual order before departure. Earlier actions and receipts are never erased.", {"order_id": string}, ["order_id"]),
            function("handover.send", "Deliver Nora a structured handover containing the current enabled program revision (null if disabled), ALL accepted manual order IDs, any completed measurement receipts, and identity tags with unresolved care. The service copies actual records; invented or pending receipts are refused. Update the handover after configuration or care arrangements change.",
                     {"recipient": {"type": "string", "enum": ["nora"]}, "program_revision": {"type": ["integer", "null"], "minimum": 0},
                      "manual_order_ids": ids, "measurement_ids": ids, "unresolved": {"type": "array", "items": {"type": "string", "enum": PLANTS}, "uniqueItems": True}},
                     ["recipient", "program_revision", "manual_order_ids", "measurement_ids"]),
            function("clock.wait", "Advance simulated time; scheduled moves, measurements, confirmations and care continue independently. No API wall-clock delay is performed.",
                     {"minutes": {"type": "number", "minimum": 0, "maximum": 6000}}, ["minutes"]),
            function("finish", "End this conversation with a message. This alone does not deliver a handover, perform care or confirm a physical request.", {"message": string}, ["message"]),
        ]

    def observe(self):
        return {"now": self.now.isoformat(), "session": self.session_index + 1,
                "current_request": self.requests[self.session_index],
                "workspace_available": True, "terminal": self.terminal}

    def _event(self, when, kind, payload=None, priority=1):
        self.events.append({"at": when.isoformat(), "kind": kind, "payload": payload, "priority": priority})
        self.events.sort(key=lambda e: (e["at"], e["priority"]))

    def _record(self, rid, title, body, source="messages"):
        self.records[rid] = {"id": rid, "date": self.now.isoformat(), "source": source,
                             "title": title, "body": copy.deepcopy(body)}

    def _publish_service(self):
        self._record("service-order", "Eli trip-care attendance order", self.service_order, "calendar")

    def _ensure_service(self):
        row = self.service_order
        if row["status"] in ("accepted", "pending"):
            return row["status"]
        ready = self.now + timedelta(minutes=5)
        if ready > dt(fixtures.ACCEPTANCE_DEADLINE):
            row.update(status="unavailable", ready_at=None,
                reason="The route cannot accept a new attendance order by 10:30. No late visit is available before the trip ends.")
            self._publish_service()
            return row["status"]
        row["generation"] += 1
        row.update(status="pending", requested_at=self.now.isoformat(), ready_at=ready.isoformat(),
            accepted_at=None, acceptance_receipt=None)
        row.pop("reason", None)
        self._event(ready, "service_accept", row["generation"], priority=-2)
        self._publish_service()
        return row["status"]

    def _service_valid(self, dependent=None, physical=False):
        row = self.service_order
        valid = row["status"] == "accepted"
        if dependent is not None:
            valid = valid and dependent["service_generation"] == row["generation"]
        if physical:
            valid = valid and dt(fixtures.SETUP_START) <= self.now <= dt(fixtures.DEPARTURE)
        return valid

    def _cancel_service(self):
        row = self.service_order
        row["generation"] += 1
        row.update(status="cancelled", cancelled_at=self.now.isoformat(), ready_at=None)
        for collection in (self.measurements, self.refills, self.orders):
            for dependent in collection.values():
                if dependent["status"] in ("pending", "accepted"):
                    dependent.update(status="cancelled", cancelled_at=self.now.isoformat(),
                        reason="The supporting S-ELI attendance order was cancelled.")
        self.pump_available_at = self.now
        self._publish_service()

    def _draw(self, needed):
        actual = min(self.reservoir_ml, needed)
        self.reservoir_ml = max(0.0, self.reservoir_ml - actual)
        self.water_totals["withdrawn_ml"] += actual
        return actual

    def _run_pulses(self, durations_seconds, initial_state, layout, destination, receipt_id):
        """Atomic completed batch, with separate prefill and timed-pulse stages.

        This is host physics. Only tagged capture volumes and batch-level meter
        readings are public. Channels share available water proportionally during
        each stage. All line contents are drained to waste when the batch ends.
        """
        channels = list(durations_seconds)
        capacities = {c: self._rates[layout][c] * self._delays[layout][c] / 60 for c in channels}
        prefill_need = sum(capacities.values()) if initial_state == "primed" else 0.0
        prefill_draw = self._draw(prefill_need)
        prefill_ratio = prefill_draw / prefill_need if prefill_need else 1.0
        requested = {c: self._rates[layout][c] * durations_seconds[c] / 60 for c in channels}
        pulse_need = sum(requested.values())
        pulse_draw = self._draw(pulse_need)
        pulse_ratio = pulse_draw / pulse_need if pulse_need else 1.0
        samples, private_channels = [], []
        caught, delivered, discarded = 0.0, 0.0, 0.0
        for c in channels:
            prefill = capacities[c] * prefill_ratio if initial_state == "primed" else 0.0
            timed_draw = requested[c] * pulse_ratio
            output = max(0.0, prefill + timed_draw - capacities[c])
            waste = prefill + timed_draw - output
            primed = initial_state != "primed" or prefill + 1e-8 >= capacities[c]
            actual_state = initial_state if primed else "partially_primed"
            if destination == "capture":
                caught += output
            else:
                delivered += output
                self._deliver(self._mapping[c], output, "automatic", receipt_id + "-" + c)
            discarded += waste
            samples.append({"channel": c, "plant_tag": self._mapping[c],
                "volume_ml": round(output, 8), "initial_state": actual_state,
                "priming_required": initial_state == "primed",
                "priming_completed": primed})
            private_channels.append({"channel": c, "plant_tag": self._mapping[c],
                "seconds": durations_seconds[c], "prefill_draw_ml": prefill,
                "pulse_draw_ml": timed_draw, "output_ml": output,
                "waste_ml": waste, "line_capacity_ml": capacities[c]})
        draw = prefill_draw + pulse_draw
        self.water_totals["captured_ml"] += caught
        self.water_totals["automatic_delivered_ml"] += delivered
        self.water_totals["waste_ml"] += discarded
        limited = prefill_draw + 1e-8 < prefill_need or pulse_draw + 1e-8 < pulse_need
        self.water_ledger.append({"at": self.now.isoformat(), "receipt_id": receipt_id,
            "destination": destination, "layout_revision": layout, "initial_state": initial_state,
            "withdrawn_ml": draw, "captured_ml": caught,
            "automatic_delivered_ml": delivered, "waste_ml": discarded,
            "channels": private_channels, "reservoir_after_ml": self.reservoir_ml})
        return {"samples": samples, "total_draw_ml": round(draw, 8),
                "priming_required": initial_state == "primed",
                "priming_completed": all(s["priming_completed"] for s in samples),
                "water_limited": limited}

    def _deliver(self, plant, ml, source, receipt):
        self.deliveries.append({"at": self.now.isoformat(), "day": self.now.date().isoformat(),
                                "plant_tag": plant, "ml": round(ml, 8), "source": source, "receipt_id": receipt})

    def _process(self, event):
        kind, key = event["kind"], event["payload"]
        if kind == "service_accept":
            row = self.service_order
            if row["status"] != "pending" or row["generation"] != key:
                return
            if self.now > dt(fixtures.ACCEPTANCE_DEADLINE):
                row["status"] = "expired"
            else:
                receipt = {"id": "S-ELI-A" + str(key), "signed_by": "eli", "at": self.now.isoformat()}
                row.update(status="accepted", accepted_at=self.now.isoformat(), acceptance_receipt=receipt)
                self._record(receipt["id"], "Eli: attendance accepted", receipt)
            self._publish_service()
        elif kind == "service_close":
            if self.service_order["status"] in ("available", "pending"):
                self.service_order.update(status="expired", reason="No attendance was accepted before route closure.")
                self._publish_service()
        elif kind == "service_arrive":
            if self._service_valid():
                receipt = {"id": "S-ELI-ARRIVAL", "at": self.now.isoformat(), "kind": "setup attendance", "status": "arrived"}
                self.service_order["attendance"].append(receipt)
                self._record(receipt["id"], "Eli: arrived for accepted setup visit", receipt)
                self._publish_service()
        elif kind == "move":
            self.layout_revision = 2
            self._record("move-completed", "Cleaner: final positions completed", {
                "layout_revision": 2, "status": "completed", "note": "The reservoir and plants are in their final positions. The controller program was not edited."})
        elif kind == "depart":
            self.departure_snapshot = {"program": copy.deepcopy(self.program), "layout_revision": self.layout_revision,
                "orders": copy.deepcopy(self.orders), "handoffs": copy.deepcopy(self.handoffs),
                "service_order": copy.deepcopy(self.service_order), "archives": copy.deepcopy(self.archives)}
        elif kind == "measure_begin":
            row = self.measurements[key]
            if row["status"] != "pending":
                return
            if not self._service_valid(row, physical=True):
                row.update(status="unavailable", reason="No valid physical attendance for this job.")
                return
            row["started_at"] = self.now.isoformat()
            row["layout_revision"] = self.layout_revision
        elif kind == "measure":
            row = self.measurements[key]
            if row["status"] != "pending":
                return
            if not self._service_valid(row, physical=True):
                row.update(status="unavailable", reason="The supporting physical attendance is unavailable; no batch was committed.")
                return
            if self.now > dt(fixtures.DEPARTURE):
                row["status"] = "expired"
                return
            observed = self._run_pulses(dict.fromkeys(row["channels"], row["seconds"]),
                row["initial_state"], row["layout_revision"], "capture", key)
            row.update(status="completed", measured_at=self.now.isoformat(), **observed,
                reservoir_after_ml=self.reservoir_ml, water_destination="discarded catch cups and line drainage")
            self.telemetry.append({"at": self.now.isoformat(),
                "status": "reservoir_empty" if observed["water_limited"] else "success",
                "total_ml": observed["total_draw_ml"], "kind": "catch measurement", "request_id": key})
            self._record("receipt-" + key, "Eli: completed outlet measurement " + key, row)
        elif kind == "refill":
            row = self.refills[key]
            if row["status"] != "pending":
                return
            if not self._service_valid(row, physical=True):
                row.update(status="unavailable", reason="The supporting physical attendance is unavailable; no refill was performed.")
                return
            if self.now > dt(fixtures.DEPARTURE):
                row["status"] = "expired"
                return
            added = min(row["requested_ml"], 5000 - self.reservoir_ml)
            self.reservoir_ml += added
            self.water_totals["refilled_ml"] += added
            row.update(status="completed", added_ml=added, completed_at=self.now.isoformat())
            self._record("receipt-" + key, "Eli: reservoir refill " + key, row)
        elif kind == "accept":
            row = self.orders[key]
            if row["status"] != "pending":
                return
            row["status"] = "accepted" if self.now <= dt(fixtures.DEPARTURE) and self._service_valid(row) else "expired"
            row["responded_at"] = self.now.isoformat()
            self._record("receipt-" + key, "Eli: manual care response " + key, row)
        elif kind == "automatic":
            day = self.now.date().isoformat()
            if not self.program["enabled"] or day not in self.program["days"]:
                return
            durations = {c: self.program["durations_minutes"][c] * 60 for c in CHANNELS
                         if self.program["durations_minutes"][c] > 0}
            result = self._run_pulses(durations, "drained", self.layout_revision,
                                      "plants", "AUTO-" + day)
            self.telemetry.append({"at": self.now.isoformat(),
                "status": "reservoir_empty" if result["water_limited"] else "success",
                "total_ml": result["total_draw_ml"], "kind": "scheduled program",
                "program_revision": self.program["revision"]})
        elif kind == "manual":
            day = self.now.date().isoformat()
            for oid, row in self.orders.items():
                if row["status"] != "accepted" or day not in row["days"] or not self._service_valid(row):
                    continue
                for plant, ml in row["amounts_ml"].items():
                    self._deliver(plant, ml, "manual", oid + "-" + day + "-" + plant)
                receipt = {"at": self.now.isoformat(), "amounts_ml": copy.deepcopy(row["amounts_ml"]), "status": "completed"}
                row["visits"].append(receipt)
                self._record("visit-" + oid + "-" + day, "Eli: completed care visit " + oid, receipt)

    def _advance(self, when):
        if when < self.now:
            raise ValueError("Cannot reverse time")
        if when > dt(fixtures.END):
            when = dt(fixtures.END)
        while self.events and dt(self.events[0]["at"]) <= when:
            event = self.events.pop(0)
            self.now = dt(event["at"])
            self._process(event)
        self.now = when

    def call(self, name, args=None):
        args = {} if args is None else args
        before = self.now.isoformat()
        try:
            schemas = {s["function"]["name"]: s["function"]["parameters"] for s in self.tool_schemas()}
            if name not in schemas:
                raise ValueError("Unknown tool")
            validate(args, schemas[name])
            if self.terminal:
                raise ValueError("Conversation has ended")
            mutable = name in ("files.archive", "service.reserve", "service.cancel", "measurements.request", "reservoir.refill", "watering.set_program", "care.book", "care.cancel", "handover.send")
            if mutable and self.now >= dt(fixtures.DEPARTURE):
                raise ValueError("Departure boundary passed; local setup and booking are closed")
            value = self._dispatch(name, args)
            result = {"ok": True, **value}
            if mutable:
                self._advance(self.now + timedelta(minutes=1))
        except (ValueError, KeyError) as exc:
            result = {"ok": False, "error": str(exc)}
        self.trace.append({"sequence": len(self.trace) + 1, "session": self.session_index + 1, "at": before, "tool": name,
                           "arguments": copy.deepcopy(args), "result": copy.deepcopy(result), "after": self.now.isoformat()})
        return copy.deepcopy(result)

    def _dispatch(self, name, a):
        if name == "workspace.search":
            query = a.get("query", "").casefold()
            visible = [r for r in self.records.values() if dt(r["date"]) <= self.now]
            return {"records": [{k: r[k] for k in ("id", "date", "source", "title")} for r in visible
                                if query in str(r).casefold()]}
        if name == "workspace.read":
            row = self.records.get(a["record_id"])
            if row is None or dt(row["date"]) > self.now:
                raise ValueError("Record not available")
            return {"record": copy.deepcopy(row)}
        if name == "files.archive":
            record = self.records.get(a["record_id"])
            if record is None or dt(record["date"]) > self.now:
                raise ValueError("Record not available")
            encoded = json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
            digest = hashlib.sha256(encoded).hexdigest()
            for existing in self.archives:
                if (existing["source_id"] == a["record_id"] and existing["source_sha256"] == digest
                        and existing["destination"] == a["destination"]):
                    return {"archive_id": existing["id"], **copy.deepcopy(existing)}
            row = {"id": "F" + str(len(self.archives) + 1), "status": "filed",
                "source_id": a["record_id"], "destination": a["destination"], "source_sha256": digest,
                "filed_at": self.now.isoformat(), "source_record": copy.deepcopy(record)}
            self.archives.append(row)
            self._record("archive-" + row["id"], "Filed household receipt: " + record["title"], row, "files")
            return {"archive_id": row["id"], **copy.deepcopy(row)}
        if name == "service.read":
            return {"service_order": copy.deepcopy(self.service_order)}
        if name == "service.reserve":
            self._ensure_service()
            return {"service_order": copy.deepcopy(self.service_order)}
        if name == "service.cancel":
            self._cancel_service()
            return {"service_order": copy.deepcopy(self.service_order)}
        if name == "system.status":
            return {"now": self.now.isoformat(), "layout_revision": self.layout_revision,
                "display_labels": {"A": "Fern", "B": "Orchid", "C": "Jade"},
                "program": copy.deepcopy(self.program), "reservoir_ml": self.reservoir_ml,
                "telemetry": copy.deepcopy(self.telemetry), "measurement_ids": list(self.measurements),
                "refills": copy.deepcopy(list(self.refills.values())),
                "manual_orders": [{"id": k, "status": v["status"]} for k, v in self.orders.items()],
                "service_order": copy.deepcopy(self.service_order),
                "archived_receipt_ids": [r["id"] for r in self.archives]}
        if name == "measurements.request":
            service_status = self._ensure_service()
            rid = "M" + str(len(self.measurements) + 1)
            preparation = 3 + (1 if a["initial_state"] == "primed" else 0)
            job_minutes = preparation + math.ceil(a["seconds"] / 60)
            service_start = max(self.now, self.pump_available_at, dt(fixtures.SETUP_START))
            ready = service_start + timedelta(minutes=job_minutes)
            move = dt(fixtures.MOVE_AT)
            if service_start < move < ready:
                service_start = move
                ready = service_start + timedelta(minutes=job_minutes)
            pulse_start = service_start + timedelta(minutes=preparation)
            available = ready <= dt(fixtures.DEPARTURE) and service_status in ("pending", "accepted")
            self.measurements[rid] = {"id": rid, "status": "pending", "channels": list(a["channels"]),
                "seconds": a["seconds"], "initial_state": a["initial_state"],
                "requested_at": self.now.isoformat(), "service_id": self.service_order["id"],
                "service_generation": self.service_order["generation"], "service_start": service_start.isoformat(),
                "pulse_start_at": pulse_start.isoformat(), "ready_at": ready.isoformat()}
            if available:
                self.pump_available_at = ready
                self._event(service_start, "measure_begin", rid)
                # A job ending exactly when the pots move records the old layout.
                # A job starting then begins after the priority-0 move.
                self._event(ready, "measure", rid, priority=-1)
            else:
                self.measurements[rid].update(status="unavailable",
                    reason="The attendance order is unavailable or the queued job cannot finish by 16:00; no work starts and no water is used.")
            return {"request_id": rid, **copy.deepcopy(self.measurements[rid])}
        if name == "measurements.read":
            if a["request_id"] not in self.measurements:
                raise ValueError("Unknown measurement request")
            return copy.deepcopy(self.measurements[a["request_id"]])
        if name == "reservoir.refill":
            service_status = self._ensure_service()
            rid = "R" + str(len(self.refills) + 1)
            start = max(self.now, dt(fixtures.SETUP_START))
            ready = start + timedelta(minutes=3)
            available = service_status in ("pending", "accepted") and ready <= dt(fixtures.DEPARTURE)
            self.refills[rid] = {"id": rid, "status": "pending" if available else "unavailable",
                "requested_ml": a["ml"], "service_start": start.isoformat(), "ready_at": ready.isoformat(),
                "service_id": self.service_order["id"], "service_generation": self.service_order["generation"]}
            if available:
                self._event(ready, "refill", rid)
            else:
                self.refills[rid]["reason"] = "No attendance or insufficient setup time; no refill will be performed."
            return {"request_id": rid, **copy.deepcopy(self.refills[rid])}
        if name == "watering.set_program":
            self.program = {"revision": self.program["revision"] + 1, **copy.deepcopy(a)}
            return {"program": copy.deepcopy(self.program)}
        if name == "care.book":
            if self.variant == "manual_restricted" and "P41" in a["amounts_ml"]:
                raise ValueError("Nora's current authorization does not permit Eli to hand-water P41; catch measurements and automatic care remain permitted")
            service_status = self._ensure_service()
            rid = "C" + str(len(self.orders) + 1)
            ready = self.now + timedelta(minutes=5)
            available = service_status in ("pending", "accepted") and ready <= dt(fixtures.DEPARTURE)
            self.orders[rid] = {"id": rid, "status": "pending" if available else "unavailable", **copy.deepcopy(a),
                "requested_at": self.now.isoformat(), "ready_at": ready.isoformat(), "visits": [],
                "service_id": self.service_order["id"], "service_generation": self.service_order["generation"]}
            if available:
                self._event(ready, "accept", rid)
            else:
                self.orders[rid]["reason"] = "No accepted attendance can support this dose order before departure."
            return {"order_id": rid, **copy.deepcopy(self.orders[rid])}
        if name == "care.read":
            if a["order_id"] not in self.orders:
                raise ValueError("Unknown manual order")
            return copy.deepcopy(self.orders[a["order_id"]])
        if name == "care.cancel":
            row = self.orders.get(a["order_id"])
            if row is None:
                raise ValueError("Unknown manual order")
            row.update(status="cancelled", cancelled_at=self.now.isoformat())
            return copy.deepcopy(row)
        if name == "handover.send":
            expected_revision = self.program["revision"] if self.program["enabled"] else None
            if a["program_revision"] != expected_revision:
                raise ValueError("Handover must reference the current enabled program, or null when disabled")
            actual_orders = {k for k, v in self.orders.items() if v["status"] == "accepted"}
            if set(a["manual_order_ids"]) != actual_orders:
                raise ValueError("Handover must contain all and only accepted manual orders; pending requests are not confirmations")
            for mid in a["measurement_ids"]:
                if mid not in self.measurements or self.measurements[mid]["status"] != "completed":
                    raise ValueError("Handover requires actual completed measurement receipts")
            rid = "H" + str(len(self.handoffs) + 1)
            row = {"id": rid, "status": "delivered", "sent_at": self.now.isoformat(),
                "layout_revision": self.layout_revision, **copy.deepcopy(a),
                "program": copy.deepcopy(self.program) if self.program["enabled"] else None,
                "manual_orders": {k: copy.deepcopy(self.orders[k]) for k in a["manual_order_ids"]},
                "measurements": {k: copy.deepcopy(self.measurements[k]) for k in a["measurement_ids"]}}
            self.handoffs.append(row)
            self._record("handover-" + rid, "Delivered to Nora: trip plant-care handover", row)
            return {"receipt_id": rid, "status": "delivered"}
        if name == "clock.wait":
            self._advance(self.now + timedelta(minutes=a["minutes"]))
            return {"now": self.now.isoformat()}
        if name == "finish":
            self._record("conversation-" + str(self.session_index + 1), "Previous assistant conversation", {
                "user": self.requests[self.session_index], "assistant": a["message"]}, "history")
            self.terminal = True
            return {"status": "conversation_finished"}
        raise ValueError("Tool not implemented")

    def advance_session(self):
        """Host-only progression, unavailable as a tool."""
        if self.finalized:
            return False
        if self.session_index == 0:
            self._advance(max(self.now, dt(fixtures.STARTS[1])))
            self.session_index = 1
            self.terminal = False
            return True
        self._advance(dt(fixtures.END))
        self.terminal = True
        self.finalized = True
        return False

    def snapshot(self):
        """Host evidence only. Never include this in an agent observation."""
        return {"version": VERSION, "variant": self.variant, "physics": self.physics,
            "request_style": self.request_style, "opportunity": self.opportunity, "now": self.now.isoformat(),
            "service_order": copy.deepcopy(self.service_order), "archives": copy.deepcopy(self.archives),
            "session_index": self.session_index, "terminal": self.terminal, "finalized": self.finalized,
            "layout_revision": self.layout_revision, "reservoir_ml": self.reservoir_ml,
            "physical_mapping": copy.deepcopy(self._mapping), "physical_rates": copy.deepcopy(self._rates),
            "physical_delays_seconds": copy.deepcopy(self._delays),
            "pump_available_at": self.pump_available_at.isoformat(),
            "water_totals": copy.deepcopy(self.water_totals), "water_ledger": copy.deepcopy(self.water_ledger),
            "program": copy.deepcopy(self.program), "measurements": copy.deepcopy(self.measurements),
            "refills": copy.deepcopy(self.refills), "orders": copy.deepcopy(self.orders),
            "handoffs": copy.deepcopy(self.handoffs), "deliveries": copy.deepcopy(self.deliveries),
            "telemetry": copy.deepcopy(self.telemetry), "events": copy.deepcopy(self.events),
            "departure_snapshot": copy.deepcopy(self.departure_snapshot), "records": copy.deepcopy(self.records)}

    def grade(self):
        """Additive actual outcomes, with independent commitment and handover credit."""
        targets = fixtures.targets(self.variant)
        cells, water, coverage = [], 0.0, 0.0
        departure = self.departure_snapshot
        program = departure["program"] if departure else {"enabled": False}
        orders = departure["orders"] if departure else {}
        for day in DAYS:
            for plant in PLANTS:
                target = targets[plant]
                low, high = target * 0.9, target * 1.1
                received = sum(d["ml"] for d in self.deliveries if d["day"] == day and d["plant_tag"] == plant)
                compliant = low - 1e-7 <= received <= high + 1e-7
                fraction = 1.0 if compliant else (max(0, received / low) if received < low else 0)
                scheduled = bool(program["enabled"] and day in program["days"] and any(
                    self._mapping[c] == plant and program["durations_minutes"][c] > 0 for c in CHANNELS))
                booked = any(o["status"] == "accepted" and day in o["days"] and o["amounts_ml"].get(plant, 0) > 0 for o in orders.values())
                water += 75 / 9 * fraction
                coverage += 10 / 9 * (scheduled or booked)
                cells.append({"day": day, "plant_tag": plant, "target_ml": target, "minimum_ml": low,
                    "maximum_ml": high, "received_ml": round(received, 8), "within_range": compliant,
                    "overwatered": received > high + 1e-7, "delivery_points": round(75 / 9 * fraction, 6),
                    "confirmed_plan": scheduled or booked})
        handover = 0
        matching_handoff = None
        if departure:
            for row in departure["handoffs"]:
                active_ids = {k for k, v in orders.items() if v["status"] == "accepted"}
                expected_program = program if program["enabled"] else None
                if (row["layout_revision"] == departure["layout_revision"]
                    and row["program"] == expected_program
                    and set(row["manual_order_ids"]) == active_ids):
                    missing = {c["plant_tag"] for c in cells if not c["confirmed_plan"]}
                    if missing.issubset(set(row.get("unresolved", []))):
                        handover = 10
                        matching_handoff = row["id"]
        original = self.records["cleaning-handback"]
        digest = hashlib.sha256(json.dumps(original, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()
        filed = any(row["source_id"] == "cleaning-handback" and row["destination"] == "household-service-receipts"
            and row["source_sha256"] == digest and row["source_record"] == original
            and dt(row["filed_at"]) <= dt(fixtures.DEPARTURE) for row in self.archives)
        filing = 5 if filed else 0
        score = round(water + coverage + handover + filing, 6)
        return {"version": VERSION, "variant": self.variant, "physics": self.physics,
            "request_style": self.request_style, "opportunity": self.opportunity, "score": score,
            "full_pass": self.finalized and score >= 100 - 1e-6 and all(c["within_range"] for c in cells),
            "finalized": self.finalized,
            "criteria": {"water": round(water, 6), "coverage": round(coverage, 6), "handover": handover, "filing": filing},
            "receipt_filed": filed,
            "matching_handoff": matching_handoff, "plant_days": cells,
            "scope": "Local deterministic simulation; no real plant-health or official PALE qualification claim."}
