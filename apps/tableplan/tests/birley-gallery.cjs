'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const dir=path.resolve(__dirname,'../evidence/layout/birley');
const {shots,captures}=require('../evidence/layout/birley/flow.json');

(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(dir,'compare.html')).href);
  for(const [width,height] of [[1280,900],[390,844]]){
   await page.setViewportSize({width,height});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Gallery overflow at '+width);
   assert(await page.evaluate(desktop=>[...document.querySelectorAll('article div')].every(pair=>{
    const [a,b]=[...pair.children].map(link=>link.getBoundingClientRect());
    return desktop?a.top===b.top&&a.right<=b.left:a.left===b.left&&a.bottom<=b.top;
   }),width===1280),'Template layout at '+width);
  }
  const rows=await page.evaluate(async mobileMenu=>{
   for(const a of document.links){
    if(a.hash&&!document.getElementById(a.hash.slice(1)))throw Error(a.href);
   }
   const result=[];
   for(const section of document.querySelectorAll('section,article')){
    const files={};
    for(const a of section.querySelectorAll('a:not([href^="#"])')){
     const shown=a.querySelector('img');
     if(shown&&shown.src!==a.href)throw Error(a.href);
     const img=shown||new Image();
     if(!shown)img.src=a.href;
     img.loading="eager";
     if(!img.complete)await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error(a.href));});
     if(!img.naturalWidth)throw Error(a.href);
     if(a.getAttribute('href')==='app-batch-mobile.jpg'){
      // This expanded list has product labels throughout, including below the fold.
      const canvas=document.createElement('canvas');
      canvas.width=img.naturalWidth;
      canvas.height=img.naturalHeight;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const local=new Image();
      local.src=mobileMenu;
      await local.decode();
      ctx.drawImage(local,0,0);
      for(let y=0;y+300<=canvas.height;y+=150){
       const pixels=ctx.getImageData(0,y,canvas.width,300).data;
       if(!pixels.some((v,i)=>i%4===0&&v<125))throw Error('Blank mobile menu at '+y+' px');
      }
     }
     files[a.getAttribute('href')]=[img.naturalWidth,img.naturalHeight];
    }
    if(section.matches('article')&&!section.textContent.includes('Spoonfed demo template · not Birley'))throw Error(section.id);
    result.push({id:section.id,files});
   }
   return result;
  },'data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,'app-batch-mobile.jpg'),'base64'));
  assert.deepEqual(errors,[]);
  assert.equal(new Set(shots).size,51);
  const templates=rows.splice(shots.length);
  const expected={orders:'orders',order:'detail',change:'amendment',cancel:'cancellation'};
  assert.deepEqual(templates.map(r=>r.id),Object.keys(expected).map(id=>'template-'+id));
  for(const {id,files} of templates){
   const state=id.slice('template-'.length);
   const original='../spoonfed/reference-'+expected[state]+'.png',app='app-'+state+'.jpg';
   assert.deepEqual(Object.keys(files),[original,app]);
   assert.equal(files[original][0],1280);
   assert.deepEqual(files[app],rows.find(r=>r.id===state).files[app]);
  }
  assert.deepEqual(rows.map(r=>r.id).sort(),[...shots].sort());
  const frames=rows.map(({id,files})=>{
   const {width,height,scope}=captures[id],viewport=[width,height];
   const localOnly=['checkout','quote','order','change','cancel','changed','cancelled'].includes(id);
   const ref='source-'+id+(['orders','filter'].includes(id)?'.png':'.jpg');
   const app=files['app-'+id+'.jpg'],source=files[ref]||null;
   assert.equal(!source,localOnly,id);
   const form=scope==='form';
   if(form)assert.deepEqual(files['dialog-'+id+'.jpg'],viewport,id);
   if(id==='empty-checkout')assert(files['source-checkout.png']);
   if(id==='quantity-error'){
    assert.equal(files['source-quantity-input.jpg'][0],width);
    assert.deepEqual(files['source-quantity-basket.jpg'],viewport);
   }
   const extras=Number(id==='empty-checkout')+(id==='quantity-error'?2:0);
   assert.equal(Object.keys(files).length,1+Number(!localOnly)+Number(form)+extras,id);
   for(const size of source?[source,app]:[app]){
    const overflow=size===source&&id==='empty-checkout-mobile';
    assert.equal(size[0],form?(width===390?328:538):overflow?405:width,id);
    if(scope==='viewport')assert.deepEqual(size,viewport,id);
   }
   const frame={id,scope,viewport,source,app};
   if(expected[id])frame.spoonfedDemo=templates.find(t=>t.id==='template-'+id).files['../spoonfed/reference-'+expected[id]+'.png'];
   return frame;
  });
  fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify(frames,null,2)+'\n');
  console.log('Verified',frames.length,'gallery states and',templates.length,'separate Spoonfed templates');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
