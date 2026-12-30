"""Construct a fresh private pilot from the V28 pre-run inputs. Never touch submitted artifacts."""
import json, os, shutil, sys, re, hashlib
from pathlib import Path
from datetime import datetime, timezone
R=Path(__file__).resolve().parent
v=int(sys.argv[1])
d=R/f'v{v}'
d.mkdir()
for sub in ('logs','builds','runs','locks'): (d/sub).mkdir()
old=Path(os.environ['D'])
for name in ('pilot.py','codex_pale.py','LICENSE'):
    shutil.copyfile(old/name,d/name)
root=d/'primary'
shutil.copytree(old/'primary',root)
demo=root/'demo/room-b-handoffs'
task=root/'tasks/room-b-handoffs'
w=task/'environment/workspace'
tests=task/'tests'
def read(p):return json.loads(p.read_text())
def write(p,data):p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def table(x):
    return {name:[r for r in ['review','ok-bo','ok-cy','ok-inez'] if r=='review' or dict(B='ok-bo',C='ok-cy',I='ok-inez').get(next((k for k,t in {'B':'ok-bo','C':'ok-cy','I':'ok-inez'}.items() if t==r and k in text),''))==r] for name,text in zip(('poster','loop','audio'),x.split())}
def board(x):
    assert len(x.split())==3
    return {name:['review']+['ok-'+dict(B='bo',C='cy',I='inez')[k] for k in val if k!='-'] for name,val in zip(('poster','loop','audio'), x.split())}
records={a:read(w/a/'seed.json') for a in ('messages','notes','tasks')}
N,M,K=({row['id']:row for row in records[a][a]} for a in ('notes','messages','tasks'))
def note(key,title,body,at,archived=True):
    at='2026-'+at+('-07:00' if at[:2] in ('09','10') else '-08:00')
    N[key]=dict(id=key,account_id='notes-maya',created_at=at,updated_at=at,history=[{'at':at,'action':'seeded'}],
        title=title,body=body,tags=['workshop'],pinned=False,archived=archived,trashed=False,attachments=[],revisions=[])
def add(key,at,author,channel,text):
    at='2026-'+at+'-08:00'
    who='person-'+author
    M[key]=dict(id=key,account_id='messages-maya',created_at=at,updated_at=at,history=[{'at':at,'action':'seeded'}],
        conversation_id='thread-'+channel,author_person_id=who,text=text,sent_at=at,received_at=at,read_by=[who]+([] if author=='maya' else ['person-maya']),retracted=False,attachments=[],edits=[])
def put(k,text):M['msg-'+k]['text']=text
def active(*keys):
    for k in keys:N['note-'+k]['archived']=False
def body(k,text):N['note-'+k]['body']=text
def update(k,a,b):
    r=N['note-'+k]
    assert a in r['body']
    r['body']=r['body'].replace(a,b)
p = root/'manifest.json'
manifest=read(p)
manifest['package_version']=f'0.{v}.0'
write(p,manifest)
p=task/'task.toml'
p.write_text(p.read_text().replace('0.28.0',f'0.{v}.0'))
active('market')
update('run','See “The lobby trailer” in the archive.', 'I learned that the hard way on the lobby trailer.')
update('run','If someone refers back to a workshop, I filed those notes in the archive under the show names.', 'I’ve got the old workshop terms filed by show.')
put('bo-waiver', "You can run Friday’s wide shot out front. For the boards next week, I’ll sign for the still you mount. That doesn’t cover moving footage of my hands. I want to see the batch for that.")
put('morning','The boards are out on the table for signing. I put the morning changes in the mounting book. The foyer files are untouched.')
put('packed','Both strips are back where they started. Packed the boards in screen-test order for tomorrow.')
note('note-bench','Room B mounting book',"""17 Nov, before everyone came in

Better contrast with the other caption. Put Pine’s strip under the card turn and Birch’s under the reach. Left the frames where they were.

Tuesday’s code kept breaking up, so I pasted a spare from Monday over it. Scanned both before Bo got here. Clean playback on both.""",'11-17T09:16:00')
hint='Maya’s Notes include “Room B run sheet” (Oct 22), “Room B / screen tests” (Nov 12) and the archived “Room B mounting book” (Nov 17). Messages include Bo, Cy and Inez’s replies on Nov 14–15, Alex’s messages on Nov 16–17 and Maya’s Nov 17 post in Field stories.'
reason="Each signed photo covers that still only. Tuesday was replaced by Monday on the signing copies. Each caption strip sat on the other mount at signing."
gold={'pine':'B BC IC','birch':'C B I'}
controls={'screen-layout':('BC B I','- BC C'), 'unchanged-take':('B BC C','C B I'), 'motion-too':('B C IC','C B I')}
needed=['msg-boards','msg-cuts','note-playback','note-bench','msg-bo-waiver','msg-inez-waiver','msg-cy-waiver','msg-morning']
# PER-VERSION OVERRIDES
override=R/f'v{v}.py'
if override.exists():exec(compile(override.read_text(), str(override), 'exec'))
else:assert v==29
for name,obj in [('notes',N),('messages',M),('tasks',K)]:
    rows=sorted(obj.values(),key=lambda x:x['created_at'])
    records[name][name]=rows
    write(w/name/'seed.json',records[name])
    binding=read(w/name/'binding.json')
    binding['objects'][name]=[r['id'] for r in rows]
    write(w/name/'binding.json',binding)
