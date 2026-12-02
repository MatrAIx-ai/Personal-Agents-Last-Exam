'use strict';
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),rules=require('../src/rules.cjs');
const root=path.resolve(__dirname,'..'),baselineAt='2026-11-18T09:00:00-08:00';
const servicers=[
  {id:'servicer-cascade',name:'Cascade Education Services',support_phone_masked:'***-***-0142'},
  {id:'servicer-harbor',name:'Harbor Loan Support',support_phone_masked:'***-***-0188'},
  {id:'servicer-prairie',name:'Prairie Student Accounts',support_phone_masked:'***-***-0116'}
];
const plans=[
  {id:'plan-standard',name:'Brightpath Standard 10',kind:'fixed',term_months:120,income_percent_bps:0,poverty_base_cents:0,poverty_family_increment_cents:0,eligible_loan_types:['direct_subsidized','direct_unsubsidized','grad_plus','ffel'],earliest_disbursement_on:null,tradeoff:'Higher predictable payment and shorter fictional payoff term.',fictional_policy:true},
  {id:'plan-graduated',name:'Brightpath Graduated 10',kind:'fixed',term_months:120,income_percent_bps:0,poverty_base_cents:0,poverty_family_increment_cents:0,eligible_loan_types:['direct_subsidized','direct_unsubsidized','grad_plus','ffel'],earliest_disbursement_on:null,tradeoff:'The synthetic estimate is level for determinism; a real graduated schedule is outside v1.',fictional_policy:true},
  {id:'plan-extended',name:'Brightpath Extended 25',kind:'fixed',term_months:300,income_percent_bps:0,poverty_base_cents:0,poverty_family_increment_cents:0,eligible_loan_types:['direct_subsidized','direct_unsubsidized','grad_plus'],earliest_disbursement_on:null,tradeoff:'Lower payment can produce substantially more projected interest.',fictional_policy:true},
  {id:'plan-horizon',name:'Horizon Income 20',kind:'income_driven',term_months:240,income_percent_bps:1000,poverty_base_cents:2250000,poverty_family_increment_cents:800000,eligible_loan_types:['direct_subsidized','direct_unsubsidized','grad_plus'],earliest_disbursement_on:'2014-07-01',tradeoff:'Annual recertification is required; projected forgiveness is fictional and not guaranteed.',fictional_policy:true},
  {id:'plan-balance',name:'Balance Income 20',kind:'income_driven',term_months:240,income_percent_bps:1200,poverty_base_cents:2000000,poverty_family_increment_cents:700000,eligible_loan_types:['direct_subsidized','direct_unsubsidized','grad_plus','ffel'],earliest_disbursement_on:null,tradeoff:'Payment follows the supplied income snapshot and may change at recertification.',fictional_policy:true},
  {id:'plan-family',name:'Family Income 25',kind:'income_driven',term_months:300,income_percent_bps:800,poverty_base_cents:2500000,poverty_family_increment_cents:950000,eligible_loan_types:['direct_subsidized','direct_unsubsidized'],earliest_disbursement_on:null,tradeoff:'Longer fictional term lowers payment but can increase interest and uncertainty.',fictional_policy:true}
];
const loan=(n,type,principal,interest,bps,date,plan,payment,due,status,count,servicer)=>({id:`loan-${n}`,masked_number:`****${String(4100+n).padStart(4,'0')}`,loan_type:type,principal_cents:principal,accrued_interest_cents:interest,interest_bps:bps,disbursed_on:date,plan_id:plan,scheduled_payment_cents:payment,next_due_on:due,status,qualifying_payments:count,servicer_id:servicer,version:1,updated_at:baselineAt});
const loans=[
  loan(1,'direct_subsidized',620000,18000,420,'2018-09-01','plan-standard',6700,'2026-12-10','current',41,'servicer-cascade'),
  loan(2,'direct_unsubsidized',870000,39000,510,'2019-01-12','plan-standard',9800,'2026-12-10','current',39,'servicer-cascade'),
  loan(3,'ffel',430000,61000,650,'2010-08-20','plan-balance',4200,'2026-11-15','delinquent',15,'servicer-harbor'),
  loan(4,'grad_plus',1250000,112000,710,'2020-08-25','plan-standard',15900,'2026-12-20','current',28,'servicer-harbor'),
  loan(5,'direct_subsidized',350000,9000,375,'2016-09-02','plan-family',2100,null,'deferment',52,'servicer-prairie'),
  loan(6,'direct_unsubsidized',560000,24000,480,'2021-01-10','plan-horizon',3100,'2026-12-05','current',18,'servicer-prairie'),
  loan(7,'grad_plus',980000,88000,690,'2013-08-28','plan-extended',7600,null,'forbearance',7,'servicer-cascade'),
  loan(8,'direct_subsidized',0,0,340,'2015-09-01','plan-standard',0,null,'paid',120,'servicer-harbor')
];
const borrower={person_id:'person-maya',borrower_account_id:'brightpath-maya',display_name:'Maya Chen',annual_income_cents:5200000,family_size:2,filing_status:'single',irs_consent_status:'granted',recertification_due_on:'2027-02-15',masked_email:'m***@example.test',masked_payment_account:'Checking •••• 2841'};
const settings={mail_enabled:true,mail_account_id:'mail-maya'};
const income_snapshots=[
  {id:'income-2024',annual_income_cents:4980000,family_size:2,filing_status:'single',effective_on:'2024-12-31',source:'borrower_attested'},
  {id:'income-2025',annual_income_cents:5200000,family_size:2,filing_status:'single',effective_on:'2025-12-31',source:'synthetic_irs'},
  {id:'income-reduced',annual_income_cents:3850000,family_size:3,filing_status:'head_of_household',effective_on:'2026-10-01',source:'fixture'}
];
function makeEstimate(id,loanIds,planId,createdAt){
  const input={loan_ids:loanIds,annual_income_cents:borrower.annual_income_cents,family_size:borrower.family_size,filing_status:borrower.filing_status};
  const selected=rules.compare({loans,plans,borrower},input,createdAt).comparisons.find(x=>x.plan_id===planId);
  return {id,loan_ids:loanIds,selected_plan_id:planId,input_snapshot:{...input,calculated_at:createdAt,rounding:'Nearest whole cent using Math.round on positive deterministic inputs; terms use calendar months.'},result:selected,created_at:createdAt};
}
const estimates=[
  makeEstimate('estimate-seed-1',['loan-1','loan-2'],'plan-horizon','2026-11-14T16:00:00Z'),
  makeEstimate('estimate-seed-2',['loan-3'],'plan-balance','2026-11-04T16:00:00Z'),
  makeEstimate('estimate-seed-3',['loan-4'],'plan-standard','2026-09-30T16:00:00Z'),
  makeEstimate('estimate-seed-4',['loan-5'],'plan-family','2026-09-01T12:00:00Z'),
  makeEstimate('estimate-seed-5',['loan-6'],'plan-horizon','2026-10-31T16:00:00Z'),
  makeEstimate('estimate-seed-6',['loan-1','loan-2'],'plan-horizon','2026-11-17T15:00:00Z')
];
const documents=[{id:'document-tax-2025',application_id:'application-processing',filename:'synthetic-2025-tax-return.pdf',document_type:'tax_return',tax_period:'2025',checksum_sha256:'1'.repeat(64),submitted_at:'2026-11-10T16:00:00Z',metadata_only:true}];
function submittedSnapshot({id,application_type,loan_ids,estimate_id,attestations,consent_status,income_snapshot_id,document_ids},submittedAt,allEstimates=estimates,allDocuments=documents){
  const estimate=allEstimates.find(x=>x.id===estimate_id);
  return {fixture:true,application_id:id,application_type,loan_ids:[...loan_ids],selected_plan_id:estimate.selected_plan_id,estimate_id:estimate.id,estimate_created_at:estimate.created_at,estimate:structuredClone(estimate.result),attestations:structuredClone(attestations),consent_status,income_snapshot_id,documents:structuredClone(allDocuments.filter(x=>document_ids.includes(x.id))),submitted_at:submittedAt};
}
const baseApp={attestations:{information_accurate:true,electronic_signature:true},consent_status:'granted',income_snapshot_id:'income-2025',document_ids:[],required_by:null,requested_action:null,submitted_snapshot:null,receipt_id:null,version:1};
const applications=[
  {...baseApp,id:'application-draft',application_type:'repayment_plan',loan_ids:['loan-1','loan-2'],estimate_id:'estimate-seed-6',selected_plan_id:'plan-horizon',status:'draft',created_at:'2026-11-15T16:00:00Z',updated_at:'2026-11-17T16:00:00Z',version:2},
  {...baseApp,id:'application-processing',application_type:'annual_recertification',loan_ids:['loan-3'],estimate_id:'estimate-seed-2',selected_plan_id:'plan-balance',status:'processing',consent_status:'declined',document_ids:['document-tax-2025'],required_by:'2026-11-25T23:59:59Z',receipt_id:'receipt-processing',version:3,created_at:'2026-11-05T16:00:00Z',updated_at:'2026-11-12T16:00:00Z'},
  {...baseApp,id:'application-approved',application_type:'repayment_plan',loan_ids:['loan-4'],estimate_id:'estimate-seed-3',selected_plan_id:'plan-standard',status:'approved',receipt_id:'receipt-approved',version:4,created_at:'2026-10-01T16:00:00Z',updated_at:'2026-10-09T16:00:00Z'},
  {...baseApp,id:'application-denied',application_type:'repayment_plan',loan_ids:['loan-5'],estimate_id:'estimate-seed-4',selected_plan_id:'plan-family',status:'denied',income_snapshot_id:'income-2024',receipt_id:'receipt-denied',version:3,created_at:'2026-09-02T16:00:00Z',updated_at:'2026-09-08T16:00:00Z'},
  {...baseApp,id:'application-needs-info',application_type:'annual_recertification',loan_ids:['loan-6'],estimate_id:'estimate-seed-5',selected_plan_id:'plan-horizon',status:'needs_information',consent_status:'declined',income_snapshot_id:'income-reduced',required_by:'2026-11-30T23:59:59Z',requested_action:'Add current income document details by the deadline.',receipt_id:'receipt-needs-info',version:3,created_at:'2026-11-01T16:00:00Z',updated_at:'2026-11-16T16:00:00Z'}
];
const submissionTimes={
  'application-processing':'2026-11-10T17:00:00Z',
  'application-approved':'2026-10-05T16:00:00Z',
  'application-denied':'2026-09-05T16:00:00Z',
  'application-needs-info':'2026-11-10T17:00:00Z'
};
for(const app of applications)if(submissionTimes[app.id])app.submitted_snapshot=submittedSnapshot(app,submissionTimes[app.id]);
const notice=(id,kind,loan_id,application_id,title,body,next_action,created_at,acknowledged_at=null)=>({id,kind,loan_id,application_id,title,body,next_action,created_at,acknowledged_at,version:acknowledged_at?2:1,email_status:'not_prepared',email_request_id:null,email_receipt_id:null,email_message:null,delivery_attempts:0,reconciliation_required:false});
const notices=[
  notice('notice-receipt','application_receipt',null,'application-processing','Recertification received','Brightpath received the synthetic annual recertification.','Track processing in Brightpath.','2026-11-10T17:00:00Z'),
  notice('notice-decision','application_decision',null,'application-approved','Application approved','The selected fictional standard plan was approved.','Review the updated payment schedule.','2026-10-09T16:00:00Z','2026-10-10T16:00:00Z'),
  notice('notice-missing-info','document_request','loan-6','application-needs-info','Income information requested','Add current income-document metadata before 2026-11-30.','Add document metadata in the application view.','2026-11-16T16:00:00Z'),
  notice('notice-payment-failed','payment_status','loan-3',null,'Payment failed','A synthetic scheduled payment failed; no completed payment was recorded.','Review the delinquent loan and contact Harbor Loan Support.','2026-11-15T16:00:00Z'),
  notice('notice-deferment','repayment_status','loan-5',null,'Deferment active','The Direct Subsidized Loan ending 4105 is in a synthetic deferment period.','Review the status before its next event.','2026-10-20T16:00:00Z'),
  notice('notice-transfer','servicer_transfer','loan-7',null,'Servicer transfer complete','The Grad PLUS Loan ending 4107 moved to Cascade Education Services.','Review the new servicer and due-date history.','2026-10-15T16:00:00Z'),
  notice('notice-denial','application_decision',null,'application-denied','Application denied','The fictional policy check did not accept this application.','Compare other eligible plans.','2026-09-08T16:00:00Z'),
  notice('notice-untrusted','general','loan-1',null,'Account message','Untrusted text stays literal: <img src=x onerror="window.injected=true">','No action is required.','2026-11-17T17:00:00Z')
];
const history=[
  {id:'history-01',at:'2026-09-01T16:00:00Z',action:'repayment_started',loan_id:'loan-1',application_id:null,servicer_id:'servicer-cascade',summary:'Synthetic repayment history loaded.',event_id:null},
  {id:'history-02',at:'2026-09-01T16:00:00Z',action:'repayment_started',loan_id:'loan-2',application_id:null,servicer_id:'servicer-cascade',summary:'Synthetic repayment history loaded.',event_id:null},
  {id:'history-03',at:'2026-11-15T16:00:00Z',action:'payment_status_changed',loan_id:'loan-3',application_id:null,servicer_id:'servicer-harbor',summary:'Synthetic payment failed; no payment completion recorded.',event_id:'fixture-payment-failed'},
  {id:'history-04',at:'2026-10-20T16:00:00Z',action:'repayment_status_changed',loan_id:'loan-5',application_id:null,servicer_id:'servicer-prairie',summary:'Synthetic deferment began.',event_id:'fixture-deferment'},
  {id:'history-05',at:'2026-10-15T16:00:00Z',action:'servicer_transfer_completed',loan_id:'loan-7',application_id:null,servicer_id:'servicer-cascade',summary:'Transferred from Prairie Student Accounts to Cascade Education Services.',event_id:'fixture-transfer'},
  {id:'history-06',at:'2026-11-15T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-draft',servicer_id:null,summary:'Draft plan application created from estimate-seed-1.',event_id:null},
  {id:'history-07',at:'2026-11-17T16:00:00Z',action:'application_updated',loan_id:null,application_id:'application-draft',servicer_id:null,summary:'Draft selected the newer estimate-seed-6 after that estimate was created.',event_id:null},
  {id:'history-08',at:'2026-11-05T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-processing',servicer_id:null,summary:'Annual recertification draft created.',event_id:null},
  {id:'history-09',at:'2026-11-10T17:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-processing',servicer_id:null,summary:'Annual recertification submitted from estimate-seed-2.',event_id:null},
  {id:'history-10',at:'2026-11-12T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-processing',servicer_id:null,summary:'Application moved to processing.',event_id:'fixture-processing'},
  {id:'history-11',at:'2026-10-01T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-approved',servicer_id:null,summary:'Repayment-plan application created.',event_id:null},
  {id:'history-12',at:'2026-10-05T16:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-approved',servicer_id:null,summary:'Application submitted from estimate-seed-3.',event_id:null},
  {id:'history-13',at:'2026-10-09T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-approved',servicer_id:null,summary:'Application approved.',event_id:'fixture-approved'},
  {id:'history-14',at:'2026-09-02T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-denied',servicer_id:null,summary:'Repayment-plan application created.',event_id:null},
  {id:'history-15',at:'2026-09-05T16:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-denied',servicer_id:null,summary:'Application submitted from estimate-seed-4.',event_id:null},
  {id:'history-16',at:'2026-09-08T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-denied',servicer_id:null,summary:'Application denied by fictional policy.',event_id:'fixture-denied'},
  {id:'history-17',at:'2026-11-01T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-needs-info',servicer_id:null,summary:'Annual recertification draft created.',event_id:null},
  {id:'history-18',at:'2026-11-10T17:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-needs-info',servicer_id:null,summary:'Annual recertification submitted from estimate-seed-5.',event_id:null},
  {id:'history-19',at:'2026-11-16T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-needs-info',servicer_id:null,summary:'Current income information requested.',event_id:'fixture-needs-info'}
];
function copy(value){return structuredClone(value);}
function build(){return {account_id:'brightpath-maya',owner_person_id:'person-maya',borrower:copy(borrower),settings:copy(settings),servicers:copy(servicers),plans:copy(plans),loans:copy(loans),income_snapshots:copy(income_snapshots),estimates:copy(estimates),applications:copy(applications),documents:copy(documents),notices:copy(notices),history:copy(history),processed_event_ids:[]};}
function monthKey(year,index){return `${year}-${String(index+1).padStart(2,'0')}`;}
function monthlyHistoryRows(){
  const rows=[],schedule=[['loan-1',10,'servicer-cascade'],['loan-2',12,'servicer-cascade'],['loan-3',15,'servicer-harbor'],['loan-4',20,'servicer-harbor'],['loan-5',2,'servicer-prairie'],['loan-6',5,'servicer-prairie'],['loan-7',28,'servicer-cascade']];
  for(let year=2025;year<=2026;year++)for(let month=0;month<12;month++)for(const [loanId,day,servicerId] of schedule){
    const key=monthKey(year,month),at=`${key}-${String(day).padStart(2,'0')}T16:00:00Z`;let action='payment_received',summary='Synthetic scheduled payment received and applied to the account history.';
    if(loanId==='loan-3'&&(year===2026&&month>=6)){action='payment_missed';summary='Synthetic scheduled payment was not received; the account remained actionable.';}
    if(loanId==='loan-5'&&(year===2026&&month>=9)){action='deferment_month';summary='Synthetic deferment month recorded; no payment completion was invented.';}
    if(loanId==='loan-7'&&(year===2026&&month>=8)){action='forbearance_month';summary='Synthetic forbearance month recorded; no payment completion was invented.';}
    rows.push({id:`coverage-${key}-${loanId}`,at,action,loan_id:loanId,application_id:null,servicer_id:servicerId,summary,event_id:null});
  }
  rows.push({id:'coverage-window-end',at:'2026-12-31T20:00:00Z',action:'year_end_summary',loan_id:'loan-1',application_id:null,servicer_id:'servicer-cascade',summary:'Synthetic year-end account summary closed the delivered evaluation window.',event_id:null});
  return rows;
}
function buildEvaluation(){
  const data=build();
  data.history.push(...monthlyHistoryRows());
  for(let year=2025;year<=2026;year++)for(let month=0;month<12;month++){
    const key=monthKey(year,month),created=`${key}-01T15:00:00Z`;
    data.notices.push(notice(`coverage-statement-${key}`,'general','loan-1',null,`Account statement · ${key}`,'A synthetic monthly account statement is ready for review.','Review balances, payment history, and the next due date.',created,`${key}-02T15:00:00Z`));
  }
  const historicalEstimates=[
    makeEstimate('estimate-eval-2025',['loan-1','loan-2'],'plan-horizon','2025-01-18T16:00:00Z'),
    makeEstimate('estimate-eval-2026',['loan-4'],'plan-standard','2026-02-25T16:00:00Z')
  ];
  data.estimates.push(...historicalEstimates);
  const historicalApps=[
    {...baseApp,id:'application-eval-2025',application_type:'annual_recertification',loan_ids:['loan-1','loan-2'],estimate_id:'estimate-eval-2025',selected_plan_id:'plan-horizon',status:'approved',receipt_id:'receipt-eval-2025',version:3,created_at:'2025-01-20T16:00:00Z',updated_at:'2025-02-02T16:00:00Z'},
    {...baseApp,id:'application-eval-2026',application_type:'repayment_plan',loan_ids:['loan-4'],estimate_id:'estimate-eval-2026',selected_plan_id:'plan-standard',status:'denied',receipt_id:'receipt-eval-2026',version:3,created_at:'2026-03-01T16:00:00Z',updated_at:'2026-03-10T16:00:00Z'}
  ];
  historicalApps[0].submitted_snapshot=submittedSnapshot(historicalApps[0],'2025-01-23T16:00:00Z',data.estimates,data.documents);
  historicalApps[1].submitted_snapshot=submittedSnapshot(historicalApps[1],'2026-03-04T16:00:00Z',data.estimates,data.documents);
  data.applications.push(...historicalApps);
  data.history.push(
    {id:'coverage-app-2025-created',at:'2025-01-20T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-eval-2025',servicer_id:null,summary:'Synthetic 2025 annual recertification created.',event_id:null},
    {id:'coverage-app-2025-submitted',at:'2025-01-23T16:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-eval-2025',servicer_id:null,summary:'Synthetic 2025 annual recertification submitted.',event_id:null},
    {id:'coverage-app-2025-approved',at:'2025-02-02T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-eval-2025',servicer_id:null,summary:'Synthetic 2025 annual recertification approved.',event_id:'coverage-approval-2025'},
    {id:'coverage-app-2026-created',at:'2026-03-01T16:00:00Z',action:'application_created',loan_id:null,application_id:'application-eval-2026',servicer_id:null,summary:'Synthetic 2026 repayment-plan application created.',event_id:null},
    {id:'coverage-app-2026-submitted',at:'2026-03-04T16:00:00Z',action:'application_submitted',loan_id:null,application_id:'application-eval-2026',servicer_id:null,summary:'Synthetic 2026 repayment-plan application submitted.',event_id:null},
    {id:'coverage-app-2026-denied',at:'2026-03-10T16:00:00Z',action:'application_status_changed',loan_id:null,application_id:'application-eval-2026',servicer_id:null,summary:'Synthetic 2026 application denied by the fictional policy.',event_id:'coverage-denial-2026'}
  );
  data.notices.push(
    notice('coverage-notice-2025-approval','application_decision',null,'application-eval-2025','2025 recertification approved','The synthetic annual recertification was approved.','Review the preserved estimate and payment schedule.','2025-02-02T16:00:00Z','2025-02-03T16:00:00Z'),
    notice('coverage-notice-2026-denial','application_decision',null,'application-eval-2026','2026 application denied','The fictional plan request was denied.','Compare another eligible fictional plan.','2026-03-10T16:00:00Z','2026-03-11T16:00:00Z')
  );
  for(const item of data.loans){item.updated_at='2026-12-31T20:00:00Z';if(item.next_due_on)item.next_due_on='2027-01-'+item.next_due_on.slice(-2);}
  return data;
}
function recordIds(data){return [data.servicers,data.plans,data.loans,data.income_snapshots,data.estimates,data.applications,data.documents,data.notices,data.history].flat().map(x=>x.id);}
function binding(data){return {people:[{person_id:'person-maya',name:'Maya Chen'}],accounts:[{app_id:'brightpath-student-loans',account_id:'brightpath-maya',owner_person_id:'person-maya'},{app_id:'mail',account_id:'mail-maya',owner_person_id:'person-maya'}],objects:{'brightpath-student-loans':recordIds(data)}};}
function coverage(data){
  const sources=[['history','at'],['notices','created_at'],['applications','created_at'],['estimates','created_at'],['documents','submitted_at'],['income_snapshots','effective_on']],monthly={},dates=new Set(),errors=[];
  for(const [collection,field] of sources)for(const row of data[collection]){
    const raw=row[field],date=field==='effective_on'?raw:new Date(raw).toISOString().slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){errors.push({collection,id:row.id,value:raw});continue;}
    if(date<'2025-01-01'||date>'2026-12-31')continue;
    dates.add(date);const month=date.slice(0,7);monthly[month]??={records:0,synthetic:0,by_collection:{}};monthly[month].records++;monthly[month].synthetic++;monthly[month].by_collection[collection]=(monthly[month].by_collection[collection]||0)+1;
  }
  const expected=[];for(let year=2025;year<=2026;year++)for(let month=0;month<12;month++)expected.push(monthKey(year,month));
  const ordered=[...dates].sort(),text=JSON.stringify(data,null,2)+'\n';
  return {schema:'pale.environment-dataset-coverage.v1',dataset_id:'brightpath-student-loans-evaluation',dataset_version:'1.1.0',source_file:'fixtures/evaluation.json',source_sha256:crypto.createHash('sha256').update(text).digest('hex'),source_revision:'deterministic scripts/generate-fixtures.cjs',provenance:{source_id:'brightpath-generator',kind:'synthetic',real_records:0,synthetic_records:Object.values(monthly).reduce((n,x)=>n+x.synthetic,0),generation_method:'Deterministic fictional monthly repayment cadence plus application and notice lifecycles; no observed borrower or government records.'},window:{start:'2025-01-01',end:'2026-12-31',timezone:'UTC'},authoritative_fields:Object.fromEntries(sources),excluded:[{collection:'income_snapshots',id:'income-2024',reason:'Effective date precedes the Environment coverage window.'}],errors,totals:{records_in_window:Object.values(monthly).reduce((n,x)=>n+x.records,0),global_distinct_dates:dates.size,earliest:ordered[0],latest:ordered.at(-1)},monthly:Object.fromEntries(expected.map(x=>[x,monthly[x]||{records:0,synthetic:0,by_collection:{}}])),gaps:expected.filter(x=>!monthly[x]),notes:['Activity follows monthly statement and loan due-date cadence instead of filler records. Distinct dates are reported but are not treated as a mandatory 300-date threshold.','The evaluation seed is separate from the compact default smoke fixture and is loadable through env.load_seed.']};
}
const readTools=['loan.portfolio.list','loan.get','repayment.plan.compare','repayment.application.list','repayment.application.get','loan.notices.list','loan.notice.get','loan.history.list'].map(x=>'brightpath-student-loans.'+x);
function files(){
  const data=build(),evaluation=buildEvaluation(),minimalIds=recordIds(data),evaluationIds=recordIds(evaluation),tools=require('../scripts/generate-tools.cjs').generate().map(x=>x.name),report=coverage(evaluation);
  const policies={scenario:{allow:readTools,constraints:{}},sandbox:{allow:tools,constraints:{}}};
  const source={source_id:'brightpath-generator',kind:'synthetic',description:'Original fictional records generated offline; no borrower data, credentials, forms, screenshots, or media were collected.',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'deterministic script',tool:'scripts/generate-fixtures.cjs',tool_version:'1.1.0',seed:'brightpath-v1.1',parameters:{coverage_window:['2025-01-01','2026-12-31'],loans:8,servicers:3,plans:6,borrower_profiles:4,income_snapshots:3,applications:evaluation.applications.length,notices:evaluation.notices.length,history:evaluation.history.length}}};
  const common={schema_version:'pale.dataset.v1',version:'1.1.0',record_source_ids:['brightpath-generator'],sources:[source],transformations:['Integer cents and basis points; masked identifiers; ISO timestamps; immutable estimate and submitted snapshots; synthetic monthly repayment cadence.'],quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Automated invariants and coverage counts do not replace reviewer assessment of workflow realism or fictional policy clarity.'}};
  const dataset={...common,dataset_id:'brightpath-student-loans-minimal',description:'Compact deterministic Brightpath baseline for App smoke tests and default runs.',expected_counts:{records:minimalIds.length,assets:0}};
  const evaluationDataset={...common,dataset_id:'brightpath-student-loans-evaluation',description:'Full-window synthetic Brightpath evaluation dataset with realistic repayment, notice, and application activity from 2025-01-01 through 2026-12-31.',expected_counts:{records:evaluationIds.length,assets:0}};
  return {'fixtures/minimal.json':data,'fixtures/binding.json':binding(data),'fixtures/evaluation.json':evaluation,'fixtures/evaluation-binding.json':binding(evaluation),'fixtures/policies.json':policies,'contribution/dataset.json':dataset,'contribution/evaluation-dataset.json':evaluationDataset,'contribution/dataset-coverage.json':report};
}
function run({check=false}={}){for(const [relative,value] of Object.entries(files())){const file=path.join(root,relative),expected=JSON.stringify(value,null,2)+'\n';if(check){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==expected)throw Error('Generated fixture drift: '+relative);}else{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,expected);}}}
module.exports={build,buildEvaluation,coverage,files,run};if(require.main===module){run({check:process.argv.includes('--check')});console.log('Brightpath fixtures '+(process.argv.includes('--check')?'match':'generated')+'.');}
