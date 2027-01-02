"""Regression checks for the model-facing channel, run matrix and strict PALE thresholds."""
import asyncio
import json
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from harbor.models.agent.context import AgentContext
from packet_agent import PacketAgent, chat_session, public_tools
from study import MODEL, SOURCE, SLOTS, plan, read, run, task_hashes, write
from verify_evidence import CONTROL_SCORES, CURRENT, validate_batch, verify_revision


class StudyTests(unittest.TestCase):
    def test_frozen_single_model_and_hint_placement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            plan(root)
            data = read(root/"freeze.json")
            self.assertEqual(data["model"], MODEL)
            self.assertEqual(data["slots"], {"unhinted-01":"primary", "unhinted-02":"primary",
                                                 "unhinted-03":"primary", "unhinted-04":"primary",
                                                 "unhinted-05":"primary", "hinted":"hinted"})
            self.assertNotIn("previous_unhinted_evidence_sha256", data)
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
                plan(root)

    def test_offline_revision_preserves_every_other_frozen_input(self):
        frozen = read(CURRENT / "freeze.json")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            plan(root)
            current = read(root / "freeze.json")
        revision = verify_revision(frozen, current)
        self.assertEqual(revision["path"], "tests/bridge-grade.cjs")
        self.assertNotEqual(revision["original_sha256"], revision["revised_sha256"])
        for path in [
            ("model",), ("hint",), ("budget", "max_turns"),
            ("tool_files", "packet_agent.py"), ("task_files", "tests/rubrics.yaml"),
            ("prepared", "primary", "tests/bridge-grade.cjs"),
            ("prepared", "hinted", "steps/morning/instruction.md"),
            ("prepared", "alternate", "context/user/script.json"),
        ]:
            changed = deepcopy(current)
            field = changed
            for key in path[:-1]:
                field = field[key]
            field[path[-1]] = "unexpected input"
            with self.subTest(path=path), self.assertRaises(AssertionError):
                verify_revision(frozen, changed)

    def test_frozen_slots_reject_drift_and_unearned_retries(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            plan(root)
            with self.assertRaisesRegex(ValueError, "infrastructure interruption"):
                run(root, "hinted", 2)
            data = read(root/"freeze.json")
            del data["slots"]["unhinted-05"]
            write(root/"freeze.json", data)
            with self.assertRaisesRegex(ValueError, "changed after the freeze"):
                run(root, "unhinted-01", 1)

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


class EvidenceTests(unittest.TestCase):
    """Only synthetic in-memory records are used in these threshold checks."""

    def setUp(self):
        self.freeze = {"hint": "Read the source."}
        state = {"initial_state_sha256": "start", "harbor_digest": "primary"}
        self.runs = {name: dict(state) for name in CONTROL_SCORES}
        for slot, arm in SLOTS.items():
            hinted = arm == "hinted"
            self.runs[slot+"-01"] = {
                **state, "model": MODEL, "history": "primary", "status": "scored",
                "kind": "approved-hint" if hinted else "unhinted",
                "fixed_hint": self.freeze["hint"] if hinted else None,
                "points": 100 if hinted else 49, "full_pass": hinted,
                "gates": {str(i): True for i in range(7)},
            }

    def status(self):
        return validate_batch(self.runs, self.freeze)["status"]

    def test_mean_is_strict_and_pass_rate_is_independent(self):
        self.assertEqual(self.status(), "thresholds_met")
        self.runs["unhinted-01-01"]["points"] = 54
        self.assertEqual(self.status(), "thresholds_missed")  # Mean exactly 50.
        for n in range(1, 6):
            self.runs[f"unhinted-{n:02d}-01"]["points"] = 20
        self.runs["unhinted-01-01"].update(points=100, full_pass=True)
        self.assertEqual(self.status(), "thresholds_missed")

    def test_fixed_hint_requires_each_gate_and_same_model(self):
        hinted = self.runs["hinted-01"]
        hinted["gates"]["3"] = False
        self.assertEqual(self.status(), "thresholds_missed")
        hinted["gates"]["3"] = True
        hinted["model"] = "other"
        with self.assertRaises(AssertionError):
            self.status()
        hinted["model"], hinted["fixed_hint"] = MODEL, None
        with self.assertRaises(AssertionError):
            self.status()

    def test_missing_trials_and_retry_policy(self):
        self.runs["unhinted-01-02"] = dict(self.runs["unhinted-01-01"])
        with self.assertRaises(AssertionError):
            self.status()
        self.runs["unhinted-01-01"]["status"] = "infrastructure_interruption"
        self.assertEqual(self.status(), "thresholds_met")
        self.runs.pop("unhinted-01-02")
        self.assertEqual(self.status(), "incomplete")
        self.runs.pop("hinted-01")
        self.assertEqual(self.status(), "incomplete")


if __name__ == "__main__":
    unittest.main()
