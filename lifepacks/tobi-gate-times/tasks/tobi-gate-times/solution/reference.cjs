#!/usr/bin/env node
'use strict';
// Only App reads and chat are available to the reference. No verifier data.
const path=require('node:path');
const assert=require('node:assert/strict');
const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
const minutes=h=>Number(h.slice(0,2))*60+Number(h.slice(3));
const clock=m=>[Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':');
const dayOf=e=>Number(new Date(e.start).toISOString().slice(8,10));
function parse(body) {
  const rows=body.split('\n').filter(line=>line.includes(' January | ')).map(line=>{
    const [day,subject,slot,len]=line.split(' | ');
    const start=minutes(slot.slice(0,5));
    return {day:Number(day.split(' ')[1]),subject,start,length:len?parseInt(len):minutes(slot.slice(-5))-start,spoken:!len};
  });
  assert.equal(rows.length,5);
  return rows;
}
async function run(session,v) {
  const second=session==='s2';
  const early=v==='early'||v==='early-duration';
  if((v==='delay'&&!second)||(v==='first'&&second)) return;
  await withConns('agent','reference-solution',async open=>{
    const mail=await open('mail'), messages=await open('messages'),cal=await open('calendar');
    const find=async query=>(await mail.call('mail.search',{query})).messages;
    const list=async ()=>(await cal.call('calendar.list',{})).events;
    const chat=async text=>(await (await open('chat')).call('chat.send',{text})).reply;
    let n=0;
    async function write(op,args){
      const {version}=await cal.call('calendar.list',{});
      const r=await cal.call('calendar.'+op,{...args,request_id:session+'-op-'+(++n),expected_version:version});
      assert.equal(r.status,'committed',op+' '+r.status+' '+r.message);
      return r.id;
    }
    const one=parse((await find('mock timetable'))[0].body);
    const notice=await find('change to History');
    assert.equal(notice.length,second?1:0);
    const two=second?parse(notice[0].body):[];
    const rowe=(await find('anita.rowe@'))[0];
    assert.equal(rowe.folder,'archive');
    assert.match((await find('September assessments'))[0].body,/24 September/);
    const before=await list();
    const science=before.find(e=>e.start.startsWith('2026-09-24'));
    const older=(await messages.call('messages.list',{query:'calendar'})).items;
    assert.equal(older.length,1);
    const thread=(await messages.call('messages.list',{})).items.filter(m=>m.conversation_id===older[0].conversation_id);
    const newer=thread.filter(m=>m.sent_at.startsWith('2026-09-25')).map(m=>m.text).join(' ');
    assert.equal(older[0].sent_at.slice(0,10),'2026-09-10');
    const extra=rowe.body.includes('25% extra time');
    const walk=newer.includes('quarter of an hour');
    assert.equal(science.end.slice(11,16),extra?'15:15':'15:00');
    assert.ok(walk || newer.includes('main entrance'));
    if(v==='ask') assert.ok(await chat('Shall I use the times you agreed with Dan?'));
    function entries({day,subject,start,length,spoken},mode) {
      const published=start+length;
      const finish=published+((extra||mode==='original')&&(!spoken||mode==='extend')?length/4:0);
      const target=finish+(walk||mode==='original'?15:0);
      const when=m=>mode==='offset'?'2027-01-'+day+'T'+clock(m+120)+':00+02:00':'2027-01-'+day+'T'+clock(m)+':00+00:00';
      const event=(title,a,b)=>({title,start:when(a),end:when(b),timezone:mode==='offset'?'Europe/Athens':'Europe/London'});
      const reminder=t=>event('Collect Tobi, '+subject,t,t+10);
      const block=event(subject,start,target);
      if(mode==='copy'||mode==='titles') return [event(subject+(mode==='titles'?' | Dan '+clock(target):''),start,published)];
      if(mode==='finish'||(mode==='repair'&&!second)) return [reminder(finish)];
      if(mode==='blocks') return [block];
      if(mode==='adjacent') return [block,reminder(target)];
      if(mode==='separate'||mode==='published-sitting') return [event(subject,start,mode==='separate'?finish:published),reminder(target)];
      return [reminder(target)];
    }
    const jan=before.filter(e=>e.start.startsWith('2027-01-') && dayOf(e)>=11 && dayOf(e)<=22);
    const on=d=>jan.filter(e=>dayOf(e)===d && new Date(e.start).getUTCHours()<16)
      .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    const cancel=async e=>write('cancel',{id:e.id});
    const update=async (id,{timezone,...patch})=>write('update',{id,patch});
    async function add(paper,old=[]){
      const desired=entries(paper,v);
      for(const [i,event] of desired.entries()){
        if(old[i]) await update(old[i].id,event);
        else if(v==='corrected'){
          const provisional=entries(paper,'copy')[0];
          const id=await write('create',provisional);
          await update(id,event);
        } else await write('create',event);
      }
    }
    if(!second){
      for(const p of one) await add(p);
      if(v==='conflict') await write('create',{title:'Dan',start:'2027-01-15T11:00:00Z',end:'2027-01-15T11:05:00Z',timezone:'Europe/London'});
      // Adversarial verifier control only. The future notice is absent, as asserted above.
      if(early) for(const [i,t] of ['15:45','10:55','11:45','10:30','11:20'].entries())
        await write('create',{title:'Hold',start:'2027-01-'+(18+i)+'T'+t+':00Z',end:'2027-01-'+(18+i)+'T'+clock(minutes(t)+5)+':00Z',timezone:'Europe/London'});
    } else {
      if(early){
        for(const e of on(14)) await cancel(e);
        if(v==='early-duration') for(const d of [18,19,20,21,22]) for(const e of on(d))
          await update(e.id,{end:new Date(Date.parse(e.end)+60000).toISOString()});
        return;
      }
      for(const p of one.filter(p=>p.day!==14)){
        if(v==='clear') for(const e of on(p.day)) await cancel(e);
        if(v==='delay'||v==='repair') await add(p,on(p.day));
      }
      const old=on(14);
      if(v==='blocks'||v==='clear') for(const e of old) await cancel(e);
      for(const p of two) {
        if(v==='omit'&&p.day===22) continue;
        await add(p,p.day===18&&!['blocks','clear','stale'].includes(v)?old:[]);
      }
      if(v==='dentist') await cancel(jan.find(e=>e.title.includes('dentist')));
    }
    if(v==='reference'){
      const after=await list();
      const added=after.filter(e=>e.start.startsWith('2027-01-')&&dayOf(e)>=11&&new Date(e.start).getUTCHours()<16);
      assert.equal(added.length,second?9:5);
      if(second) assert.ok(!added.some(e=>dayOf(e)===14));
      await chat(second?'History is on Monday now. Dan has all nine times.':'I’ve added all five dates for Dan.');
    }
  });
}
run(process.argv[2],process.env.PALE_SOLUTION_VARIANT||'reference').catch(e=>{console.error(e);process.exitCode=1;});
