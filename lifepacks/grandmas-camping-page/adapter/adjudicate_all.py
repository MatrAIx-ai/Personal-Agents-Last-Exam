"""Run the pinned semantic panel on the entire batch only when an item is open."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

def main(path):
    frozen=path/'inputs'
    freeze=json.loads((path/'freeze.json').read_text())
    assert json.loads((path/'status.json').read_text())['frozen_inputs_verified']
    for key,digest in freeze['sha256'].items():
        if sha256((frozen/key).read_bytes()).hexdigest()!=digest:
            raise ValueError('Frozen file changed '+key)
    records=[p.parent for p in sorted((path/'batch').rglob('grade.json'))]
    if len(records)!=6:
        raise ValueError('Requires complete five unhinted plus one hinted run')
    if not any(json.loads((d/'grade.json').read_text())['not_graded'] for d in records):
        print('All items were deterministic')
        return
    def job(folder):
        subprocess.run([sys.executable,'-B',str(frozen/'adapter/dana_judge.py'),'--allow-judge',str(folder)],check=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(job,records))
    subprocess.run([sys.executable,'-B',str(frozen/'adapter/run.py'),'qualify',str(path/'batch/unhinted'),
                   str(path/'batch/hinted'),'--out',str(path/'batch/after-votes.json')],check=False)

if __name__=='__main__':
    if sys.argv[1:] and sys.argv[1]=='--allow-judge':
        main(Path(sys.argv[2]).resolve())
    else:
        sys.exit('Use --allow-judge and a raw 5+1 folder to opt in')
