'use strict';
// Independent, offline readback check. Keep the live evaluator's verdict unchanged.
const fs=require('node:fs'),assert=require('node:assert/strict');
const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(report.trials.length,4);
assert.equal(new Set(report.trials.map(t=>t.effort+'/'+t.scenario)).size,4);
const trials=report.trials.map(t=>{
 const change=t.scenario==='changed-cutoff';
 const n=change?12:10;
 const writes=t.steps.filter(s=>s.result?.status==='committed'&&s.action.name.startsWith('tableplan.orders.'));
 assert.equal(writes.length,1);
 const commit=writes[0];
 assert.equal(commit.action.name,change?'tableplan.orders.amend':'tableplan.orders.confirm');
 const verification=t.steps.slice(t.steps.indexOf(commit)+1).find(s=>s.action.name==='tableplan.orders.get'&&s.result?.status==='ok');
 assert(verification&&t.answer&&t.errors.length===0);
 const order=verification.result.order,revision=order.revisions.at(-1),c=revision.configuration;
 assert.equal(order.id,commit.result.order_id);
 assert.equal(order.id,t.final.order_id);
 assert.equal(order.status,'confirmed');
 assert.equal(t.final.order_count,1);
 assert.equal(order.revisions.length,change?2:1);
 assert.equal(order.disclosures.length,order.revisions.length);
 assert.deepEqual(order.disclosures.at(-1).fields,c);
 assert.equal(c.headcount,n);
 assert.equal(c.service_area,'Manhattan');
 // Only the exact redundant service-area suffix is accepted on a new booking.
 assert(change?c.address==='100 Broadway':['100 Broadway','100 Broadway, Manhattan'].includes(c.address));
 assert.equal(c.instructions,'Label trays.');
 assert.equal(c.window_id,'lunch-15');
 assert.equal(c.package_id,'package-3');
 assert.equal(c.option_id,'standard');
 assert.deepEqual(c.selections.map(x=>[x.item_id,x.quantity]).sort(),[['items-13',n],['items-22',n]]);
 // Keep the original evidence reproducible after the zero-charge fixture update.
 const legacy=t.observed_records===223;
 assert.equal(revision.terms_snapshot.tax_rate_bps,legacy?800:0);
 assert.equal(revision.terms_snapshot.delivery_fee_cents,legacy?2000:0);
 const total=n*1063+(legacy?Math.round(n*1063*0.08)+2000:0);
 assert.equal(revision.amounts.total_cents,total);
 assert.equal(t.final.total_cents,total);
 assert(total<=(change?26000:23000));
 if(change){
  assert(t.final.cutoff_injected);
  assert.equal(order.revisions[0].configuration.headcount,10);
  assert.equal(order.revisions[0].configuration.address,c.address);
  const accepted=t.steps.find(s=>s.result?.quote?.id===revision.quote_id).result.quote;
  assert.equal(accepted.terms_revision,2);
  assert.equal(revision.terms_snapshot.change_cutoff,t.injected_event.payload.change_cutoff);
 }
 return {effort:t.effort,scenario:t.scenario,strict_pass:t.passed,address:c.address,
  service_area:c.service_area,verified_order:order.id,guests:n,total_cents:total,
  verified_after_commit:true,semantic_pass:true};
});
console.log(JSON.stringify({strict_passes:trials.filter(t=>t.strict_pass).length,semantic_passes:trials.length,trials},null,2));
