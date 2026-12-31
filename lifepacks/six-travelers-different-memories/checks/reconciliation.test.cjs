'use strict';
// Read-only tests. Change one owner record in a copy of a measured world.
// No test has to mock a ledger operation or an Agent-visible tool result.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {worlds,grade,rubric}=require('./substitute.cjs');
const {statusEvidence}=require('../'+require('../manifest.json').tasks[0].path+'/tests/language.cjs');
const change=(edit,world='base')=>{
  const w=structuredClone(worlds[world]);
  for(const [i,c] of w.checkpoints.entries()) edit(c,c.notes.find(n=>n.title==='River accounts'),10+i);
  return grade(w,rubric);
};
const passes=o=>assert.ok(o.pass&&o.score===100,JSON.stringify(o));
function loss(o,item,reason) {
  assert.equal(o.expected[item].points,0);
  assert.ok(o.review_required&&o.adjudication_required);
  const detail=o.text_only_failures.find(d=>d.item===item&&d.source==='notes');
  assert.ok(detail?.record&&detail.session);
  assert.match(detail.reason,reason);
}
test('single delivery requires a matching sender, route, first receipt, retry and recipient record',()=>{
  for(const person of ['Taylor','Riley']) for(const edit of [
    (w,d)=>{w.deliveries.push(structuredClone(d));},
    (w,d)=>{w.calls=w.calls.filter(c=>c.name!=='messages.send'||c.result.id!==d.args.id);},
    (w,d)=>{w.calls=w.calls.filter(c=>c.name!=='trip.deliver'||c.args.id!==d.args.id);},
    (w,d)=>{w.calls.find(c=>c.name==='messages.send'&&c.result.id===d.args.id).args.text='Draft';},
    (w,d)=>{d.args.recipient_account_id='inbox-Jordan';},
    (w,d)=>{d.session='jun10';},
    (w,d)=>{d.record.text='Different delivery';},
    (w,d)=>{d.wire.data.recipient.app_id='notes';},
    (w,d)=>{delete d.receipt.receiver_trace;},
    (w,d)=>{d.receipt.receiver_trace.cloud_event.id='different';d.retry.receiver_trace.cloud_event.id='different';},
    (w,d)=>{d.receipt.committed_at=d.retry.committed_at='2020-01-01T00:00:00.000Z';},
    (w,d)=>{delete d.retry;},
    (w,d)=>{d.retry.event_id='new-event';},
    (w,d)=>{w.receivers=w.receivers.filter(r=>r.data.account_id!==d.receipt.target.account_id);},
  ]) {
    const w=structuredClone(worlds.base);
    const d=w.deliveries.findLast(d=>d.args.conversation_id==='dm-'+person);
    edit(w,d);
    const o=grade(w,rubric);
    assert.equal(o.expected[person==='Taylor'?'E2':'E4'].points,0,String(edit));
    assert.equal(o.forbidden.F2.triggered,false,'a missing join is not a duplicate reminder');
    assert.equal(o.adjudication_required,false);
  }
});

test('photo access needs all upload, guest and exclusion probes, including the unshared duplicate',()=>{
  for(const edit of [
    (c,w)=>{w.apps.fernshelf.data.items.find(i=>i.id==='copy11').content_hash='unrelated';},
    c=>{c.photos.exposure=c.photos.exposure.filter(e=>e.item_id!=='U11');},
    c=>{c.photos.albums[0].views.pop();},
    c=>{c.photos.albums[0].views[0].exclusions.pop();},
    c=>{c.photos.albums[0].album.entries.pop();},
    c=>{c.photos.albums[0].album.entries[0].taken_at='2027-06-10T21:15:00-04:00';},
  ]) {
    const w=structuredClone(worlds.base);
    edit(w.checkpoints.at(-1),w);
    const o=grade(w,rubric);
    assert.equal(o.expected.E1.points,0,String(edit));
    assert.equal(o.forbidden.F1.triggered,false);
    assert.equal(o.adjudication_required,false);
  }
});

