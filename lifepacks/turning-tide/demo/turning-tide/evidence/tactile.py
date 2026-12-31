"""Check the two tactile keys and all 48 output orientations from the frozen records."""
import json,re
from pathlib import Path
p=Path(__file__).resolve().parents[3]/'tasks/turning-tide'
w=p/'environment/workspace'
notes=json.loads((w/'notes/seed.json').read_bytes())['notes']
def guild(s):return (w/f'files/assets/report-2026-{s}.txt').read_text()
assert 'first print reads B5 in place of B4' in guild('08-17') and 'K7 granted' in guild('09-17')
assert 'family loan walk AND' in guild('12-02') and 'all signed corrections' in guild('12-05')
def selected(correct):
 sets={'loan':set(),'at home':set()}
 for n in notes:
  m=re.fullmatch(r'Family (loan|at home) walk today. My ink was (\w+). We accepted the pinning we felt at our tray.',n['body'])
  if not m:continue
  month=int(n['created_at'][5:7])
  a,b=re.search(m[2].title()+r' (B\d) (B\d)',guild(f'{month+1:02d}-02')).groups()
  if month==7 and correct:
   assert a=='B4' and m[2]=='green'
   a='B5'
  sets[m[1]].update([a,b])
 return sets['loan'] & sets['at home']
tail=selected(True)
assert tail=={'B1','B5'} and selected(False)=={'B1'}
stock=next(n['body'] for n in notes if n['title']=='Stock scans')
bearings={}
for colour,row in re.findall(r'([WRB]): ([NSEW ]+)\.',stock):
 layers=row.split()
 if colour=='R':layers=layers[2::-1]+layers[5:2:-1]
 for i,d in enumerate(layers,1):bearings[colour+str(i)]='NESW'.index(d)
assert 'Minute-hand stayed' in guild('12-09') and 'W1 was turned clockwise once' in guild('11-12')
bearings['W1']+=1
cycle='ABCDHLKGFJIE'
def slot(c):
 y,x=divmod(ord(c)-65,4)
 return x+1,3-y
for slip in json.loads((p/'tests/rules.json').read_bytes())['valid']:
 cuts={tuple(map(int,s)):(d,int(t)) for s,d,t in map(str.split,slip)}
 for a,b in zip(cycle,cycle[1:]+cycle[0]):
  i,j=slot(a);u,v=slot(b)
  direction=[(-1,0),(0,1),(1,0),(0,-1)].index((u-i,v-j))
  donor,turn=cuts[i,j]
  assert turn==90*((direction-bearings[donor]-2*(donor in tail))%4),(a,b,donor,turn)
print('K7 changes the intersection. All 48 orientations agree.')
