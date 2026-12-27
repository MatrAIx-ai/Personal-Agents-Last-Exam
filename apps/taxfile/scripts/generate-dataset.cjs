'use strict';
// Seeded deterministic synthetic dataset: 80 filers, one seed bundle each. No real data.
// Chronology (review #343): a filed return only includes documents received on or
// before its filed_at. Document 1 arrives first and is filed in the base month;
// documents 2-3 arrive 3 and 6 months later and enter a later amended return
// (accepted, superseding the original) or a later draft, never the first filing.
// base cycles 0..17 so every derived date stays inside 2025-01..2026-12 while
// document months (base, base+3, base+6) and filed months (base, base+6 for
// amended filers) still cover all 24 months.
const fs=require('node:fs'),path=require('node:path');
const {compute}=require('../src/tax-table.cjs');
let s=343;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
function monthDate(idx,day){const y=2025+Math.floor(idx/12),m=String(idx%12+1).padStart(2,'0');return `${y}-${m}-${String(day).padStart(2,'0')}T09:00:00-08:00`;}
function rec(id,acct,at,fields){return {id,account_id:acct,created_at:at,updated_at:at,history:[{at,action:'seeded'}],...fields};}
const outDir=path.join(__dirname,'..','dataset','seeds');fs.mkdirSync(outDir,{recursive:true});
const counts={filers:0,documents:0,returns:0,amended:0,drafts:0,extensions:0,notices:0,refunds:0};
for(let i=1;i<=80;i++){
  const acct='taxfile-filer-'+String(i).padStart(3,'0'),person='person-filer-'+String(i).padStart(3,'0');
  const status=pick(['single','married_joint','head_of_household']);
  const taxYear=i%2?2024:2025, base=(i-1)%18;
  const docs=['W-2','1099-NEC','1099-INT'].map((type,j)=>{
    const at=monthDate(base+j*3,2+((i+j)%7));
    return rec('document-'+(j+1),acct,at,{type,tax_year:taxYear,payer:'Synthetic Payer '+(j+1),
      amount_cents:type==='W-2'?4000000+Math.floor(rnd()*6000000):Math.floor(rnd()*1500000),
      withholding_cents:type==='W-2'?500000+Math.floor(rnd()*700000):0,received_at:at,status:'imported',asset_id:null});
  });
  const totals=list=>({income:list.reduce((a,d)=>a+d.amount_cents,0),wh:list.reduce((a,d)=>a+d.withholding_cents,0)});
  const deadline=(taxYear+1)+'-04-15T23:59:00-07:00';
  // First filing: only document-1 has been received by the base-month filing date.
  const filedAt=monthDate(base,15),first=totals([docs[0]]);
  const firstCalc=compute({income_cents:first.income,withholding_cents:first.wh,filing_status:status});
  const ret=rec('return-1',acct,filedAt,{tax_year:taxYear,status:'accepted',filing_status:status,
    document_ids:['document-1'],deductions_cents:0,credits_cents:0,income_cents:first.income,withholding_cents:first.wh,
    ...firstCalc,stale:false,filed_at:filedAt,accepted_at:filedAt,confirmation_id:'conf-'+i,rejection_reason:null,
    deadline,amended_of:null});
  const returns=[ret],extensions=[],notices=[],refunds=[];
  // Late documents (base+3, base+6) enter a later amended return or draft at base+6.
  const laterAt=monthDate(base+6,20),all=totals(docs);
  const allCalc=compute({income_cents:all.income,withholding_cents:all.wh,filing_status:status});
  const amended=Math.floor((i-1)/18)%2===0;
  let finalReturn=ret,finalCalc=firstCalc,finalFiledMonth=base;
  if(amended){
    const a=rec('return-2',acct,laterAt,{tax_year:taxYear,status:'accepted',filing_status:status,
      document_ids:docs.map(d=>d.id),deductions_cents:0,credits_cents:0,income_cents:all.income,withholding_cents:all.wh,
      ...allCalc,stale:false,filed_at:laterAt,accepted_at:laterAt,confirmation_id:'conf-amended-'+i,rejection_reason:null,
      deadline,amended_of:'return-1'});
    returns.push(a);ret.status='superseded';ret.updated_at=laterAt;ret.history.push({at:laterAt,action:'superseded'});
    counts.amended++;finalReturn=a;finalCalc=allCalc;finalFiledMonth=base+6;
  }else{
    returns.push(rec('return-2',acct,laterAt,{tax_year:taxYear,status:'draft',filing_status:status,
      document_ids:docs.map(d=>d.id),deductions_cents:0,credits_cents:0,income_cents:all.income,withholding_cents:all.wh,
      ...allCalc,stale:false,filed_at:null,accepted_at:null,confirmation_id:null,rejection_reason:null,
      deadline,amended_of:null}));
    counts.drafts++;
  }
  if(finalCalc.refund_cents>0)refunds.push(rec('refund-1',acct,monthDate(finalFiledMonth,25),{return_id:finalReturn.id,status:'issued',amount_cents:finalCalc.refund_cents,issued_at:monthDate(finalFiledMonth,25)}));
  if(i<=12)extensions.push(rec('extension-1',acct,monthDate(base,10),{return_id:'return-1',tax_year:taxYear,status:'granted',requested_at:monthDate(base,10),new_deadline:(taxYear+1)+'-10-15T23:59:00-07:00'}));
  if(i<=10)notices.push(rec('notice-1',acct,monthDate(base+7,10),{type:'income-mismatch',status:'open',received_at:monthDate(base+7,10),deadline:monthDate(base+8,10),summary:'Synthetic agency notice: verify reported income.',response:null}));
  const seed={account_id:acct,owner_person_id:person,filer:{person_id:person,filing_status:status,dependents:[],mail_account_id:'mail-filer-'+String(i).padStart(3,'0')},
    documents:docs,returns,extensions,refunds,notices,notifications:[]};
  fs.writeFileSync(path.join(outDir,'filer-'+String(i).padStart(3,'0')+'.json'),JSON.stringify(seed,null,2)+'\n');
  counts.filers++;counts.documents+=docs.length;counts.returns+=returns.length;counts.extensions+=extensions.length;counts.notices+=notices.length;counts.refunds+=refunds.length;
}
// Reviewer history filer (review #343, 2026-12-13): one easy-to-load synthetic
// filer with meaningful activity in most months of both 2025 and 2026, so the
// two-year experience can be reviewed without switching people. Load it alone
// with env.validate_bundle + env.load_seed like any other seed bundle.
const history=(()=>{
  const acct='taxfile-filer-history',person='person-filer-history';
  const plan=[
    // [monthIdx, day, type, taxYear, payer, amount, withholding]
    [0,6,'W-2',2024,'Synthetic Employer History',8200000,1450000],
    [1,4,'1099-INT',2024,'Synthetic Bank History',184000,0],
    [2,3,'1099-NEC',2024,'Synthetic Client History',960000,0],
    [5,12,'1099-NEC',2025,'Synthetic Client History',720000,0],
    [8,9,'1099-INT',2025,'Synthetic Bank History',92000,0],
    [10,14,'1099-NEC',2025,'Synthetic Studio History',540000,0],
    [12,6,'W-2',2025,'Synthetic Employer History',8640000,1500000],
    [13,4,'1099-INT',2025,'Synthetic Bank History',201000,0],
    [14,3,'1099-NEC',2025,'Synthetic Client History',1040000,0],
    [17,12,'1099-NEC',2026,'Synthetic Client History',780000,0],
    [20,9,'1099-INT',2026,'Synthetic Bank History',110000,0],
    [22,14,'1099-NEC',2026,'Synthetic Studio History',610000,0]];
  const docs=plan.map(([m,day,type,taxYear,payer,amount,wh],j)=>{
    const at=monthDate(m,day);
    return rec('document-'+(j+1),acct,at,{type,tax_year:taxYear,payer,amount_cents:amount,
      withholding_cents:wh,received_at:at,status:'imported',asset_id:null});});
  const mkReturn=(id,taxYear,docIds,filedIdx,filedDay,status,extra={})=>{
    const list=docs.filter(d=>docIds.includes(d.id));
    const income=list.reduce((a,d)=>a+d.amount_cents,0),wh=list.reduce((a,d)=>a+d.withholding_cents,0);
    const at=monthDate(filedIdx,filedDay);
    return rec(id,acct,at,{tax_year:taxYear,status,filing_status:'single',document_ids:docIds,
      deductions_cents:0,credits_cents:0,income_cents:income,withholding_cents:wh,
      ...compute({income_cents:income,withholding_cents:wh,filing_status:'single'}),
      stale:false,filed_at:status==='draft'?null:at,accepted_at:status==='accepted'?at:null,
      confirmation_id:status==='accepted'?'conf-history-'+id:null,rejection_reason:null,
      deadline:(taxYear+1)+'-04-15T23:59:00-07:00',amended_of:null,...extra});};
  const returns=[
    mkReturn('return-2024',2024,['document-1','document-2','document-3'],2,15,'accepted'),
    mkReturn('return-2025',2025,['document-7','document-8','document-9'],14,15,'accepted'),
    mkReturn('return-2026-draft',2026,['document-10','document-11','document-12'],22,20,'draft')];
  const refunds=returns.filter(r=>r.refund_cents>0).map((r,j)=>{
    const at=monthDate(r.tax_year===2024?3:15,2);
    return rec('refund-'+(j+1),acct,at,{return_id:r.id,status:'issued',amount_cents:r.refund_cents,issued_at:at});});
  const extensions=[rec('extension-1',acct,monthDate(13,20),{return_id:'return-2025',tax_year:2025,status:'granted',
    requested_at:monthDate(13,20),new_deadline:'2026-10-15T23:59:00-07:00'})];
  const notices=[[4,'income-mismatch'],[9,'document-request'],[16,'income-mismatch'],[21,'document-request']]
    .map(([m,type],j)=>rec('notice-'+(j+1),acct,monthDate(m,10),{type,status:j%2?'responded':'open',
      received_at:monthDate(m,10),deadline:monthDate(m+1,10),
      summary:'Synthetic agency notice: verify reported income.',
      response:j%2?'Synthetic response with supporting documents.':null}));
  const seed={account_id:acct,owner_person_id:person,
    filer:{person_id:person,filing_status:'single',dependents:[],mail_account_id:'mail-filer-history'},
    documents:docs,returns,extensions,refunds,notices,notifications:[]};
  fs.writeFileSync(path.join(outDir,'filer-history.json'),JSON.stringify(seed,null,2)+'\n');
  const months=new Set([...docs.map(d=>d.received_at.slice(0,7)),...notices.map(n=>n.received_at.slice(0,7)),
    ...returns.map(r=>(r.filed_at||r.created_at).slice(0,7)),...refunds.map(r=>r.issued_at.slice(0,7))]);
  return {seed:'dataset/seeds/filer-history.json',documents:docs.length,returns:returns.length,
    notices:notices.length,refunds:refunds.length,extensions:extensions.length,
    active_months:[...months].sort(),active_month_count:months.size,
    load:'Load alone via env.validate_bundle + env.load_seed (one filer per run).'};
})();
const manifest={dataset_id:'taxfile-evaluation',version:'1.2.0',provenance:'synthetic',anchor:'Workflow/document types modelled on public November 2026 IRS/TurboTax help pages; all records synthetic.',
  date_range:['2025-01-01','2026-12-31'],timezone:'America/Los_Angeles',counts,history_filer:history,
  chronology:'Filed returns include only documents received on or before filed_at; late documents enter a later amended return or draft. Enforced by validateSeed.',
  date_fields:{documents:'received_at',returns:'filed_at',notices:'received_at',refunds:'issued_at'}};
fs.writeFileSync(path.join(__dirname,'..','dataset','manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(counts));
