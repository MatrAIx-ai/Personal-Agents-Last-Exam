'use strict';
// Only verified factual metadata is mapped; descriptions and stock remain authored.
const assert=require('node:assert/strict');
const source=require('./indy-public-facts.json');
const ids=Array.from({length:44},(_,i)=>'I'+(i+1));
assert.deepEqual(Object.keys(source.rows),ids);
assert.equal(new Set(ids.map(id=>source.rows[id].record_url)).size,44);
const items=ids.map(id=>{
 const f=source.rows[id];
 assert.match(f.record_url,/^https:\/\/indypl-lot\.myturn\.com\/library\/inventory\/show\/\d+$/);
 assert.ok(f.name&&f.source_category&&f.description);
 return {id,name:f.name,description:f.description,category:f.source_category,tags:[f.source_category],
  storage_location:'Lending desk',
  ...(f.manufacturer?{brand:f.manufacturer}:{}),...(f.model?{specification:f.model}:{})};
});
const people=['Mei Lin','Arun Patel','Carmen Vega','Theo Martin','Jia Chen','Leah Tan','Ravi Shah','Nora Wong','Hao Wu','Mina Park','Joan Ho','Yun Shen','Tao Xu','Dina Liu','Yan Zhou','Alex Li','Lina Zhang','Sam Zheng','Sue Hu','Yi Fan'];
function label(n){return 'YL-'+(n<32?'24':'25')+'-'+String(121+(n*57)%197).padStart(3,'0');}
function copies(minimal){
 const out=minimal.map((x,i)=>({...x,accession:label(i+1)}));
 for(const item of items.slice(8)){
  const index=Number(item.id.slice(1));
  for(let i=0;i<1+(index%4===0||index%8===3?1:0);i++)out.push({id:'C'+(out.length+1),item_id:item.id,maintenance:index===28&&i===0,accession:label(out.length+1)});
 }
 return out;
}
module.exports={items,people,copies,label};
