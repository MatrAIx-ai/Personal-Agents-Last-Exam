'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./harness.cjs');
const c=()=>fixture().call('catalog.list').departments;
const serviceList=departments=>departments.flatMap(d=>d.services);
const recordSources={
 'contractor-authorization':['6470','contractor','ppppbchp'],
 'doors-siding-windows':['6434','doors','ppnpcbbbbb'],
 'reroofing':['6472','reroof','pppbnbbc'],
 'sign-awning':['6473','sign','ppbbbc'],
 'kitchen-bath':['6477','kitchen','ppbnbppc'],
 'electrical-standard':['6474','electrical','nppbbpc'],
 'solar-storage':['6532','solar','npppbbc'],
 'electrical-non-addressed':['6476','electrical-nonaddress','nppbbc'],
 'plumbing-mechanical':['6475','plumbing','nppbbpc'],
 'water-flow':['6471','water','pbpcphppp'],
 'fire-alarm':['6430','fire-alarm','bbpcn'],
 'fire-sprinkler':['6431','fire-sprinkler','bbpcn'],
 'event-intake':['6432','event','pppn']
};
const blockLetter={paragraph:'p',notice:'n',contact:'c',bullets:'b',heading:'h'};
const allBlocks=d=>[...d.flatMap(x=>x.guidance),...serviceList(d).flatMap(s=>s.guidance)];
function linksFrom(x,out=[]){if(x&&typeof x==='object'){if('href' in x)out.push(x);for(const v of Object.values(x))linksFrom(v,out)}return out}
const flatten=blocks=>JSON.stringify(blocks).toLowerCase();
test('actual catalog tool returns every captured category and all 13 source-ordered service detail sections',()=>{
 const departments=c(),services=serviceList(departments);
 assert.equal(departments.length,5);assert.equal(services.length,13);
 assert.equal(services.flatMap(s=>s.guidance).length,90);
 assert.equal(services.flatMap(s=>s.guidance).flatMap(b=>b.items??[]).length,137);
 assert.equal(new Set(services.map(s=>s.id)).size,13);
 for(const d of departments)assert(d.guidance.length>=2);
 for(const s of services){
  const [id,file,order]=recordSources[s.id];
  assert(s.reference.endsWith('/record-types/'+id));
  assert(fs.existsSync(path.resolve(__dirname,'../evidence/layout/source-shots/service-'+file+'.jpg')));
  assert.equal(s.guidance.map(b=>blockLetter[b.type]).join(''),order,s.id);
 }
});
test('source-visible primary conditions retain meaningful legal/service distinctions and conditional field groups',()=>{
 const rows=Object.fromEntries(serviceList(c()).map(s=>[s.id,flatten(s.guidance)]));
 const expected={
  'contractor-authorization':['license holder','ban','jpg','two-business-day','auth record','sign-up'],
  'doors-siding-windows':['duplicate','three feet','five feet','ten percent','emergency escape','landmark historic','first year free'],
  'reroofing':['structural','2,000 square feet','hot work','street space permit','two business days'],
  'sign-awning':['several signs','vertical clearance','planning approval','legalization','filipino'],
  'kitchen-bath':['r-3','r-2','legally permitted','in-house','electrical','plumbing','b contractor'],
  'electrical-standard':['only a b license','plumbing/mechanical permit','solar permit','port property','amperage'],
  'solar-storage':['solarapp+','c-10','c-46','standalone ess','9540a','three feet'],
  'electrical-non-addressed':['without a standard street address','utility poles','transit stops','amperage'],
  'plumbing-mechanical':['b license only','building permit and an electrical','stormwater','tenant spaces','serial numbers','port property'],
  'water-flow':['ten business days','five additional business days','twelve months','water flow information report'],
  'fire-alarm':['facu','annunciator','2.01','as-build','filed on paper'],
  'fire-sprinkler':['puc fixture-count','two months','hydraulic calculations','fire alarm permit','as-build'],
  'event-intake':['rather than an issued permit','separately with each department','recpark website']
 };
 for(const [id,terms] of Object.entries(expected))for(const term of terms)assert(rows[id].includes(term),id+': '+term);
 const d=c(),services=serviceList(d);
 assert.equal(services.find(s=>s.id==='contractor-authorization').kind,'authorization');
 assert.equal(services.find(s=>s.id==='water-flow').kind,'report');
 assert.equal(services.find(s=>s.id==='event-intake').kind,'guidance');
});
test('guidance contains only safe declared content, and same-catalog service hyperlinks resolve',()=>{
 const departments=c(), services=serviceList(departments), hrefs=new Set(services.map(s=>new URL(s.reference).pathname));
 for(const b of allBlocks(departments)){
  assert(['notice','contact','paragraph','heading','bullets'].includes(b.type));
  if(b.type==='notice'){assert(['warning','danger'].includes(b.tone));assert(b.paragraphs.length>0);}
  const s=flatten(b);
  assert(!/<(?:script|iframe)|javascript:|data:text\/html/i.test(s));
  assert(!/\b(?:offline|synthetic|fictional|evaluation|scenario-only|local workspace)\b/i.test(s));
 }
 for(const l of linksFrom(allBlocks(departments))){
  assert(l.text.length>0);
  if(l.href.startsWith('/'))assert(l.href==='/sign-up'||hrefs.has(l.href),l.href);
  else assert.equal(new URL(l.href).protocol,'https:');
 }
 for(const s of services)for(const f of s.fields)assert(!/\b(?:synthetic|fictional|scenario|local|offline|evaluation)\b/i.test(f.label+' '+f.hint),f.key);
});
