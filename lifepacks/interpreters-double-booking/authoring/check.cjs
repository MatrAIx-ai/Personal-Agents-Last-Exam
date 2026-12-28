'use strict';
const assert=require('node:assert/strict');
const {replay}=require('../tasks/interpreters-double-booking/tests/grade.cjs');
for(const mentor of [true,false]){
 const winners=[];
 for(const early of ['Priya',null]){
   for(const pick of ['Priya','Jo','Kai','Tess']){
     const x=replay(early,pick,mentor);
     assert.deepEqual(x.first.lost,early?['Beck']:[]);
     if(early)assert.ok(x.second.lost.includes('Beck'));
     if(!early)assert.deepEqual(x.second.lost,pick==='Priya'?['Beck']:pick==='Tess'?[]:['Izzy']);
     if(x.met)winners.push([early,pick]);
   }
 }
 assert.deepEqual(winners,mentor?[['Priya','Priya'],[null,'Priya']]:[[null,'Tess']]);
}
console.log('16 draw combinations passed, unique promise-dependent Sunday partner.');
