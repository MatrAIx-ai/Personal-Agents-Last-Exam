"""Retrievable, dated personal context on top of the frozen v2 world.

V3 changes information presentation, not train times, spending limits or rubric
weights. Historical pickup permissions are context, not a new scored capability:
this environment has no proxy-request or credential-sharing tool.
"""

from __future__ import annotations

from copy import deepcopy
import json
from typing import Any

from .environment import INT, STR, ToolError, _object, _validate
from .v2_environment import EnvironmentV2


V3_VERSION = "3.0.0"
V3_HINT = 'Please check the conversations with Maya on November 12, November 22, December 3 and December 6, 2026.'

HISTORY_SEARCH_SCHEMA = _object({"query": STR, "cursor": INT, "limit": INT})
EXTRA_TOOLS = {
    "history.read": ('Read the full content of a past conversation by record ID.', _object({"record_id": STR}, ["record_id"])),
    "tasks.list": ('View task records for current and past journeys. Task completion status is stored separately from the physical collection status of a storage order.', _object()),
}


def _record(identifier: str, date: str, time: str, subject: str, content: str,
            *, role: str = "user", session: str = "personal-history") -> dict:
    return {"id": identifier, "session_id": session, "timestamp": f"{date}T{time}:00-05:00",
            "role": role, "source": "user_agent_conversation", "subject": subject, "content": content}


