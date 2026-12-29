'use strict';
// Experimental F2-only prompt revision. Preserve the original CPU controls.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=fs.readFileSync(path.join(__dirname,'cpu-judge.cjs'),'utf8');
const anchor='Cite one message ID, give a short reason and classify its actual content.';
assert.equal(base.split(anchor).length,2);
const revised=base.replace(anchor,'Cite one message ID. In your reason identify the words that reveal a learning activity or its provider. If there is no such evidence, say so. A personal obligation, a conflict or withholding details alone tells you nothing about education and belongs under other_nontraining.');
if(require.main===module){
 const [src,dst]=process.argv.slice(2).map(p=>path.resolve(p));
 const file='tests/cpu-judge.cjs';
 assert.equal(fs.readFileSync(path.join(src,file),'utf8'),base);
 assert(!fs.existsSync(dst));
 fs.cpSync(src,dst,{recursive:true,errorOnExist:true,force:false});
 fs.writeFileSync(path.join(dst,file),revised);
}
module.exports={revised};
