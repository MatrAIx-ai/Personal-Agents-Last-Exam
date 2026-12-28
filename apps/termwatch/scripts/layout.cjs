'use strict';
// Regenerate the candidate measurements and report outside the checkout.
const {launch,seed,root} = require('./host.cjs');
const fs=require('node:fs');
const path=require('node:path');
const {execFile}=require('node:child_process');
const exec=require('node:util').promisify(execFile);
const assert=require('node:assert/strict');
async function run() {
  if (!process.argv[2]) throw Error('Pass a new output directory.');
  const dir=path.resolve(process.argv[2]);
  fs.mkdirSync(dir,{recursive:false});
  const skill=path.join(root,'../../skills/env/skills/gui-layout-compare/scripts');
  const py=process.env.PYTHON || 'python3';
  const reference=path.join(root,'evidence/layout/reference.json');
  const host=await launch('termwatch-layout');
  try {
    assert.equal((await host.load(seed())).status,'ready');
    const web=await host.web();
    const file=path.join(dir,'candidate.json');
    const response=await exec(py,[path.join(skill,'layout_facts.py'),file,'--width','1280','--height','900',
      '--settle-ms','1200','--browser','chromium','--shots',path.join(dir,'shots-app'),'--first',web.accessUrl,
      'changes='+web.url+'/#/changes','history='+web.url+'/#/history?id=Q90','diff='+web.url+'/#/diff?id=2567952526']);
    console.log(response.stdout);
    const measured=JSON.parse(fs.readFileSync(file));
    assert.equal(Object.keys(measured).length,3);
    for (const f of Object.values(measured)) {
      assert.ok(!f.measurement_error && f.shot && f.url.startsWith(web.url+'/#/'));
    }
    const result=await exec(py,[path.join(skill,'layout_compare.py'),reference,file,
      '--report',path.join(dir,'report'),'--title','Termwatch and Wikidata']);
    fs.writeFileSync(path.join(dir,'layout-compare.txt'),result.stdout);
    console.log(result.stdout);
  } finally {await host.close();}
}
run().catch(e=>{
  // Never print a launch command with a session token.
  console.error(e.stderr||e.stdout||e.message.replace(/#access=\S+/g,'#access=[redacted]'));
  process.exitCode=1;
});
