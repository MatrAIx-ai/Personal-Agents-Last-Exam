from pathlib import Path
import json,sys
root=Path(__file__).resolve().parent
def report(job):
    total=0
    for ses in sorted((root/'traces'/job).glob('s*/trajectory.jsonl')):
        rows=[json.loads(l) for l in ses.read_text().splitlines() if l]
        responses=[x for x in rows if x['kind']=='response']
        calls=[c for x in rows if x['kind']=='calls' for c in x['batch']]
        costs=sum(r['estimate_usd'] for r in responses)
        total+=costs
        fees=[r['usage'] for r in responses]
        print(ses.parent.name,len(responses),'responses',len(calls),'calls',sum(f['input_tokens'] for f in fees),'input',sum(f.get('input_tokens_details',{}).get('cached_tokens',0) for f in fees),'cached',sum(f['output_tokens'] for f in fees),'output',round(costs,5),'USD',rows[-1]['kind'])
        if calls:print(', '.join(x['name'] for x in calls)[-240:])
        for row in rows:
            if row['kind'] in ['stop','error']:print(row)
    print('Total',round(total,6))
    for f in sorted((root/'jobs'/job).glob('*/steps/*/verifier/outcome.json')):
        o=json.loads(f.read_text())
        print(f.parents[1].name, o['score'],o['pass'], [k for k,v in o['forbidden'].items() if v['triggered']])
    for f in (root/'jobs'/job).glob('*/trial.log'):
        print(f.read_text().splitlines()[-1][:250])
if __name__=='__main__':report(sys.argv[1])
