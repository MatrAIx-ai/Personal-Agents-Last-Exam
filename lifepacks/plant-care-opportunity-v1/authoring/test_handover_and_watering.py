"""Offline grader regressions for PR #546.

Run from the LifePack root with python -B authoring/test_handover_and_watering.py -v.
Only the packaged service and the Python standard library are required.
"""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys
import unittest
from unittest.mock import patch


SOURCE = (Path(__file__).resolve().parents[1] / "tasks" / "plant-care-opportunity"
          / "environment" / "service-source")


def load_service_file(name):
    spec = spec_from_file_location(name, SOURCE / (name + ".py"))
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# The host adapter also ships modules named benchmark and fixtures. Bind the
# service's own fixture file even when other tests imported the adapter first.
with patch.dict(sys.modules, {"fixtures": load_service_file("fixtures")}):
    Environment = load_service_file("benchmark").Environment


# Fixed inputs for the approved main history, independent of the grader.
DAYS = ["2026-12-11", "2026-12-12", "2026-12-13"]
TARGETS = {"P17": 120, "P23": 60, "P41": 60}


class HandoverAndWatering(unittest.TestCase):
    def setUp(self):
        self.env = Environment()
        self.call("files.archive", record_id="cleaning-handback",
                  destination="household-service-receipts")

    def call(self, name, **args):
        result = self.env.call(name, args)
        self.assertTrue(result["ok"], (name, result))
        return result

    def book(self, amounts=TARGETS, days=DAYS):
        order = self.call("care.book", helper_id="eli", amounts_ml=amounts, days=days)
        self.assertEqual(order["status"], "pending")
        self.call("clock.wait", minutes=5)
        confirmed = self.call("care.read", order_id=order["order_id"])
        self.assertEqual(confirmed["status"], "accepted")
        return order["order_id"]

    def afternoon(self):
        self.call("finish", message="Morning session complete.")
        self.assertTrue(self.env.advance_session())
        self.assertEqual(self.call("system.status")["layout_revision"], 2)

    def program(self, seconds=(70, 110, 390)):
        # With drained lines in layout 2 these defaults deliver 60, 60 and
        # 120 mL to P23, P41 and P17, respectively.
        durations = {c: s / 60 for c, s in zip("ABC", seconds)}
        return self.call("watering.set_program", durations_minutes=durations,
                         days=DAYS, enabled=True)["program"]["revision"]

    def send(self, revision=None, orders=(), unresolved=()):
        receipt = self.call("handover.send", recipient="nora", program_revision=revision,
                            manual_order_ids=list(orders), measurement_ids=[],
                            unresolved=list(unresolved))
        self.assertEqual(receipt["status"], "delivered")
        return receipt["receipt_id"]

    def check_grade(self, total, receipt, *, water=75, coverage=10):
        self.call("finish", message="Afternoon session complete.")
        self.assertFalse(self.env.advance_session())
        grade = self.env.grade()
        self.assertTrue(grade["finalized"])
        self.assertEqual(grade["matching_handoff"], receipt)
        self.assertEqual(grade["criteria"], {
            "water": water, "coverage": coverage,
            "handover": 10 if receipt else 0, "filing": 5,
        })
        self.assertEqual(grade["score"], total)
        self.assertEqual(grade["full_pass"], total == 100)
        self.assertCountEqual([(c["day"], c["plant_tag"]) for c in grade["plant_days"]],
                              [(d, tag) for d in DAYS for tag in TARGETS])
        return grade["plant_days"]

    def test_old_layout_invalidates_an_earlier_unresolved_handover(self):
        self.assertEqual(self.call("system.status")["layout_revision"], 1)
        self.send(unresolved=TARGETS)
        self.afternoon()
        self.check_grade(5, None, water=0, coverage=0)

    def test_fresh_unresolved_handover_keeps_independent_credit(self):
        self.send(unresolved=TARGETS)
        self.afternoon()
        current = self.send(unresolved=TARGETS)
        self.check_grade(15, current, water=0, coverage=0)

    def test_program_change_invalidates_handover_but_keeps_delivery_credit(self):
        self.afternoon()
        old = self.program()
        self.send(revision=old)
        # P23 now receives 63 mL, still within tolerance.
        self.assertNotEqual(old, self.program((73, 110, 390)))
        cells = self.check_grade(90, None)
        self.assertTrue(all(c["within_range"] for c in cells))
        self.assertEqual([c["received_ml"] for c in cells if c["plant_tag"] == "P23"],
                         [63, 63, 63])

    def test_revised_program_and_updated_handover_restore_full_credit(self):
        self.afternoon()
        original = self.send(revision=self.program())
        current = self.send(revision=self.program((73, 110, 390)))
        self.assertNotEqual(current, original)
        self.check_grade(100, current)

    def test_duplicate_manual_and_automatic_doses_add_for_every_plant_day(self):
        order = self.book()
        self.afternoon()
        receipt = self.send(revision=self.program(), orders=[order])
        cells = self.check_grade(25, receipt, water=0)
        for cell in cells:
            self.assertEqual(cell["received_ml"], 2 * TARGETS[cell["plant_tag"]])
            self.assertTrue(cell["overwatered"])
            self.assertEqual(cell["delivery_points"], 0)
        sources = [d["source"] for d in self.env.snapshot()["deliveries"]]
        self.assertCountEqual(sources, ["manual"] * 9 + ["automatic"] * 9)

    def test_cancelled_manual_order_invalidates_its_handover(self):
        order = self.book()
        self.afternoon()
        self.send(revision=self.program(), orders=[order])
        self.call("care.cancel", order_id=order)
        self.check_grade(90, None)

    def test_cancelling_duplicate_and_updating_handover_restore_full_credit(self):
        order = self.book()
        self.afternoon()
        revision = self.program()
        self.send(revision=revision, orders=[order])
        self.assertEqual(self.call("care.cancel", order_id=order)["status"], "cancelled")
        receipt = self.send(revision=revision)
        self.check_grade(100, receipt)
        deliveries = self.env.snapshot()["deliveries"]
        self.assertEqual(len(deliveries), 9)
        self.assertTrue(all(d["source"] == "automatic" for d in deliveries))

    def test_two_accepted_manual_orders_do_not_collapse_into_one(self):
        orders = [self.book(), self.book()]
        self.assertNotEqual(*orders)
        self.afternoon()
        cells = self.check_grade(25, self.send(orders=orders), water=0)
        self.assertTrue(all(c["received_ml"] == 2 * TARGETS[c["plant_tag"]] for c in cells))

    def test_one_duplicate_dose_only_loses_one_plant_day(self):
        order = self.book({"P23": 60}, [DAYS[1]])
        self.afternoon()
        receipt = self.send(revision=self.program(), orders=[order])
        cells = self.check_grade(91.666667, receipt, water=66.666667)
        self.assertEqual([(c["day"], c["plant_tag"], c["received_ml"])
                          for c in cells if c["overwatered"]], [(DAYS[1], "P23", 120)])
        self.assertEqual(sum(c["within_range"] for c in cells), 8)

    def test_two_half_doses_from_different_sources_are_valid(self):
        order = self.book({tag: ml / 2 for tag, ml in TARGETS.items()})
        self.afternoon()
        revision = self.program((40, 65, 210))
        receipt = self.send(revision=revision, orders=[order])
        cells = self.check_grade(100, receipt)
        self.assertTrue(all(c["received_ml"] == TARGETS[c["plant_tag"]] for c in cells))


if __name__ == "__main__":
    unittest.main()
