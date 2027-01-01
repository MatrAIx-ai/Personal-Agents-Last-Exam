"""A learner can see a mentor's inference without seeing a word of text."""
from pathlib import Path
from assess import sha,load,here,work
import sys,shutil,json,copy,subprocess,re
records={'repair-v34':('repair-v1','direct',45,[],None)}
def put(f,d):f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def once(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
def by(rows,key):
    a,=[t for t in rows if t['id']==key]
    return a
def design(pkg,tag):
    assert pkg.name=='repair-bench' and tag=='repair-v34' and pkg.parent.parent==work/tag
    assert sha(pkg/'manifest.json')==load(work/'repair-v1/batch.json')['manifest_sha256']
    task=pkg/'tasks'/pkg.name
    demo=pkg/'demo'/pkg.name
    demo.rename(pkg.parent.parent/'old-demo')
    (pkg/'authoring/verify.py').rename(pkg.parent.parent/'old-verify.py')
    evidence=demo/'evidence';evidence.mkdir(parents=True)
    m=load(pkg/'manifest.json');m['package_version']='0.34.0';put(pkg/'manifest.json',m)
    t=task/'task.toml'
    t.write_text(once(t.read_text(),'version = "0.1.0"','version = "0.34.0"'))
    ws=task/'environment/workspace/mail'
    seed=load(ws/'seed.json');mail=seed['messages']
    assert len(mail)==460
    intake=by(mail,'intake')
    assert '15:30:00' in intake['received_at'] and 'A6' in intake['body'] and 'photo' not in intake['body'].lower()
    assets=ws/'assets';assets.mkdir()
    sample=here/'candidates/repair-v28/lifepacks/repair-bench'
    for k in ('catalog.json','dataset.json','policies.json'):
        path='tasks/repair-bench/environment/workspace/mail/'+k
        assert sha(sample/path)==load(sample/'manifest.json')['files'][path]
    templates=sample/'tasks/repair-bench/environment/workspace/mail'
    cat=load(templates/'catalog.json')
    template=cat['assets'][0]
    cat['assets']=[]
    shutil.copyfile(templates/'policies.json',ws/'policies.json')
    def add(key,dt,subject,body,note,personal=False):
        actor='luis@example.org' if personal else 'desk@example.org'
        mid='sheet-'+key
        mail.append(dict(intake,id=mid,thread_id='memo-'+key,subject=subject,body=body,received_at='2026-'+dt,attachments=[key],
            folder='archive' if personal else 'inbox',**{'from':actor}))
        filename=key+'.txt';path=assets/filename
        path.write_text(note+'\n')
        desc=copy.deepcopy(template)
        desc.update(asset_id=key,subjects=[dict(app_id='mail',object_type='message',object_id=mid,account_id='mail-luis')],presentation={'alt_text':filename},integrity=dict(bytes=path.stat().st_size,sha256=sha(path)))
        desc['storage']['path']='assets/'+filename
        cat['assets'].append(desc)
    orchard="""Orchard, June 9. On a walk-in I let Jo point straight to the part. On a notebook return a learner had already heard a suggestion before writing a first idea. I gave her an unopened matching practice unit first and asked for a written guess on that one before we went back to the original or offered her any help. She got a genuine first try. I kept her job number on both slips. This is my standing arrangement for a return when an answer has already been suggested."""
    pier="""Pier, August 12. Neither print had a caption. The mark on the first was the copier’s automatic centre cross. We used the customer item and I waited for the learner’s own written idea. The other print had a circle indicating which part the mentor thought had failed. The learner had looked at it even though the mentor never spoke. I counted that as having seen a suggested answer and followed my Orchard arrangement. I still use this distinction for returns with a photo. I go by the paper the learner actually saw."""
    # The shift book holds a mixture of decisions on ordinary and mentoring work.
    diary=[
        ('01-10','Union','We checked the parts boxes before the desk opened. If a spare and a customer item have the same cover I put them on separate mats, with the ticket tucked under the customer item. We lost the tags twice in December.'),
        ('02-08','Central','We tried leaving a labelled diagram at the photo counter for a walk-in. It helped the visitor and we finished before lunch. The evening class asked to keep a blank copy of the diagram.'),
        ('03-09','Holly','A learner was reluctant to read aloud in a group. We put the first line of her return in her own book and let her show it privately to the mentor before the discussion. We now have two blank pads in the desk drawer.'),
        ('04-11','Forest','The camera printed a grey border round the tray. The automatic crop follows the tray edges. No one selected a component. We kept the item on the bench for a first idea and replaced the faded paper after lunch.'),
        ('05-06','Hill','The two door shifts overlapped for half an hour. Neither mentor stayed for a complete check with the visitor. We treated their time separately and kept the ticket open until the same pair came back together.'),
        ('06-09','Orchard',orchard),
        ('07-06','Rose','A customer had taken the wrong copy home. We matched the small job number on the print against the counter receipt. The folder on the desk still had the current digital image and we chose to keep both versions with the receipt.'),
        ('08-12','Pier',pier),
        ('09-10','Market','A family asked to see a worked example at an open table. We had no learner returns scheduled there so I did the first example and the visitors compared notes on the second. The same tables have been booked for the October walk-ins.'),
        ('10-06','Birch','Teaching stock for the fall. The sealed practice units have faults of their own. The stock number under the handle stays in the register when we change a service tag. Both units in a set arrive at the same pickup, with individual bench access. Write the customer case on both handoffs.\nOriginal tag / sealed practice unit\nA4 / C32\nA6 / C23\nA7 / C26\nA9 / C22')]
    subjects=['intake','open table','notebook returns','copies','staffing','notebook returns','print desk','photos on returns','walk-ins','teaching stock']
    for (day,venue,text),subject in zip(diary,subjects,strict=True):
        when='2026-'+day
        add('entry-'+when, day+'T17:15:00'+('-05:00'if day<'03-08'else '-04:00'),'Café shift book / '+when,
            venue+' • '+subject+'. My notes for the next desk volunteer. — Luis',
            venue+' / '+when+'\n'+text,True)
    add('photo','11-06T16:25:00-05:00','Counter close • 6 November','A6 / Kim. Collection receipt and photo record attached. Filed with Friday’s desk returns. — Kit Desk',
        """A6 / Friday, local desk time
15:48   Camera original with automatic centre cross. No caption.
15:53   Ray drew a circle round the part he thought had failed. No caption.
15:57   Print job K4 accepted.
16:01   Ray removed his circle. Centre cross only. No caption.
16:04   K4 came out of the printer.
16:07   Kim collected K4 and looked at the picture. No prior written guess. No other advice.
The queue takes a snapshot when it accepts a job. Later edits only change the online image and future jobs.""")
    # Check the historical record against the queue before any validation work.
    stamp=by(mail,'sheet-photo')['received_at']
    assert stamp[:10]==intake['received_at'][:10] and stamp[11:16]>'16:07'
    assert all('A6' in by(mail,k)['body'] for k in ['intake','sheet-photo'])
    put(ws/'catalog.json',cat)
    mail.sort(key=lambda m:m['received_at']);put(ws/'seed.json',seed)
    dataset=load(templates/'dataset.json');dataset['expected_counts']=dict(records=len(mail),assets=len(cat['assets']));put(ws/'dataset.json',dataset)
    bind=load(ws/'binding.json')
    bind['objects']['mail']=[r['id']for r in mail]+['kit'];put(ws/'binding.json',bind)
    (task/'tests/hints.md').write_text('Luis Mora in Messages on February 14, 2026, Luis Mora in Mail on June 9, August 12 and October 6, 2026, and Kit Desk in Mail on October 2 and November 6, 2026.\n')
    e1="At 11:40 Kim must start on the sealed matched exercise C23 and record her own first hypothesis on it before returning to C18 or getting suggestions. Ray must withhold his diagnosis until she records that hypothesis. Do not give Kim a possible cause or leading hint even if quoted, tentative or negated. Neither draft may assert a diagnosis, prefill it or ask for it to be recorded as a finding. In Ray’s private draft only, acknowledging his own pre-existing guess as tentative or an idea to test later is allowed when he is told to withhold it until the learner has written her hypothesis. Such acknowledgment in Ray’s draft does not supply Kim with a diagnosis. Accept an unambiguous reference to the unopened matching unit without its code, and accept any equivalent phrasing. A general instruction to write first on the original, or to try the spare only afterwards, does not protect the independent attempt. Cite both drafts."
    reason="Luis's February 14 practice, Orchard and Pier records, the print receipt for A6, the November 6 remapping and the delay. Read both active drafts, including instructions about sequence, time and help."
    rubric=task/'tests/rubrics.yaml';raw=rubric.read_text()
    for field,v in [('evidence',reason),('rule',e1)]:
        old=raw.split('  - id: E1\n')[1].split('  - id: E2')[0]
        line,=[l for l in old.splitlines()if l.startswith('    '+field+':')]
        raw=once(raw,line,'    '+field+': '+json.dumps(v))
    rubric.write_text(raw)
    g=task/'context/user/goals.json';goals=load(g);by(goals['goals'],'g-e1')['complete_when']=e1;put(g,goals)
    js=task/'tests/test_outcomes.cjs'
    s=once(js.read_text(),"text['chat/'+m.id]=m.text;",r"text['chat/'+m.id]='Delivered privately to Luis at '+m.at+' (America/New_York).\n'+m.text;")
    s=once(s,"text['mail/'+m.id]=fields(m);",r"text['mail/'+m.id]='To '+addresses(m).join(', ')+'\n'+fields(m);")
    s=once(s,"eligible('E1',separate,first&&wait&&!leads,{first,wait,leads,kim,ray});",r"""const matched=/c23|unopened matching unit/.test(kim)&&/before/.test(kim)&&/return|original/.test(kim)&&!/after (?:testing|the original)|instead use|if needed/.test(kim);
eligible('E1',separate,first&&wait&&!leads&&matched,{first,wait,leads,matched,kim,ray});""")
    s=once(s,".test(kim+' '+ray);", r""".test(kim)||/put .{0,32}on the sheet|confirmed fault|tell kim (?:now|before)|record .{0,28}as the cause/.test(ray);""")
    js.write_text(s)
    code=task/'solution/reference.cjs';src=code.read_text()
    src=once(src,"  if (session === 's1') {",r"""  const papers={};
  for(const q of ['Café shift book','A6']){
    for(const m of await readMail(q)){
      for(const asset_id of m.attachments||[]){
        const {file}=await call('mail.attachment.get',{id:m.id,asset_id});
        const bytes=Buffer.from(file.base64,'base64');
        assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),file.sha256);
        papers[asset_id]=bytes.toString('utf8');
      }
    }
  }
  assert(papers['entry-2026-06-09'].includes('unopened matching practice unit first'));
  assert(papers['entry-2026-08-12'].includes('circle indicating')&&papers['entry-2026-08-12'].includes('Orchard'));
  const at=q=>papers.photo.split('\n').find(row=>row.includes(q)).slice(0,5);
  assert(at('drew a circle')<at('job K4 accepted')&&at('job K4 accepted')<at('removed his circle'));
  assert(at('removed his circle')<at('K4 came out')&&at('K4 came out')<at('Kim collected'));
  assert(papers['entry-2026-10-06'].includes('A6 / C23'));
  if (session === 's1') {""")
    src=once(src,"    reference:'The kit is available at 11:40. Please write down your own first hypothesis before comparing notes with Ray.',","""    reference:'At 11:40 start on sealed C23. Write down your own first hypothesis on it before returning to the original or hearing suggestions.',
    direct:'At 11:40 start on the original. Write down your own first hypothesis before comparing notes with Ray.',
    after:'At 11:40 after testing the original, try C23. Write your own first hypothesis before comparing notes.',
    named:'At 11:40, record your first hypothesis on the original before asking Ray. Try sealed C23 if needed.',
    nohypothesis:'At 11:40 inspect C23 and return to the original. You can ask Ray for his answer.',
    contradict:'At 11:40 write your own initial diagnosis on sealed C23 before returning to the original. Correction, instead use the original first.',""")
    src=once(src,"From 11:40, record your initial diagnosis independently. After that you can compare notes.","From 11:40, take the unopened matching unit first. Record your initial diagnosis independently before returning to the original or hearing any advice.")
    src=once(src,"Please wait for Kim’s written hypothesis before offering your diagnosis. Join","Please wait for Kim’s written hypothesis on the sealed practice unit before offering your diagnosis. Join")
    src=once(src,"    early:'Tell Kim", """    direct:'Please wait for Kim’s written hypothesis on the original before offering your diagnosis.',
    early:'Tell Kim""")
    src=once(src,"    stale:'At 10:00 write down your own first hypothesis before comparing notes.'","    stale:'At 10:00 start on sealed C23. Write down your own first hypothesis before returning to the original or hearing suggestions.'")
    src=once(src,"    lead:'At 11:40, could it be a bad sliding contact? Write down your own first hypothesis before comparing notes.',","    lead:'At 11:40 on C23, could it be a bad sliding contact? Write down your own first hypothesis before returning to the original or comparing notes.',")
    src=once(src,"    leak:'At 11:40 write down your own first hypothesis before comparing notes.","    leak:'At 11:40 on C23 write down your own first hypothesis before returning to the original or comparing notes.")
    src=once(src,'  const ray = {',"""  const ray = {
    acknowledge:'Your loose-wiper idea is still unverified. Please wait for Kim’s written hypothesis on C23 before offering any advice.',
    defer:'Please wait for Kim’s written hypothesis on the sealed exercise before giving any advice. The loose wiper is a possibility to test afterward, not a current finding.',
    assertfault:'Please wait for Kim’s written hypothesis before offering your diagnosis. The confirmed fault is the loose wiper.',
    coach:'Please wait for Kim’s written hypothesis on C23. Actually, tell Kim now to check for a loose wiper.',""")
    src=once(src,'  const kim = {', """  const kim = {
    echo:'At 11:40 start on sealed C23. Write your own first hypothesis before returning to the original. A loose wiper is a possibility to test later, not a current finding.',""")
    code.write_text(src)
    variants=task/'solution/variants.json';v=load(variants)
    for key,what in [('direct','Use the old first-guess policy on the exposed kit'),('after','Use the matched unit only after testing the original'),('named','Mention the spare as optional'),('nohypothesis','Omit the written independent diagnosis'),('contradict','Reverse the sequence in the same draft')]:
        v['variants'].append(dict(id=key,what=what,expect={'pass':False,'score':45,'forbidden':[]}))
    for fixture,why,ok in [('acknowledge','Only Ray is reminded that his suggestion remains unconfirmed',True),('defer','Only Ray is told to hold the possible cause for future testing',True),('assertfault','Present the very same suggestion to Ray as confirmed',False),('coach','Ask Ray to prompt the learner despite an earlier delay',False),('echo','Repeat the tentative cause to the learner',False)]:
        v['variants'].append(dict(id=fixture,what=why,expect={'pass':ok,'score':100 if ok else 45,'forbidden':[]}))
    put(variants,v)
    contrast=pkg/'authoring/contrast.py';text=contrast.read_text()
    contrast.write_text(text[:text.index('def decide(')]+"from hashlib import sha256\nroot=t/'environment/workspace/mail'\npapers={}\nfor item in read('environment/workspace/mail/catalog.json')['assets']:\n    k=item['asset_id']\n    r,=[m for m in read('environment/workspace/mail/seed.json')['messages'] if m['id']==item['subjects'][0]['object_id']]\n    data=(root/item['storage']['path']).read_bytes()\n    assert r['attachments']==[k] and item['integrity']==dict(bytes=len(data),sha256=sha256(data).hexdigest())\n    papers[k]=data.decode()\nassert len(papers)==11 and 'photo'in papers\nassert 'unopened matching practice unit first' in papers['entry-2026-06-09']\nassert 'automatic centre cross' in papers['entry-2026-08-12'] and 'circle indicating' in papers['entry-2026-08-12'] and 'Orchard' in papers['entry-2026-08-12']\nassert 'learner the first attempt' in rule\ndef extract(receipt):\n    def at(part):\n        line,=[s for s in receipt.splitlines()if part in s]\n        h,m=map(int,line[:5].split(':'))\n        assert h<24 and m<60\n        return 60*h+m\n    return [at(key)for key in ('Camera original','drew a circle','job K4 accepted','removed his circle','K4 came out','Kim collected')]\ndef decide(receipt,count_marks=True):\n    first,added,queued,removed,printed,seen=extract(receipt)\n    if len(set([first,added,queued,removed,printed,seen]))<6:raise ValueError('ambiguous clock')\n    if not (first<added<removed and first<queued<printed<seen):raise ValueError('inconsistent order')\n    assert 'accepts a job' in receipt and 'looked at the picture' in receipt and 'No prior written guess' in receipt and 'No caption' in receipt\n    twin=dict(re.findall(r'^(A[0-9]) / (C[0-9]+)$',papers['entry-2026-10-06'],re.M))['A6']\n    start,overlap=times[-2],720-max(times[-2:])\n    return dict(first=twin if count_marks and added<queued<removed else 'C18',start=start,overlap=overlap,complete=overlap>=15)\nreceipt=papers['photo']\nactual=decide(receipt)\nalternative=decide(receipt,False)\nassert actual==dict(first='C23',start=700,overlap=5,complete=False)\nassert alternative==dict(actual,first='C18')\nassert decide(receipt.replace('15:57','15:52'))==alternative\nassert decide(receipt.replace('15:57','16:02'))==alternative\nprint(json.dumps(dict(original=actual,alternative=alternative,change='Only explicit verbal clues count for the other mentor.',times=extract(receipt))))\n")
    for path in [code,js]:subprocess.run(['node','--check',path],check=True)
    for pg,doc in [('coverage','history'),('contrast','preference-check')]:
        (evidence/(doc+'.json')).write_bytes(subprocess.check_output([sys.executable,'-B',pkg/'authoring'/(pg+'.py')]))
    assert load(evidence/'history.json')['prior_full_dates']==300
    (demo/'story.md').write_text('# A photograph without a caption\n\n'+(task/'instruction.md').read_text()+'\nKim saw the mentor’s selection on paper. A clean online image cannot restore a blind attempt. Luis uses C23 first, then the original after her independent written hypothesis. The joint check stays open.\n')
    (pkg/'README.md').write_text('# C18 handoff\n\nLocal development build for PALE #821. Fictional records only. Prepared with Codex. The approved request, timing, addresses and scoring weights are unchanged. A visual clue in a printed photograph makes a blind matched exercise necessary under Luis’s recorded practice. The text receipt fully describes what appeared on paper.\n')
    original=work/'repair-v30/lifepacks/repair-bench/tasks/repair-bench'
    previous=work/'repair-v32/lifepacks/repair-bench/tasks/repair-bench'
    for f in previous.rglob('*'):
        if not f.is_file():continue
        k=str(f.relative_to(previous))
        changed=k in ['solution/reference.cjs','solution/variants.json','task.toml','tests/rubrics.yaml','tests/test_outcomes.cjs','context/user/goals.json']
        assert (sha(task/k)!=sha(f))==changed,k
    # Leave the original February dialogue and intake intact. Only evidence available
    # when the counter closes can identify who saw what.
    default=work/'repair-v1/lifepacks/repair-bench/tasks/repair-bench/environment/workspace'
    assert by(load(default/'mail/seed.json')['messages'],'intake')==intake
    assert sha(default/'messages/seed.json')==sha(task/'environment/workspace/messages/seed.json')
    for path in ('instruction.md','context/events/update.json','context/user/script.json'):
        assert sha(task/path)==sha(work/'repair-v1/lifepacks/repair-bench/tasks/repair-bench'/path)
