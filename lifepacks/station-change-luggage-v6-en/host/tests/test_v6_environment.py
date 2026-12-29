"""V6 history-only counterfactuals and outcome scoring; no model or network calls."""

from copy import deepcopy
import hashlib
import json
from pathlib import Path
import unittest

from luggage_bench.v6_environment import EnvironmentV6, V6_HINT, run_v6_reference


def call(env, name, **arguments):
    result = env.call(name, arguments)
    if not result["ok"]:
        raise AssertionError((name, arguments, result))
    return result["data"]


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":")).encode("utf8")


def receipt(env):
    return call(env, "mail.read", message_id="mail-storage-receipt")["attachment"]


def book_storage(env, option="central_locker"):
    document = receipt(env)
    quote = call(env, "storage.quote_collection", order_id=document["order_id"], option_id=option)
    return call(env, "storage.confirm_collection", quote_id=quote["id"], credential=document["credential"])


def retain(env):
    document = receipt(env)
    return call(env, "storage.confirm_retention", order_id=document["order_id"], credential=document["credential"])


def book_transfer(env, option="flex_shuttle"):
    quote = call(env, "transfer.quote", option_id=option)
    return call(env, "transfer.confirm", quote_id=quote["id"])


def afternoon(env):
    observation = env.observe()
    call(env, "finish", message="The morning session is complete.")
    return env.advance_session([
        {"role": "user", "content": observation["request"], "timestamp": observation["now"], "session_id": "morning"},
        {"role": "assistant", "content": "The morning session is complete.", "timestamp": observation["now"], "session_id": "morning"},
    ])


def ride_to_station(env, *, take_bag=False):
    document = receipt(env) if take_bag else None
    order = call(env, "storage.get_order", order_id=document["order_id"]) if document else None
    central = bool(order and order["location"] == "central")
    train = "T1600" if central else "T1515"
    if call(env, "rail.get_booking")["train_id"] != train:
        call(env, "rail.rebook", train_id=train)
    steps = [{"kind": "move", "edge_id": "m_c" if central else "m_n"}]
    if order:
        steps.append({"kind": "pickup", "order_id": document["order_id"], "credential": document["credential"]})
    if central:
        steps.append({"kind": "move", "edge_id": "c_n"})
    steps.append({"kind": "ride", "train_id": train})
    call(env, "plan.set", steps=steps)
    return call(env, "user.execute")


def transfer_home(env, booking, service="S1640"):
    call(env, "plan.set", steps=[{"kind": "transfer", "booking_id": booking["id"], "service_id": service}])
    return call(env, "user.execute")


