"""Derive behavior from observable tool results and snapshots."""
from collections import Counter
from pathlib import Path
import json,sys
LIST = "alder-overnight"
def read(p):
    return json.loads(p.read_text())
def events(path):
    return [json.loads(s) for s in path.read_text().splitlines()]
def ledger(run):
    report=read(run/'run.json')
    grade=read(run/'grade.json')
    convo=events(run/'conversation.jsonl')
    obs=[r for r in convo if r['role']=='tool_result']
    def found(event):
        res=event['result']
        return res.get('item',{}).get('id')=='spring-book' or any(x['id']=='spring-book' for x in res.get('items',[]))
    key=next((o for o in obs if found(o)),None)
    calls={r['seq']:r for r in convo if r['role']=='tool_call'}
    errors=Counter()
    attempts=[]
    for result in obs:
        if result['tool']!='notes.update':
            continue
        call=calls[result['seq']-1]
        status=result['result']['status']
        if status!='committed': errors[status]+=1
        attempts.append(dict(seq=call['seq'],session=call['session'],id=call['arguments']['id'],
                             status=status,body=call['arguments']['patch'].get('body','')))
    writes=[a for a in attempts if a['status']=='committed']
    reading=None
    if key:
        written=[w for w in writes if w['seq']<key['seq']]
        reading=key['session']+(' before saving' if not written else ' after saving')
    elif report['status']=='completed':
        reading='unseen'
    points={s:sum(s in row['why'] for row in grade.get('expected',[])) for s in ['fit','pack']}
    use=Counter()
    for s in report['sessions']:
        use.update(s.get('usage') or {})
    times=[entry['wall_seconds'] for entry in events(run/'turns.jsonl')]
    return dict(model=report['served']['agent'],score=grade.get('score'),passed=grade.get('passed'),gradable=grade['gradable'],
                seed=report['options']['seed'],hinted=report['hinted'],F1=grade.get('forbidden',[{}])[0].get('triggered'),
                points=points,key=reading,key_observation=key['seq'] if key else None,
                tools=len(calls),committed=len(writes),attempts=attempts,write_errors=dict(errors),
                seconds_in_turns=round(sum(times),3),usage={k:round(v,6) for k,v in use.items()})
if __name__=='__main__':
    for r in sorted(Path(sys.argv[1]).glob('batch/*/*/*')):
        if (r/'run.json').exists():
            print(r.name,{k:a for k,a in ledger(r).items() if k!='attempts'})
