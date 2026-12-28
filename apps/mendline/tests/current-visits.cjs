'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Client}=require('../../../runtime/client.cjs');
const {launch}=require('../examples/web-demo.cjs');
const {chromium}=require('playwright');

async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-visits-')),reports=[];
  const registry=path.resolve(__dirname,'../registry.json');
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
    for(const persona of ['ruth','devin','cam','lee']){
      const host=await launch({persona,stateDir:dir,run:'current-'+persona});
      const infra=new Client('mendline','infra',host.run,dir,'current-review',{registry});
      const page=await browser.newPage({viewport:{width:390,height:844}});
      page.setDefaultTimeout(10000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      try{
        await infra.initialize();
        const snapshot=()=>infra.call('env.snapshot');
        const data=async()=>(await snapshot()).snapshot.data;
        const initial=await data();
        assert.deepEqual(initial.jobs.slice(-2).map(j=>j.status),['quoted','intake']);
        assert.ok(initial.jobs.at(-2).quotes.length);
        const click=async name=>{
          await page.getByRole('button',{name,exact:true}).click();
          await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
        };
        await page.goto(host.accessUrl);
        await click('Start a repair');
        await page.getByLabel('Textile',{exact:true}).selectOption(persona+'-item-1');
        await page.getByLabel('What would you like repaired?',{exact:true}).fill('Inspect the original seam before cutting.');
        await click('Create repair');
        await click('Work authorization');await click('Cancel before work starts');
        await click('Invoices and claims');
        await click('Close repair');
        const closed=(await data()).jobs.at(-1);
        assert.equal(closed.status,'closed');
        assert.equal(closed.item_id,persona+'-item-1');
        assert.equal(closed.returns?.length||0,0);
        await page.reload();
        await page.locator('.repair-heading').waitFor();
        assert.equal((await data()).jobs.at(-1).status,'closed');

        const item_id=persona+'-item-4',item=initial.items.find(i=>i.id===item_id);
        const service_episode=item.service_episode;
        const previous=item.inbound_receipts.at(-1).service_episode;
        assert.notEqual(previous,service_episode);
        let n=0;
        async function write(name,args){
          const r=await host.client.call('mendline.'+name,{...args,expected_version:(await snapshot()).version,request_id:'visit-'+(++n)});
          assert.equal(r.status,'committed',r.message);return r;
        }
        async function event(operation,fields={},expected='committed'){
          const s=await snapshot();
          const r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'visit-event-'+(++n),
            at:s.snapshot.virtual_now,operation,payload:{item_id,service_episode,...fields}}});
          assert.equal(r.status,expected,r.message);
          if(expected!=='committed')assert.deepEqual(await data(),s.snapshot.data);
        }
        const job_id=(await write('intake.create',{item_id,brief:'Please reinforce the worn edge.'})).job.id;
        await event('assessment.issue',{assessment_spec_id:service_episode+'-assessment'});
        const q=(await data()).jobs.at(-1).quotes[0];
        await event('custody.collect',{service_episode:previous},'no_match');
        await event('custody.collect');
        assert.equal((await data()).items.find(i=>i.id===item_id).custody,'inbound_carrier');
        await event('custody.collect',{},'invalid_state');
        await event('custody.receive');
        await event('custody.receive',{},'invalid_state');
        const received=(await data()).items.find(i=>i.id===item_id);
        assert.equal(received.custody,'workshop');
        assert.deepEqual(received.inbound_receipts.slice(0,-1),item.inbound_receipts);
        assert.equal(received.inbound_receipts.at(-1).service_episode,service_episode);
        await write('quote.accept',{job_id,quote_id:q.id,disposition:'return'});
        await write('ticket.approve',{job_id,ticket_revision:1});
        await event('production.start');
        const current=(await data()).jobs.at(-1);
        assert.equal(current.status,'in_production');
        assert.deepEqual(errors,[]);
        reports.push({persona,initial_jobs:initial.jobs.length,closed:closed.id,return_required:false,item_id,
          previous,service_episode,job_id,method:q.method,status:current.status,browser_errors:errors});
      }finally{await page.close();await infra.close();await host.close();}
    }
    console.log(JSON.stringify({browser:browser.version(),passed:true,reports},null,2));
  }finally{await browser?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
