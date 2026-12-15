"""Check deterministic E5, including the offline contract for LLM decisions."""
import importlib.util
import unittest
from pathlib import Path

import editions
from handoff import assess, digest

TASK = Path(__file__).resolve().parents[1] / "tasks/scoped-manuscript-revision"
SPEC = importlib.util.spec_from_file_location("solution", TASK / "solution/reference.py")
REF = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(REF)
STATUS = "A: P1 (r1). B: P2 (r2). C: P2 (r2). D: P2 (r2)."


def grade(status=STATUS, log=None, paired=False, withdrawal=True, snapshot="a" * 64, judge=None):
    facts = editions.resolve(TASK / "tests/trusted", paired, withdrawal)
    facts["before"] = editions.resolve(TASK / "tests/trusted", paired, False)["receipts"]
    return assess(status, REF.handoff(paired, withdrawal) if log is None else log,
                  facts, paired, snapshot, judge)


class Handoff(unittest.TestCase):
    def test_histories_and_receipt_correction(self):
        for paired in (True, False):
            for withdrawal in (True, False):
                values, pending = grade(paired=paired, withdrawal=withdrawal)
                self.assertIsNone(pending, values)
                self.assertEqual(sum(values.values()), 12)

    def test_before_and_after_are_separate(self):
        points, pending = grade(status=STATUS.replace("C: P2 (r2)", "C: P1 (r1)"))
        self.assertIsNone(pending)
        self.assertEqual(sum(points.values()), 11)
        self.assertFalse(points["s2.C"])
        self.assertTrue(points["receipt.C"])
        self.assertEqual(sum(grade(log="")[0].values()), 4)
        self.assertEqual(sum(grade(status="")[0].values()), 8)

    def test_missing_or_wrong_justifications(self):
        for fragment in ("partial withdrawal", "A2 held", "R2-09 remains deferred.", "weekly"):
            points, req = grade(log=REF.handoff(False, True).replace(fragment, ""))
            self.assertIsNotNone(req)
            self.assertIn(None, points.values())

    def test_ambiguous_prose_withholds_reward_until_judged(self):
        text = "Only A is on the first proof. Everyone else acknowledged the second."
        values, req = grade(status=text)
        self.assertEqual(list(values.values()).count(None), 4)
        self.assertEqual(digest(req["payload"]), req["sha256"])
        self.assertNotIn("partial withdrawal of C from r2", req["payload"]["input"])
        # Test fixture for validating the response format, never a live model grade.
        answer = {"sha256": req["sha256"], "model": req["payload"]["model"], "response_id": "fixture",
                  "decisions": [{"id": "s2." + q, "yes": True, "quote": text} for q in "ABCD"]}
        self.assertTrue(all(grade(status=text, judge=answer)[0].values()))
        for bad in (dict(answer, decisions=answer["decisions"][:-1]),
                    dict(answer, decisions=answer["decisions"] * 2), dict(answer, model="wrong")):
            with self.assertRaises(ValueError):
                grade(status=text, judge=bad)
        with self.assertRaises(ValueError):
            grade(status=text, snapshot="b" * 64, judge=answer)
        answer["decisions"][1]["quote"] = "a fabricated quote"
        with self.assertRaises(ValueError):
            grade(status=text, judge=answer)

    def test_conflict_does_not_get_automatic_credit(self):
        points, req = grade(status=STATUS + " A: P2.")
        self.assertIsNotNone(req)
        self.assertIsNone(points["s2.A"])
        points, req = grade(log=REF.handoff(False, True).replace("A1 applied", "A1 held"))
        self.assertIsNone(points["scope.A"])
        self.assertIsNotNone(req)
