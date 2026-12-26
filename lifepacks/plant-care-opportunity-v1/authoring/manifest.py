"""Validate the delivery contract and refresh/check only its immutable file index."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re

PACKAGE = Path(__file__).resolve().parents[1]


def inventory():
    result = {}
    for path in sorted(PACKAGE.rglob('*')):
        rel = path.relative_to(PACKAGE)
        if any(part in ('__pycache__', '.git', '.pytest_cache') for part in rel.parts):
            continue
        if path.is_symlink():
            raise ValueError('Symlink delivery member is not supported: ' + str(rel))
        if not path.is_file() or path == PACKAGE / 'manifest.json':
            continue
        if path.suffix in ('.pyc', '.tmp'):
            continue
        if path.name.startswith('.env'):
            raise ValueError('Credential file must never enter this package: ' + str(rel))
        if any(part in ('node_modules', '.venv') for part in rel.parts):
            raise ValueError('Installed dependencies are not package source: ' + str(rel))
        result[rel.as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result


def validate_contract(manifest):
    if manifest.get('format') != 'lifepack' or manifest.get('format_version') != '1.0':
        raise ValueError('Expected LifePack 1.0 catalog.')
    if manifest.get('package_id') != 'plant-care-opportunity-v1' or not manifest.get('package_version'):
        raise ValueError('Package identity/version missing or inconsistent.')
    dependencies = manifest.get('dependencies')
    if not isinstance(dependencies, list) or not dependencies:
        raise ValueError('Resolved dependencies are required.')
    dep_ids = [d['id'] for d in dependencies]
    if len(dep_ids) != len(set(dep_ids)):
        raise ValueError('Duplicate dependency identity.')
    for dep in dependencies:
        if not dep.get('kind') or not dep.get('source') or not (dep.get('version') or dep.get('revision')):
            raise ValueError('Dependency must identify kind, resolved revision/version and source: ' + dep['id'])
        if dep['kind'] in ('container-image', 'image'):
            identity = str(dep.get('revision', '')) + str(dep.get('source', '')) + str(dep.get('version', ''))
            if not re.search(r'sha256:[0-9a-f]{64}', identity):
                raise ValueError('Container image dependency must have a digest.')
    tasks = manifest.get('tasks')
    if not isinstance(tasks, list) or not tasks:
        raise ValueError('Task catalog is required.')
    seen = set()
    for task in tasks:
        tid = task['id']
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', tid) or tid in seen:
            raise ValueError('Invalid or duplicate task ID.')
        seen.add(tid)
        if task.get('path') != 'tasks/' + tid:
            raise ValueError('Task path does not match stable identity.')
        if not task.get('primary_domain') or 'secondary_domains' not in task or 'proposal_url' not in task:
            raise ValueError('Required task metadata is missing.')
        if not set(task.get('dependencies', [])).issubset(dep_ids):
            raise ValueError('Task selects an unresolved dependency.')
        required = ('task.toml', 'instruction.md', 'context/permissions.yaml', 'context/timeline.yaml',
                    'context/user/persona.json', 'context/user/goals.json',
                    'environment/workspace/meta.json', 'solution/solve.sh', 'tests/test.sh',
                    'tests/rubrics.yaml', 'tests/hints.md', 'tests/test_outcomes.py')
        for rel in required:
            if not (PACKAGE / task['path'] / rel).is_file():
                raise ValueError('Required task file missing: ' + rel)
    for rel, digest in manifest.get('files', {}).items():
        path = PurePosixPath(rel)
        if path.is_absolute() or '..' in path.parts or '\\' in rel or ':' in rel or rel == 'manifest.json':
            raise ValueError('Unsafe manifest member path: ' + rel)
        if not re.fullmatch(r'[0-9a-f]{64}', digest):
            raise ValueError('Invalid SHA-256 for ' + rel)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    path = PACKAGE / 'manifest.json'
    manifest = json.loads(path.read_text(encoding='utf-8'))
    validate_contract(manifest)
    actual = inventory()
    if args.check:
        if manifest.get('files') != actual:
            prior = manifest.get('files', {})
            changes = sorted(k for k in set(actual) | set(prior) if actual.get(k) != prior.get(k))
            raise SystemExit('Manifest mismatch: ' + ', '.join(changes))
        print(json.dumps({'valid': True, 'files': len(actual), 'proposal_url_assigned':
                          all(bool(t['proposal_url']) for t in manifest['tasks'])}))
    else:
        manifest['files'] = actual
        path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        print(json.dumps({'refreshed': True, 'files': len(actual)}))
