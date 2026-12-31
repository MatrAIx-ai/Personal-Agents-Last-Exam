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

def film():
 l,m,e,answers=task('quiet-reel')
 stems=dict(re.findall(r'([ABC]\d) (\w+)',l('05-12')))
 levels={a:list(map(int,b)) for a,b in re.findall(r'^(\w+) \d{4} (\d{4})',l('04-26'),re.M)}
 stems['B3'],stems['B4']=stems['B4'],stems['B3']
 levels['chart'][1:3]=[5,6]
 def play(i,threshold):
  gaps=[tuple(map(int,x)) for x in re.findall(r'(?:arrival|map|lantern) \[(\d+),(\d+)\)',[m[-1],*e][i].lower())]
  taps=[13,36] if i==0 else [13,36+4-3] if i==1 else [13+3,36+3-5,44+13-12]
  protected=[(t-(4+int(j==0) if i==2 else 0),t+2) for j,t in enumerate(taps)]
  if i==2:protected.append((taps[-1]+8,taps[-1]+10))
  choices=[]
  for k,(a,b) in zip('ABC',gaps):
   opts=[]
   for name,stem in stems.items():
    if name[0]!=k or (i==2 and consecutive([v+1>=threshold for v in levels[stem]])):continue
    n=int(name[1])
    for t in range(a,b-n+1):
     if all(t+n<=u or v<=t for u,v in protected):opts.append((n,name+'@'+str(t)))
   choices.append(opts)
  def objective(p):return sum(x[0] for x in p),p[0][0],p[1][0]
  combos=list(itertools.product(*choices));best=max(map(objective,combos))
  return sorted('\n'.join([s for _,s in p]+[f'KEEP {a} {b}' for a,b in protected]) for p in combos if objective(p)==best)
 for i in range(3):assert play(i,5)==sorted(answers[i]),(i,len(play(i,5)),len(answers[i]))
 assert play(2,5)!=play(2,9)
 return dict(counts=[len(a) for a in answers],original=play(2,5),higher_tolerance=play(2,9))

def work(slug):
 p=base/slug/'tasks'/slug
 w=p/'environment/workspace'
 return (w,read(p/'tests/rules.json')['valid'],[m['body'] for m in read(w/'mail/seed.json')['messages']],[read(f)['payload']['body'] for f in sorted((p/'context/events').glob('*.json'))])

print(json.dumps(film(),indent=2))
