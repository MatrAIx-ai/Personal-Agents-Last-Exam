'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const A=require('../accounts.cjs'),plugin=require('../plugin.cjs'),D=require('../domain.cjs'),bank=require('../fixtures/users.json'),manifest=require('../fixtures/users.manifest.json');
const now='2026-12-31T16:00:00.000Z',get=id=>structuredClone(bank.find(p=>p.account_id===id).data);
test('110 independently bound users, complete service histories and no duplicated identifiers',()=>{
 assert.equal(bank.length,111);assert.equal(bank.filter(x=>x.data.auth.registered).length,110);
 assert.equal(new Set(bank.map(x=>x.data.profile.email)).size,111);
 assert.equal(new Set(bank.map(x=>x.binding.people[0].person_id)).size,111);
 assert.equal(new Set(bank.map(x=>x.data.auth.salt)).size,111);
 const ids=[],counts={},numbers=new Set(),titles=new Set(),addresses=new Set(),status=new Set();
 const schema=require('../../../runtime/core/schema.cjs').compile(require('../schemas/seed.schema.json'),path.resolve(__dirname,'../schemas'));
 const publicNumbers=new Set([...D.observed,...D.legacy].map(r=>r.recordno));
 const catalogAddresses=new Set(D.observed.filter(r=>r.streetno&&r.streetname).map(r=>r.streetno+' '+r.streetname));
 const coords=require('../catalog/geodata/permit-address-coordinates.json');
 const sum={};
 for(const p of bank){
  assert.equal(p.data.account_id,p.account_id);assert.equal(p.binding.accounts[0].account_id,p.account_id);
  assert.match(p.data.profile.email,/@example\.test$/);assert.ok(p.data.profile.phone===''||/^(415|628)-555-01\d\d$/.test(p.data.profile.phone));
  assert(schema(p.data),'Core seed schema rejects '+p.account_id);A.validateAuth(p.data);plugin.validateSeed({binding:p.binding},p.data);
  for(const k of ['applications','inspection_slots','inspections','payments','messages']){
   ids.push(...p.data[k].map(x=>x.id));sum[k]=(sum[k]??0)+p.data[k].length;
  }
  const n=p.data.applications.length;
  if(['small contractor','property manager'].includes(p.role))assert(n>=25&&n<=60);
  if(p.role==='homeowner')assert(n>=1&&n<=4);
  assert(p.data.messages.length<=256);assert(n<=64);
  for(const a of p.data.applications){
   counts[a.service_id]=(counts[a.service_id]??0)+1;status.add(a.status);
   assert.match(a.number,/^[A-Z]{4}-26-\d+$/);
   assert(!numbers.has(a.number));assert(!publicNumbers.has(a.number));numbers.add(a.number);
   if(a.permit_number)assert.equal(a.permit_number,a.number);
   assert(a.created_at>='2026-02-01'&&a.updated_at<now);
   if(a.details){
    D.applicationDetails(a.details,D.serviceById.get(a.service_id),true,a.created_at);titles.add(a.details.summary);
    if(a.details.address){const addr=a.details.address.toUpperCase();assert(catalogAddresses.has(addr));assert(coords[addr]);addresses.add(addr);}
    if(a.service_id==='plumbing-mechanical'){
     const e=a.details.extra;assert.notEqual(new Set([e.components,e.floors,e.units,e.tenant_spaces,e.gas_outlets]).size,1);
    }
    for(const k of ['related_ref','associated_permit'])if(a.details.extra[k])assert(p.data.applications.some(x=>x.id!==a.id&&x.number===a.details.extra[k]&&x.details?.address===a.details.address));
   }
  }
  for(const payment of p.data.payments){
   const a=p.data.applications.find(a=>a.id===payment.application_id);assert.equal(payment.receipt,D.receiptNumber(a.number,payment.at));
  }
 }
 assert.deepEqual(counts,manifest.by_service);assert.equal(Object.keys(counts).length,13);assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(sum,manifest.totals);assert(sum.applications>2000);assert(status.size===11);
 assert.equal(titles.size,manifest.distinct_project_titles);assert(titles.size>1000);
 assert.equal(addresses.size,manifest.distinct_project_addresses);assert(addresses.size>500);
 const baseline=require('../fixtures/minimal.json');
 for(const a of baseline.applications){assert(!numbers.has(a.number));assert(!publicNumbers.has(a.number));if(a.details?.address)assert(coords[a.details.address.toUpperCase()]);}
 const allocated=D.scenarioNumber('electrical-standard',2277,now);
 assert.notEqual(allocated,'ELEC-26-2277');assert(!publicNumbers.has(allocated),'Number allocator skips actual public numbers');
 const d=get('local-user-036'),number=D.newApplicationNumber(d,'electrical-standard',now);assert(!numbers.has(number));assert(!publicNumbers.has(number));assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../fixtures/users.json'))).digest('hex'),manifest.sha256);
});
test('genuine scoped password authentication, including legacy Jordan seed',()=>{
 const d=get('local-user-001');
 assert.throws(()=>A.signIn(d,{email:'local-user-002@example.test',password:A.fixturePassword('local-user-002')},now),{code:'invalid_credentials'});
 assert.throws(()=>A.signIn(d,{email:d.profile.email,password:'NotThePassword2026!'},now),{code:'invalid_credentials'});
 assert.deepEqual(A.signIn(d,{email:d.profile.email,password:A.fixturePassword(d.account_id)},now),{session:{signed_in:true,display_name:d.profile.first_name+' '+d.profile.last_name}});
 assert.equal(A.signOut(d).session.signed_in,false);assert.equal(A.session(d).display_name,null);
 const jordan=structuredClone(require('../fixtures/minimal.json'));A.validateAuth(jordan);
 assert.throws(()=>A.signIn(jordan,{email:jordan.profile.email,password:'unknown'},now),{code:'invalid_credentials'});
 assert.equal(A.signIn(jordan,{email:jordan.profile.email,password:'PermitSF-Jordan-2026!'},now).session.signed_in,true);
});
test('local signup verifies exact bound email with resumable one-use challenge',()=>{
 const d=get('local-signup'),p={email:d.profile.email,password:'Synthetic-Account-2026!',first_name:'Casey',last_name:'Vale'};
 assert.throws(()=>A.signUp(d,{...p,email:'actual@example.com'},now),{code:'invalid_credentials'});
 const r=A.signUp(d,p,now);assert.equal(r.session.signed_in,false);assert.match(r.local_code,/^[0-9a-f]{12}$/);
 assert.notEqual(d.auth.challenge.digest,r.local_code);assert.notEqual(d.auth.password_hash,p.password);
 assert.throws(()=>A.signIn(d,p,now),{code:'invalid_credentials'});
 const fresh=A.verificationResend(d,{email:d.profile.email},now);
 assert.throws(()=>A.verify(d,{code:r.local_code},now),{code:'invalid_credentials'});
 assert.throws(()=>A.verify(d,{code:fresh.local_code},'2026-12-31T17:00:00Z'),{code:'invalid_credentials'});
 A.verify(d,{code:fresh.local_code},now);assert.equal(d.auth.challenge,null);
 assert.throws(()=>A.verify(d,{code:fresh.local_code},now),{code:'invalid_state'});
 assert.equal(A.signIn(d,p,now).session.signed_in,true);
});
test('password recovery expires and invalidates prior password, never exports credentials in session',()=>{
 const d=get('local-user-003'),old=A.fixturePassword(d.account_id),p='Synthetic-Reset-2027!';
 assert.throws(()=>A.recoveryStart(d,{email:'local-user-004@example.test'},now),{code:'invalid_credentials'});
 const r=A.recoveryStart(d,{email:d.profile.email},now);
 assert.throws(()=>A.recoveryFinish(d,{code:r.local_code,password:p},'2026-12-31T17:00:00Z'),{code:'invalid_credentials'});
 assert.equal(A.recoveryFinish(d,{code:r.local_code,password:p},now).session.signed_in,false);
 assert.throws(()=>A.recoveryFinish(d,{code:r.local_code,password:p},now),{code:'invalid_credentials'});
 assert.throws(()=>A.signIn(d,{email:d.profile.email,password:old},now),{code:'invalid_credentials'});
 const out=A.signIn(d,{email:d.profile.email,password:p},now);
 assert.deepEqual(Object.keys(out.session).sort(),['display_name','signed_in']);assert.equal(out.session.signed_in,true);
});
test('documented public service rollout chronology preserves independent transaction histories',()=>{
 const {bank:generateBank,applyRollout,publicLaunch}=require('../scripts/generate-users.cjs');
 const raw=generateBank(),adjusted=structuredClone(raw),audit=applyRollout(adjusted);
 assert.equal(audit.shifted,1028);assert.equal(audit.solar_compressed,113);assert.deepEqual(audit.after,{});assert.equal(audit.reference_changes,42);
 assert.deepEqual(audit,manifest.public_rollout.synthetic_date_adjustment);
 assert.deepEqual(adjusted,bank,'Deterministic generation reproduces frozen account fixtures exactly');
 const baseline=require('../fixtures/minimal.json');for(const app of baseline.applications){const d=publicLaunch[app.service_id];if(d)assert(D.sfDay(app.created_at)>=d);}
 for(let i=0;i<raw.length;i++){
  const b=raw[i].data,a=adjusted[i].data,mapping=new Map();
  assert.deepEqual(a.inspection_slots,b.inspection_slots);
  for(let j=0;j<b.applications.length;j++){
   const old=b.applications[j],changed=a.applications[j],launch=publicLaunch[old.service_id];
   const dt=Date.parse(changed.created_at)-Date.parse(old.created_at),solar=old.service_id==='solar-storage';
   const times=new Map();mapping.set(old.id,{dt,solar,times});
   const check=(p,q)=>{const x=Date.parse(p),y=Date.parse(q);assert(y<Date.parse(now));if(!solar)assert.equal(y-x,dt);if(times.has(x))assert.equal(times.get(x),y);times.set(x,y);};
   check(old.created_at,changed.created_at);
   assert(dt>=0&&dt%86400000===0);
   assert.equal(dt>0,Boolean(launch&&D.sfDay(old.created_at)<launch));
   if(launch)assert(D.sfDay(changed.created_at)>=launch);
   check(old.updated_at,changed.updated_at);
   old.history.forEach((h,k)=>{assert.equal(changed.history[k].label,h.label);check(h.at,changed.history[k].at);});
   if(old.artifact)check(old.artifact.generated_at,changed.artifact.generated_at);
   const strip=x=>{const y=structuredClone(x);delete y.created_at;delete y.updated_at;delete y.history;if(y.artifact)delete y.artifact.generated_at;if(y.details){delete y.details.extra.related_ref;delete y.details.extra.associated_permit;}return y;};
   assert.deepEqual(strip(old),strip(changed));
   for(const f of ['related_ref','associated_permit'])if(changed.details?.extra[f]){
    const owner=a.applications.find(x=>x.number===changed.details.extra[f]);assert(owner&&owner.details?.address===changed.details.address&&Date.parse(owner.created_at)<=Date.parse(changed.created_at));
   }
  }
  for(const k of ['payments','messages','inspections']){
   assert.equal(b[k].length,a[k].length);
   for(let j=0;j<b[k].length;j++){
    const prior=b[k][j],next=a[k][j];const {dt,solar,times}=mapping.get(prior.application_id),x=Date.parse(prior.at),y=Date.parse(next.at);if(!solar)assert.equal(y-x,dt);if(times.has(x))assert.equal(times.get(x),y);times.set(x,y);
    assert(Date.parse(next.at)<Date.parse(now));
    assert.deepEqual({...prior,at:null},{...next,at:null});
   }
  }
  for(const {solar,times} of mapping.values())if(solar){const t=[...times].sort((a,b)=>a[0]-b[0]);for(let j=1;j<t.length;j++)assert(t[j][1]>t[j-1][1]);assert((t.at(-1)[1]-t[0][1])/86400000<=12);}
 }
});
