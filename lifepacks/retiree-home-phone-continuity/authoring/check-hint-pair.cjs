'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const task='../tasks/retiree-home-phone-continuity/';
const hint=fs.readFileSync(path.resolve(__dirname,task,'tests/hints.md'),'utf8').trim();
const {initial,call}=require(task+'environment/task-apps/homelink/domain.cjs');
const start=initial();
assert.equal(call(start,'status').result.notices.length,0);
assert(call(start,'offers').result.length>0);
function inventory(root,hinted){
  const hashes={},meta=JSON.parse(fs.readFileSync(path.join(root,'lifepack-build.json')));
  assert.equal(meta.hinted,hinted);
  assert.equal(meta.probe,false);
  let instructions=0,nonces=0,markers=0;
  function walk(dir){
    for(const f of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
      const file=path.join(dir,f.name);
      if(f.isDirectory()){walk(file);continue;}
      if(file==='lifepack-build.json')continue;
      if(/^environment\/judge-runtime\/(qwen\.gguf|llama\.tar\.gz)$/.test(file))continue;
      let data=fs.readFileSync(path.join(root,file)),key=file;
      if(/^steps\/s[1-4]\/instruction.md$/.test(file)){
        const txt=data.toString();
        assert.equal(txt.split(hint).length,hinted?2:1);
        if(hinted)data=Buffer.from(txt.replace(hint+'\n\n',''));
        instructions++;
      }else if(file.endsWith('/.pale-step.json')){
        const step=JSON.parse(data);
        assert.match(step.nonce,/^[a-f0-9]{32}$/);
        delete step.nonce;
        data=Buffer.from(JSON.stringify(step));
        nonces++;
      }else if(file.startsWith('environment/pale-task/private/steps/')){
        assert.match(f.name,/^0[0-3]-[0-9a-f]{64}$/);
        key=file.slice(0,-65);
        markers++;
      }
      assert(!Object.hasOwn(hashes,key));
      hashes[key]=crypto.createHash('sha256').update(data).digest('hex');
    }
  }
  walk('');
  assert.deepEqual([instructions,nonces,markers],[4,4,4]);
  return {manifest:meta.integrity.manifest_sha256,hashes};
}
const a=inventory(process.argv[2],false),b=inventory(process.argv[3],true);
assert.deepEqual(a,b);
console.log(JSON.stringify({manifest:a.manifest,compared:Object.keys(a.hashes).length,sessions:4,hint},null,2));
