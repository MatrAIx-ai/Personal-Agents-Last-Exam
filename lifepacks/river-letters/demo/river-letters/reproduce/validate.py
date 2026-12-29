"""Replay scripted paths only, using a clean PALE checkout and a new output directory."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

if not __debug__:
    raise SystemExit('Run without Python optimization flags.')

HERE = Path(__file__).resolve().parent
PACKAGE = HERE.parents[2]
TASK = PACKAGE / 'tasks/river-letters'


def package_version():
    version = read(PACKAGE/'manifest.json')['package_version']
    assert f'version = "{version}"' in (TASK/'task.toml').read_text().split('[task]', 1)[1].split('[metadata]', 1)[0]
    return version


def now():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def dump(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def files(root):
    return {p.relative_to(root).as_posix(): digest(p) for p in sorted(root.rglob('*'))
            if p.is_file() and not {'__pycache__', '.DS_Store'}.intersection(p.parts)}


def run(args, **kwargs):
    return subprocess.run(args, check=True, capture_output=True, **kwargs).stdout


def compress(src, out):
    out.write_bytes(gzip.compress(src.read_bytes(), mtime=0))


def execute(root, tools, output, source):
    validation = output / 'validation'
    runs = output / 'runs'
    validation.mkdir(parents=True)
    runs.mkdir()
    source_task = source / 'tasks/river-letters'
    assert files(source_task) == files(TASK)
    assert read(source/'manifest.json')['package_version'] == package_version()
    run(['node', tools/'manifest.cjs', source, '--check'])
    shutil.copyfile(source/'manifest.json', validation/'source-manifest.json')
    swap = root / 'swap'
    (swap / 'tasks').mkdir(parents=True)
    shutil.copyfile(source/'manifest.json', swap/'manifest.json')
    run([sys.executable, '-B', HERE/'counter.py', source_task, swap/'tasks/river-letters'])
    run(['node', tools/'manifest.cjs', swap])
    shutil.copyfile(swap/'manifest.json', validation/'swap-manifest.json')
    builds = {}
    hint = (TASK/'tests/hints.md').read_text().strip()
    prompt = (TASK/'instruction.md').read_text().strip()
    for arm in ['plain', 'hinted', 'flip']:
        task = swap/'tasks/river-letters' if arm == 'flip' else source_task
        folder = validation/arm
        folder.mkdir()
        build = root/arm
        cmd = ['node', tools/'to-harbor.cjs', task, '--out', build]
        run(cmd + (['--hinted'] if arm == 'hinted' else []))
        meta = read(build/'lifepack-build.json')
        assert meta['hinted'] == (arm == 'hinted') and not meta['probe']
        assert meta['integrity']['manifest_sha256'] == digest(task.parents[1]/'manifest.json')
        # The checkout-local relative path in the build record is immaterial.
        meta.pop('source')
        dump(folder/'build.json', meta)
        shutil.copyfile(build/'task.toml', folder/'task.toml')
        shutil.copyfile(build/'steps/s1/instruction.md', folder/'instruction.md')
        instruction = (folder/'instruction.md').read_text()
        assert instruction.count(hint) == int(arm == 'hinted') and instruction.endswith(prompt+'\n')
        if arm == 'hinted':
            assert instruction.index(hint) < instruction.index('Current time:') < instruction.index(prompt)
            assert instruction.replace(hint+'\n\n','') == (validation/'plain/instruction.md').read_text()
        if arm == 'flip':
            assert instruction == (validation/'plain/instruction.md').read_text()
        dump(folder/'task-inputs.json', files(task))
        if arm in ('plain','flip'):
            log = run(['node', tools/'local-run.cjs', build, '--check'])
            (validation/f'check-{arm}.log').write_bytes(log)
        builds[arm] = files(folder)

    cases = read(TASK/'solution/variants.json')['variants'] + [
        dict(id='nop', expect={'score':0, 'pass':False, 'forbidden':[]})]
    batch = [(arm,c) for arm in ['plain','flip'] for c in cases] + [('hinted',cases[0])]

    def replay(pair):
        arm, case = pair
        name = case['id']
        run_id = f'local-{arm}-{name}'
        build = root/arm
        folder = runs/run_id
        folder.mkdir()
        agent = 'nop' if name == 'nop' else 'oracle'
        args = ['--agent', agent, '--keep'] + (['--variant', name] if agent == 'oracle' else [])
        trace = folder/'rpc.jsonl'
        trace.touch()
        env = dict(os.environ, TMPDIR=str(root), NODE_OPTIONS='--require '+json.dumps(str(HERE/'record.cjs')),
                   DESK_TRACE=str(trace), PYTHONDONTWRITEBYTECODE='1')
        row = dict(task_id='river-letters', run_id=run_id, build=arm, agent=agent,
                   variant=name, arguments=args, expected=case['expect'], started_at=now(),
                   simulated_session='s1', simulated_at='2026-12-17T10:12:00+00:00')
        start = time.monotonic()
        result = subprocess.run(['node', tools/'local-run.cjs', build, *args],
                                env=env, capture_output=True, text=True)
        row.update(finished_at=now(), duration_seconds=round(time.monotonic()-start,3), exit_code=result.returncode)
        if result.returncode:
            (folder/'error.log').write_text(result.stdout+result.stderr)
            row.update(status='infrastructure_error', matches_expected=False)
            return row
        line, = re.findall(r'^kept: (.*)$', result.stdout, re.M)
        kept = Path(line)
        assert kept.resolve().parent == root.resolve()
        (folder/'local-run.log').write_text(result.stdout.split('kept: ')[0]+result.stderr)
        logs = kept/'logs/verifier'
        assert digest(logs/'state.json') == digest(kept/'collect/state.json')
        for file in ['outcome.json','reward.json']:
            shutil.copyfile(logs/file, folder/file)
        shutil.copyfile(kept/'state/conversation.json',folder/'conversation.json')
        compress(logs/'state.json',folder/'state.json.gz')
        compress(trace, folder/'rpc.jsonl.gz')
        trace.unlink()
        for app in ['files','notes']:
            compress(kept/f'state/task/{app}.debug.jsonl',folder/f'{app}.debug.jsonl.gz')
        if run_id == 'local-plain-nop':
            native_env = dict(os.environ, PALE_ROOT=str(build/'environment/pale'),
                              PALE_TASK_DIR=str(build/'environment/pale-task'), PALE_STATE_DIR=str(kept/'state'),
                              PATH=str(kept/'bin')+os.pathsep+os.environ['PATH'])
            (validation/'native.json').write_bytes(run(['node',HERE/'native.cjs'],env=native_env))
        outcome = read(folder/'outcome.json')
        reward = read(folder/'reward.json')
        assert reward['score'] == outcome['score'] and reward['reward'] == outcome['normalized_score']
        assert reward['pass'] == int(outcome['pass'])
        gates = {k:v['triggered'] for k,v in outcome['forbidden'].items()}
        actual = {'score': outcome['score'], 'pass': outcome['pass'],
                  'forbidden': [k for k,v in gates.items() if v]}
        row.update(status='completed', score=outcome['score'], max_score=100,
                   normalized_score=outcome['normalized_score'], full_pass=outcome['full_pass'],
                   points={k:v['points'] for k,v in outcome['items'].items()}, gates=gates,
                   matches_expected=actual==case['expect'], artifacts=f'runs/{run_id}/',
                   sha256=files(folder))
        print(run_id, actual, flush=True)
        return row

    with ThreadPoolExecutor(max_workers=2) as pool:
        rows = list(pool.map(replay,batch))
    dump(validation/'runs.json', dict(
        schema='river-letters.local-validation/1.0', task_id='river-letters', package_version=package_version(),
        type='scripted grader validation', runner='PALE scripts/lifepack/local-run.cjs, one user on host',
        isolated=False, model=None, tokens=0, model_cost_usd=0, seed=None, retries=0,
        session_count=1, simulated_start='2026-12-17T10:12:00+00:00',
        simulated_end='2026-12-17T10:22:00+00:00', events=[], user_followups=[],
        node=run(['node','--version']).decode().strip(), python=sys.version.split()[0],
        script_sha256={p.name:digest(p) for p in [HERE/'validate.py', HERE/'counter.py', HERE/'record.cjs', HERE/'native.cjs', HERE/'history.py', HERE/'audit.py']},
        source_manifest_sha256=digest(source/'manifest.json'), swap_manifest_sha256=digest(swap/'manifest.json'),
        check_logs={arm:digest(validation/f'check-{arm}.log') for arm in ('plain','flip')},
        build_files_sha256=builds, native_sha256=digest(validation/'native.json'), runs=rows))
    assert all(row['matches_expected'] for row in rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--source', type=Path, default=PACKAGE)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='desk-') as temporary:
        execute(Path(temporary), args.repo.resolve()/'scripts/lifepack', args.output.resolve(), args.source.resolve())