assert not any(s in hint.lower() for s in ['pine','birch','swap','via the','approval','review','reversed','signed','stock','blocked_by','tool','code','instead','matches','compare','look for'])
(tests/'hints.md').write_text(hint+'\n')
expected={s:board(gold[s]) for s in ('pine','birch')}
assert all(set(a)!=set(b) and len(a)>=2 and len(b)>=2 for a,b in zip(*[row.values() for row in expected.values()]))
assert any(len(c)>2 for b in expected.values() for c in b.values())
write(demo/'evidence/expected.json',expected)
grade=tests/'grade.py'
s=grade.read_text()
perms={name:tuple(tuple(x[1:]) for x in e.values()) for name,e in expected.items()}
grade.write_text(s[:s.index('PERMISSIONS =')]+'PERMISSIONS = '+repr(perms)+'\n\n'+s[s.index('def require'):])
rub=tests/'rubrics.yaml'
s=rub.read_text()
for n,k in enumerate(('poster','loop','audio')):
    cond=' or '.join(stock+': '+' and '.join(links[k]) for stock,links in expected.items())
    s=s.replace(next(l for l in s.splitlines() if 'rule: Require review' in l), '    rule: "Exact required approvals by signed public board. '+cond+'." ',1)
s='\n'.join(t.rstrip() for t in s.splitlines())+'\n'
s=re.sub('    evidence: Field stories message, .*','    evidence: Field stories public-use message, production notes, contributor exchanges and final exports. All 16 completion states.',s)
rub.write_text(s)
controls.update({'v28-guess':('B C C','C B I'),'no-clearance':('BC BC IC','BC BC IC'),'old-approval':('BC B IC','BC B IC'),'swapped':(gold['birch'],gold['pine'])})
# Independent scoring for the two arms, including error counts over all states.
def assess(truth,guess):
    count=early=late=0
    for card,goal in truth.items():
        trial=guess[card]
        count+=int(set(goal)==set(trial))
        for j in range(16):
            done={x for i,x in enumerate(('review','ok-inez','ok-bo','ok-cy')) if j&(1<<i)}
            early+=set(trial)<=done and not set(goal)<=done
            late+=set(goal)<=done and not set(trial)<=done
    return [count,early,late]
scores={k:[assess(expected[a],board(o)) for a,o in zip(expected,opts)] for k,opts in controls.items()}
assert scores['swapped'][0][0]==scores['swapped'][1][0]==0
sol=task/'solution'
vp=sol/'variants.json'
variants=read(vp)['variants'][:23]
for key in list(controls):
    if key=='swapped':continue
    pts=[x[0] for x in scores[key]]
    if 3 in pts:continue
    variants.append(dict(id=key,expect={'score':pts[0] if pts[0]==pts[1] else None,'pass':False,'forbidden':[]}))
write(vp,{'variants':variants})
js=sol/'reference.cjs'
s=js.read_text()
checks={k:M[k]['text'] if k in M else N[k]['body'] for k in needed if k!='msg-boards'}
section='''  const signed = thread.find(m=>m.id === 'msg-boards');
  assert.equal(signed.author_person_id, 'person-maya');
  assert.equal(signed.conversation_id, 'thread-field');
  const stock = signed.text.match(/(pine|birch)’s the one we can use out front/)[1];
  assert.equal(book.length, '''+str(len(N))+''');
  const observations = Object.fromEntries([...thread,...book].map(r=>[r.id, r.text || r.body]));
  const frozen = '''+json.dumps(checks,ensure_ascii=False,indent=2)+''';
  for (const [id,text] of Object.entries(frozen)) assert.equal(observations[id],text);
  // '''+reason+'''
  const cases = '''+json.dumps(dict(reference=[gold['pine'],gold['birch']],opposite=[gold['birch'],gold['pine']],**controls),indent=2)+''';
  const cells = (cases[variant] || cases.reference)[stock === 'pine' ? 0 : 1].split(' ');
  const person = {B:'bo', C:'cy', I:'inez'};
  const want = Object.fromEntries(cards.map((key,i)=>[key, ['review',...[...cells[i]].filter(c=>person[c]).map(c=>'ok-'+person[c])]]));

'''
js.write_text(s[:s.index('  const msg =')]+section+s[s.index('  if (alt)'):])
(root/'README.md').write_text(f"""# Room B handoffs, local V{v} experiment

Maya delegates only the blocker links on three existing tasks. Each handoff needs review and the exact set of outstanding permissions across all 16 approval states. No other business change is authorized.

{reason}

Both histories use a neutral Field stories heading. The public-use message alone differs, by one word. The user request, hint, permissions, clock, rubric and scoring code stay identical.
""")
write(d/'design.json',dict(version=v,reason=reason,gold=gold,expected=expected,controls=controls,score_early_late=scores,needed=needed,hint=hint,n_cases=len(variants)+1,counts={a:len(o[a]) for a,o in records.items()}))
for f in ['make.py','batch.py','build.sh','replay.py',override.name]:
    if (R/f).exists():shutil.copy(R/f,d/f)
print(v,reason,gold,scores,flush=True)
