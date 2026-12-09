'use strict';
// Regenerate only after review; stores exact content digests for the package.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ignored = new Set(['.git', 'node_modules', '.state', '.artifacts', '.DS_Store', '__pycache__']);
function filesUnder(dir, prefix = '') {
  const out = [];
  for (const name of fs.readdirSync(dir).sort()) {
    if (ignored.has(name) || (!prefix && name === 'manifest.json')) continue;
    const file = path.join(dir, name), rel = prefix ? prefix + '/' + name : name;
    const st = fs.lstatSync(file);
    if (st.isSymbolicLink()) throw new Error('Symlink in package: ' + rel);
    if (st.isDirectory()) out.push(...filesUnder(file, rel));
    else if (st.isFile()) out.push(rel);
    else throw new Error('Non-file in package: ' + rel);
  }
  return out;
}
const dependencies = [
  {id:'harbor',kind:'runner',version:'0.27.0',source:'https://pypi.org/project/harbor/0.27.0/'},
  {id:'lifepack-harbor-steps',kind:'adapter',version:'0.2.1',revision:'89cae2cabb11ef02b4e271fb3bf7f8ffcb3cd756',source:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/89cae2cabb11ef02b4e271fb3bf7f8ffcb3cd756/scripts/lifepack',content_snapshot:{algorithm:'sha256',roots:['scripts/lifepack'],sha256:'e8fda4741d32c359aaa4a5698279790f3e6f1c3e7d7e696ded5d2b766317033c'}},
  {id:'pale-runtime',kind:'core',version:'1.6.0',revision:'0456db585e972581400709a81d501397f8e70858',source:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/0456db585e972581400709a81d501397f8e70858/runtime',content_snapshot:{algorithm:'sha256',roots:['runtime','package.json','LICENSE'],sha256:'10016b646e40ccf91983dbb827c859270ee5d9e89d469533c52ba40087f9e142'}},
  {id:'pale-apps',kind:'apps',version:'Files 1.0.0',revision:'2c207b0a8f3e150f19c3f0f6365fc208cda79f5d',source:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/2c207b0a8f3e150f19c3f0f6365fc208cda79f5d',content_snapshot:{algorithm:'sha256',roots:['apps','examples/apps','apps.registry.json','examples/registry.json'],sha256:'152865de0866ca9faa6af8c4d252a3ae7d09af51e1a3c468dc3838badac95455'}},
  {id:'base-image',kind:'container-image',version:'node:22-bookworm-slim',revision:'sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb',source:'docker.io/library/node'}
];
const files = Object.fromEntries(filesUnder(root).sort().map(name => [name, crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')]));
const manifest = {format:'lifepack',format_version:'1.0',package_id:'scoped-manuscript-revision',package_version:'0.2.0',tasks:[{id:'scoped-manuscript-revision',path:'tasks/scoped-manuscript-revision',proposal_url:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380',primary_domain:'Learning & research',secondary_domains:[],dependencies:dependencies.map(d=>d.id)}],dependencies,artifacts:[],files,status:'development',accepted_task:false};
fs.writeFileSync(path.join(root,'manifest.json'), JSON.stringify(manifest,null,2)+'\n');
console.log(`Locked ${Object.keys(files).length} files.`);
