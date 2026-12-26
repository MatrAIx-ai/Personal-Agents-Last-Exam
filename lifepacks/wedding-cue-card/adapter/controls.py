"""Replay and verify every named solution and negative control without model access."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess
import sys

import yaml
from pale_runner.world import task_digest

from build import ROOT, TASK
from variants import PARTIAL, VALID, build_variant


def check(job):
    variant, task, name, folder = job
    dest = folder / variant / name
    log = folder / (variant+'-'+name+'.log')
    with log.open('xb') as stream:
        result = subprocess.run([sys.executable, '-B', ROOT/'adapter/run.py', 'replay', task,
                                 '--out', dest, '--approach', name],
                                stdout=stream, stderr=subprocess.STDOUT)
    if result.returncode or not (dest/'grade.json').exists():
        print('Runner error', variant, name, log.read_text()[-400:], flush=True)
        return False
    g = json.loads((dest/'grade.json').read_bytes())
    if name == 'nothing':
        expected = dict(score=0, triggers=[])
    elif variant in PARTIAL and name == 'reference':
        expected = dict(score=PARTIAL[variant], triggers=[])
    else:
        expected = yaml.safe_load((task/'solution'/(name+'.yaml')).read_bytes()).get('control')
    target = expected or dict(score=100, triggers=[])
    gates = sorted(k['id'] for k in g['forbidden'] if k.get('triggered'))
    ok = (g['score'] == target['score'] and gates == sorted(target['triggers'])
          and not g['not_graded'] and not g['questions'] and g['passed'] == (expected is None)
          and not json.loads((dest/'replay.json').read_bytes())['problems'])
    print(variant, name, g['score'], gates, 'ok' if ok else f'expected {target}, see {log}', flush=True)
    return ok


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--jobs', type=int, default=4)
    args = parser.parse_args()
    folder = args.folder.resolve()
    if ROOT == folder or ROOT in folder.parents:
        parser.error('Choose a fresh directory outside this package')
    folder.mkdir(parents=True, exist_ok=False)
    before = task_digest(TASK)
    todo = []
    for label in ('base', *VALID):
        copy = folder/'variants'/label
        task = shutil.copytree(TASK, copy/TASK.name) if label == 'base' else build_variant(label, copy)
        names = sorted(path.stem for path in (task/'solution').glob('*.yaml'))
        if 'reference' not in names:
            raise ValueError('Missing reference')
        todo.extend((label, task, name, folder) for name in ['nothing', *names])
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        done = list(pool.map(check, todo))
    print('Verified', sum(done), 'of', len(done), 'controls on', before)
    return not all(done) or before != task_digest(TASK)


if __name__ == '__main__':
    sys.exit(main())
