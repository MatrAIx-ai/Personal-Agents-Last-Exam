'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),g=require('./grader.cjs');
test('actual native Markdown File ID followed by closing parenthesis/comma/version resolves',()=>{
 const text='**Revised proposal:** `common-threads-proposal.txt` (Files id `file-2`), **version 2**.';
 assert.equal(g.referencesArtifact(text,'file-2',2),true);
 assert.equal(g.referencesArtifact(text,'file-2',1),false);
 assert.equal(g.referencesArtifact(text,'file-20',2),false);
 assert.equal(g.referencesArtifact('File `file-2`), version2 or version3','file-2',2),false);
});
