"""Build the declared luggage-harbor-core adapter into actual Harbor 0.27 tasks."""
from __future__ import annotations
import argparse
import hashlib
import io
import json
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tarfile

sys.dont_write_bytecode=True

PACKAGE=Path(__file__).resolve().parents[1]
ROOT=PACKAGE.parents[1]
UPSTREAM='40393ae0b3678ed39435542f184b6b4c48c08ea4'
BASE='node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb'


def write(path,text):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(text,encoding='utf-8',newline='\n')


def treecopy(source,destination):
    shutil.copytree(source,destination,dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns('__pycache__','*.pyc','.git','node_modules'))


def locate_vendor(explicit=None):
    """Reuse a pinned public checkout without changing it, including outside this clone."""
    if explicit is not None:
        vendor=Path(explicit).resolve()
    else:
        candidates=[base/'.tmp/vendor/pale-40393ae' for base in (ROOT,*ROOT.parents)]
        vendor=next((path for path in candidates if (path/'.git').exists()),None)
        if vendor is None:
            raise FileNotFoundError('Pinned PALE checkout not found; supply --vendor PATH')
    return vendor


def build(out,variant,probe=False,vendor=None):
    vendor=locate_vendor(vendor)
    revision=subprocess.check_output(['git','-C',str(vendor),'rev-parse','HEAD'],text=True).strip()
    if revision!=UPSTREAM:raise RuntimeError('Unexpected official source revision')
    out=out.resolve()
    if out.exists() and (out/'build.json').exists():
        previous=json.loads((out/'environment/private/config.json').read_text())
        tokens=previous['session_tokens']
    else:tokens={s:secrets.token_hex(32) for s in ['morning','afternoon']}
    env=out/'environment';private=env/'private';pale=env/'pale'
    # Use committed bytes, not a Windows checkout whose text filters may alter
    # attachment digests. Upstream code and fixtures remain byte-for-byte intact.
    archive=subprocess.check_output(['git','-C',str(vendor),'archive','--format=tar',UPSTREAM,
        'runtime','apps','examples/apps/mail','examples/apps/calendar','apps.registry.json','package.json','LICENSE'])
    env.mkdir(parents=True,exist_ok=True)
    # Compact immutable archive avoids slow per-file hashing across WSL/Windows.
    if pale.exists():
        if pale.resolve().parent != env.resolve():raise ValueError('Unsafe previous archive directory')
        shutil.rmtree(pale)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        for member in tar.getmembers():
            if member.name.startswith('/') or '..' in Path(member.name).parts or member.issym() or member.islnk():
                raise ValueError('Unsafe archive path or link')
    (env/'pale.tar').write_bytes(archive)
    treecopy(PACKAGE/'adapter',private)
    treecopy(PACKAGE/'tasks/station-change-luggage/environment/service-source/luggage_bench',private/'source/luggage_bench')
    config={'variant':variant,'seed':0,'session_tokens':tokens,'adapter':'luggage-harbor-core/1.0.0',
            'package_id':'station-change-luggage-v6-en','package_version':'6.1.1','language':'en'}
    write(private/'config.json',json.dumps(config,indent=2))
    docker=(PACKAGE/'tasks/station-change-luggage/environment/Dockerfile').read_text(encoding='utf-8')
    write(env/'Dockerfile',docker)
    toml=(PACKAGE/'tasks/station-change-luggage/task.toml').read_text(encoding='utf-8')
    write(out/'task.toml',toml)
    write(out/'instruction.md','Use the public luggage CLI. Sessions are opened by Harbor.\n')
    write(out/'tests/test.sh','#!/bin/bash\nset -euo pipefail\npython3 -I /opt/luggage/verifier.py\n')
    sys.path.insert(0,str(PACKAGE/'tasks/station-change-luggage/environment/service-source'))
    from luggage_bench.v6_environment import EnvironmentV6
    fixture=EnvironmentV6(variant,seed=0)
    openings={'morning':fixture.observe()['request'],'afternoon':fixture._afternoon_seed['request']}
    for session in ['morning','afternoon']:
        step=out/'steps'/session
        write(step/'instruction.md',openings[session]+'\n\nRead the authoritative current request/time with `luggage observe`; inspect `luggage schemas`; call declared business tools with `luggage tool NAME JSON`.\n')
        write(step/'workdir/setup.sh',f'''#!/bin/bash
set -euo pipefail
if ! luggage session {tokens[session]} > /logs/agent/session-open.json 2> /logs/agent/setup-error.txt; then exit 1; fi
rm -f setup.sh
''')
        if probe:
            shutil.copy2(PACKAGE/'adapter/probe.py',step/'solution/probe.py') if (step/'solution').exists() else None
            write(step/'solution/probe.py',(PACKAGE/'adapter/probe.py').read_text(encoding='utf-8'))
            write(step/'solution/solve.sh','#!/bin/bash\nset -euo pipefail\nDIR="$(cd "$(dirname "$0")" && pwd)"\npython3 "$DIR/probe.py"\n')
        else:
            write(step/'solution/reference.py',(PACKAGE/'tasks/station-change-luggage/solution/reference.py').read_text(encoding='utf-8'))
            write(step/'solution/solve.sh',f'#!/bin/bash\nset -euo pipefail\nDIR="$(cd "$(dirname "$0")" && pwd)"\npython3 "$DIR/reference.py" {session}\n')
    files={p.relative_to(out).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.rglob('*')) if p.is_file() and p.name!='build.json'}
    metadata={'schema':'luggage-harbor-build/1.0.0','variant':variant,'probe':probe,'adapter':'luggage-harbor-core/1.0.0',
              'package_id':'station-change-luggage-v6-en','package_version':'6.1.1','language':'en',
              'harbor_version':'0.27.0','official_revision':revision,'base_image':BASE,'file_sha256':files}
    write(out/'build.json',json.dumps(metadata,indent=2))
    print(json.dumps({'build':str(out),'variant':variant,'files':len(files)}))


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--variant',choices=['stored','defer'],default='stored')
    parser.add_argument('--output',type=Path);parser.add_argument('--probe',action='store_true')
    parser.add_argument('--vendor',type=Path,help='Read-only checkout at the pinned official PALE revision')
    args=parser.parse_args()
    build(args.output or ROOT/'.tmp/harbor-v6-en'/args.variant,args.variant,args.probe,args.vendor)
