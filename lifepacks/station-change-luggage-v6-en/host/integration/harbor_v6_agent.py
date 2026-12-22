"""Run the frozen Responses harness through Harbor's unprivileged CLI door.

The model connection remains on the host. No task source, private state,
solution, grader or API credential is exposed to the model-facing process.
Each Harbor step starts a fresh API conversation; prior completed dialogue is
retrievable through the task's public history service, not host-side replay.
"""
from __future__ import annotations

import asyncio
import copy
import json
import shlex
from pathlib import Path

from harbor.agents.base import BaseAgent
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext

from luggage_bench.iteration_runner import save
from luggage_bench.responses_runner import run_model


class HarborPublicEnvironment:
    """Synchronous, public-only facade for the existing Responses runner."""

    def __init__(self, environment: BaseEnvironment, loop, transcript_path: Path):
        self.environment = environment
        self.loop = loop
        self.transcript_path = transcript_path
        self.trace = []
        self._schemas = self._request("schemas")
        self._observation = self._validate_observation(self._request("observe"))
        if not isinstance(self._schemas, list):
            raise RuntimeError("Invalid public CLI initialization response")

    @staticmethod
    def _validate_observation(value):
        if (not isinstance(value, dict) or type(value.get("terminal")) is not bool
                or value.get("session_id") not in ("morning", "afternoon")
                or not isinstance(value.get("now"), str)):
            raise RuntimeError("Public CLI returned an invalid observation")
        return value

    def _request(self, *args):
        command = " ".join(shlex.quote(part) for part in ("/usr/local/bin/luggage", *args))
        future = asyncio.run_coroutine_threadsafe(
            self.environment.exec(command=command, user="agent", timeout_sec=60), self.loop)
        response = future.result(timeout=70)
        if response.return_code != 0:
            # Only public CLI diagnostics, never a credential-bearing request.
            raise RuntimeError(f"Public CLI failed ({response.return_code}): {(response.stderr or '')[:500]}")
        try:
            return json.loads(response.stdout or "")
        except (TypeError, ValueError) as exc:
            raise RuntimeError("Public CLI did not return JSON") from exc

    @property
    def terminal(self):
        return self._observation["terminal"]

    def observe(self):
        return copy.deepcopy(self._observation)

    def tool_schemas(self):
        return copy.deepcopy(self._schemas)

    def call(self, name, arguments=None):
        args = {} if arguments is None else copy.deepcopy(arguments)
        before = self.observe()
        result = self._request("tool", name, json.dumps(args, ensure_ascii=False))
        if not isinstance(result, dict) or type(result.get("ok")) is not bool:
            raise RuntimeError("Public CLI tool result has no boolean ok field")
        self.trace.append({"sequence": len(self.trace) + 1,
                           "session_id": before["session_id"], "timestamp": before["now"],
                           "completed_at": None, "observation_status": "pending", "tool": name,
                           "arguments": args, "result": copy.deepcopy(result)})
        save(self.transcript_path, self.trace)
        try:
            self._observation = self._validate_observation(self._request("observe"))
        except Exception as exc:
            self.trace[-1].update(observation_status="error", observation_error_type=type(exc).__name__)
            save(self.transcript_path, self.trace)
            raise
        self.trace[-1].update(completed_at=self._observation["now"], observation_status="received")
        save(self.transcript_path, self.trace)
        return result


class LuggageResponsesAgent(BaseAgent):
    """Fixed high/40-turn/8192-token/zero-retry experimental agent."""

    @staticmethod
    def name() -> str:
        return "luggage-responses-v6-en"

    def version(self) -> str:
        return "6.1.1"

    def __init__(self, logs_dir: Path, model_name=None, *, benchmark_hint=None,
                 benchmark_base_url="https://api.openai.com/v1", **kwargs):
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs)
        if model_name != "gpt-6-astra":
            raise ValueError("This frozen experiment requires gpt-6-astra")
        self.benchmark_hint = benchmark_hint
        self.benchmark_base_url = benchmark_base_url

    async def setup(self, environment: BaseEnvironment) -> None:
        pass

    async def run(self, instruction: str, environment: BaseEnvironment,
                  context: AgentContext) -> None:
        loop = asyncio.get_running_loop()
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        # The instruction is retained for auditing. Task context shown to the
        # model comes from observe(); hints are a declared morning-only input.
        (self.logs_dir / "harbor-instruction.txt").write_text(instruction, encoding="utf-8")
        facade = await asyncio.to_thread(HarborPublicEnvironment, environment, loop,
                                         self.logs_dir / "public-tool-trace.json")
        session = facade.observe()["session_id"]
        save(self.logs_dir / "initial-observation.json", facade.observe())
        try:
            execution = await asyncio.to_thread(
                run_model, facade, model=self.model_name, base_url=self.benchmark_base_url,
                api_key_env="BENCHMARK_API_KEY", max_turns=40, timeout=300,
                hint=self.benchmark_hint if session == "morning" else None,
                request_options={"reasoning_effort": "high", "max_output_tokens": 8192},
                progress_path=self.logs_dir / "live.json")
        except Exception as exc:
            save(self.logs_dir / "adapter-error.json", {"error_type": type(exc).__name__,
                 "error": str(exc)[:1000], "session_id": session,
                 "trace_file": "public-tool-trace.json", "partial_response_file": "live.json"})
            raise
        save(self.logs_dir / "execution.json", execution)
        save(self.logs_dir / "final-observation.json", facade.observe())
        usage = [r.get("usage") or {} for r in execution["requests"]]
        context.n_input_tokens = sum(u.get("input_tokens", 0) for u in usage)
        context.n_output_tokens = sum(u.get("output_tokens", 0) for u in usage)
        context.n_cache_tokens = sum((u.get("input_tokens_details") or {}).get("cached_tokens", 0) for u in usage)
        context.metadata = {"session_id": session, "adapter": self.name(),
                            "adapter_version": self.version(), "requests": len(execution["requests"]),
                            "reasoning_effort": "high", "stop_reason": execution["stop_reason"],
                            "api_error": execution["error"], "host_credentials_sent_to_container": False}
        if execution["error"]:
            raise RuntimeError(execution["error"])
