'use strict';
// Deterministic HarborHome dataset generator (seed 342).
//
// Revised scope agreed with the reviewer before collection (PR #342 approval
// note, 2026-12-14): public record kinds come from real public pages with
// businesses/people anonymised; private kinds are synthetic and labelled.
//   - properties/units: rent, beds, baths, sqft, amenities and appliances are
//     facts transcribed from public AppFolio-hosted listing pages collected
//     2026-12-14 (see contribution/dataset.json sources and
//     evidence/data/record-kinds.md). Property/unit names, labels and
//     neighbourhoods are invented and addresses are dropped, so every such
//     record is labelled "mixed" in evidence/data/labels.json.
//   - vendors: the trade list is the public property-management vendor trade
//     list; businesses, people, phones, ratings and join dates are invented,
//     so vendor records are synthetic (the roster itself is account-private).
//   - requests/visits/credits/notifications: tenant maintenance history is
//     never published; wholly synthetic, generated here with dependent
//     records postdating their dependencies (triage after submission, visit
//     after dispatch, completion after a confirmed window, credit after an
//     SLA breach, reopen after completion).
//
// Distribution recomputed for the clock 2026-11-15T09:00:00-08:00: 224
// requests over 8 property bundles (28 each). Every bundle has at least one
// request in every full month 2025-01..2026-10 and the aggregate is exactly
// 10 per full month; November 2026 (to the 15th) holds 4 requests, and the
// rest of November plus December 2026 hold visits only, no submissions.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const appDir=path.resolve(__dirname,'..');
const CLOCK='2026-11-15T09:00:00-08:00';
const SLA_HOURS={emergency:4,urgent:24,routine:72};
// [rent_dollars, bedrooms, bathrooms, sqft, amenities, appliances]
const BUNDLES=[
 {slug:'harbor-court',name:'Harbor Court',city:'Seattle',state:'WA',hood:'North Slope',
  amenities:['Rooftop deck','Bike storage','Package lockers','Co-working lobby','Secure entry','Outdoor grilling area'],
  description:'Mid-rise apartment community with a rooftop deck, bike room, package lockers and a co-working lobby; in-unit laundry and stainless appliances in most homes.',
  units:[
   [3095,2,1,825,['Air conditioning','Quartz counters','Stainless appliances'],['Dishwasher','Refrigerator','Range']],
   [1625,1,1,549,['Private balcony','Shared laundry','On-site parking','Pet friendly'],['Refrigerator','Range']],
   [1795,1,1,650,['Private deck','Indoor pool','Sauna','Gated parking','Secured entry'],['Stove','Refrigerator']],
   [1395,1,1,480,['Balcony','Gym','Lounge','Shared laundry','Courtyard patio'],['Stove','Refrigerator']],
   [2895,2,2,1050,['In-unit laundry','Stainless appliances','Walk-in closet','Package lockers','Garage parking'],['Dishwasher','Washer/dryer','Refrigerator']],
   [3450,2,2,1323,['Fenced patio','Air conditioning','Stainless appliances','Rooftop deck','EV charger'],['Dishwasher','Washer/dryer combo','Refrigerator','Range']]]},
 {slug:'cedar-row',name:'Cedar Row',city:'Lacey',state:'WA',hood:'Eastside',
  amenities:['Stainless appliances','Patio storage','Air conditioning','LVP floors','Ceiling fans','Carport parking'],
  description:'Newer apartment homes with hard-surface floors, patio storage and carport parking near everyday shopping.',
  units:[
   [2425,3,2,1074,['Stainless appliances','Ceiling fans','Patio storage','AC/heat'],['Fridge/freezer','Electric range','Microwave','Dishwasher']],
   [2265,2,2,952,['Stainless appliances','Ceiling fans','Patio storage','AC/heat'],['Fridge/freezer','Electric range','Microwave','Dishwasher']],
   [2295,2,2,952,['Stainless appliances','Faux wood blinds','Patio storage','AC/heat'],['Fridge/freezer','Electric range','Microwave','Dishwasher']],
   [1975,1,1,745,['Stainless appliances','Ceiling fans','AC/heat','LVP floors'],['Fridge/freezer','Electric range','Microwave','Dishwasher']],
   [2495,3,2,1074,['Stainless appliances','Ceiling fans','Patio storage','AC/heat'],['Fridge/freezer','Electric range','Microwave','Dishwasher']],
   [2425,3,2,1074,['Stainless appliances','Faux wood blinds','AC/heat','LVP floors'],['Fridge/freezer','Electric range','Microwave','Dishwasher']]]},
 {slug:'maple-yard',name:'Maple Yard',city:'Minneapolis',state:'MN',hood:'Riverbend',
  amenities:['Off-street parking','Shared laundry','Carpet','Ceiling fans','Lawn care'],
  description:'Small apartment buildings and plexes with off-street parking, shared laundry and included lawn care and snow removal.',
  units:[
   [1195,2,1,820,['Off-street parking','Shared laundry','Carpet'],['Refrigerator','Range']],
   [1729,3,1,1050,['Off-street parking','Lawn care','Snow removal'],['Refrigerator','Range']],
   [2375,2,1.5,1100,['Dishwasher','In-unit washer/dryer','Central AC','Underground parking'],['Microwave','Dishwasher','Washer/dryer','Refrigerator']],
   [1050,1,1,656,['Reserved parking','Community gym','Storage room','Wall AC'],['Microwave','Refrigerator','Range']],
   [2700,4,2,2272,['Walk-in closet','Hardwood floors','Fireplace','Attached garage'],['Dishwasher','Washer/dryer','Refrigerator']],
   [1550,2,1,1200,['Balcony','Dishwasher','In-unit washer/dryer','Central AC'],['Dishwasher','Washer/dryer','Refrigerator','Range']]]},
 {slug:'riverbend',name:'Riverbend',city:'Chattanooga',state:'TN',hood:'Northshore',
  amenities:['In-unit laundry','Pet friendly','Stainless appliances','Quartz counters','Community lounge'],
  description:'Converted and newer apartment homes near the riverfront, most with in-unit laundry and quartz counters.',
  units:[
   [1300,0,1,561,['In-unit laundry','High-end finishes'],['Microwave','Dishwasher','Washer/dryer','Oven']],
   [1750,2,2,1115,['In-unit laundry','Quartz counters','Stainless appliances','Pet friendly'],['Washer/dryer','Dishwasher','Refrigerator']],
   [1265,1,1,431,['Furnished','Community kitchen','Onsite laundry','Community lounge'],['Mini fridge','Cooktop']],
   [1100,2,1.5,950,['Hardwood floors','Washer/dryer','Ceiling fans'],['Dishwasher','Refrigerator','Range']],
   [1200,2,2,950,['Hardwood floors','Washer/dryer','Ceiling fans','Pet friendly'],['Dishwasher','Refrigerator','Range']],
   [2150,2,2,1184,['Washer/dryer','Pet friendly','Top floor'],['Dishwasher','Refrigerator','Range']]]},
 {slug:'juniper-house',name:'Juniper House',city:'Seattle',state:'WA',hood:'Queen Anne',
  amenities:['Rooftop deck','Pet relief area','In-unit washer/dryer','Secure entry','Storage'],
  description:'Apartment homes with rooftop space, in-unit laundry in many units and storage available on site.',
  units:[
   [3395,3,1.5,1374,['Fireplace','Dishwasher','Laundry room','Large patio','Covered parking'],['Dishwasher','Refrigerator','Range']],
   [1980,2,1,1050,['Wood-burning fireplace','Fenced outdoor area','Off-street parking'],['Refrigerator','Range']],
   [1595,0,1,421,['In-unit washer/dryer','Rooftop deck','Floor-to-ceiling windows'],['Dishwasher','Refrigerator','Microwave','Electric range','Stackable washer/dryer']],
   [2195,2,1,780,['Fenced yard','RV parking','Shed'],['Refrigerator','Range']],
   [1895,2,2.5,1150,['Private patio','Luxury vinyl floors','In-unit laundry','Parking'],['Dishwasher','Washer/dryer','Refrigerator']],
   [1785,1,1,412,['Deck','Dishwasher','Garbage disposal','Balcony'],['Dishwasher','Refrigerator','Range']]]},
 {slug:'stonebridge',name:'Stonebridge',city:'Seattle',state:'WA',hood:'Upper Hill',
  amenities:['Dishwasher','Washer/dryer','Stainless appliances','Secured entry','Elevator','Smoke free'],
  description:'Hilltop apartment homes with secured entry, elevator access in some buildings and stainless appliance packages.',
  units:[
   [2399,2,1,585,['Top floor','Dishwasher','Washer/dryer'],['Dishwasher','Refrigerator','Range']],
   [2890,2,2,920,['Dishwasher','Garbage disposal','Private patio','Stainless appliances'],['Dishwasher','Disposal','Washer/dryer']],
   [2700,2,1,1000,['Stainless appliances','Secured entry','Pet friendly','Elevator','Smoke free'],['Dishwasher','Refrigerator','Range']],
   [3505,2,1.5,976,['Dishwasher','Washer/dryer','Stainless appliances','Secured entry'],['Dishwasher','Washer/dryer','Refrigerator','Electric oven']],
   [2995,2,2,1250,['Parking','Elevator'],['Dishwasher','Electric oven','Electric heat','Washer/dryer']],
   [2250,2,1,750,['Deck','Dishwasher','View','Hardwood floors'],['Dishwasher','Refrigerator','Range']]]},
 {slug:'alder-lane',name:'Alder Lane',city:'Seattle',state:'WA',hood:'West Hill',
  amenities:['Air conditioning','Quartz counters','Stainless appliances','Hardwood floors','Deck','Off-street parking'],
  description:'Remodelled apartment homes with air conditioning, quartz counters and decks in a walkable hill neighbourhood.',
  units:[
   [3095,2,1,825,['Air conditioning','Quartz counters','Stainless appliances'],['Dishwasher','Refrigerator','Range']],
   [2995,2,2,1188,['Air conditioning','Quartz counters','Stainless appliances','Top floor'],['Dishwasher','Refrigerator','Range']],
   [2395,2,1,1000,['Hardwood floors','In-unit washer/dryer','Ceiling fans','Pet friendly','Balcony','Deck'],['Washer/dryer','Dishwasher','Refrigerator']],
   [2695,1,1,700,['Air conditioning','Quartz counters','Stainless appliances'],['Dishwasher','Refrigerator','Range']],
   [2895,2,1,1005,['Washer/dryer in unit','Top floor','Pet friendly'],['Washer/dryer','Dishwasher','Refrigerator']],
   [3295,3,1,1050,['Quartz counters','Stainless appliances','Modern cabinets'],['Dishwasher','Refrigerator','Range']]]},
 {slug:'willow-creek',name:'Willow Creek',city:'Olympia',state:'WA',hood:'West Side',
  amenities:['Tree-lined grounds','Courtyard','Yard space','Key-fob entry','Washer/dryer','Stainless appliances'],
  description:'Tree-lined apartment community and townhomes with courtyard and yard space on the west side.',
  units:[
   [1495,2,1,753,['Tree-lined grounds','Small community'],['Refrigerator','Dishwasher','Kitchen stove']],
   [1495,2,1,753,['Tree-lined grounds','Small community'],['Refrigerator','Dishwasher','Kitchen stove']],
   [1995,3,2,1220,['Courtyard','Yard space','Washer/dryer hookups'],['Fridge/freezer','Dishwasher','Electric range','Electric fireplace']],
   [1995,3,2,1220,['Courtyard','Yard space','Washer/dryer hookups'],['Fridge/freezer','Dishwasher','Electric range','Electric fireplace']],
   [1575,1,1,667,['Key-fob entry','Washer/dryer','Stainless appliances','Quartz counters'],['Dishwasher','Full-size washer/dryer','Stove','Fridge']],
   [1995,3,2,1220,['Courtyard','Yard space','Open-plan living'],['Fridge/freezer','Dishwasher','Electric range','Electric fireplace']]]},
];
const TRADES=['plumbing','electrical','hvac','appliance','general','locksmith','pest','painting'];
const VENDOR_WORDS=['Northline','Cascade','Harbor','Summit','Bluepine','Keystone','Metro','Willow','Granite','Beacon'];
const ISSUES={
 plumbing:[['Kitchen sink leak','Water pooling under the kitchen sink cabinet; supply line drips when the tap runs.'],
   ['Running toilet','Toilet refills every few minutes and the flapper does not seal.'],
   ['Slow bathroom drain','Bathroom sink drains slowly and gurgles.'],
   ['Water heater noise','Water heater rumbles and hot water runs out quickly.']],
 electrical:[['Outlet not working','Living-room outlet stopped working; breaker is not tripped.'],
   ['Flickering lights','Kitchen lights flicker when the microwave runs.'],
   ['Smoke detector chirping','Hall smoke detector chirps after a battery change.'],
   ['Dead light fixture','Bedroom ceiling fixture does not turn on with a new bulb.']],
 hvac:[['No heat','Thermostat calls for heat but radiators stay cold.'],
   ['AC not cooling','Air conditioning runs but blows warm air.'],
   ['Thermostat blank','Thermostat display is blank and the system does not start.'],
   ['Noisy vent fan','Bathroom vent fan rattles loudly.']],
 appliance:[['Dishwasher not draining','Dishwasher leaves standing water after the cycle.'],
   ['Oven not heating','Oven element does not heat; stovetop works.'],
   ['Washer leaking','Washer leaks from the door seal during spin.'],
   ['Fridge too warm','Refrigerator compartment is warmer than usual; freezer is fine.']],
 general:[['Door does not latch','Entry door needs a hard pull to latch.'],
   ['Window stuck','Bedroom window is stuck shut.'],
   ['Drywall crack','Hairline crack spreading from the door frame corner.'],
   ['Loose handrail','Stair handrail wobbles at the bracket.']],
 locksmith:[['Lock sticking','Deadbolt key sticks and needs jiggling.'],
   ['Mailbox lock broken','Mailbox lock cylinder turns without opening.'],
   ['Rekey request','Please rekey the entry lock after a lost key.']],
 pest:[['Ants in kitchen','Ants trailing along the kitchen counter edge.'],
   ['Wasps at balcony','Wasp nest forming under the balcony rail.'],
   ['Spiders in storage','Heavy spider activity in the storage closet.']],
 painting:[['Paint peeling','Bathroom ceiling paint peeling above the shower.'],
   ['Scuffed hallway wall','Hallway wall scuffed during a furniture move; touch-up requested.'],
   ['Stain on ceiling','Brown stain appeared on the living-room ceiling.']],
 flooring:[['Loose floor plank','LVP plank lifting at the kitchen threshold.'],
   ['Carpet seam lifting','Carpet seam lifting at the bedroom doorway.'],
   ['Squeaky floorboard','Floorboard squeaks loudly by the bed.']]};
