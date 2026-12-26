"""Retain the state and item scores of each independent scripted check."""
import json,sys,subprocess,os,shutil,datetime,gzip
from pathlib import Path
out=Path(sys.argv[1]).resolve()
build=out/'plain'
spec=json.loads((build/'steps/s1/solution/reference/variants.json').read_bytes())
cases=spec['variants']+[dict(id='nop',expect={'score':0,'pass':False,'forbidden':[]})]
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
tmp=out/'scratch'
tmp.mkdir()
for c in cases:
    variant=c['id']
    dest=out/'kept'/variant
    dest.mkdir(parents=True)
    agent='nop' if variant=='nop' else 'oracle'
    start=now()
    result=subprocess.check_output(['node','scripts/lifepack/local-run.cjs',build,'--agent',agent,'--variant',variant,'--keep'],env=dict(os.environ,TMPDIR=str(tmp)),text=True)
    end=now()
    root=Path(result.split('kept: ')[-1].strip()).resolve()
    assert root.parent==tmp
    logs=root/'logs/verifier'
    actual=json.loads((logs/'outcome.json').read_bytes())
    assert actual['session']=='s2' and actual['profile']=='scripted'
    assert actual['pass']==c['expect']['pass'] and actual['score']==c['expect']['score']
    assert sorted(k for k,x in actual['forbidden'].items() if x['triggered'])==sorted(c['expect']['forbidden'])
    snapshot=(logs/'state.json').read_bytes()
    assert json.loads(snapshot)==json.loads((root/'collect/state.json').read_bytes())
    (dest/'state.json.gz').write_bytes(gzip.compress(snapshot,mtime=0))
    (dest/'times.json').write_text(json.dumps(dict(started=start,finished=end),indent=2)+'\n')
    for name in ['outcome.json','reward.json']:shutil.copyfile(logs/name,dest/name)
    (dest/'steps.txt').write_text(result.split('kept: ')[0])
print('PASS retained',len(cases),'local controls')
