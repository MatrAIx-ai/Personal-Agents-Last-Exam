# Derive a one-second counterfactual from the actual receipt and signed annex.
from pathlib import Path
import datetime as dt,json,re
root=Path(__file__).resolve().parents[2]/'tasks/fixture-swap-limit'
ms=json.loads((root/'environment/workspace/mail/seed.json').read_text())['messages']
annex=next(m['body'] for m in ms if m['id']=='annex')
carbon=json.loads((root/'context/events/carbon.json').read_text())['payload']['body']
bound=dt.datetime.fromisoformat(annex.split('strictly before ')[1][:19]+'-06:00')
raw=carbon.split('Original counter stamp ')[1].split('.')[0]
time=dt.datetime.fromisoformat(raw.replace(' CST','-06:00'))
expected=json.loads((root/'solution/reference.cjs').read_text().split('const answer=')[1].split(';')[0])
assert expected['qa']['service']=='HOLD'
assert expected['final']['service']==('KEEP' if time<bound else 'HOLD')
assert len(expected['initial']['required'])==3
assert len(expected['final']['required'])==(2 if time<bound else 3)
print('Counter stamp checked against annex.')
