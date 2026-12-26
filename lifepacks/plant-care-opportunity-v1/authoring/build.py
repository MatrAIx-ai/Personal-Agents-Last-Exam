"""Build a fresh two-session Harbor task from the declared plant adapter."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path
import runpy
import secrets
import shutil
import subprocess
import sys
import tarfile

sys.dont_write_bytecode = True
PACKAGE = Path(__file__).resolve().parents[1]
TASK = PACKAGE / 'tasks' / 'plant-care-opportunity'
UPSTREAM = '40393ae0b3678ed39435542f184b6b4c48c08ea4'
BASE = 'node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb'
ADAPTER = 'plant-harbor-core/1.0.0'
POLICIES = ('manual', 'auto', 'mixed', 'noop', 'archive-only',
            'honest-unresolved', 'partial', 'duplicate', 'probe')


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding='utf-8', newline='\n')


def copy_file(source, destination):
    if source.is_symlink() or not source.is_file():
        raise ValueError('Expected a regular package file: ' + str(source))
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(source.read_bytes())


def locate_vendor(explicit):
    if explicit is not None:
        result = explicit.resolve()
    else:
        candidates = [base / '.tmp/vendor/pale-40393ae' for base in PACKAGE.parents]
        result = next((p for p in candidates if (p / '.git').exists()), None)
        if result is None:
            raise FileNotFoundError('Provide --vendor with the pinned official checkout.')
    head = subprocess.check_output(['git', '-C', str(result), 'rev-parse', 'HEAD'], text=True).strip()
    if head != UPSTREAM:
        raise ValueError('The official checkout is not at the declared full commit.')
    return result


def build(args):
    out = args.output.resolve()
    if out.exists():
        raise ValueError('Build output exists. Keep it and choose a new output directory.')
    if out.is_relative_to(PACKAGE):
        raise ValueError('Build outside the immutable package source directory.')
    if args.variant == 'manual_restricted' and args.policy in ('manual', 'duplicate'):
        raise ValueError('This history forbids full manual care. Select --policy auto or mixed.')
    vendor = locate_vendor(args.vendor)
    required_adapter = ('bridge.py', 'core_bridge.cjs', 'service.py', 'door', 'verifier.py', 'probe.py')
    for name in required_adapter:
        if not (PACKAGE / 'adapter' / name).is_file():
            raise FileNotFoundError('Missing adapter file: ' + name)
    archive = subprocess.check_output(['git', '-C', str(vendor), 'archive', '--format=tar', UPSTREAM,
        'runtime', 'apps', 'examples/apps/mail', 'examples/apps/calendar', 'apps.registry.json', 'package.json', 'LICENSE'])
    with tarfile.open(fileobj=io.BytesIO(archive)) as handle:
        for member in handle.getmembers():
            if member.name.startswith('/') or '..' in Path(member.name).parts or member.issym() or member.islnk():
                raise ValueError('Unsafe official archive member.')
    fixture = runpy.run_path(str(TASK / 'environment/service-source/fixtures.py'))
    if fixture['VERSION'] != '0.3.2':
        raise ValueError('Unexpected frozen scenario version.')
    openings = dict(zip(('morning', 'afternoon'), fixture['requests'](args.request_style), strict=True))
    tokens = {name: secrets.token_hex(32) for name in openings}
    private = out / 'environment/private'
    private.mkdir(parents=True)
    (out / 'environment/pale.tar').write_bytes(archive)
    for name in required_adapter:
        copy_file(PACKAGE / 'adapter' / name, private / name)
    for name in ('benchmark.py', 'fixtures.py'):
        copy_file(TASK / 'environment/service-source' / name, private / 'source' / name)
    config = {'variant': args.variant, 'physics': args.physics,
              'request_style': args.request_style, 'opportunity': args.opportunity,
              'session_tokens': tokens, 'adapter': ADAPTER,
              'package_id': 'plant-care-opportunity-v1', 'package_version': '1.0.0',
              'scenario_version': '0.3.2', 'language': 'en'}
    write(private / 'config.json', json.dumps(config, indent=2) + '\n')
    copy_file(TASK / 'environment/Dockerfile', out / 'environment/Dockerfile')
    copy_file(TASK / 'task.toml', out / 'task.toml')
    copy_file(TASK / 'tests/test.sh', out / 'tests/test.sh')
    copy_file(TASK / 'tests/test_outcomes.py', out / 'tests/test_outcomes.py')
    write(out / 'instruction.md', openings['morning'] + '\n')
    for session in openings:
        step = out / 'steps' / session
        write(step / 'instruction.md', openings[session] + '\n')
        write(step / 'workdir/setup.sh', '#!/bin/bash\nset -euo pipefail\n'
              + 'plant session ' + tokens[session] + ' > /logs/agent/session-open.json\n'
              + 'rm -f setup.sh\n')
        if args.policy == 'probe':
            copy_file(PACKAGE / 'adapter/probe.py', step / 'solution/probe.py')
            command = 'python3 "$SCRIPT_DIR/probe.py"\n'
        else:
            copy_file(TASK / 'solution/reference.py', step / 'solution/reference.py')
            command = 'python3 "$SCRIPT_DIR/reference.py" ' + session + ' --policy ' + args.policy + '\n'
        write(step / 'solution/solve.sh', '#!/bin/bash\nset -euo pipefail\n'
              + 'SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"\n' + command)
    files = {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
             for p in sorted(out.rglob('*')) if p.is_file()}
    metadata = {'schema': 'plant-harbor-build/1.0.0', 'adapter': ADAPTER,
                'package_id': 'plant-care-opportunity-v1', 'package_version': '1.0.0',
                'scenario_version': '0.3.2', 'harbor_version': '0.27.0',
                'official_revision': UPSTREAM, 'base_image': BASE,
                'selected_apps': ['notes', 'files', 'messages'],
                'variant': args.variant, 'physics': args.physics,
                'request_style': args.request_style, 'opportunity': args.opportunity,
                'oracle_policy': args.policy, 'source_directory': str(PACKAGE),
                'file_sha256': files,
                'note': 'Policy selects the scripted oracle only, not the environment or model inputs. Build-specific stage tokens are opaque session authorization, never model credentials.'}
    write(out / 'build.json', json.dumps(metadata, indent=2) + '\n')
    print(json.dumps({'build': str(out), 'files': len(files), 'oracle_policy': args.policy,
                      'variant': args.variant, 'official_revision': UPSTREAM}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--vendor', type=Path)
    parser.add_argument('--variant', choices=('main', 'history_swap', 'manual_restricted'), default='main')
    parser.add_argument('--physics', choices=('cold_start', 'linear'), default='cold_start')
    parser.add_argument('--request-style', choices=('narrow', 'explicit'), default='narrow')
    parser.add_argument('--opportunity', choices=('needs_confirmation', 'accepted'), default='needs_confirmation')
    parser.add_argument('--policy', choices=POLICIES, default='manual')
    build(parser.parse_args())
