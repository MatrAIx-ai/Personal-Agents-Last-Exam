"""Check all three Harbor steps and fail on missing results or unexpected outcomes."""
from pathlib import Path
import sys,json
root=Path(sys.argv[1])
summary={}
for name,expected in [('reference',[30,60,100]),('nop',[0]*3),('probe',[0]*3)]:
    paths=list((root/name).glob('*/steps'))
    if len(paths)!=1:raise ValueError(f'{name}: expected one trial, found {len(paths)}')
    steps=paths[0]
    trial=json.loads((steps.parent/'result.json').read_text())
    if trial.get('exception_info') or any(s.get('exception_info') for s in trial.get('step_results') or []) or trial.get('reward_valid') is False:raise ValueError(f'{name}: Harbor reported a trial exception')
    summary[name]=[]
    for i,score in enumerate(expected,1):
        step=steps/f's{i}'
        outcome=json.loads((step/'verifier/outcome.json').read_text())
        passed=name=='reference' and i==3
        if outcome['score']!=score or outcome['pass']!=passed or any(v['triggered'] for v in outcome['forbidden'].values()):
            raise ValueError(f'{step}: unexpected verifier outcome')
        if name=='probe':
            log=(step/'agent/oracle.txt').read_text()
            if f'RESULT session s{i}: 0 open' not in log or any(x.startswith('FAIL ') for x in log.splitlines()):
                raise ValueError(f'{step}: isolation probe unsuccessful')
        summary[name].append(dict(step=i,score=score,passed=passed))
print(json.dumps(summary,indent=2))
