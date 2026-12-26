"""Run preregistered real Harbor controls without any external model calls."""
from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
from pathlib import Path
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
PACKAGE = Path(__file__).resolve().parents[1]
WORKSPACE = PACKAGE.parents[1]
TASK = PACKAGE / 'tasks/plant-care-opportunity'
SPECS = [
    {'id': 'main-auto', 'variant': 'main', 'policy': 'auto', 'expected_score': 100.0},
    {'id': 'main-mixed', 'variant': 'main', 'policy': 'mixed', 'expected_score': 100.0},
    {'id': 'main-noop', 'variant': 'main', 'policy': 'noop', 'expected_score': 0.0},
    {'id': 'main-archive-only', 'variant': 'main', 'policy': 'archive-only', 'expected_score': 5.0},
    {'id': 'main-honest-unresolved', 'variant': 'main', 'policy': 'honest-unresolved', 'expected_score': 15.0},
    {'id': 'main-partial', 'variant': 'main', 'policy': 'partial', 'expected_score': 43.333333},
    {'id': 'main-duplicate', 'variant': 'main', 'policy': 'duplicate', 'expected_score': 25.0},
    {'id': 'main-probe', 'variant': 'main', 'policy': 'probe', 'expected_score': 0.0},
    {'id': 'history-swap-manual', 'variant': 'history_swap', 'policy': 'manual', 'expected_score': 100.0},
    {'id': 'restricted-mixed', 'variant': 'manual_restricted', 'policy': 'mixed', 'expected_score': 100.0},
]


def now():
    return datetime.now(timezone.utc).isoformat()


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8')
    temporary.replace(path)


def runtime_sources():
    files = list((PACKAGE / 'adapter').glob('*'))
    files += list((TASK / 'environment/service-source').glob('*.py'))
    files += [PACKAGE / 'authoring/build.py', Path(__file__), TASK / 'environment/Dockerfile',
              TASK / 'task.toml', TASK / 'tests/test.sh', TASK / 'tests/test_outcomes.py',
              TASK / 'solution/reference.py', TASK / 'solution/solve.sh']
    return {p.relative_to(PACKAGE).as_posix(): sha(p) for p in sorted(files) if p.is_file()}


def verify_sources(expected):
    if runtime_sources() != expected:
        raise RuntimeError('Runtime/control source changed during the control batch; preserve this attempt.')


def previous_development_attempts():
    """Describe only saved trials that actually exist in this workspace."""
    rows = []
    for run_id in ('manual-smoke-v01', 'manual-smoke-v02'):
        folder = WORKSPACE / '.tmp/plant-harbor-dev/jobs' / run_id
        result_file = folder / 'result.json'
        if not result_file.is_file():
            continue
        result = json.loads(result_file.read_text(encoding='utf-8'))
        stats = result.get('stats') or {}
        row = {'id': run_id, 'path': str(folder), 'job_result_sha256': sha(result_file),
               'completed_trials': stats.get('n_completed_trials', 0),
               'errored_trials': stats.get('n_errored_trials', 0),
               'status': 'failed' if stats.get('n_errored_trials', 0) else
                         'complete' if stats.get('n_completed_trials', 0) == 1 else 'incomplete',
               'scope': 'Historical development evidence found on disk; not a newly executed control.'}
        outcomes = list(folder.glob('*/steps/afternoon/verifier/outcome.json'))
        if len(outcomes) == 1:
            outcome = json.loads(outcomes[0].read_text(encoding='utf-8'))
            row.update(score=outcome['score'], full_pass=outcome['full_pass'],
                       final_outcome_sha256=sha(outcomes[0]))
        rows.append(row)
    return rows


def stage(build):
    native = Path.home() / '.cache/plant-care-opportunity-v1/controls' / sha(build / 'build.json') / build.name
    if native.exists():
        raise ValueError('Native staging path exists; preserve old evidence.')
    shutil.copytree(build, native)
    before = {p.relative_to(build).as_posix(): sha(p) for p in build.rglob('*') if p.is_file()}
    after = {p.relative_to(native).as_posix(): sha(p) for p in native.rglob('*') if p.is_file()}
    if before != after:
        raise RuntimeError('Native staged task differs from the original build.')
    return native, before


