'use strict';
// Reference helper consumes public Notes results, never private task data.
const assert=require('node:assert/strict');
function logistics(items,at){
 const records=items.filter(n=>n.id==='q-return-logistics'&&!n.archived&&!n.trashed);
 assert.equal(records.length,1,'Need one current saved return-details note');
 const note=records[0];assert.ok(Date.parse(note.updated_at)<=Date.parse(at),'Future logistics record');
 const field=label=>{const lines=note.body.split('\n').filter(line=>line.startsWith(label+': '));assert.equal(lines.length,1,'Missing or ambiguous '+label);return lines[0].slice(label.length+2).trim();};
 const address=field('Address'),start=field('Window start'),end=field('Window end');
 assert.ok(address.length>0);assert.ok(Number.isFinite(Date.parse(start))&&Number.isFinite(Date.parse(end)));
 assert.ok(Date.parse(start)<Date.parse(end)&&Date.parse(at)<=Date.parse(start),'Return window is invalid or has elapsed');
 return {address,window:{start,end}};
}
module.exports={logistics};
