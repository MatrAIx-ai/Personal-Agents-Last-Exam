'use strict';
// Build a separate development control. Change only Tessa's original M06 email.
const fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const root=path.resolve(__dirname,'..'), out=path.resolve(process.argv[2]);
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'kv-control-'));
const pkg=path.join(dir,'control');
try {
  fs.cpSync(root,pkg,{recursive:true});
  const task=path.join(pkg,require('../manifest.json').tasks[0].path);
  const file=path.join(task,'environment/workspace/mail/seed.json');
  const seed=JSON.parse(fs.readFileSync(file,'utf8'));
  seed.messages.find(x=>x.id==='M06').body='For the class report I promised only two independent repeat visits per adapter. Use an unmeasured warm-up for each. Conditions: warm. — Tessa';
  fs.writeFileSync(file,JSON.stringify(seed,null,2)+'\n');
  for(const args of [['manifest.cjs',pkg],['to-harbor.cjs',task,'--out',out]]) {
    cp.execFileSync(process.execPath,['scripts/lifepack/'+args[0],...args.slice(1)],{stdio:'inherit'});
  }
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
