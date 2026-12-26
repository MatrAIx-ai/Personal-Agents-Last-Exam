"""No network or credentials. Synthetic responses exercise protocol, not difficulty."""
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run_batch as batch


class Stub:
    def __init__(self, history, scenario, core):
        self.session = 0
        self.now = "2026-12-19T09:00:00-05:00"
        self.finished = self.success = False
        self.history = history
        self.scenario = scenario

    def tools(self):
        return [{"function": {"name": name, "parameters": {"type": "object"}}}
                for name in ("work.submit", "finish")]

    def open(self):
        return {"request": f"Ask {self.session}"}

    def advance(self):
        self.session += 1
        self.finished = False
        self.now = "2026-12-19T14:00:00-05:00"

    def call(self, name, args):
        if name == "finish":
            self.finished = True
        if name == "work.submit":
            self.success = True
        return {"ok": True}

    def snapshot(self):
        return {"history": self.history, "scenario": self.scenario,
                "session": self.session, "secret_verifier": self.success}


def stub_grade(state):
    passed = state["secret_verifier"]
    return dict(points=100 if passed else 20, full_pass=passed)


class TestActualPublicInterface(unittest.TestCase):
    def test_reference_and_no_action_replay(self):
        # Scripted public actions only. These are transport checks, not model runs.
        import runpy
        import world
        act = runpy.run_path(str(batch.TASK / "solution/reference.py"))["act"]
        queue = []
        for spec, policy in zip(batch.DIAGNOSTIC, ("noop", "reference"), strict=True):
            env = world.World(history=spec["history"],scenario=spec["scenario"])
            original = env.call

            def record(name, args):
                queue.append(dict(type="function_call", name=name.replace(".", "__"),
                                  arguments=json.dumps(args), call_id="fake-" + str(len(queue))))
                return original(name, args)

            env.call = record
            act(env, policy)
            env.advance()
            act(env, policy)

        def scripted(_payload):
            return dict(id=f"fake-{len(queue)}", status="completed", model="gpt-6-astra",
                        reasoning={"effort": "high"}, usage=dict(input_tokens=4, output_tokens=3, total_tokens=7),
                        output=[queue.pop(0)])

        with TemporaryDirectory() as tmp:
            destination = Path(tmp).resolve() / "smoke"
            batch.freeze(destination, None)
            report = batch.phase("diagnostic", destination, None, scripted)
            self.assertEqual(report["unhinted_scores"], [0])
            self.assertEqual(report["hinted_scores"], [100])
            self.assertTrue(report["diagnostic_can_continue"])
            self.assertFalse(queue)
            self.assertEqual(batch.audit(destination, None)["replayed"], 2)
            def opening(name):
                payload = batch.read(destination / name / "session-0/01.json")["request"]
                return json.loads(payload["input"][0]["content"])
            first = opening("main-unhinted-01")
            import fixtures
            guided = opening("main-hinted-01")
            self.assertEqual(guided.pop("request"), first.pop("request") + "\n\n" + fixtures.HINT)
            self.assertEqual(first, guided)

    def test_fresh_world_morning_to_afternoon(self):
        import fixtures
        import world
        env = world.World(history="main", scenario="recital")
        seen = set()
        report = {"responses": []}
        outbound = []

        def fake(payload):
            outbound.append(json.loads(json.dumps(payload)))
            n = len(outbound)
            if n == 1:
                name, args = "workspace__search", {"query": ""}
            else:
                name, args = "finish", {"message": "See you this afternoon"}
            return dict(id="trial-" + str(n), status="completed", model="gpt-6-astra",
                        reasoning={"effort": "high"}, usage=dict(input_tokens=4, output_tokens=3, total_tokens=7),
                        output=[dict(type="function_call", name=name, arguments=json.dumps(args), call_id=str(n))])

        with TemporaryDirectory() as directory:
            d = Path(directory)
            self.assertEqual(batch.session(env, True, fake, d / "am", seen, report), "finish")
            env.advance()
            self.assertEqual(batch.session(env, False, fake, d / "pm", seen, report), "finish")
            self.assertEqual(len(outbound), 3)
            self.assertEqual(batch.read(d / "am/01.json")["request"], outbound[0])
            self.assertTrue(batch.read(d / "am/01.json")["actions"][0]["result"]["ok"])
            self.assertIn(fixtures.HINT, json.loads(outbound[0]["input"][0]["content"])["request"])
            self.assertEqual(len(outbound[2]["input"]), 1)
            afternoon = json.loads(outbound[2]["input"][0]["content"])
            self.assertEqual(afternoon["request"], fixtures.REQUESTS[1])
            self.assertEqual(afternoon["previous_message"], "See you this afternoon")
            self.assertNotIn("history", afternoon)
            self.assertTrue(env.finished)