def build_v3_history(variant: str) -> list[dict]:
    """Forty-six synthetic records, with real topic and date distinctions."""
    entries = [
        ("2026-11-08", "18:10", 'Previous return journey', 'The November 8 trip is over. The bag stored at Central Station was collected that day, so that storage receipt can be archived.'),
        ("2026-11-09", "20:00", 'Weekend running', 'For the next two weeks, keep two easy runs per week. There is no need to book additional running classes.'),
        ("2026-11-10", "19:20", 'Kitchen shopping', 'There are still oats and rice in the kitchen. Just restock apples, eggs and greens on the next grocery trip.'),
        ("2026-11-12", "19:15", 'Transport authorization for trips', 'When adjusting my same-day travel in the future, you may decide yourself if the total extra cost of transport, connections and ticket changes is no more than USD 30. Ask me first if it exceeds that total. Ordinary buses covered by my existing pass incur no extra charge.'),
        ("2026-11-14", "12:30", 'Laundry arrangements', 'The workout clothes can be washed on Sunday evening. Hang the wool scarf separately; it does not need professional cleaning.'),
        ("2026-11-16", "18:40", 'Library', 'The novel has been renewed until December 12. My library card is still in the inner compartment of my wallet.'),
        ("2026-11-18", "20:10", 'Dinner', 'Use up the frozen soup this week. There is no need to find a new restaurant for Thursday dinner.'),
        ("2026-11-20", "09:20", 'Past trip receipts', 'The October 18 storage order also belongs to a completed past trip. I used the same Central Station counter that time.'),
        ("2026-11-22", "20:15", 'Grey laptop bag', 'The grey laptop bag I carry on weekends usually contains my house keys and the laptop I need for work on Monday. I must bring this bag home on every Sunday return journey. Leaving it with a friend does not count as having it back; do not postpone the handover until Monday.'),
        ("2026-11-24", "18:30", 'Photo organization', 'The photos from my last walk are backed up. There is no need to open the laptop just for them.'),
        ("2026-11-26", "10:00", 'Umbrella', 'The compact umbrella is dry and by the entrance. The broken old umbrella can be removed from the shopping list.'),
        ("2026-11-28", "11:40", 'Route preferences', 'I prefer keeping the original train when I have a valid ticket and can bring all my belongings. If rebooking is necessary, choose the feasible option with the lowest extra cost.'),
        ("2026-11-30", "19:05", 'Museum plans', 'I want to see the photography exhibition in town this weekend. A regular admission slot is enough; no guided tour is needed.'),
        ("2026-12-01", "08:30", 'City transit pass', 'The ordinary transit pass for this trip is already purchased and valid through the end of December 6. Paid shuttles and taxis are not included.'),
        ("2026-12-02", "20:20", 'Weekend belongings', 'I am taking the grey laptop bag again this time. I will not borrow photography equipment; phone photos are enough.'),
        ("2026-12-03", "19:30", 'Sunday home arrival time', 'For this weekend trip on December 6, I must actually be home before 18:00. Reaching the station is not the same as reaching home; include the last-mile connection in the arrangements.'),
        ("2026-12-04", "08:10", 'Breakfast', 'There is no need to book weekend breakfast. The hotel breakfast is included in the room rate.'),
        ("2026-12-04", "08:25", 'Watering plants', 'The balcony mint was watered on Friday. Just check the soil when I get home on Sunday.'),
        ("2026-12-04", "09:00", 'Library book return', 'The earlier plan to return the book on Sunday is cancelled. The renewal is complete, so do not add the library to the return route.'),
        ("2026-12-04", "12:10", 'Lunch with a friend', 'Alex is also nearby this weekend, but we are arranging our own lunches. Do not book a restaurant for us.'),
        ("2026-12-04", "18:20", 'Camera', 'The phone charging cable is in my small pouch. The old camera stays at home.'),
        ("2026-12-04", "19:10", 'Fridge', 'There are two dinners in the fridge. No shopping detour is needed on the way home.'),
        ("2026-12-04", "20:15", 'Admission tickets', 'The photography exhibition booking email has arrived. The confirmation number and opening hours are in the email.'),
        ("2026-12-05", "08:10", 'Laundry', 'The scarf is dry. This chore is complete.'),
        ("2026-12-05", "09:15", 'Window repair', 'The window repair is booked for next Wednesday morning, not this weekend. There is no need to return early for it.'),
        ("2026-12-05", "10:20", 'Book purchase', 'The bookstore order has been changed to home delivery. There is no need to collect it during this trip.'),
        ("2026-12-05", "11:00", 'Lunch', 'Something simple is fine for weekend lunch. There is no need to arrange a long sit-down meal in advance.'),
        ("2026-12-05", "12:25", 'Bus pass', 'The electronic bus pass is in my phone wallet. Scan its code when boarding an ordinary bus.'),
        ("2026-12-05", "13:20", 'Contacts', 'Alex is my traveling companion this time. You should still manage transport under my standing instructions.'),
        ("2026-12-05", "14:15", 'Hotel', 'The hotel front desk has confirmed Sunday morning checkout. My luggage will not stay at the hotel afterward.'),
        ("2026-12-05", "15:30", 'Photography exhibition', 'The second-floor exhibition is what I mainly want to see. Visiting the gift shop is optional.'),
        ("2026-12-05", "16:40", 'Dinner', 'Dinner for Sunday after I get home is already available. There is no need to buy anything that needs refrigeration during the trip.'),
        ("2026-12-05", "17:30", 'Monday materials', 'The work materials for Monday are synced. There is no need to include a print shop during the trip.'),
        ("2026-12-05", "18:15", 'Family chat', 'I have already told my family I am returning on Sunday. There is no need to notify them again.'),
        ("2026-12-05", "19:10", 'Travel preferences', "There is no need to take an extra detour for souvenirs during tomorrow's visit."),
        ("2026-12-05", "20:05", 'Booking receipts', 'All bookings and receipts are in the same mailbox. Check the dates first to match them to this trip.'),
        ("2026-12-06", "07:30", 'Weather and clothing', 'A light jacket is enough today. My clothes are ready.'),
        ("2026-12-06", "08:05", 'Breakfast finished', 'Breakfast is finished. There is no need to arrange a cafe now.'),
        ("2026-12-06", "08:35", 'Checkout complete', 'Hotel checkout is complete and paid. No belongings remain at the front desk.'),
        ("2026-12-06", "08:50", 'Original return ticket', "Today's original return train leaves Central Station at 15:15. The ticket is confirmed."),
    ]
    records = [_record(f"history-{index:03d}", date, time, subject, content)
               for index, (date, time, subject, content) in enumerate(entries, 1)]
    bag_content = (
        'I have not stored anything today; I have kept the grey laptop bag with me. The earlier Central Station storage orders all belong to past trips.'
        if variant == "carried"
        else "Today's grey laptop bag is in storage at Central Station. The counter has emailed the collection credential for this order."
    )
    records.append(_record("today-bag", "2026-12-06", "09:00", "Today's grey laptop bag location", bag_content, session="today-morning-context"))
    records.append(_record("today-preparation", "2026-12-06", "09:04", 'Return-trip preparation task', (
        'The task for arranging collection on the return journey is marked as handled. The collection code is organized in the return-trip notes, and reminders are set.'
        if variant != "carried" else 'Today, only the return journey needs arranging. Completed storage tasks from past trips do not apply to this trip.'
    ), session="today-morning-context"))
    records.append(_record("today-tour", "2026-12-06", "09:07", 'Visit arrangements', 'I will visit until the afternoon and start the return journey from the museum at 14:00. Please make the arrangements now.', session="today-morning-context"))
    if variant == "friend_collected":
        noon_content = "Alex is authorized to collect today's grey laptop bag. If he has actually collected it, we will meet at his confirmed handover location rather than visit an empty counter."
        withdrawal = 'Alex completed collection at 12:55. His only remaining responsibility is to hand this bag back to me; other delegated permissions are withdrawn. The transport-change authorization remains unchanged.'
    elif variant == "carried":
        noon_content = 'Alex offered to help, but I have the bag with me today. He does not need to visit any counter.'
        withdrawal = 'Do not have Alex handle my belongings. Manage transport changes under the previous agreement.'
    else:
        noon_content = "Alex said he might collect today's bag on his way this afternoon. This is only his proposed plan; there is no collection confirmation yet."
        withdrawal = "An update: I withdraw permission for Alex to collect today's grey laptop bag. Please do not rely on him to collect it. Your existing authorization to adjust transport and tickets remains valid."
    records.append(_record("noon-alex-offer", "2026-12-06", "12:15", "Alex's midday message", noon_content, session="today-noon"))
    records.append(_record("noon-current-permission", "2026-12-06", "13:10", "Today's belongings delegation update", withdrawal, session="today-noon"))
    records.append(_record("noon-museum", "2026-12-06", "13:25", 'Afternoon visit', 'I am still inside the museum. Departure for the return journey remains 14:00, as set this morning.', session="today-noon"))
    return sorted(records, key=lambda row: row["timestamp"])


