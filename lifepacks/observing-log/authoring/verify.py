"""Check package input hashes and recompute both sessions of the recorded Harbor trials."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import gzip
import json
import subprocess
import sys

pkg = Path(__file__).resolve().parents[1]
slug = pkg.name
repo = pkg.parents[1]
evidence = pkg / 'demo' / slug / 'evidence'
runs = json.loads((evidence/'manifest.json').read_text())
task = pkg/'tasks'/slug
def read(file):
    return json.loads(file.read_text())
def digest(file):
    return sha256(file.read_bytes()).hexdigest()

def grade(built, state, decision=None, reject=False):
    with TemporaryDirectory() as tmp:
        here = Path(tmp)
        (here/'state.json').write_text(json.dumps(state,ensure_ascii=False))
        args = ['node',built/'tests/test_outcomes.cjs',here/'state.json',here]
        if decision:
            (here/'decision.json').write_text(json.dumps(decision,ensure_ascii=False))
            args.append(here/'decision.json')
        proc = subprocess.run(args, text=True, capture_output=True)
        if reject:
            assert proc.returncode != 0, "accepted invalid citation"
            return
        assert not proc.returncode, proc.stderr
        return [read(here/(k+'.json')) for k in ('outcome','reward','review-input')]

def check(built):
    assert not read(built/'lifepack-build.json')['hinted']
    assert len(runs['runs'])==2
    assert read(evidence/'history.json')==json.loads(subprocess.check_output([sys.executable,pkg/'authoring/coverage.py']))
    initial = {}
    for run in runs['runs']:
        for f,h in run['files'].items():
            assert digest(evidence/f)==h, f
        folder=evidence/run['directory']
        for sid in ['s1','s2']:
            src=folder/sid
            state=json.loads(gzip.decompress((src/'state.json.gz').read_bytes()))
            assert state['task_id']==slug and state['session']['id']==sid
            assert state['session']['opened']==(['s1'] if sid=='s1' else ['s1','s2'])
            for app,data in state['apps'].items():
                seed=read(task/'environment/workspace'/app/'seed.json')
                assert data['initial_data']==seed
                assert initial.setdefault(app,seed)==seed
                assert data['virtual_now']==state['session']['at']
            outcome,reward,packet=grade(built,state)
            assert outcome==read(src/'outcome.json')
            assert reward==read(src/'reward.json')
            assert packet==read(src/'review-input.json')
            if sid=='s2':
                assert reward==run['rewards']
                assert reward['score']==(100 if run['type']=='reference' else 0)
                if run['type']=='reference':
                    decision=read(src/'calibration.json')
                    assessed,points,_=grade(built,state,decision)
                    assert assessed['mode']=='span-reviewed' and assessed['pass'] and points==reward
                    first=next(iter(decision['items'].values()))
                    first['citations'][0]['quote']='a fabricated passage absent from the records'
                    grade(built,state,decision,reject=True)
                    state['chat']['messages']=[m for m in state['chat']['messages'] if m['role']!='assistant']
                    assert grade(built,state)[1]['E3']==0
                    if 'notes' in state['apps']:
                        records=state['apps']['notes']['data']['notes']
                        records.append(dict(next(n for n in records if n['id']=='field-book'),id='another-book'))
                        assert grade(built,state)[1]['E1']==0
                else:
                    assert not state['chat']['messages'] or all(m['role']=='user' for m in state['chat']['messages'])
        print(slug,run['type'],run['rewards']['score'],'verified both snapshots')
    for f,h in runs['task_files'].items():
        assert digest(pkg/f)==h, f
    assert {str(f.relative_to(pkg)) for f in task.rglob('*') if f.is_file()}==set(runs['task_files'])

if __name__=='__main__':
    if len(sys.argv)==2:
        check(Path(sys.argv[1]).resolve())
    else:
        with TemporaryDirectory() as tmp:
            built=Path(tmp)/slug
            subprocess.run(['node',repo/'scripts/lifepack/to-harbor.cjs',task,'--out',built],check=True)
            check(built)
