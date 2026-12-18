'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture,plugin}=require('./harness.cjs'),generator=require('../scripts/generate-fixtures.cjs');
const P='brightpath-student-loans.';
const checksum='a'.repeat(64);
function throwsCode(fn,code){assert.throws(fn,e=>e.code===code);}
test('fixtures are rich, synthetic, internally valid, and identifiers stay masked',()=>{
  const f=fixture();plugin.validateSeed(f.ctx,f.data);assert.equal(f.data.loans.length,8);assert.equal(f.data.servicers.length,3);assert.equal(f.data.plans.length,6);assert.equal(f.data.income_snapshots.length,3);assert.equal(f.data.applications.length,5);assert.equal(f.data.estimates.length,6);assert.equal(f.data.notices.length,8);assert.ok(f.data.loans.every(x=>/^\*{4}\d{4}$/.test(x.masked_number)));assert.ok(!JSON.stringify(f.data).match(/\b\d{3}-\d{2}-\d{4}\b/));
});
test('seed chronology preserves estimate selection, submission, decision, and later draft edits',()=>{
  const f=fixture(),estimates=new Map(f.data.estimates.map(x=>[x.id,x]));
  for(const app of f.data.applications){
    assert.ok(Date.parse(app.created_at)<=Date.parse(app.updated_at));
    assert.ok(Date.parse(estimates.get(app.estimate_id).created_at)<=Date.parse(app.updated_at));
    if(!app.submitted_snapshot)continue;
    const snapshot=app.submitted_snapshot,estimate=estimates.get(snapshot.estimate_id),rows=f.data.history.filter(x=>x.application_id===app.id);
    assert.ok(Date.parse(app.created_at)<=Date.parse(snapshot.submitted_at));
    assert.ok(Date.parse(estimate.created_at)<=Date.parse(snapshot.submitted_at));
    assert.ok(Date.parse(snapshot.submitted_at)<=Date.parse(app.updated_at));
    assert.deepEqual(snapshot.estimate,estimate.result);
    assert.ok(rows.some(x=>x.action==='application_submitted'&&x.at===snapshot.submitted_at));
    assert.ok(rows.every(x=>Date.parse(x.at)>=Date.parse(app.created_at)&&Date.parse(x.at)<=Date.parse(app.updated_at)));
  }
  const draft=f.data.applications.find(x=>x.id==='application-draft'),newer=estimates.get(draft.estimate_id);
  assert.ok(Date.parse(newer.created_at)>Date.parse(draft.created_at));
  assert.ok(f.data.history.some(x=>x.application_id===draft.id&&x.action==='application_updated'&&Date.parse(x.at)>=Date.parse(newer.created_at)));
  const broken=structuredClone(f.data);broken.applications.find(x=>x.id==='application-approved').updated_at='2026-10-04T16:00:00Z';throwsCode(()=>plugin.validateSeed(f.ctx,broken),'invalid_seed');
});
test('full-window evaluation seed has reproducible monthly coverage and loads as valid business state',()=>{
  const f=fixture(),evaluation=generator.buildEvaluation(),report=generator.coverage(evaluation),binding=require('../fixtures/evaluation-binding.json');
  plugin.validateSeed({...f.ctx,binding},evaluation);assert.equal(Object.keys(report.monthly).length,24);assert.deepEqual(report.gaps,[]);assert.equal(report.errors.length,0);assert.equal(report.totals.earliest,'2025-01-01');assert.equal(report.totals.latest,'2026-12-31');assert.ok(report.totals.global_distinct_dates>=150);assert.ok(evaluation.history.some(x=>x.at.startsWith('2025-01-')));assert.ok(evaluation.history.some(x=>x.at.startsWith('2026-12-')));
});
test('portfolio and plan comparison are read-only and deterministic',()=>{
  const f=fixture(),before=f.snapshot(),args={loan_ids:['loan-1','loan-2'],annual_income_cents:5200000,family_size:2,filing_status:'single'};const portfolio=f.read(P+'loan.portfolio.list'),one=f.read(P+'repayment.plan.compare',args),two=f.read(P+'repayment.plan.compare',args);assert.equal(portfolio.loans.length,8);assert.deepEqual(one,two);assert.deepEqual(f.snapshot(),before);assert.equal(f.data.estimates.length,6);assert.ok(one.comparisons.some(x=>x.eligible));assert.ok(one.comparisons.every(x=>x.monthly_payment_cents===null||Number.isInteger(x.monthly_payment_cents)));
});
test('large history query sorts a copy and leaves handler state byte-for-byte unchanged',()=>{
  const f=fixture(),data=generator.buildEvaluation(),before=structuredClone(data),out=plugin.handleTool(f.ctx,data,P+'loan.history.list',{});assert.deepEqual(out.data,before);assert.ok(out.result.history.length>150);assert.ok(Date.parse(out.result.history[0].at)>=Date.parse(out.result.history.at(-1).at));
});
test('ineligible plans explain every rejected loan boundary and missing loans fail',()=>{
  const f=fixture(),out=f.read(P+'repayment.plan.compare',{loan_ids:['loan-3','loan-7'],annual_income_cents:5200000,family_size:2,filing_status:'single'}),horizon=out.comparisons.find(x=>x.plan_id==='plan-horizon');assert.equal(horizon.eligible,false);assert.ok(horizon.ineligible_reasons.some(x=>x.includes('ending 4103')));assert.ok(horizon.ineligible_reasons.some(x=>x.includes('ending 4107')));throwsCode(()=>f.read(P+'loan.get',{id:'loan-not-owned'}),'not_found');
});
test('explicit saved estimate supports create, update, document, submit, and immutable receipt snapshot',()=>{
  const f=fixture(),args={loan_ids:['loan-1','loan-2'],annual_income_cents:5100000,family_size:2,filing_status:'single',plan_id:'plan-horizon',request_id:'estimate-new'},saved=f.commit(P+'repayment.estimate.save',args);assert.equal(f.data.estimates.length,7);const repeated=f.commit(P+'repayment.estimate.save',{...args,request_id:'estimate-same-content'});assert.equal(repeated.reused,true);assert.equal(repeated.id,saved.id);assert.equal(f.data.estimates.length,7);
  const created=f.commit(P+'repayment.application.create',{estimate_id:saved.id,application_type:'repayment_plan',attestations:{information_accurate:false,electronic_signature:false},consent_status:'declined',income_snapshot_id:'income-2025',request_id:'app-new'});let app=created.application;
  app=f.commit(P+'repayment.application.update',{id:app.id,application_version:app.version,patch:{attestations:{information_accurate:true,electronic_signature:true}},request_id:'app-update'}).application;
  const doc=f.commit(P+'repayment.document.add',{application_id:app.id,application_version:app.version,filename:'income.pdf',document_type:'income_statement',tax_period:'2026',checksum_sha256:checksum,request_id:'doc-new'});app=doc.application;
  const submitted=f.commit(P+'repayment.application.submit',{id:app.id,application_version:app.version,confirm_selected_plan:true,request_id:'submit-new'});assert.equal(submitted.application.status,'submitted');assert.ok(submitted.application.receipt_id);assert.equal(submitted.application.submitted_snapshot.documents.length,1);assert.equal(submitted.application.submitted_snapshot.estimate_id,saved.id);assert.equal(submitted.application.submitted_snapshot.estimate_created_at,saved.estimate.created_at);assert.deepEqual(submitted.application.submitted_snapshot.estimate,saved.estimate.result);assert.equal(submitted.notice.kind,'application_receipt');assert.equal(f.data.loans.find(x=>x.id==='loan-1').plan_id,'plan-standard','submission does not alter the account plan before approval');
});
test('stale application versions and missing explicit confirmation preserve state',()=>{
  const f=fixture(),before=f.snapshot();throwsCode(()=>f.commit(P+'repayment.application.update',{id:'application-draft',application_version:99,patch:{consent_status:'declined'},request_id:'stale'}),'stale_record');assert.deepEqual(f.snapshot(),before);throwsCode(()=>f.commit(P+'repayment.application.submit',{id:'application-draft',application_version:2,confirm_selected_plan:false,request_id:'no-confirm'}),'confirmation_required');assert.deepEqual(f.snapshot(),before);
});
test('document deadline is inclusive and one millisecond late is rejected atomically',()=>{
  const exact=fixture({now:'2026-11-30T23:59:59Z'}),ok=exact.commit(P+'repayment.document.add',{application_id:'application-needs-info',application_version:3,filename:'on-time.pdf',document_type:'pay_stub',tax_period:'2026-Q4',checksum_sha256:checksum,request_id:'on-time'});assert.equal(ok.document.submitted_at,'2026-11-30T23:59:59Z');
  const late=fixture({now:'2026-11-30T23:59:59.001Z'}),before=late.snapshot();throwsCode(()=>late.commit(P+'repayment.document.add',{application_id:'application-needs-info',application_version:3,filename:'late.pdf',document_type:'pay_stub',tax_period:'2026-Q4',checksum_sha256:checksum,request_id:'late'}),'deadline_passed');assert.deepEqual(late.snapshot(),before);
});
test('withdrawal guards terminal records and allows processing withdrawal',()=>{
  const f=fixture(),withdrawn=f.commit(P+'repayment.application.withdraw',{id:'application-processing',application_version:3,reason:'Borrower chose to stop this request.',request_id:'withdraw'});assert.equal(withdrawn.application.status,'withdrawn');const after=f.snapshot();throwsCode(()=>f.commit(P+'repayment.application.withdraw',{id:'application-approved',application_version:4,reason:'Too late',request_id:'guard'}),'invalid_transition');assert.deepEqual(f.snapshot(),after);
});
test('all four event envelopes use supplied time, create observable results, and deduplicate',()=>{
  const f=fixture();
  const events=[
    {event_id:'event-app',at:'2026-11-18T10:00:00-08:00',operation:'loan.application_status_changed',payload:{application_id:'application-processing',status:'approved',reason:'Synthetic review completed.',requested_action:null,monthly_payment_cents:4300}},
    {event_id:'event-payment',at:'2026-11-18T10:05:00-08:00',operation:'loan.payment_status_changed',payload:{loan_id:'loan-1',status:'failed',amount_cents:6700,due_on:'2026-12-10',reason:'Synthetic bank return.'}},
    {event_id:'event-repayment',at:'2026-11-18T10:10:00-08:00',operation:'loan.repayment_status_changed',payload:{loan_id:'loan-2',status:'forbearance',scheduled_payment_cents:0,next_due_on:'2027-02-10',reason:'Synthetic temporary forbearance.'}},
    {event_id:'event-transfer',at:'2026-11-18T10:15:00-08:00',operation:'loan.servicer_transfer_completed',payload:{loan_ids:['loan-1','loan-2'],from_servicer_id:'servicer-cascade',to_servicer_id:'servicer-prairie',reason:'Synthetic portfolio transfer.'}}
  ];
  for(const event of events)f.event(event);assert.equal(f.data.applications.find(x=>x.id==='application-processing').status,'approved');assert.equal(f.data.loans.find(x=>x.id==='loan-1').status,'delinquent');assert.equal(f.data.loans.find(x=>x.id==='loan-2').status,'forbearance');assert.equal(f.data.loans.find(x=>x.id==='loan-1').servicer_id,'servicer-prairie');assert.ok(f.data.history.some(x=>x.event_id==='event-transfer'&&x.at===events[3].at));const before=f.snapshot();f.event(events[3]);assert.deepEqual(f.snapshot(),before);
});
test('invalid transfer and invalid application transition do not partially mutate',()=>{
  const f=fixture(),before=f.snapshot();throwsCode(()=>f.event({event_id:'bad-transfer',at:'2026-11-18T10:00:00-08:00',operation:'loan.servicer_transfer_completed',payload:{loan_ids:['loan-1','loan-3'],from_servicer_id:'servicer-cascade',to_servicer_id:'servicer-prairie',reason:'Mixed source should fail.'}}),'invalid_transition');assert.deepEqual(f.snapshot(),before);throwsCode(()=>f.event({event_id:'bad-app',at:'2026-11-18T10:00:00-08:00',operation:'loan.application_status_changed',payload:{application_id:'application-approved',status:'denied',reason:'Terminal transition.',requested_action:null,monthly_payment_cents:null}}),'invalid_transition');assert.deepEqual(f.snapshot(),before);
});
test('payment events reject invented completion and notice reads never acknowledge',()=>{
  const f=fixture(),before=f.snapshot();throwsCode(()=>f.event({event_id:'complete',at:'2026-11-18T10:00:00-08:00',operation:'loan.payment_status_changed',payload:{loan_id:'loan-1',status:'completed',amount_cents:6700,due_on:'2026-12-10',reason:'Forbidden completion.'}}),'invalid_event');assert.deepEqual(f.snapshot(),before);const notice=f.read(P+'loan.notice.get',{id:'notice-payment-failed'});assert.equal(notice.notice.acknowledged_at,null);assert.deepEqual(f.snapshot(),before);
});
test('Mail wire uses the actual receiver contract and unknown acknowledgement halts until reconciliation',()=>{
  const f=fixture(),prepared=f.commit(P+'notice.email.prepare',{id:'notice-receipt',notice_version:1,router_request_id:'route-1',request_id:'prepare'});assert.equal(prepared.message.type,'org.pale.mail.notification.v1');assert.equal(prepared.message.dataschema,'urn:pale:email-payload:1');assert.deepEqual(prepared.message.data.content.asset_ids,[]);assert.ok(Array.isArray(prepared.message.data.extensions));assert.equal(prepared.message.data.recipient.id,'mail-maya');assert.ok(!JSON.stringify(prepared.message).match(/Checking|2841/));
  let recorded=f.commit(P+'notice.email.record',{id:'notice-receipt',notice_version:prepared.notice.version,router_request_id:'route-1',delivery_status:'unknown',receipt_id:null,reconciled:false,request_id:'unknown'});assert.equal(recorded.notice.reconciliation_required,true);const frozen=f.snapshot();throwsCode(()=>f.commit(P+'notice.email.prepare',{id:'notice-receipt',notice_version:recorded.notice.version,router_request_id:'route-2',request_id:'blind-retry'}),'reconciliation_required');assert.deepEqual(f.snapshot(),frozen);recorded=f.commit(P+'notice.email.record',{id:'notice-receipt',notice_version:recorded.notice.version,router_request_id:'route-1',delivery_status:'delivered',receipt_id:'receipt-route-1',reconciled:true,request_id:'reconcile'});assert.equal(recorded.notice.email_status,'delivered');
});
test('optional diagnostics are non-sensitive and absent or failing hooks do not affect results',()=>{
  const withLogs=fixture(),saved=withLogs.commit(P+'repayment.estimate.save',{loan_ids:['loan-1'],annual_income_cents:5200000,family_size:2,filing_status:'single',plan_id:'plan-horizon',request_id:'log-estimate'});assert.ok(withLogs.logs.some(x=>x.step==='brightpath.estimate_prepared'&&x.details.estimate_id===saved.id));assert.ok(!JSON.stringify(withLogs.logs).includes('m***@example.test'));
  const absent=fixture({logger:false}),failing=fixture();failing.ctx.log=()=>{throw Error('sink unavailable');};const args={loan_ids:['loan-1'],annual_income_cents:5200000,family_size:2,filing_status:'single',plan_id:'plan-horizon',request_id:'same'};assert.deepEqual(absent.commit(P+'repayment.estimate.save',args),failing.commit(P+'repayment.estimate.save',args));assert.deepEqual(absent.snapshot(),failing.snapshot());
});
test('unbound account is rejected by business seed validation',()=>{const f=fixture(),bad={...f.ctx,binding:structuredClone(f.ctx.binding)};bad.binding.accounts[0].account_id='other';throwsCode(()=>plugin.validateSeed(bad,f.data),'invalid_seed');});
