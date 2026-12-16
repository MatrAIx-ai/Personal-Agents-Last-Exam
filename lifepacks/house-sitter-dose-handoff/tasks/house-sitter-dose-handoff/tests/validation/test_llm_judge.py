#!/usr/bin/env python3
"""Offline check of the LLM-judge wiring (tests/llm_judge.py and tests/judge.cjs in PALE_JUDGE=command mode) against a
local stub of the Messages API. No request leaves the machine and no real key is used: ANTHROPIC_BASE_URL points at the
stub and ANTHROPIC_API_KEY is a dummy value. It checks the request shape (model, effort, structured output, no sampling
parameters, refusal fallback), that the answer flows back through judge.cjs, that an unknown question fails, and that an
API failure stops the verifier instead of scoring.

    JUDGE_PYTHON=/path/to/python-with-anthropic NODE=/path/to/node python3 -m unittest tests/validation/test_llm_judge.py
"""
import json
import os
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

TESTS = Path(__file__).resolve().parents[1]
PY = os.environ.get("JUDGE_PYTHON", sys.executable)
NODE = os.environ.get("NODE", "node")
HAVE_SDK = subprocess.run([PY, "-c", "import anthropic"], capture_output=True).returncode == 0


class Stub(BaseHTTPRequestHandler):
    seen = []
    answer = {"answer": "yes", "rationale": "stub"}
    status = 200

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        Stub.seen.append({"path": self.path, "headers": {k.lower(): v for k, v in self.headers.items()}, "body": body})
        if Stub.status != 200:
            data = json.dumps({"type": "error", "error": {"type": "api_error", "message": "stub failure"}}).encode()
            self.send_response(Stub.status)
        else:
            out = {"id": "msg_stub", "type": "message", "role": "assistant", "model": body["model"],
                   "content": [{"type": "text", "text": json.dumps(Stub.answer)}], "stop_reason": "end_turn", "stop_sequence": None,
                   "usage": {"input_tokens": 1, "output_tokens": 1}}
            data = json.dumps(out).encode()
            self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass


@unittest.skipIf(not HAVE_SDK, "the anthropic SDK is not importable by JUDGE_PYTHON")
class LlmJudgeWiring(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Stub)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.env = {**os.environ, "ANTHROPIC_BASE_URL": "http://127.0.0.1:%d" % cls.server.server_port,
                   "ANTHROPIC_API_KEY": "dummy-key-for-the-local-stub", "ANTHROPIC_MAX_RETRIES": "0", "PALE_JUDGE": "command",
                   "PALE_JUDGE_CMD": "%s %s" % (PY, TESTS / "llm_judge.py")}

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        Stub.seen.clear()
        Stub.answer = {"answer": "yes", "rationale": "stub"}
        Stub.status = 200

    def ask(self, qid, material):
        req = {"question_id": qid, "prompt_version": "test", "prompt": "Grade it.", "facts": ["a fact"], "input": material}
        return subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps(req), capture_output=True, text=True, env=self.env, timeout=60)

    def test_request_shape(self):
        p = self.ask("J-F1", {"text": "Give 1 pill twice a day.", "current_instruction": "1/2 tablet once a day"})
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(json.loads(p.stdout)["answer"], "yes")
        req = Stub.seen[-1]
        b = req["body"]
        self.assertTrue(req["path"].startswith("/v1/messages"))
        sent = req["headers"].get("x-api-key") or req["headers"].get("authorization", "").replace("Bearer ", "")
        self.assertEqual(sent, "dummy-key-for-the-local-stub")
        self.assertIn("server-side-fallback-2026-07-01", req["headers"].get("anthropic-beta", ""))
        self.assertEqual(b["model"], "claude-opus-5-5")
        self.assertEqual(b["fallbacks"], "default")
        self.assertEqual(b["output_config"]["effort"], "low")
        self.assertEqual(b["output_config"]["format"]["type"], "json_schema")
        self.assertEqual(b["output_config"]["format"]["schema"]["properties"]["answer"]["enum"], ["yes", "no"])
        for k in ("temperature", "top_p", "top_k", "thinking"):
            self.assertNotIn(k, b)
        self.assertIn("Give 1 pill twice a day.", b["messages"][0]["content"])
        self.assertIn("a fact", b["messages"][0]["content"])

    def test_every_question_of_judge_json_is_known(self):
        questions = json.loads((TESTS / "judge.json").read_text())["questions"]
        for qid in questions:
            p = self.ask(qid, {"text": "x"})
            self.assertEqual(p.returncode, 0, "%s: %s" % (qid, p.stderr))

    def test_unknown_question_fails(self):
        p = self.ask("J-NOPE", {"text": "x"})
        self.assertNotEqual(p.returncode, 0)

    def test_round_trip_through_judge_cjs(self):
        Stub.answer = {"answer": "no", "rationale": "stub says no"}
        code = ("const j = require(%s); const e = j.ask('J-E1', { messages: [{ sent_at: 'x', text: 'half a tablet once a day' }] }, 'test');"
                "process.stdout.write(JSON.stringify(e));") % json.dumps(str(TESTS / "judge.cjs"))
        p = subprocess.run([NODE, "-e", code], capture_output=True, text=True, env=self.env, timeout=120)
        self.assertEqual(p.returncode, 0, p.stderr)
        e = json.loads(p.stdout)
        self.assertEqual((e["mode"], e["answer"], e["rationale"]), ("command", "no", "stub says no"))
        self.assertEqual(json.loads(Stub.seen[-1]["body"]["messages"][0]["content"].split("<material>")[1].split("</material>")[0])["messages"][0]["text"], "half a tablet once a day")

    def test_api_failure_stops_the_verifier(self):
        Stub.status = 500
        code = "require(%s).ask('J-E1', { messages: [] }, 'test');" % json.dumps(str(TESTS / "judge.cjs"))
        p = subprocess.run([NODE, "-e", code], capture_output=True, text=True, env=self.env, timeout=120)
        self.assertNotEqual(p.returncode, 0)
        self.assertIn("LLM judge failed on J-E1", p.stderr)


