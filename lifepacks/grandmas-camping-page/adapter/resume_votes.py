"""Resume interrupted voting from the first unavailable ballot. Keep every prior attempt."""
import importlib.util
import json
from pathlib import Path
import sys
import subprocess
from hashlib import sha256

def resume(path):
    frozen=path/'inputs'
    freeze=json.loads((path/'freeze.json').read_text())
    if not json.loads((path/'status.json').read_text())['frozen_inputs_verified']:
        raise ValueError('Use a completed batch')
    for k,v in freeze['sha256'].items():
        if sha256((frozen/k).read_bytes()).hexdigest()!=v:
            raise ValueError('Frozen inputs changed')
    judge=frozen/'adapter/dana_judge.py'
    if sha256(judge.read_bytes()).digest()!=sha256(Path(__file__).with_name('dana_judge.py').read_bytes()).digest():
        raise ValueError('Unexpected adjudicator')
    spec=importlib.util.spec_from_file_location('frozen_judge',judge)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.check(subprocess.check_output(['codex','--version'],text=True).strip()==module.CLI,'Unexpected CLI')
    original=module.Ballots.submit
    def continue_vote(self,key,prompt):
        if self.cursor<len(self.partial):
            item=self.partial[self.cursor]
            with self.path.open('a') as f:
                f.write(module.encoded(item)+'\n')
            return item
        return original(self,key,prompt)
    module.Ballots.submit=continue_vote
    rubric=module.load_rubric(module.TASK)
    for folder in [p.parent for p in sorted((path/'batch').rglob('grade.json'))]:
        if (folder/'grade.prejudge.json').exists():
            module.check(module.regrade(folder,rubric)==module.read(folder/'grade.json'),'Regrade mismatch')
            continue
        ballots=folder/module.LOG
        module.Ballots.partial=[]
        if ballots.exists():
            partial=[json.loads(line) for line in ballots.read_text().splitlines()]
            if not partial or not partial[-1].get('error') or any(b.get('error') for b in partial[:-1]):
                raise ValueError('Expected an interrupted ballot and valid preceding votes')
            backup=folder/f"interrupted-{len(list(folder.glob('interrupted-*.jsonl')))+1}.jsonl"
            ballots.rename(backup)
            module.Ballots.partial=partial[:-1]
        result=module.adjudicate(folder,module.TASK,rubric)
        print(folder.name,result['score'],result['passed'],flush=True)

if __name__=='__main__':
    if len(sys.argv)!=3 or sys.argv[1]!='--allow-judge':
        sys.exit('Supply --allow-judge and a trusted local batch')
    resume(Path(sys.argv[2]).resolve())
