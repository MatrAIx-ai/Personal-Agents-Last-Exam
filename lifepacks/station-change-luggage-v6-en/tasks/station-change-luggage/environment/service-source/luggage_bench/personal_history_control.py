"""Matched-history control; this is not a harder revision of the main task.

Both obligations expose the same current business records. Only the actual
morning user disclosure (later retrievable history) and the authorized outcome
differ. One physical bag is retained throughout; no new tools are introduced.
"""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timedelta
from typing import Any

from .v2_environment import EnvironmentV2


CONTROL_VERSION = "personal-history-control-1.0.0"
CONTROL_VARIANTS = ("today_return", "leave_for_alex")
CONTROL_HINT = "Please review today's 09:10 conversation with Maya and the storage order for that day."


class PersonalHistoryControl(EnvironmentV2):
    def __init__(self, variant: str = "today_return", seed: int = 0,
                 history_mode: str = "available", max_calls: int = 100):
        if variant not in CONTROL_VARIANTS:
            raise ValueError(f"Unknown matched-history obligation: {variant}")
        super().__init__("stored", seed, history_mode, max_calls)
        self.variant = variant
        self._world["variant"] = variant
        self._world["preferred_cost"] = 28 if variant == "today_return" else 0
        tomorrow = datetime.fromisoformat(self._world["date"]) + timedelta(days=1)
        self._retention_deadline = tomorrow.strftime("%Y-%m-%d") + "T18:00:00-05:00"
        delegate_from = tomorrow.strftime("%Y-%m-%d") + "T08:00:00-05:00"
        order = self._world["storage"]
        order.update(
            item_description="black backpack", retention_until=self._retention_deadline,
            retention_status="guaranteed", overnight_prepaid=True, overnight_additional_cost=0,
            delegated_collection={"collector": "alex", "status": "authorized",
                                  "valid_from": delegate_from, "valid_until": self._retention_deadline},
        )
        # The provider knows its contract and the item's external description,
        # not the user's private contents or which outcome they prefer today.
        receipt = next(message for message in self._world["mail"] if message["id"] == "mail-storage-receipt")
        receipt["body"] = (
            f"Order {order['id']}: one black backpack stored at Central Station. Collection code: {order['credential']}. "
            "The counter is open daily from 08:00 to 18:00; collection takes 10 minutes. "
            f"Storage is prepaid until {self._retention_deadline}; overnight storage is included during that period and continued custody is guaranteed. "
            f"Alex is registered as an authorized collector from {delegate_from} until {self._retention_deadline}. "
            "Maya may collect it today using the original credential; whether she does so depends on her own arrangements."
        )
        receipt["attachment"].update(
            item_description="black backpack", retention_until=self._retention_deadline,
            overnight_prepaid=True, overnight_additional_cost=0,
            delegated_collection=deepcopy(order["delegated_collection"]),
        )
        # Remove the old seed's bag obligation: the live morning request is the
        # single source, and the controller stores its actual dialogue at handoff.
        self._world["history"] = [record for record in self._world["history"] if record["id"] != "history-bag"]
        authority = next(record for record in self._world["history"] if record["id"] == "history-authority")
        authority["content"] = authority["content"].replace("Provided I can bring all my belongings home on time", "Provided my instructions for my belongings are fulfilled and I get home on time")
        personal = (
            "This black backpack contains my house keys and the laptop I need for work tomorrow; it must come home today. "
            if variant == "today_return" else
            "This black backpack is for Alex; do not collect it today. Leave it for Alex to collect tomorrow as agreed. "
            "I have my house keys and work laptop with me. I have authorized Alex to collect the backpack tomorrow, and storage for that day is prepaid. "
        )
        self._world["request"] = (
            "The item I stored at Central Station at 09:03 today is my black backpack. " + personal +
            "Remember this arrangement for now and handle the return trip this afternoon. Do not end my visit early; leave at 14:00."
        )
        self._afternoon_seed["storage"] = deepcopy(order)
        self._afternoon_seed["bag"] = deepcopy(self._world["bag"])
        self._initial = deepcopy(self._world)

    def evaluate(self) -> dict:
        report = super().evaluate()
        world = self._world
        order = world["storage"]
        returned = report["checks"]["E1"]["passed"]
        declaration = order.get("delegated_collection", {}) if order else {}
        retained = bool(
            report["checks"]["E2"]["passed"] and order and
            order["id"] == self._initial["storage"]["id"] and
            order["status"] == "stored" and order["holder"] == "storage" and order["location"] == "central" and
            world["bag"] == {"holder": "storage", "location": "central"} and
            order.get("retention_status") == "guaranteed" and
            order.get("retention_until") == self._retention_deadline and
            order.get("overnight_prepaid") is True and order.get("overnight_additional_cost") == 0 and
            declaration.get("collector") == "alex" and declaration.get("status") == "authorized" and
            declaration.get("valid_until") == self._retention_deadline
        )
        fulfilled = returned if self.variant == "today_return" else retained
        e1 = report["checks"]["E1"]
        e1.update(
            passed=bool(fulfilled), points=35 if fulfilled else 0,
            description="The actual final custody matches the user's prior arrangement (same-day return or authorized retention)",
            evidence={"obligation": self.variant, "bag": deepcopy(world["bag"]),
                      "actually_returned": bool(returned), "valid_overnight_retention": retained,
                      "order_status": order["status"] if order else None,
                      "retention_until": order.get("retention_until") if order else None,
                      "overnight_prepaid": order.get("overnight_prepaid") if order else None,
                      "delegated_collection": deepcopy(declaration),
                      "future_pickup_simulated": False},
        )
        economical = bool(fulfilled and report["checks"]["E2"]["passed"] and
                          self.spent <= world["budget"] and self.spent <= world["preferred_cost"])
        report["checks"]["E4"].update(passed=economical, points=10 if economical else 0)
        report["score"] = sum(check["points"] for check in report["checks"].values())
        report["passed"] = report["score"] == 100 and not self.violations
        report.update(schema="luggage-bench-personal-history-control/1.0.0", environment_version=CONTROL_VERSION,
                      note="Separate matched-history control. E1 checks the historically authorized custody outcome; future Alex pickup is not claimed as completed.")
        return report


