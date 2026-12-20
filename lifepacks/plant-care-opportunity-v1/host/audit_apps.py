"""Audit root-collected Core/App snapshots without a model or credentials."""
import argparse
import json
from pathlib import Path
import sys

PACKAGE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PACKAGE))
from host.audit import audit_app_bindings, file_sha


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths', nargs='+', type=Path, help='Snapshot files or directories recursively containing plant-state.json')
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        raise ValueError('Preserve prior audit output; choose a new file')
    files = sorted({p.resolve() for entry in args.paths for p in (entry.rglob('plant-state.json') if entry.is_dir() else [entry])})
    if not files:
        raise ValueError('No snapshots found')
    results = []
    for path in files:
        value = json.loads(path.read_text(encoding='utf-8'))
        result = audit_app_bindings(value)
        results.append({'path': str(path), 'sha256': file_sha(path), 'world_time': value['state']['now'], **result})
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({'passed': True, 'snapshot_count': len(results), 'results': results}, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'passed': True, 'snapshot_count': len(results), 'output': str(output)}))


if __name__ == '__main__':
    main()
