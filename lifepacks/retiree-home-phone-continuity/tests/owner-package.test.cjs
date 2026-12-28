'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {create,checksum}=require('../authoring/owner-package.cjs');
const manifest=require('../manifest.json');
test('evaluation package pins the owner-aware grader without extra oracle actions',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'owner-package-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const out=path.join(dir,'out');
  create(out);
  assert.throws(()=>create(out),assert.AssertionError);
  const bytes=fs.readFileSync(path.join(out,'manifest.json'));
  assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),checksum);
  const {files,package_version}=JSON.parse(bytes);
  assert.equal(package_version,'0.3.4');
  assert.equal(Object.keys(files).length,70);
  for(const [file,hash] of Object.entries(files)){
    assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(out,file))).digest('hex'),hash);
    if(!file.endsWith('/tests/offline.cjs')&&!file.endsWith('/task.toml'))assert.equal(hash,manifest.files[file]);
  }
});
