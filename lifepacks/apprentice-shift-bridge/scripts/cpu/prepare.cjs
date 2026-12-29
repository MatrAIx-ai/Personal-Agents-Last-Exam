'use strict';
// Opt in on a new copy of a generated task only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [source,destination]=process.argv.slice(2);
const input=path.resolve(source),out=path.resolve(destination);
assert(!fs.existsSync(out)&&!out.startsWith(input+path.sep));
const meta=JSON.parse(fs.readFileSync(path.join(input,'lifepack-build.json')));
assert.equal(meta.task_id,'apprentice-shift-bridge');
fs.cpSync(input,out,{recursive:true});
const file=p=>path.join(out,p);
function patch(p,a,b){
 const text=fs.readFileSync(file(p),'utf8');
 assert.equal(text.split(a).length,2,p);
 fs.writeFileSync(file(p),text.replace(a,b));
}
fs.mkdirSync(file('environment/judge-runtime'));
fs.copyFileSync(path.join(__dirname,'install.sh'),file('environment/judge-runtime/install.sh'));
fs.copyFileSync(path.join(__dirname,'cpu-judge.cjs'),file('tests/cpu-judge.cjs'));
patch('environment/Dockerfile','curl git sudo','curl git sudo libgomp1');
patch('environment/Dockerfile','COPY pale/ /opt/pale/','RUN --mount=type=bind,source=judge-runtime,target=/inputs bash /inputs/install.sh\nCOPY pale/ /opt/pale/');
patch('tests/test_outcomes.cjs',"require('./semantic-judge.cjs').judge(snapshot,config)","require('./cpu-judge.cjs').judge(snapshot,config)");
patch('tests/test_outcomes.cjs','const config=process.env.APPRENTICE_JUDGE_CONFIG?', "if(process.env.APPRENTICE_JUDGE_CONFIG)throw Error('CPU build does not use external configuration');\n      const config=process.env.APPRENTICE_JUDGE_CONFIG?");
