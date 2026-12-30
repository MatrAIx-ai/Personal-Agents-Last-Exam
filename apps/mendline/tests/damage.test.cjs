'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {dimensions}=require('../src/damage.cjs');
const {handleTool}=require('../src/domain.cjs');
for(const [kind,value] of [
  ['empty',''],['oversized','A'.repeat(16388)],
  ['not JPEG',Buffer.from('Text with a misleading file extension.').toString('base64')],
  ['truncated segment',Buffer.from('ffd8ffe000404142434445464748494a4b4c4d4effd9','hex').toString('base64')],
  ['missing frame',Buffer.from('ffd8ffda0008010100003f000000000000000000ffd9','hex').toString('base64')]
]){
  test('Damage photo rejects '+kind,()=>assert.throws(()=>dimensions(value),{code:'invalid_arguments'}));
}
test('Invalid photo cannot silently create a text-only request',()=>{
  const data=structuredClone(require('../fixtures/minimal.json'));
  assert.throws(()=>handleTool({virtual_now:'2026-12-03T14:00:00Z'},data,'mendline.intake.create',
    {item_id:'Q12',brief:'Check cuff',damage_photo:{base64:'invalid'}}),{code:'invalid_arguments'});
  assert.equal(data.jobs.length,0);
});
