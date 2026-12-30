'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {launch}=require('../examples/web-demo.cjs');
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-portal-'));
 const shots=process.env.PALE_MENDLINE_PORTAL_SCREENSHOTS;
 if(shots)fs.mkdirSync(shots,{recursive:true});
 let host,browser;
 try{
  host=await launch({stateDir:dir,run:'portal'});
  browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.accessUrl);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const jobs=(await host.client.call('mendline.jobs.list')).jobs;
  const pages=[
    ['All repairs','repairs',jobs.length,'overview'],
    ['Requests','requests',jobs.length,'item'],
    ['My quotes','estimates',jobs.reduce((sum,j)=>sum+j.quotes.filter(q=>q.generation===j.quote_generation).length,0),'quotes'],
    ['Appointments','appointments',jobs.reduce((sum,j)=>sum+(j.returns||[]).length+(j.cases||[]).reduce((n,c)=>n+(c.recoveries||[]).length,0),0),'returns'],
    ['My invoices','billing',jobs.reduce((sum,j)=>sum+(j.obligations||[]).length,0),'invoices']
  ];
  const reference={repairs:[1585,739],requests:[1139,753],estimates:[1161,749],appointments:[1185,765],invoice:[1467,906]};
  const capture=async (name,width)=>{
    if(!shots)return;
    await page.mouse.move(0,0);
    await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
    await page.screenshot({path:path.join(shots,name+'-'+width+'.png')});
    if(width===1280&&reference[name]){
      const [w,h]=reference[name];
      await page.setViewportSize({width:w,height:h});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
      await page.waitForFunction(()=>Array.from(document.images).filter(i=>i.getBoundingClientRect().top<innerHeight).every(i=>i.naturalWidth>0));
      await page.screenshot({path:path.join(shots,name+'-pair.png')});
      await page.setViewportSize({width,height:850});
    }
  };
  for(const width of [1280,390]){
   await page.setViewportSize({width,height:width===390?844:850});
   for(const [label,route,count,detail] of pages){
    await click(label);await page.locator('.detail').waitFor();
    const list=route==='repairs',cards=page.locator(list?'.repair-card':'.account-card');
    await cards.first().waitFor();
    assert.equal(await cards.count(),count);
    if(width===390){
      await page.reload();await cards.first().waitFor();assert.equal(await cards.count(),count);
    }
    if(list){
      await page.waitForFunction(()=>document.querySelector('.repair-card img')?.naturalWidth>0);
      await page.locator('[data-value=active]').click();
      assert.equal(await cards.count(),jobs.filter(j=>!['closed','cancelled'].includes(j.status)).length);
      await page.getByLabel('Status',{exact:true}).selectOption('all');
      await page.waitForFunction(()=>Array.from(document.querySelectorAll('.repair-card img')).filter(i=>i.getBoundingClientRect().top<innerHeight).every(i=>i.naturalWidth>0));
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' '+width);
    await capture(route,width);
    const ref=(await cards.first().innerText()).match(/Repair #\d+/)[0];
    await (list?cards.first().getByRole('button'):cards.first()).click();
    assert.equal(new URL(page.url()).searchParams.get('view'),detail);
    assert.ok((await page.locator('.repair-heading').innerText()).includes(ref));
    if(list){
      assert.equal(await page.locator('.detail form').count(),0);
      await page.waitForFunction(()=>document.querySelector('.visit-summary img')?.naturalWidth>0);
      await capture('overview',width);
      await click('Review request');await page.getByLabel('Repair request',{exact:true}).waitFor();await page.goBack();
    }
    if(route==='billing'){
      await page.locator('.invoice-card').first().waitFor();
      await capture('invoice',width);
    }
    await page.goBack();await cards.first().waitFor();
   }
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,browser:browser.version(),pages}));
 }finally{await browser?.close();await host?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