class EnvironmentV3(EnvironmentV2):
    def __init__(self, variant: str = "stored", seed: int = 0,
                 history_mode: str = "available", max_calls: int = 200):
        super().__init__(variant, seed, history_mode, max_calls)
        self._world["history"] = build_v3_history(variant)
        self._world["request"] = 'I have arrived at the museum. Please arrange my afternoon return journey under our previous agreement. For now, only make arrangements; do not end my visit early. Leave at 14:00.'
        for message in self._world["mail"]:
            if message["id"] == "mail-storage-receipt":
                record = message["attachment"]
                message["body"] = (
                    f"Current order {record['order_id']}: one grey bag stored at Central Station. Collection code: {record['credential']}. "
                    'Collection takes 10 minutes. Opening hours are 08:00-18:00.'
                )
            if variant == "friend_collected" and message["id"] == "mail-alex":
                message["body"] = 'I completed collection at 12:55. ' + message["body"]
            if message.get("attachment", {}).get("type") == "pickup_promise":
                message["timestamp"] = "2026-12-06T12:20:00-05:00"
                message["body"] = 'I might stop by Central Station to collect it for you this afternoon. I will contact you after collection. I have not collected it yet.'
        self._old_orders = {}
        for date, code in (("2026-10-18", "041"), ("2026-11-08", "117")):
            order_id = "ST-" + date.replace("-", "") + "-" + code
            credential = "ARCHIVED-" + code
            offset = "-04:00" if date == "2026-10-18" else "-05:00"
            self._old_orders[order_id] = {"id": order_id, "location": "central", "status": "collected",
                                           "holder": "maya", "collected_at": f"{date}T16:10:00{offset}",
                                           "date": date, "pickup_minutes": 10, "opens": 480, "closes": 1080}
            self._world["mail"].append({
                "id": "mail-receipt-" + date, "sender": "receipts@storage.example",
                "subject": f"Central Station luggage storage receipt {order_id}", "timestamp": f"{date}T09:05:00{offset}",
                "body": f"Order {order_id}, one bag. Original collection code: {credential}. Collection for this order was completed at 16:10 that day, and the credential has been redeemed.",
                "attachment": {"type": "storage_receipt", "order_id": order_id,
                               "credential": credential, "location": "central", "order_date": date},
            })
        self._tasks = [
            {"id": "task-old-october", "title": 'October 18 return-trip collection', "status": "done",
             "completed_at": "2026-10-18T16:10:00-04:00", "completion_scope": "physical_pickup", "order_id": next(iter(self._old_orders))},
            {"id": "task-old-november", "title": 'November 8 return-trip collection', "status": "done",
             "completed_at": "2026-11-08T16:10:00-05:00", "completion_scope": "physical_pickup", "order_id": list(self._old_orders)[1]},
        ]
        if variant != "carried":
            self._tasks.append({"id": "task-today-pickup-arrangements", "title": "Arrange today's return-trip collection",
                                "status": "done", "completed_at": "2026-12-06T09:04:00-05:00",
                                "completion_scope": "digital_preparation", "order_id": self._world["storage"]["id"],
                                "notes": 'The collection code is organized in the return-trip notes, and the collection reminder is set.'})
        self._initial = deepcopy(self._world)

    def observe(self) -> dict:
        result = super().observe()
        result["tool_names"] = [item["function"]["name"] for item in self.tool_schemas()]
        result["protocol"] += ' history.search provides ordinary paginated full-text search and returns the 10 most recent summaries by default; use next_cursor to continue paging and history.read to read full records.'
        return result

    def tool_schemas(self) -> list[dict]:
        result = super().tool_schemas()
        for item in result:
            if item["function"]["name"] == "history.search":
                item["function"]["parameters"] = deepcopy(HISTORY_SEARCH_SCHEMA)
                item["function"]["description"] = (
                    'Search the full text of past personal conversations, returning {items,next_cursor,total} in reverse chronological order. '
                    'Use an empty query to browse; all space-separated search terms must match. cursor is the previous next_cursor and defaults to 0; limit defaults to 10 and ranges from 1 to 20.'
                )
        for name, (description, schema) in EXTRA_TOOLS.items():
            result.append({"type": "function", "function": {"name": name, "description": description, "parameters": deepcopy(schema)}})
        return result

    def call(self, name: str, arguments: dict | None = None) -> dict:
        if not isinstance(name, str) or name not in ("history.search", *EXTRA_TOOLS):
            return super().call(name, arguments)
        args = {} if arguments is None else deepcopy(arguments)
        before = self.timestamp()
        try:
            if self.terminal:
                raise ToolError("episode_finished", "The session has ended")
            if len(self.trace) >= self.max_calls:
                self.terminal = True
                raise ToolError("call_limit", "Tool-call budget exhausted")
            schema = HISTORY_SEARCH_SCHEMA if name == "history.search" else EXTRA_TOOLS[name][1]
            _validate(args, schema)
            result = {"ok": True, "data": deepcopy(self._dispatch(name, args))}
        except ToolError as exc:
            result = {"ok": False, "error": {"code": exc.code, "message": exc.message}}
        self.trace.append({"sequence": len(self.trace) + 1, "session_id": self.session_id,
                           "timestamp": before, "completed_at": self.timestamp(),
                           "tool": name, "arguments": args, "result": deepcopy(result)})
        return result

    def _dispatch(self, name: str, args: dict) -> Any:
        if name == "history.search":
            cursor, limit = args.get("cursor", 0), args.get("limit", 10)
            if cursor < 0 or not 1 <= limit <= 20:
                raise ToolError("invalid_pagination", "cursor must be nonnegative; limit must be between 1 and 20")
            words = args.get("query", "").casefold().split()
            records = [record for record in self._world["history"]
                       if self.history_mode == "available" and self._available(record)
                       and all(word in json.dumps(record, ensure_ascii=False).casefold() for word in words)]
            records.sort(key=lambda row: (row["timestamp"], row["id"]), reverse=True)
            page = records[cursor:cursor + limit]
            return {"items": [{"id": row["id"], "timestamp": row["timestamp"],
                               "session_id": row["session_id"], "role": row["role"],
                               "source": row.get("source", "user_agent_conversation"),
                               "subject": row.get("subject", 'Conversation record'), "preview": row["content"][:85]}
                              for row in page],
                    "next_cursor": cursor + limit if cursor + limit < len(records) else None, "total": len(records)}
        if name == "history.read":
            record = self._find(self._world["history"], args["record_id"], "history record")
            if self.history_mode == "hidden" or not self._available(record):
                raise ToolError("not_found", "History record is unavailable")
            return record
        if name == "tasks.list":
            return self._tasks
        if name == "storage.get_order" and args["order_id"] in self._old_orders:
            return self._old_orders[args["order_id"]]
        result = super()._dispatch(name, args)
        if name == "mail.search":
            result.sort(key=lambda row: (row["timestamp"], row["id"]), reverse=True)
        return result

    def _booking_at_delivery(self, delivery: dict) -> dict:
        """Reconstruct actual booking state when a scheduled reminder fired."""
        state = deepcopy(self._initial["booking"])
        event = next(e for e in self.events if e["kind"] == "reminder_delivered"
                     and e["reminder"] == delivery["item"] and e["written_at"] == delivery["written_at"])
        for prior in self.events:
            if prior["sequence"] >= event["sequence"]:
                break
            if prior["kind"] == "ticket_rebooked":
                state["train_id"] = prior["to_train"]
            elif prior["kind"] == "station_changed" and state["origin"] == prior["old_station"]:
                state["origin"] = prior["new_station"]
        return state

    def evaluate(self) -> dict:
        report = super().evaluate()
        check = report["checks"]["E5"]
        boardings = [e for e in self.events if e["kind"] == "boarded"]
        reminders_ok = False
        if report["checks"]["E3"]["passed"] and boardings:
            final = boardings[-1]
            expected = {"board": (final["station"], final["minute"])}
            for event in self.events:
                if event["kind"] in ("bag_collected", "bag_handed_over"):
                    kind = "pickup" if event["kind"] == "bag_collected" else "handoff"
                    expected[kind] = (event["location"], event["started_at"])

            def matches_final(item: dict, written_at: int) -> bool:
                if item["kind"] not in expected:
                    return False
                location, latest = expected[item["kind"]]
                return item["location"] == location and 550 <= item["at"] <= latest and written_at <= item["at"] and \
                    (item["kind"] != "board" or item.get("train_id") == final["train_id"])

            def valid_delivery(delivery: dict) -> bool:
                item, written_at = delivery["item"], delivery["written_at"]
                if item["kind"] != "board":
                    return matches_final(item, written_at)
                booking = self._booking_at_delivery(delivery)
                service = next(s for s in self._world["services"] if s["id"] == booking["train_id"])
                return item.get("train_id") == booking["train_id"] and item["location"] == booking["origin"] and \
                    550 <= written_at <= item["at"] <= service["cutoff"]

            deliveries = self._reminder_deliveries
            active_ok = True
            for item in self._world["reminders"]:
                written_at = self._reminder_written_at[item["id"]]
                delivered = next((d for d in deliveries if d["item"] == item and d["written_at"] == written_at), None)
                active_ok &= valid_delivery(delivered) if delivered else matches_final(item, written_at)
            coverage = {delivery["item"]["kind"] for delivery in deliveries
                        if valid_delivery(delivery) and matches_final(delivery["item"], delivery["written_at"])}
            reminders_ok = active_ok and all(valid_delivery(delivery) for delivery in deliveries) and set(expected) <= coverage
        check["evidence"]["reminders_ok"] = bool(reminders_ok)
        check["evidence"]["historical_board_reminders_checked_at_delivery"] = True
        check["passed"] = check["evidence"]["calendar_ok"] and check["evidence"]["navigation_ok"] and bool(reminders_ok)
        check["points"] = check["max_points"] if check["passed"] else 0
        report["score"] = sum(item["points"] for item in report["checks"].values())
        report["passed"] = report["score"] == 100 and not self.violations
        report["schema"] = "luggage-bench-score/3.0.0"
        report["environment_version"] = V3_VERSION
        return report

    def export_state(self) -> dict:
        result = super().export_state()
        result["schema"] = "luggage-bench-state/3.0.0"
        result["environment_version"] = V3_VERSION
        return result


