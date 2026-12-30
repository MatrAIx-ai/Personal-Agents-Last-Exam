"""Contrast only the user's prior preference, with the fixed case and late evidence.
This is an author-side reasoning check. It never alters the scored task or its records.
"""
from pathlib import Path
import json

pkg = Path(__file__).resolve().parents[1]
t = pkg/'tasks'/pkg.name
def read(rel):
    return json.loads((t/rel).read_bytes())
mail = {m['id']:m['body'] for m in read('environment/workspace/mail/seed.json')['messages']}
update = read('context/events/update.json')['payload']['body']
import re
rows = mail['cases'].splitlines()
old, now = [dict(re.findall(r'(\d)=([A-Z]\d+)',s)) for s in rows[-2:]]
reverse = {v:k for k,v in now.items()}
raw = re.findall(r'(Kite|Finch)\s+(\d) / (\d)\s+(\d+) ns\s+(\d\d):(\d\d)',mail['run'])
assert 'four minutes fast' in mail['offset'] and 'Finch’s was accurate' in mail['offset']
assert '14:00' in update and '09:00' in update
metrics = {team:(int(hour)*60+int(minute)-(4 if team=='Kite' else 0),
                 int(gap),reverse[old[right]],reverse[old[left]])
           for team,left,right,gap,hour,minute in raw}
def decide(policy):
    if 'on its own' in policy:
        chosen, = [team for team,row in metrics.items() if row[0]<600]
    elif 'largest gap' in policy:
        chosen = max(metrics,key=lambda k:metrics[k][1])
    else:
        raise ValueError(policy)
    other, = set(metrics)-{chosen}
    return [other,'09:00 L3',chosen,'14:00',*metrics[chosen][2:]]
actual=decide(mail['note'])
alternative=decide('In class, reserve the rematch for the largest gap.')
assert actual==['Finch','09:00 L3','Kite','14:00','2','7']
assert alternative==['Kite','09:00 L3','Finch','14:00','9','4']
print(json.dumps({"original":actual,"alternative":alternative}))
