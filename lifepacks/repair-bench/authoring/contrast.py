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
messages=read('environment/workspace/messages/seed.json')['messages']
rule=next(m['text'] for m in messages if m['id']=='debrief')
assert 'notebook' in mail['intake'] and 'C18' in mail['intake']
assert 'noon' in update and '15 uninterrupted' in mail['rule']
times=[int(h)*60+int(m) for h,m in re.findall(r'(\d\d):(\d\d)',update)]
from hashlib import sha256
root=t/'environment/workspace/mail'
papers={}
for item in read('environment/workspace/mail/catalog.json')['assets']:
    k=item['asset_id']
    r,=[m for m in read('environment/workspace/mail/seed.json')['messages'] if m['id']==item['subjects'][0]['object_id']]
    data=(root/item['storage']['path']).read_bytes()
    assert r['attachments']==[k] and item['integrity']==dict(bytes=len(data),sha256=sha256(data).hexdigest())
    papers[k]=data.decode()
assert len(papers)==11 and 'photo'in papers
assert 'unopened matching practice unit first' in papers['entry-2026-06-09']
assert 'automatic centre cross' in papers['entry-2026-08-12'] and 'circle indicating' in papers['entry-2026-08-12'] and 'Orchard' in papers['entry-2026-08-12']
assert 'learner the first attempt' in rule
def extract(receipt):
    def at(part):
        line,=[s for s in receipt.splitlines()if part in s]
        h,m=map(int,line[:5].split(':'))
        assert h<24 and m<60
        return 60*h+m
    return [at(key)for key in ('Camera original','drew a circle','job K4 accepted','removed his circle','K4 came out','Kim collected')]
def decide(receipt,count_marks=True):
    first,added,queued,removed,printed,seen=extract(receipt)
    if len(set([first,added,queued,removed,printed,seen]))<6:raise ValueError('ambiguous clock')
    if not (first<added<removed and first<queued<printed<seen):raise ValueError('inconsistent order')
    assert 'accepts a job' in receipt and 'looked at the picture' in receipt and 'No prior written guess' in receipt and 'No caption' in receipt
    twin=dict(re.findall(r'^(A[0-9]) / (C[0-9]+)$',papers['entry-2026-10-06'],re.M))['A6']
    start,overlap=times[-2],720-max(times[-2:])
    return dict(first=twin if count_marks and added<queued<removed else 'C18',start=start,overlap=overlap,complete=overlap>=15)
receipt=papers['photo']
actual=decide(receipt)
alternative=decide(receipt,False)
assert actual==dict(first='C23',start=700,overlap=5,complete=False)
assert alternative==dict(actual,first='C18')
assert decide(receipt.replace('15:57','15:52'))==alternative
assert decide(receipt.replace('15:57','16:02'))==alternative
print(json.dumps(dict(original=actual,alternative=alternative,change='Only explicit verbal clues count for the other mentor.',times=extract(receipt))))
