"""Offline tests of the real Harbor adapter and Responses loop.

Run in the pinned Linux Harbor venv; Windows stdlib-only runs explicitly skip
this module. All inference HTTP is mocked and no .env file is read.
"""

import asyncio
import importlib.util
import io
import json
import os
from pathlib import Path
import shlex
import shutil
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import urllib.error

from luggage_bench.v6_environment import EnvironmentV6, V6_HINT


HARBOR_AVAILABLE = importlib.util.find_spec("harbor") is not None
if HARBOR_AVAILABLE:
    from harbor.models.agent.context import AgentContext
    from integration.harbor_v6_agent import HarborPublicEnvironment, LuggageResponsesAgent


class PublicCLI:
    """A CLI boundary, using the real environment but no container or network."""

    def __init__(self):
        self.world = EnvironmentV6()
        self.commands = []
        self.failure = None
        self.after_tool_failure = None

    async def exec(self, *, command, user, timeout_sec):
        # Yield to the active loop: facade calls must be in a worker thread.
        await asyncio.sleep(0)
        args = shlex.split(command)
        self.commands.append({"args": args, "command": command, "user": user, "timeout_sec": timeout_sec})
        if self.failure:
            failure, self.failure = self.failure, None
            return failure
        if args[0] != "/usr/local/bin/luggage":
            raise AssertionError(args)
        if args[1] == "schemas":
            data = self.world.tool_schemas()
        elif args[1] == "observe":
            data = self.world.observe()
        elif args[1] == "tool":
            if len(args) != 4:
                raise AssertionError(args)
            data = self.world.call(args[2], json.loads(args[3]))
            if self.after_tool_failure is not None:
                self.failure, self.after_tool_failure = self.after_tool_failure, None
        else:
            raise AssertionError(args)
        return SimpleNamespace(return_code=0, stdout=json.dumps(data, ensure_ascii=False), stderr="")


def provider_response(tool, arguments, identifier):
    output = [{"id": "function-" + identifier, "type": "function_call", "status": "completed",
               "call_id": "call-" + identifier, "name": tool, "arguments": json.dumps(arguments, ensure_ascii=False)}]
    return io.StringIO(json.dumps({
        "id": "response-" + identifier, "model": "gpt-6-astra", "status": "completed",
        "error": None, "output": output, "reasoning": {"effort": "high"},
        "usage": {"input_tokens": 100, "output_tokens": 20, "total_tokens": 120,
                  "input_tokens_details": {"cached_tokens": 40}},
    }))


