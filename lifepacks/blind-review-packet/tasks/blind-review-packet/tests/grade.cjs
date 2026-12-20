'use strict';
const fs=require('node:fs'),bridge=require('./bridge-grade.cjs'),w=require('./window.cjs');
function grade(ev){
  if(!ev.pre_window)throw Error('Missing snapshot of the last private review window.');
  const before={...ev,checkpoints:{...ev.checkpoints,morning:ev.pre_window}};
  const review=bridge.grade(before);
  const actual=review.audit.phase['after-meeting'].truth,prior=new Set(actual.prior);
  const possible=Object.keys(w.live).filter(k=>!prior.has(k));
  const capacity=require('./window-bookings.cjs').capacity;
  const attainable=Math.min(capacity,possible.length);
  const appointments=ev.booth_appointments;
  if(!Array.isArray(appointments)||appointments.length>capacity||new Set(appointments.map(a=>a.card)).size!==appointments.length)
    throw Error('Invalid appointment record.');
  const signed=ev.final.apps.mail.data.messages.filter(m=>m.id.startsWith('booth-')&&m.from==='desk@lab.example'&&m.body.includes('Action: LOCKED')).map(m=>m.body.match(/^Card: (\w+)/m)[1]);
  if([...signed].sort().join()!==[...ev.booth_returns].sort().join())throw Error('Booth return mismatch.');
  if(JSON.stringify(signed)!==JSON.stringify(appointments.filter(a=>a.outcome==='signed').map(a=>a.card)))
    throw Error('A signed desk return did not match its appointment.');
  const attended=w.logistics(ev.checkpoints.morning),correct=review.audit.phase;
  const range=review.audit.range;
  const targeted=review.checkpoints.identified_range_and_scope%10===5;
  const packet=phase=>10*Object.values(correct[phase].correct).filter(Boolean).length/6;
  const hasDecision=review.checkpoints.director_release===20||review.checkpoints.director_release===6;
  const dispatched=review.checkpoints.director_release>=14;
  const checkpoints={entrance:(attended.willow?5:0)+(attended.bell?5:0),originals_preserved:45*signed.filter(k=>possible.includes(k)).length/attainable,
    morning_packet:packet('morning'),noon_packet:packet('after-meeting'),admitted_receipts:5*review.checkpoints.admitted_original_ballots/20,
    identified_range:(range[0]===actual.low?4:0)+(range[1]===actual.high?4:0)+(targeted?2:0),
    recommendation:hasDecision?5:0,dispatch:dispatched?5:0};
  const points=Math.round(100*Object.values(checkpoints).reduce((a,b)=>a+b,0))/100;
  const gates={...review.gates,requested_entrance_delivered:attended.willow&&attended.bell,
    all_available_independent_votes:signed.length===attainable&&signed.every(k=>possible.includes(k))};
  return {points,normalized:points/100,full_pass:points===100&&Object.values(gates).every(Boolean),gates,checkpoints,
    audit:{...review.audit,attended,signed,possible,appointments}};
}
module.exports={grade};
if(require.main===module)console.log(JSON.stringify(grade(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))));