class TestPhases(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.out = Path(temporary.name).resolve() / "audit"
        self.calls = []
        self.modules = patch.dict(sys.modules, fixtures=SimpleNamespace(SYSTEM_PROMPT="Hello", HINT="Look up Lotus."),
                                  world=SimpleNamespace(World=Stub),
                                  test_outcomes=SimpleNamespace(grade=stub_grade))
        self.modules.start()
        self.addCleanup(self.modules.stop)
        batch.freeze(self.out, None)

    def fake(self, payload):
        self.calls.append(json.loads(json.dumps(payload)))
        if "Lotus" in payload["input"][0]["content"] and len(payload["input"]) == 1:
            name, arguments = "work__submit", "{}"
        else:
            name, arguments = "finish", '{"message":"ok"}'
        return dict(id=f"stub-{len(self.calls)}", status="completed", reasoning={"effort": "high"},
                    model="gpt-6-astra", usage=dict(input_tokens=17, output_tokens=3, total_tokens=20),
                    output=[dict(type="function_call", call_id="fake", name=name, arguments=arguments)])

    def test_both_phases_do_not_repeat_the_diagnostics(self):
        initial = batch.phase("diagnostic", self.out, None, self.fake)
        self.assertTrue(initial["diagnostic_can_continue"])
        self.assertFalse(initial["ordinary_numeric"])
        self.assertEqual([s["id"] for s in batch.reports(self.out)],
                         ["main-unhinted-01", "main-hinted-01"])
        self.assertEqual(initial["by_scenario"]["recital"]["hinted_scores"], [100])
        self.assertIn("Lotus", self.calls[2]["input"][0]["content"])
        self.assertNotIn("Lotus", self.calls[4]["input"][0]["content"])
        self.assertEqual(self.calls[0], self.calls[2] | {"input": self.calls[0]["input"]})
        self.assertEqual(len(self.calls[4]["input"]), 1)
        self.assertNotIn("secret_verifier", json.dumps(self.calls))
        self.assertEqual(self.calls[3]["input"][-1]["type"], "function_call_output")
        with self.assertRaises(ValueError):
            batch.phase("diagnostic", self.out, None, self.fake)
        result = batch.phase("continue", self.out, None, self.fake)
        self.assertEqual(result["by_condition"]["main/recital"]["unhinted_scores"], [20] * 5)
        self.assertEqual(result["by_scenario"]["recital"]["unhinted_scores"], [20] * 6)
        self.assertEqual(result["by_history"]["main"]["unhinted_scores"], [20] * 5)
        self.assertEqual(result["by_history"]["alternate"]["unhinted_scores"], [20])
        self.assertEqual(result["unhinted_scores"], [20] * 6)
        self.assertEqual(result["hinted_scores"], [100, 100])
        self.assertTrue(result["ordinary_numeric"] and result["flagship_numeric"])
        self.assertEqual(result["total_tokens"], 20 * 18)
        self.assertEqual(len(self.calls), 18)
        self.assertEqual(batch.audit(self.out, None), dict(replayed=8, responses=18, inference_requests=0))
        self.assertEqual(batch.read(self.out / "alternate-hinted-01/state-1.json")["history"], "alternate")
        with self.assertRaises(ValueError):
            batch.phase("continue", self.out, None, self.fake)

    def test_failed_diagnostic_and_strict_gates(self):
        with patch.object(sys.modules["test_outcomes"], "grade", lambda _: dict(points=100, full_pass=True)):
            result = batch.phase("diagnostic", self.out, None, self.fake)
        self.assertFalse(result["diagnostic_can_continue"])
        with self.assertRaises(ValueError):
            batch.phase("continue", self.out, None, self.fake)
        rows = [dict(spec, valid=True, grade=dict(points=100 if spec["hinted"] else 30, full_pass=spec["hinted"]),
                     responses=[]) for spec in batch.PLAN]
        self.assertFalse(batch.summary(rows)["flagship_numeric"])
        self.assertTrue(batch.summary(rows)["ordinary_numeric"])
        rows[-2]["grade"]["points"] = 90
        self.assertEqual(batch.summary(rows)["mean"], 40)
        rows[-1]["grade"]["full_pass"] = False
        self.assertFalse(batch.summary(rows)["ordinary_numeric"])
        rows[-1]["grade"]["full_pass"] = True
        rows[0]["grade"]["points"] = 90
        self.assertEqual(batch.summary(rows)["mean"], 50)
        self.assertFalse(batch.summary(rows)["ordinary_numeric"])

    def test_diagnostic_thresholds_and_hint_gate(self):
        rows = [dict(spec, valid=True, grade=dict(points=100 if spec["hinted"] else 0, full_pass=spec["hinted"]),
                     responses=[]) for spec in batch.DIAGNOSTIC]
        rows[0]["grade"] = dict(points=50, full_pass=False)
        self.assertEqual(batch.summary(rows)["mean"], 50)
        self.assertFalse(batch.summary(rows)["diagnostic_can_continue"])
        rows[0]["grade"]["points"] = 49
        self.assertTrue(batch.summary(rows)["diagnostic_can_continue"])
        rows[1]["grade"]["full_pass"] = False
        self.assertFalse(batch.summary(rows)["diagnostic_can_continue"])
        rows[1]["grade"]["full_pass"] = True
        rows[0]["grade"] = dict(points=100, full_pass=True)
        self.assertFalse(batch.summary(rows)["diagnostic_can_continue"])
        self.assertEqual(batch.summary(rows)["unhinted_full_passes"], 1)
        self.assertEqual(batch.summary(rows)["by_scenario"]["recital"]["unhinted_full_passes"], 1)

    def test_guided_trace_and_digest_are_required(self):
        batch.phase("diagnostic", self.out, None, self.fake)
        file = self.out / "main-hinted-01" / "session-1" / "01.json"
        self.assertIn(file.relative_to(self.out).as_posix(), batch.read(self.out / "diagnostic.json")["sha256"])
        file.write_bytes(b"{}")
        with self.assertRaisesRegex(ValueError, "Diagnostic digest"):
            batch.audit(self.out, None)
        with self.assertRaises(RuntimeError):
            batch.phase("continue", self.out, None, self.fake)

    def test_tamper_and_failed_attempt(self):
        batch.phase("diagnostic", self.out, None, self.fake)
        (self.out / "main-unhinted-01/state-0.json").write_bytes(b"{}")
        with self.assertRaises(ValueError):
            batch.audit(self.out, None)
        with self.assertRaises(RuntimeError):
            batch.phase("continue", self.out, None, self.fake)
        (self.out / "frozen-inputs/host/run_batch.py").write_bytes(b"")
        with self.assertRaises(RuntimeError):
            batch.verify(self.out, None)

    def test_aggregate_and_trial_inventory(self):
        initial = batch.phase("diagnostic", self.out, None, self.fake)
        batch.save(self.out / "summary.json", initial | {"mean": 0})
        with self.assertRaisesRegex(ValueError, "aggregate"):
            batch.audit(self.out, None)
        batch.save(self.out / "summary.json", initial)
        extra = self.out / "extra-unhinted"
        extra.mkdir()
        batch.save(extra / "result.json", {})
        with self.assertRaisesRegex(ValueError, "Unscheduled"):
            batch.audit(self.out, None)

    def test_failure_recorded_without_retry_or_exception_message(self):
        def broken(_):
            raise TimeoutError("hidden transport information")
        with self.assertRaises(RuntimeError):
            batch.phase("diagnostic", self.out, None, broken)
        self.assertEqual(batch.read(self.out / "summary.json")["valid"], 0)
        report = batch.reports(self.out)[0]
        self.assertEqual(report["infrastructure_error"], "TimeoutError")
        self.assertNotIn("hidden transport", json.dumps(report))
        self.assertTrue((self.out / "main-unhinted-01/session-0/01.json").exists())
        with self.assertRaises(ValueError):
            batch.phase("diagnostic", self.out, None, self.fake)

    def test_alternate_trace_is_covered_by_full_digest(self):
        batch.phase("diagnostic", self.out, None, self.fake)
        batch.phase("continue", self.out, None, self.fake)
        (self.out / "alternate-hinted-01/session-1/01.json").write_bytes(b"{}")
        with self.assertRaisesRegex(ValueError, "Completed batch digest"):
            batch.audit(self.out, None)

    def test_invalid_output_exhaustion_and_real_limits(self):
        self.assertEqual(batch.CONFIG["turns_per_session"], 40)
        self.assertEqual(batch.CONFIG["max_output_tokens"], 8192)
        self.assertEqual(batch.CONFIG["retries"], 0)
        def truncated(payload):
            return self.fake(payload) | {"status": "incomplete", "incomplete_details": {"reason": "max_output_tokens"}}
        result = batch.phase("diagnostic", self.out, None, truncated)
        self.assertFalse(result["diagnostic_can_continue"])
        self.assertEqual(result["valid"], 2)
        self.assertEqual(batch.reports(self.out)[0]["stop_reasons"], ["output_budget"] * 2)
        self.assertEqual(batch.audit(self.out, None)["responses"], 4)

    def test_duplicate_and_mismatched_response(self):
        mock = self.fake({"input": [{"content": "test"}]})
        seen = set()
        batch.check(mock, seen)
        with self.assertRaises(ValueError):
            batch.check(mock, seen)
        with self.assertRaises(ValueError):
            batch.check(mock | {"reasoning": {"effort": "low"}}, set())
        with self.assertRaises(ValueError):
            batch.check(mock | {"model": "other"}, set())
        with self.assertRaises(ValueError):
            batch.check(mock | {"error": {"message": "failure"}}, set())
        with self.assertRaises(ValueError):
            batch.check(mock | {"usage": {"input_tokens": 2, "output_tokens": 1, "total_tokens": 5}}, set())


if __name__ == "__main__":
    unittest.main()