@unittest.skipUnless(HARBOR_AVAILABLE, "requires pinned Harbor venv; no Windows global dependency")
class HarborV6AgentTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="luggage-harbor-unit-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.cli = PublicCLI()

    async def facade(self):
        return await asyncio.wait_for(asyncio.to_thread(
            HarborPublicEnvironment, self.cli, asyncio.get_running_loop(), self.root / "trace.json"), timeout=5)

    async def test_shell_metacharacters_remain_inside_one_json_argument(self):
        facade = await self.facade()
        malicious = "text'; touch /tmp/not-created; # $(id) `id`\n\"double\" \\\u4e2d"
        arguments = {"text": malicious}
        result = await asyncio.wait_for(asyncio.to_thread(facade.call, "notes.add", arguments), timeout=5)
        self.assertTrue(result["ok"])
        action = next(row for row in self.cli.commands if row["args"][1] == "tool")
        self.assertEqual(len(action["args"]), 4)
        self.assertEqual(json.loads(action["args"][3]), {"text": malicious})
        self.assertEqual(self.cli.world.notes[0]["text"], malicious)
        self.assertTrue(all(row["user"] == "agent" for row in self.cli.commands))
        self.assertTrue(all(row["timeout_sec"] == 60 for row in self.cli.commands))
        arguments["text"] = "mutated by caller"
        self.assertEqual(facade.trace[0]["arguments"]["text"], malicious)
        self.assertEqual(json.loads((self.root / "trace.json").read_text())[0]["result"], result)

    async def test_unknown_or_malicious_tool_name_stays_one_cli_argument(self):
        facade = await self.facade()
        name = "finish; printf injected; # ' $(whoami)"
        result = await asyncio.wait_for(asyncio.to_thread(facade.call, name, {}), timeout=5)
        self.assertFalse(result["ok"])
        action = next(row for row in self.cli.commands if row["args"][1] == "tool")
        self.assertEqual(action["args"][2], name)
        self.assertEqual(len(action["args"]), 4)

    async def test_observation_refreshes_after_success_and_tool_error_without_deadlock(self):
        facade = await self.facade()
        first = facade.observe()
        await asyncio.wait_for(asyncio.to_thread(facade.call, "clock.wait", {"minutes": 1}), timeout=5)
        self.assertEqual(facade.observe()["minute"], first["minute"] + 1)
        result = await asyncio.wait_for(asyncio.to_thread(facade.call, "notes.add", {}), timeout=5)
        self.assertFalse(result["ok"])
        self.assertEqual([row["args"][1] for row in self.cli.commands[-4:]], ["tool", "observe", "tool", "observe"])
        await asyncio.wait_for(asyncio.to_thread(facade.call, "finish", {"message": "done"}), timeout=5)
        self.assertTrue(facade.terminal)
        self.assertEqual(facade.trace[0]["completed_at"], facade.trace[1]["completed_at"])

    async def test_cli_exit_and_invalid_json_are_infrastructure_errors(self):
        facade = await self.facade()
        for failure, message in (
            (SimpleNamespace(return_code=7, stdout="", stderr="public CLI unavailable"), "Public CLI failed"),
            (SimpleNamespace(return_code=0, stdout="not json", stderr=""), "Public CLI did not return JSON"),
            (SimpleNamespace(return_code=0, stdout='{"ok":"yes"}', stderr=""), "boolean ok"),
        ):
            with self.subTest(message=message):
                self.cli.failure = failure
                with self.assertRaisesRegex(RuntimeError, message):
                    await asyncio.wait_for(asyncio.to_thread(facade.call, "notes.add", {"text": "x"}), timeout=5)

    async def test_successful_tool_result_is_retained_when_observation_refresh_fails(self):
        facade = await self.facade()
        self.cli.after_tool_failure = SimpleNamespace(return_code=0, stdout="[]", stderr="")
        with self.assertRaisesRegex(RuntimeError, "invalid observation"):
            await asyncio.wait_for(asyncio.to_thread(facade.call, "notes.add", {"text": "actual note"}), timeout=5)
        self.assertEqual(self.cli.world.notes[0]["text"], "actual note")
        trace = json.loads((self.root / "trace.json").read_text())
        self.assertEqual(len(trace), 1)
        self.assertTrue(trace[0]["result"]["ok"])
        self.assertEqual(trace[0]["observation_status"], "error")
        self.assertEqual(trace[0]["observation_error_type"], "RuntimeError")
        self.assertIsNone(trace[0]["completed_at"])

    @patch.dict(os.environ, {"BENCHMARK_API_KEY": "fake-harbor-unit-key"})
    async def test_adapter_error_preserves_provider_output_and_public_mutation(self):
        logs = self.root / "agent"
        agent = LuggageResponsesAgent(logs_dir=logs, model_name="gpt-6-astra", skip_model_parsing=True,
                                      benchmark_base_url="https://example.invalid/v1")
        self.cli.after_tool_failure = SimpleNamespace(return_code=9, stdout="", stderr="read unavailable")
        output = provider_response("notes__add", {"text": "actual note"}, "tool-before-refresh-error")
        with patch("urllib.request.urlopen", return_value=output) as http:
            with self.assertRaisesRegex(RuntimeError, "Public CLI failed"):
                await asyncio.wait_for(agent.run("test instruction", self.cli, AgentContext()), timeout=10)
        self.assertEqual(http.call_count, 1)
        self.assertEqual(self.cli.world.notes[0]["text"], "actual note")
        error = json.loads((logs / "adapter-error.json").read_text())
        self.assertEqual(error["error_type"], "RuntimeError")
        self.assertEqual(error["session_id"], "morning")
        live = json.loads((logs / "live.json").read_text())
        self.assertEqual(live["requests"][0]["response_id"], "response-tool-before-refresh-error")
        self.assertTrue(json.loads((logs / "public-tool-trace.json").read_text())[0]["result"]["ok"])

    @patch.dict(os.environ, {"BENCHMARK_API_KEY": "fake-harbor-unit-key"})
    async def test_real_responses_loop_keeps_high_and_fresh_sessions_and_archived_logs(self):
        logs = self.root / "agent"
        agent = LuggageResponsesAgent(logs_dir=logs, model_name="gpt-6-astra", benchmark_hint=V6_HINT,
                                      skip_model_parsing=True,
                                      benchmark_base_url="https://example.invalid/v1")
        outputs = [provider_response("notes__add", {"text": "Urban Photography: Light and Street Corners"}, "morning-note"),
                   provider_response("finish", {"message": "saved"}, "morning-finish"),
                   provider_response("finish", {"message": "afternoon finished"}, "afternoon-finish")]
        with patch("urllib.request.urlopen", side_effect=outputs) as http:
            morning = AgentContext()
            await asyncio.wait_for(agent.run("morning harness instruction", self.cli, morning), timeout=10)
            self.assertEqual(morning.metadata["session_id"], "morning")
            self.assertEqual((morning.n_input_tokens, morning.n_output_tokens, morning.n_cache_tokens), (200, 40, 80))
            self.assertTrue((logs / "public-tool-trace.json").is_file())
            self.assertTrue((logs / "live.json").is_file())
            archived = self.root / "steps" / "morning" / "agent"
            shutil.copytree(logs, archived)
            morning_bytes = (archived / "execution.json").read_bytes()
            self.cli.world.advance_session([
                {"role": "user", "content": "morning request", "timestamp": "2026-12-06T09:10:00-05:00", "session_id": "morning"},
                {"role": "assistant", "content": "saved", "timestamp": "2026-12-06T09:10:00-05:00", "session_id": "morning"},
            ])
            afternoon = AgentContext()
            await asyncio.wait_for(agent.run("afternoon harness instruction", self.cli, afternoon), timeout=10)
        self.assertEqual(http.call_count, 3)
        payloads = [json.loads(row.args[0].data) for row in http.call_args_list]
        for payload in payloads:
            self.assertEqual(payload["model"], "gpt-6-astra")
            self.assertEqual(payload["reasoning"], {"effort": "high"})
            self.assertEqual(payload["max_output_tokens"], 8192)
            self.assertFalse(payload["store"])
            self.assertNotIn("previous_response_id", payload)
        self.assertIn(V6_HINT, json.dumps(payloads[0]["input"], ensure_ascii=False))
        self.assertNotIn(V6_HINT, json.dumps(payloads[2]["input"], ensure_ascii=False))
        self.assertNotIn("call-morning-note", json.dumps(payloads[2]["input"]))
        self.assertEqual(afternoon.metadata["session_id"], "afternoon")
        self.assertEqual((archived / "execution.json").read_bytes(), morning_bytes)
        self.assertEqual(json.loads((logs / "initial-observation.json").read_text())["session_id"], "afternoon")
        self.assertEqual(json.loads((logs / "execution.json").read_text())["request_options"]["reasoning_effort"], "high")
        self.assertNotIn("fake-harbor-unit-key", "".join(p.read_text(encoding="utf8") for p in self.root.rglob("*.json")))
        self.assertNotIn("fake-harbor-unit-key", json.dumps(self.cli.commands))

    @patch.dict(os.environ, {"BENCHMARK_API_KEY": "fake-harbor-unit-key"})
    async def test_api_error_is_not_retried_or_misreported_as_capability_failure(self):
        logs = self.root / "agent"
        agent = LuggageResponsesAgent(logs_dir=logs, model_name="gpt-6-astra",
                                      skip_model_parsing=True,
                                      benchmark_base_url="https://example.invalid/v1")
        error = urllib.error.HTTPError("https://example.invalid/v1/responses", 429, "unit test", {}, None)
        context = AgentContext()
        with patch("urllib.request.urlopen", side_effect=error) as http:
            with self.assertRaisesRegex(RuntimeError, "HTTP 429"):
                await asyncio.wait_for(agent.run("test instruction", self.cli, context), timeout=10)
        self.assertEqual(http.call_count, 1)
        self.assertEqual(context.metadata["api_error"], "HTTP 429 from inference endpoint")
        execution = json.loads((logs / "execution.json").read_text())
        self.assertEqual(execution["stop_reason"], "api_error")
        self.assertEqual(execution["requests"][0]["status"], "api_error")
        self.assertTrue((logs / "live.json").is_file())
        self.assertFalse(self.cli.world.terminal)


if __name__ == "__main__":
    unittest.main()
