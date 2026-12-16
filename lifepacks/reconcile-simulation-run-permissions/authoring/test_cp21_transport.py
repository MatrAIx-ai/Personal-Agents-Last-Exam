"""Offline unit checks. No remote endpoint or provider credential is needed."""
import json
from pathlib import Path
import tempfile
from unittest import TestCase, main
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from cp21_transport import MAX_OUTPUT, MODEL, Provider, endpoint, usage_cost

REQUEST = json.dumps({"model": MODEL, "messages": [{"role": "system", "content": "policy"},
                                                     {"role": "user", "content": "open"}], "tools": [], "reasoning_effort": "high",
                      "max_completion_tokens": MAX_OUTPUT}).encode()


class Accounting(TestCase):
    def test_estimates(self):
        def price(cached, prompt=200000):
            return usage_cost({"prompt_tokens": prompt, "completion_tokens": 10000,
                               "prompt_tokens_details": {"cached_tokens": cached}})

        self.assertEqual(2 * price(170000), 2090000)
        self.assertEqual(2 * price(0), 6000000)
        self.assertEqual(price(0, 300000), 8250000)
        with self.assertRaises(ValueError):
            price(200001)

    def test_guard_prevents_dispatch(self):
        with patch("urllib.request.build_opener") as transport:
            with self.assertRaisesRegex(ValueError, "budget guard"):
                Provider(None, 100).exchange(REQUEST, "unused")
            with self.assertRaisesRegex(ValueError, "wrong model"):
                Provider(None, 10**8).exchange(REQUEST.replace(b"high", b"low"), "unused")
            transport.assert_not_called()

    def test_provider_failure_stops_retries(self):
        with tempfile.TemporaryDirectory() as folder:
            api = Provider(Path(folder) / "usage.jsonl", 10**8)
            local = build_opener(ProxyHandler({}))
            with endpoint(api, "unit-test") as env, patch("cp21_transport.NoRedirect") as redirect:
                # Replace the upstream transport only. The harness side uses loopback.
                with patch("cp21_transport.urllib.request.build_opener") as opener:
                    opener.return_value.open.side_effect = TimeoutError("upstream timed out")
                    for _ in range(3):
                        request = Request(env["OPENAI_BASE_URL"] + "/chat/completions", REQUEST, {
                            "Authorization": "Bearer " + env["OPENAI_API_KEY"]})
                        with self.assertRaises(HTTPError) as exc:
                            local.open(request, timeout=5)
                        self.assertEqual(exc.exception.code, 503)
                    opener.return_value.open.assert_called_once()
                    redirect.assert_called_once()
            self.assertTrue(json.loads(api.path.read_text())["cost_unknown"])
            self.assertNotIn("unit-test", api.path.read_text())


class WireTests(TestCase):
    def test_full_exchange_and_new_turn(self):
        body = json.loads(REQUEST)
        schema = {"type": "object", "properties": {"query": {"type": "string"}}, "required": []}
        body["tools"] = [dict(type="function", function=dict(
            name="files__list", description="Read files", parameters=schema))]
        calls = [dict(type="function_call", name="files__list", call_id="c" + str(i),
                      arguments="{}") for i in range(2)]
        reasoning = dict(type="reasoning", encrypted_content="test-only")
        text = dict(type="message", role="assistant", content=[dict(type="output_text", text="Done")])
        with tempfile.TemporaryDirectory() as folder, patch("cp21_transport.urllib.request.build_opener") as op:
            path = Path(folder) / "usage.jsonl"
            p = Provider(path, 3_000_000)
            def exchange(items):
                from io import BytesIO
                response = BytesIO(json.dumps(dict(id="test", status="completed", model=MODEL,
                    service_tier="default", output=items, usage=dict(input_tokens=100, output_tokens=7,
                    input_tokens_details=dict(cached_tokens=30)))).encode())
                response.headers = {}
                op.return_value.open.return_value = response
                reply = p.exchange(json.dumps(body).encode(), "unit-only")
                sent = op.return_value.open.call_args[0][0]
                self.assertEqual(sent.full_url, "https://api.openai.com/v1/responses")
                return reply, json.loads(sent.data)

            reply, wire = exchange([reasoning, *calls])
            self.assertEqual(wire["tools"][0]["parameters"], schema)
            self.assertFalse(wire["tools"][0]["strict"])
            self.assertFalse(wire["store"])
            self.assertEqual((wire["input"], wire["model"], wire["reasoning"], wire["max_output_tokens"]),
                             (body["messages"], MODEL, {"effort":"high"}, MAX_OUTPUT))
            self.assertEqual(reply["usage"]["prompt_tokens_details"]["cached_tokens"], 30)
            body["messages"].append(reply["choices"][0]["message"])
            body["messages"].extend(dict(role="tool", tool_call_id=t["call_id"], content="result")
                                    for t in reversed(calls))
            with self.assertRaisesRegex(ValueError, "reordered"):
                exchange([text])
            body["messages"][-2:] = reversed(body["messages"][-2:])
            reply, followup = exchange([text])
            self.assertEqual(reply["choices"][0]["message"]["content"], "Done")
            self.assertEqual(followup["input"][2:5], [reasoning, *calls])
            self.assertEqual([r["call_id"] for r in followup["input"][5:]], ["c0", "c1"])
            body["messages"] = body["messages"][:2]
            _, fresh = exchange([text])
            self.assertEqual(fresh["input"], body["messages"])
            self.assertEqual(p.spent, 3 * (875 + 30 + 350))
            self.assertNotIn("test-only", path.read_text())
            self.assertNotIn("unit-only", path.read_text())

    def test_invalid_response_is_never_a_tool_call(self):
        from cp21_responses import Responses
        a = Responses()
        with self.assertRaisesRegex(ValueError, "incomplete"):
            a.reply(dict(status="incomplete"))
        with self.assertRaisesRegex(ValueError, "out-of-scope"):
            a.reply(dict(status="completed", output=[dict(type="web_search_call")]))

    def test_redacted_diagnostics(self):
        from io import BytesIO
        with tempfile.TemporaryDirectory() as folder, patch("cp21_transport.urllib.request.build_opener") as op:
            path = Path(folder) / "trial.jsonl"
            p = Provider(path, 3_000_000)
            err = dict(error=dict(message="reasoning_effort unit-only", param="reasoning_effort"))
            op.return_value.open.side_effect = HTTPError("endpoint", 400, "invalid", {},
                                                           BytesIO(json.dumps(err).encode()))
            with self.assertRaises(HTTPError):
                p.exchange(REQUEST, "unit-only")
            note = path.with_suffix(".error.json").read_text()
            self.assertNotIn("unit-only", note)
            self.assertEqual(json.loads(note)["param"], "reasoning_effort")
            self.assertEqual(p.count, 0)
            op.return_value.open.assert_called_once()


if __name__ == "__main__":
    main()
