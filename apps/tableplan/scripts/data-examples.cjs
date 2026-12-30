// Render checker-selected evidence from saved browser captures. No network.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const [raw,report]=process.argv.slice(2),out=path.resolve(__dirname,'../evidence/data/examples');
const read=p=>JSON.parse(fs.readFileSync(p));
const captures=require('../evidence/data/legacy-captures.json'),labels=require('../evidence/data/legacy-labels.json');
const seeds=require('../fixtures/legacy/history/manifest.json').seeds.map(s=>read(path.resolve(__dirname,'../fixtures/legacy/history',s.file)).data);
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage({viewport:{width:1200,height:850}});
 await page.route(/^https?:/,route=>route.abort());
 fs.mkdirSync(out,{recursive:true});
 for(const [kind,ids] of Object.entries(read(report).samples))for(const id of ids){
  const record=seeds.flatMap(s=>s.observations[kind]).find(x=>x.id===id);
  const file=Object.keys(captures).find(k=>captures[k].page_sha256===labels[id].page_sha256);
  // Only reviewed, account-free crops from the existing demo captures.
  const crop={'items-90':[36,782,576,58],'prices-8':[36,577,576,43]}[id];
  if(id==='prices-97'){
   console.warn('Merchant capture pending permission: '+id);
   continue;
  }
  if(!crop)throw Error('Review sample and source crop for '+id);
  const png=fs.readFileSync(path.join(raw,file+'.png')).toString('base64');
  const [x,y,width,height]=crop;
  const html=fs.readFileSync(path.join(raw,file+'.html'),'utf8');
  require('node:assert/strict').equal(require('node:crypto').createHash('sha256').update(html).digest('hex'),labels[id].page_sha256);
  const item=kind==='items'?record:seeds.flatMap(s=>s.observations.items).find(i=>i.id===record.subject);
  await page.setViewportSize({width:1200,height:580});
  await page.setContent('<style>body{font:18px system-ui;margin:28px;color:#172132}main{display:grid;grid-template-columns:640px 1fr;gap:22px}section{overflow:hidden;position:relative}img{position:absolute}pre{font:16px/1.5 monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#eef2f5;padding:16px}h2{font-size:20px}</style><main><div><h2>Browser capture · 13 Dec 2026 · cropped</h2><section><img src="data:image/png;base64,'+png+'"></section><h2>Saved DOM · item details</h2><pre></pre></div><div><h2>Loaded seed</h2><pre></pre></div></main>');
  await page.evaluate(({record,item,html,x,y,width,height,id})=>{
    const img=document.querySelector('img');
    Object.assign(img.parentNode.style,{width:width+'px',height:height+'px'});
    Object.assign(img.style,{left:-x+'px',top:-y+'px'});
    const doc=new DOMParser().parseFromString(html,'text/html');
    const row=[...doc.querySelectorAll('.mod-item')].find(e=>e.querySelector('.product-name').textContent.trim()===item.name);
    const [source,seed]=document.querySelectorAll('pre');
    const price=row.textContent.match(/£[0-9]+[.][0-9]{2}/)?.[0];
    if(record.gbp_pence&&price!=='£'+(record.gbp_pence/100).toFixed(2))throw Error('Price mismatch');
    source.textContent=item.name+(price?' · '+price:'');
    seed.textContent=JSON.stringify(record,null,2);
  },{record,item,html,x,y,width,height,id});
  await page.screenshot({path:path.join(out,id+'.png'),fullPage:true});
 }
 }finally{await browser.close();}
})();
