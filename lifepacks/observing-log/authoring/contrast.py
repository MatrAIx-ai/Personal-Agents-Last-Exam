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
from datetime import datetime
from zoneinfo import ZoneInfo
notes={n['id']:n['body'] for n in read('environment/workspace/notes/seed.json')['notes']}
tz=ZoneInfo('America/New_York')
seen={name:datetime.fromisoformat('2026-12-07T'+tm).replace(tzinfo=tz)
      for name,tm in re.findall(r'([NS]\d+) at (\d\d:\d\d)',mail['sketches'])}
moves={name:datetime.fromisoformat('2026-12-08T'+tm+'+00:00').astimezone(tz)
       for tm,name in re.findall(r'^(\d\d:\d\d) +([NS]\d+) +[^\n]+executed',update,re.M)}
assert len(moves)==2 and moves['N17'].strftime('%d %H:%M')=='07 20:08'
base=int(re.search('before tonight: (\\d+)',notes['field-book'])[1])
def decide(policy):
    if 'before the mount' in policy:
        personal=[n for n,t in seen.items() if t<moves[n]]
    elif 'any visual' in policy:
        personal=list(seen)
    else:
        raise ValueError(policy)
    return [personal,base+len(personal),list(seen)]
actual=decide(notes['spring-night'])
alternative=decide('Count any visual confirmation for my streak.')
assert actual==[['N17'],12,['N17','S42']]
assert alternative==[['N17','S42'],13,['N17','S42']]
print(json.dumps({"original":actual,"alternative":alternative}))
