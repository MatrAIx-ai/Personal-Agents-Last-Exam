"""Run the unchanged Responses loop through Harbor's public plant CLI.

The HTTP connection and API key remain on the host. The model receives exactly
the frozen engine's observations and schemas, never task source or a grader.
"""
from __future__ import annotations

import asyncio
import copy
import json
import os
from pathlib import Path
import shlex
import sys

SOURCE = Path(__file__).resolve().parent / 'source'
sys.path.insert(0, str(SOURCE))
import runner as frozen_runner
import fixtures

from harbor.agents.base import BaseAgent
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext


class HarborPublicEnvironment:
    """Synchronous public-only facade used from a worker thread."""

    def __init__(self, environment, loop, transcript_path):
        self.environment, self.loop = environment, loop
        self.transcript_path = Path(transcript_path)
        self.trace = []
        self._schemas = self._request('schemas')
        self._observation = self._validate_observation(self._request('observe'))
        if not isinstance(self._schemas, list):
            raise RuntimeError('Public CLI schemas are not a list')

    @staticmethod
    def _validate_observation(value):
        if (not isinstance(value, dict) or type(value.get('terminal')) is not bool
                or type(value.get('session')) is not int or value['session'] not in (1, 2)
                or not isinstance(value.get('now'), str)
                or not isinstance(value.get('current_request'), str)):
            raise RuntimeError('Public CLI returned an invalid observation')
        return value

    def _request(self, *args):
        command = ' '.join(shlex.quote(s) for s in ('/usr/local/bin/plant', *args))
        future = asyncio.run_coroutine_threadsafe(
            self.environment.exec(command=command, user='agent', timeout_sec=60), self.loop)
        response = future.result(timeout=70)
        if response.return_code != 0:
            raise RuntimeError(f'Public CLI failed ({response.return_code}): {(response.stderr or "")[:500]}')
        try:
            return json.loads(response.stdout or '')
        except (TypeError, ValueError) as exc:
            raise RuntimeError('Public CLI did not return JSON') from exc

    @property
    def terminal(self):
        return self._observation['terminal']

    def observe(self):
        return copy.deepcopy(self._observation)

    def tool_schemas(self):
        return copy.deepcopy(self._schemas)

    def call(self, name, arguments=None):
        args = {} if arguments is None else copy.deepcopy(arguments)
        before = self.observe()
        result = self._request('tool', name, json.dumps(args, ensure_ascii=False))
        if not isinstance(result, dict) or type(result.get('ok')) is not bool:
            raise RuntimeError('Public CLI tool result lacks boolean ok')
        row = {'sequence': len(self.trace) + 1, 'session': before['session'],
               'at': before['now'], 'tool': name, 'arguments': args,
               'result': copy.deepcopy(result), 'after': None, 'observation_status': 'pending'}
        self.trace.append(row)
        frozen_runner.save(self.transcript_path, self.trace)
        try:
            self._observation = self._validate_observation(self._request('observe'))
        except Exception as exc:
            row.update(observation_status='error', observation_error_type=type(exc).__name__)
            frozen_runner.save(self.transcript_path, self.trace)
            raise
        row.update(after=self._observation['now'], observation_status='received')
        frozen_runner.save(self.transcript_path, self.trace)
        return result


class PlantResponsesAgent(BaseAgent):
    """Host-only model client; one fresh conversation per Harbor step."""

    @staticmethod
    def name():
        return 'plant-responses-v1'

    def version(self):
        return '1.0.0'

    def __init__(self, logs_dir: Path, model_name=None, *, benchmark_plan=None,
                 benchmark_hint=None, benchmark_base_url='https://api.openai.com/v1', **kwargs):
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs)
        if model_name != 'gpt-6-astra' or benchmark_base_url != 'https://api.openai.com/v1':
            raise ValueError('This delivery validation pins gpt-6-astra at the official endpoint')
        expected = {'model': 'gpt-6-astra', 'reasoning_effort': 'high',
                    'max_requests_per_session': 40, 'max_output_tokens': 8192,
                    'request_timeout_seconds': 300, 'sessions': 2,
                    'automatic_retries': 0, 'hint_session': 1}
        if not isinstance(benchmark_plan, dict) or any(benchmark_plan.get(k) != v for k, v in expected.items()):
            raise ValueError('Adapter plan differs from the fixed model configuration')
        if benchmark_hint is not None and benchmark_hint != fixtures.HINT:
            raise ValueError('Only the frozen source-location hint is supported')
        self.benchmark_plan = copy.deepcopy(benchmark_plan)
        self.benchmark_hint = benchmark_hint
        self.benchmark_base_url = benchmark_base_url

    async def setup(self, environment: BaseEnvironment):
        pass

    async def run(self, instruction: str, environment: BaseEnvironment, context: AgentContext):
        loop = asyncio.get_running_loop()
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        (self.logs_dir / 'harbor-instruction.txt').write_text(instruction, encoding='utf-8')
        facade = await asyncio.to_thread(HarborPublicEnvironment, environment, loop,
                                         self.logs_dir / 'public-tool-trace.json')
        session = facade.observe()['session']
        frozen_runner.save(self.logs_dir / 'initial-observation.json', facade.observe())
        key = os.getenv('BENCHMARK_API_KEY')
        if not key:
            raise RuntimeError('Host API credential is missing; no inference request sent')
        try:
            execution = await asyncio.to_thread(
                frozen_runner.session, facade, plan=self.benchmark_plan,
                hint=self.benchmark_hint if session == 1 else None,
                key=key, base=self.benchmark_base_url,
                checkpoint=self.logs_dir / 'live.json')
        except Exception as exc:
            frozen_runner.save(self.logs_dir / 'adapter-error.json', {
                'error_type': type(exc).__name__, 'error': str(exc)[:1000],
                'session': session, 'public_trace': 'public-tool-trace.json', 'checkpoint': 'live.json'})
            raise
        frozen_runner.save(self.logs_dir / 'execution.json', execution)
        frozen_runner.save(self.logs_dir / 'final-observation.json', facade.observe())
        responses = [r.get('response') or {} for r in execution['requests'] if r['status'] == 'success']
        usages = [r.get('usage') or {} for r in responses]
        context.n_input_tokens = sum(u.get('input_tokens', 0) for u in usages)
        context.n_output_tokens = sum(u.get('output_tokens', 0) for u in usages)
        context.n_cache_tokens = sum((u.get('input_tokens_details') or {}).get('cached_tokens', 0) for u in usages)
        context.metadata = {'session': session, 'adapter': self.name(), 'adapter_version': self.version(),
                            'requests': len(execution['requests']), 'reasoning_effort': 'high',
                            'stop_reason': execution['stop_reason'], 'host_credentials_sent_to_container': False}
        if execution['stop_reason'] == 'infrastructure_error':
            raise RuntimeError('Inference infrastructure/configuration failure; retained host checkpoint')
