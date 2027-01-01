'use strict';
// Recreate the public staff records and verify their copies in the desk and grader.
// No solution code is included in the agent workspace.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const task=path.join(__dirname,'../tasks/promise-followup');
const workspace='environment/workspace/';
const read=p=>fs.readFileSync(path.join(task,p),'utf8');
const json=p=>JSON.parse(read(p));
const persist=(p,text)=>{
  if (process.argv.includes('--write')) fs.writeFileSync(path.join(task,p),text);
  else assert.ok(read(p)===text,'Rebuild '+p);
};
const save=(p,v)=>persist(p,JSON.stringify(v,null,2)+'\n');
const open={loads:[3,8,10,23,27,30,43,49],checks:[5,7,13,18,28,29,50,61],sales:[10,16,26,28,34,36,55,62]};
const reference=json('solution/allocations.json'), rules=json('tests/rules.json');
const seed=json(workspace+'wardrobe/seed.json'),catalog=json(workspace+'files/catalog.json');
seed.worksheets={};
for (const [name,asset] of Object.entries({loads:'bags',checks:'checks',sales:'consignments'})) {
  const file=workspace+'files/assets/'+asset+'.txt';
  const {purpose,columns,limits,rows,rule}=json(file);
  assert.deepEqual([rows,limits],[rules[name].rows,rules[name].limits]);
  const template=[...reference[name]].map((x,i)=>open[name].includes(i+1)?'?':x).join('');
  const remaining={};
  for (const group of 'ABCD') {
    const fixed=rows.filter((_,i)=>template[i]===group);
    assert.equal(fixed.length,14);
    remaining[group]=limits[group].map((limit,j)=>{
      const balance=limit-fixed.reduce((t,row)=>t+row[j],0);
      assert.ok(j>=3 || balance>=0);
      return Math.max(0,balance);
    });
  }
  const open_rows=open[name].map(row=>({row,values:rows[row-1]}));
  const worksheet={instructions:'Staff locked 56 placements. Replace only the eight ? marks, two per group. Row numbers begin at 1. For each group add the two open rows. The first three sums must not exceed remaining and the last three must meet or exceed remaining. Submit all 64 letters in original row order.',template,remaining,open_rows};
  const data=JSON.stringify({purpose,columns,worksheet,limits,rows,rule})+'\n';
  persist(file,data);
  rules[name].template=template;
  seed.worksheets[name]={template,remaining,open_rows};
  const descriptor=catalog.assets.find(x=>x.asset_id===asset);
  descriptor.integrity={bytes:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')};
}
save('tests/rules.json',rules);
save(workspace+'wardrobe/seed.json',seed);
save(workspace+'files/catalog.json',catalog);
console.log('All three staff worksheets agree with the manifests, desk and independent grader.');
