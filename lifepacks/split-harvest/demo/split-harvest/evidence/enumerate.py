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

def coffee():
 w,target,mail,events=work('split-harvest')
 aliases={k:(int(n),v) for k,n,v in re.findall(r'(\w+) = Mill (\d+) / (\w+)',mail[0])}
 bags={}
 for row in mail[2].splitlines()[1:]:
  key,lot,process,roast,rating=row.split()
  fix=re.search(r'\b'+key+r' is (?:from )?(\w+)',events[1])
  if fix:
   if fix[1] in aliases:lot=fix[1]
   else:roast=fix[1]
  bags[key]=(*aliases[lot],roast,process in ['Wet','River'],int(rating))
 def optimum(repeat):
  candidates={}
  for a,b in itertools.permutations(bags,2):
   x,y=bags[a],bags[b]
   if x[:3]!=y[:3] or x[3] or not y[3] or y[2]!='medium':continue
   if not repeat and x[0] in (19,20,24):continue
   candidates[a,b]=(min(x[-1],y[-1]),x[-1]+y[-1])
  return [dict(S=a,B=b) for (a,b),v in candidates.items() if v==max(candidates.values())]
 assert optimum(False)==target[-1] and optimum(True)==[dict(S='K13',B='K12')]
 return dict(fixed='pass restrictions and relabeling',history='shared tasting exclusions',observed=optimum(False),repeat_friendly=optimum(True))

print(json.dumps(coffee(),indent=2))
