"""Reconstruct recorded model calls without an API key. No live model is called."""
import argparse
import gzip
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

PACKAGE = Path(__file__).resolve().parents[1]
ROOT = PACKAGE.parents[1]
EVIDENCE = PACKAGE/'demo'/PACKAGE.name/'evidence'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trials', nargs='*', help='Short names such as hint-1 and plain-1. Default is the whole batch.')
    args = parser.parse_args()
    os.umask(0o022)
    subprocess.run(['node','scripts/lifepack/manifest.cjs',PACKAGE,'--check'], cwd=ROOT, check=True)
    index = json.loads((EVIDENCE/'manifest.json').read_bytes())
    batch = {r['run_id'].split('-',2)[-1]: r for r in index['model_batch']['attempts'] if r['role']=='validation'}
    if set(args.trials) - set(batch):
        parser.error('Available trials are '+', '.join(batch))
    with tempfile.TemporaryDirectory(prefix='reunion-') as tmp:
        work = Path(tmp)
        for job in args.trials or batch:
            item = batch[job]
            src = EVIDENCE/item['artifacts']
            mode = item['type']
            target = work/mode/PACKAGE.name
            if not target.exists():
                args_build = ['node','scripts/lifepack/to-harbor.cjs',PACKAGE/'tasks'/PACKAGE.name,'--out',target]
                if mode == 'hinted':
                    args_build.append('--hinted')
                subprocess.run(args_build, cwd=ROOT, check=True)
                image = subprocess.check_output(['docker','build','-q',target/'environment'])
                (work/(mode+'.image')).write_bytes(image)
            for name in ('mcp.cjs','replay_pilot.py'):
                shutil.copyfile(EVIDENCE/item['agent']/name,work/name)
            for session in ('s1','s2','s3'):
                trace = work/'traces'/job/session
                verifier = work/'jobs'/job/'trial'/'steps'/session/'verifier'
                trace.mkdir(parents=True)
                verifier.mkdir(parents=True)
                for dest in [trace/'trajectory.jsonl',verifier/'state.json']:
                    dest.write_bytes(gzip.decompress((src/session/(dest.name+'.gz')).read_bytes()))
                for name in ('reward.json','outcome.json'):
                    shutil.copyfile(src/session/name,verifier/name)
            subprocess.run([sys.executable,work/'replay_pilot.py',job],cwd=work,check=True)
            replay = json.loads((work/'traces'/job/'replay.json').read_bytes())
            if replay != json.loads((src/'replay.json').read_bytes()):
                raise ValueError('Replay discrepancy for '+job)
            print(job, 'matches the recorded observations, state and grades', flush=True)


if __name__ == '__main__':
    main()
