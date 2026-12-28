'use strict';
// Compare two actual builds; exclude only explicitly checked transport nonces.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// Large offline builds include a multi-gigabyte model. Keep a suffix so
// hint text split across reads is checked exactly like a contiguous string.
function inspect(file, needle) {
  assert(needle.length);
  const fd=fs.openSync(file,'r'), hash=crypto.createHash('sha256');
  try {
    const stat=fs.fstatSync(fd);
    assert(stat.isFile(),file);
    const buffer=Buffer.allocUnsafe(Math.min(stat.size,1024*1024)+needle.length);
    let carry=0, n, exposed=false;
    while((n=fs.readSync(fd,buffer,carry,buffer.length-needle.length,null))>0){
      hash.update(buffer.subarray(carry,carry+n));
      const window=buffer.subarray(0,carry+n);
      if(window.includes(needle))exposed=true;
      carry=Math.min(needle.length-1,window.length);
      window.copy(buffer,0,window.length-carry);
    }
    return {digest:hash.digest('hex'),exposed,mode:stat.mode&0o777};
  } finally {fs.closeSync(fd);}
}
function audit(normal, hinted) {
  const hint = fs.readFileSync(path.resolve(__dirname, '../tasks/apprentice-shift-bridge/tests/hints.md'), 'utf8').trim();
  const read = (root, file) => fs.readFileSync(path.join(root, file));
  const json = (root, file) => JSON.parse(read(root, file));
  const a = json(normal, 'lifepack-build.json'), b = json(hinted, 'lifepack-build.json');
  assert.equal(a.hinted, false); assert.equal(b.hinted, true);
  assert.deepEqual({ ...a, hinted: true }, b, 'Only the declared hint mode may differ in build metadata');
  assert.deepEqual(a.steps.map(s => s.id), ['s1','s2','s3','s4']);
  const special = new Set(['lifepack-build.json']), stages = [];
  for (const [i, s] of a.steps.entries()) {
    const instruction = `steps/${s.id}/instruction.md`, data = `steps/${s.id}/workdir/.pale-step.json`;
    const plain = read(normal, instruction).toString(), guided = read(hinted, instruction).toString();
    assert.ok(!plain.includes(hint), 'Normal prompt must not contain the hint');
    assert.equal(guided.split(hint).length - 1, 1, 'Exactly one hint per session');
    assert.equal(guided.replace('\n\n' + hint, ''), plain, 'No other prompt change');
    const left = json(normal, data), right = json(hinted, data);
    const { nonce: nonceA, ...payloadA } = left, { nonce: nonceB, ...payloadB } = right;
    assert.match(nonceA, /^[0-9a-f]{32}$/); assert.match(nonceB, /^[0-9a-f]{32}$/);
    assert.deepEqual(payloadA, payloadB, 'Events, openings and reply rules must match');
    for (const root of [normal, hinted]) {
      const marker = `environment/pale-task/private/steps/${String(i).padStart(2,'0')}-${sha(read(root, data))}`;
      assert.equal(read(root, marker).length, 0, 'Nonce payload must have its exact authorization marker'); special.add(marker);
    }
    special.add(instruction); special.add(data);
    stages.push({ id: s.id, normal_prompt_sha256: sha(Buffer.from(plain)), hinted_prompt_sha256: sha(Buffer.from(guided)), shared_event_payload_sha256: sha(Buffer.from(JSON.stringify(payloadA))) });
  }
  function files(root, dir = '') {
    return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => {
      assert.ok(!e.isSymbolicLink(), 'Build audit does not follow symlinks');
      const name = path.posix.join(dir, e.name); return e.isDirectory() ? files(root, name) : [name];
    }).sort();
  }
  const leftFiles = files(normal), rightFiles = files(hinted);
  const ordinaryA = leftFiles.filter(f => !special.has(f)), ordinaryB = rightFiles.filter(f => !special.has(f));
  assert.deepEqual(ordinaryA, ordinaryB);
  const shared = {}, needle=Buffer.from(hint);
  for(const [root,names] of [[normal,leftFiles],[hinted,rightFiles]]){
    for(const file of names){
      const row=inspect(path.join(root,file),needle);
      const expected=root===hinted&&a.steps.some(s=>file==='steps/'+s.id+'/instruction.md');
      assert.equal(row.exposed,expected,file);
      assert.notEqual(path.basename(file),'hints.md');
      if(!special.has(file)){
        if(root===normal)shared[file]=row.digest;
        else assert.equal(shared[file],row.digest,file);
      }
      if(root===hinted && leftFiles.includes(file)){
        assert.equal(fs.statSync(path.join(normal,file)).mode&0o777,row.mode,file);
      }
    }
  }
  const pins='environment/judge-runtime/install.sh';
  if(shared[pins]){
    const installer=fs.readFileSync(path.join(__dirname,'cpu/install.sh'));
    assert.equal(shared[pins],sha(installer));
    let included=0;
    for(const [,name,digest] of installer.toString().matchAll(/^fetch (\S+) \S+ ([a-f0-9]{64})$/gm)){
      const key='environment/judge-runtime/'+name;
      if(shared[key]){assert.equal(shared[key],digest,key);included++;}
    }
    assert(included===0||included===2,'Incomplete offline runtime');
  }
  return { passed: true, scope: 'Build equivalence and hint placement only; not model feasibility, difficulty or container isolation.', hint, stages, shared_file_count: ordinaryA.length, shared_files_sha256: shared, normal_build: a, hinted_build: b };
}
module.exports = { audit, inspect };
if (require.main === module) {
  assert.equal(process.argv.length, 4, 'Usage: node audit_modes.cjs NORMAL_BUILD HINTED_BUILD');
  console.log(JSON.stringify(audit(...process.argv.slice(2)), null, 2));
}
