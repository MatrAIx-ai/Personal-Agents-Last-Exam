'use strict';
// Reproducible fictional account histories; public addresses are geography only.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const D=require('../domain.cjs'),A=require('../accounts.cjs');
const root=path.join(__dirname,'..');
const first=['Avery','Morgan','Riley','Casey','Quinn','Rowan','Jamie','Taylor','Cameron','Parker','Drew'];
const last=['Vale','Hawthorn','Merrow','Elmbrook','Crestwood','Grove','Lark','Alder','Juniper','Stonefield'];
const roles=[...Array(35).fill('homeowner'),...Array(25).fill('small contractor'),...Array(15).fill('property manager'),...Array(15).fill('commercial applicant'),...Array(10).fill('event organizer'),...Array(10).fill('authorized agent')];
const coords=require('../catalog/geodata/permit-address-coordinates.json');
const visibleAddresses=new Map(D.observed.filter(r=>r.streetno&&r.streetname).map(r=>[r.streetno+' '+r.streetname,r]));
const officeAddresses=[
 '1 DR CARLTON B GOODLETT PL','1 MARKET ST','1 MONTGOMERY ST','1 POST ST','1 SANSOME ST','100 CALIFORNIA ST','101 CALIFORNIA ST','101 MISSION ST','1 CALIFORNIA ST','1 FRONT ST','100 PINE ST','100 SANSOME ST','111 PINE ST','121 SPEAR ST','123 MISSION ST','123 TOWNSEND ST','130 BATTERY ST','150 CALIFORNIA ST','150 SPEAR ST','160 SPEAR ST','180 HOWARD ST','180 MONTGOMERY ST','180 POST ST','199 FREMONT ST','201 CALIFORNIA ST','201 MISSION ST','201 SPEAR ST','222 02ND ST','250 MONTGOMERY ST','300 MISSION ST','350 POST ST','400 HOWARD ST','425 MARKET ST','450 SANSOME ST','455 MARKET ST','525 MARKET ST','555 MISSION ST','560 MISSION ST','595 MARKET ST','600 MONTGOMERY ST','650 CALIFORNIA ST','650 TOWNSEND ST','680 FOLSOM ST','750 BATTERY ST','800 MARKET ST','888 BRANNAN ST','1455 MARKET ST','1000 BRANNAN ST','1 SOUTH VAN NESS AVE'
];
for(const a of officeAddresses)if(!visibleAddresses.has(a)||!coords[a])throw Error('Office/civic address not mapped: '+a);
const residentialAddresses=[...new Set(D.observed.filter(r=>['Kitchen or bath remodeling permit','Doors, siding, windows permit','Reroofing permit'].includes(r.recordtype)&&r.streetno&&r.streetname&&['94110','94112','94114','94116','94118','94121','94122','94124','94127','94131','94132','94134'].includes(r.postalcode)&&coords[r.streetno+' '+r.streetname]).map(r=>r.streetno+' '+r.streetname))].sort();
if(residentialAddresses.length<200)throw Error('Insufficient mapped residential-context addresses');
const intersections=new Map();
for(const road of require('../catalog/geodata/sf-active-streets.json')){
 if(!road.name||road.name==='UNKNOWN')continue;
 for(const line of road.lines)for(const point of [line[0],line.at(-1)]){
  if(!point)continue;
  const key=point.map(x=>x.toFixed(5)).join(',');
  if(!intersections.has(key))intersections.set(key,{point,names:new Set()});
  intersections.get(key).names.add(road.name.toUpperCase());
 }
}
const crossingsByStreet=new Map();
for(const node of intersections.values())if(node.names.size>1)for(const street of node.names){
 if(!crossingsByStreet.has(street))crossingsByStreet.set(street,[]);
 crossingsByStreet.get(street).push(node);
}
function crossStreet(address){
 const street=visibleAddresses.get(address).streetname,point=coords[address];
 const candidates=crossingsByStreet.get(street)||[];
 let best=null,distance=Infinity;
 for(const x of candidates){
  const d=(x.point[0]-point[0])**2+(x.point[1]-point[1])**2;
  if(d<distance){distance=d;best=x;}
 }
 // Named intersection on the actual mapped primary street, not a randomly chosen address.
 const alternate=best?[...best.names].filter(n=>n!==street).sort()[0]:null;
 if(!alternate)throw Error('No exact named street intersection for '+address);
 return labelAddress(alternate);
}
const serviceSets={
 homeowner:['doors-siding-windows','reroofing','kitchen-bath','electrical-standard','solar-storage','plumbing-mechanical'],
 'small contractor':['contractor-authorization','doors-siding-windows','reroofing','sign-awning','kitchen-bath','electrical-standard','solar-storage','electrical-non-addressed','plumbing-mechanical','fire-alarm','fire-sprinkler'],
 'property manager':['doors-siding-windows','reroofing','sign-awning','kitchen-bath','electrical-standard','solar-storage','plumbing-mechanical','water-flow','fire-alarm','fire-sprinkler'],
 'commercial applicant':['sign-awning','electrical-standard','solar-storage','electrical-non-addressed','plumbing-mechanical','water-flow','fire-alarm','fire-sprinkler','event-intake'],
 'event organizer':['event-intake','event-intake','event-intake','sign-awning','electrical-non-addressed','water-flow'],
 'authorized agent':['contractor-authorization','contractor-authorization','doors-siding-windows','reroofing','electrical-standard','plumbing-mechanical','fire-alarm','fire-sprinkler']
};
const terminal={permit:'issued',authorization:'authorized',report:'report_ready',guidance:'guidance_ready'};
const titleByKind={authorization:'Contractor authorization reference',report:'Water flow information report',guidance:'Special event application guidance'};
const dayMs=86400000;
function random(i,j){
 let x=(Math.imul(i,0x9e3779b1)^Math.imul(j+401,0x85ebca77))>>>0;
 return ()=>{
  x^=x<<13;x^=x>>>17;x^=x<<5;
  return (x>>>0)/4294967296;
 };
}
const integer=(r,lo,hi)=>lo+Math.floor(r()*(hi-lo+1));
const choice=(r,xs)=>xs[integer(r,0,xs.length-1)];
const yes=(r,p=.25)=>r()<p?'Yes':'No';
const iso=(ms)=>new Date(ms).toISOString();
const labelAddress=a=>a.toLowerCase().replace(/\b\w/g,t=>t.toUpperCase());
const keyOf=(i,j)=>'u'+String(i).padStart(3,'0')+'-'+String(j).padStart(3,'0');
const ref=(p,i,j)=>p+'-'+(10000+i*100+j);
function form(s,i,j,address,role,r,created,number){
 const isHome=role==='homeowner'||s.id==='kitchen-bath'||(role==='small contractor'&&r()<.48);
 const level=isHome?integer(r,1,3):integer(r,1,18),area=integer(r,isHome?120:300,isHome?1500:12000);
 const floor=level===1?'Ground floor':'Floor '+level;
 const construction=choice(r,['Wood frame','Concrete','Steel frame','Masonry']);
 const space=choice(r,isHome?['kitchen','bathroom','laundry','rear bedroom','entry','garage','living room']:['tenant suite','service corridor','lobby','storage area','mechanical room','ground-floor retail','common area','office wing']);
 const cx=choice(r,['reception','north corridor','service entrance','main entrance','loading area','street frontage']);
 const dr=visibleAddresses.get(address).streetname;
 const cross=['water-flow','electrical-non-addressed'].includes(s.id)?crossStreet(address):'';
 let extra={},summary='',scope='',valuation=integer(r,isHome?900:3500,isHome?24500:140000)*100;
 const contractor=ref('CSLB',i,j),related=ref('BLDG-26',i,j),plan=ref('PLAN',i,j);
 switch(s.id){
  case 'contractor-authorization':{
   const agent=choice(r,first)+' '+choice(r,last);
   extra={company_ref:ref('BUS',i,j),role:choice(r,['Authorized agent','Authorized signatory']),authorization_document:ref('AUTH',i,j),license_ref:contractor,business_ref:ref('BAN',i,j),agent_name:agent,agent_email:'rep-'+keyOf(i,j)+'@example.test'};
   summary=extra.role+' designation for '+choice(r,['service administration','permit filing','document submissions','permit processing','field coordination','project coordination']);
   scope='Designate '+agent+' as '+extra.role.toLowerCase()+' for the contractor account and project document submissions.';valuation=0;break;
  }
  case 'doors-siding-windows':{
   const work_kind=choice(r,['Doors','Siding','Windows','Skylights']),qty=work_kind==='Siding'?integer(r,1,4):integer(r,1,isHome?7:22);
   const material=choice(r,work_kind==='Doors'?['Solid wood','Fiberglass','Steel']:work_kind==='Siding'?['Fiber cement','Painted wood','Stucco']:work_kind==='Skylights'?['Insulated safety glazing','Laminated glass']:['Wood-frame glazing','Aluminum-clad wood','Vinyl-frame glazing']);
   extra={work_kind,quantity:qty,material,changes_openings:'No',building_use:isHome?choice(r,['Residence','Apartment']):choice(r,['Commercial','Mixed']),floor_number:level,street_visible:yes(r,.6),historic_property:yes(r,.12),rescue_opening:work_kind==='Windows'?yes(r,.45):'No'};
   if(['Doors','Windows','Skylights'].includes(work_kind))Object.assign(extra,{operation:choice(r,work_kind==='Doors'?['Swing','Sliding']:work_kind==='Windows'?['Casement','Double hung','Sliding','Fixed']:['Fixed','Ventilating']),dimensions_width:integer(r,24,84),dimensions_height:integer(r,32,96)});
   if(work_kind==='Siding')extra.siding_area=area;
   if(extra.historic_property==='Yes')extra.approval_ref=ref('HIST',i,j);
   summary=(extra.street_visible==='Yes'?'Street-facing':'Rear')+' '+work_kind.toLowerCase()+' replacement, '+space;
   scope='Replace '+qty+' existing '+work_kind.toLowerCase()+' '+(work_kind==='Siding'?'sections':'units')+' with '+material.toLowerCase()+' at the '+space+'. Retain the existing openings and structural elements.';break;
  }
  case 'reroofing':{
   const roof_form=choice(r,isHome?['Pitched','Flat','Mixed']:['Flat','Mixed']);
   const material=choice(r,roof_form==='Pitched'?['Composition shingles','Asphalt shingles']:['Modified bitumen','Single-ply membrane','Built-up roofing']);
   extra={roof_form,existing_material:material,new_material:material,structural:'No',hot_work:'No',historic_property:yes(r,.08),cool_roof:roof_form==='Flat'?yes(r,.7):'No',panels:yes(r,.1),skylights:yes(r,.15),roof_area:area,street_space:yes(r,.18),days:integer(r,2,12),contractor_reference:contractor};
   if(extra.street_space==='No')extra.days=0;
   summary=material+' replacement, '+choice(r,['main roof','rear addition','upper roof deck','lower roof','garage roof','roof above '+space]);
   scope='Remove worn '+material.toLowerCase()+' covering over '+area+' square feet and replace like-for-like with new flashing. Existing structural members remain in place.';break;
  }
  case 'sign-awning':{
   const work_kind=choice(r,['Sign','Awning']),kind=choice(r,['Replacement in kind','New or altered sign']),material=choice(r,['Aluminum face','Painted metal','Fabric','Acrylic face']);
   extra={work_kind,illumination:yes(r,.35),sign_width:integer(r,30,168),sign_height:integer(r,18,72),installation_kind:kind,clearance:integer(r,84,130),depth:integer(r,2,36),weight:integer(r,15,180),attachment_method:choice(r,['Existing wall fasteners','Recessed brackets','Through-bolted mounting rail']),planning_approval:yes(r,.7),contractor_reference:contractor};
   if(kind==='New or altered sign')extra.plan_ref=plan;
   summary=(kind==='Replacement in kind'?'Replace ':'Install ')+material.toLowerCase()+' '+work_kind.toLowerCase()+', '+cx;
   scope=kind+' of '+work_kind.toLowerCase()+' on the '+cx+', '+extra.sign_width+' by '+extra.sign_height+' inches, with '+extra.attachment_method.toLowerCase()+'.';break;
  }
  case 'kitchen-bath':{
   const rooms=integer(r,1,3),kitchens=integer(r,0,rooms),bathrooms=rooms-kitchens;
   extra={occupancy:choice(r,['R-3 residence','R-2 unit']),rooms,walls_moved:'No',electrical:yes(r,.6),plumbing:yes(r,.8),stories:integer(r,level,Math.max(level,4)),floor:level,kitchens,bathrooms,fixtures:integer(r,rooms*2,rooms*6),existing_use:'Residential',owner_role:role==='homeowner'?'Owner':'Contractor',related_ref:related};
   const update=choice(r,['cabinet and counter renewal','fixture and tile replacement','finish and lighting update','appliance and outlet renewal','accessible fixture replacement']);
   summary=(kitchens&&bathrooms?'Kitchen and bath':kitchens?'Kitchen':'Bathroom')+' '+update+' · '+floor;
   scope='Update finishes and '+extra.fixtures+' fixtures in '+rooms+' existing room'+(rooms===1?'':'s')+' without moving walls or changing occupancy.';break;
  }
  case 'electrical-standard':{
   const work=choice(r,['Branch circuit','Panel upgrade','Lighting replacement','Outlet addition','Disconnect replacement','Dedicated circuit','Equipment wiring']);
   const amps=choice(r,[15,20,30,40,50,60,100,125,200,400]);
   extra={occupancy:isHome?'Residential':choice(r,['Commercial','Mixed']),floor,devices:integer(r,1,isHome?12:65),service_amps:amps,work_class:work,wiring_area:area,dwelling_units:isHome?integer(r,1,2):0,components:integer(r,1,isHome?20:90),contractor_reference:contractor};
   if(r()<.35)extra.associated_permit=related;
   summary=work+' for '+space+' equipment · '+floor;
   scope=work+' at the '+space+' on '+floor.toLowerCase()+', including '+extra.devices+' electrical device'+(extra.devices===1?'':'s')+' and associated conductors; rated service '+amps+' A.';break;
  }
  case 'solar-storage':{
   const count=integer(r,0,isHome?28:140),ess=count===0?integer(r,1,4):integer(r,0,isHome?3:8);
   const watt=choice(r,[390,400,410,430,450]);
   extra={pv_count:count,pv_watts:count*watt,ess_count:ess,ess_kwh:ess*choice(r,[10,12,13,15]),ess_separation:ess?integer(r,24,72):0,contractor_class:choice(r,['Electrical','Solar']),contractor_reference:contractor,equipment:choice(r,['Microinverter array','String inverter array','Battery and inverter package']),design_ref:plan,approval_ref:ref('SOLARAPP',i,j)};
   summary=(count?count+'-module photovoltaic array':'Battery equipment retrofit')+(ess?' with '+ess+' storage unit'+(ess===1?'':'s'):'')+' · '+choice(r,['upper roof','garage roof','main roof']);
   scope='Install '+count+' photovoltaic modules ('+extra.pv_watts+' W total) and '+ess+' energy storage unit'+(ess===1?'':'s')+' ('+extra.ess_kwh+' kWh total) with the submitted equipment configuration.';break;
  }
  case 'electrical-non-addressed':{
   const equipment=choice(r,['Utility equipment','Sign','Data or security','Other']);
   const location=choice(r,['Service cabinet near '+cx,'Utility enclosure by '+dr,'Street-side equipment near '+cross,'Standalone cabinet at '+cx]);
   extra={equipment,devices:integer(r,1,25),service_amps:choice(r,[20,30,60,100,125,200,400]),component_count:integer(r,1,38),equipment_location:location,contractor_reference:contractor};
   summary=equipment+' service renewal near '+labelAddress(dr);
   scope='Replace or reconnect '+extra.devices+' device'+(extra.devices===1?'':'s')+' serving '+location.toLowerCase()+', without a building address assignment.';break;
  }
  case 'plumbing-mechanical':{
   const work_kind=choice(r,['Plumbing','Mechanical','Both']),job=choice(r,work_kind==='Plumbing'?['Water heater replacement','Restroom fixture replacement','Drain line repair','Water supply renewal','Backflow assembly renewal']:work_kind==='Mechanical'?['Exhaust fan replacement','Heat pump installation','Ventilation upgrade','Boiler connection renewal']:['Water heater and exhaust renewal','Ventilation and drainage upgrade','Mechanical equipment and fixture renewal']);
   const gas=work_kind==='Plumbing'&&r()<.22?integer(r,1,4):0;
   extra={work_kind,components:integer(r,1,isHome?6:36),floors:integer(r,1,isHome?2:8),underground:yes(r,.12),units:isHome?integer(r,1,2):integer(r,1,18),tenant_spaces:isHome?0:integer(r,1,8),stormwater:yes(r,.08),alternate_water:yes(r,.05),gas_outlets:gas,restaurant_drain:!isHome&&work_kind!=='Mechanical'?yes(r,.18):'No',contractor_reference:contractor};
   if(job.includes('Boiler'))extra.boiler_reference=ref('EQP',i,j);
   if(r()<.3)extra.associated_permit=related;
   summary=job+' in '+space;
   scope=job+' for '+space+', covering '+extra.components+' component'+(extra.components===1?'':'s')+' on '+extra.floors+' floor'+(extra.floors===1?'':'s')+'. Existing building envelope is retained.';break;
  }
  case 'water-flow':{
   extra={cross_street:cross,property_context:choice(r,['Public','Private']),stories:integer(r,1,isHome?3:12),request_kind:choice(r,['Records review','Field test inquiry']),connection_street:labelAddress(dr),role:choice(r,['Owner','Applicant','Designer','Contractor']),occupancy:isHome?'Residential':'Office or mixed use',construction};
   extra.field_test=extra.request_kind==='Field test inquiry'?'Yes':'No';
   summary=extra.request_kind+' for '+choice(r,['fire protection system','available hydrant flow','service sizing inquiry','sprinkler design','water service planning']);
   scope='Request available water flow information for the connection on '+extra.connection_street+' near '+cross+' to inform '+extra.occupancy.toLowerCase()+' project planning.';valuation=0;break;
  }
  case 'fire-alarm':{
   const detectors=integer(r,2,75),strobes=integer(r,1,28),panels=integer(r,1,3),remote=integer(r,0,4);
   extra={coverage:area,devices:detectors+strobes+panels+remote,panels,plan_ref:plan,detectors,strobes,remote_panels:remote,related_ref:related,contractor_reference:contractor};
   summary=choice(r,['Fire alarm device relocation','Alarm notification coverage expansion','Detector renewal','Tenant alarm layout revision','Alarm control equipment replacement'])+' · '+floor;
   scope='Provide '+detectors+' detection devices, '+strobes+' visual notification appliances and '+panels+' control unit'+(panels===1?'':'s')+' covering '+area+' square feet in the '+space+'.';break;
  }
  case 'fire-sprinkler':{
   const heads=integer(r,3,Math.max(6,Math.floor(area/80))),pump=area>7000?yes(r,.2):'No';
   extra={coverage:area,heads,standpipes:area>4000?integer(r,0,3):0,fire_pump:pump,plan_ref:plan,water_supply:yes(r,.4),street_main:yes(r,.08),related_ref:related,contractor_reference:contractor};
   summary=choice(r,['Adjust sprinkler drops','Relocate sprinkler heads','Extend sprinkler coverage','Replace branch piping','Sprinkler fit-out'])+' · '+space;
   scope='Modify '+heads+' sprinkler heads over '+area+' square feet in the '+space+'; provide plans and retain service to unaffected areas.';break;
  }
  case 'event-intake':{
   const setting=choice(r,['Public street','Private property','Community venue']),event=choice(r,['Neighborhood arts fair','Food and craft market','Community wellness day','Cultural exhibit','Weekend street festival','Fundraising reception','Local music program','Public workshop']);
   extra={event_date:iso(Date.UTC(2027,integer(r,0,5),integer(r,1,25))).slice(0,10),attendance:integer(r,30,800),setting,impact:setting==='Public street'?'Yes':yes(r,.12),venue:labelAddress(address),organizer_ref:ref('ORG',i,j),event_hours:integer(r,3,12),parks:'No',food:yes(r,.6),structures:yes(r,.4)};
   summary=event+' at '+labelAddress(dr);
   scope='Request permit guidance for '+event.toLowerCase()+' with approximately '+extra.attendance+' visitors for '+extra.event_hours+' hours in a '+setting.toLowerCase()+'.';valuation=0;break;
  }
  default:throw Error('Unknown service '+s.id);
 }
 // Check against precisely the same public-service field contract used during submission.
 const result=D.applicationDetails({address:s.address?labelAddress(address):'',summary,scope,valuation_cents:valuation,extra},s,true,created);
 return result;
}
function countFor(role,r){
 if(role==='small contractor'||role==='property manager')return integer(r,25,60);
 if(role==='homeowner')return integer(r,1,4);
 if(role==='commercial applicant')return integer(r,7,24);
 if(role==='authorized agent')return integer(r,9,20);
 return integer(r,2,10);
}
// Dates of the documented general-public rollout, not early beta or historical
// permits imported from other City systems. The Dec16 consolidated solar/storage
// service for existing buildings has its own later City-announced start.
const publicLaunch={
 'fire-alarm':'2026-02-13','fire-sprinkler':'2026-02-13','event-intake':'2026-02-13','doors-siding-windows':'2026-02-13',
 'water-flow':'2026-04-13','contractor-authorization':'2026-04-13',
 'reroofing':'2026-06-22','sign-awning':'2026-06-22',
 'electrical-standard':'2026-09-14','electrical-non-addressed':'2026-09-14','plumbing-mechanical':'2026-09-14','kitchen-bath':'2026-09-14',
 'solar-storage':'2026-12-16'
};
function applyRollout(packs){
 const audit={before:{},after:{},shifted:0,reference_changes:0,solar_compressed:0};
 const shift=(s,n)=>iso(Date.parse(s)+n*dayMs);
 const finalDay=Date.UTC(2026,11,1);
 for(const p of packs){
  const d=p.data;
  for(const a of d.applications){
   const launch=publicLaunch[a.service_id];
   if(!launch||D.sfDay(a.created_at)>=launch)continue;
   audit.before[a.service_id]=(audit.before[a.service_id]??0)+1;audit.shifted++;
   if(a.service_id==='solar-storage'){
    // Only the fictional consolidated existing-building workflow is adjusted.
    // The City introduced it Dec16, and the virtual clock is Dec31 08:00 PST.
    // Keep natural local time-of-day, each same-time event synchronized, and
    // strictly preserve order between distinct original event times. Compress
    // long fictional trajectories only when their original span cannot fit.
    const dependent=['payments','messages','inspections'].flatMap(k=>d[k].filter(x=>x.application_id===a.id));
    const objects=[...a.history,...dependent];
    const times=[a.created_at,a.updated_at,...objects.map(x=>x.at),...(a.artifact?[a.artifact.generated_at]:[])];
    const ordered=[...new Set(times.map(Date.parse))].sort((x,y)=>x-y);
    const original=Date.parse(a.created_at),first=ordered[0],duration=(ordered.at(-1)-first)/dayMs;
    if(first!==original||!Number.isInteger(duration))throw Error('Unexpected solar history timing: '+a.id);
    const maxSpan=Math.min(12,duration),mappedDays=[0];
    if(duration>maxSpan)audit.solar_compressed++;
    for(let k=1;k<ordered.length;k++){
     const wanted=Math.round((ordered[k]-first)/dayMs*(duration===0?1:maxSpan/duration));
     const lastAllowed=maxSpan-(ordered.length-1-k);
     mappedDays.push(Math.min(lastAllowed,Math.max(mappedDays[k-1]+1,wanted)));
     if(mappedDays[k]<=mappedDays[k-1])throw Error('Cannot preserve solar history order: '+a.id);
    }
    const localDate=Date.parse(D.sfDay(a.created_at)+'T00:00:00.000Z');
    const start=Date.parse(launch+'T00:00:00.000Z'),end=Date.UTC(2026,11,30);
    const maxOffset=Math.floor((end-start)/dayMs)-mappedDays.at(-1);
    const offset=crypto.createHash('sha256').update(a.id).digest().readUInt32BE(0)%(maxOffset+1);
    const target=original+(Math.round((start-localDate)/dayMs)+offset)*dayMs;
    const mapping=new Map(ordered.map((t,k)=>[t,iso(target+mappedDays[k]*dayMs)]));
    const replace=x=>mapping.get(Date.parse(x));
    a.created_at=replace(a.created_at);a.updated_at=replace(a.updated_at);
    for(const h of objects)h.at=replace(h.at);
    if(a.artifact)a.artifact.generated_at=replace(a.artifact.generated_at);
    if(D.sfDay(a.created_at)<launch||Date.parse(mapping.get(ordered.at(-1)))>=Date.UTC(2026,11,31,16))throw Error('Solar date outside scenario: '+a.id);
    continue;
   }
   const start=Date.parse(launch+'T00:00:00.000Z'),original=Date.parse(a.created_at),originalDay=Date.parse(D.sfDay(a.created_at)+'T00:00:00.000Z');
   // Spread affected dates within the available post-rollout interval by private
   // application ID; preserve intraday time and all original relative durations.
   const maxOffset=Math.floor((finalDay-start)/dayMs);
   const offset=crypto.createHash('sha256').update(a.id).digest().readUInt32BE(0)%(maxOffset+1);
   let days=Math.round((start-originalDay)/dayMs)+offset;
   const latest=Math.max(Date.parse(a.updated_at),...['payments','messages','inspections'].flatMap(k=>d[k].filter(x=>x.application_id===a.id).map(x=>Date.parse(x.at))));
   const cutoff=Date.UTC(2026,11,31,16);
   if(latest+days*dayMs>=cutoff)days-=Math.floor((latest+days*dayMs-cutoff)/dayMs)+1;
   if(days<=0)throw Error('Invalid rollout shift '+a.id);
   a.created_at=shift(a.created_at,days);a.updated_at=shift(a.updated_at,days);
   for(const h of a.history)h.at=shift(h.at,days);
   if(a.artifact)a.artifact.generated_at=shift(a.artifact.generated_at,days);
   for(const k of ['payments','messages','inspections'])for(const x of d[k])if(x.application_id===a.id)x.at=shift(x.at,days);
  }
  // Re-date only the affected histories. Re-link previously present same-account
  // building references only if chronology is now invalid; otherwise preserve.
  for(const a of d.applications){
   const launch=publicLaunch[a.service_id];
   if(launch&&D.sfDay(a.created_at)<launch)audit.after[a.service_id]=(audit.after[a.service_id]??0)+1;
   for(const f of ['related_ref','associated_permit'])if(a.details?.extra[f]){
    const previous=d.applications.find(x=>x.number===a.details.extra[f]);
    const valid=x=>x&&x.id!==a.id&&x.status!=='draft'&&x.status!=='withdrawn'&&x.number.startsWith('BLDG-')&&x.details?.address===a.details.address&&Date.parse(x.created_at)<=Date.parse(a.created_at);
    if(valid(previous))continue;
    const candidate=d.applications.find(valid);
    if(candidate)a.details.extra[f]=candidate.number;else delete a.details.extra[f];
    audit.reference_changes++;
   }
  }
 }
 if(Object.keys(audit.after).length)throw Error('Pre-launch synthetic application remains');
 return audit;
}
function bank(){
 const packs=[];
 for(let i=1;i<=110;i++){
  const role=roles[i-1],r=random(i,0);
  const account_id='local-user-'+String(i).padStart(3,'0'),person_id='person-user-'+String(i).padStart(3,'0');
  const first_name=first[(i-1)%first.length],last_name=last[Math.floor((i-1)/first.length)];
  // The fictional profile does not claim ownership or connect a person to a real contact/address.
  const profile={first_name,last_name,email:account_id+'@example.test',phone:(i<101?'415':'628')+'-555-'+String(100+((i-1)%100)).padStart(4,'0'),address1:'',address2:'',city:'San Francisco',state:'CA',postal_code:''};
  const data={account_id,signed_in:false,profile,auth:A.fixtureAuth(account_id),applications:[],inspection_slots:[],inspections:[],payments:[],messages:[]};
  const binding={people:[{person_id,name:first_name+' '+last_name+' (synthetic)'}],accounts:[{app_id:'permitsf',account_id,owner_person_id:person_id}],objects:{}};
  const home=choice(r,residentialAddresses),portfolio=Array.from({length:integer(r,5,16)},()=>choice(r,officeAddresses));
  const count=countFor(role,r),slots=role==='small contractor'||role==='property manager'?28:12;
  for(let k=0;k<slots;k++){
   const start=Date.UTC(2027,0,4+Math.floor(k/2),k%2?21:16);
   data.inspection_slots.push({id:'slot-'+keyOf(i,k),start:iso(start),end:iso(start+2*3600000),open:k!==slots-1});
  }
  let slotIndex=0;
  for(let j=1;j<=count;j++){
   const rj=random(i,j),set=serviceSets[role],svc=D.serviceById.get(choice(rj,set)),key=keyOf(i,j),id='app-'+key;
   const address=role==='homeowner'?home:svc.id==='kitchen-bath'||role==='small contractor'&&rj()<.44?choice(rj,residentialAddresses):choice(rj,portfolio);
   // Spread each account history from February through December 2026 with stable independent jitter.
   const created=iso(Date.UTC(2026,1,1,integer(rj,15,23),integer(rj,0,59))+Math.min(314,Math.floor((j-1+Math.max(.02,rj()))/count*314))*dayMs);
   const age=Math.floor((Date.UTC(2026,11,31,18)-Date.parse(created))/dayMs);
   const stageAt=n=>iso(Date.parse(created)+Math.min(age,n)*dayMs);
   const number=D.scenarioNumber(svc.id,10000+i*100+j,created);
   const details=form(svc,i,j,address,role,rj,created,number);
   const parent=data.applications.find(a=>a.status!=='draft'&&a.status!=='withdrawn'&&a.number.startsWith('BLDG-')&&a.details?.address===details.address);
   for(const f of ['associated_permit','related_ref'])if(Object.hasOwn(details.extra,f)){
    if(parent)details.extra[f]=parent.number;else delete details.extra[f];
   }
   const canFee=svc.kind==='permit'||svc.kind==='report',old=age>35,roll=rj();
   let status=roll<(old?.04:.18)?'draft':roll<(old?.09:.30)?'submitted':roll<(old?.19:.46)?'under_review':roll<(old?.30:.65)?'changes_requested':roll<(old?.37:.78)&&canFee?'fee_due':roll<(old?.44:.85)?'withdrawn':svc.kind==='permit'&&old&&rj()<.28?'closed':terminal[svc.kind];
   const complete=status===terminal[svc.kind]||status==='closed';
   const paid=canFee&&((complete&&rj()<.86)||(status==='under_review'&&old&&rj()<.35));
   const fee=paid||status==='fee_due'?Math.max(4800,Math.min(1800000,Math.round((integer(rj,50,250)+details.valuation_cents/10000*choice(rj,[.06,.10,.16,.24,.32]))*100))):0;
   const history=[{at:created,label:'Draft created'}],push=(at,label)=>history.push({at,label});
   const msg=(at,subject,body,sender='Permit desk')=>data.messages.push({id:'msg-'+key+'-'+data.messages.filter(m=>m.application_id===id).length,application_id:id,subject,body,sender,read:sender==='You'||rj()<.73,at});
   if(status!=='draft'){
    if(status==='withdrawn')push(stageAt(2),'Application withdrawn');
    else{
     push(stageAt(1),'Application submitted');
     msg(stageAt(1),'Application received','Application '+number+' has been submitted for review.');
     if(status!=='submitted'){
      push(stageAt(3),'Application under review');
      if(status==='changes_requested'||complete&&rj()<.20){
       const correction=choice(rj,svc.id==='solar-storage'?['Confirm the equipment specification and module layout.','Provide the approval reference for the submitted equipment.']:svc.id.includes('fire-')?['Clarify the coverage area and device summary in your plan.','Please supply the associated permit reference.']:svc.id==='event-intake'?['Please confirm the event duration and location.','Confirm estimated attendance and access requirements.']:['Clarify the work description and estimated value.','Confirm the floor and location of the work.','Provide the associated permit or supporting plan reference.']);
       push(stageAt(6),'Additional information requested');
       msg(stageAt(6),'Additional information requested',correction);
       if(complete){push(stageAt(8),'Application resubmitted');msg(stageAt(8),'Response to requested corrections','I updated the project details to address the requested clarification.','You');}
      }
      if(fee){push(stageAt(10),'Fee assessed');msg(stageAt(10),'Fees due','The fee assessment for '+number+' is ready. Review the fee details in your account.');}
      if(paid){const at=stageAt(12);push(at,'Payment received');data.payments.push({id:'payment-'+key,application_id:id,receipt:D.receiptNumber(number,at),amount_cents:fee,at});}
      if(complete){push(stageAt(15),status==='closed'||svc.kind==='permit'?'Permit issued':titleByKind[svc.kind]+' ready');msg(stageAt(15),svc.kind==='permit'?'Permit issued':titleByKind[svc.kind]+' available',svc.kind==='permit'?'The permit for '+number+' is ready in your account.':'The response document for '+number+' is available.');}
      if(status==='closed')push(stageAt(30),'Record completed');
     }
    }
   }
   const updated_at=history.at(-1).at;
   const app={id,number,service_id:svc.id,status,details:status==='draft'&&rj()<.60?null:details,fee_cents:fee,permit_number:svc.kind==='permit'&&complete?number:null,created_at:created,updated_at,history};
   if(complete&&svc.kind!=='permit')app.artifact={id:number,kind:svc.kind,title:titleByKind[svc.kind],generated_at:updated_at,note:svc.kind==='report'?'Water flow records response is available for your project.':svc.kind==='guidance'?'Review the recommended permits and departmental contacts for your event.':'The requested representative authorization is available.'};
   if(status==='issued'&&svc.inspection&&slotIndex<slots-3&&rj()<.55){
    const slot=data.inspection_slots[slotIndex++],state=rj()<.18?'cancelled':'scheduled';
    data.inspections.push({id:'insp-'+key,application_id:id,slot_id:slot.id,status:state,at:stageAt(18)});
    msg(stageAt(18),state==='scheduled'?'Inspection scheduled':'Inspection cancelled',state==='scheduled'?'Inspection confirmed for '+slot.start.slice(0,10)+'.':'Your inspection appointment was cancelled; choose a new time if needed.');
   }
   data.applications.push(app);
  }
  A.validateAuth(data);packs.push({account_id,role,data,binding});
 }
 const reserve=structuredClone(packs[0]);reserve.account_id=reserve.data.account_id='local-signup';reserve.role='new account';reserve.data.profile={...reserve.data.profile,first_name:'New',last_name:'Resident',email:'local-signup@example.test',phone:'',address1:''};
 reserve.data.auth=A.fixtureAuth('local-signup',false);for(const k of ['applications','messages','payments','inspections'])reserve.data[k]=[];
 reserve.data.inspection_slots=reserve.data.inspection_slots.map((s,i)=>({...s,id:'slot-signup-'+i}));
 reserve.binding={people:[{person_id:'person-signup',name:'Reserved synthetic registrant'}],accounts:[{app_id:'permitsf',account_id:'local-signup',owner_person_id:'person-signup'}],objects:{}};
 return [...packs,reserve];
}
const pretty=x=>JSON.stringify(x,null,2)+'\n';
function generate(){
 const packs=bank(),rollout=applyRollout(packs),body=pretty(packs),target=path.join(root,'fixtures/users.json');fs.writeFileSync(target,body);
 const kinds=['applications','inspection_slots','inspections','payments','messages'];
 const sums=Object.fromEntries(kinds.map(k=>[k,packs.reduce((n,p)=>n+p.data[k].length,0)]));
 const projection=Object.fromEntries(kinds.map(k=>[k,packs.flatMap(u=>u.data[k])]));
 const by_service={},by_status={},by_role=Object.fromEntries([...new Set(packs.map(x=>x.role))].map(k=>{
  const a=packs.filter(p=>p.role===k).map(p=>p.data.applications.length);
  return [k,{accounts:a.length,min_applications:Math.min(...a),max_applications:Math.max(...a),total_applications:a.reduce((a,b)=>a+b,0)}]
 }));
 const addresses=new Set(),titles=new Set();
 for(const p of packs)for(const a of p.data.applications){
  by_service[a.service_id]=(by_service[a.service_id]??0)+1;by_status[a.status]=(by_status[a.status]??0)+1;
  if(a.details?.address)addresses.add(a.details.address.toUpperCase());if(a.details?.summary)titles.add(a.details.summary);
 }
 const manifest={provenance:'Deterministic fictional account identities, project scopes, application histories and transaction records. Only project geography (street address) is selected from the frozen public DataSF catalogue and exactly geocoded. No private details or actual association with a person, project, fee, or permit are asserted.',registered_users:110,reserved_signup_users:1,totals:sums,by_service,by_role:Object.fromEntries(Object.keys(by_role).map(k=>[k,by_role[k].accounts])),application_counts_by_role:by_role,by_status,distinct_project_addresses:addresses.size,distinct_project_titles:titles.size,date_span:'2026-02 through 2026-12',public_rollout:{launch_dates:publicLaunch,source:'City of San Francisco, PermitSF portal Weekly Status Report, September 21, 2026, pp. 2, 4; BIC August 19, 2026, Item 4, p. 5 (beta distinguished from general launch); SF.gov December 16, 2026 Updates for PermitSF and Mayor’s solar/storage announcement (existing-building consolidated route).',synthetic_date_adjustment:rollout},address_source:'catalog/records.json + catalog/geodata/permit-address-coordinates.json',public_number_rule:'Known service prefixes, two-digit year, numeric serial. Synthetic scenario namespace starts above the frozen public range; AUTH and WATR are inferred request prefixes.',sha256:crypto.createHash('sha256').update(body).digest('hex')};
 fs.writeFileSync(path.join(root,'fixtures/users.manifest.json'),pretty(manifest));
 fs.writeFileSync(path.join(root,'fixtures/user-bank-audit.json'),pretty(projection));
 const labelsPath=path.join(root,'evidence/data/labels.json'),old=JSON.parse(fs.readFileSync(labelsPath)),labels=Object.fromEntries(Object.entries(old).filter(([k,v])=>v.label==='real'));
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'fixtures/minimal.json')));
 for(const d of [baseline,projection])for(const k of kinds)for(const x of d[k]){
  if(labels[x.id])throw Error('Duplicate label '+x.id);
  labels[x.id]={label:'synthetic',source_id:'synthetic-account',reason:'Independent fictional account data; local-only transaction/history.'};
 }
 fs.writeFileSync(labelsPath,'{\n'+Object.keys(labels).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(labels[k])).join(',\n')+'\n}\n');
 console.log(JSON.stringify(manifest,null,2));
}
if(require.main===module)generate();
module.exports={bank,applyRollout,publicLaunch,generate,officeAddresses,residentialAddresses};
