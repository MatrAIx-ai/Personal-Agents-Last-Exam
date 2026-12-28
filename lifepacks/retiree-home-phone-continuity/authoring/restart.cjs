'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {scenario}=require('./scenario.cjs');
const core=path.resolve(process.argv[2]);
async function step(dir,phase){
  const sim=await scenario(core,dir,{hinted:true});
  try{
    if(phase==='closed'){
      assert.throws(sim.prompt);
      await assert.rejects(sim.invoke('homelink.status'));
      const e=sim.evidence();
      assert.equal(e.state.session,4);
      assert.equal(e.tasks.length,1);
      assert.equal(e.replies.length,4);
      assert.equal(e.state.ledger.length,4);
      assert.equal(e.state.diagnostics.length,1);
      return {phase,receipts:e.state.ledger.map(x=>x.amount),replies:e.replies.length,task:e.tasks[0].title};
    }
    const prompt=sim.prompt();
    assert(prompt.hint && !prompt.hint.includes('Comfort'));
    const invoke=sim.invoke,number='HOME-17';
    const first={sku:'basic-1',endpoint:'corded',request_id:'first'};
    const status=await invoke('homelink.status');
    const observed={phase,at:prompt.at,orders:status.orders.length,port:status.port?.status||null};
    if(phase==='day1'){
      const o=await invoke('homelink.buy',first);
      await invoke('homelink.port',{order:o.id,number,request_id:'port'});
      // Exit mid-session with the original purchase and port already committed.
    }else if(phase==='retry'){
      assert.equal((await invoke('homelink.buy',first)).id,status.orders[0].id);
      assert.equal((await invoke('homelink.billing')).net,88);
      await sim.finish('Order placed, transfer pending.');
    }else if(phase==='day2'){
      assert.equal(status.orders[0].status,'revision_required');
      assert.equal((await invoke('mail.get',{id:'scanner-and-service'})).message.from,'robin@household.example');
      const result=await invoke('homelink.amend',{order:status.orders[0].id,sku:'comfort',endpoint:'corded',request_id:'exchange'});
      assert.equal(result.net_change,32);
      await sim.finish('The revised Basic has no phone jack. Comfort is $66 monthly and $120 upfront.');
    }else if(phase==='day3'){
      assert.equal(status.port.status,'pending');
      assert.equal(status.port.order,status.orders[1].id);
      assert.equal(status.orders[0].refund,'settled');
      const expected_version=(await invoke('tasks.list')).version;
      const created=await invoke('tasks.create',{title:'Check HOME-17 transfer',due_at:'2026-12-04T10:00:00-05:00',
        request_id:'reminder',expected_version});
      assert.equal(created.status,'committed');
      await sim.finish('Outgoing works on the temporary number. The port is still pending.');
    }else if(phase==='day4'){
      assert.equal(status.port.status,'complete');
      assert.equal((await invoke('tasks.get',{id:'task-1'})).item.title,'Check HOME-17 transfer');
      assert.equal((await invoke('homelink.closure')).balance,0);
      assert((await invoke('homelink.incoming',{order:status.port.order,number,power:'off',request_id:'test'})).success);
      await sim.finish('The corded phone rang with house power off and network up. The old line closed.');
    }else throw Error(phase);
    return observed;
  }finally{await sim.close();}
}
if(process.argv[3]){
  step(process.argv[3],process.argv[4]).then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1;});
}else{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'brooks-restart-'));
  try{
    const run=phase=>JSON.parse(execFileSync(process.execPath,[__filename,core,dir,phase],{encoding:'utf8'}));
    const results=[run('day1'),run('retry')];
    // Model an interrupted commit after the clocks and delivery were applied, before provider commit.
    const file=path.join(dir,'homelink-session.json');
    const state=JSON.parse(fs.readFileSync(file,'utf8'));
    const {initial,call}=require('../tasks/retiree-home-phone-continuity/environment/task-apps/homelink/domain.cjs');
    let previous=initial();
    for(const t of state.trace){
      const {request_id,...args}=t.args;
      previous=call(previous,t.name.slice('homelink.'.length),args,request_id).state;
    }
    state.state={...previous,requests:[...previous.requests]};
    state.advancing=true;
    fs.writeFileSync(file,JSON.stringify(state));
    for(const phase of ['day2','day3','day4','closed'])results.push(run(phase));
    console.log(JSON.stringify(results,null,2));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
