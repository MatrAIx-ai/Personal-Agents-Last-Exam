"""Isolated Harbor oracle/nop on the integrated projection path, without a model."""
import argparse
import gzip
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from prepare_harbor import ROOT, NAME, HARBOR, sha
from episode import check, s

MODULES = ('episode.py','scenario.py','booth.py','booth.cjs','booth_mcp.py','services.cjs',
           'cutroom-v1.cjs','pins.cjs','booth_verify.py')
APP = Path('tasks/reel-consent/environment/task-apps/projection-booth')
UPSTREAM = ('runtime', 'apps', 'apps.registry.json', 'examples/apps/mail', 'examples/apps/calendar')
NODE = 'node:24-bookworm@sha256:33cf7f057918860b043c307751ef621d74ac96f875b79b6724dcebf2dfd0db6d'


def inputs():
    files = [ROOT/'adapter'/f for f in MODULES + ('booth_harbor.py',)]
    files += [p for p in (ROOT/APP).rglob('*') if p.is_file()]
    files += [ROOT/'tasks'/NAME/f for f in ('task.toml','instruction.md','environment/Dockerfile',
                                           'environment/docker-compose.yaml')]
    return {str(p.relative_to(ROOT)):sha(p) for p in sorted(files)}


def stage(task):
    task.mkdir(parents=True)
    src = ROOT/'tasks'/NAME
    for f in ('task.toml','instruction.md','environment/docker-compose.yaml'):
        (task/f).parent.mkdir(exist_ok=True)
        shutil.copyfile(src/f,task/f)
    docker = 'FROM '+NODE+' AS js\n'+(src/'environment/Dockerfile').read_text().rstrip()+'\n'
    (task/'environment/Dockerfile').write_text(docker+'COPY --from=js /usr/local/bin/node /usr/local/bin/node\n')
    # Only actions are supplied by the oracle. No proof, score, service code or
    # reference script is included in the image or accepted as a result.
    sol = task/'solution'
    sol.mkdir()
    (sol/'actions.json').write_text(json.dumps(s.REF))
    (sol/'solve.sh').write_text('#!/bin/sh\nset -eu\ncp /solution/actions.json /logs/agent/actions.json\n')
    tests = task/'tests'
    (tests/'adapter').mkdir(parents=True)
    (tests/'test.sh').write_text('#!/bin/sh\nset -eu\nexec python3 -I -B /tests/adapter/booth_verify.py\n')
    for f in (sol/'solve.sh',tests/'test.sh'):
        f.chmod(0o755)
    for f in MODULES:
        shutil.copyfile(ROOT/'adapter'/f,tests/'adapter'/f)
    shutil.copytree(ROOT/APP, tests/APP)
    for key, paths in [('PALE_ROOT',UPSTREAM), ('CUTROOM_ROOT',('apps/cutroom',))]:
        root = Path(os.environ[key])
        for f in paths:
            dest = tests/key/f
            dest.parent.mkdir(parents=True, exist_ok=True)
            if (root/f).is_dir():
                shutil.copytree(root/f, dest, symlinks=True)
            else:
                shutil.copyfile(root/f,dest)
    return task


def run(output):
    output.mkdir(parents=True, exist_ok=False)
    env = {k:os.environ[k] for k in ('HOME','PATH','LANG','USER','TMPDIR','DOCKER_HOST','DOCKER_CONTEXT',
                                     'UV_CACHE_DIR') if k in os.environ}
    env.update(HARBOR_DISABLE_TELEMETRY='1', UV_OFFLINE='1', NO_COLOR='1')
    start = inputs()
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp).resolve()
        task = stage(work/NAME)
        for agent, expected in [('oracle',1),('nop',0)]:
            cmd = HARBOR+['run','-p',str(task),'-a',agent,'--jobs-dir',str(work/'jobs'),
                          '--job-name',agent,'--max-retries','0']
            subprocess.run(cmd, cwd=work, env=env, timeout=480, check=True)
            [result] = (work/'jobs'/agent).glob('*/result.json')
            trial = json.loads(result.read_text())
            logs = result.parent/'verifier'
            if trial.get('exception_info') or not trial.get('verifier_result'):
                print(str(trial.get('exception_info'))[:1100])
                for f in logs.glob('*.txt'):
                    print(f.read_text()[-2400:])
                raise RuntimeError('Incomplete Harbor run')
            proof = json.loads((logs/'booth.json').read_text())
            check(trial['verifier_result']['rewards']=={'score':expected,'pass':expected},'Harbor reward')
            check(proof['actions']==(s.REF if expected else []) and proof['grade']['score']==100*expected
                  and proof['restart_and_reset_verified'] and start==inputs(), 'Proof mismatch')
            report = dict(agent=agent,harbor='0.27.0',inputs=start,proof=proof,
                          trial={k:trial[k] for k in ('task_name','started_at','finished_at',
                                                     'verifier_result','exception_info')})
            (output/(agent+'.json.gz')).write_bytes(gzip.compress(json.dumps(report).encode(),mtime=0))
            print(agent,proof['grade'],flush=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('output',type=Path)
    run(parser.parse_args().output.resolve())
