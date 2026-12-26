"""From the pinned PALE root, run the offline suite in a temporary checkout of this package."""
import json
import pathlib
import shutil
import subprocess
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACK = HERE.parents[1]
EVIDENCE = PACK / 'demo/one-family-ride/evidence'
TOOLS = pathlib.Path('scripts/lifepack')


def node(*args):
    result = subprocess.run(['node', *args], text=True, stdout=subprocess.PIPE, check=True)
    return result.stdout


def main():
    node(TOOLS / 'manifest.cjs', PACK, '--check')
    node(HERE / 'language-test.cjs')
    history = subprocess.check_output(['python3', HERE / 'history.py'], text=True)
    if json.loads(history) != json.loads((EVIDENCE / 'history.json').read_text()):
        raise RuntimeError('History differs from the report')
    small = json.loads(node(HERE / 'replay.cjs'))
    if small != json.loads((EVIDENCE / 'messages.json').read_text()):
        raise RuntimeError('Messages evidence changed')
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        for kind in ['base', 'paired', 'hint']:
            package = root / ('source-' + kind)
            shutil.copytree(PACK, package)
            directory = package / 'authoring/one-family-ride'
            task = package / 'tasks/one-family-ride'
            if kind == 'paired':
                node(directory / 'seed.cjs', '--paired')
                changed = [str(p.relative_to(package)) for p in task.rglob('*') if p.is_file()
                           and p.read_bytes() != (PACK / p.relative_to(package)).read_bytes()]
                if changed != ['tasks/one-family-ride/environment/workspace/messages/seed.json']:
                    raise RuntimeError(changed)
                first, second = [json.loads((p / changed[0]).read_text()) for p in (PACK, package)]
                first['messages'][0]['text'] = second['messages'][0]['text']
                if first != second:
                    raise RuntimeError('Paired data differs outside the agreement')
                node(TOOLS / 'manifest.cjs', package)
            built = root / kind
            node(TOOLS / 'to-harbor.cjs', task, '--out', built, *(['--hinted'] if kind == 'hint' else []))
            node(directory / 'install.cjs', built)
            for log in sorted(EVIDENCE.glob(kind + '-*.log')):
                variant = log.stem[len(kind)+1:]
                actual = node(TOOLS / 'local-run.cjs', built, '--agent',
                              'nop' if variant == 'nop' else 'oracle', '--variant', variant)
                if actual.strip() != log.read_text().strip():
                    raise RuntimeError(log.stem + ' changed\n' + actual)
                print('PASS', log.stem, flush=True)


if __name__ == '__main__':
    main()
