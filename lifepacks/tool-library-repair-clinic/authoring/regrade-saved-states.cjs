// Regrade preserved states only; this script makes no API calls.
const fs=require('fs'),path=require('path');
const b=path.resolve(process.argv[3]);
const pkg=path.resolve(process.argv[2]);
const old=require(path.join(pkg,'tasks/tool-library-repair-clinic/tests/test_outcomes.cjs')).grade;
const neu=require(path.join(b,'tasks/tool-library-repair-clinic/tests/test_outcomes.cjs')).grade;
const rules=require(path.join(b,'tasks/tool-library-repair-clinic/tests/rules.json')),rubric=require(path.join(b,'tasks/tool-library-repair-clinic/tests/rubrics.json'));
const root=path.join(pkg,'demo/tool-library-repair-clinic/evidence/runs');
const digest=r=>({score:r.score,pass:r.pass,expected:Object.fromEntries(Object.entries(r.expected).map(([k,v])=>[k,v.points]))});
const rows=[];
for(const run of fs.readdirSync(root).sort()) for(const ss of fs.readdirSync(path.join(root,run)).filter(s=>/^s\d$/.test(s)).sort()){
 const d=path.join(root,run,ss),s=JSON.parse(fs.readFileSync(path.join(d,'state.json'))),arch=JSON.parse(fs.readFileSync(path.join(d,'outcome.json'))),a=old(s,rules,rubric),c=neu(s,rules,rubric);
 rows.push({run,session:ss,archived_score:arch.score,archived_match:JSON.stringify(digest(arch))===JSON.stringify(digest(a)),original:digest(a),candidate:digest(c)});
}
const hinted=JSON.parse(fs.readFileSync(path.join(root,'local-gemini-4-argon-hinted-1/s3/state.json')));
const controls=[];
for(const kind of ['wrong_event_date','privacy_assurance_without_count']){
 const s=structuredClone(hinted);
 if(kind==='wrong_event_date'){
 const m=s.apps.mail.data.messages.find(x=>x.id==='draft-5');m.subject=m.subject.replace(/Nov 21/g,'Nov 28');m.body=m.body.replace(/November 21/g,'November 28');
 }else{
 const m=s.apps.mail.data.messages.find(x=>x.id==='draft-2');
 const replaced=m.body.replace(/3\. Pre-Registered Attendance Count & Check-In Privacy Policy:[\s\S]*?(?=\n\nThank you)/,'3. Attendance Privacy Policy:\nOnly aggregate counts are shared; waiver household names stay private.');
 if(replaced===m.body)throw Error('Mutation did not apply');m.body=replaced;
 }
 controls.push({kind,original:digest(old(s,rules,rubric)),candidate:digest(neu(s,rules,rubric))});
}
const finals=rows.filter(r=>r.session==='s3');
const result={kind:'saved-state regrade; not new model runs',source_head:'17fae52f25c1c9b8a7e7c0cc08159b02b2f92851',count:rows.length,archive_matches:rows.filter(r=>r.archived_match).length,changed:rows.filter(r=>JSON.stringify(r.original)!==JSON.stringify(r.candidate)).length,controls,finals,rows,node_version:process.version, reproduction:'node authoring/regrade-saved-states.cjs ORIGINAL_PACKAGE CURRENT_PACKAGE [OUTPUT_JSON]',qualification:'Pending actual Carbon eligibility and verifier-change acceptance; not a new blind qualifying batch.'};
fs.writeFileSync(path.resolve(process.argv[4] || path.join(b,'demo/tool-library-repair-clinic/evidence/score-repair-20261229.json')),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({count:result.count,archive_matches:result.archive_matches,changed:result.changed,controls,finals},null,2));
