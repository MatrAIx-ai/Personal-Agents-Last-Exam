'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),generator=require('./generate-fixtures.cjs');
const root=path.resolve(__dirname,'..'),evaluation=require('../fixtures/evaluation.json'),expected=require('../contribution/dataset-coverage.json');
const actual=generator.coverage(evaluation);
if(process.argv.includes('--check')){
  assert.deepEqual(actual,expected);
  assert.equal(actual.errors.length,0);
  assert.equal(actual.gaps.length,0);
  assert.equal(actual.totals.earliest,'2025-01-01');
  assert.equal(actual.totals.latest,'2026-12-31');
  const source=fs.readFileSync(path.join(root,actual.source_file));
  assert.equal(require('node:crypto').createHash('sha256').update(source).digest('hex'),actual.source_sha256);
  console.log(`PASS: ${actual.totals.records_in_window} records on ${actual.totals.global_distinct_dates} distinct UTC dates cover all 24 months.`);
}else console.log(JSON.stringify(actual,null,2));
