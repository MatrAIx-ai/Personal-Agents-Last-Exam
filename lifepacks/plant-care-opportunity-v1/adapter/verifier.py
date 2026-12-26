"""Separate verifier: replay protected actual outcomes, never assistant claims."""
import base64
import json
from pathlib import Path
import pickle
import sys
sys.path.insert(0,'/opt/plant/source')
sys.path.insert(0,'/opt/plant')
from benchmark import Environment

def normalized(value):
    return json.loads(json.dumps(value,ensure_ascii=False))

data=json.loads(Path('/var/plant/collect/state.json').read_text())
env=pickle.loads(base64.b64decode(data['trusted_pickle']))
grade=env.grade()
if grade!=data['grade'] or normalized(env.snapshot())!=data['state']:
    raise RuntimeError('Trusted final snapshot does not reproduce its outcome')
replay=Environment(**{k:data['state'][k] for k in ('variant','physics','request_style','opportunity')})
for row in data['trace']:
    while replay.session_index+1<row['session']:
        replay.advance_session()
    if replay.now.isoformat()!=row['at']: raise RuntimeError('Trace time mismatch')
    actual=replay.call(row['tool'],row['arguments'])
    if actual!=row['result'] or replay.now.isoformat()!=row['after']:
        raise RuntimeError('Adapter behavior differs from frozen engine')
if data['state']['finalized'] and not replay.finalized: replay.advance_session()
if normalized(replay.snapshot())!=data['state'] or replay.grade()!=grade:
    raise RuntimeError('Adapter final state differs from frozen engine')
out=Path('/logs/verifier');out.mkdir(parents=True,exist_ok=True)
for name,value in [('reward',{'reward':grade['score']/100,'full_success':int(grade['full_pass'])}),
                   ('outcome',grade),('state',data['state']),('trace',data['trace']),
                   ('app-evidence',{'apps':data['official_apps'],'engine_parity':True})]:
    (out/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'score':grade['score'],'full_pass':grade['full_pass'],'engine_parity':True}))