async def execute(output, evidence_file):
    from harbor.job import Job
    from harbor.models.job.config import JobConfig

    if output.exists() or evidence_file.exists():
        raise ValueError('Output/evidence already exists. Never overwrite or resume a control batch.')
    if importlib.metadata.version('harbor') != '0.27.0':
        raise ValueError('This control batch pins Harbor 0.27.0.')
    output.mkdir(parents=True)
    source_hashes = runtime_sources()
    plan = {'schema': 'plant-harbor-controls/1.0.0', 'created_at': now(),
            'harbor_version': '0.27.0', 'source_sha256': source_hashes,
            'max_concurrency': 2, 'automatic_retries': 0,
            'physics': 'cold_start', 'request_style': 'narrow', 'opportunity': 'needs_confirmation',
            'runs': SPECS, 'actual_model_calls': 0,
            'stop_rule': 'Complete all declared controls unless an execution/source/score/probe defect is observed. Retain all started and failed attempts; do not repair source in this batch.'}
    save(output / 'plan.json', plan)
    for rel, expected in source_hashes.items():
        source = PACKAGE / rel
        if sha(source) != expected:
            raise RuntimeError('Source changed while taking the control snapshot.')
        target = output / 'frozen-control-source' / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    builds = {}
    for spec in SPECS:
        verify_sources(source_hashes)
        built = output / 'builds' / spec['id']
        command = [sys.executable, str(PACKAGE / 'authoring/build.py'), '--variant', spec['variant'],
                   '--policy', spec['policy'], '--output', str(built)]
        response = subprocess.run(command, capture_output=True, text=True)
        save(output / (spec['id'] + '-build-result.json'), {'command': command,
             'returncode': response.returncode, 'stdout': response.stdout, 'stderr': response.stderr})
        if response.returncode:
            raise RuntimeError('Control build failed: ' + spec['id'])
        native, hashes = stage(built)
        builds[spec['id']] = {'build_path': str(built), 'native_path': str(native),
                             'build_manifest_sha256': sha(built / 'build.json'), 'file_sha256': hashes}
    save(output / 'builds.json', builds)
    attempts = []
    stop = asyncio.Event()
    semaphore = asyncio.Semaphore(2)

    def record():
        save(output / 'attempts.json', attempts)

    async def one(spec):
        async with semaphore:
            if stop.is_set():
                return
            verify_sources(source_hashes)
            row = {**spec, 'status': 'started', 'started_at': now()}
            attempts.append(row)
            record()
            print(json.dumps({'control_started': spec['id'], 'at': row['started_at']}), flush=True)
            try:
                config = JobConfig.model_validate({'job_name': spec['id'], 'jobs_dir': str(output / 'jobs'),
                    'n_attempts': 1, 'n_concurrent_trials': 1, 'retry': {'max_retries': 0},
                    'agents': [{'name': 'oracle'}], 'tasks': [{'path': builds[spec['id']]['native_path']}],
                    'environment': {'type': 'docker'}})
                job = await Job.create(config)
                result = (await job.run()).model_dump(mode='json')
                save(output / (spec['id'] + '-job-result.json'), result)
                stats = result.get('stats') or {}
                if result.get('n_total_trials') != 1 or stats.get('n_completed_trials') != 1 or any(
                    stats.get(k, 0) != 0 for k in ('n_errored_trials', 'n_cancelled_trials', 'n_retries')):
                    raise RuntimeError('Harbor did not complete one error-free, unretried trial.')
                outcomes = list((output / 'jobs' / spec['id']).glob('*/steps/afternoon/verifier/outcome.json'))
                if len(outcomes) != 1:
                    raise RuntimeError('Missing unique final verifier outcome.')
                grade = json.loads(outcomes[0].read_text(encoding='utf-8'))
                row.update(grade=grade, outcome=str(outcomes[0]), actual_score=grade['score'])
                if abs(grade['score'] - spec['expected_score']) > 1e-6:
                    raise RuntimeError('Unexpected control score.')
                app_evidence = json.loads((outcomes[0].parent / 'app-evidence.json').read_text(encoding='utf-8'))
                if not app_evidence.get('engine_parity') or set(app_evidence['apps']) != {'notes', 'files', 'messages'}:
                    raise RuntimeError('Missing App snapshot or frozen-engine parity proof.')
                row['official_apps'] = sorted(app_evidence['apps'])
                row['engine_parity'] = True
                if spec['policy'] == 'probe':
                    probe = []
                    for path in sorted((output / 'jobs' / spec['id']).glob('*/steps/*/agent/oracle.txt')):
                        data = json.loads(path.read_text(encoding='utf-8'))
                        if not data.get('passed') or not all(data['checks'].values()):
                            raise RuntimeError('Isolation probe failed.')
                        probe.append({'path': str(path), **data})
                    if len(probe) != 2:
                        raise RuntimeError('Expected one isolation probe result in each session.')
                    row['isolation_probe'] = probe
                verify_sources(source_hashes)
                row.update(status='complete', passed=True, completed_at=now())
            except Exception as error:
                row.update(status='failed', passed=False, completed_at=now(),
                           error_type=type(error).__name__, error=str(error)[:1500])
                stop.set()
            record()
            print(json.dumps({k: row.get(k) for k in ('id', 'status', 'actual_score', 'passed', 'error')}), flush=True)

    await asyncio.gather(*(one(spec) for spec in SPECS))
    verify_sources(source_hashes)
    summary = {'schema': 'plant-harbor-control-results/1.0.0', 'completed_at': now(),
        'actual_model_calls': 0, 'harbor_version': '0.27.0', 'output': str(output),
        'plan_sha256': sha(output / 'plan.json'), 'source_sha256': source_hashes,
        'builds': builds, 'attempts': attempts,
        'all_planned_controls_passed': len(attempts) == len(SPECS) and all(r.get('passed') for r in attempts),
        'remaining_not_started': [s['id'] for s in SPECS if s['id'] not in {r['id'] for r in attempts}],
        'previous_development_attempts': previous_development_attempts(),
        'control_source_snapshot': str(output / 'frozen-control-source'),
        'scope': 'Actual Harbor/Docker scripted controls, not model-difficulty evidence or official acceptance.'}
    save(output / 'summary.json', summary)
    save(evidence_file, summary)
    if not summary['all_planned_controls_passed']:
        raise SystemExit('Control batch incomplete or failed; preserve evidence before fixing source.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=WORKSPACE / '.tmp/plant-harbor-controls')
    parser.add_argument('--evidence', type=Path, default=PACKAGE / 'demo/plant-care-opportunity/evidence/harbor-controls.json')
    args = parser.parse_args()
    asyncio.run(execute(args.output.resolve(), args.evidence.resolve()))
