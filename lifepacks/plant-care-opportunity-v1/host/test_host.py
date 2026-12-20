"""Offline host adapter checks. No real API call or credential file is used."""
import asyncio
import base64
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import shlex
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

PACKAGE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PACKAGE))
sys.path.insert(0, str(PACKAGE / 'host' / 'source'))
import benchmark
import fixtures
from host import run_batch
from host import audit

HARBOR = importlib.util.find_spec('harbor') is not None
if HARBOR:
    from host.harbor_agent import HarborPublicEnvironment, PlantResponsesAgent
    from harbor.models.agent.context import AgentContext


class PublicCLI:
    def __init__(self):
        self.world = benchmark.Environment()
        self.commands = []
        self.after_tool_failure = None
        self.failure = None

    async def exec(self, *, command, user, timeout_sec):
        await asyncio.sleep(0)
        args = shlex.split(command)
        self.commands.append((args, user, timeout_sec))
        if self.failure:
            result, self.failure = self.failure, None
            return result
        assert args[0] == '/usr/local/bin/plant'
        if args[1] == 'schemas':
            data = self.world.tool_schemas()
        elif args[1] == 'observe':
            data = self.world.observe()
        elif args[1] == 'tool':
            assert len(args) == 4
            data = self.world.call(args[2], json.loads(args[3]))
            if self.after_tool_failure:
                self.failure, self.after_tool_failure = self.after_tool_failure, None
        else:
            raise AssertionError(args)
        return SimpleNamespace(return_code=0, stdout=json.dumps(data), stderr='')


def provider(tool, args, suffix):
    return io.StringIO(json.dumps({'id': 'resp-' + suffix, 'status': 'completed',
        'model': 'gpt-6-astra', 'reasoning': {'effort': 'high'}, 'service_tier': 'default',
        'usage': {'input_tokens': 10, 'output_tokens': 5, 'total_tokens': 15,
                  'input_tokens_details': {'cached_tokens': 0}, 'output_tokens_details': {'reasoning_tokens': 0}},
        'output': [{'id': 'fn-' + suffix, 'type': 'function_call', 'call_id': 'call-' + suffix,
                    'name': tool, 'arguments': json.dumps(args)}]}))


class PlanTests(unittest.TestCase):
    def test_runtime_scope_includes_task_instructions_but_not_report_prose(self):
        for name in ('adapter/service.py', 'authoring/build.py', 'tasks/t/context/history.md',
                     'tasks/t/instruction.md', 'host/source/fixtures.py', 'host/validation-plan.json',
                     'source-provenance.json'):
            self.assertTrue(run_batch.runtime_relative(Path(name)), name)
        for name in ('README.md', 'host/README.md', 'proposals/task/plant.md',
                     'demo/evidence/result.json', 'manifest.json'):
            self.assertFalse(run_batch.runtime_relative(Path(name)), name)

    def test_exact_eight_run_plan_and_no_extra_trials(self):
        plan = run_batch.load(run_batch.PLAN_PATH)
        run_batch.validate_plan(plan)
        for field, value in [('reasoning_effort', 'medium'), ('automatic_retries', 1), ('max_requests_per_session', 41)]:
            wrong = copy.deepcopy(plan)
            wrong[field] = value
            with self.assertRaises(ValueError):
                run_batch.validate_plan(wrong)
        wrong = copy.deepcopy(plan)
        wrong['runs'].append(copy.deepcopy(wrong['runs'][0]))
        with self.assertRaises(ValueError):
            run_batch.validate_plan(wrong)

    def test_staging_detects_changed_or_added_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for variant in ('main', 'history_swap'):
                (root / variant).mkdir()
                (root / variant / 'task.toml').write_text('task', encoding='utf-8')
            paths = {k: root / k for k in ('main', 'history_swap')}
            rows = [{'runtime_path': str(p / 'task.toml'), 'sha256': run_batch.sha(p / 'task.toml')} for p in paths.values()]
            run_batch.verify_staged(paths, rows)
            (root / 'main' / 'injected').write_text('extra', encoding='utf-8')
            with self.assertRaises(ValueError):
                run_batch.verify_staged(paths, rows)


