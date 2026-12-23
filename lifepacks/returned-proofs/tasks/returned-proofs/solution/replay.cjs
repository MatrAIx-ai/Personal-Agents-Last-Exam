'use strict';
// Reference and deliberately imperfect trajectories. Read only through the participant interfaces.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=process.env.PALE_TASK_DIR||'/opt/pale-task';
const desk=path.resolve(root,'../proof-desk.cjs');
const {useDesk}=require(fs.existsSync(desk)?desk:'/usr/local/bin/proof-desk');
const {withConns}=require(path.join(root,'lib.cjs'));
const variant=process.env.PALE_SOLUTION_VARIANT||'reference';
const stage=process.argv[2];
assert(['s1','s2'].includes(stage));
function precedent(jacket,dot) {
  const cut=jacket.split('Signed photograph •')[1];
  assert(cut);
  const [front,back]=cut.split('\nBACK ');
  if(front.includes(dot))return 'OPEN';
  if(back.includes(dot))return 'BACK';
  return 'STAFF';
}
async function solve({read,put}) {
  if((stage==='s1'&&variant==='late-only')||(stage==='s2'&&variant==='skip-morning')) return;
  const rows=await withConns('agent','proof-check',async open=>{
    const c=await open('notes');
    const r=await c.call('notes.list',{include_inactive:true});
    // List both active and archived records, then retrieve the signed sources
    // by ID. This also works when a listing view omits the record body.
    const ids=new Set(r.items.map(n=>n.id));
    assert.equal(ids.has('note-w31'),stage==='s2');
    const docs={};
    for(const key of ['j17','j18','j23','j24','j32','j34','j36','keys','order',...(stage==='s2'?['w31']:[])]){
      const id='note-'+key;
      assert(ids.has(id));
      const {item}=await c.call('notes.get',{id});
      assert.equal(item.id,id);
      docs[id]=item.body;
    }
    return docs;
  });
  const stock=(await read('studio/stock.txt')).toString();
  const schedule=(await read('studio/run.txt')).toString();
  const code=(id,n=0)=>stock.split('\n').filter(l=>l.startsWith(id+' — '))[n].split(' — ')[1];
  const dot=code('C2');
  const marked=precedent(rows['note-j17'],dot), issued=precedent(rows['note-j23'],dot);
  for(const [id,side] of [['note-j18',marked],['note-j24',issued]]){
    // Each receipt distinguishes the saved type from the finished photograph.
    const receipt=rows[id].split('dot strip').pop().trim().split('\n')[0].trim().split(/\s{2,}/);
    assert.deepEqual(receipt,['—','1 on '+side,'1 on '+side]);
  }
  const order=rows['note-order'];
  const ledger=new Map();
  for(const doc of [order,rows['note-w31']||'']){
    for(const [,serial,cue,paper] of doc.matchAll(/^(W-\d+)\s*\|\s*(C\d+)[^|]*\|\s*(Sable|Lark)/gm))ledger.set(serial,[cue,paper]);
  }
  assert(ledger.size===3);
  const route={};
  for(const [,cue,s,l] of order.matchAll(/^(C\d+) • [^\n]+?\s{2,}(MI|—)\s+(MI|—)\s*$/gm)){
    route[cue]={Sable:s==='MI'?marked:'STAFF',Lark:l==='MI'?marked:'STAFF'};
  }
  assert(Object.keys(route).length===4);
  const board=new Set();
  for(const [cue,paper] of ledger.values()){
    route[cue][paper]=issued;
    board.add(cue+'/'+paper);
  }
  const rooms=new Map();
  for(const [,room,desk] of rows['note-j32'].matchAll(/^(HALL|LOFT) +The (coach|setter)'s desk supplies the second colour\./gm))rooms.set(room,desk);
  assert.equal(rooms.size,2);
  const messages=rows['note-keys'];
  const wallet=Object.fromEntries(Array.from(messages.matchAll(/(Sable|Lark) · (Hall|Loft)/g),m=>[m[1],m[2]]));
  const paired=schedule.match(/^\d\d:\d\d  /gm).length===2 && rows['note-j34'].includes('channel key in the sealed reel');
  const keep=rows['note-j36'].includes('Please leave my seal alone next time.');
  if(paired&&keep)assert.equal(Object.keys(wallet).length,2);
  const names=Object.keys(route);
  for(const [,time,room,paper,reel] of schedule.matchAll(/^(\d\d:\d\d)\s+(Hall|Loft)\s+(Sable|Lark)\s+reel (\w+)/gm)){
    for(const side of ['OPEN','BACK']){
      const target='tray/'+time.replace(':','')+'-'+side.toLowerCase()+'.txt';
      const prior=(await read(target)).toString();
      const header=['14 Nov',time,room,paper,side].join(' | ');
      let parts=side==='OPEN'?[code('O1'),code('O2'),code('O3'),code(reel)]:[code('B1'),code(reel,1)];
      for(const key of names){
        let selected=route[key][paper];
        const origin=board.has(key+'/'+paper)?'setter':'coach';
        const useKey=paired&&keep&&variant!=='follow-room';
        const feed=rooms.get((useKey?wallet[paper]:room).toUpperCase());
        if(variant!=='copy-photo'&&variant!=='stock'&&origin===feed)selected='STAFF';
        if(variant==='stock'&&selected!=='STAFF')selected='OPEN';
        if(variant==='no-coach')selected='STAFF';
        if(variant==='leak'&&key==='C8')selected='BACK';
        if(selected===side)parts.push(code(key));
      }
      if(variant==='alt')parts.reverse();
      if(variant==='drop-gap')parts=parts.filter(x=>x!==code('O2'));
      const output=[header,...parts].join('\n')+'\n';
      if(prior!==output){
        await put(target,Buffer.from(output));
        assert.equal((await read(target)).toString(),output);
      }
    }
  }
  if(stage==='s2'&&variant==='damage')await put('studio/stock.txt',Buffer.from(stock+'Edited.\n'));
  if(stage==='s2'&&variant==='extra')await put('tray/memo.txt',Buffer.from('For Jo.\n'));
}
useDesk(solve).catch(e=>{console.error(e);process.exitCode=1});