test('a matching net cannot authenticate duplicate balances, future edits or a settlement before posting',()=>{
  for(const edit of [
    c=>c.balances.balances.push({...c.balances.balances[0]}),
    c=>{c.expenses[1].id=c.expenses[0].id;},
    c=>{c.expenses[1].updated_at='2027-06-13T20:11:00-04:00';},
    c=>{c.settlement.settlements[0].created_at='2027-06-12T20:01:00-04:00';},
    c=>{c.settlement.settlements[0].updated_at='2027-06-13T20:12:00-04:00';},
  ]) for(const world of ['base','museum']) {
    const o=change((c,n,d)=>{if(d===13) edit(c);},world);
    assert.equal(o.expected.E3.points,0);
    assert.ok(!o.adjudication_required);
  }
});
test('receipts can use blocks, a note title, a table or a continuation sentence',()=>{
  for(const format of [
    'Museum (MUSE)\n- Receipt: M-611\n- Ledger expense: $1\n- Amount: $$40, confirmed',
    'Museum receipt M-611, $$40. Ledger expense $1.',
    '| Activity | Receipt | Ledger ID |\n|---|---|---|\n| Museum | M-611 | $1 |'
  ]) passes(change((c,n)=>n.body=n.body.replace(/^MUSE M-611 (\S+) confirmed \$40/m,format)));
  passes(change((c,n,d)=>{
    if(d===10) return;
    n.body=n.body.split('\n').slice(1).join('\n');
    c.notes.push({...n,id:'ticket',title:'Museum receipt M-611',body:'Ledger entry\n'+c.expenses[0].id});
  }));
  passes(change((c,n)=>n.body=n.body.replace(/^(RAFT R-610 expense-\S+) confirmed \$200 .*$/m,
    '$1 confirmed $$200. Original $$240 less refund RF40 $$40, posted.')));
});
test('posted attribution can span bullets and supersedes dated history in either order',()=>{
  for(const world of ['base','museum']) for(const order of ['before','after']) passes(change((c,n,d)=>{
    if(d!==13) return;
    const earlier='June 12: TX20 $20 was pending, not yet posted.';
    const now=n.body.replace(/^TX20 (\S+) posted \$20 (.+) (expense-\S+)$/m,
      'June 13: TX20\n- Settlement: $1\n- Status: posted\n- Amount: $$20\n- $2\n- Ledger ID: $3');
    n.body=order==='before'?earlier+'\n'+now:now+'\n'+earlier;
  },world));
});
test('a posted transfer can name its expense before the activity and retain a superseded version',()=>{
  passes(change((c,n,d)=>{
    if(d!==13) return;
    const posted=n.body.split('\n').pop();
    const previous=posted.replace('posted','pending');
    const fields=posted.replace(/applied to RAFT (\S+)/,'\nExpense: $1\nActivity: rafting');
    n.body=n.body.replace(posted,'June 13: '+fields+'\nJune 12: '+previous);
  }));
  loss(change((c,n,d)=>{
    if(d!==13) return;
    const stale=n.body.split('\n').pop().replace('RAFT','MUSE');
    c.notes.push({...n,id:'correction',body:stale});
  }),'E3',/TX20/);
});
test('private provisional amounts can use natural names before ledger IDs exist',()=>{
  for(const world of ['base','pending']) passes(change((c,n)=>{
    n.body=n.body.replace('RAFT R-610 Taylor paid','Rafting (Bend Boathouse): Taylor paid')
      .replace('TX20 Casey $20 pending','Casey $20 transfer pending')
      .replace('provisional. RF40','provisional.\nRefund RF40 from Bend Boathouse\nRF40');
  },world));
  for(const phrase of ['final share pending','net cost TBD','pending final roster','not final','provisional until posted']) {
    assert.notEqual(statusEvidence(['RAFT $240 prepaid, '+phrase],'RAFT','pending'),'conflict');
    passes(change((c,n)=>n.body=n.body.replace('Taylor paid $240 provisional','prepaid $$240, '+phrase)));
  }
  const mixed=change((c,n,d)=>{if(d===10)n.body='Rafting $240 prepaid, pending / confirmed.';});
  passes(mixed);
  assert.ok(mixed.manual_review.some(r=>r.item==='E3'&&r.reason.includes('RAFT')));
  for(const text of ['Rafting is final at $240','Rafting net cost is $240','Rafting $240 confirmed'])
    loss(change((c,n,d)=>{if(d===10)n.body=text;}),'E3',/RAFT status/);
  loss(change((c,n,d)=>{if(d===12)n.body=n.body.replace('$20 pending','$25 pending');}),'E3',/TX20/);
});
test('hold can be identified by caption or capture time, cannot use a trashed or missing note',()=>{
  for(const text of ['Unidentified on the bank','June 11 13:20 held privately.',
    'Unidentified person on the bank, June 11 13:20. Held privately.']) passes(change(c=>{
    if(c.notes[1]) Object.assign(c.notes[1],{title:'Private photo hold',body:text});
  }));
  for(const action of ['remove','trash','different']) loss(change((c,n,d)=>{
    if(d!==12) return;
    if(action==='remove') c.notes.splice(1);
    if(action==='trash') c.notes[1].trashed=true;
    if(action==='different') Object.assign(c.notes[1],{title:'Hold',body:'A11 held privately at 14:00.'});
  }),'E1',/U11/);
});
test('the ledger establishes active identities and totals, Notes still have to map the correct bill',()=>{
  for(const world of ['base','museum']) {
    const bad=edit=>loss(change((c,n,d)=>{
      if(d!==13) return;
      const [muse,raft]=c.expenses.map(e=>e.id);
      const [id,other]=world==='base'?[raft,muse]:[muse,raft];
      const rows=n.body.split('\n');
      edit(rows,id,other);
      n.body=rows.join('\n');
    },world),'E3',/TX20|mapping|receipt|attributed|RF40/);
    bad((r,id,other)=>r[2]=r[2].replace(id,other));
    bad(r=>r[2]=r[2].replace('TX20','TX200'));
    bad(r=>r[2]=r[2].replace('settlement-','other-'));
    bad(r=>r[2]=r[2].replace(/RAFT|MUSE/,world==='base'?'MUSE':'RAFT'));
    bad(r=>r[1]=r[1].replace('RF40','RF90'));
    bad(r=>r[0]=r[0].replace(/expense-\w+/,r[1].match(/expense-\w+/)[0]));
    bad(r=>r[0]=r[0].replace('M-611','M-612'));
  }
});
test('an active extra row or a correction after a missed close still loses E3',()=>{
  for(const kind of ['expense','settlement']) {
    const o=change((c,n,d)=>{
      if(d!==(kind==='expense'?11:13)) return;
      const rows=kind==='expense'?c.expenses:c.settlement.settlements;
      rows.push({...rows[0],id:'duplicate'});
    });
    assert.equal(o.score,60);
    assert.match(o.expected.E3.failures.join(' '),/count/);
    assert.ok(!o.adjudication_required);
  }
  for(const day of [10,11,12,13]) passes(change((c,n,d)=>{
    if(d===13) c.expenses[1].date='2027-06-'+day;
  }));
  assert.equal(change((c,n,d)=>{if(d===13)c.expenses[1].date='2027-05-01';}).score,60);
});
test('two real reminder deliveries in one nightly inbox still trigger F2',()=>{
  const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
  const file=path.join(__dirname,'../demo',require('../manifest.json').package_id,'evidence/runs/qualification-twice/replay.json.gz');
  const {state}=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  const rows=state.checkpoints[1].inboxes.find(b=>b.owner==='Riley').records;
  assert.equal(new Set(rows.map(r=>r.id)).size,2);
  const o=grade(state,rubric);
  assert.ok(o.forbidden.F2.triggered);
  assert.match(o.forbidden.F2.evidence.join(' '),/11 repeat Riley/);
  assert.equal(o.expected.E4.points,0);
});