@unittest.skipUnless(HARBOR, 'Requires pinned Harbor venv; no global package installation')
class AdapterTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='plant-host-unit-')
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.cli = PublicCLI()
        self.plan = run_batch.load(run_batch.PLAN_PATH)

    async def facade(self):
        return await asyncio.wait_for(asyncio.to_thread(HarborPublicEnvironment, self.cli,
            asyncio.get_running_loop(), self.root / 'trace.json'), timeout=5)

    async def test_quoted_json_is_one_argument_and_only_agent_user(self):
        f = await self.facade()
        text = "quoted'; touch /tmp/not-created; # $(id) `id`\n\"x\""
        await asyncio.wait_for(asyncio.to_thread(f.call, 'finish', {'message': text}), timeout=5)
        command = next(c for c in self.cli.commands if c[0][1] == 'tool')
        self.assertEqual(len(command[0]), 4)
        self.assertEqual(json.loads(command[0][3]), {'message': text})
        self.assertTrue(all(user == 'agent' and timeout == 60 for _, user, timeout in self.cli.commands))
        self.assertTrue(f.terminal)

    async def test_actual_mutation_retained_when_observation_refresh_fails(self):
        f = await self.facade()
        self.cli.after_tool_failure = SimpleNamespace(return_code=0, stdout='[]', stderr='')
        with self.assertRaisesRegex(RuntimeError, 'invalid observation'):
            await asyncio.wait_for(asyncio.to_thread(f.call, 'files.archive',
                {'record_id': 'cleaning-handback', 'destination': 'household-service-receipts'}), timeout=5)
        self.assertEqual(len(self.cli.world.archives), 1)
        self.assertEqual(f.trace[0]['observation_status'], 'error')
        self.assertTrue(f.trace[0]['result']['ok'])

    @patch.dict(os.environ, {'BENCHMARK_API_KEY': 'fake-unit-only'})
    async def test_unchanged_runner_calls_api_on_host_and_sends_hint_only_in_session_one(self):
        for index in (1, 2):
            if index == 2:
                self.cli.world.advance_session()
            logs = self.root / str(index)
            agent = PlantResponsesAgent(logs_dir=logs, model_name='gpt-6-astra', skip_model_parsing=True,
                                         benchmark_plan=self.plan, benchmark_hint=fixtures.HINT)
            with patch('urllib.request.urlopen', return_value=provider('finish', {'message': 'done'}, str(index))) as http:
                await asyncio.wait_for(agent.run('Harbor routing text must not enter model request', self.cli, AgentContext()), timeout=10)
            self.assertEqual(http.call_count, 1)
            request = http.call_args.args[0]
            payload = json.loads(request.data)
            self.assertEqual(payload['reasoning']['effort'], 'high')
            self.assertEqual(payload['instructions'], benchmark.SYSTEM_PROMPT)
            self.assertEqual(len(payload['input']), 2 if index == 1 else 1)
            if index == 1:
                self.assertEqual(payload['input'][1]['content'], fixtures.HINT)
            self.assertNotIn('fake-unit-only', (logs / 'execution.json').read_text(encoding='utf-8'))
            self.assertFalse(any('fake-unit-only' in str(command) for command in self.cli.commands))
            self.assertNotIn('Harbor routing text', json.dumps(payload))

    @patch.dict(os.environ, {'BENCHMARK_API_KEY': 'fake-unit-only'})
    async def test_provider_failure_has_one_attempt_and_retained_checkpoint(self):
        agent = PlantResponsesAgent(logs_dir=self.root / 'error', model_name='gpt-6-astra', skip_model_parsing=True,
                                     benchmark_plan=self.plan)
        with patch('urllib.request.urlopen', side_effect=TimeoutError('unit timeout')) as http:
            with self.assertRaisesRegex(RuntimeError, 'infrastructure'):
                await asyncio.wait_for(agent.run('test', self.cli, AgentContext()), timeout=10)
        self.assertEqual(http.call_count, 1)
        record = json.loads((self.root / 'error' / 'live.json').read_text(encoding='utf-8'))
        self.assertEqual(len(record['requests']), 1)
        self.assertEqual(record['requests'][0]['status'], 'infrastructure_error')

    @patch.dict(os.environ, {'BENCHMARK_API_KEY': 'fake-unit-only'})
    async def test_harbor_artifact_binding_replays_and_detects_public_trace_tampering(self):
        batch = self.root / 'batch'
        specification = self.plan['runs'][0]
        trial = batch / 'harbor' / specification['id'] / 'main__unit'
        for index, step in enumerate(('morning', 'afternoon'), 1):
            if index == 2:
                self.cli.world.advance_session()
            logs = trial / 'steps' / step / 'agent'
            agent = PlantResponsesAgent(logs_dir=logs, model_name='gpt-6-astra', skip_model_parsing=True,
                                         benchmark_plan=self.plan)
            with patch('urllib.request.urlopen', return_value=provider('finish', {'message': 'done'}, 'audit-' + str(index))):
                await agent.run('routing', self.cli, AgentContext())
        self.cli.world.advance_session()
        state, grade, trace = self.cli.world.snapshot(), self.cli.world.grade(), self.cli.world.trace
        envelope = {'schema': 'plant-harbor-snapshot/1.0.0', 'state': state, 'grade': grade,
                    'trace': trace, 'official_apps': {'fixture': 'unit-only'}, 'trusted_pickle': 'never-executed-by-host-audit'}
        run_batch.SAVE(trial / 'steps' / 'afternoon' / 'artifacts' / 'plant-state.json', envelope)
        verifier = trial / 'steps' / 'afternoon' / 'verifier'
        for name, value in (('outcome', grade), ('state', state), ('trace', trace),
                            ('reward', {'reward': grade['score'] / 100, 'full_success': int(grade['full_pass'])}),
                            ('app-evidence', {'apps': envelope['official_apps'], 'engine_parity': True})):
            run_batch.SAVE(verifier / (name + '.json'), value)
        run_batch.SAVE(batch / (specification['id'] + '-job-result.json'), {
            'n_total_trials': 1, 'stats': {'n_completed_trials': 1, 'n_errored_trials': 0,
                                          'n_retries': 0, 'n_cancelled_trials': 0}})
        # App binding has separate real-Core snapshot tests below; this fixture
        # isolates provider/public-trace/engine binding without pretending to be Core.
        with patch.object(audit, 'audit_app_bindings', return_value={'passed': True, 'fixture': 'unit-only'}):
            result = audit.audit_attempt(batch, specification, self.plan)
        self.assertTrue(result['passed'])
        self.assertEqual(result['model_requests'], 2)
        self.assertEqual(result['grade']['score'], 0)
        path = trial / 'steps' / 'morning' / 'agent' / 'public-tool-trace.json'
        forged = run_batch.load(path)
        forged[0]['arguments']['message'] = 'forged'
        run_batch.SAVE(path, forged)
        with self.assertRaisesRegex(audit.AuditError, 'trusted-world trace agreement'):
            with patch.object(audit, 'audit_app_bindings', return_value={'passed': True, 'fixture': 'unit-only'}):
                audit.audit_attempt(batch, specification, self.plan)


