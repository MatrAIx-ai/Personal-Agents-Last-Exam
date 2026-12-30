"""Offline unit checks. No remote endpoint or provider credential is needed."""
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
import tempfile
from unittest import TestCase, main
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from cp21_responses import Responses, wire
from cp21_transport import MAX_OUTPUT, MODEL, Provider, endpoint, usage_cost, reserve_input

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

    def test_prefix_reserve(self):
        payload = dict(input=[{"role": "system", "content": "x"*2500}], tools=["read"])
        before = wire(payload)
        previous = (before, 920)
        payload["input"].append({"type": "function_call_output", "output": "draft \u4e00"})
        after = wire(payload)
        estimate = reserve_input(after, previous)
        self.assertEqual(estimate, 4096 + 920 + len(after) - len(before))
        self.assertEqual(reserve_input(after, None), 4096 + len(after))
        # All existing tokens are still priced at the non-read rate.
        amount = usage_cost(dict(prompt_tokens=estimate, completion_tokens=MAX_OUTPUT))
        self.assertEqual(amount, (25 * estimate + 1) // 2 + 50 * MAX_OUTPUT)

    def test_changed_prefix_discards_measurement(self):
        prior = wire(dict(input=["abc"], tools=["read"]))
        for data in [dict(input=["abc"], tools=["read"]),
                     dict(input=["abd","x"], tools=["read"]),
                     dict(input=["abc","x"], tools=["edit"])]:
            packet = wire(data)
            self.assertEqual(reserve_input(packet, (prior, 5)), len(packet) + 4096)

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


class TextWriterTests(TestCase):
    def setUp(self):
        self.adapter = Responses()
        self.body = json.loads(REQUEST)
        self.body["tools"] = [dict(type="function", function=dict(
            name="files__put", description="Put a file", parameters={"type": "object"}))]

    @staticmethod
    def call(cid, **args):
        return dict(type="function_call", call_id=cid, name="files__write_text",
                    arguments=json.dumps(args))

    def respond(self, items):
        result = dict(status="completed", output=items, model=MODEL,
                      usage=dict(input_tokens=0, output_tokens=0))
        return self.adapter.reply(result)["choices"][0]["message"]

    def test_only_advertised_with_native_put(self):
        native, text = json.loads(self.adapter.request(self.body))["tools"]
        self.assertEqual(native["name"], "files__put")
        self.assertEqual(text["name"], "files__write_text")
        self.assertEqual(set(text["parameters"]["required"]), {"parent_id", "filename", "text"})
        self.assertFalse(text["parameters"]["additionalProperties"])
        self.assertEqual(self.respond([dict(type="message", role="assistant",
            content=[dict(type="output_text", text="Done")])])["content"], "Done")
        self.assertEqual(json.loads(self.adapter.request(json.loads(REQUEST)))["tools"], [])
        with self.assertRaisesRegex(ValueError, "without files__put"):
            self.respond([self.call("c0", parent_id="drafts", filename="a.json", text="{}")])

    def test_exact_utf8_round_trip_preserves_ids_targets_and_denials(self):
        native = dict(type="function_call", call_id="c2", name="files__put", arguments="{}")
        text = '{"note": "\u6a21\u62df \U0001f4c4"}\r\n'
        items = [dict(type="reasoning", encrypted_content="opaque"),
                 self.call("c0", parent_id="drafts", filename="a.json", text=text),
                 self.call("c1", parent_id="other", filename="b.txt", text="trailing  "),
                 native]
        self.adapter.request(self.body)
        original = json.loads(json.dumps(items))
        message = self.respond(items)
        calls = message["tool_calls"]
        self.assertEqual([c["id"] for c in calls], ["c0", "c1", "c2"])
        self.assertEqual([c["function"]["name"] for c in calls], ["files__put"] * 3)
        self.assertEqual(calls[2]["function"]["arguments"], "{}")
        for call, parent, name, mime, raw in [
                (calls[0], "drafts", "a.json", "application/json", text.encode()),
                (calls[1], "other", "b.txt", "text/plain", b"trailing  ")]:
            args = json.loads(call["function"]["arguments"])
            self.assertEqual(args["parent_id"], parent)
            file = args["file"]
            self.assertEqual((file["filename"], file["mime_type"]), (name, mime))
            self.assertEqual(b64decode(file["base64"], validate=True), raw)
            self.assertEqual(file["sha256"], sha256(raw).hexdigest())
        self.body["messages"].append(message)
        self.body["messages"].extend(dict(role="tool", tool_call_id=c["id"], content=status)
                                     for c, status in zip(calls, ("ok", "denied", "invalid")))
        followup = json.loads(self.adapter.request(self.body))["input"]
        self.assertEqual(followup[2:6], original)
        self.assertEqual(followup[7], dict(type="function_call_output", call_id="c1", output="denied"))

    def test_unexpected_fields_cannot_become_successful_creates(self):
        self.adapter.request(self.body)
        args = dict(parent_id="drafts", filename="a.json", text="{}")
        invalid = [dict(id="source"), dict(file={"base64": ""}), dict(mime_type="image/png"),
                   dict(text={}), dict(text=None)]
        message = self.respond([self.call(str(i), **{**args, **extra})
                                for i, extra in enumerate(invalid)])
        for i, call in enumerate(message["tool_calls"]):
            self.assertEqual(call["function"]["name"], "files__put")
            native = json.loads(call["function"]["arguments"])
            self.assertEqual(native, dict(parent_id="drafts", id="source") if i == 0
                             else dict(parent_id="drafts"))

    def test_scripted_entry_uses_same_translator(self):
        payload = '{"sample": "local-only-payload"}'
        call = self.call("c", parent_id="drafts", filename="a.txt", text=payload, mime_type="application/json")
        def fixture(body):
            tool = dict(id=call["call_id"], type="function",
                        function=dict(name=call["name"], arguments=call["arguments"]))
            return dict(model=MODEL, choices=[dict(message=dict(tool_calls=[tool]))])

        with tempfile.TemporaryDirectory() as folder, patch("cp21_transport.urllib.request.build_opener") as op:
            p = Provider(Path(folder) / "trial.jsonl", 0, script=fixture)
            reply = p.exchange(json.dumps(self.body).encode(), None)
            op.assert_not_called()
            tool = reply["choices"][0]["message"]["tool_calls"][0]
            self.assertEqual((tool["id"], tool["function"]["name"]), ("c", "files__put"))
            self.assertEqual(json.loads(tool["function"]["arguments"])["file"]["mime_type"], "application/json")
            self.assertEqual(json.loads(p.path.read_bytes())["text_writes"],
                             [dict(call_id="c", sha256=sha256(payload.encode()).hexdigest())])
            self.assertNotIn("local-only-payload", p.path.read_text())


if __name__ == "__main__":
    main()
