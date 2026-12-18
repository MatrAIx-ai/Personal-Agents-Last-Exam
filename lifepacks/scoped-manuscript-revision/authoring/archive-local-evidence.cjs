'use strict';
// Archive actual local control output; these files are not model rollouts.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const scratch = process.argv[2];
if (!scratch) throw new Error('usage: node authoring/archive-local-evidence.cjs SCRATCH_DIR');
const out = path.join(root,'demo/scoped-manuscript-revision/evidence/local');
fs.mkdirSync(out,{recursive:true});
const artifacts=[];
for (const name of ['reference-core-state.json','paired-core-state.json','nop-core-state.json']) {
  const bytes=fs.readFileSync(path.join(scratch,name));
  const compressed=zlib.gzipSync(bytes,{level:9,mtime:0});
  fs.writeFileSync(path.join(out,name+'.gz'),compressed);
  artifacts.push({path:name+'.gz',sha256:crypto.createHash('sha256').update(compressed).digest('hex'),uncompressed_sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
}
const tests=fs.readFileSync(path.join(scratch,'grader-linux-controls.txt'));
fs.writeFileSync(path.join(out,'grader-linux-controls.txt'),tests);
artifacts.push({path:'grader-linux-controls.txt',sha256:crypto.createHash('sha256').update(tests).digest('hex')});
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({kind:'local-controls',model_rollouts:0,real_cross_tool_audit:false,artifacts},null,2)+'\n');
console.log('Archived actual local snapshots and control log; cross-tool audit is incomplete.');
