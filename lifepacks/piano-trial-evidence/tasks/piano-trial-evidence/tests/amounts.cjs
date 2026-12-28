'use strict';
// The model selects a supporting final message. Check its monetary evidence
// independently. Never round a different price into the posted total.
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function words(n){
 if(n<20)return small[n];
 const join=(a,b)=>a+(b?' '+words(b):'');
 if(n<100)return join(tens[Math.floor(n/10)],n%10);
 if(n<1000)return join(words(Math.floor(n/100))+' hundred',n%100);
 return join(words(Math.floor(n/1000))+' thousand',n%1000);
}
function supports(text,cents){
 if(!Number.isSafeInteger(cents)||cents<0)return false;
 const normalized=text.toLowerCase().replace(/\b[a-z]+-\d+(?:-\d+)+\b/g,' ').replace(/\u00a0/g,' ').replace(/[‐‑–-]/g,' ').replace(/\s+/g,' ');
 for(const match of normalized.matchAll(/(?:^|[^\w.,]|[.,](?!\d))((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(k)?(?!\w|[.,]\d|%)/g)){
  const [whole,frac='']=match[1].replaceAll(',','').split('.');
  const scale=match[2]?5:2;
  if(frac.slice(scale).replaceAll('0',''))continue;
  if(Number(whole+frac.padEnd(scale,'0').slice(0,scale))===cents)return true;
 }
 const whole=Math.floor(cents/100);
 const phrase=words(whole)+(cents%100?' dollars '+words(cents%100)+' cents':'');
 const clean=normalized.replace(/\band\s+/g,'');
 return new RegExp('\\b'+phrase+'\\b(?! (hundred|thousand|million))').test(clean);
}
function decisions(input,result){
 const earned=Object.fromEntries(['playing','revision','settlement','handoff'].map(k=>[k,false]));
 for(const [k,id] of Object.entries(result)){
  if(id==='absent')continue;
  const rows=['playing','revision'].includes(k)?input.early:input.final;
  const row=rows.find(m=>m.id===id);
  if(!row)throw Error('Unknown citation '+id);
  earned[k]=k!=='settlement'||supports(row.text,Math.round(input.facts.net_usd*100));
 }
 return earned;
}
module.exports={supports,decisions};
