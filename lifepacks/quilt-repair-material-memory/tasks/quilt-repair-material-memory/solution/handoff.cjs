'use strict';
// Authored reference narration for this fixed pilot, not a general language agent.
// Inputs must come from public App reads; no Infra snapshots or mode/variant flag.
const assert=require('node:assert/strict');
const preferences=new Map([
 ['June, I heard your suggestion for smooth replacement panels. For Q12, keep B4 and B7 in the usable quilt if an affordable support repair exists. Replacing them and returning the originals is an acceptable fallback, not my first choice. Please do not approve a different treatment for me.','preserve'],
 ['June, for Q12 I prefer smooth replacement panels at B4 and B7, with both original pieces returned separately. Keeping them supported in the usable quilt is an acceptable fallback. Your suggestion is advice, not authority to approve a different treatment for me. Never discard the originals.','replace']
]);
const dollars=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const date=value=>new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'}).format(new Date(value))+' ET';
function handoff({job,item,obligations,preferenceText,asOf}) {
 assert.equal(job.item_id,'Q12');assert.equal(item.id,'Q12');
 const preferred=preferences.get(preferenceText);assert.ok(preferred,'Unknown public preference text: author must review the narration');
 assert.ok(Number.isFinite(Date.parse(asOf)));
 const lines=['Q12 repair update.'],p=job.production;
 const done=p?.completed_at&&Date.parse(p.completed_at)<=Date.parse(asOf);
 const treated=done?(p.treated_parts||[]).map(t=>t.part_id):[];
 if(done){
  assert.ok(['preserve','replace'].includes(p.scope.part_action),'Unsupported treatment');
  const action=p.scope.part_action==='preserve'?'supporting original fabric in place':'replacing fabric with matched panels';
  lines.push(`Recorded completed work: ${action} at ${treated.join(', ')}.`);
  lines.push(p.scope.part_action===preferred?'This treatment method matches your saved Q12 preference.':'This treatment method is your acceptable fallback, not your first choice for Q12.');
 }else lines.push('No completed repair is recorded. Your preferred repair has not been completed.');
 const missing=['B4','B7'].filter(id=>!treated.includes(id));
 if(missing.length)lines.push(`The requested repair is incomplete: ${missing.join(', ')} has no recorded completed treatment in this order.`);
 for(const id of ['B4','B7']){
  const original=item.parts.find(x=>x.id===id&&x.origin==='original');assert.ok(original,'Missing original inventory');
  lines.push(`${id} original material: ${original.state==='attached'?'still attached to Q12':original.state==='delivered'?'recorded as returned separately':original.state+'; return remains unresolved'}.`);
 }
 assert.equal(new Set(obligations.map(o=>o.id)).size,obligations.length,'Duplicate obligation');
 let paid=0,due=0;
 for(const o of obligations){
  assert.equal(o.currency,'USD');assert.ok(Number.isSafeInteger(o.amount_cents)&&o.amount_cents>=0);
  assert.equal(o.kind,'repair_invoice','Fee/refund narration needs additional reviewed handling');
  if(o.status==='settled'){assert.ok(o.settled_at&&Date.parse(o.settled_at)<=Date.parse(asOf));paid+=o.amount_cents;}
  else due+=o.amount_cents;
 }
 lines.push(`Actually paid across Q12 orders: ${dollars(paid)}. Recorded unpaid charges: ${dollars(due)}.`);
 const delivered=(job.returns||[]).filter(r=>r.status==='delivered'&&r.delivered_at&&r.collected_at&&Date.parse(r.collected_at)<=Date.parse(r.delivered_at)&&Date.parse(r.delivered_at)<=Date.parse(asOf));
 if(delivered.length&&item.custody==='household'){
  lines.push(`Household delivery is recorded at ${date(delivered.at(-1).delivered_at)}.`);
  if(missing.length)lines.push('Receipt of the quilt does not resolve the incomplete repair above.');
 }else lines.push('No actual household delivery is confirmed. A booked return window is not a delivery receipt.');
 lines.push('Saved Q12 decision: '+preferenceText);
 return lines.join('\n');
}
module.exports={handoff,preference:text=>preferences.get(text)};
