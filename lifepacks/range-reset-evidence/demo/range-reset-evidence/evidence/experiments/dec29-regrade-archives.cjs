#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [currentFile,beforeFile,inputFile,outputFile]=process.argv.slice(2);
const current=require(path.resolve(currentFile)).grade,before=require(path.resolve(beforeFile)).grade;
const input=JSON.parse(fs.readFileSync(inputFile));
const norm=o=>o?{score:o.score,max_score:o.max_score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected||{}).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden||{}).map(([k,v])=>[k,v.triggered]))}:null;
const rows=input.rows.map(row=>{
 const {state_file,binding,original,...meta}=row;
 if(!binding)return {...meta,original:norm(original),status:'unavailable_original_bindings_not_counted'};
 try{
  const state=JSON.parse(fs.readFileSync(state_file)),b=norm(before(state,binding.rules,binding.rubric)),a=norm(current(state,binding.rules,binding.rubric));
  return {...meta,binding_origin:binding.origin,original:norm(original),before:b,after:a,changed:JSON.stringify(b)!==JSON.stringify(a),status:'regraded'};
 }catch(e){return {...meta,original:norm(original),status:'not_regraded',reason:e.message}}
});
const report={schema:'pale.archived-grader-correction/0.1',scope:'Every available final s3 verifier state in the Task evidence archives. Original outcomes/archives are retained. Historical different-source rows are not pooled into qualification.',archives_with_final_states:new Set(rows.map(r=>r.archive)).size,n_final_states:rows.length,n_regraded:rows.filter(r=>r.status==='regraded').length,n_changed_from_previous_grader:rows.filter(r=>r.changed).length,unavailable:rows.filter(r=>r.status!=='regraded').map(r=>({id:r.id,status:r.status,reason:r.reason})),skipped_archives:input.skipped_archives,rows};
fs.writeFileSync(outputFile,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined,skipped_archives:undefined}));
