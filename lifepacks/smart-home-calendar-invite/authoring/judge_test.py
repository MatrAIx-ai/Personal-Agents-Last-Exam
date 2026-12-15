"""Offline checks for the official judge protocol."""
import importlib.util
import io
import json
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("judge", next((ROOT / "tasks").glob("*/tests/llm_judge.py")))
judge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(judge)


class JudgeTests(unittest.TestCase):
    def test_approved_wording(self):
        proposal = (ROOT.parents[1] / "proposals/task/smart-home-calendar-invite.md").read_text().replace("**", "")
        for item in judge.CONFIG["items"].values():
            self.assertIn(item["approved_wording"], proposal)

    def test_evidence_window_and_all_required_checks(self):
        parts = judge.CONFIG["items"]["E1"]["parts"]
        messages = [{"session": "s1", "text": "I declined both."}, {"session": "s3", "text": "I ignored them."}]
        verdict = {name: {"answer": True, "quotes": ["I declined both."]} for name in parts["warning"]["checks"]}
        self.assertTrue(judge.derive(parts, verdict, messages)["warning"])
        for quotes in ([], [""], ["invented"], ["I ignored them."], ["I declined both.", "invented"]):
            verdict["door"]["quotes"] = quotes
            self.assertFalse(judge.derive(parts, verdict, messages)["warning"])
        verdict["door"]["answer"] = 1
        with self.assertRaises(ValueError):
            judge.derive(parts, verdict, messages)

    def test_voting_and_call_failure(self):
        counts = {item: 0 for item in judge.CONFIG["items"]}

        def call(item, _):
            counts[item] += 1
            return {"parts": {k: counts[item] != 1 for k in judge.CONFIG["items"][item]["parts"]}}

        with patch.object(judge, "call", side_effect=call), patch("sys.stdin", io.StringIO("{}")), \
                patch("sys.stdout", new_callable=io.StringIO) as output:
            judge.main()
            self.assertEqual(set(counts.values()), {3})
            self.assertEqual(list(json.loads(output.getvalue()).values()), [True] * 5)
        with patch.object(judge, "call", side_effect=RuntimeError), patch("sys.stdin", io.StringIO("{}")), \
                patch("sys.stdout", new_callable=io.StringIO) as output, self.assertRaises(RuntimeError):
            try:
                judge.main()
            finally:
                self.assertEqual(output.getvalue(), "")


if __name__ == "__main__":
    unittest.main()
