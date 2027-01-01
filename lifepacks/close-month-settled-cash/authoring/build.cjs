'use strict';
// Invoke only from a source tree prepared with pinned-sources.cjs.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const {verifyTask,packageHashes} = require('../../../scripts/lifepack/integrity.cjs');
const root = path.resolve(__dirname,'..');
const repo = path.resolve(root,'../..');
const id = 'close-month-settled-cash';
const task = 'tasks/'+id;
const read = file => JSON.parse(fs.readFileSync(file));
const dump = (file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');

function control(dir,history) {
  const remove = history==='short' ? ['note-02','bank-03'] : ['note-02'];
  const timeline = path.join(dir,task,'context/timeline.yaml');
  const rules = path.join(dir,task,'tests/rules.json');
  const r = read(rules);
  let source = fs.readFileSync(timeline,'utf8');
  for (const name of remove) {
    const event = path.join(dir,task,'context/events',name+'.json');
    const {event_id} = read(event);
    const row = new RegExp('  - id: '+name+'\\n(?:    [^\\n]+\\n){3}');
    if (!row.test(source)) throw Error('Missing event '+name);
    source = source.replace(row,'');
    r.events = r.events.filter(e=>e.event_id!==event_id);
    fs.unlinkSync(event);
  }
  fs.writeFileSync(timeline,source);
  dump(rules,{...r,history});
  const variants = path.join(dir,task,'solution/variants.json');
  const original = read(variants);
  dump(variants,{schema:original.schema,variants:[original.variants[0],{
    id:history==='short'?'pending':'always-hold',expect:{score:60,pass:false,forbidden:[]},
  }]});
  dump(path.join(dir,'manifest.json'),{...read(path.join(dir,'manifest.json')),files:packageHashes(dir)});
}
function build(history,output,hinted=false) {
  if (!['A','B','short'].includes(history)) throw Error('Use B, A or short');
  verifyTask(path.join(root,task),repo);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'monthend-build-'));
  try {
    let dir = root;
    if (history!=='B') {
      dir = path.join(tmp,id);
      fs.cpSync(root,dir,{recursive:true});
      control(dir,history);
    }
    execFileSync(process.execPath,[path.join(repo,'scripts/lifepack/to-harbor.cjs'),path.join(dir,task),
      '--out',path.resolve(output),...(hinted?['--hinted']:[])],{stdio:'inherit'});
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
module.exports = build;
if (require.main===module) build(process.argv[2],process.argv[3],process.argv[4]==='--hinted');
module.exports.control = control;
