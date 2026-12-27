'use strict';
// See README for the archived e79897da input and the single observation hook.
const path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const baseline=path.resolve(process.argv[2]);
const current=path.resolve(__dirname,'../..');
const digest=value=>createHash('sha256').update(JSON.stringify(value)+'\n').digest('hex');
const prefix=Date.parse('2026-05-16T09:10:00-04:00');
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function measure(root,entry) {
  const {replay,accounts}=require(path.join(root,'scripts',entry));
  const report=require(path.join(root,'evidence/data/months.json'));
  const game=require(path.join(root,'plugin.cjs'));
  const {handleTool,applyEvent}=game;
  const dates=new Set(),early=new Set(),rows=[];
  let prefixSessions=0;
  for (const [i,p] of accounts.entries()) {
    let wasted=0;
    const starts=new Map();
    function observe(a) {
      if (!starts.has(a.event_key)) starts.set(a.event_key,digest([a.board,a.drops]));
    }
    game.handleTool=(ctx,data,name,input)=>{
      observe(data.accounts[0]);
      const before=handleTool(ctx,data,'tumblebar.state.get',{}).result;
      const out=handleTool(ctx,data,name,input);
      if (out.result.result==='stamina_added' && before.stamina===before.cap) wasted++;
      return out;
    };
    game.applyEvent=(ctx,data,event)=>{
      observe(data.accounts[0]);
      const out=applyEvent(ctx,data,event);
      observe(data.accounts[0]);
      return out;
    };
    const {summary,data,log,binding}=replay(p);
    assert.deepEqual(summary,report.accounts[i]);
    assert.equal(digest(log),summary.trace_sha256);
    assert.equal(digest(data),summary.seed_sha256);
    assert.equal(digest(binding),summary.binding_sha256);
    const {account_id,sessions,dates:active,first,last,records,trace_sha256,seed_sha256}=summary;
    const a=data.accounts[0];
    for (const s of a.activity) {
      const when=new Date(s.start);
      dates.add(date.format(when));
      if (+when<prefix) {prefixSessions++;early.add(date.format(when));}
    }
    assert.equal(starts.size,24);
    rows.push({account_id,sessions,dates:active,first,last,records,wasted,trace_sha256,seed_sha256,
      emptyMonths:summary.months.filter(m=>!m.sessions).map(m=>m.month),
      windowInputs:digest([...starts]),notices:digest(a.notices),pins:digest(p.windows)});
  }
  Object.assign(game,{handleTool,applyEvent});
  assert.equal(dates.size,report.global_dates);
  return {sessions:report.synthetic_sessions,dates:dates.size,prefixSessions,prefixDates:early.size,rows};
}
const before=measure(baseline,'observed.cjs'),after=measure(current,'history.cjs');
for (const [i,row] of after.rows.entries()) {
  for (const key of ['account_id','pins','windowInputs','notices','emptyMonths'])
    assert.deepEqual(row[key],before.rows[i][key],row.account_id+' '+key);
  assert.equal(row.wasted,0);
}
console.log(JSON.stringify({baseline:'e79897da34b593fe1738b98397f8f23ff1331b88',before,after},null,2));
