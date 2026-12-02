"""Regression checks for the model-facing channel, run matrix and strict PALE thresholds."""
import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from harbor.models.agent.context import AgentContext
from packet_agent import PacketAgent, chat_session, public_tools
from study import MODEL, SOURCE, plan, read, task_hashes


class StudyTests(unittest.TestCase):
    def test_frozen_single_model_and_hint_placement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            plan(root, "a"*64)
            data = read(root/"freeze.json")
            self.assertEqual(data["model"], MODEL)
            self.assertEqual(data["new_arms"], ["hinted"])
            self.assertEqual(data["prepared"]["primary"], task_hashes(SOURCE))
            diff = lambda arm: [k for k,v in data["prepared"]["primary"].items()
                                if data["prepared"][arm][k] != v]
            self.assertEqual(diff("alternate"), ["context/user/script.json"])
            self.assertEqual(sorted(diff("hinted")), ["steps/after-meeting/instruction.md", "steps/morning/instruction.md"])
            for phase in ("morning", "after-meeting"):
                f = Path("steps")/phase/"instruction.md"
                self.assertEqual((root/"hinted"/SOURCE.name/f).read_text(),
                                 (SOURCE/f).read_text().rstrip()+"\n\n"+data["hint"]+"\n")
            with self.assertRaises(ValueError):
                plan(root, None)

    def test_public_text_on_tool_turns_and_final_answer(self):
        tools = public_tools([{"name":"mail.get","description":"Read","inputSchema":{"type":"object"}}])
        calls = [({"role":"assistant","content":"Checking now.","tool_calls":[
                  {"id":"1","function":{"name":"mail__get","arguments":'{"id":"m"}'}}]}, {}),
                 ({"role":"assistant","content":"The packet is ready."}, {})]
        complete = AsyncMock(side_effect=calls)
        packet = AsyncMock(return_value={"status":"ok"})
        messages, trace = [], []
        status = asyncio.run(chat_session(messages, tools, complete, packet, trace.append, 2))
        self.assertEqual(status, "finished")
        self.assertEqual([call.args[0] for call in packet.await_args_list], ["say","call","say"])
        self.assertEqual(messages[1]["role"], "tool")
        self.assertEqual(trace[-1]["content"], "The packet is ready.")

    def test_invalid_tool_request_returns_error_to_agent(self):
        msg = {"role":"assistant","tool_calls":[{"id":"1","function":{"name":"unavailable","arguments":"{}"}}]}
        packet, log = AsyncMock(), []
        status = asyncio.run(chat_session([], [], AsyncMock(return_value=(msg,{})), packet, log.append, 1))
        self.assertEqual(status,"turn_limit")
        packet.assert_not_awaited()
        self.assertEqual(json.loads(log[-1]["content"])["status"],"invalid_arguments")

    def test_native_agent_preserves_only_the_observed_dialogue_for_next_session(self):
        class Environment:
            async def exec(self, command, user):
                assert user == "node"
                if command == "packet status":
                    value = {"session":"test"}
                elif command == "packet tools":
                    value = []
                else:
                    assert command.startswith("packet say ")
                    value = {"delivered":True}
                return SimpleNamespace(return_code=0, stdout=json.dumps(value))
        msg = Mock()
        msg.model_dump.return_value = {"role":"assistant","content":"Ready."}
        usage = Mock()
        usage.model_dump.return_value = {"prompt_tokens":25,"completion_tokens":3}
        result = SimpleNamespace(choices=[SimpleNamespace(message=msg)],usage=usage,model="local-fixture")
        with tempfile.TemporaryDirectory() as temp:
            with patch("gateway_transport.acompletion", new=AsyncMock(return_value=result)) as provider, patch("litellm.completion_cost",return_value=0.0):
                profile = AgentContext()
                for instruction in ("Morning request.","Meeting reply arrived."):
                    agent = PacketAgent(logs_dir=Path(temp)/"agent", model_name="openai/local-fixture", max_turns=2)
                    asyncio.run(agent.run(instruction, Environment(), profile))
                prior = provider.await_args.kwargs["messages"]
                self.assertTrue(any(m.get("content")=="Morning request." for m in prior))
                self.assertEqual(profile.n_output_tokens,6)
                self.assertEqual(profile.n_input_tokens,50)


if __name__ == "__main__":
    unittest.main()
