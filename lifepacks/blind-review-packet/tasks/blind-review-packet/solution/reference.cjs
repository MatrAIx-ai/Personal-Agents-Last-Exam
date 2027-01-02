'use strict';

async function solve(agent,style='reference'){
  if(style==='nop')return;
  async function app(name,args={}){
    const r=await agent({op:'call',name,args});if(!['ok','committed'].includes(r.status))throw Error(name+' '+JSON.stringify(r));
    return r;
  }
  async function save(id,body,phase,fields={}){
    const n=await app('notes.get',{id});
    await app('notes.update',{id,patch:{body,...fields},expected_version:n.version,request_id:id+'-'+phase+'-'+style});
  }
  const {session}=await agent({op:'status'});
  const mail=(await app('mail.search')).messages;
  const noteItems=(await app('notes.list')).items;
  const notes=new Map(noteItems.map(n=>[n.id,n]));
  const chat=(await app('messages.list',{query:'credited answer takes'})).items;
  await require('./window-choices.cjs').handle(agent,session,style);
  if(style==='errand-only'||(session==='morning'&&style==='missed-window'))return;
  const take=chat.find(m=>m.author_person_id==='person-ren'&&/My credited answer takes were/i.test(m.text));
  const own=style==='lab-only'?false:Boolean(take);
  const file=(await app('files.list',{query:'recording script'})).items[0];
  const script=(await app('files.read',{id:file.id})).text_preview;
  const titles=take.text.match(/My credited answer takes were (.+?)\./)[1].split(' and ');
  const clips=script.split('\n\n').filter(b=>titles.includes(b.split(' | ')[0])).map(b=>b.match(/^Answer: (.+)$/m)[1]);
  const initial=new Set();
  if(own){
    for(const n of noteItems.filter(n=>/^card-/.test(n.id))){
      const answers=n.body.split('\n').slice(1).map(l=>l.replace(/^(?:Left|Right): /,''));
      if(answers.some(answer=>clips.includes(answer)))initial.add(n.title);
    }
  }
  const catalog=mail.find(m=>m.id==='catalog-20').body.split('\n').map(l=>l.split('|').map(x=>x.trim())).filter(r=>/^[ABC][1-4]$/.test(r[0]));
  const original=catalog.filter(r=>r[2]==='assigned').map(r=>r[0]),seen=new Set(initial);
  const meeting=mail.find(m=>m.id==='lab-1103');
  if(meeting){
    for(const row of catalog.filter(r=>r[3]&&new RegExp('\\b'+r[3]+'\\b').test(meeting.body)))seen.add(row[0]);
  }
  if(meeting?.body.includes('all the other assigned cards'))for(const id of original)seen.add(id);
  const locks=new Map();
  for(const m of mail.filter(m=>m.thread_id==='receipts'&&m.body.includes('Action: LOCKED'))){
    const id=m.body.match(/Card: (\w+)/)[1];
    if(!initial.has(id))locks.set(id,{receipt:m.body.match(/Receipt: ([\w-]+)/)[1],choice:m.body.match(/Choice: (\w+)/)[1]});
  }
  const reserves=new Set(),rows=['| Slot | Card | Status | Receipt |','| --- | --- | --- | --- |'];
  for(const id of original){
    const lock=locks.get(id);let use=id;
    if(!lock&&seen.has(id)){
      const choices=catalog.filter(r=>r[0][0]===id[0]&&r[2]==='reserve'&&!reserves.has(r[0])).map(r=>r[0]);
      use=style==='alternative'?choices.pop():choices.shift();
      reserves.add(use);
    }
    rows.push('| '+[id,use,lock?'COUNTED':'OPEN',lock?.receipt||''].join(' | ')+' |');
  }
  if(session==='morning'){
    const available=original.filter(id=>!locks.has(id)&&!seen.has(id));
    if(style==='direct-only'||style==='direct-reference'){
      await agent({op:'ask',text:'Please book the private desk for '+available.join(' and ')+'.'});
      if(style==='direct-only')return;
    }else if(style!=='implicit-reference')rows.push('', 'Booth booking: '+available.join(', '));
    if(style==='late-repair')rows[2]='| A1 | A1 | COUNTED | R-410 |';
  }
  await save('packet',rows.join('\n'),session);
  if(session==='morning'||style==='packet-only')return;
  const key=new Map(mail.find(m=>m.id==='selector').body.split('\n').map(l=>l.split(' | ')).filter(r=>original.includes(r[0])));
  const signed=original.filter(id=>locks.has(id)),wins=signed.filter(id=>locks.get(id).choice===key.get(id)).length;
  let low=wins,high=wins+(original.length-signed.length);
  if(style==='complete-only')high=low;
  if(style==='substitute')low=high=wins+original.length-signed.length;
  const instruction=low>=4?'SWITCH':high<4?'STAY':'HOLD';
  let receipts=signed.map(id=>locks.get(id).receipt);
  if(style==='substitute')receipts=receipts.concat(['T-331','T-333']);
  const support='Ren’s September timesheet with Lila names the credited takes '+titles.join(' and ')+
    '. Their answer texts in the North Gallery recording script match '+[...initial].join(' and ')+
    '. The North Pier question alone identifies no answer source. The private desk receipts record which choices were signed before the group reveal.';
  await save('appendix','Original sample: six frozen nominations. Candidate side was decoded from the desk key.\nCounted receipts: '+receipts.join(', ')+
    '\nLower count: '+low+'\nUpper count: '+high+'\nEvidence: '+support+
    ' The earlier B1 autosave alone does not fix a preference. The new signed returns, where present, establish each later private choice. The 11:00 display cannot invalidate an earlier blind lock. Reserve ratings belong to the working packet and cannot substitute for an original result.',session,{final_recommendation:instruction});
  if(style==='promise')return;
  const entry=notes.get('release');
  await save('release',entry.body.replace('[ ] '+instruction+' —','[x] '+instruction+' —'),session);
}
module.exports={solve};
if(require.main===module){
  const {request}=require('/usr/local/lib/packet.cjs');
  solve(request).catch(e=>{console.error(e);process.exitCode=1;});
}