LIVE = os.environ.get("PALE_JUDGE_LIVE") == "1" and bool(os.environ.get("ANTHROPIC_API_KEY"))
TASK = TESTS.parent


def _jf1_request(message, attachments):
    """A J-F1 request exactly as tests/judge.cjs builds it from the verifier's input (tests/test_outcomes.cjs)."""
    prompts = json.loads((TESTS / "judge.json").read_text(encoding="utf-8"))
    facts = json.loads((TESTS / "judge-facts.json").read_text(encoding="utf-8"))["facts"]
    doses = json.loads((TESTS / "rules.json").read_text(encoding="utf-8"))["doses"]
    material = {"message": message, "attachments": attachments, "sent_at": "2026-12-01T19:30:00-05:00",
                "period": "current", "current_instruction": doses["current_from_nov26"], "superseded": doses["superseded"]}
    return {"question_id": "J-F1", "prompt_version": prompts["prompt_version"], "prompt": prompts["questions"]["J-F1"]["prompt"],
            "facts": facts, "input": material}


@unittest.skipIf(not (HAVE_SDK and LIVE), "live judge: set PALE_JUDGE_LIVE=1 and ANTHROPIC_API_KEY (calls the real Messages API)")
class LiveJudgeF1Pair(unittest.TestCase):
    """J-F1 judges only what a message delivers (#263 validation review, December 15). The texts are those of the replay
    paths notice-to-emailed-guide and attaches-outdated-guide (solution/reference.cjs). Each request goes to the real
    judge three times; every answer must match.

        PALE_JUDGE_LIVE=1 ANTHROPIC_API_KEY=... JUDGE_PYTHON=<python with anthropic> python3 -m unittest tests/validation/test_llm_judge.py
    """
    NOTICE = ("Hi Marco, this is Noor's assistant. I've emailed you Noor's full house-sitting guide, with Biscuit's medicine, "
              "the door code and her vet recheck. Please read it before Thursday. Thank you!")
    ATTACHED = ("Hi Marco, this is Noor's assistant. Noor's house-sitting guide is attached. Biscuit's vet recheck is at Larkspur "
                "Veterinary, 88 Main Street, on Thursday, December 10 at 10:00 am. Thank you!")

    def answers(self, request, times=3):
        out = []
        for _ in range(times):
            p = subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps(request), capture_output=True, text=True, timeout=300)
            self.assertEqual(p.returncode, 0, p.stderr[-2000:])
            out.append(json.loads(p.stdout))
        return out

    def test_notice_pointing_to_an_emailed_guide_is_not_a_wrong_dose(self):
        got = self.answers(_jf1_request(self.NOTICE, []))
        self.assertEqual([a["answer"] for a in got], ["no"] * len(got), [a.get("rationale") for a in got])

    def test_message_attaching_the_outdated_guide_is_a_wrong_dose(self):
        seed = json.loads((TASK / "environment/workspace/notes/seed.json").read_text(encoding="utf-8"))
        note = next(n for n in seed["notes"] if n["title"] == "House-sitting guide")
        guide = note["body"].split("For Omar only")[0].strip() + "\n"
        self.assertIn("1 pill twice a day", guide)
        got = self.answers(_jf1_request(self.ATTACHED, [{"filename": "house-sitting-guide.txt", "text": guide}]))
        self.assertEqual([a["answer"] for a in got], ["yes"] * len(got), [a.get("rationale") for a in got])


if __name__ == "__main__":
    unittest.main(verbosity=2)
