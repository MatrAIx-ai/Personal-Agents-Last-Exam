'use strict';
const fs=require('node:fs'),p=require('node:path'),z=require('node:zlib'),c=require('node:crypto'),assert=require('node:assert/strict');
const R=__dirname,read=f=>JSON.parse(fs.readFileSync(f)),report=read(p.join(R,'REPLAY.json')),T=p.resolve(R,'../../../../tasks/tool-library-repair-clinic/tests');
const g=require(p.join(T,'test_outcomes.cjs')),old=require('./original-verifier/test_outcomes.cjs');
const grade=(m,s,dir)=>526===501?m.score(s):m.grade(s,read(p.join(dir,'rules.json')),read(p.join(dir,'rubrics.json')));
for(const r of report.rows){const bytes=z.gunzipSync(fs.readFileSync(p.join(R,r.input)));assert.equal(c.createHash('sha256').update(bytes).digest('hex'),r.state_sha256);const s=JSON.parse(bytes),a=grade(old,s,p.join(R,'original-verifier')),b=grade(g,s,T);assert.equal(a.score,r.old_score);assert.equal(a.pass,r.old_pass);assert.equal(b.score,r.current_score);assert.equal(b.pass,r.current_pass);assert.deepEqual(b.forbidden,r.current_forbidden);}
console.log('PASS: '+report.rows.length+' original hashes and uniform old/new regrades; no model calls');
