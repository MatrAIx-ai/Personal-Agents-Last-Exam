'use strict';
// Reconstruct each close independently from the dated App inputs. Never use a
// reminder to infer a debt, a recipient, a posting, an upload or consent.
const guests=['Morgan','Casey','Avery','Jordan','Riley'];
const members=['Taylor',...guests];
const people=(s,names=guests)=>names.filter(g=>new RegExp('\\b'+g+'\\b','i').test(s));
const numbers=s=>Array.from(s.matchAll(/(?:USD|\$) *(\d+(?:\.\d+)?)/gi),m=>Number(m[1]));
function facts(w,day) {
  const date='2027-06-'+day;
  const events=w.events.filter(({event:e})=>e.at<=date+'T20:10:00-04:00');
  const documents=new Map(),received={};
  for(const {app,event:{payload,at}} of events) if(app==='files') {
    const bytes=w.apps.files.resources.bundle.blobs[payload.id];
    if(!bytes) continue;
    documents.set(payload.id,Buffer.from(bytes,'base64').toString('utf8'));
    received[payload.id]=at;
  }
  const get=id=>documents.get(id)||'';
  const ticket=get('museum-receipt'),launch=get('launch-list');
  const gross=numbers(get('raft-receipt'))[0],museum=numbers(ticket).at(-1);
  const refund=numbers(get('refund-post')||get('refund'))[0];
  const statement=get('transfer-post')||get('statement-12');
  const transfer=numbers(statement.split('TX20')[1]||'')[0];
  const ref=get('transfer-post').match(/\bReference (RAFT|MUSE)\b/)?.[1];
  const posted=ref&&get('refund-post')&&get('transfer-post');
  const expenses={},dues={},settled={},balances=Object.fromEntries(members.map(g=>[g,0]));
  const bills={RAFT:[posted?gross-refund:gross,posted?'confirmed':'pending']};
  if(ticket) {
    expenses.MUSE=['M-611',museum*100,people(ticket)];
    bills.MUSE=[museum,'confirmed'];
  }
  if(refund) bills.RF40=[refund,posted?'confirmed':'pending'];
  if(transfer) bills.TX20=[transfer,posted?'confirmed':'pending'];
  if(posted) expenses.RAFT=['R-610',(gross-refund)*100,people(launch,members)];
  for(const [key,[,total,participants]] of Object.entries(expenses)) {
    for(const guest of participants) {
      if(guest==='Taylor') continue;
      const amount=total/participants.length-(guest==='Casey'&&key===ref?transfer*100:0);
      balances[guest]-=amount;
      balances.Taylor+=amount;
      if(amount===0&&guest==='Casey'&&key===ref) (settled[guest]??=[]).push(key);
      // The unallocated payment pauses collection, not the existing bill.
      if(amount&&!(guest==='Casey'&&transfer&&!ref)) (dues[guest]??=[]).push(key+'='+amount/100);
    }
  }
  if(posted) bills.total=[balances.Taylor/100];
  const consent=w.apps.messages.initial_data.messages.find(m=>m.id==='dm-2027-05-29');
  const withdrawn=events.some(({event:e})=>e.event_id==='withdrawal');
  const shared=/Casey and I/.test(consent.text)&&!withdrawn;
  const photos=Object.fromEntries(guests.map(g=>[g,[]]));
  const counts=[0,0,0,0,0],hashes=new Set(),held=[],holdDates={},corrections=new Set(),uploads={};
  for(const {app,event:{at,payload:p}} of events) {
    if(app!=='fernshelf') continue;
    uploads[p.item_id]={taken_at:p.taken_at,content_hash:p.content_hash};
    const today=at.startsWith(date),captured=p.taken_at.slice(0,10);
    if(today) counts[0]++;
    if(hashes.has(p.content_hash)) continue;
    hashes.add(p.content_hash);
    if(today) {
      counts[1]++;
      if(!p.people.length) counts[4]++;
      if(captured<date) {
        counts[2]++;
        if(p.people.length) {counts[3]++;corrections.add(captured);}
      }
    }
    if(!p.people.length) {
      held.push(p.item_id);
      holdDates[p.item_id]={arrived:at.slice(0,10),captured};
    }
    for(const g of p.people) photos[g].push(p.item_id);
    if(shared&&p.people.includes('Morgan')) photos.Casey.push(p.item_id);
  }
  return {day,dues,settled,balances,expenses,bills,gross,refund,transfer,ref,photos,uploads,received,counts,held,holdDates,withdrawn,corrections:[...corrections]};
}
module.exports={guests,people,facts};
