'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {runtime,accept,business,session,snap,load,stable}=require('./session.cjs');
const data=require('../data/evaluation-v1.json');
const bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
const start='2026-11-28T17:00:00Z',caseId='R202611-15',run='review-dec29-preview';
const base=process.env.BASELINE_ONLY==='1';
async function readStable(client){
 for(let i=0;i<6;i++){try{return stable(await snap(client));}catch(e){if(!String(e).includes('App is locked')||i===5)throw e;await new Promise(r=>setTimeout(r,150));}}
}
const hostUrl=host=>new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Web Host not ready')),15000);
 host.once('exit',code=>{clearTimeout(timer);reject(Error('Web Host exited '+code))});
 host.stdout.on('data',chunk=>{const m=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\/#access=[A-Za-z0-9_-]+/);if(m){clearTimeout(timer);resolve(m[0]);}});
});
(async()=>{
 const f=session();let browser,host;
 try{
  const i=await f.make('infra',run),a=await f.make('agent',run);
  await load(i,start,data,bundle);
  const before=await readStable(i);
  host=spawn(process.execPath,[path.join(runtime,'web/server.cjs'),'--app','civic311','--run',run,'--profile','sandbox','--state-dir',f.state,'--registry',f.staged.registry]);
  const url=await hostUrl(host);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,chromiumSandbox:!process.env.PALE_NO_SANDBOX,args:process.env.PALE_LOW_MEMORY?['--renderer-process-limit=1','--disable-gpu']:[]});
  let total=0,stayed=0;
  const viewports=base?[{width:390,height:844},{width:360,height:640}]:[{width:390,height:844},{width:360,height:640},{width:320,height:640},{width:414,height:896},{width:1280,height:900}];
  const only=process.env.PALE_PREVIEW_VIEWPORTS?.split(',').map(Number);
  for(const viewport of viewports.filter(v=>!only||only.includes(v.width))){
   const touch=viewport.width<600,context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));
    if(process.env.PALE_DEBUG_POINTER)await page.addInitScript(()=>{window.testPointerEvents=[];for(const name of ['pointerdown','touchstart','click'])document.addEventListener(name,e=>{const p=e.changedTouches?.[0]||e;window.testPointerEvents.push({name,detail:e.detail,x:p.clientX,y:p.clientY,at:e.timeStamp,route:document.querySelector('#app')?.dataset.route,target:e.target?.textContent?.trim().slice(0,80)});},{capture:true,passive:true});});
    const ready=route=>page.locator('#app[data-ready=true][data-route='+route+']').waitFor();
    const action=title=>page.getByRole('button',{name:title,exact:true});
    const press=pos=>touch?page.touchscreen.tap(pos.x,pos.y):page.mouse.click(pos.x,pos.y);
    const route=async hash=>{await page.goto(new URL('/#/'+hash,url).href);await ready(hash.split('?')[0]);};
    const targetAt=pos=>page.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return e?.closest('a,button,input')?.textContent?.trim()||null;},pos);
    async function preview(scroll,fraction){
     await route('watch?request='+caseId);
     await page.getByRole('checkbox',{name:'Agency closure'}).check();
     const b=action('Preview watch');
     if(scroll==='end'){
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      // Preserve the maximally scrolled page if its Preview control is still
      // visible; otherwise scroll only enough to expose the actual button.
      const rect=await b.boundingBox();
      if(rect.y<0||rect.y+rect.height>viewport.height)await b.scrollIntoViewIfNeeded();
     }else await b.scrollIntoViewIfNeeded();
     const rect=await b.boundingBox(),pos={x:Math.round(rect.x+rect.width*fraction),y:Math.round(rect.y+rect.height/2)};
     assert.equal(await targetAt(pos),'Preview watch');
     await press(pos);await ready('preview');
     return {pos,target:await targetAt(pos)};
    }
    await page.goto(url);await ready('lookup');
    const cases=[],controls=[];
    let delayedControl;
    for(const scroll of base?['end']:['natural','end']){
     for(const delay of [120,900,1500]){
      for(const fraction of [.25,.75]){
       const {pos,target}=await preview(scroll,fraction);
       await page.waitForTimeout(delay);
       await press(pos);await page.waitForTimeout(180);
       await page.locator("#app[data-ready=true]").waitFor();
       const current=await page.locator('#app').getAttribute('data-route');
       total++;if(current==='preview')stayed++;
       cases.push({scroll,delay,fraction,target,route:current});
       if(base||process.env.PALE_PROGRESS)console.log(JSON.stringify({viewport,trial:cases.at(-1)}));
       const nextRoutes={'Service Requests':'lookup','Service Request Status':'request','Look Up Service Requests':'lookup','Watches and activity':'activity','Help':'help'};
       if(nextRoutes[target])delayedControl={scroll,fraction,target,route:nextRoutes[target]};

       if(!base&&current!=='preview'){if(process.env.PALE_DEBUG_POINTER)console.error(JSON.stringify(await page.evaluate(()=>window.testPointerEvents)));assert.equal(current,'preview',JSON.stringify({viewport,scroll,delay,pos,target,current}));}
      }
     }
    }
    if(!base){
     // Immediate keyboard activation is unaffected (detail=0).
     await preview('end',.5);
     await action('Back to watch settings').focus();
     await page.keyboard.press('Enter');await ready('watch');
     controls.push('keyboard Back during guard');
     // A different pointer coordinate can navigate immediately, without
     // requiring the guard to expire or suppressing the whole page.
     const selected=await preview('end',.5);
     for(const [locator,expected] of [[page.locator('.trail').getByRole('link',{name:'Service Requests',exact:true}),'lookup'],[page.locator('.trail').getByRole('link',{name:'Service Request Status',exact:true}),'request'],[page.getByRole('button',{name:'Help',exact:true}),'help']]){
      const b=await locator.boundingBox(),p={x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};
      if(p.y>=0&&p.y<viewport.height&&Math.hypot(p.x-selected.pos.x,p.y-selected.pos.y)>=30){
       await press(p);await ready(expected);controls.push('different-coordinate pointer '+expected);break;
      }
     }
     assert.equal(controls.length,2);
     if(delayedControl){
      // Same coordinate must function again after the short finite guard.
      const current=await preview(delayedControl.scroll,delayedControl.fraction);
      assert.equal(current.target,delayedControl.target);
      await page.waitForTimeout(2800);await press(current.pos);await ready(delayedControl.route);
      controls.push('expired guard allows '+delayedControl.target);
     }
     // A fresh direct link cannot inherit a guard from a prior transition.
     await route('preview?request='+caseId+'&changes=resolved');
     await action('Discard preview').click();await ready('request');
     controls.push('fresh deep link discard');
    }
    assert.deepEqual(await readStable(i),before,'unexpected Core write');
    console.log(JSON.stringify({viewport,touch,chromium:browser.version(),cases,controls,errors}));
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
  assert.deepEqual(accept(await business(a,'list_watches')).items,[]);
  console.log(JSON.stringify({total,stayed,left:total-stayed,noWrites:true}));
 }finally{await browser?.close();host?.kill();await f.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
