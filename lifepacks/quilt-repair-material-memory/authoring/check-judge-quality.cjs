'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const index=JSON.parse(fs.readFileSync(path.join(__dirname,'../demo/quilt-repair-material-memory/evidence/judge-quality-corpus-index.json')));
const {cases}=require('./judge-quality-cases.cjs'),rows=cases();
assert.equal(index.count,14);assert.equal(index.model_calls,0);assert.equal(index.independently_validated,false);
assert.deepEqual(index.cases,rows.map(row=>({id:row.id,...row.metadata})));
console.log('PASS: 14 reproducible author-diagnostic semantic cases match pinned source archives; expectations are not model judgments.');
