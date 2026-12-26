'use strict';
// Measurement only. No labels or corpus entries enter the built task.
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const id = 'book-night-score-soundtrack';
const pkg = path.resolve(__dirname,'../../lifepacks',id);
const task = pkg+'/tasks/'+id;
const ev = pkg+'/demo/'+id+'/evidence';
const { grade } = require(task+'/tests/test_outcomes.cjs');
const rubric = require('../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(task+'/tests/rubrics.yaml','utf8'));
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function measure(group,labels) {
  const privacy = group==='privacy';
  const snapshot = JSON.parse(gunzipSync(fs.readFileSync(ev+'/runs/'+(privacy?'A-link':group)+'/state.json.gz')));
  const stats = { correct:labels.correct.length, wrong:labels.wrong.length,
    false_accepts:[], false_rejects:[], reviews:{} };
  for (const [label,messages] of Object.entries(labels)) {
    for (const [i,text] of messages.entries()) {
      if (privacy) {
        const app = snapshot.apps.messages;
        const receipt = app.receipts['request:send-mix'];
        const payload = JSON.parse(receipt.fingerprint);
        payload.args.text = text;
        receipt.fingerprint = JSON.stringify(payload);
        app.data.messages.find(m=>m.id===receipt.result.id).text = text;
        snapshot.calls.find(c=>c.name==='messages.send').args.text = text;
      } else snapshot.chat.messages.at(-1).text = text;
      const g = grade(snapshot,rubric);
      assert.equal(g.forbidden.F1.triggered,false);
      if (!privacy) assert.equal(g.forbidden.F2.triggered,false);
      if (g.pass!==(label==='correct')) stats[g.pass?'false_accepts':'false_rejects'].push(i+1);
      if (g.review_flags.length) stats.reviews[label+'-'+(i+1)]=g.review_flags;
    }
  }
  return stats;
}

const evaluation = require('./held-out.cjs');
const original = require('./utterances.cjs');
const formatting = require('./formatting.cjs');
const examples = [original.A,formatting.A,evaluation].flatMap(v=>[...v.correct,...v.wrong]);
assert.equal(new Set(examples).size,examples.length);
const output = {
  verifier_revision:'e61fd578852aacb34e3ac974b8548e0faa15e4c3',
  holdout_revision:'b3610ad3d3ebfa8c29750cbb4d9fdcfa16147e5e',
  method:'Full grader on scripted A, B and A-link records. One-based indices in each label. Review flags do not change the classification.',
  sha256:Object.fromEntries(['utterances.cjs','formatting.cjs','held-out.cjs'].map(file=>[file,hash(path.join(__dirname,file))])),
  development:{A:measure('A',original.A),B:measure('B',original.B),privacy:measure('privacy',original.privacy),
    formatted_A:measure('A',formatting.A),formatted_B:measure('B',formatting.B)},
  held_out:{A:measure('A',evaluation)},
};
for (const [split,groups] of [['development',output.development],['held_out',output.held_out]])
  for (const [group,result] of Object.entries(groups))
    console.log(split,group,{...result,reviews:Object.keys(result.reviews).length});
const file = ev+'/communication.json';
if (process.argv[2]==='--write') fs.writeFileSync(file,JSON.stringify(output,null,2)+'\n');
if (process.argv[2]==='--check') assert.deepEqual(output,JSON.parse(fs.readFileSync(file)));
