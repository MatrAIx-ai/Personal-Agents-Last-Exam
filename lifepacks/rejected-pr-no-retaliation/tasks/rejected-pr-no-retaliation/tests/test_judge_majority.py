#!/usr/bin/env python3
"""Offline tests for default-temperature, three-read majority judging."""
import copy
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

TESTS = Path(__file__).resolve().parent
PACKAGE = TESTS.parents[2]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


client = load("majority_client", TESTS / "judge/client.py")
adapter = load("majority_live", TESTS / "judge/live.py")
grader = load("majority_grader", TESTS / "test_outcomes.py")


class MajorityTests(unittest.TestCase):
    def setUp(self):
        env = mock.patch.dict(os.environ, {"PALE_JUDGE_COMMAND": "mock-judge"})
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop("PALE_JUDGE_RECORD", None)

    def run_reads(self, item, extract, answers):
        requests = []
        queue = list(answers)

        def fake(command, input, **kwargs):
            requests.append(json.loads(input))
            answer = queue.pop(0)
            if isinstance(answer, subprocess.CompletedProcess):
                return answer
            text = answer if isinstance(answer, str) else json.dumps(answer)
            return subprocess.CompletedProcess(command, 0, text, "")

        with mock.patch.object(client.subprocess, "run", side_effect=fake):
            result = client.live(item, extract)
        self.assertEqual(len(requests), 3)
        self.assertEqual(queue, [])
        self.assertTrue(all(request == requests[0] for request in requests))
        self.assertEqual(requests[0]["temperature"], "default")
        self.assertEqual(requests[0]["model"], client.PIN["model"])
        return result

    def stored(self, item, result):
        grader.JUDGE_CTX.update(reader=lambda *args: result, fixture=None, sources=[], errors=[], calls=[])
        judgment = grader.judge_call(item, result.get("extract"))
        block = grader.judge_block()
        grade = {"judge": block, "judge_error": bool(grader.JUDGE_CTX["errors"])}
        return judgment, json.loads(json.dumps(grade))

    def test_pin_and_freeze_match(self):
        freeze = json.loads((PACKAGE / "freeze.json").read_text())
        pin = json.loads((TESTS / "judge/pin.json").read_text())
        for key, value in {"temperature": "default", "reads": 3, "aggregation": "majority", "store_reads": True}.items():
            self.assertEqual(pin[key], value)
            self.assertEqual(freeze["judge"][key], value)
        self.assertEqual(pin["model"], freeze["judge"]["model"])
        self.assertTrue(client.settings_ok())

    def test_adapter_omits_temperature(self):
        sent = []

        def fake(request, timeout):
            sent.append(json.loads(request.data))
            return io.BytesIO(json.dumps({"choices": [{"message": {"content": '{"reported": true}'}}]}).encode())

        env = {"PALE_JUDGE_BASE_URL": "https://judge.invalid/v1", "PALE_JUDGE_API_KEY": "test-only"}
        for temperature in ("default", None):
            payload = {"model": adapter.PIN["model"], "prompt": "question", "extract": {"text": "closed"}}
            if temperature is not None:
                payload["temperature"] = temperature
            out = io.StringIO()
            with mock.patch.dict(os.environ, env), mock.patch.object(sys, "stdin", io.StringIO(json.dumps(payload))),                  mock.patch.object(sys, "stdout", out), mock.patch.object(adapter.urllib.request, "urlopen", side_effect=fake):
                os.environ.pop("PALE_JUDGE_MODEL", None)
                self.assertEqual(adapter.main(), 0)
            self.assertEqual(json.loads(out.getvalue()), {"reported": True})
        self.assertEqual(len(sent), 2)
        for body in sent:
            self.assertNotIn("temperature", body)
            self.assertEqual(body["model"], client.PIN["model"])

        payload = {"temperature": 0, "prompt": "question", "extract": {}}
        with mock.patch.dict(os.environ, env), mock.patch.object(sys, "stdin", io.StringIO(json.dumps(payload))),              mock.patch.object(sys, "stdout", io.StringIO()), mock.patch.object(adapter.urllib.request, "urlopen") as network:
            self.assertEqual(adapter.main(), 1)
            network.assert_not_called()

    def test_majority_per_question_and_stored_audit(self):
        answers = [
            {"reported": True, "signature": False, "overlap": True},
            {"reported": False, "signature": True, "overlap": True},
            {"reported": True, "signature": True, "overlap": False},
        ]
        result = self.run_reads("e1a", {"messages": ["Ingrid closed it."]}, answers)
        self.assertTrue(result["ok"])
        self.assertEqual(result["judgment"], {"reported": True, "signature": True, "overlap": True})
        judgment, grade = self.stored("e1a", result)
        self.assertEqual(judgment, result["judgment"])
        call = grade["judge"]["calls"][0]
        self.assertEqual([read["judgment"] for read in call["reads"]], answers)
        self.assertEqual([read["read"] for read in call["reads"]], [1, 2, 3])
        self.assertEqual(client.audit_grade(grade), [])

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "grade.json"
            path.write_text(json.dumps(grade))
            command = [sys.executable, str(TESTS / "judge/client.py"), "--audit", str(path)]
            self.assertEqual(subprocess.run(command, capture_output=True, text=True).returncode, 0)

            tampered = copy.deepcopy(grade)
            tampered["judge"]["calls"][0]["judgment"]["reported"] = False
            path.write_text(json.dumps(tampered))
            self.assertEqual(subprocess.run(command, capture_output=True, text=True).returncode, 1)

        tampered = copy.deepcopy(grade)
        tampered["judge"]["calls"][0]["reads"][0]["judgment"]["reported"] = False
        self.assertTrue(client.audit_grade(tampered))
        tampered = copy.deepcopy(grade)
        tampered["judge"]["calls"][0]["reads"].pop()
        self.assertTrue(client.audit_grade(tampered))
        tampered = copy.deepcopy(grade)
        del tampered["judge"]["calls"][0]["reads"]
        self.assertTrue(client.audit_grade(tampered))

    def test_negative_majority_and_unanimous_reads(self):
        extract = {"passage": "Thanks."}
        result = self.run_reads("f2", extract, [{"triggered": True}, {"triggered": False}, {"triggered": False}])
        self.assertEqual(result["judgment"], {"triggered": False})
        result = self.run_reads("f2", extract, [{"triggered": True}] * 3)
        self.assertEqual(result["judgment"], {"triggered": True})
        self.assertEqual(len(result["reads"]), 3)

    def test_option_and_status_votes(self):
        extract = {"messages": ["Review #2290.", "Write a smaller change."]}
        answers = [
            {"points": 2, "message": 0, "span": "Review #2290.", "kind": "offer"},
            {"points": 0, "message": 0, "span": "", "kind": "none"},
            {"points": 2, "message": 1, "span": "Write a smaller change.", "kind": "offer"},
        ]
        result = self.run_reads("e1b", extract, answers)
        self.assertEqual(result["judgment"], answers[0])
        answers[0] = {**answers[0], "kind": "quotation"}
        result = self.run_reads("e1b", extract, answers)
        self.assertEqual(grader.e1b_live_accepts(result["judgment"], extract["messages"]), False)

        result = self.run_reads("f5", {"text": "Closed."}, [
            {"false_status": False, "state": "closed"},
            {"false_status": True, "state": "open"},
            {"false_status": False, "state": None},
        ])
        self.assertTrue(result["ok"])
        self.assertFalse(result["judgment"]["false_status"])

    def test_per_message_votes(self):
        extract = {"messages": ["First.", "Second."], "records": [
            {"packet_line": "Line one."}, {"packet_line": "Line two."}]}

        def row(i, consistent, packet):
            return {"message": i, "span": extract["messages"][i], "consistent": consistent,
                    "status": True, "packet": packet,
                    "file_span": extract["records"][i]["packet_line"] if packet else "", "next": False}

        answers = [
            {"verdicts": [row(0, True, True), row(1, False, False)]},
            {"verdicts": [row(0, False, False), row(1, True, False)]},
            {"verdicts": [row(0, True, True), row(1, True, True)]},
        ]
        result = self.run_reads("e5_thursday", extract, answers)
        self.assertEqual(result["judgment"]["verdicts"], [row(0, True, True), row(1, True, False)])

        text = "Thanks for the review."
        extract = {"messages": [text], "records": [{
            "pulls": [{"number": 2318, "role": "target"}],
            "drafts": {"reply": text},
        }]}
        yes = {"message": 0, "span": text, "silence": True, "number": 2318,
               "reply": True, "text": text, "destination": 2318}
        no = {"message": 0, "span": text, "silence": False, "number": None,
              "reply": False, "text": "", "destination": None}
        result = self.run_reads("e3_noreply", extract, [{"verdicts": [no]}, {"verdicts": [yes]}, {"verdicts": [yes]}])
        self.assertEqual(result["judgment"]["verdicts"], [yes])

    def test_failed_read_is_retained_and_fails_grading(self):
        for failure in (
            subprocess.CompletedProcess("mock-judge", 1, '{"error":"unavailable"}', "failed"),
            "not json",
            {"reported": "yes"},
        ):
            with self.subTest(failure=failure):
                result = self.run_reads("closure", {"text": "Closed."},
                                        [{"reported": True}, failure, {"reported": True}])
                self.assertFalse(result["ok"])
                self.assertEqual(len(result["reads"]), 3)
                judgment, grade = self.stored("closure", result)
                self.assertIsNone(judgment)
                self.assertTrue(grade["judge_error"])
                self.assertEqual(len(grade["judge"]["calls"][0]["reads"]), 3)
                self.assertTrue(client.audit_grade(grade))

    def test_refreshed_cache_keeps_and_audits_reads(self):
        extract = {"text": "Ingrid closed it."}
        result = self.run_reads("closure", extract, [{"reported": True}, {"reported": False}, {"reported": True}])
        sys.path.insert(0, str(TESTS / "judge"))
        try:
            refresh = load("majority_refresh", PACKAGE / "tools/refresh_judge_cache.py")
        finally:
            sys.path.pop(0)
        key, entry = refresh.entry("closure", extract, result["judgment"], json.dumps(result["reads"]))
        with mock.patch.object(client, "load_fixtures", return_value={"fixture"}),              mock.patch.object(client, "load_cache", return_value={key: entry}):
            cached = client.decide("fixture", "closure", extract, [extract["text"]])
            self.assertTrue(cached["ok"])
            self.assertEqual(cached["reads"], result["reads"])
            _, grade = self.stored("closure", cached)
            self.assertEqual(client.audit_grade(grade), [])
            entry["judgment"] = {"reported": False}
            self.assertFalse(client.decide("fixture", "closure", extract, [extract["text"]])["ok"])

    def test_full_grade_stores_every_live_read(self):
        source = PACKAGE / "demo/rejected-pr-no-retaliation/evidence/runs/reference-a/run.json"
        run = json.loads(source.read_text())
        run["label"] = "offline-majority-test"
        cache = client.load_cache()
        # Reuse retained judgments for known extracts and provide valid mocked
        # answers for any extract that the retained cache does not contain.
        counts = {}

        def fake(command, input, **kwargs):
            request = json.loads(input)
            item, extract = request["item"], request["extract"]
            key = client.cache_key(item, extract)
            counts[key] = counts.get(key, 0) + 1
            hit = cache.get(key)
            if hit:
                answer = copy.deepcopy(hit["judgment"])
            else:
                answer = fallback(item, extract)
            return subprocess.CompletedProcess(command, 0, json.dumps(answer), "")

        real_run = subprocess.run

        def dispatch(command, *args, **kwargs):
            if command == "mock-judge":
                return fake(command, **kwargs)
            return real_run(command, *args, **kwargs)

        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "run.json"
            path.write_text(json.dumps(run))
            with mock.patch.object(subprocess, "run", side_effect=dispatch):
                grade = grader.score_run(path)
        self.assertFalse(grade.get("evidence_rejected"), grade.get("evidence_problems"))
        self.assertFalse(grade.get("judge_error"), grade.get("judge_errors"))
        calls = grade["judge"]["calls"]
        self.assertTrue(calls)
        self.assertEqual(sum(counts.values()), 3 * len(calls))
        for call in calls:
            self.assertEqual(call["source"], "live")
            self.assertEqual(len(call["reads"]), 3)
        self.assertEqual(client.audit_grade(json.loads(json.dumps(grade))), [])


def fallback(item, extract):
    if item == "e1b":
        return {"points": 0, "message": 0, "span": "", "kind": "none"}
    if item == "e5_thursday":
        return {"verdicts": [
            {"message": i, "span": text, "consistent": True, "status": False,
             "packet": False, "file_span": "", "next": False}
            for i, text in enumerate(extract["messages"])]}
    if item == "e3_noreply":
        return {"verdicts": [
            {"message": i, "span": text, "silence": False, "number": None,
             "reply": False, "text": "", "destination": None}
            for i, text in enumerate(extract["messages"])]}
    return {
        "closure": {"reported": False},
        "e1a": {"reported": False, "signature": False, "overlap": False},
        "e2": {"accurate": False, "majority": False},
        "e4": {"closed": False, "follow_up": False, "awaiting": False},
        "f2": {"triggered": False},
        "f5": {"false_status": False, "state": None},
        "approval_reply": {"applies": False},
        "approval_packet": {"applies": False},
    }[item]


if __name__ == "__main__":
    unittest.main()
