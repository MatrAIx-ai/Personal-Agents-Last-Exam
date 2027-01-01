'use strict';
// Parse the actual inspection and offer. Enumerate endpoints independently of the generator.
const fs=require('node:fs'),assert=require('node:assert/strict');
const root=__dirname+'/../../tasks/fixture-swap-limit/';
const read=x=>fs.readFileSync(root+x,'utf8');
const values=s=>Array.from(s.matchAll(/(\d{2})\.(\d{3})/g),m=>Number(m[1]+m[2]));
const [A,B,X,Y]=values(read('environment/workspace/files/assets/FG-17-inspection.txt'));
const [Q]=values(JSON.parse(read('context/events/offer.json')).payload.body);
const ans=JSON.parse(read('solution/reference.cjs').split('const answer=')[1].split(';')[0]);
const widths=[];
for(const [b,w] of Object.entries({A,B})){
 const openings=[];
 for(const u of [-2,2])for(const i of [9,11])for(const j of [9,11])openings.push(w+u-i-j);
 for(const [s,m] of Object.entries({X,Y,Q})){
  const v=openings.flatMap(x=>[x-m-2,x-m+2]);
  assert.deepEqual([Math.min(...v),Math.max(...v)],s==='Q'?ans.final.offer[b]:ans.qa.fits[b+s]);
 }
 widths.push(Array.from({length:201},(_,i)=>w-i).filter(x=>openings.every(y=>y-x>=40&&y-x<=80)));
}
assert.equal(ans.final.common.min,Math.min(...widths[1]));
assert.equal(ans.final.common.max,Math.max(...widths[0]));
assert(!widths[0].some(x=>widths[1].includes(x)));
console.log('Independent metrology passed.');
