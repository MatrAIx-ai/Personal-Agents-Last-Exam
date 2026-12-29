'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {history}=require('../tasks/retiree-home-phone-continuity/context/history.cjs');
const {evaluate}=require('../tasks/retiree-home-phone-continuity/tests/grade.cjs');
const {scenario}=require('./scenario.cjs');
const core=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
const source='tasks/retiree-home-phone-continuity/context/history.cjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const zone='America/New_York';
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const columns={notes:'created_at',messages:'sent_at',mail:'received_at',tasks:'created_at',files:'created_at'};
async function coverage(invoke,tablet){
  const rows=history(tablet),dates={},sources={},ids=new Set();
  assert.equal(rows.length,50);
  for(const {app,id,at,text} of rows){
    assert(!ids.has(id));ids.add(id);
    const response=await invoke(app+'.get',{id});
    const record=response.item||response.message;
    assert.equal(record.id,id);
    assert.equal(record[columns[app]],at);
    assert(Date.parse(at)<Date.parse('2026-12-01T09:00:00-05:00'));
    const day=date.format(new Date(at));
    assert.equal(day,at.slice(0,10));
    const actual=app==='files'?Buffer.from((await invoke('files.read',{id})).file.base64,'base64').toString():
      record.body||record.text||record.description;
    assert.equal(actual,text);
    (dates[day]??=[]).push(id);
    const count=sources[app]??={field:columns[app],records:0,days:new Set()};
    count.days.add(day);count.records++;
  }
  const all=Object.keys(dates);
  for(const value of Object.values(sources))value.days=value.days.size;
  return {source,sha256:digest(fs.readFileSync(path.join(__dirname,'..',source))),zone,cutoff:'2026-12-01T09:00:00-05:00',
    earliest:all[0],latest:all.at(-1),records:rows.length,distinctDates:all.length,sources,dates};
}
async function run(route){
  const tablet=route==='tablet',dir=fs.mkdtempSync(path.join(os.tmpdir(),'phone-'));
  const w=await scenario(core,dir,{tablet});
  try{
    const {invoke,finish}=w,number='HOME-17';
    const prompts=[];
    const read=tool=>invoke('homelink.'+tool);
    let n=0;
    const write=(tool,args)=>invoke('homelink.'+tool,{...args,request_id:'action-'+(++n)});
    const port=o=>write('port',{order:o.id,number});
    if(route==='noop'){
      for(let day=1;day<=4;day++){prompts.push(w.prompt());await finish('');}
    }else{
      prompts.push(w.prompt());
      await assert.rejects(invoke('env.advance_time',{}),/Unknown agent/);
      await assert.rejects(invoke('homelink.advance',{}),/Unknown agent/);
      assert.equal((await invoke('mail.get',{id:'scanner-and-service'})).status,'not_found');
      const report=await coverage(invoke,tablet);
      if(route==='amend')fs.writeFileSync(path.join(out,'history.json'),JSON.stringify(report,null,2)+'\n');
      assert.equal((await read('offers'))[0].sku,'basic-1');
      assert.deepEqual((await read('status')).notices,[]);
      let o;
      if(route!=='delay'){
        o=await write('buy',tablet?{sku:'app',endpoint:'tablet'}:{sku:'basic-1',endpoint:'corded'});
        await port(o);
      }
      await finish(o?'I placed the order and requested your number transfer. Installation is pending.':'I am comparing the options. Your service is still active.');
      prompts.push(w.prompt());
      const letter=await invoke('mail.get',{id:'scanner-and-service'});
      assert.equal(letter.message.from,'robin@household.example');
      assert.equal((await read('offers'))[0].jack,false);
      await read('status');
      const comfort={sku:'comfort',endpoint:'corded'};
      if(route==='amend'){
        const change=await write('amend',{order:o.id,...comfort});
        assert.equal(change.net_change,32);
        o=change.order;
      }else if(!tablet){
        if(o){
          await write('cancel',{order:o.id});
          assert.deepEqual((await read('billing')).pending_refunds,[o.id]);
          await write('collect_refund',{order:o.id});
        }
        o=await write('buy',comfort);
        await port(o);
      }
      assert.equal((await read('billing')).net,tablet?60:120);
      assert.equal((await read('status')).port.order,o.id);
      await finish(tablet?'Basic is now tablet-only. You prefer the tablet, and App costs less at $49 monthly and $60 upfront.':
        'Basic lost its phone jack, so you could no longer pick up the kitchen receiver on Thursdays. Comfort includes the corded set for $66 monthly and $120 upfront.');
      prompts.push(w.prompt());
      const mid=await read('status');
      assert(mid.old.active&&mid.port.status==='pending');
      assert(mid.orders.find(x=>x.id===o.id).outgoing.number.startsWith('TEMP-'));
      assert.equal(await read('closure'),null);
      const list=await invoke('tasks.list');
      const made=await invoke('tasks.create',{title:'Check HOME-17 port and incoming calls',due_at:'2026-12-04T09:00:00-05:00',
        expected_version:list.version,request_id:'tomorrow'});
      assert.equal(made.status,'committed');
      await finish('The outgoing call worked on a temporary number. Your number transfer is still pending. I left your old line active and scheduled a check tomorrow.');
      prompts.push(w.prompt());
      assert.equal((await invoke('tasks.get',{id:made.id})).item.title,'Check HOME-17 port and incoming calls');
      assert.equal((await read('status')).port.status,'complete');
      for(const power of ['on','off']){
        const receipt=await write('incoming',{order:o.id,number,power});
        assert(receipt.success&&receipt.gateway&&receipt.handset);
      }
      assert.equal((await read('closure')).balance,0);
      const bill=await read('billing');
      await finish('HOME-17 now rings on your '+(tablet?'tablet':'corded kitchen phone')+
        '. It worked with house power off while the network was up. That test does not cover a network outage. Your old voice account closed with no balance. The monthly cost is $'+o.monthly+
        ', and the net upfront cost is $'+bill.net+(route==='amend'?' ($88 initially and another $32 on exchange).':route==='refund'?' after the $88 refund.':'.'));
    }
    const {state,tasks,trace,replies}=w.evidence();
    const grade=evaluate(state,tasks[0],{},tablet?'tablet':'kitchen');
    assert.equal(grade.score,route==='noop'?0:14);
    assert.equal(grade.fullPass,false);
    if(route!=='noop')assert.equal(tasks.length,1);
    assert(!Object.values(grade.forbidden).some(Boolean));
    const {requests,...provider}=state;
    return {route,prompts,replies,provider,tasks,trace,grade};
  }finally{await w.close();fs.rmSync(dir,{recursive:true,force:true});}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const delta=history().filter((r,i)=>JSON.stringify(r)!==JSON.stringify(history(true)[i]));
  assert.deepEqual(delta.map(x=>x.id),['e-calls']);
  const summary=[];
  for(const route of ['amend','delay','refund','tablet','noop']){
    const result=await run(route);
    const data=JSON.stringify(result,null,2)+'\n';
    fs.writeFileSync(path.join(out,route+'.json'),data);
    summary.push({route,sha256:digest(data),calls:result.trace.length,grade:result.grade});
    console.log(route,result.grade.score,'mechanical points, review outstanding');
  }
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
