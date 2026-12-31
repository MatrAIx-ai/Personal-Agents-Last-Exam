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

def race():
 l,m,e,answers=task('chase-ghost')
 q={}
 presets={int(i):p for i,p in re.findall(r'Q(\d+) ([A-G])\b',e[-1])}
 matrix={z[0]:dict(zip('ABCDEFG',map(int,z[2:].split()))) for z in e[-1].splitlines() if re.fullmatch(r'[A-G]( \d+){7}',z)}
 hardware={k:dict(v) for k,v in matrix.items()}
 for sheet in (base/'chase-ghost/tasks/chase-ghost/environment/workspace/files/assets/block-3.txt').read_text().strip().split('\n\n'):
  lines=sheet.splitlines()
  source=lines[0].split('outgoing ')[1][0]
  for row in lines[2:]:
   day,dest,extra=row.split()
   matrix[source][dest]+=int(extra)
 slopes={int(k):list(map(int,v.split())) for k,v in re.findall(r'^Q(\d+) ([\d ]+)$',l('04-26')+l('05-12'),re.M)}
 # July 30 is the Thursday of the C week. August 30 is the Sunday of the G week.
 raw={k:dict(v) for k,v in matrix.items()}
 def missing(day):
  return int(re.search('Flint (\\d+)',l(day))[1])
 matrix['C']['A']+=missing('08-05')
 matrix['G']['D']+=missing('09-10')
 daytime={k:dict(v) for k,v in matrix.items()}
 # The signed H21 exchange places N3 upstairs on duty. Quiet-mode clearance overlaps rest.
 for src in 'GE':
  for dst in 'AB':matrix[src][dst]=max(11,matrix[src][dst])
 # High mount and steel spring, short crank. Strip A, F after L31. Mast after the nickname swap.
 def run(i,limit):
  blocked=[k for k,s in slopes.items() if consecutive([abs(a-b)>limit for a,b in zip(s,s[1:])])]
  baseline=[30,67,94,130] if i==2 else [30,65,94 if i==0 else 95,130]
  valid=[]
  for k,(c,w,f) in q.items():
   if c!='S' or (i==2 and (k in blocked or k==28 or presets[k] in 'BF')):continue
   times=[a-sum(f[:j+1]) for j,a in enumerate(w)]
   red=[b-a>3 for a,b in zip(times,baseline)]
   if not consecutive(red):valid.append((times[-1],k,times[:4],[k for k,z in zip('ABCD',red) if z]))
  finish,lead,boards,red=min(valid)
  out=dict(run=f'Q{lead}',boards=boards,finish=finish,red=red)
  if i==2:
   def opt(seq):
    resets=[matrix[presets[x]][presets[y]] for x,y in zip((lead,)+seq,seq+(lead,))]
    return sum(resets),seq,resets
   _,seq,r=min(opt(x) for x in itertools.permutations(set(k for _,k,*_ in valid)-{lead}))
   out.update(queue=['Q'+str(x) for x in seq],resets=r)
  return out
 for i,text in enumerate([m[1],*e]):
  for line in text.splitlines():
   mo=re.search(r'Q(\d+) ([SRX]) ((?:\d+ ){5})/ ([\d ]+)',line)
   if mo:q[int(mo[1])]=[mo[2],list(map(int,mo[3].split())),list(map(int,mo[4].split()))]
  if i==1:q[12][2][1]=4;q[11][2][0]=0
  if i==2:q[13][0]='X';q[14][2][3]=3
  assert run(i,3)==answers[i][0],(run(i,3),answers[i][0])
 assert run(2,4)!=run(2,3)
 regular=run(2,3);higher=run(2,4)
 matrix=daytime
 normal=run(2,3)
 assert normal['resets']==[6,2,5,0,12]
 matrix=raw
 for x in 'GE':
  for y in 'AB':matrix[x][y]=max(11,matrix[x][y])
 prior=run(2,3);assert prior['resets']==[4,0,12,10,5]
 matrix=hardware
 assert run(2,3)['queue']==['Q20','Q24','Q21','Q25']
 return dict(original=regular,without_manual_backup=prior,without_quiet_agreement=normal,higher_tolerance=higher,without_recovery=run(2,3))

def work(slug):
 p=base/slug/'tasks'/slug
 w=p/'environment/workspace'
 return (w,read(p/'tests/rules.json')['valid'],[m['body'] for m in read(w/'mail/seed.json')['messages']],[read(f)['payload']['body'] for f in sorted((p/'context/events').glob('*.json'))])

print(json.dumps(race(),indent=2))