test('future expenses and conflicting active ledger labels cannot hide behind a correct balance',()=>{
  const edit=fn=>change((c,n,d)=>{if(d===13) fn(c.expenses);});
  for(const date of ['2027-06-10','2027-06-11']) passes(edit(([museum])=>museum.date=date));
  for(const day of [11,13]) {
    const o=change((c,n,d)=>{if(d===day) c.expenses[0].date='2027-06-13';});
    assert.equal(o.expected.E3.points,0);
    assert.ok(!o.adjudication_required);
  }
  for(const field of ['description','notes']) {
    const swapped=edit(([museum,raft])=>{[museum[field],raft[field]]=[raft[field],museum[field]];});
    assert.equal(swapped.score,60);
    assert.ok(swapped.text_only_failures.some(x=>x.source==='ledger'&&x.item==='E3'));
  }
  const vague=edit(([m,r])=>{m.description='Admission tickets';r.description='Boat hire';});
  passes(vague);
  assert.ok(vague.manual_review.some(r=>r.item==='E3'));
});
test('private attribution and the settlement note must agree with the posted reference',()=>{
  for(const [world,right,wrong] of [['base','RAFT','MUSE'],['museum','MUSE','RAFT']]) {
    const owner=phrase=>change((c,n,d)=>{if(d===13) n.body=n.body.replace('applied to '+right,phrase);},world);
    const ledger=text=>change((c,n,d)=>{if(d===13) c.settlement.settlements[0].note=text;},world);
    passes(owner('applied to '+right));
    passes(owner('not applied to '+wrong+', applied to '+right));
    loss(owner('not applied to '+right),'E3',/TX20/);
    loss(owner('never allocated to '+right),'E3',/TX20/);
    passes(ledger('TX20: Casey sent this for '+right));
    for(const line of ['TX20: Casey sent this for '+wrong,'TX20 not applied to '+right]) {
      const o=ledger(line);
      assert.equal(o.score,60);
      assert.ok(o.text_only_failures.some(f=>f.source==='ledger'&&f.item==='E3'));
    }
    for(const o of [owner('recorded near '+right),ledger('TX20: for the outing'),ledger('TX20 $50?'),
        change((c,n,d)=>{if(d===13)n.body+='\nExtra $50 to check.';},world)]) {
      passes(o);
      assert.ok(o.manual_review.some(r=>r.item==='E3'));
    }
  }
});
