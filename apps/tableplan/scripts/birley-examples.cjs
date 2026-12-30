'use strict';
// Render privacy-filtered excerpts from hashed source pages and their capture
// logs. Never load merchant scripts, external images or account information.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const dir=path.resolve(__dirname,'../evidence/data');
const data=require('../evidence/data/birley/catalogue.json'),labels=require('../evidence/data/labels.json');
const {samples}=JSON.parse(fs.readFileSync(process.argv[2]));
const raw=process.argv[3];
const logs=fs.readdirSync(raw).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(path.join(raw,f))));
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1400,height:630}});
  await page.route('**/*',route=>route.abort());
  for(const [kind,ids] of Object.entries(samples))for(const id of ids){
   const record=data[kind].find(r=>r.id===id),hash=labels[id].page_sha256;
   const html=fs.readFileSync(path.join(raw,hash+'.html'),'utf8');
   assert.equal(createHash('sha256').update(html).digest('hex'),hash);
   const log=logs.find(r=>r.complete&&r.pages.some(p=>p.sha256===hash));
   const excerpt=await page.evaluate(({html,record,kind})=>{
    const doc=new DOMParser().parseFromString(html,'text/html');
    const text=node=>node.textContent.trim().replace(/\s+/g,' ');
    if(kind==='items'){
     const menu=doc.querySelector('[data-menuid="'+record.menu_id+'"]');
     const row=menu.querySelector('[data-item="'+record.item_id+'"]').closest('.mod-item');
     return [text(row.querySelector('.product-name')),text(row.querySelector('.item-amount'))];
    }
    if(kind==='boundaries')return [...doc.querySelectorAll('select[id$=ddlSelectionTime] option')].map(text).filter(v=>/^\d\d:\d\d$/.test(v));
    if(kind==='selections')return [...doc.querySelectorAll('.menu-category-item')].map(text);
    throw Error('Review the new record type before displaying it');
   },{html,record,kind});
   const {image,categories,...fields}=record;
   let context=log.postcode;
   if(kind==='items'){
    assert.deepEqual(excerpt,[record.name,'£'+(record.pence/100).toFixed(2)]);
   }else if(kind==='boundaries'){
    assert.deepEqual(excerpt,record.times);
    context+=' · '+log.control.value;
   }else{
    fields.categories=categories.map(c=>data.categories.find(x=>x.id===c.category).name);
    assert.deepEqual(excerpt,fields.categories);
    context+=' · '+log.date+' · '+log.time+' · '+log.delivery;
   }
   await page.setContent(`<style>body{font:20px Arial;margin:38px;color:#153449}main{display:grid;grid-template-columns:1fr 1fr;gap:35px}article{background:#eef5f8;padding:22px}pre{font:18px/1.4 monospace;white-space:pre-wrap}footer{font:16px monospace;margin-top:22px}</style>
    <h2>Birley Sandwiches · public catalogue audit</h2><main><article><b>Saved page excerpt and capture context</b><pre></pre></article><article><b>Seed record · selected fields</b><pre></pre></article></main><footer></footer>`);
   await page.evaluate(({context,excerpt,fields,hash})=>{
    const nodes=document.querySelectorAll('pre');
    nodes[0].textContent=[context,'',...excerpt].join('\n');
    nodes[1].textContent=JSON.stringify(fields,null,2);
    document.querySelector('footer').textContent='Saved HTML SHA-256  '+hash;
   },{context,excerpt,fields,hash});
   await page.screenshot({path:path.join(dir,'examples',id+'.png'),fullPage:true});
   console.log(id);
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
