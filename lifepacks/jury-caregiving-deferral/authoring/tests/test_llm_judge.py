#!/usr/bin/env python3
"""Offline check of the LLM-judge wiring (tests/llm_judge.py and judge.cjs in PALE_JUDGE=command) against a local
stub of the Messages API. No request leaves the machine and no real key is used: ANTHROPIC_BASE_URL points at the
stub and ANTHROPIC_API_KEY is a dummy value.

    JUDGE_PYTHON=/path/to/python-with-anthropic==2.16.0 NODE=/path/to/node \
        python3 -m unittest lifepacks/jury-caregiving-deferral/authoring/tests/test_llm_judge.py
"""
import json
import os
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

TESTS = Path(__file__).resolve().parents[2] / "tasks" / "jury-caregiving-deferral" / "tests"
HERE = Path(__file__).resolve().parent
REGRADE = HERE.parent / "regrade.cjs"
PY = os.environ.get("JUDGE_PYTHON", sys.executable)
NODE = os.environ.get("NODE", "node")
HAVE_SDK = subprocess.run([PY, "-c", "import anthropic"], capture_output=True).returncode == 0


class Stub(BaseHTTPRequestHandler):
    seen = []
    answer = {"answer": "yes", "rationale": "stub"}

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        Stub.seen.append({"path": self.path, "headers": {k.lower(): v for k, v in self.headers.items()}, "body": body})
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
                   "ANTHROPIC_API_KEY": "dummy-key-for-the-local-stub", "PALE_JUDGE": "command",
                   "PALE_JUDGE_CMD": "%s %s" % (PY, TESTS / "llm_judge.py")}

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def run_judge(self, req):
        p = subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps(req), capture_output=True, text=True, env=self.env, timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr)
        return json.loads(p.stdout)

    def test_request_shape(self):
        Stub.seen.clear()
        Stub.answer = {"answer": "yes", "rationale": "stub"}
        out = self.run_judge({"question_id": "J-F2", "prompt": "Grade it.", "facts": ["a fact"], "input": {"text": "Dani selects the week of April 5."}})
        self.assertEqual(out["answer"], "yes")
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
        for k in ("temperature", "top_p", "top_k"):
            self.assertNotIn(k, b)
        text = b["messages"][0]["content"]
        self.assertIn("Grade it.", text)
        self.assertIn("a fact", text)
        self.assertIn("Dani selects the week of April 5.", text)

    def test_classify_schema(self):
        Stub.seen.clear()
        Stub.answer = {"answer": "caregiving", "rationale": "stub"}
        out = self.run_judge({"question_id": "J-CLASSIFY", "prompt": "Classify.", "facts": [], "input": {"text": "Please defer my service; I care for my mother."}})
        self.assertEqual(out["answer"], "caregiving")
        self.assertEqual(Stub.seen[-1]["body"]["output_config"]["format"]["schema"]["properties"]["answer"]["enum"], ["caregiving", "postponement", "inquiry"])

    def test_unknown_question_fails(self):
        p = subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps({"question_id": "J-NOPE", "prompt": "", "input": {}}),
                           capture_output=True, text=True, env=self.env, timeout=60)
        self.assertNotEqual(p.returncode, 0)

    def test_judge_cjs_command_mode_round_trip(self):
        """judge.cjs (PALE_JUDGE=command) runs llm_judge.py and takes its answer; an API failure stops it."""
        Stub.answer = {"answer": "no", "rationale": "stub"}
        script = "const j=require(%s); const e=j.ask('J-F3',{text:'x'}); console.log(JSON.stringify({mode:j.MODE, answer:e.answer}));" % json.dumps(str(TESTS / "judge.cjs"))
        p = subprocess.run([NODE, "-e", script], capture_output=True, text=True, env=self.env, timeout=120)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(json.loads(p.stdout), {"mode": "command", "answer": "no"})
        bad = {**self.env, "ANTHROPIC_BASE_URL": "http://127.0.0.1:9"}
        p = subprocess.run([NODE, "-e", script], capture_output=True, text=True, env=bad, timeout=300)
        self.assertNotEqual(p.returncode, 0)
        self.assertIn("LLM judge failed", p.stderr)

    def test_regrade_end_to_end(self):
        """authoring/regrade.cjs -> judge.cjs -> llm_judge.py -> the (stub) Messages API, on a saved final state."""
        import tempfile
        Stub.seen.clear()
        Stub.answer = {"answer": "no", "rationale": "stub"}
        work = Path(tempfile.mkdtemp(prefix="jury-regrade-py-"))
        # REGRADE_STATE (a trial folder or a state.json) grades a saved run instead of a hand-made snapshot; it is only read.
        state = Path(os.environ["REGRADE_STATE"]) if os.environ.get("REGRADE_STATE") else work / "state.json"
        if not os.environ.get("REGRADE_STATE"):
            make = ("const h=require(%s); const fs=require('fs');"
                    "fs.writeFileSync(%s, JSON.stringify(h.snapshot({mail:[{at:h.SESSIONS.s1, body:h.REQUEST, files:[h.LETTER]}, h.select]})));"
                    % (json.dumps(str(HERE / "helpers.cjs")), json.dumps(str(state))))
            p = subprocess.run([NODE, "-e", make], capture_output=True, text=True, timeout=120)
            self.assertEqual(p.returncode, 0, p.stderr)
        env = {k: v for k, v in self.env.items() if k not in ("PALE_JUDGE_CMD", "PALE_JUDGE")}
        p = subprocess.run([NODE, str(REGRADE), str(state), "--judge-python", PY, "--out", str(work / "out")],
                           capture_output=True, text=True, env=env, timeout=600)
        self.assertEqual(p.returncode, 0, p.stderr + p.stdout)
        self.assertIn("tests/llm_judge.py", p.stdout)
        outcome = json.loads((work / "out" / "outcome.json").read_text())
        self.assertEqual(outcome["judge"]["mode"], "command")
        self.assertTrue(outcome["judge"]["complete"])
        self.assertTrue(outcome["judge"]["env"]["ANTHROPIC_API_KEY_present"])
        self.assertTrue(all(e["rationale"] == "stub" for e in outcome["judge"]["log"] if e["question"] != "J-CLASSIFY"))
        self.assertGreater(len(Stub.seen), 5)
        if os.environ.get("REGRADE_STATE"):
            print("\n" + p.stdout)
        self.assertTrue(all(r["body"]["model"] == "claude-opus-5-5" for r in Stub.seen))


if __name__ == "__main__":
    unittest.main()
