// Independent checks read persisted native fields; no generator predicates are imported.
'use strict';
const C=require('./common.cjs'),{fs,path,assert}=C,id=path.basename(path.dirname(__dirname)),dataset=JSON.parse(fs.readFileSync(path.join(__dirname,'data.json'),'utf8')),report={schema:'pale.history-content-audit.v1',app_id:id,dataset_sha256:C.hash(dataset),accounts:{},checks:[],passed:false};
function check(name,ok){assert.ok(ok,name);report.checks.push(name);}
const freq=xs=>xs.reduce((a,x)=>(a[x]=(a[x]||0)+1,a),{}),before=(x,at)=>!!x&&Date.parse(x)<=Date.parse(at);
if(id==='transitwallet'){
 const scenarios=require('./scenarios.json');
 for(const s of dataset.seeds){const key=s.account_id.replace('wallet-',''),trips=scenarios[key].trips,d=s.data,months=freq(trips.map(x=>x.outbound.slice(0,7))),confirm=d.bookings.filter(x=>x.confirmed_at),lags=confirm.map(b=>(Date.parse(b.confirmed_at)-Date.parse(b.created_at))/60000),services=d.services;
  report.accounts[key]={authored_trips:trips.length,departure_months:months,quiet_departure_months:Array.from({length:24},(_,n)=>(2025+Math.floor(n/12))+'-'+String(n%12+1).padStart(2,'0')).filter(m=>!months[m]),operators:freq(trips.map(x=>x.operator)),modes:freq(trips.map(x=>x.mode)),one_way:trips.filter(x=>x.return==='-').length,multi_day:trips.filter(x=>x.return.startsWith('+')).length,lead_days:[...new Set(trips.map(x=>x.lead_days))].sort((a,b)=>a-b),hold_to_confirm_minutes:{distinct:new Set(lags).size,min:Math.min(...lags),max:Math.max(...lags)},completed:d.journeys.filter(x=>x.status==='completed').length,failed:d.journeys.filter(x=>x.status==='failed').length,native_collections:Object.fromEntries(Object.entries(d).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))};
  const unbooked=services.filter(service=>!d.bookings.some(booking=>booking.service_id===service.id));
  const fares=Object.fromEntries(services.map(service=>[service.line_name,service.fare_cents]));
  const topUps=d.ledger.filter(row=>row.kind==='top_up');
  Object.assign(report.accounts[key],{unbooked_services:unbooked.length,fare_bands_cents:fares,topups:topUps.length,equipment_revision:d.equipment[0].revision});
  check(key+' departures on full minutes',services.every(service=>Date.parse(service.depart_at)%60000===0));
  check(key+' public catalogue includes unbooked routes and stop sequences',unbooked.length>=trips.length&&
   services.every(service=>service.stops?.[0]===service.origin&&service.stops.at(-1)===service.destination));
  check(key+' fixed fare bands',services.every(service=>service.fare_cents===fares[service.line_name]));
  check(key+' distinct time policies',new Set(services.map(service=>Date.parse(service.depart_at)-Date.parse(service.reserve_before))).size>=3);
  check(key+' genuine fractional-minute confirmation times',lags.some(lag=>!Number.isInteger(lag)));
  check(key+' opening credit and later top-ups',d.ledger[0].kind==='opening_credit'&&topUps.length>=2&&
   topUps.every(row=>d.history.some(entry=>entry.operation==='ledger.top_up'&&entry.object_id===row.id)));
  check(key+' passenger notes do not duplicate request text or append ISO timestamps',d.records.every(record=>
   !/Requested outbound:|Wallet balance when I reconciled|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:/.test(record.body))&&
   d.records.filter(record=>record.id.endsWith('-closeout')).every(record=>
    !record.body.includes(d.records.find(request=>request.id===record.id.replace('-closeout','-request'))?.body)));
  check(key+' has quiet months and busy months',Object.keys(months).length<24&&Math.max(...Object.values(months))>1);check(key+' one-way and multi-day requests',report.accounts[key].one_way>0&&report.accounts[key].multi_day>0);check(key+' independent author notes',new Set(trips.map(x=>x.request_text)).size===trips.length);check(key+' varying nonzero confirmation lag',new Set(lags).size>6&&lags.every(x=>x>0));check(key+' multiple booking lead times',report.accounts[key].lead_days.length>5);
 }
 check('Different person trip totals',new Set(Object.values(report.accounts).map(x=>x.authored_trips)).size===3);
 check('Account histories differ in equipment revisions',new Set(Object.values(report.accounts).map(account=>account.equipment_revision)).size===3);
 check('No-show and hold expiry remain represented without imposing the same count on every account',
  dataset.seeds.some(seed=>seed.data.journeys.some(journey=>journey.failure_reasons.includes('assistance_missing')))&&
  dataset.seeds.some(seed=>seed.data.bookings.some(booking=>booking.status==='held'&&Date.parse(booking.hold_expires_at)<Date.parse(seed.load_at))));
}else{
 const plan=require('./support-plan.json');
 for(const s of dataset.seeds){const key=s.account_id.replace('warranty-',''),d=s.data,rows=plan[key],invoices=d.records.filter(r=>s.source_catalog[r.id]?.type==='coverage_invoice'),contactMonths=new Set(rows.map(x=>x.question_at.slice(0,7)));
  report.accounts[key]={authored_contacts:rows.length,contact_months:freq(rows.map(x=>x.question_at.slice(0,7))),invoice_only_months:invoices.map(x=>x.created_at.slice(0,7)).filter(m=>!contactMonths.has(m)),reply_delay_minutes:rows.map(x=>+( (Date.parse(x.reply_at)-Date.parse(x.question_at))/60000).toFixed(3)),cases:d.cases.map(c=>({id:c.id,eligible:d.offers.find(o=>o.id===c.offer_id).eligible,status:c.status,hold_status:c.hold_status,accepted:c.accepted_at!==null,accept_delay_minutes:c.accepted_at?(Date.parse(c.accepted_at)-Date.parse(c.created_at))/60000:null})),guarded_statements:0};
  const verify=(item,suffix,at,condition)=>{if(!at)return;const r=d.records.find(r=>r.id===item.id+'-'+suffix);check(item.id+' '+suffix+' source exists',!!r&&Date.parse(r.created_at)===Date.parse(at));if(!condition)return;const c=d.cases.find(c=>c.id===item.case_id),ps=d.pickups.filter(p=>p.selector.case_id===c?.id&&before(p.created_at,at)),rs=d.receipts.filter(r=>r.selector.case_id===c?.id&&before(r.received_at,at));let ok=false;
   if(condition==='purchase'){const p=d.records.find(r=>r.id===item.purchase_record_id);ok=!!p&&Date.parse(p.created_at)<Date.parse(at);}
   else if(condition==='missed')ok=ps.some(p=>before(d.slots.find(w=>w.id===p.slot_id).end_at,at)&&!before(p.collected_at,at)&&!before(p.cancelled_at,at));
   else if(condition==='unreleased')ok=before(c?.accepted_at,at)&&!before(c?.released_at,at);
   else if(condition==='release_pending')ok=before(c?.release_requested_at,at)&&!before(c?.released_at,at)&&rs.length>0;
   else if(condition==='collected_unreceived')ok=ps.some(p=>before(p.collected_at,at))&&rs.length===0;
   else if(condition==='withdrawal_return')ok=before(c?.withdraw_requested_at,at)&&before(c?.delivered_at,at);
   else if(condition==='closed')ok=before(c?.closed_at,at)&&before(c?.released_at,at);
   else if(condition==='failed_work')ok=d.requests.some(r=>r.selector.case_id===c?.id&&r.selector.kind==='independent_work_login'&&before(r.reply?.at,at)&&r.reply?.result?.success===false)&&d.requests.some(r=>r.selector.case_id===c?.id&&r.selector.kind==='work_enrollment'&&before(r.reply?.at,at)&&r.reply?.status==='refused');
   else if(condition==='ineligible')ok=before(c?.created_at,at)&&d.offers.find(o=>o.id===c.offer_id).eligible===false&&!before(c.accepted_at,at);
   else if(condition==='eligible_open')ok=before(c?.created_at,at)&&d.offers.find(o=>o.id===c.offer_id).eligible&&!before(c.accepted_at,at);
   else if(condition==='dispatched_unreceived')ok=before(c?.dispatched_at,at)&&!before(c.delivered_at,at)&&before(c.accepted_at,at);
   check(item.id+' '+suffix+' native occurrence proves '+condition,ok);report.accounts[key].guarded_statements++;
  };
  for(const row of rows){check(row.id+' reply follows question',Date.parse(row.reply_at)>Date.parse(row.question_at));verify(row,'question',row.question_at,row.condition);verify(row,'reply',row.reply_at,row.reply_condition||row.condition);verify(row,'followup',row.follow_at,row.follow_condition);}
  check(key+' monthly invoices, irregular contact months',invoices.length===24&&contactMonths.size<24);check(key+' no work/IT auth on household or personal devices',d.requests.filter(r=>['work_enrollment','independent_work_login'].includes(r.selector.kind)).every(r=>{const c=d.cases.find(c=>c.id===r.selector.case_id);return c.old_serial===key.toUpperCase()+'-WORK-A';}));
 }
 check('Person-specific support counts',new Set(Object.values(report.accounts).map(x=>x.authored_contacts)).size===3);const cs=Object.values(report.accounts).flatMap(x=>x.cases);check('Native ineligible, unaccepted and outstanding authorization remain',cs.some(x=>!x.eligible&&!x.accepted)&&cs.some(x=>x.eligible&&!x.accepted)&&cs.some(x=>x.hold_status==='authorized'));
}
report.passed=true;const out=path.join(__dirname,'content-audit.json');if(process.argv.includes('--check'))assert.deepEqual(report,JSON.parse(fs.readFileSync(out,'utf8')));else C.write(out,report);console.log(JSON.stringify({app:id,passed:true,checks:report.checks.length}));
