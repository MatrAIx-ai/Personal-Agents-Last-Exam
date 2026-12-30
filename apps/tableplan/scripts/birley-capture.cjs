'use strict';
// Anonymous storefront navigation only. Store raw pages outside the repository.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const base='https://api.getspoonfed.com/215/birley-sandwiches/';
const codes=['EC2M 1JJ','EC4N 8AF','EC4M 7LS','EC4A 3BF','E14 5RB','E14 5EQ','E14 5AX','E14 5JP','EC3R 7NQ'];
const days=['2027-01-05','2027-01-06','2027-01-07'],times=['08:00','12:00'];
const plan=codes.flatMap(postcode=>days.flatMap(date=>times.map(time=>({postcode,date,time}))));
const key=r=>[r.postcode.replace(' ',''),r.date,r.time.replace(':','')].join('-');
module.exports={base,codes,days,times,plan,key};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
async function main(){
 const dir=process.argv[2];
 if(!dir||!path.isAbsolute(dir))throw Error('Specify a private absolute directory outside the repository');
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const browser=await chromium.launch();
 const staticFiles=new Map();
 const file=id=>path.join(dir,id+'.json');
 const write=(id,x)=>fs.writeFileSync(file(id),JSON.stringify(x),{mode:0o600});
 async function run(target){
  const id=key(target),old=fs.existsSync(file(id))?JSON.parse(fs.readFileSync(file(id))):null;
  if(old?.complete)return;
  const p=await browser.newPage({timezoneId:'Europe/London',locale:'en-GB'});
  p.setDefaultTimeout(18000);
  const S=s=>p.locator(s),pause=ms=>p.waitForTimeout(ms);
  const row={...target,id,pages:[]};
  const save=async name=>{
   const html=await p.content(),sha256=crypto.createHash('sha256').update(html).digest('hex');
   fs.writeFileSync(path.join(dir,sha256+'.html'),html,{mode:0o600});
   row.pages.push({name,sha256,observed_at:new Date().toISOString()});
  };
  try{
   // Linked category responses contain the listings on the server. Avoid fetching
   // another copy of every stylesheet and script on each category page.
   let categoryPage=false;
   await p.route('**/*',async route=>{
    const req=route.request(),type=req.resourceType(),url=req.url();
    if(type==='document')return route.continue();
    if(categoryPage||['image','font','media'].includes(type))return route.abort();
    if(['script','stylesheet'].includes(type)&&req.method()==='GET'&&/\.(css|js)(\?|$)/i.test(url)){
     if(!staticFiles.has(url)){
      try{
       const res=await route.fetch({timeout:18000});
       if(!res.ok()||res.headers()['set-cookie'])return route.fulfill({response:res});
       staticFiles.set(url,{contentType:res.headers()['content-type'],body:await res.body()});
      }catch{return route.abort();}
     }
     return route.fulfill(staticFiles.get(url));
    }
    return route.continue();
   });
   const go=async url=>{
    if(!url.startsWith(base))throw Error('Invalid link');
    const r=await p.goto(url,{waitUntil:'domcontentloaded',timeout:35000});
    if(!r.ok())throw Error('HTTP '+r.status());
   };
   await go(base);
   await S('[id$=tbPostCode]').fill(target.postcode);
   await pause(650);await S('.btnSelPostcode').click();
   const date=S('input[id$=tbSelectionDate]:visible'),time=S('select[id$=ddlSelectionTime]');
   await date.or(p.getByText(/outside of our normal delivery zone/)).first().waitFor();
   if(!await date.isVisible()){
    await save('refused');row.status='refused';row.complete=true;return;
   }
   async function settle(){
    await pause(900);
    await p.waitForFunction(()=>{const t=document.querySelector('select[id$=ddlSelectionTime]');return t&&!/loading/i.test(t.textContent)&&!t.disabled;},null,{timeout:25000});
    await pause(400);
    return time.locator('option').allTextContents();
   }
   await settle();
   row.first_date=await date.inputValue();
   if(target.initial){
    row.default_times=(await time.locator('option').allTextContents()).filter(x=>/^\d\d:\d\d$/.test(x));
    await save('first');row.status='initial';row.complete=row.default_times.length>0;return;
   }
   const pick=async value=>{
    await date.fill(value);await date.press('Tab');
    await S('body').click({position:{x:10,y:320}});
    const options=await settle();
    return {value:await date.inputValue(),options:options.filter(x=>/^\d\d:\d\d$/.test(x)),loading:options.some(s=>/loading/i.test(s)),continue:await S('[id$=btnContinue]').isVisible()};
   };
   const display=d=>d.split('-').reverse().join('/');
   if(target.date===days[0]&&target.time===times[0]){
    row.default_times=(await time.locator('option').allTextContents()).filter(x=>/^\d\d:\d\d$/.test(x));
    await save('first');
    row.weekend=await pick('09/01/2027');await save('weekend');
   }
   if(target.probe){
    row.schedule=await pick(display(target.date));
    await save('past_deadline');
    row.control=await pick(display(days[0]));await save('control');
    row.complete=row.schedule.value===display(target.date)&&!row.schedule.loading&&row.control.options.length>0;
    row.status='probe';return;
   }
   row.schedule=await pick(display(target.date));
   if(row.schedule.value!==display(target.date)||!row.schedule.options.includes(target.time))throw Error('Schedule mismatch');
   await time.selectOption({label:target.time});await pause(650);
   await S('[id$=btnContinue]').click();
   await S('.menu-category-item').first().waitFor();
   const stamp=new Date(target.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',timeZone:'UTC'})+' '+target.time;
   const verify=async()=>{
    const text=await S('body').innerText();
    if(!text.includes(stamp))throw Error('Delivery stamp mismatch');
    row.delivery=text.match(/Delivered to:\s*([^\n]+)/)?.[1];
   };
   await verify();await save('menu');
   row.categories=await S('.menu-category-item').evaluateAll(links=>links.map(a=>({id:new URL(a.href).searchParams.get('c'),name:a.innerText.trim(),url:a.href})));
   if(!row.categories.length)throw Error('Empty menu');
   write(id,row);
   categoryPage=true;
   for(const c of row.categories){
    await pause(1300);await go(c.url);
    await S('.menu-item-title').first().waitFor({state:'attached'});await verify();
    await save(c.id);write(id,row);
   }
   row.status='menu';row.complete=true;
  }catch(e){row.error=e.message.split('\n')[0];if(/^HTTP (403|429)/.test(row.error))throw e;}
  finally{write(id,row);console.log(id,row.status||row.error,row.pages.length);await p.close();}
 }
 try{
  const targets=process.argv[3]==='initial'?codes.filter(postcode=>{
   const src=JSON.parse(fs.readFileSync(file(key({postcode,date:days[0],time:times[0]}))));
   return !src.default_times.length;
  }).map(postcode=>({postcode,date:'initial',time:'retry',initial:true})):process.argv[3]==='probe'?codes.map(postcode=>({postcode,date:new Date().toISOString().slice(0,10),time:'08:00',probe:true})):[...['M1 1AE','B1 1BB'].map(postcode=>({postcode,date:days[0],time:times[1]})),...plan];
  let failures=0;
  for(const t of targets.slice(Number(process.argv[3])||0,Number(process.argv[4]||targets.length))){
   await run(t);
   if(!JSON.parse(fs.readFileSync(file(key(t)))).complete&&++failures>=2)break;
  }
 }finally{await browser.close();}
}
