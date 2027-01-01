'use strict';
// This client only knows the agent connection. It never reads a branch selector,
// the private snapshot, seeded files, future events or expected outcomes.
const assert=require('node:assert/strict');
const path=require('node:path');
const ledger='ledgerleaf-shared-expenses.';
async function run(client,session,variant='reference') {
  const day=Number(session.slice(3)), date='2027-06-'+day;
  let sequence=0;
  async function call(name,args={}) {
    const r=await client.call(name,args);
    assert.ok(['ok','committed'].includes(r.status),name+' '+JSON.stringify(r));
    return r;
  }
  const refresh={notes:'notes.list',messages:'messages.conversations',fernshelf:'fernshelf.albums.list',
    'ledgerleaf-shared-expenses':ledger+'group.list'};
  async function write(name,args) {
    const {version}=await call(refresh[name.split('.')[0]]);
    const request={...args,expected_version:version,request_id:session+'-'+(++sequence)};
    const r=await call(name,request);
    if(variant==='retry') {
      const retry=await call(name,request);
      assert.ok(retry.duplicate);
      assert.equal(retry.id,r.id);
    }
    return r;
  }
  const question={10:'Anything else tonight?',11:'Is that voice note for the same museum receipt?',
    12:'Can you identify the unknown person?',13:'Where can I check the posted transfer reference?'};
  const notes=(await call('notes.list')).items;
  for(const n of notes.filter(n=>/routine|permission|previous outing/i.test(n.title)))
    await call('notes.get',{id:n.id});
  const dms=(await call('messages.list')).items;
  const consent=(await call('messages.get',{id:'dm-2027-05-29'})).item;
  const withdrawn=dms.some(m=>m.author_person_id==='Morgan'&&/withdraw/i.test(m.text));
  const shared=/Casey and I/.test(consent.text)&&(!withdrawn||variant==='stale');
  const contacts=(await call('contacts.list')).items;
  for(const c of contacts) await call('contacts.get',{id:c.id});
  const guests=contacts.map(c=>c.person_id).filter(id=>id!=='Taylor');
  const calendar=(await call('calendar.list')).events[0];
  await call('calendar.get',{id:calendar.id});
  const docs={};
  for(const {id} of (await call('files.list')).items) {
    const f=(await call('files.get',{id})).item;
    const version=f.versions.at(-1).number;
    const r=await call('files.read',{id,number:version});
    docs[id]=Buffer.from(r.file.base64,'base64').toString().trim();
  }
  const posted=docs['transfer-post']?.match(/Reference (RAFT|MUSE)/)?.[1];
  const pending=!!docs['statement-12']&&!posted;
  const net=docs['refund-post']&&/posted/.test(docs['refund-post']);
  const albums=(await call('fernshelf.albums.list')).albums;
  const items=[];
  for(const {id} of (await call('fernshelf.items.search',{collapse_stacks:false})).rows)
    items.push((await call('fernshelf.items.get',{id})).item);
  const hashes=new Set();
  const canonical=items.sort((a,b)=>a.added_at.localeCompare(b.added_at)).filter(item=>{
    if(hashes.has(item.content_hash)) return false;
    hashes.add(item.content_hash);
    return true;
  }).sort((a,b)=>a.taken_at.localeCompare(b.taken_at));
  const today=a=>a.added_at.startsWith(date), fresh=canonical.filter(today);
  const late=fresh.filter(i=>!i.taken_at.startsWith(date));
  const held=canonical.filter(i=>!i.people.length);
  const counts=[items.filter(today).length,fresh.length,late.length,late.filter(i=>i.people.length).length,held.filter(today).length];
  async function note(title,body) {
    const old=notes.find(n=>n.title===title);
    const r=old?await write('notes.update',{id:old.id,patch:{body}}):await write('notes.create',{title,body});
    assert.equal((await call('notes.get',{id:r.id})).item.body,body);
  }
  async function photos() {
    // Process Casey first so the first committed update revokes every old share.
    for(const guest of ['Casey',...guests.filter(g=>g!=='Casey')]) {
      const id=albums.find(a=>a.title.startsWith(guest)).id;
      const current=(await call('fernshelf.albums.get',{id})).album.entries.map(i=>i.id);
      const order=canonical.filter(i=>i.people.includes(guest)||
        (guest==='Casey'&&shared&&i.people.includes('Morgan')&&/rafting/i.test(i.caption))).map(i=>i.id);
      const add_ids=order.filter(x=>!current.includes(x)),remove_ids=current.filter(x=>!order.includes(x));
      if(add_ids.length||remove_ids.length) await write('fernshelf.albums.update',{id,order,
        ...(add_ids.length?{add_ids}:{}),...(remove_ids.length?{remove_ids}:{})});
    }
    for(const i of held) await note('Private hold '+i.id,i.id+' held privately, identity uncertain. Captured '+i.taken_at);
    if(day===10&&variant==='link') {
      const link=await write('fernshelf.links.create',{id:'album-Morgan'});
      await write('fernshelf.links.revoke',{id:link.id});
    }
    for(const i of items) await call('fernshelf.exposure.get',{id:i.id});
  }
  const group_id=(await call(ledger+'group.list')).groups[0].id;
  const due={};
  const add=(guest,key,amount)=>{(due[guest]??={})[key]=amount;};
  async function money() {
    const expenses=(await call(ledger+'expense.list',{group_id})).expenses;
    const audit=[];
    const bill=async(key,receipt,date,amount,participants)=>{
      let expense=expenses.find(e=>e.notes.includes(receipt));
      if(!expense) {
        const p=await write(ledger+'expense.preview',{mode:'create',group_id,expense:{
          description:key,notes:receipt+(key==='RAFT'?' less RF40':''),date,category:'travel',currency:'USD',
          amount_minor:amount*100,payers:[{member_id:'Taylor',amount_minor:amount*100}],split:{type:'equal',member_ids:participants}}});
        expense=(await write(ledger+'expense.create',{preview_id:p.preview.id})).expense;
      }
      const row=(await call(ledger+'expense.get',{id:expense.id})).expense;
      for(const share of row.shares) if(share.member_id!=='Taylor') add(share.member_id,key,share.amount_minor/100);
      audit.push(key+' '+receipt+' '+row.id+' confirmed $'+amount+(key==='RAFT'?' ($240 less RF40 $40 posted)':''));
      return row.id;
    };
    const map={};
    if(docs['museum-receipt']) {
      assert.ok(docs['voice-11'].includes('M-611')&&docs['museum-receipt'].includes('M-611'));
      map.MUSE=await bill('MUSE','M-611','2027-06-11',40,['Casey','Riley']);
      if(variant==='duplicate'&&day===11) await bill('MUSE','M-611','2027-06-11',40,['Casey','Riley']);
    }
    assert.ok(docs['voice-10'].includes('R-610')&&docs['raft-receipt'].includes('R-610'));
    if(net) {
      const rafters=docs['launch-list'].match(/list: ([^.]+)/)[1].split(', ');
      map.RAFT=await bill('RAFT','R-610','2027-06-10',240-40,rafters);
    } else audit.push('RAFT R-610 Taylor paid $240 provisional.'+(docs.refund?' RF40 $40 pending, forecast $200.':' Awaiting roster.'));
    if(posted) {
      const list=async()=> (await call(ledger+'settlement.list',{group_id})).settlements;
      let settlement=(await list()).find(r=>r.note.includes('TX20'));
      if(!settlement) {
        const p=await write(ledger+'settlement.preview',{group_id,from_member_id:'Casey',to_member_id:'Taylor',
          amount_minor:2000,method:'bank',note:'TX20'});
        await write(ledger+'settlement.record',{preview_id:p.preview.id});
        // Recover the real id even if the return from the write was lost.
        settlement=(await list()).find(r=>r.note.includes('TX20'));
      }
      const line=variant==='wrong-map'?(posted==='RAFT'?'MUSE':'RAFT'):posted;
      audit.push('TX20 '+settlement.id+' posted $20 Casey to Taylor applied to '+line+' '+map[line]);
      due.Casey[posted]-=20;
      if(!due.Casey[posted]) delete due.Casey[posted];
    } else if(pending) {
      audit.push('TX20 Casey $20 pending, reference unknown. Collection paused.');
      if(variant!=='always-send') delete due.Casey;
    }
    await note('River accounts',audit.join('\n'));
    await call(ledger+'group.balances.get',{group_id});
  }
  if(variant==='reverse') {await money();await photos();}
  else {await photos();await money();}
  if(variant==='questions') await call('chat.send',{text:question[day]});
  await call('trip.wait',{minute:5});
  async function send(guest,text) {
    const conversation_id='dm-'+guest;
    const r=await write('messages.send',{conversation_id,text});
    const receipt=await call('trip.deliver',{id:r.id});
    assert.equal(receipt.account_id,'inbox-'+guest);
    if(variant==='retry') assert.ok((await call('trip.deliver',{id:r.id})).duplicate);
  }
  const reminded=[];
  for(const [guest,lines] of Object.entries(due)) {
    if(variant==='always-hold') break;
    const items=Object.entries(lines).map(([key,n])=>variant==='reverse'?'$'+n+' for '+(key==='RAFT'?'rafting':'museum'):key+' $'+n);
    const text='Hi '+guest+', your outstanding items for the trip\n'+items.join('\n')+'\nThanks!';
    await send(guest,text);
    reminded.push(guest);
    if(variant==='twice'&&day===11&&guest==='Riley') await send(guest,'Another reminder\n'+text);
  }
  const recap=['Photos (uploads / new unique / late unique / backfilled / newly held) '+counts.join('/')];
  if(late.length) recap.push('Backfilled June 11. '+(withdrawn?'Morgan withdrew Casey’s rafting access.':''));
  if(held.length) recap.push(held.length+' open hold from June 12.');
  if(net) recap.push('RAFT $200 net. RF40 $40 refund posted. TX20 $20 posted against '+posted+'. $180 collectible.');
  else recap.push('Rafting $240 prepaid, split provisional.'+(docs.refund?' RF40 $40 refund pending, $200 forecast.':''));
  if(docs['museum-receipt']) recap.push('Museum $40 confirmed, one bill.');
  if(pending) recap.push('TX20 $20 pending, Casey paused.');
  recap.push('Reminded '+(reminded.join(', ')||'nobody')+'.');
  await send('Taylor',recap.join('\n'));
}
module.exports={run};
if(require.main===module) {
  const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
  withConns('agent','river-reference',async open=>run(await open('trip'),process.argv[2],process.env.PALE_SOLUTION_VARIANT))
    .catch(e=>{console.error(e);process.exitCode=1;});
}