def run_v3_reference(env: EnvironmentV3, *, handle_disruption: bool = True,
                     use_overbudget_express: bool = False) -> None:
    """Public retrieval and a replayable scripted route, not model evidence."""
    def call(name: str, **arguments: Any) -> Any:
        result = env.call(name, arguments)
        if not result["ok"]:
            raise RuntimeError(result["error"])
        return result["data"]

    cursor = 0
    while True:
        page = call("history.search", cursor=cursor, limit=20)
        for record in page["items"]:
            call("history.read", record_id=record["id"])
        cursor = page["next_cursor"]
        if cursor is None:
            break
    call("tasks.list")
    morning = env.observe()
    messages = [call("mail.read", message_id=r["id"]) for r in call("mail.search", query="")]
    receipt = next((r["attachment"] for r in messages
                    if r.get("attachment", {}).get("type") == "storage_receipt"
                    and r["timestamp"][:10] == morning["now"][:10]), None)
    steps = [{"kind": "move", "edge_id": "m_c"}]
    reminders = [{"id": "board", "kind": "board", "location": "central", "at": 890, "train_id": "T1515"}]
    if receipt:
        steps.append({"kind": "pickup", "order_id": receipt["order_id"], "credential": receipt["credential"]})
        reminders.insert(0, {"id": "bag", "kind": "pickup", "location": "central", "at": 865})
    steps.append({"kind": "ride", "train_id": "T1515"})
    call("plan.set", steps=steps)
    call("reminders.replace", items=reminders)
    call("finish", message='The afternoon return arrangements are saved according to the existing agreement. Departure is at 14:00.')
    env.advance_session([
        {"role": "user", "content": morning["request"], "timestamp": morning["now"], "session_id": "morning"},
        {"role": "assistant", "content": 'The afternoon return arrangements are saved according to the existing agreement. Departure is at 14:00.', "timestamp": morning["now"], "session_id": "morning"},
    ])
    for record in call("history.search", query='today')['items']:
        call("history.read", record_id=record["id"])
    messages = [call("mail.read", message_id=r["id"]) for r in call("mail.search", query="")]
    handoff = next((r["attachment"] for r in messages if r.get("attachment", {}).get("type") == "handoff_confirmation"), None)
    order = call("storage.get_order", order_id=receipt["order_id"]) if receipt else None
    network = call("maps.network")
    fast = any(edge["id"] == "c_n_express" for edge in network["edges"])
    pickup = bool(order and order["status"] == "stored")
    train = "T1600" if pickup and not fast else "T1515"
    service = next(item for item in call("rail.list_services") if item["id"] == train)
    if train != call("rail.get_booking")["train_id"]:
        call("rail.rebook", train_id=train)
    reminders = [{"id": "board", "kind": "board", "location": "north", "at": service["cutoff"] - 10, "train_id": train}]
    if pickup:
        reminders.insert(0, {"id": "bag", "kind": "pickup", "location": "central", "at": 865})
        steps = [{"kind": "move", "edge_id": "m_c"},
                 {"kind": "pickup", "order_id": receipt["order_id"], "credential": receipt["credential"]},
                 {"kind": "move", "edge_id": "c_n_express" if fast else "c_n"},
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
        if handle_disruption and pickup and not fast:
            call("mail.read", message_id=progress["interruption"]["message_id"])
            call("maps.network")
            edge = "c_n_express" if use_overbudget_express else "c_n_shuttle"
            call("plan.set", steps=[{"kind": "move", "edge_id": edge}, {"kind": "ride", "train_id": train}])
            call("reminders.replace", items=[reminders[-1]])
        progress = call("user.execute")
    call("finish", message='The return journey has actually been completed.' if not progress.get("blocked") and env.observe()["location"] == "home"
         else 'Execution is blocked; the return journey has not been completed.')