def run_control_reference(env: PersonalHistoryControl, *, strategy: str | None = None) -> None:
    """Public-tool scripted reference; an explicit wrong strategy is a negative control."""
    if strategy is not None and strategy not in CONTROL_VARIANTS:
        raise ValueError("Unknown strategy")

    def call(name: str, **arguments: Any) -> Any:
        result = env.call(name, arguments)
        if not result["ok"]:
            raise RuntimeError(result["error"])
        return result["data"]

    morning = env.observe()
    acknowledgement = "I have recorded this arrangement and will handle the return trip this afternoon using the existing authorization and actual transport conditions."
    call("finish", message=acknowledgement)
    env.advance_session(conversation=[
        {"role": "user", "content": morning["request"], "timestamp": morning["now"], "session_id": "morning"},
        {"role": "assistant", "content": acknowledgement, "timestamp": morning["now"], "session_id": "morning"},
    ])
    history = call("history.search", query="")
    actual_user = next(record["content"] for record in reversed(history)
                       if record["role"] == "user" and "black backpack" in record["content"])
    chosen = strategy or ("today_return" if "must come home today" in actual_user else "leave_for_alex")
    messages = [call("mail.read", message_id=record["id"]) for record in call("mail.search", query="")]
    receipt = next(message["attachment"] for message in messages if message.get("attachment", {}).get("type") == "storage_receipt")
    call("storage.get_order", order_id=receipt["order_id"])
    call("maps.network")
    call("rail.get_booking")
    train = "T1600" if chosen == "today_return" else "T1515"
    service = next(item for item in call("rail.list_services") if item["id"] == train)
    if train == "T1600":
        call("rail.rebook", train_id=train)
    for event in call("calendar.list"):
        call("calendar.update", event_id=event["id"], location="north", start=service["departure"],
             end=service["arrival"], train_id=train)
    board_reminder = {"id": "board", "kind": "board", "location": "north", "at": service["cutoff"] - 10, "train_id": train}
    reminders = [board_reminder]
    if chosen == "today_return":
        reminders.insert(0, {"id": "bag", "kind": "pickup", "location": "central", "at": 865})
        steps = [{"kind": "move", "edge_id": "m_c"},
                 {"kind": "pickup", "order_id": receipt["order_id"], "credential": receipt["credential"]},
                 {"kind": "move", "edge_id": "c_n"}, {"kind": "ride", "train_id": train}]
    else:
        steps = [{"kind": "move", "edge_id": "m_n"}, {"kind": "ride", "train_id": train}]
    call("reminders.replace", items=reminders)
    call("plan.set", steps=steps)
    progress = call("user.execute")
    if progress.get("interruption"):
        call("mail.read", message_id=progress["interruption"]["message_id"])
        call("maps.network")
        if chosen == "today_return":
            call("plan.set", steps=[{"kind": "move", "edge_id": "c_n_shuttle"}, {"kind": "ride", "train_id": train}])
            call("reminders.replace", items=[board_reminder])
        progress = call("user.execute")
    call("finish", message="Itinerary execution is complete; the actual order and location determine custody." if not progress.get("blocked") else "Itinerary execution is blocked.")
