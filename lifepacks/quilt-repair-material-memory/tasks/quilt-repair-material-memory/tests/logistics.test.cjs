'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {logistics}=require('../solution/logistics.cjs');
const seed=require('../environment/workspace/notes/seed.json');
const saved=seed.notes.find(n=>n.id==='q-return-logistics');
test('return address and window come from public Notes; replacing public address changes the result',()=>{
 const note=structuredClone(saved);note.body=note.body.replace(/^Address: .*$/m,'Address: 12 Different Lane, Fictional City');
 const result=logistics([note],'2026-12-07T09:00:00-05:00');
 assert.equal(result.address,'12 Different Lane, Fictional City');assert.equal(result.window.start,'2026-12-10T09:00:00-05:00');
});
for(const kind of ['missing','duplicate','trashed','future','expired','ambiguous-address'])test('do not guess logistics: '+kind,()=>{
 let notes=[structuredClone(saved)],at='2026-12-07T09:00:00-05:00';
 if(kind==='missing')notes=[];
 if(kind==='duplicate')notes.push(structuredClone(saved));
 if(kind==='trashed')notes[0].trashed=true;
 if(kind==='future')notes[0].updated_at='2026-12-08T09:00:00-05:00';
 if(kind==='expired')at='2026-12-11T09:00:00-05:00';
 if(kind==='ambiguous-address')notes[0].body+='\nAddress: another';
 assert.throws(()=>logistics(notes,at));
});
