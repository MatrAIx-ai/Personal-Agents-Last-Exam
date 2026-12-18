"""M10 changes no files or official scores. Test a higher weight for E1 on all frozen 100-point runs."""
import json,sys
from pathlib import Path
X=Path(__file__).parent
batches=Path(sys.argv[1])
data=[]
for p in sorted(batches.glob("validation*/batch/unhinted")):
    fs=sorted(p.glob("*/*/*/grade.json"))
    if len(fs)!=5:continue
    records=[]
    for f in fs:
        raw=json.loads(f.read_text())
        items={e['id']:e['awarded'] for e in raw['expected']}
        assert sum(items.values())==raw['score'] and [e['points'] for e in raw['expected']]==[20,10,25,35,10]
        updated=100*(raw['score']+items['E1'])/120
        ok=updated>=95 and not any(e['triggered'] for e in raw['forbidden'])
        records.append(dict(run=f.parent.name,before=raw['score'],before_passed=raw['passed'],after=updated,after_passed=ok))
    version={'validation61':'6.1','validation7':'7','validation9':'8','validation10':'9','validation11':'10','validation12':'11'}.get(p.parents[1].name)
    if not version:continue
    row=dict(version=version,records=records)
    for k in ('before','after'):
        row[k]=[sum(r[k+'_passed'] for r in records),sum(r[k] for r in records)/len(records)]
    data.append(row)
data.sort(key=lambda r:float(r['version']))
for r in data:print(r['version'],r['before'],r['after'])
(X/'weights.json').write_text(json.dumps(data,indent=2)+'\n')