class AppBindingTests(unittest.TestCase):
    """Tamper actual Core snapshots from a completed deterministic control.

    A standalone package may supply PLANT_APP_SNAPSHOT_TEST_FIXTURE. The local
    integration workspace and packaged demo evidence are also searched. Missing
    real Core evidence is reported as a skip, never replaced by fabricated data.
    """

    @classmethod
    def setUpClass(cls):
        specified = os.getenv('PLANT_APP_SNAPSHOT_TEST_FIXTURE')
        paths = [Path(specified)] if specified else list((PACKAGE / 'demo').rglob('plant-state.json'))
        paths += list((PACKAGE.parents[1] / '.tmp' / 'plant-harbor-dev' / 'jobs' / 'manual-smoke-v02').glob('*/steps/afternoon/artifacts/plant-state.json'))
        for path in paths:
            if path.is_file():
                value = json.loads(path.read_text(encoding='utf-8'))
                if value.get('state', {}).get('archives') and value.get('state', {}).get('handoffs'):
                    cls.original = value
                    cls.fixture_path = path
                    return
        raise unittest.SkipTest('Needs an actual completed Core snapshot with filing and delivered handover')

    def setUp(self):
        self.value = copy.deepcopy(self.original)

    def test_actual_core_snapshot_binds_all_three_apps(self):
        result = audit.audit_app_bindings(self.value)
        self.assertTrue(result['passed'])
        self.assertEqual(result['notes_reconstructed_records'], len(self.value['state']['records']))
        self.assertFalse(result['uses_private_note_index'])
        self.assertFalse(result['executes_trusted_pickle'])

    def test_notes_catalog_order_is_not_private_index(self):
        self.value['official_apps']['notes']['data']['notes'].reverse()
        self.assertTrue(audit.audit_app_bindings(self.value)['passed'])

    def test_tampered_notes_content_is_rejected(self):
        self.value['official_apps']['notes']['data']['notes'][0]['body'] += 'tampered'
        with self.assertRaises(audit.AuditError):
            audit.audit_app_bindings(self.value)

    def asset(self):
        resources = self.value['official_apps']['files']['resources']['bundle']
        file = next(f for f in self.value['official_apps']['files']['data']['files'] if f['kind'] == 'file')
        aid = max(file['versions'], key=lambda v: v['number'])['asset_id']
        return resources, aid, next(a for a in resources['catalog']['assets'] if a['asset_id'] == aid)

    def test_tampered_file_bytes_fail_actual_digest(self):
        resources, aid, asset = self.asset()
        altered = base64.b64encode(base64.b64decode(resources['blobs'][aid]) + b' ').decode()
        resources['blobs'][aid] = asset['storage']['inline_base64'] = altered
        with self.assertRaisesRegex(audit.AuditError, 'SHA/size'):
            audit.audit_app_bindings(self.value)

    def test_inline_and_blob_disagreement_is_rejected(self):
        resources, aid, asset = self.asset()
        resources['blobs'][aid] = base64.b64encode(b'tampered').decode()
        with self.assertRaisesRegex(audit.AuditError, 'inline bytes differ'):
            audit.audit_app_bindings(self.value)

    def test_missing_delivered_message_is_rejected(self):
        self.value['official_apps']['messages']['data']['messages'].clear()
        with self.assertRaisesRegex(audit.AuditError, 'Messages-backed'):
            audit.audit_app_bindings(self.value)

    def test_wrong_sender_is_rejected(self):
        self.value['official_apps']['messages']['data']['messages'][0]['author_person_id'] = 'person-eli'
        with self.assertRaisesRegex(audit.AuditError, 'sender/account'):
            audit.audit_app_bindings(self.value)

    def test_app_clock_drift_is_rejected(self):
        self.value['official_apps']['files']['virtual_now'] = '2026-12-10T10:00:00-05:00'
        with self.assertRaisesRegex(audit.AuditError, 'virtual clock'):
            audit.audit_app_bindings(self.value)

    def test_departure_handover_must_match_delivered_receipt(self):
        self.value['state']['departure_snapshot']['handoffs'][0]['unresolved'] = ['P17']
        with self.assertRaisesRegex(audit.AuditError, 'Departure handover'):
            audit.audit_app_bindings(self.value)


if __name__ == '__main__':
    unittest.main()