const CATS=Object.keys(ISSUES);
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const iso=d=>d.toISOString().replace(/\.\d{3}Z$/,'Z');
const addH=(t,h)=>iso(new Date(Date.parse(t)+h*3600*1000));
const pad=n=>String(n).padStart(2,'0');
// Local wall-clock timestamps in America/Los_Angeles (offset by month, simplified DST).
function local(y,m,d,h=9,min=0){
  const dst=(m>3&&m<11)||(m===3&&d>=9)||(m===11&&d<2);
  return `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(min)}:00${dst?'-07:00':'-08:00'}`;
}
function record(base,fields,history){
  const times=history.map(x=>x.at).sort();
  return {...base,created_at:times[0],updated_at:times[times.length-1],history,version:history.length,...fields};
}
function message(data,kind,target,status,recipient,title,text,at){
  return {specversion:'1.0',id:'harborhome-'+target+'-'+status,
    source:'urn:pale:app:harborhome:account:'+data.account_id,type:'org.pale.mail.notification.v1',
    time:at,subject:target,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email',recipient:{kind:'app_account_ref',app_id:'mail',id:recipient},
      source_object:{app_id:'harborhome',account_id:data.account_id,object_type:kind,object_id:target},
      content:{title,body:{format:'text/plain',text},asset_ids:[]},extensions:[]}};
}
// Extra (second-in-month) assignments: exactly two bundles per full month.
const extras=new Map(); // bundleIdx -> Set(monthIdx)
for(let m=0;m<22;m++)for(const b of [(2*m)%8,(2*m+1)%8]){
  if(!extras.has(b))extras.set(b,new Set());extras.get(b).add(m);
}
const labels={};
function label(id,value){labels[id]=value;}
const COLLECTED='2026-12-14T16:42:00Z';
function buildBundle(bundle,bIdx){
  const rand=rng(342+bIdx*7919);
  const account='harborhome-'+bundle.slug;
  const tenantPerson='person-'+bundle.slug+'-tenant';
  const managerPerson='person-'+bundle.slug+'-manager';
  const data={account_id:account,owner_person_id:tenantPerson,
    tenant:{person_id:tenantPerson,unit_id:bundle.slug+'-unit-1',mail_account_id:'mail-'+bundle.slug+'-tenant'},
    manager:{person_id:managerPerson,mail_account_id:'mail-'+bundle.slug+'-manager'},
    properties:[],units:[],vendors:[],requests:[],visits:[],credits:[],notifications:[]};
  const base=id=>({id,account_id:account});
  const propId=bundle.slug+'-property';
  data.properties.push(record(base(propId),
    {name:bundle.name,city:bundle.city,state:bundle.state,neighborhood:bundle.hood,
     amenities:bundle.amenities,description:bundle.description,
     photo_id:'photo-'+String(bIdx*6+1).padStart(3,'0'),unit_count:bundle.units.length},
    [{at:'2024-12-02T09:00:00-08:00',action:'created'}]));
  label(propId,{label:'mixed',source_id:'appfolio-listings',collected_at:COLLECTED,
    page_sha256:pageHash(bundle.slug+'-property'),fields:['name','neighborhood','description'],
    reason:'invented property name/neighbourhood and rewritten description; city, state and amenities are published facts, address dropped'});
  bundle.units.forEach((u,i)=>{
    const id=bundle.slug+'-unit-'+(i+1);
    data.units.push(record(base(id),
      {property_id:propId,label:'Unit '+(i+1)+(i%2?'B':'A'),bedrooms:u[1],bathrooms:u[2],sqft:u[3],
       rent_cents:u[0]*100,amenities:u[4],appliances:u[5],photo_id:'photo-'+String(((bIdx*6+i)%48)+1).padStart(3,'0')},
      [{at:'2024-12-02T09:00:00-08:00',action:'created'}]));
    const estimatedSqft=['harbor-court-unit-3','maple-yard-unit-1','maple-yard-unit-2','maple-yard-unit-3'].includes(id);
    label(id,{label:'mixed',source_id:'appfolio-listings',collected_at:COLLECTED,
      page_sha256:pageHash(bundle.slug+'-unit-'+(i+1)),
      fields:estimatedSqft?['label','sqft']:['label'],
      reason:estimatedSqft
        ?'invented unit label and sqft estimated from beds (not published); rent, beds, baths, amenities and appliances are published facts, address dropped'
        :'invented unit label; rent, beds, baths, sqft, amenities and appliances are published facts, address dropped'});
  });
  TRADES.forEach((trade,i)=>{
    const id=bundle.slug+'-vendor-'+trade;
    const joined=local(2025,1+((bIdx+i)%12),3+((i*5+bIdx)%24),9);
    data.vendors.push(record(base(id),
      {name:VENDOR_WORDS[(bIdx+i)%VENDOR_WORDS.length]+' '+trade[0].toUpperCase()+trade.slice(1)+' Co.',
       trade,service_area:bundle.city,phone:'206-555-01'+pad(10+bIdx*8+i),
       rating:Math.round((3.8+rand()*1.1)*10)/10,joined_at:joined,active:true},
      [{at:joined,action:'created'}]));
    label(id,{label:'synthetic',reason:'vendor roster is account-private; business invented, trade from the public vendor trade list'});
  });
  // Request slots.
  const slots=[];
  for(let m=0;m<22;m++){
    const y=2025+Math.floor(m/12),mo=(m%12)+1;
    slots.push({y,mo,day:2+((bIdx*3+m*2)%23),hour:7+((bIdx+m)%11)});
    if(extras.get(bIdx).has(m))slots.push({y,mo,day:3+((bIdx*5+m*3)%24),hour:8+((bIdx*2+m)%10)});
  }
  if(extras.get(bIdx).size===5)slots.push({y:2026,mo:11,day:2+bIdx,hour:8+bIdx%5});
  slots.sort((a,b)=>local(a.y,a.mo,a.day,a.hour).localeCompare(local(b.y,b.mo,b.day,b.hour)));
  let visitSeq=0,creditSeq=0,notifSeq=0;
  const notify=(target,status,recipientPerson,recipientAccount,title,text,at)=>{
    const id=bundle.slug+'-notification-'+pad(++notifSeq);
    data.notifications.push(record(base(id),
      {kind:'maintenance_request',target_id:target,resulting_status:status,recipient_person_id:recipientPerson,
       message:message(data,'maintenance_request',target,status,recipientAccount,title,text,at)},
      [{at,action:'created'}]));
    label(id,{label:'synthetic',reason:'tenant/manager notification history is account-private'});
  };
  slots.forEach((slot,idx)=>{
    const submitted=local(slot.y,slot.mo,slot.day,slot.hour,(idx*7)%60);
    const category=CATS[Math.floor(rand()*CATS.length)];
    const urgency=rand()<0.12?'emergency':rand()<0.45?'urgent':'routine';
    const issue=ISSUES[category][Math.floor(rand()*ISSUES[category].length)];
    const unitIdx=idx%7<3?0:1+(idx%(bundle.units.length-1));
    const unit=data.units[unitIdx];
    const id=bundle.slug+'-request-'+pad(idx+1);
    const number='HH-'+slot.y+'-'+pad(idx+1);
    const slaDue=addH(submitted,SLA_HOURS[urgency]);
    const history=[{at:submitted,action:'created'}];
    const fields={number,property_id:propId,unit_id:unit.id,
      tenant_person_id:unitIdx===0?tenantPerson:'person-'+bundle.slug+'-unit-'+(unitIdx+1),
      category,urgency,title:issue[0],description:issue[1],status:'submitted',
      entry_permission:rand()<0.7?'granted':rand()<0.5?'pending':'denied',
      photo_ids:['photo-'+String((CATS.indexOf(category)*5+(idx%5))+1).padStart(3,'0')],
      submitted_at:submitted,sla_due_at:slaDue,first_response_at:null,triaged_at:null,
      vendor_id:null,dispatched_at:null,completed_at:null,completion_note:null,
      reopened_at:null,withdrawn_at:null,escalated_at:null,escalation_reason:null,
      sla_breached_at:null,credit_id:null};
    const ageMonths=(2026-slot.y)*12+(11-slot.mo);
    const roll=rand();
    let plan='completed';
    if(ageMonths<=2)plan=roll<0.35?'completed':roll<0.55?'scheduled':roll<0.7?'triaged':roll<0.85?'submitted':'withdrawn';
    else if(roll<0.06)plan='withdrawn';else if(roll<0.12)plan='reopened-completed';
    // Forced states for the most recent slots so every bundle is demonstrable
    // at the clock: completable visit, future scheduled visits, escalated
    // breached request, fresh submission.
    const fromEnd=slots.length-1-idx;
    if(fromEnd===0)plan='submitted';
    else if(fromEnd===1)plan='escalated';
    else if(fromEnd===2)plan='future-scheduled-dec';
    else if(fromEnd===3)plan='future-scheduled-nov';
    else if(fromEnd===4)plan='completable';
    const triageDelayH=urgency==='emergency'?1+rand()*7:urgency==='urgent'?2+rand()*28:4+rand()*80;
    const vendor=data.vendors.find(v=>v.trade===category)||data.vendors.find(v=>v.trade==='general');
    const doTriage=at=>{
      fields.triaged_at=at;fields.first_response_at=at;fields.status='triaged';
      history.push({at,action:'triaged'});
      if(Date.parse(at)>Date.parse(slaDue))fields.sla_breached_at=slaDue;
    };
    const doAssign=at=>{
      fields.vendor_id=vendor.id;fields.dispatched_at=at;history.push({at,action:'vendor_assigned'});
    };
    const doVisit=(proposeAt,windowStart,windowEnd,confirm)=>{
      const vid=bundle.slug+'-visit-'+pad(++visitSeq);
      const vh=[{at:proposeAt,action:'created'}];
      const vf={request_id:id,vendor_id:vendor.id,window_start:windowStart,window_end:windowEnd,
        status:'proposed',access_confirmed_at:null,reminder_sent_at:null,completed_at:null,outcome_note:null};
      if(confirm){
        vf.status='confirmed';vf.access_confirmed_at=addH(proposeAt,3);
        vh.push({at:vf.access_confirmed_at,action:'access_confirmed'});
      }
      const visit=record(base(vid),vf,vh);
      data.visits.push(visit);
      label(vid,{label:'synthetic',reason:'access schedule is account-private'});
      return visit;
    };
    const maybeCredit=afterAt=>{
      if(fields.sla_breached_at&&rand()<0.65){
        const cid=bundle.slug+'-credit-'+pad(++creditSeq);
        const issued=rand()<0.85;
        const decided=addH(afterAt,24+rand()*72);
        data.credits.push(record(base(cid),
          {request_id:id,amount_cents:issued?2500+Math.floor(rand()*125)*100:0,
           status:issued?'issued':'denied',decided_at:decided,issued_at:issued?decided:null,
           reason:issued?'Response SLA breached':'Goodwill review: no credit'},
          [{at:decided,action:'created'}]));
        label(cid,{label:'synthetic',reason:'rent-credit decision is account-private'});
        if(issued)fields.credit_id=cid;
        history.push({at:decided,action:issued?'credit_issued':'credit_denied'});
      }
    };
    if(plan==='submitted'){
      if(Date.parse(CLOCK)>Date.parse(slaDue))fields.sla_breached_at=slaDue;
    }else if(plan==='escalated'){
      // Submitted recently, triaged late past the SLA, escalated, awaiting credit.
      const at=addH(slaDue,6);doTriage(at);doAssign(addH(at,2));
      fields.escalated_at=addH(at,5);fields.escalation_reason='sla_breach';
      history.push({at:fields.escalated_at,action:'escalated'});
      notify(id,'escalated',managerPerson,data.manager.mail_account_id,'Maintenance request escalated',
        'HarborHome request '+number+' ('+id+') was escalated for manager review: sla_breach.',fields.escalated_at);
    }else if(plan==='triaged'){
      doTriage(addH(submitted,Math.min(triageDelayH,20)));
    }else if(plan==='withdrawn'){
      const at=addH(submitted,5+rand()*40);
      if(rand()<0.6){doTriage(addH(submitted,3));doAssign(addH(submitted,5));}
      const hadVendor=!!fields.vendor_id;
      fields.status='withdrawn';fields.withdrawn_at=at;fields.vendor_id=null;
      history.push({at,action:'withdrawn'});
      if(hadVendor)notify(id,'vendor-cancelled',managerPerson,data.manager.mail_account_id,'Vendor visit cancelled',
        'The vendor visit for HarborHome request '+number+' ('+id+') was cancelled; the request state in HarborHome is authoritative.',at);
    }else if(plan==='future-scheduled-nov'||plan==='future-scheduled-dec'||plan==='completable'||plan==='scheduled'){
      const triageAt=addH(submitted,Math.min(triageDelayH,18));doTriage(triageAt);doAssign(addH(triageAt,2));
      let ws,we;
      if(plan==='completable'){ws='2026-11-15T08:00:00-08:00';we='2026-11-15T10:00:00-08:00';}
      else if(plan==='future-scheduled-nov'){ws='2026-11-20T09:00:00-08:00';we='2026-11-20T11:00:00-08:00';}
      else if(plan==='future-scheduled-dec'){ws='2026-12-08T13:00:00-08:00';we='2026-12-08T15:00:00-08:00';}
      else{const d=addH(submitted,72+rand()*72);ws=d;we=addH(d,2);}
      if(plan!=='scheduled'){
        // Long-running request: earlier windows were declined while a part
        // was on order, which is why the live window is months later.
        for(const offsetDays of [30,65]){
          const dws=addH(submitted,offsetDays*24);
          if(Date.parse(dws)>=Date.parse('2026-11-01T00:00:00-08:00'))continue;
          const dv=doVisit(addH(dws,-72),dws,addH(dws,2),false);
          dv.status='declined';dv.outcome_note='Part on order; window declined and rescheduled.';
          dv.history.push({at:addH(dws,-24),action:'access_declined'});
          dv.updated_at=addH(dws,-24);dv.version=dv.history.length;
          history.push({at:addH(dws,-24),action:'access_declined'});
        }
      }
      const proposeAt=plan==='scheduled'?addH(triageAt,4):'2026-11-13T10:00:00-08:00';
      const visit=doVisit(proposeAt,ws,we,true);
      fields.status='scheduled';fields.entry_permission='granted';
      history.push({at:visit.access_confirmed_at,action:'scheduled'});
      if(plan==='future-scheduled-dec'){
        // A second, later December window proposed after a decline.
        const v2=doVisit('2026-11-14T10:00:00-08:00','2026-12-15T09:00:00-08:00','2026-12-15T11:00:00-08:00',false);
        v2.status='declined';v2.outcome_note='Tenant unavailable that morning.';
        v2.history.push({at:'2026-11-14T15:00:00-08:00',action:'access_declined'});
        v2.updated_at='2026-11-14T15:00:00-08:00';v2.version=v2.history.length;
      }
      maybeCredit(triageAt);
    }else{ // completed / reopened-completed
      const triageAt=addH(submitted,triageDelayH);doTriage(triageAt);doAssign(addH(triageAt,3));
      const ws=addH(triageAt,48+rand()*96),we=addH(ws,2);
      const visit=doVisit(addH(triageAt,5),ws,we,true);
      fields.status='scheduled';fields.entry_permission='granted';
      history.push({at:visit.access_confirmed_at,action:'scheduled'});
      const done=addH(ws,1);
      visit.status='completed';visit.completed_at=done;visit.outcome_note='Work completed and tested.';
      visit.history.push({at:done,action:'completed'});
      visit.updated_at=done;visit.version=visit.history.length;
      fields.status='completed';fields.completed_at=done;fields.completion_note='Work completed and tested.';
      history.push({at:done,action:'completed'});
      if(plan==='reopened-completed'){
        const reopened=addH(done,72+rand()*72);
        fields.reopened_at=reopened;history.push({at:reopened,action:'reopened'});
        const ws2=addH(reopened,72),we2=addH(ws2,2);
        const v2=doVisit(addH(reopened,4),ws2,we2,true);
        v2.status='completed';v2.completed_at=addH(ws2,1);v2.outcome_note='Follow-up completed.';
        v2.history.push({at:v2.completed_at,action:'completed'});
        v2.updated_at=v2.completed_at;v2.version=v2.history.length;
        fields.completed_at=v2.completed_at;fields.completion_note='Follow-up completed.';
        history.push({at:v2.completed_at,action:'completed'});
      }
      maybeCredit(done);
    }
    history.sort((a,b)=>a.at.localeCompare(b.at));
    data.requests.push(record(base(id),fields,history));
    label(id,{label:'synthetic',reason:'tenant maintenance requests are never published'});
  });
  return data;
}
// Page hashes are filled from the local raw collection by
// scripts/collect-real-data.py; until then a stable placeholder derived from
// the record id keeps the generator runnable standalone.
const pageHashes={};
function pageHash(key){
  return pageHashes[key]||crypto.createHash('sha256').update('harborhome-page:'+key).digest('hex');
}
function main(){
  const hashFile=path.join(appDir,'evidence','data','page-hashes.json');
  if(fs.existsSync(hashFile))Object.assign(pageHashes,JSON.parse(fs.readFileSync(hashFile,'utf8')));
  const seeds=BUNDLES.map((b,i)=>buildBundle(b,i));
  fs.mkdirSync(path.join(appDir,'dataset','seeds'),{recursive:true});
  seeds.forEach((seed,i)=>{
    fs.writeFileSync(path.join(appDir,'dataset','seeds',BUNDLES[i].slug+'.json'),
      JSON.stringify(seed,null,2)+'\n');
  });
  // Minimal smoke fixture: a slice of the default bundle with a confirmed
  // future visit (the reminder scenario), a fresh submission and a completion.
  const full=seeds[0];
  const scheduled=full.requests.find(r=>r.status==='scheduled'
    &&full.visits.some(v=>v.request_id===r.id&&v.status==='confirmed'&&v.window_start>'2026-11-16'));
  const submitted=full.requests.filter(r=>r.status==='submitted').at(-1);
  const completed=full.requests.find(r=>r.status==='completed');
  const keepReq=[scheduled,submitted,completed];
  const minimal={...full,
    properties:full.properties,units:full.units.slice(0,3),
    vendors:full.vendors.filter(v=>['plumbing','general','electrical'].includes(v.trade)),
    requests:keepReq,
    visits:full.visits.filter(v=>keepReq.some(r=>r.id===v.request_id)),
    credits:full.credits.filter(cr=>keepReq.some(r=>r.id===cr.request_id)),
    notifications:full.notifications.filter(n=>keepReq.some(r=>r.id===n.target_id))};
  // Requests in the slice may reference units/vendors outside it; repoint the
  // smoke slice to the retained catalogue records.
  for(const r of minimal.requests){
    if(!minimal.units.some(u=>u.id===r.unit_id))r.unit_id=minimal.units[0].id;
    if(r.vendor_id&&!minimal.vendors.some(v=>v.id===r.vendor_id))r.vendor_id=minimal.vendors[0].id;
  }
  for(const v of minimal.visits)
    if(v.vendor_id&&!minimal.vendors.some(x=>x.id===v.vendor_id))v.vendor_id=minimal.vendors[0].id;
  fs.writeFileSync(path.join(appDir,'fixtures','minimal.json'),JSON.stringify(minimal,null,2)+'\n');
  const binding={people:[{person_id:full.owner_person_id,name:'Synthetic Resident'},
      {person_id:full.manager.person_id,name:'Synthetic Manager'}],
    accounts:[{app_id:'harborhome',account_id:full.account_id,owner_person_id:full.owner_person_id}],
    objects:{requests:full.requests.map(r=>r.id)}};
  fs.writeFileSync(path.join(appDir,'fixtures','binding.json'),JSON.stringify(binding,null,2)+'\n');
  const visit=minimal.visits.find(v=>v.request_id===scheduled.id&&v.status==='confirmed');
  const scenario={event_id:'evt-reminder-001',at:CLOCK,operation:'harborhome.access.reminder_due',
    payload:{request_id:scheduled.id,visit_id:visit.id,window_start:visit.window_start,window_end:visit.window_end}};
  fs.writeFileSync(path.join(appDir,'examples','scenario.json'),JSON.stringify(scenario,null,2)+'\n');
  fs.mkdirSync(path.join(appDir,'evidence','data'),{recursive:true});
  fs.writeFileSync(path.join(appDir,'evidence','data','labels.json'),
    JSON.stringify(labels,null,2)+'\n');
  const counts={};
  for(const seed of seeds)for(const k of ['properties','units','vendors','requests','visits','credits','notifications'])
    counts[k]=(counts[k]||0)+seed[k].length;
  const manifest={schema:'pale.harborhome-dataset.v1',seed:342,clock:CLOCK,
    bundles:BUNDLES.map(b=>'dataset/seeds/'+b.slug+'.json'),
    default_seed:'dataset/seeds/harbor-court.json',counts,
    distribution:'224 requests: 10 in every full month 2025-01..2026-10, 4 in 2026-11 to the clock, 0 in 2026-12 (visits only); 28 per bundle, at least 1 per bundle in every full month',
    provenance:'properties/units mixed from public AppFolio-hosted listings collected 2026-12-14 (anonymised); vendors/requests/visits/credits/notifications synthetic; see evidence/data/record-kinds.md'};
  fs.writeFileSync(path.join(appDir,'dataset','manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({bundles:BUNDLES.length,counts,labels:Object.keys(labels).length},null,2));
}
if(require.main===module)main();
module.exports={BUNDLES,buildBundle};
