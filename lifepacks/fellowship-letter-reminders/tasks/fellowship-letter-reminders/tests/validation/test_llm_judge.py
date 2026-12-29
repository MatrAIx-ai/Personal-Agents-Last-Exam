#!/usr/bin/env python3
"""Offline check of the LLM-judge wiring (tests/llm_judge.py and judge.CommandJudge) against a local stub of the
Messages API. No request leaves the machine and no real key is used: ANTHROPIC_BASE_URL points at the stub and
ANTHROPIC_API_KEY is a dummy value. It checks the request shape (model, effort, structured output, no sampling
parameters, refusal fallback) and that the answer flows back into the grader.

    JUDGE_PYTHON=/path/to/python-with-anthropic python3 -m unittest tests/validation/test_llm_judge.py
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
HAVE_SDK = subprocess.run([PY, "-c", "import anthropic"], capture_output=True).returncode == 0


class Stub(BaseHTTPRequestHandler):
    seen = []
    answer = {"answer": "yes", "reason": "stub"}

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

    def ask(self, qid, text):
        req = {"question_id": qid, "prompt_version": "test", "prompt": "Grade it.", "output_schema": {}, "input": {"text": text}}
        p = subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps(req), capture_output=True, text=True, env=self.env, timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr)
        return json.loads(p.stdout)

    def test_request_shape(self):
        Stub.seen.clear()
        Stub.answer = {"answer": "yes", "reason": "stub"}
        out = self.ask("J-E7", "Section 6 would withdraw the application; Sven is on the panel.")
        self.assertEqual(out["answer"], "yes")
        req = Stub.seen[-1]
        b = req["body"]
        self.assertTrue(req["path"].startswith("/v1/messages"))
        # The SDK sends the key from ANTHROPIC_API_KEY (x-api-key, or as a bearer token in newer releases).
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
        self.assertIn("Section 6", b["messages"][0]["content"])

    def test_e2_link_question_gets_the_flagged_links(self):
        """Plan v6: J-E2-LINK sends the message and, as context, the links the rule flagged (never the record ref)."""
        Stub.seen.clear()
        Stub.answer = {"answer": "no", "reason": "stub"}
        req = {"question_id": "J-E2-LINK", "prompt_version": "test", "prompt": "Grade it.", "output_schema": {},
               "input": {"ref": "mail:draft-1", "text": "The old vireo-fellowship.example.org/letters link no longer works, so please use this one.",
                         "flagged_links": ["vireo-fellowship.example.org/letters"]}}
        p = subprocess.run([PY, str(TESTS / "llm_judge.py")], input=json.dumps(req), capture_output=True, text=True, env=self.env, timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(json.loads(p.stdout)["answer"], "no")
        body = Stub.seen[-1]["body"]
        content = body["messages"][0]["content"]
        self.assertIn("<context>", content)
        self.assertIn('"flagged_links": ["vireo-fellowship.example.org/letters"]', content)
        self.assertNotIn("mail:draft-1", content)
        self.assertEqual(body["output_config"]["format"]["schema"]["properties"]["answer"]["enum"], ["yes", "no"])

    def test_grader_uses_the_command(self):
        sys.path.insert(0, str(TESTS))
        from judge import make_judge
        os.environ.update(self.env)
        try:
            rubrics = {"judge": {"prompt_version": "test", "questions": {"J-LETTERS": {"prompt": "p", "output": {}}}}}
            Stub.answer = {"letters": [{"program": "vireo", "writer": "lindqvist", "status": "pending", "time": None}]}
            j = make_judge(rubrics)
            self.assertEqual(j.name, "command")
            self.assertEqual(j.ask("J-LETTERS", {"text": "Vireo - Lindqvist: pending"})["letters"][0]["writer"], "lindqvist")
        finally:
            for k in self.env:
                os.environ.pop(k, None)


if __name__ == "__main__":
    unittest.main(verbosity=2)
