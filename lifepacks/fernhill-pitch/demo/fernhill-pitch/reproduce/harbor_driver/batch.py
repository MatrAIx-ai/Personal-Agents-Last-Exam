#!/usr/bin/env python3
"""Freeze and run the model batch. Run it with OPENAI_API_KEY set for the E5 judge and a signed-in Claude Code.

  batch.py freeze OUT --package PKG --plain BUILD --hinted BUILD --model MODEL [--unhinted 5] [--with-hint 1]
  batch.py run OUT --only hinted
  batch.py run OUT --only unhinted [--parallel 2]

The hinted run goes first. All runs share one freeze, and each `run` checks that nothing changed since.

Every trial is one `harbor run` with one attempt and no retry, in a new container. A trial that stops on infrastructure
(client, container or judge) is kept, marked, and not scored. Nothing is repeated without a new freeze.
"""
import argparse, hashlib, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
now = lambda: datetime.now(timezone.utc).isoformat(timespec='seconds')
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()


def tree(folder):
    folder = Path(folder)
    return hashlib.sha256(json.dumps([[str(p.relative_to(folder)), sha(p)] for p in sorted(folder.rglob('*')) if p.is_file() and '__pycache__' not in p.parts]).encode()).hexdigest()


def inputs(f):
    return {'package_manifest': sha(Path(f['package']) / 'manifest.json'), 'plain_build': tree(f['plain']), 'hinted_build': tree(f['hinted']), 'driver': tree(HERE)}


def freeze(a):
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    f = {'package': str(Path(a.package).resolve()), 'plain': str(Path(a.plain).resolve()), 'hinted': str(Path(a.hinted).resolve())}
    client = (HERE / 'claude_agent.py').read_text()
    effort, limit = re.search(r"^EFFORT = '(\w+)'", client, re.M)[1], int(re.search(r'^TIMEOUT = (\d+)', client, re.M)[1])
    order = [f'hinted-{i + 1}' for i in range(a.with_hint)] + [f'unhinted-{i + 1}' for i in range(a.unhinted)]
    record = {'schema': 'fernhill-pitch.freeze/1', 'frozen_at': now(), 'model': a.model, 'effort': effort, 'timeout_sec': limit, 'seed': 'not offered by the client',
              'client': subprocess.check_output(['claude', '--version'], text=True).strip(), 'harbor': subprocess.run(['harbor', '--version'], capture_output=True, text=True).stdout.strip().splitlines()[-1],
              'docker': subprocess.check_output(['docker', 'version', '--format', '{{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}'], text=True).strip(),
              'judge': json.loads((Path(f['package']) / 'tasks/fernhill-pitch/tests/rules.json').read_text())['judge'], 'order': order, 'retries': 0, 'sha256': inputs(f)}
    (out / 'freeze.json').write_text(json.dumps(record, indent=2, ensure_ascii=False) + '\n')
    (out / 'folders.json').write_text(json.dumps(f) + '\n')
    print('frozen', record['sha256'])


def trial(out, f, model, name):
    folder = out / name
    folder.mkdir()
    build = f['hinted'] if name.startswith('hinted') else f['plain']
    env = {**os.environ, 'PYTHONPATH': str(HERE), 'PYTHONDONTWRITEBYTECODE': '1', 'PALE_TRANSCRIPT': str(folder / 'client'), 'HARBOR_TELEMETRY': '0', 'LITELLM_LOCAL_MODEL_COST_MAP': 'True'}
    record = {'id': name, 'model': model, 'started': now()}
    with open(folder / 'harbor.txt', 'wb') as log:
        code = subprocess.run(['harbor', 'run', '-p', build, '-a', 'claude_agent:ClaudeHostAgent', '-m', model, '-k', '1', '-n', '1', '-r', '0', '-y', '-q', '-o', str(folder), '--job-name', 'job'], env=env, stdout=log, stderr=subprocess.STDOUT).returncode
    record.update(finished=now(), harbor_exit=code, status='infrastructure-error')
    outcome = list((folder / 'job').glob('*/steps/*/verifier/outcome.json'))
    result = [json.loads(p.read_text()) for p in (folder / 'job').glob('*/result.json')]
    failed = [r['exception_info'] for r in result if r.get('exception_info')]
    client = json.loads((folder / 'client/client.json').read_text()) if (folder / 'client/client.json').exists() else {}
    if len(outcome) == 1 and not failed and client.get('status') in ('completed', 'timeout'):
        o = json.loads(outcome[0].read_text())
        record.update(status='scored', score=o['score'], passed=o['pass'], items={k: v['points'] for k, v in o['expected'].items()}, forbidden=[k for k, v in o['forbidden'].items() if v['triggered']])
    else:
        record['error'] = str([e.get('exception_message', '')[:300] for e in failed]) if failed else 'no verifier outcome'
    record.update({k: client.get(k) for k in ('turns', 'seconds', 'usage', 'list_price_usd')}, models_served=list((client.get('models_served') or {})), client_status=client.get('status'))
    (folder / 'record.json').write_text(json.dumps(record, indent=2) + '\n')
    print(name, record['status'], record.get('score'), record.get('items'), record.get('forbidden') or '', record.get('error', ''), f"{record.get('seconds')}s", flush=True)
    return record


def run(a):
    out = Path(a.out).resolve()
    f = json.loads((out / 'folders.json').read_text())
    freeze_record = json.loads((out / 'freeze.json').read_text())
    if inputs(f) != freeze_record['sha256']:
        sys.exit('inputs changed after the freeze')
    if not os.environ.get('OPENAI_API_KEY'):
        sys.exit('OPENAI_API_KEY is needed for the E5 judge')
    with ThreadPoolExecutor(a.parallel) as pool:
        list(pool.map(lambda n: trial(out, f, freeze_record['model'], n), [n for n in freeze_record['order'] if n.startswith(a.only) and not (out / n).exists()]))
    records = [json.loads((out / n / 'record.json').read_text()) for n in freeze_record['order'] if (out / n / 'record.json').exists()]
    plain = [r for r in records if r['id'].startswith('unhinted') and r['status'] == 'scored']
    summary = {'model': freeze_record['model'], 'unhinted_scores': [r['score'] for r in plain], 'unhinted_passes': sum(r['passed'] for r in plain),
               'unhinted_mean_percent': round(sum(r['score'] for r in plain) * 5 / len(plain), 1) if plain else None,
               'hinted': [(r.get('score'), r.get('passed')) for r in records if r['id'].startswith('hinted')], 'infrastructure_errors': [r['id'] for r in records if r['status'] != 'scored'],
               'inputs_unchanged_after_run': inputs(f) == freeze_record['sha256']}
    (out / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary))


if __name__ == '__main__':
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest='do', required=True)
    z = s.add_parser('freeze'); z.add_argument('out')
    for k in ('package', 'plain', 'hinted', 'model'):
        z.add_argument('--' + k, required=True)
    z.add_argument('--unhinted', type=int, default=5); z.add_argument('--with-hint', type=int, default=1); z.set_defaults(go=freeze)
    r = s.add_parser('run'); r.add_argument('out'); r.add_argument('--only', choices=('hinted', 'unhinted'), required=True); r.add_argument('--parallel', type=int, default=2); r.set_defaults(go=run)
    a = p.parse_args(); a.go(a)
