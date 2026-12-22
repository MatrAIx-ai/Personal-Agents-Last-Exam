'use strict';
// Capture actual customer views; no reference substitution or score adjustment.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const exec=promisify(execFile),{launch}=require('../examples/web-demo.cjs');
const root=path.resolve(__dirname,'../../..');
async function run(output){
 if(!output)throw Error('Usage: node apps/mendline/tests/layout-capture.cjs /new/output/directory');
 const out=path.resolve(output);assert.ok(!fs.existsSync(out),'Use a new output directory so failed captures cannot reuse old images');fs.mkdirSync(out,{recursive:true});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-layout-'));let host;
 try{
  host=await launch({stateDir:dir,run:'layout-ruth-current'});
  const jobs=(await host.client.call('mendline.jobs.list')).jobs;
  const first=predicate=>{const found=jobs.filter(predicate).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at));assert.ok(found.length,'Required historical business state is missing');return found[0];};
  const approved=first(j=>j.item_id==='ruth-item-3'&&j.status==='closed'&&j.ticket?.approval&&!j.cases?.length);
  const revised=first(j=>j.status==='closed'&&j.production_history?.length);
  const recovered=first(j=>j.cases?.some(c=>c.cycle>1&&c.status==='closed'&&c.recoveries?.every(r=>r.status==='delivered')));
  const unresolved=first(j=>j.status==='complete'&&j.cases?.some(c=>c.status==='open'&&c.resolution?.status==='pending'));
  const entries=[
   ['intake','intake',null,'Empty request form for an existing household textile'],
   ['assessment_offers','quotes',approved,'Historical offers with recorded acceptance; completed repair'],
   ['production_authorization','ticket',approved,'Exact approved historical ticket after completed work'],
   ['repair_changes','quotes',revised,'Revised assessment with retired production and completed remaining work'],
   ['custody_delivery','returns',recovered,'Delivered return for a repair with a resolved reopened material case'],
   ['closeout_correction','invoices',unresolved,'Completed work and unresolved missing-material case'],
   ['supplemental_intake','intake',null,'Same empty inquiry state for the supplemental public reference']
  ];
  const pages=entries.map(([name,route,j,state])=>({name,route,job_id:j?.id||null,state,status:j?.status||null,item_id:j?.item_id||null,quote_count:j?.quotes.length||0,prior_production_count:j?.production_history?.length||0,return_count:j?.returns.length||0,case_count:j?.cases?.length||0}));
  const args=['run','--no-project','--with','playwright==1.56.0','python','skills/env/skills/gui-layout-compare/scripts/layout_facts.py',path.join(out,'candidate.json'),'--width','1440','--height','1000','--browser','chrome','--settle-ms','1200','--shots',path.join(out,'shots-app'),'--first',host.accessUrl,...pages.map(p=>p.name+'='+host.url+'/?view='+p.route+(p.job_id?'&job='+encodeURIComponent(p.job_id):''))];
  // Never echo the command or access URL; child output contains public page URLs only.
  const measured=await exec('uv',args,{cwd:root,maxBuffer:1024*1024}).catch(e=>{throw Error('Layout measurement process failed (exit '+e.code+'); access credentials omitted.');});fs.writeFileSync(path.join(out,'measurement.txt'),measured.stdout);
  const facts=JSON.parse(fs.readFileSync(path.join(out,'candidate.json')));
  assert.deepEqual(Object.keys(facts).sort(),pages.map(p=>p.name).sort());
  for(const [name,f] of Object.entries(facts)){assert.ok(!f.measurement_error,name+' failed capture');assert.ok(f.content,name+' lacks customer content');}
  const files=['apps/mendline/gui/src/app.js','apps/mendline/gui/style.css','apps/mendline/dataset/partitions/ruth/seed.json'];
  const hashes=Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
  const {stdout}=await exec('git',['rev-parse','HEAD'],{cwd:root});
  fs.writeFileSync(path.join(out,'capture-context.json'),JSON.stringify({persona:'ruth',source_base_commit:stdout.trim(),source_note:'Captured working-tree bytes are identified by source_hashes; base commit alone is not a source claim.',source_hashes:hashes,captured_at:new Date().toISOString(),run:host.run,viewport:{width:1440,height:1000},settle_ms:1200,note:'Historical customer views selected by actual public-MCP state, not newly executed workflow sequences. Missing reference pages remain unresolved.',pages},null,2)+'\n');
  return {passed:true,pages:pages.length,output:out};
 }finally{if(host)await host.close();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run(process.argv[2]).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={run};
