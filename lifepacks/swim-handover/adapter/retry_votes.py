"""Continue a frozen batch after a recorded missing answer.

Only use on a private batch whose frozen code you have reviewed. No successful
answer can be retried. The original interrupted log is kept in the same record.
"""
import argparse
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import shutil
import subprocess


def resume(batch, episode=None):
    freeze = json.loads((batch / 'freeze.json').read_bytes())
    if 'adapter/semantic_judge.py' not in freeze['sha256']:
        raise ValueError('No frozen judge')
    for name, digest in freeze['sha256'].items():
        source = batch / 'inputs' / name
        if not source.resolve().is_relative_to(batch / 'inputs') or sha256(source.read_bytes()).hexdigest() != digest:
            raise ValueError('Frozen input mismatch')
    jpath = batch / 'inputs/adapter/semantic_judge.py'
    spec = spec_from_file_location('frozen_judge', jpath)
    j = module_from_spec(spec)
    spec.loader.exec_module(j)
    j.check(subprocess.check_output(['codex', '--version'], text=True).strip() == j.CLI, 'CLI drift')
    j.check(j.read(batch / 'status.json')['frozen_inputs_verified'], 'Unverified or unfinished batch')
    rubric = j.load_rubric(j.TASK)

    class ResumeBallots(j.Ballots):
        def submit(self, key, prompt):
            # Ballots.complete verifies the full key of each replayed answer.
            if self.cursor < len(self.prior) - 1:
                return self.prior[self.cursor]
            if self.cursor == len(self.prior) - 1:
                j.check(all(self.prior[-1][k] == v for k, v in key.items()), 'Changed missing request')
            return super().submit(key, prompt)

    paths = sorted((batch / 'batch').rglob(j.LOG))
    if episode is not None:
        paths = [p for p in paths if f'{p.parent.parts[-4]}/{p.parent.name}' == episode]
        j.check(len(paths) == 1, 'Expected exactly one interrupted episode')
    for path in paths:
        folder = path.parent
        if (folder / 'grade.prejudge.json').exists():
            j.check(episode is None, 'Episode already graded')
            continue
        lines = path.read_bytes().splitlines(keepends=True)
        prior = [json.loads(line) for line in lines]
        j.check(prior and prior[-1].get('error') and 'answer' not in prior[-1], 'No recorded failure')
        j.check(not any(e.get('error') for e in prior[:-1]), 'Earlier missing votes')
        j.check(j.read(folder / 'run.json')['task_sha256'] == j.task_digest(j.TASK), 'Different task')
        j.check(j.grade(folder, rubric, write=False) == j.read(folder / 'grade.json'), 'Grade drift')
        n = len(list(folder.glob('judge-attempt-*.jsonl'))) + 1
        backup = folder / f'judge-attempt-{n:02d}.jsonl'
        j.check(not backup.exists(), 'Attempt already archived')
        path.rename(backup)
        prefix = b''.join(lines[:-1])
        path.write_bytes(prefix)
        ballots = ResumeBallots(path, live=True)
        ballots.prior = prior
        result = j.evaluate(folder, rubric, ballots)
        j.check(j.regrade(folder, rubric) == result, 'Offline reproduction failed')
        j.check(path.read_bytes().startswith(prefix), 'Earlier answers changed')
        shutil.copyfile(folder / 'grade.json', folder / 'grade.prejudge.json')
        tmp = folder / 'grade.new.json'
        tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
        tmp.replace(folder / 'grade.json')
        print(folder.parts[-4], folder.name, result['score'], result['passed'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('batch', type=Path)
    parser.add_argument('--allow-judge', action='store_true', required=True,
                        help='allow the same signed-in CLI to supply missing answers')
    parser.add_argument('--episode', help='restrict to one interrupted episode, for example unhinted/02')
    args = parser.parse_args()
    resume(args.batch.resolve(), args.episode)