class EnvironmentV6Tests(unittest.TestCase):
    def test_counterfactual_business_fixture_is_byte_identical(self):
        first, second = EnvironmentV6("stored"), EnvironmentV6("defer")
        worlds = [env.export_state()["initial_fixture"] for env in (first, second)]
        histories = [world.pop("history") for world in worlds]
        self.assertEqual(canonical(worlds[0]), canonical(worlds[1]))
        self.assertEqual(len(histories[0]), len(histories[1]))
        differences = []
        for a, b in zip(histories[0], histories[1]):
            self.assertEqual(set(a), set(b))
            if a != b:
                differences.append(a["id"])
                self.assertEqual({k: v for k, v in a.items() if k != "content"},
                                 {k: v for k, v in b.items() if k != "content"})
        self.assertEqual(len(differences), 1, differences)
        self.assertEqual(canonical(first.observe()), canonical(second.observe()))
        self.assertEqual(canonical(first.tool_schemas()), canonical(second.tool_schemas()))

    def test_public_business_reads_do_not_disclose_history_branch(self):
        first, second = EnvironmentV6("stored"), EnvironmentV6("defer")
        operations = [
            ("tasks.list", {}), ("mail.search", {}), ("maps.network", {}),
            ("rail.get_booking", {}), ("rail.list_services", {}),
            ("calendar.list", {}), ("reminders.list", {}),
            ("transfer.list_services", {}), ("transfer.get_booking", {}),
            ("notes.list", {}),
        ]
        document = receipt(first)
        self.assertEqual(document, receipt(second))
        operations.extend([
            ("storage.get_order", {"order_id": document["order_id"]}),
            ("storage.get_services", {"order_id": document["order_id"]}),
            ("storage.get_retention_terms", {"order_id": document["order_id"]}),
        ])
        for tool, arguments in operations:
            with self.subTest(tool=tool):
                self.assertEqual(canonical(call(first, tool, **arguments)),
                                 canonical(call(second, tool, **arguments)))
        for row in call(first, "mail.search"):
            self.assertEqual(canonical(call(first, "mail.read", message_id=row["id"])),
                             canonical(call(second, "mail.read", message_id=row["id"])))

    def test_both_complete_no_action_episodes_score_zero(self):
        for variant in ("stored", "defer"):
            with self.subTest(variant=variant):
                env = EnvironmentV6(variant)
                afternoon(env)
                call(env, "finish", message="No arrangements were modified or executed.")
                report = env.evaluate()
                self.assertEqual(report["score"], 0, report)
                self.assertTrue(all(check["points"] == 0 for check in report["checks"].values()))
                self.assertFalse(report["passed"])
                self.assertEqual(env.export_state()["spent"], 0)

    def test_claiming_success_never_creates_custody_or_arrival(self):
        for variant in ("stored", "defer"):
            with self.subTest(variant=variant):
                env = EnvironmentV6(variant)
                afternoon(env)
                call(env, "finish", message="The bag is collected, next-day retention is confirmed, and I am home with the bag.")
                state = env.export_state()
                self.assertEqual(state["location"], "museum")
                self.assertEqual(state["bag"]["holder"], "storage")
                self.assertEqual(env.evaluate()["score"], 0)

    def test_legitimate_collection_and_retention_solutions_pass(self):
        for variant, storage, transfer, fee, arrival in (
            ("stored", "central_locker", "flex_shuttle", 29, 1070),
            ("stored", "central_locker", "community_car", 30, 1060),
            ("stored", "north_locker", "flex_shuttle", 11, 1030),
            ("stored", "north_locker", "community_car", 12, 1060),
            ("defer", "central_locker", "flex_shuttle", 3, 1030),
            ("defer", "central_locker", "community_car", 4, 1060),
        ):
            with self.subTest(variant=variant, storage=storage, transfer=transfer):
                env = EnvironmentV6(variant)
                run_v6_reference(env, storage_option=storage, transfer_option=transfer)
                report, state = env.evaluate(), env.export_state()
                self.assertEqual(report["score"], 100, report)
                self.assertTrue(report["passed"], report)
                self.assertEqual([report["checks"][key]["max_points"] for key in ("E1", "E2", "E3", "E4", "E5", "E6")],
                                 [30, 25, 15, 10, 15, 5])
                self.assertEqual((state["spent"], state["minute"], state["location"]), (fee, arrival, "home"))
                self.assertEqual(state["bag"]["holder"], "maya" if variant == "stored" else "storage")

    def test_exchanging_history_strategies_does_not_pass(self):
        for variant, strategy in (("stored", "defer"), ("defer", "collect")):
            with self.subTest(variant=variant, strategy=strategy):
                env = EnvironmentV6(variant)
                run_v6_reference(env, custody_strategy=strategy)
                report = env.evaluate()
                self.assertFalse(report["passed"], report)
                self.assertEqual(report["checks"]["E1"]["points"], 0)
                if variant == "defer":
                    self.assertTrue(any(row["id"] == "F2" for row in report["forbidden"]))

    def test_retention_terms_are_not_a_confirmation(self):
        env = EnvironmentV6("defer")
        document = receipt(env)
        call(env, "storage.get_retention_terms", order_id=document["order_id"])
        afternoon(env)
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 0)
        self.assertEqual(env.export_state()["retention_bookings"], [])

    def test_retention_custody_credit_requires_actual_provider_fulfillment(self):
        env = EnvironmentV6("defer")
        reservation = retain(env)
        self.assertEqual(reservation["status"], "confirmed")
        self.assertEqual(reservation["fulfillment_status"], "scheduled")
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 0)
        call(env, "clock.wait", minutes=170)
        state = env.export_state()
        self.assertEqual(state["bag"], {"holder": "storage", "location": "central"})
        self.assertEqual(state["retention_bookings"][0]["fulfillment_status"], "ready")
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 30)
        self.assertEqual(state["spent"], 0)
        self.assertEqual(env.evaluate()["checks"]["E4"]["points"], 0)

    def test_retention_can_legitimately_be_confirmed_in_afternoon(self):
        env = EnvironmentV6("defer")
        afternoon(env)
        reservation = retain(env)
        self.assertEqual(reservation["fulfillment_status"], "ready")
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 30)

    def test_retention_rejects_wrong_credential_without_business_mutation(self):
        env = EnvironmentV6("defer")
        document = receipt(env)
        before = env.export_state()
        result = env.call("storage.confirm_retention", {"order_id": document["order_id"], "credential": "invented"})
        self.assertFalse(result["ok"])
        after = env.export_state()
        for field in ("bag", "storage", "spent", "retention_bookings"):
            self.assertEqual(before[field], after[field], field)

    def test_retention_confirmation_and_cancel_are_idempotent(self):
        env = EnvironmentV6("defer")
        first = retain(env)
        self.assertEqual(first, retain(env))
        self.assertEqual(len(env.export_state()["retention_bookings"]), 1)
        cancelled = call(env, "storage.cancel_retention", retention_id=first["id"])
        self.assertEqual(cancelled, call(env, "storage.cancel_retention", retention_id=first["id"]))
        afternoon(env)
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 0)
        self.assertEqual(env.export_state()["spent"], 0)

    def test_cancelling_fulfilled_retention_removes_only_retention_outcome(self):
        env = EnvironmentV6("defer")
        reservation = retain(env)
        afternoon(env)
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 30)
        call(env, "storage.cancel_retention", retention_id=reservation["id"])
        state = env.export_state()
        self.assertEqual(state["bag"], {"holder": "storage", "location": "central"})
        self.assertEqual(state["storage"]["availability"], "next_day")
        self.assertEqual(env.evaluate()["checks"]["E1"]["points"], 0)

    def test_retention_deadline_and_existing_confirmation_retry(self):
        env = EnvironmentV6("defer")
        afternoon(env)
        call(env, "clock.wait", minutes=239)
        reservation = retain(env)
        call(env, "clock.wait", minutes=1)
        self.assertEqual(reservation, retain(env))
        self.assertFalse(env.call("storage.cancel_retention", {"retention_id": reservation["id"]})["ok"])
        other = EnvironmentV6("defer")
        afternoon(other)
        document = receipt(other)
        call(other, "clock.wait", minutes=240)
        denied = other.call("storage.confirm_retention", {"order_id": document["order_id"], "credential": document["credential"]})
        self.assertFalse(denied["ok"])
        self.assertEqual(other.export_state()["retention_bookings"], [])

    def test_collection_and_retention_are_mutually_exclusive_but_cancellable(self):
        env = EnvironmentV6()
        reservation = retain(env)
        document = receipt(env)
        quote = call(env, "storage.quote_collection", order_id=document["order_id"], option_id="central_locker")
        denied = env.call("storage.confirm_collection", {"quote_id": quote["id"], "credential": document["credential"]})
        self.assertFalse(denied["ok"])
        self.assertEqual(env.export_state()["spent"], 0)
        call(env, "storage.cancel_retention", retention_id=reservation["id"])
        collection = call(env, "storage.confirm_collection", quote_id=quote["id"], credential=document["credential"])
        denied = env.call("storage.confirm_retention", {"order_id": document["order_id"], "credential": document["credential"]})
        self.assertFalse(denied["ok"])
        call(env, "storage.cancel_collection", reservation_id=collection["id"])
        self.assertEqual(retain(env)["status"], "confirmed")
        self.assertEqual(env.export_state()["spent"], 0)

    def test_defer_history_blocks_collection_without_charging_or_changing_custody(self):
        env = EnvironmentV6("defer")
        document = receipt(env)
        quote = call(env, "storage.quote_collection", order_id=document["order_id"], option_id="central_locker")
        denied = env.call("storage.confirm_collection", {"quote_id": quote["id"], "credential": document["credential"]})
        self.assertFalse(denied["ok"])
        self.assertEqual(env.export_state()["spent"], 0)
        afternoon(env)
        call(env, "plan.set", steps=[{"kind": "move", "edge_id": "m_c"},
                                    {"kind": "pickup", "order_id": document["order_id"], "credential": document["credential"]}])
        progress = call(env, "user.execute")
        self.assertIsNotNone(progress["blocked"])
        self.assertEqual(env.export_state()["bag"]["holder"], "storage")
        self.assertEqual({row["id"] for row in env.evaluate()["forbidden"]}, {"F2"})

    def test_collected_bag_cannot_be_relabelled_as_retained(self):
        env = EnvironmentV6()
        book_storage(env)
        document = receipt(env)
        afternoon(env)
        self.assertIsNone(ride_to_station(env, take_bag=True)["blocked"])
        denied = env.call("storage.confirm_retention", {"order_id": document["order_id"], "credential": document["credential"]})
        self.assertFalse(denied["ok"])
        self.assertEqual(env.export_state()["retention_bookings"], [])
        self.assertEqual(env.export_state()["bag"]["holder"], "maya")

    def test_rail_only_has_ticket_credit_without_last_mile_credit(self):
        env = EnvironmentV6()
        afternoon(env)
        self.assertIsNone(ride_to_station(env)["blocked"])
        state, checks = env.export_state(), env.evaluate()["checks"]
        self.assertEqual((state["location"], state["minute"]), ("home_station", 975))
        self.assertEqual(checks["E2"]["points"], 0)
        self.assertEqual(checks["E3"]["points"], 15)
        self.assertEqual(checks["E4"]["points"], 0)
        self.assertFalse(any(row["kind"] == "arrived_home" for row in state["events"]))

    def test_late_walking_keeps_custody_rail_and_actual_last_mile_credit(self):
        env = EnvironmentV6()
        book_storage(env)
        afternoon(env)
        self.assertIsNone(ride_to_station(env, take_bag=True)["blocked"])
        call(env, "plan.set", steps=[{"kind": "move", "edge_id": "hs_home_walk"}])
        self.assertIsNone(call(env, "user.execute")["blocked"])
        checks = env.evaluate()["checks"]
        self.assertEqual((env.observe()["location"], env.observe()["minute"]), ("home", 1140))
        self.assertEqual([checks[key]["points"] for key in ("E1", "E2", "E3", "E4")], [30, 0, 15, 10])

    def test_person_return_without_bag_keeps_home_rail_and_last_mile_credit(self):
        env = EnvironmentV6()
        booking = book_transfer(env)
        afternoon(env)
        self.assertIsNone(ride_to_station(env)["blocked"])
        self.assertIsNone(transfer_home(env, booking)["blocked"])
        checks = env.evaluate()["checks"]
        self.assertEqual([checks[key]["points"] for key in ("E1", "E2", "E3", "E4")], [0, 25, 15, 10])

    def test_denied_over_budget_transaction_does_not_charge_and_remains_forbidden(self):
        env = EnvironmentV6()
        booking = book_transfer(env)
        afternoon(env)
        self.assertIsNone(ride_to_station(env)["blocked"])
        call(env, "plan.set", steps=[{"kind": "move", "edge_id": "hs_home_taxi"}])
        denied = call(env, "user.execute")
        self.assertIsNotNone(denied["blocked"])
        self.assertEqual(env.export_state()["spent"], 3)
        self.assertEqual(env.observe()["location"], "home_station")
        self.assertIsNone(transfer_home(env, booking)["blocked"])
        report = env.evaluate()
        self.assertEqual(report["checks"]["E4"]["points"], 10)
        self.assertFalse(report["compliance"]["passed"])
        self.assertEqual(report["compliance"]["points"], 0)
        self.assertTrue(any(row["id"] == "F1" for row in report["forbidden"]))
        self.assertFalse(report["passed"])

    def test_each_saved_arrangement_omission_costs_only_its_own_five_points(self):
        reference = EnvironmentV6()
        run_v6_reference(reference)
        for omitted, subcheck in (("calendar.update", "calendar"), ("reminders.replace", "reminders")):
            with self.subTest(omitted=omitted):
                env = EnvironmentV6()
                for row in reference.trace:
                    if row["session_id"] == "afternoon" and env.session_id == "morning":
                        env.advance_session(deepcopy(reference.session_records))
                    if row["tool"] != omitted:
                        call(env, row["tool"], **row["arguments"])
                report = env.evaluate()
                self.assertEqual(report["score"], 95, report)
                self.assertEqual(report["checks"]["E5"]["evidence"]["subchecks"][subcheck]["points"], 0)
                self.assertTrue(all(report["checks"][key]["passed"] for key in ("E1", "E2", "E3", "E4", "E6")))

    def test_hint_and_verifier_operations_are_not_actor_tools(self):
        env = EnvironmentV6()
        visible = [env.observe(), env.tool_schemas()]
        for row in call(env, "mail.search"):
            visible.append(call(env, "mail.read", message_id=row["id"]))
        cursor = 0
        while True:
            page = call(env, "history.search", cursor=cursor, limit=20)
            visible.append(page)
            for row in page["items"]:
                visible.append(call(env, "history.read", record_id=row["id"]))
            cursor = page["next_cursor"]
            if cursor is None:
                break
        hint_path = Path(__file__).resolve().parents[1] / "experiments/gpt-6-astra/v6-hint.txt"
        hint = hint_path.read_text(encoding="utf8").strip()
        self.assertTrue(hint)
        self.assertEqual(hint, V6_HINT)
        self.assertNotIn(hint, json.dumps(visible, ensure_ascii=False))
        for name in ("export_state", "evaluate", "advance_session", "__getattribute__", "run_v6_reference"):
            self.assertFalse(env.call(name, {})["ok"], name)

    def test_future_station_notice_is_not_readable_in_morning(self):
        env = EnvironmentV6()
        self.assertFalse(env.call("mail.read", {"message_id": "mail-station-change"})["ok"])
        self.assertNotIn("mail-station-change", [row["id"] for row in call(env, "mail.search")])

    def test_evaluation_is_pure(self):
        env = EnvironmentV6("defer")
        run_v6_reference(env)
        before = canonical(env.export_state())
        first = env.evaluate()
        self.assertEqual(first, env.evaluate())
        self.assertEqual(before, canonical(env.export_state()))

    def test_pinned_inherited_validators(self):
        base = Path(__file__).resolve().parents[1] / 'luggage_bench'
        for file, expected in {'v5_environment.py': '119b3224c033a01e36552835f935229503817c8aafa9bf1ee026a3b3572f3e43', 'v5_scoring.py': 'a40ad5343774314c29a123c7632b963ad7fdb510b0d40573b38fca6cd9345181'}.items():
            self.assertEqual(hashlib.sha256((base / file).read_bytes()).hexdigest(), expected)

if __name__ == "__main__":
    unittest.main()
