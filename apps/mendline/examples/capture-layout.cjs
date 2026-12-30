'use strict';
// Measure actual customer routes through the published Host, never private DOM mocks.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,execFileSync}=require('node:child_process');
const {launch}=require('./web-demo.cjs');

async function run(){
 const repo=path.resolve(__dirname,'../../..');
 const output=path.resolve(repo,'apps/mendline/evidence/layout');
 const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-layout-'));
 let host;
 try{
  host=await launch({stateDir:temporary,run:'layout-ruth',persona:'ruth'});
  const jobs=(await host.client.call('mendline.jobs.list')).jobs;
  const plans=[
   ['intake','intake',null,'Empty request form for an existing household textile'],
   ['assessment_offers','quotes','job-3','Historical offers and their recorded acceptance/decline state'],
   ['production_authorization','ticket','job-3','Historical approved ticket after completed work'],
   ['repair_changes','quotes','job-12','Historical revised offers after reassessment and completed work'],
   ['custody_delivery','returns','job-27','Delivered booking for a repair with a reopened case; case details are on the invoices route'],
   ['closeout_correction','invoices','job-30','Completed work with an unresolved missing-material case'],
   ['supplemental_intake','intake',null,'Same empty inquiry state for the supplemental public reference'],
  ];
  const context=plans.map(([name,route,id,state])=>{
   const job=id?jobs.find(j=>j.id===id):null;if(id&&!job)throw Error('Missing capture job '+id);
   return {name,route,job_id:id,state,status:job?.status||null,item_id:job?.item_id||null,
    quote_count:job?.quotes.length||0,prior_production_count:job?.production_history?.length||0,
    return_count:job?.returns?.length||0,case_count:job?.cases?.length||0};
  });
  if(!context.find(c=>c.name==='repair_changes').prior_production_count)throw Error('Reassessment history absent');
  if(!context.find(c=>c.name==='closeout_correction').case_count)throw Error('Correction case absent');
  const args=['run','--no-project','--with','playwright==1.56.0','python',
   'skills/env/skills/gui-layout-compare/scripts/layout_facts.py',path.join(output,'candidate.json'),
   '--width','1440','--height','1000','--browser','chrome','--settle-ms','1200',
   '--shots',path.join(output,'shots-app'),'--first',host.accessUrl,
   ...plans.map(([name,route,id])=>name+'='+host.url+'/?view='+route+(id?'&job='+id:''))];
  await new Promise((resolve,reject)=>{
   const child=spawn('uv',args,{cwd:repo,stdio:['ignore','pipe','pipe']});
   child.stdout.pipe(process.stdout);child.stderr.pipe(process.stderr);
   child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Layout capture exited '+code)));
  });
  const facts=JSON.parse(fs.readFileSync(path.join(output,'candidate.json'),'utf8'));
  if(plans.some(([name])=>!facts[name]||facts[name].measurement_error))throw Error('Not all implementation routes measured');
  fs.writeFileSync(path.join(output,'capture-context.json'),JSON.stringify({persona:'ruth',
   app_commit:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),captured_at:new Date().toISOString(),
   run:'layout-ruth',viewport:{width:1440,height:1000},settle_ms:1200,
   note:'Historical customer views, not newly executed workflow sequences. Original reference gaps remain unresolved.',pages:context},null,2)+'\n');
 }finally{if(host)await host.close();fs.rmSync(temporary,{recursive:true,force:true});}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
