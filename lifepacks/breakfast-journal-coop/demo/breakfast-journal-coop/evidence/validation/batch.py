"""Run from repository root at the recorded commit, passing the build directory."""
import hashlib
import json
import re
import sys
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

here = Path('lifepacks/breakfast-journal-coop/authoring').resolve()
sys.path.insert(0, str(here))
import pilot

base = Path(sys.argv[1]).resolve()
revision = '6d752323f7db5a6323e809aabfc65f5a73d0df8f'
cli = pilot.command('claude', '--version')
assert pilot.command('git', 'rev-parse', 'HEAD') == revision
assert not pilot.command('git', 'status', '--porcelain', '--', 'lifepacks/breakfast-journal-coop', 'scripts/lifepack')
def dump(file, data):
    file.write_text(json.dumps(data, indent=2) + '\n')

def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

attempts = ['primary-%02d' % n for n in range(1, 6)] + ['paired', 'hinted']
variants = {}
for kind in ('primary', 'paired', 'hinted'):
    build = base / kind
    record = json.loads((build / 'lifepack-build.json').read_text())
    assert record['checkout_revision'] == revision and not record['runtime_modified']
    assert record['hinted'] == (kind == 'hinted') and not record['probe']
    assert set(record['apps']) == pilot.APPS and [s['id'] for s in record['steps']] == ['s1', 's2']
    history = 'paired' if kind == 'paired' else 'primary'
    assert json.loads((build / 'tests/rubrics.json').read_text())['history'] == history
    instructions = {}
    for step in ['s1', 's2']:
        file = build / 'steps' / step / 'instruction.md'
        orig = (base / 'primary' / 'steps' / step / 'instruction.md').read_text()
        if kind == 'hinted':
            paragraphs = file.read_text().split('\n\n')
            assert paragraphs[1].startswith('The records that matter here')
            assert '\n\n'.join(paragraphs[:1] + paragraphs[2:]) == orig
        else:
            assert file.read_text() == orig
        instructions[step] = sha(file)
    image = (base / (kind + '.image')).read_text().strip().splitlines()[-1]
    assert re.fullmatch(r'sha256:[a-f0-9]{64}', image)
    variants[kind] = dict(history=history, image=image, build=record, instructions_sha256=instructions)

config = dict(model=pilot.MODEL, cli=cli, effort='medium', timeout_seconds_per_session=1800)
plan = dict(created=pilot.timestamp(), revision=revision, attempts=attempts, max_concurrent=2,
            config=config, variants=variants, runner_sha256=sha(Path(__file__)),
            sampling='CLI defaults. Independent fresh contexts per session. No outcome-based retries.',
            grading='host-judge.cjs with live Sonnet 4.6 when E3 evidence is present',
            criteria='Primary unhinted 0/5 pass and mean < 50 (flagship < 30). Hinted primary must pass at 100. Paired reported separately.')
(base / 'runs').mkdir()
dump(base / 'plan.json', plan)
print('Frozen', plan['created'], sha(base / 'plan.json'), flush=True)

def run(name):
    kind = 'primary' if name.startswith('primary-') else name
    build = base / kind
    out = base / 'runs' / name
    out.mkdir()
    meta = dict(start=pilot.timestamp(), name=name, status='incomplete', **config, **variants[kind])
    manifest = out / 'run.json'
    dump(manifest, meta)
    print('Start', name, meta['start'], flush=True)
    cid = None
    try:
        cid = pilot.command('docker', 'run', '-d', '--network', 'none', '--hostname', 'workspace',
                            '--add-host', 'workspace:127.0.0.1', meta['image'], 'sleep', 'infinity')
        meta['sessions'] = {}
        for step in ['s1', 's2']:
            meta['sessions'][step] = dict(start=pilot.timestamp())
            dump(manifest, meta)
            pilot.session(cid, build / 'steps' / step, out / step)
            meta['sessions'][step]['end'] = pilot.timestamp()
            dump(manifest, meta)
            print(name, step, 'finished', flush=True)
        pilot.command('node', here / 'host-judge.cjs', out / 's2/state.json', out / 'verifier', meta['history'])
        meta['status'] = 'complete'
        print(name, (out / 'verifier/reward.json').read_text().strip(), flush=True)
        return True
    except Exception as exc:
        meta['error'] = type(exc).__name__
        print('Error', name, meta['error'], flush=True)
        (out / 'error.log').write_text(traceback.format_exc())
        return False
    finally:
        meta['end'] = pilot.timestamp()
        dump(manifest, meta)
        if cid:
            pilot.command('docker', 'rm', '-f', cid)

with ThreadPoolExecutor(max_workers=2) as pool:
    for group in (attempts[:2], attempts[2:4], attempts[4:],):
        if not all(list(pool.map(run, group))):
            sys.exit('Stopped on an incomplete attempt. Preserve its logs for review.')
