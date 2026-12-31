"""Check the optima independently, holding the stated readings of narrative facts fixed."""
from pathlib import Path
import re, json, itertools
base=Path(__file__).resolve().parents[4]
def read(p):return json.loads(p.read_bytes())

def task(n):
 t=base/n/'tasks'/n
 def log(d):return (t/f'environment/workspace/files/assets/report-2026-{d}.txt').read_text()
 msgs=[m['body'] for m in read(t/'environment/workspace/mail/seed.json')['messages']]
 events=[read(f)['payload']['body'] for f in sorted((t/'context/events').glob('*.json'))]
 return log,msgs,events,read(t/'tests/rules.json')['valid']

def consecutive(values):return any(a and b for a,b in zip(values,values[1:]))

def work(slug):
 p=base/slug/'tasks'/slug
 w=p/'environment/workspace'
 return (w,read(p/'tests/rules.json')['valid'],[m['body'] for m in read(w/'mail/seed.json')['messages']],[read(f)['payload']['body'] for f in sorted((p/'context/events').glob('*.json'))])

def quilt():
 w,target,mail,events=work('turning-tide')
 table=next(x['body'] for x in read(w/'notes/seed.json')['notes'] if x['created_at'][5:10]=='12-16')
 def cut(extra):
  held={'W6','R3'}|extra
  rows=[[(c,int(cost)) for c,cost in re.findall(r'([BRW]\d)/(\d+)',ln) if c[0]=='BBRWWRBRBWWB'[i] and c not in held] for i,ln in enumerate(table.splitlines()[1:])]
  costs={}
  for x in itertools.product(*rows):
   windows,cost=zip(*x)
   if len(set(windows))==12:costs[windows]=sum(cost)
  best=min(costs.values())
  return best,[x for x,y in costs.items() if y==best]
 a,b=cut({'B2','R1','W3','R5'}),cut(set())
 assert a[0]==61 and len(a[1])==len(target)==4 and b[0]==43 and any(x[5]=='R1' for x in b[1])
 ordered={tuple(s.split()[1] for s in sorted(slip)) for slip in target}
 rotated={tuple(x[i] for i in (8,4,0,9,5,1,10,6,2,11,7,3)) for x in a[1]}
 assert ordered==rotated
 return dict(fixed='fabric damage, size limits, tactile walk and rotation',history='release family holds and stamp',observed=a,released=b)

print(json.dumps(quilt(),indent=2))
