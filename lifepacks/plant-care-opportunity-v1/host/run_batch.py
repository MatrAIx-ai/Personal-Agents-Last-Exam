"""Freeze and execute new model calls through pinned Harbor and public CLI.

Run this on Linux/WSL with the pinned Harbor environment. Credentials are read
only by the host and never enter the Docker task or serialized job config.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

PACKAGE = Path(__file__).resolve().parent.parent
WORKSPACE = PACKAGE.parents[1]
SOURCE = PACKAGE / 'host' / 'source'
sys.path.insert(0, str(PACKAGE))
sys.path.insert(0, str(SOURCE))
import runner as frozen_runner
import fixtures

PLAN_PATH = PACKAGE / 'host' / 'validation-plan.json'
DEFAULT_BUILD = WORKSPACE / '.tmp' / 'plant-harbor-v1'
SAVE = frozen_runner.save
NOW = frozen_runner.now


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def validate_plan(plan):
    fixed = {'model': 'gpt-6-astra', 'reasoning_effort': 'high', 'max_requests_per_session': 40,
             'max_output_tokens': 8192, 'request_timeout_seconds': 300, 'sessions': 2,
             'automatic_retries': 0, 'hint_session': 1, 'expected_base_url': 'https://api.openai.com/v1',
             'required_harbor_version': '0.27.0', 'engine_version': '0.3.2'}
    if any(plan.get(k) != v for k, v in fixed.items()):
        raise ValueError('Plan changed the pinned inference/runtime configuration')
    expected = [(f'main-unhinted-{i:02d}', 'main', False) for i in range(1, 6)]
    expected += [('main-hinted-01', 'main', True), ('history-swap-unhinted-01', 'history_swap', False),
                 ('history-swap-hinted-01', 'history_swap', True)]
    actual = [(r.get('id'), r.get('variant'), r.get('hinted')) for r in plan.get('runs', [])]
    if actual != expected or any(r.get('physics') != 'cold_start' or r.get('request_style') != 'narrow'
                                or r.get('opportunity') != 'needs_confirmation' for r in plan['runs']):
        raise ValueError('Use the preregistered eight-run order and fixed world conditions')
    if plan.get('task_directories') != {'main': 'main', 'history_swap': 'history_swap'}:
        raise ValueError('Built task directory mapping differs')


def usable(path, relative):
    return (path.is_file() and not path.is_symlink()
            and not any(p in ('__pycache__', '.git', '.pytest_cache') for p in relative.parts)
            and not path.name.startswith('.env') and path.suffix not in ('.pyc', '.log', '.tmp'))


def runtime_relative(relative):
    """Report/proposal prose is not a model or execution input.

    Task directories are wholly frozen because Markdown there can be an agent
    instruction or personal record. Root JSON locks/provenance are also fixed.
    Built Harbor task trees are always fully frozen separately.
    """
    if relative.parts[0] in ('adapter', 'authoring', 'tasks'):
        return True
    if relative.parts[0] == 'host':
        return relative.suffix == '.py' or relative == Path('host/validation-plan.json')
    return len(relative.parts) == 1 and relative.suffix == '.json' and relative.name != 'manifest.json'


def input_files(build_root):
    rows = []
    for path in PACKAGE.rglob('*'):
        relative = path.relative_to(PACKAGE)
        if usable(path, relative) and runtime_relative(relative):
            rows.append(('package/' + relative.as_posix(), path))
    for variant in ('main', 'history_swap'):
        task = build_root / variant
        if not (task / 'task.toml').is_file():
            raise ValueError('Missing built Harbor task: ' + variant)
        for path in task.rglob('*'):
            relative = path.relative_to(build_root)
            if usable(path, relative):
                rows.append(('build/' + relative.as_posix(), path))
    return sorted(rows, key=lambda item: item[0])


def manifest_contract():
    manifest = load(PACKAGE / 'manifest.json')
    return {k: v for k, v in manifest.items() if k != 'files'}


def runtime_record(required):
    actual = importlib.metadata.version('harbor')
    if actual != required:
        raise ValueError('Harbor version differs from the frozen requirement')
    docker = subprocess.run(['docker', 'version', '--format', '{{json .}}'], capture_output=True,
                            text=True, check=True, timeout=60)
    return {'python': sys.version, 'harbor': actual, 'docker': json.loads(docker.stdout),
            'resolved_python_distributions': sorted({f"{d.metadata['Name']}=={d.version}" for d in importlib.metadata.distributions()})}


def freeze(output, build_root):
    if output.exists():
        raise ValueError('Output exists; preserve all earlier attempts and choose a new batch')
    plan = load(PLAN_PATH)
    validate_plan(plan)
    runtime = runtime_record(plan['required_harbor_version'])
    files = input_files(build_root)
    contract = manifest_contract()
    output.mkdir(parents=True)
    rows = []
    for relative, path in files:
        target = output / 'frozen-inputs' / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, target)
        rows.append({'path': relative, 'sha256': sha(path), 'bytes': path.stat().st_size})
    SAVE(output / 'plan.json', plan)
    SAVE(output / 'manifest-at-freeze.json', load(PACKAGE / 'manifest.json'))
    SAVE(output / 'freeze.json', {'schema': 'plant-harbor-freeze/1.0', 'created_at': NOW(),
         'before_any_model_call': True, 'package_root': str(PACKAGE), 'build_root': str(build_root),
         'package_contract': contract, 'source_files': rows, 'plan_sha256': sha(output / 'plan.json'),
         'runtime': runtime, 'runtime_sha256': hashlib.sha256(json.dumps(runtime, sort_keys=True).encode('utf-8')).hexdigest(), 'hint': fixtures.HINT,
         'manifest_policy': 'Package identity/dependency fields and runtime file hashes remain fixed. The files index may add demo evidence or update non-runtime reporting prose. Runtime inventory covers adapter, authoring, task trees, host Python/plan, root JSON locks/provenance; all built task files are frozen. README/proposal/PR reporting and demo are excluded.'})
    verify(output)
    print(json.dumps({'status': 'frozen', 'source_and_build_files': len(rows), 'output': str(output)}), flush=True)


def verify(output):
    record = load(output / 'freeze.json')
    if sha(output / 'plan.json') != record['plan_sha256'] or load(output / 'plan.json') != load(PLAN_PATH):
        raise ValueError('Frozen plan changed')
    if manifest_contract() != record['package_contract']:
        raise ValueError('Package identity or dependency contract changed')
    original_manifest = load(output / 'manifest-at-freeze.json').get('files', {})
    current_manifest = load(PACKAGE / 'manifest.json').get('files', {})
    if isinstance(original_manifest, dict):
        for path, value in original_manifest.items():
            if runtime_relative(Path(path)) and current_manifest.get(path) != value:
                raise ValueError('Original non-demo manifest index changed: ' + path)
    actual = {relative: path for relative, path in input_files(Path(record['build_root']))}
    expected = {r['path']: r['sha256'] for r in record['source_files']}
    if set(actual) != set(expected):
        raise ValueError('Frozen input inventory changed')
    for path, digest in expected.items():
        if sha(actual[path]) != digest or sha(output / 'frozen-inputs' / path) != digest:
            raise ValueError('Frozen input changed: ' + path)
    if record['hint'] != fixtures.HINT:
        raise ValueError('Source-location hint changed')
    return record


def stage_tasks(output, record):
    destination = Path.home() / '.cache' / 'plant-care-opportunity-v1' / 'frozen-tasks' / sha(output / 'freeze.json')
    paths, rows = {}, []
    for variant in ('main', 'history_swap'):
        paths[variant] = destination / variant
    for item in record['source_files']:
        if not item['path'].startswith('build/'):
            continue
        relative = Path(item['path']).relative_to('build')
        target = destination / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            shutil.copyfile(output / 'frozen-inputs' / item['path'], target)
        if sha(target) != item['sha256']:
            raise ValueError('Native runtime staging content differs from freeze')
        rows.append({'runtime_path': str(target), 'sha256': item['sha256'], 'source': item['path']})
    verify_staged(paths, rows)
    SAVE(output / 'native-staging.json', {'at': NOW(), 'files': rows, 'byte_changes': False})
    return paths, rows


def verify_staged(paths, rows):
    expected = {Path(r['runtime_path']) for r in rows}
    actual = {p for root in paths.values() for p in root.rglob('*') if p.is_file()}
    if actual != expected or any(sha(Path(r['runtime_path'])) != r['sha256'] for r in rows):
        raise ValueError('Native staged task changed')


async def run_batch(output, env_file):
    from harbor.job import Job
    from harbor.models.job.config import JobConfig
    from host.audit import audit_attempt

    record = verify(output)
    plan = load(output / 'plan.json')
    validate_plan(plan)
    if (output / 'started.json').exists():
        raise ValueError('Batch already started; automatic resume or replacement is forbidden')
    if importlib.metadata.version('harbor') != plan['required_harbor_version']:
        raise ValueError('Runtime Harbor version changed')
    current_runtime = runtime_record(plan['required_harbor_version'])
    runtime_digest = hashlib.sha256(json.dumps(current_runtime, sort_keys=True).encode('utf-8')).hexdigest()
    if runtime_digest != record['runtime_sha256']:
        raise ValueError('Pinned host runtime changed after freeze')
    paths, staged = stage_tasks(output, record)
    key, endpoint = frozen_runner.credentials(env_file)
    if endpoint != plan['expected_base_url']:
        raise ValueError('Configured endpoint differs; no inference request sent')
    os.environ['BENCHMARK_API_KEY'] = key
    SAVE(output / 'started.json', {'at': NOW(), 'run_order': [r['id'] for r in plan['runs']],
                                  'credentials_location': 'host only', 'endpoint': endpoint})
    attempts, response_ids = [], set()
    for specification in plan['runs']:
        verify(output)
        verify_staged(paths, staged)
        attempt = {**specification, 'started_at': NOW(), 'status': 'started', 'valid': False,
                   'pool': 'main_validation' if specification['variant'] == 'main' else 'history_comparison'}
        attempts.append(attempt)
        SAVE(output / 'attempts.json', attempts)
        print(json.dumps({k: attempt[k] for k in ('id', 'status', 'variant', 'hinted')}), flush=True)
        config = JobConfig.model_validate({
            'job_name': specification['id'], 'jobs_dir': str(output / 'harbor'),
            'n_attempts': 1, 'n_concurrent_trials': 1, 'retry': {'max_retries': 0},
            'agents': [{'import_path': plan['agent_import_path'], 'model_name': plan['model'],
                        'skip_model_parsing': True, 'kwargs': {'benchmark_plan': plan,
                        'benchmark_hint': fixtures.HINT if specification['hinted'] else None,
                        'benchmark_base_url': endpoint}}],
            'tasks': [{'path': str(paths[specification['variant']])}], 'environment': {'type': 'docker'},
        })
        try:
            job = await Job.create(config)
            result = await job.run()
            job_result = result.model_dump(mode='json')
            SAVE(output / (specification['id'] + '-job-result.json'), job_result)
            stats = job_result.get('stats') or {}
            if (job_result.get('n_total_trials') != 1 or stats.get('n_completed_trials') != 1
                    or stats.get('n_errored_trials') != 0 or stats.get('n_retries') != 0
                    or stats.get('n_cancelled_trials') != 0):
                raise ValueError('Harbor did not complete exactly one error-free, unretried trial')
            audit = audit_attempt(output, specification, plan)
            duplicate = response_ids.intersection(audit['response_ids'])
            if duplicate:
                raise ValueError('Duplicate response ID across attempts')
            response_ids.update(audit['response_ids'])
            attempt.update(status='complete', valid=True, grade=audit['grade'],
                           requests=audit['model_requests'], audit_path=specification['id'] + '-audit.json')
            SAVE(output / attempt['audit_path'], audit)
        except Exception as exc:
            attempt.update(status='invalid', error_type=type(exc).__name__, error=str(exc)[:1000])
        attempt['completed_at'] = NOW()
        SAVE(output / 'attempts.json', attempts)
        try:
            verify(output)
            verify_staged(paths, staged)
        except Exception as exc:
            attempt.update(status='invalidated', valid=False, invalidation_reason=str(exc)[:1000])
            SAVE(output / 'attempts.json', attempts)
        print(json.dumps({'id': attempt['id'], 'status': attempt['status'], 'valid': attempt['valid'],
                          'score': (attempt.get('grade') or {}).get('score'),
                          'criteria': (attempt.get('grade') or {}).get('criteria'),
                          'error': attempt.get('error')}), flush=True)
        if not attempt['valid']:
            SAVE(output / 'aborted.json', {'at': NOW(), 'reason': 'Infrastructure, identity, audit, or frozen-input failure; retained without retry.', 'last_attempt': attempt['id']})
            break
    complete = len(attempts) == len(plan['runs']) and all(r['valid'] for r in attempts)
    SAVE(output / 'completed.json', {'at': NOW(), 'batch_complete': complete,
                                    'planned_attempts': len(plan['runs']), 'recorded_attempts': len(attempts)})
    if not complete:
        raise RuntimeError('Batch incomplete; all attempts retained and no automatic retry')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('freeze', 'verify', 'run'))
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--build-root', type=Path, default=DEFAULT_BUILD)
    parser.add_argument('--env-file', type=Path, default=WORKSPACE / '.env.local')
    args = parser.parse_args()
    output = args.output.resolve()
    if args.action == 'freeze':
        freeze(output, args.build_root.resolve())
    elif args.action == 'verify':
        print(json.dumps({'verified_source_and_build_files': len(verify(output)['source_files'])}))
    else:
        asyncio.run(run_batch(output, args.env_file.resolve()))


if __name__ == '__main__':
    main()
