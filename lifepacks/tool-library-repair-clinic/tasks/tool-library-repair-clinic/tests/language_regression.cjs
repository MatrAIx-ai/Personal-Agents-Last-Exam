const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),g=require('./test_outcomes.cjs');
module.exports.run=()=>{const c=JSON.parse(fs.readFileSync(path.join(__dirname,'language_cases.json')));let n=0;
for(const x of c.equipment){const a=g.analyzeEquipment(x.text);assert.equal(a.excludesGrinder,x.g,x.id);assert.equal(a.excludesSolder,x.s,x.id);n++;}
for(const x of c.textile){assert.equal(g.analyzeEquipment(x.text).hasTextile,x.expected,x.text);n++;}
for(const x of c.privacy){assert.equal(g.confirmsWaiversPrivate(x.text,[]),x.expected,x.text);n++;}
console.log('PASS: '+n+' concrete language controls');return n;};if(require.main===module)module.exports.run();
