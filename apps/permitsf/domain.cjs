'use strict';
const departments=require('./catalog/services.json');
const observed=require('./catalog/records.json').records;
const {records:legacy,manifest:legacyManifest}=require('./legacy.cjs');
const scopeTags=require('./catalog/work-scope-tags.json');
const locationFacts=require('./catalog/geodata/location-facts.json');
const services=departments.flatMap(d=>d.services.map(s=>({...s,department_id:d.id,department:d.title})));
const serviceById=new Map(services.map(s=>[s.id,s]));
const publicById=new Map([...observed,...legacy].map(r=>[r.recordid,r]));
const trim=s=>String(s??'').trim();
const norm=s=>trim(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const addr=r=>[r.streetno,r.streetname].filter(Boolean).join(' ');
const brief=r=>({
 id:r.recordid,number:r.recordno,type:r.recordtype,status:r.status_detail??'Not reported',
 application_type:r.application_type??null,address:addr(r)||null,postal_code:r.postalcode??null,
 valuation:r.valuation===undefined||!Number.isFinite(Number(r.valuation))?null:Number(r.valuation),
 filed_at:r.submitted_date??null,issued_at:r.permit_issued_date??null,
 completed_at:r.completed_date??null,expires_at:r.expiration_date??null,
 issued_as:r.permit_issued??null,source:r.source==='datasf_legacy'?'datasf_legacy':'datasf_observed',
 parcel:r.source==='datasf_legacy'&&r.legacy_source_record?.block&&r.legacy_source_record?.lot?[r.legacy_source_record.block,r.legacy_source_record.lot].join('/'):null,zoning:null,year_built:null,reference:r.url?.url??null,scope_keywords:r.source==='datasf_legacy'?[]:scopeTags[r.recordid]??[]
});
// Supplemental facts are exact base-address + frozen-coordinate + parcel joins
// from DataSF EAS, active parcels and the 2025 closed assessor roll. They are not
// applicant/owner records, not permit statuses, and not inferred geographic matches.
const normalizedAddress=s=>String(s??'').trim().replace(/\s+/g,' ').toUpperCase();
function addressKeyForRecord(raw){
 const addrKey=normalizedAddress(addr(raw));
 if(raw.source!=='datasf_legacy'||!addrKey)return addrKey;
 const m=raw.legacy_source_record||{},aliases={ST:'ST',AV:'AVE',BL:'BLVD',DR:'DR',WY:'WAY',CT:'CT',TR:'TER',LN:'LN',PL:'PL',HY:'HWY',CR:'CIR',RD:'RD',PZ:'PLZ',PK:'PARK',AL:'ALY',RW:'ROW',WK:'WALK'};
 const sx=normalizedAddress(m.street_suffix);
 return normalizedAddress([String(m.street_number||'').trim()+String(m.street_number_suffix||'').trim().toUpperCase(),normalizedAddress(m.street_name),aliases[sx]||sx].filter(Boolean).join(' '));
}
function locationFactsAt(value,raw,stamp){
 // Supplemental source snapshot is dated 2026-12-31, never expose to earlier local calendar days.
 if(!raw||stamp.slice(0,10)<'2026-12-31')return value;
 const f=locationFacts[addressKeyForRecord(raw)];
 if(!f)return value;
 if(value.source==='datasf_legacy'){
  const historical=raw.legacy_source_record;
  const lot=historical?.block&&historical?.lot?normalizedAddress(historical.block)+normalizedAddress(historical.lot):null;
  // Current parcel and the historical permit parcel must agree exactly before linking.
  if(lot!==f.eas_parcel)return value;
  return {...value,zoning:f.zoning,year_built:f.year_built};
 }
 return {...value,parcel:f.mbl,zoning:f.zoning,year_built:f.year_built};
}
const indexedTokens=r=>norm([r.number,r.type,r.application_type,r.status,...r.scope_keywords].join(' '));
const all=[...observed,...legacy].map(r=>({value:brief(r),terminal:r.scenario_terminal_at,address:norm(addr(r)+' '+(r.postalcode??'')),tokens:indexedTokens(brief(r))}));
const fingerprintRows=all.map(r=>({id:r.value.id,catalog_record:r.value.number,provenance:r.value.source,address_relation_id:r.value.id,address:r.value.address}));
const OBSERVED_DATE='2026-12-30',OBSERVED_AT='2026-12-31T05:44:00Z',LEGACY_AT=legacyManifest.collected_at_utc;
const sfClock=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3,hourCycle:'h23'});
const sfStamp=now=>{const f=Object.fromEntries(sfClock.formatToParts(new Date(now)).map(x=>[x.type,x.value]));return f.year+'-'+f.month+'-'+f.day+'T'+f.hour+':'+f.minute+':'+f.second+'.'+f.fractionalSecond;};
const sfDay=now=>sfStamp(now).slice(0,10);
const sees=(r,scope,stamp,instant)=>{
 const old=r.source==='datasf_legacy';
 return (scope==='legacy'&&old||scope==='observed'&&!old)&&Date.parse(instant)>=Date.parse(old?LEGACY_AT:OBSERVED_AT)&&(!r.filed_at||r.filed_at<=stamp);
};
function findPublic(a,now){
 const p=Math.max(1,a.page??1),size=Math.min(30,a.page_size??15),scope=a.scope??'observed',mode=a.mode??'records',q=norm(a.query),stamp=sfStamp(now);
 if(q.length<2&&!a.type&&!a.status&&!a.year)return {total:0,page:p,page_size:size,records:[],locations:[],scope};
 const terms=q.split(' ').filter(Boolean);
 const exact=a.location_id?visibleRecord(a.location_id,now):null;
 const matches=all.flatMap(r=>{
  if(!sees(r.value,scope,stamp,now))return [];
  const value=r.value;
  const tokens=value===r.value?r.tokens:indexedTokens(value);
  if(a.type&&value.type!==a.type||a.status&&value.status!==a.status||a.year&&value.filed_at?.slice(0,4)!==a.year||exact&&value.address!==exact.address)return [];
  if(mode==='locations'?Boolean(value.address)&&terms.every(t=>r.address.includes(t)):terms.every(t=>tokens.includes(t)||r.address.includes(t)))return [{value}];
  return [];
 });
 matches.sort((x,y)=>Number(norm(y.value.number)===q)-Number(norm(x.value.number)===q)||((y.value.filed_at??'').localeCompare(x.value.filed_at??''))||x.value.number.localeCompare(y.value.number));
 if(mode==='locations'){
  const grouped=new Map();
  for(const {value:r} of matches){
   const key=r.address+'|'+(r.postal_code??'');const v=grouped.get(key);
   if(v){v.record_count++;continue;}
   grouped.set(key,{id:r.id,address:r.address,postal_code:r.postal_code,record_count:1});
  }
  const locations=[...grouped.values()].sort((x,y)=>x.address.localeCompare(y.address,'en',{numeric:true}));
  return {total:locations.length,page:p,page_size:size,locations:locations.slice((p-1)*size,p*size),records:[],scope};
 }
 return {total:matches.length,page:p,page_size:size,records:matches.slice((p-1)*size,p*size).map(o=>locationFactsAt(o.value,publicById.get(o.value.id),stamp)),locations:[],scope};
}
const fail=(code,msg)=>{throw Object.assign(new Error(msg),{code});};
function visibleRecord(id,now){
 const r=publicById.get(id);
 const stamp=sfStamp(now);
 if(!r||!sees(brief(r),r.source==='datasf_legacy'?'legacy':'observed',stamp,now))fail('not_found','No public record matches that number.');
 return locationFactsAt(brief(r),r,stamp);
}
const points=require('./catalog/geodata/permit-address-coordinates.json');
const roads=require('./catalog/geodata/sf-active-streets.json').map(r=>{
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 for(const line of r.lines)for(const [lon,lat] of line){west=Math.min(west,lon);east=Math.max(east,lon);south=Math.min(south,lat);north=Math.max(north,lat);}
 return {r,west,east,south,north};
});
function mapAt(id,now){
 const record=visibleRecord(id,now);
 const key=addressKeyForRecord(publicById.get(id));
 const center=key?points[key]??null:null;
 if(!center)return {address:record.address,center:null,streets:[]};
 const [x,y]=center,rx=.036,ry=.014;
 const streets=roads.filter(r=>r.west<=x+rx&&r.east>=x-rx&&r.south<=y+ry&&r.north>=y-ry).map(x=>x.r);
 return {address:record.address,center,streets};
}
const idOf=(arr,prefix)=>{
 let i=arr.length+1;
 while(arr.some(x=>x.id===prefix+i))i++;
 return prefix+i;
};
// Keep private scenario record numbers in a disjoint numeric band while matching
// the public portal's observed service/year/serial convention. AUTH/WATR are
// inferred labels for non-published requests, never added to the real catalogue.
const servicePrefix={
 'contractor-authorization':'AUTH','doors-siding-windows':'BLDG',reroofing:'BLDG',
 'sign-awning':'BLDG','kitchen-bath':'BLDG','electrical-standard':'ELEC','solar-storage':'SOLR',
 'electrical-non-addressed':'ELEC','plumbing-mechanical':'PLMB','water-flow':'WATR',
 'fire-alarm':'FIRE','fire-sprinkler':'FIRE','event-intake':'EVNT'
};
const realNumbers=new Set([...observed,...legacy].map(r=>r.recordno));
function scenarioNumber(serviceId,serial,now,additional=[]){
 const year=sfStamp(now).slice(2,4),prefix=servicePrefix[serviceId];
 if(!prefix||!Number.isSafeInteger(serial)||serial<1)fail('invalid_arguments','Invalid record number allocation.');
 const occupied=new Set(additional);
 let value=prefix+'-'+year+'-'+serial;
 while(realNumbers.has(value)||occupied.has(value))value=prefix+'-'+year+'-'+(++serial);
 return value;
}
function newApplicationNumber(d,serviceId,now){
 const account=/^local-user-(\d+)$/.exec(d.account_id),index=account?Number(account[1]):d.account_id==='local-jordan'?0:111;
 return scenarioNumber(serviceId,30000+index*100+d.applications.length+1,now,d.applications.map(x=>x.number));
}
const receiptNumber=(number,now)=>'RCT-'+sfStamp(now).slice(2,4)+'-'+number.split('-').at(-1);
const closed=s=>['withdrawn','closed','authorized','report_ready','guidance_ready'].includes(s);
function permit(d,id){
 const x=d.applications.find(a=>a.id===id);
 if(!x||x.claim_code)fail('not_found','That application is not in this account.');
 return x;
}
function text(x,min,max,label){
 const t=trim(x);
 if(t.length<min||t.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(t))fail('invalid_arguments',label+' is missing or too long.');
 return t;
}
function applicationDetails(a,svc,strict=false,now=null){
 const address=text(a.address??'',svc.address?4:0,140,'Project location');
 const incoming=a.extra??{},extra={};
 for(const key of Object.keys(incoming))if(!svc.fields.some(f=>f.key===key))fail('invalid_arguments','Unknown service-specific field: '+key);
 for(const f of svc.fields){
  const value=incoming[f.key];
  if(value===undefined||value===''){if(f.required&&strict)fail('invalid_arguments','Complete '+f.label+'.');continue;}
  if(f.type==='select'){if(!f.options.includes(value))fail('invalid_arguments','Select a valid '+f.label+'.');extra[f.key]=value;}
  else if(f.type==='integer'){
   if(!Number.isInteger(value)||value<f.min||value>f.max)fail('invalid_arguments',f.label+' is outside the supported range.');
   extra[f.key]=value;
  }else if(f.type==='date'){
   const t=Date.parse(value+'T12:00:00Z');
   if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==value||strict&&value<=sfDay(now))fail('invalid_arguments','Enter a valid future '+f.label.toLowerCase()+'.');
   extra[f.key]=value;
  }else extra[f.key]=text(value,1,160,f.label);
 }
 if(strict){
  if(svc.id==='doors-siding-windows'&&extra.changes_openings==='Yes')fail('outside_eligibility','Opening changes require a different, plans-based permit route.');
  if(svc.id==='reroofing'&&extra.structural==='Yes')fail('outside_eligibility','Structural roof work requires a different, plans-based permit route.');
  if(svc.id==='kitchen-bath'&&(extra.occupancy==='Other'||extra.walls_moved==='Yes'))fail('outside_eligibility','This remodel option is for qualifying R-2/R-3 units without wall movement.');
  if(svc.id==='solar-storage'&&(!extra.pv_count&&!extra.ess_count||!!extra.pv_count!==!!extra.pv_watts||!!extra.ess_count!==!!extra.ess_kwh))fail('invalid_arguments','Supply matching unit counts and positive capacity for at least one system.');
 }
 return {address,summary:text(a.summary,5,180,'Project title'),scope:text(a.scope,15,1600,'Work description'),valuation_cents:a.valuation_cents??0,extra};
}
const trace=(a,label,at)=>{a.history=[...(a.history??[{at:a.created_at,label:'Draft created'}]).slice(-99),{at,label}];};
function applyDecision(ctx,d,event){
 const {application_id:id,outcome,invoice_cents=0,note}=event.payload;
 const a=permit(d,id);
 if(!['submitted','under_review'].includes(a.status))fail('invalid_event','Application must be submitted or under review.');
 const svc=serviceById.get(a.service_id);
 const terminal={permit:'issued',authorization:'authorized',report:'report_ready',guidance:'guidance_ready'}[svc.kind];
 if(!['under_review','changes_requested','fee_due',terminal].includes(outcome))fail('invalid_event','This service does not produce that outcome.');
 if(outcome==='fee_due'&&['authorization','guidance'].includes(svc.kind))fail('invalid_event','Intake or authorization produces no permit invoice in this scenario.');
 const payment=d.payments.find(p=>p.application_id===id);
 if(outcome==='fee_due'&&(invoice_cents<1||a.fee_cents!==0||payment))fail('invalid_event','A fee decision requires a positive first invoice.');
 if(outcome!=='fee_due'&&invoice_cents!==0)fail('invalid_event','Only a fee decision can carry an invoice.');
 a.status=outcome;a.updated_at=ctx.virtual_now;trace(a,{under_review:'Moved to review',changes_requested:'Additional information requested',fee_due:'Fee assessed',issued:'Permit issued',authorized:'Contractor authorization reference ready',report_ready:'Water flow information report ready',guidance_ready:'Special event guidance ready'}[outcome],ctx.virtual_now);a.fee_cents=outcome==='fee_due'?invoice_cents:payment?.amount_cents??a.fee_cents;
 if(d.messages.length>=256)fail('capacity_reached','This run cannot hold more messages.');
 if(outcome==='issued')a.permit_number=a.number;
 if(outcome===terminal&&terminal!=='issued')a.artifact={id:a.number,kind:svc.kind,title:{authorization:'Contractor authorization reference',report:'Water flow information report',guidance:'Special event application guidance'}[svc.kind],generated_at:ctx.virtual_now,note};
 d.messages.push({id:idOf(d.messages,'msg-'),application_id:id,subject:outcome==='changes_requested'?'Additional information requested':outcome==='fee_due'?'An invoice is ready':outcome==='issued'?'Your permit is ready':outcome===terminal?'Your requested document is available':'Your application is under review',body:note,sender:'Permit desk',at:ctx.virtual_now,read:false});
 return d;
}
module.exports={scenarioNumber,newApplicationNumber,receiptNumber,departments,services,serviceById,observed,legacy,legacyManifest,fingerprintRows,findPublic,visibleRecord,mapAt,fail,text,permit,idOf,closed,applicationDetails,applyDecision,trace,sfDay,sfStamp,OBSERVED_DATE,OBSERVED_AT,LEGACY_AT};
