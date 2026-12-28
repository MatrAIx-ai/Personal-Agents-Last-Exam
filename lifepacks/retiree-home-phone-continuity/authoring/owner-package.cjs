'use strict';
// Materialize a separate, reproducible evaluation input before Harbor conversion.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {grounded}=require('./access-revision.cjs');
const root=path.resolve(__dirname,'..');
const original=require('../manifest.json');
function create(destination){
  const out=path.resolve(destination);
  assert(!fs.existsSync(out)&&!out.startsWith(root+path.sep));
  assert.equal(original.package_version,'0.3.3');
  const prefix='tasks/'+original.package_id+'/';
  const files={};
  fs.mkdirSync(out);
  for(const [file,digest] of Object.entries(original.files)){
    if(!file.startsWith(prefix))continue;
    let data=fs.readFileSync(path.join(root,file));
    const hash=()=>createHash('sha256').update(data).digest('hex');
    assert.equal(hash(),digest,file);
    if(file===prefix+'tests/offline.cjs')data=Buffer.from(grounded);
    if(file===prefix+'task.toml'){
      const text=data.toString();
      assert.equal(text.split('version = "0.3.3"').length,2);
      data=Buffer.from(text.replace('version = "0.3.3"','version = "0.3.4"'));
    }
    files[file]=hash();
    const target=path.join(out,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,data,{flag:'wx',mode:fs.statSync(path.join(root,file)).mode&0o777});
  }
  assert.equal(Object.keys(files).length,70);
  assert.deepEqual(Object.keys(files).filter(k=>files[k]!==original.files[k]).sort(),
    [prefix+'task.toml',prefix+'tests/offline.cjs']);
  const manifest={...original,package_version:'0.3.4',files};
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
}
if(require.main===module)create(process.argv[2]);

const checksum='e6a13ef3799b0deebad1080fb1420f2dc30aa705155f6230a1a112be92fc3c47';
let prepared;
function grader(file='offline.cjs'){
  if(prepared)return require(path.join(prepared,file));
  const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'phone-owner-'));
  process.once('exit',()=>fs.rmSync(temp,{recursive:true,force:true}));
  const pkg=path.join(temp,'package');
  create(pkg);
  const bytes=fs.readFileSync(path.join(pkg,'manifest.json'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),checksum);
  prepared=path.join(pkg,'tasks',original.package_id,'tests');
  return require(path.join(prepared,file));
}
module.exports={create,checksum,grader};
