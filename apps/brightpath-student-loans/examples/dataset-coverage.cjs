'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{Client}=require('../../../runtime/client.cjs');
const root=path.resolve(__dirname,'../../..'),appRoot=path.resolve(__dirname,'..'),registry=path.join(root,'apps.registry.json');
async function run(){
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'brightpath-dataset-')),clients=[],runId='brightpath-dataset-example';
  try{
    const infra=new Client('brightpath-student-loans','infra',runId,stateDir,'brightpath-dataset-loader',{registry,initialProfile:'sandbox'});clients.push(infra);await infra.initialize();
    const before=await infra.call('env.snapshot'),bundle=structuredClone(before.snapshot.resources.bundle);
    bundle.dataset=require('../contribution/evaluation-dataset.json');
    const loaded=await infra.call('env.load_seed',{expected_version:before.version,request_id:'load-full-window',data:require('../fixtures/evaluation.json'),binding:require('../fixtures/evaluation-binding.json'),policies:before.snapshot.policies,bundle,virtual_now:'2026-12-31T23:59:59Z'});
    assert.equal(loaded.status,'ready');
    const agent=new Client('brightpath-student-loans','agent',runId,stateDir,'brightpath-dataset-reader',{registry});clients.push(agent);await agent.initialize();
    const history=await agent.call('brightpath-student-loans.loan.history.list',{}),application=await agent.call('brightpath-student-loans.repayment.application.get',{id:'application-eval-2025'}),report=require('../contribution/dataset-coverage.json');
    assert.equal(history.status,'ok');assert.ok(history.history.some(x=>x.at.startsWith('2025-01-')));assert.ok(history.history.some(x=>x.at.startsWith('2026-12-')));assert.equal(application.application.status,'approved');
    return {passed:true,run_id:runId,load_status:loaded.status,loaded_version:loaded.version,virtual_now:'2026-12-31T23:59:59Z',query:{tool:'brightpath-student-loans.loan.history.list',history_rows:history.history.length,earliest:history.history.at(-1).at,latest:history.history[0].at},representative_application:{id:application.application.id,status:application.application.status,submitted_at:application.application.submitted_snapshot.submitted_at,updated_at:application.application.updated_at},coverage:{source_sha256:report.source_sha256,records_in_window:report.totals.records_in_window,global_distinct_dates:report.totals.global_distinct_dates,months:Object.keys(report.monthly).length,gaps:report.gaps}};
  }finally{await Promise.allSettled(clients.map(x=>x.close()));fs.rmSync(stateDir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(report=>{console.log(JSON.stringify(report,null,2));console.log('PASS: full-window evaluation seed loaded and queried through real MCP.');}).catch(e=>{console.error(e);process.exitCode=1;});
