"""Cross-check the verifier and both histories against raw CSV and rational arithmetic."""
from pathlib import Path
from fractions import Fraction as Q
import csv,datetime,json,subprocess,re,hashlib
p=Path(__file__).resolve().parents[1]
t=p/'tasks'/p.name
w=t/'environment/workspace'
mail=json.loads((w/'mail/seed.json').read_bytes())
orders={x['id']:x for x in mail['messages'] if x['thread_id']=='thread-ops'}
assert set(orders)==set(['m-ops','m-orders','m-loan','m-draft'])
instruction=orders['m-ops']['body']
assert all(term in instruction for term in ('each weekly dispatch','final signed reservations','countersigned changes','own context length','QA still uses the August split'))
signed=orders['m-loan']['body']
assert 'fourth weekly dispatch' in signed and 'six CD-64 batches' in signed and 'Both sides signed' in signed
assert 'Draft only' in orders['m-draft']['body']
table=orders['m-orders']['body']
def register(text):
 head,fields,*lines=text.splitlines()
 assert 'distinct supervised tokens' in head
 assert fields=='Reservation | Team | Context length | Batches | Tokens per batch'
 assert len(lines)==2
 out={}
 for row in lines:
  code,name,length,count,per=row.split(' | ')
  assert code not in out and length in ['2k','8k'] and per.endswith('k')
  out[code]=(name,int(length[:-1]),int(count),1000*int(per[:-1]))
 return out
lanes=register(table)
assert lanes=={'CD-64':('Cedar',2,10,50000),'AS-37':('Aspen',8,5,100000)}
sheet=(w/'files/assets/plan.txt').read_text()
assert '2k for short and 8k for long' in sheet and 'linearly' in sheet
ordered=sorted(lanes,key=lambda code:lanes[code][1])
base_mix=[lanes[k][2]*lanes[k][3] for k in ordered]
assert 'credit AS-37 with the same volume' in signed
transfer_size=6*lanes['CD-64'][3]
assert transfer_size==300000==3*lanes['AS-37'][3]
assert 'October 21 terms remain in force' in orders['m-draft']['body']
for i,end,codes in [(7,'June 30',['CD-52','AS-25']),(8,'September 30',['CD-58','AS-31'])]:
 contract,=[m for m in mail['messages'] if end+', 2026' in m['body'] and 'Signed renewal' in m['body']]
 ledger=(w/f'files/assets/bench-{i}.txt').read_text().splitlines()
 rows=list(csv.DictReader(ledger[2:]))
 assert [r['reservation'] for r in rows]==codes
 data=register(contract['body'])
 assert list(data)==codes
 for r in rows:
  k=r['reservation']
  assert data[k][:2]==(('Cedar',2) if k.startswith('CD-') else ('Aspen',8))
  assert data[k][2:]==(int(r['batches']),int(r['per_batch']))
 assert sum(int(r['batches'])*int(r['per_batch']) for r in rows)==1000000
time=datetime.date(2026,11,23)
assert time.weekday()==0 and (time.day-1)//7+1==4
rows=list(csv.DictReader((w/'files/assets/export.txt').open()))
assert len(rows)==4 and all(int(r['known_replays'])==0 for r in rows)
audit=json.loads((t/'context/events/audit.json').read_bytes())
assert '100000 of the 500000 processed long tokens' in audit['payload']['body']
rate={(r['run'],r['lane']):Q(int(r['processed_tokens']),int(r['seconds'])) for r in rows}
post=rate.copy()
post['A17','long']=Q(400000,1250)
assert post['A17','long']==320
js="const {rates}=require(process.argv[1]);console.log(JSON.stringify([rates(300000),rates(0)]));"
cases=json.loads(subprocess.check_output(['node','-e',js,t/'tests/grade.cjs']))
for n,(target,transfer) in enumerate(zip(cases,[transfer_size,0],strict=True)):
 short=base_mix[0]-transfer
 long=base_mix[1]+transfer
 assert (short,long)==(target['short'],target['long'])
 def duration(table,system):
  return short/table[system,'short']+long/table[system,'long']
 baseline=duration(rate,'Baseline')
 assert baseline==target['base']
 for name,table,k in [('am',rate,'provisional'),('pm',post,'audited')]:
  seconds=duration(table,'A17')
  assert seconds==target[k]
  throughput=100*(baseline/seconds-1)
  cost=100*(seconds/baseline-1)
  assert abs(throughput-target[name]['throughput'])<1e-9
  assert abs(cost-target[name]['cost'])<1e-9
  print('week',4-n,'release term',name,'short',short,'long',long,'seconds',str(baseline),str(seconds),'throughput',str(throughput),'cost',str(cost))
assert (Q(90,60)-1)*100==50
print('PASS signed and control rates, kernel, audit and calendar')

