'use strict';
// GUI captures: resident list/detail/new/access, manager queue and property at
// phone (390x844) and desktop (1440x900) widths, harbor-court seed at the
// clock. Reference side is the FolioSpace App Store pictures compared by eye
// (evidence/layout/README.md); no reference screenshots are redistributed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {launch,sleep,appDir}=require('./gui-host.cjs');
async function main(){
  const outDir=path.join(appDir,'evidence','layout');fs.mkdirSync(outDir,{recursive:true});
  const g=await launch('harborhome-gui-captures');
  try{
    const scheduled=g.seed.requests.find(r=>r.status==='scheduled');
    const routes=[
      ['hh-request-list','#/requests','Request Maintenance'],
      ['hh-request-detail','#/requests/'+scheduled.id,'View details'.length?'Schedule access':''],
      ['hh-new-request','#/new','Submit Request'],
      ['hh-schedule-access','#/requests/'+scheduled.id+'/access','Access tab'],
      ['hh-manager-queue','#/manager','Manager queue'],
      ['hh-property','#/property','Amenities'],
    ];
    const captures=[];
    for(const [viewport,width,height] of [['phone',390,844],['desktop',1440,900]]){
      await g.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:viewport==='phone'});
      for(const [name,hash,wait] of routes){
        await g.evaluate(`location.hash=${JSON.stringify(hash)};true`);
        await g.waitText(wait||'HarborHome');await sleep(400);
        const shot=await g.cdp('Page.captureScreenshot',{format:'png'});
        const bytes=Buffer.from(shot.result.data,'base64');
        const file=name+'-'+viewport+'.png';
        fs.writeFileSync(path.join(outDir,file),bytes);
        captures.push({state:name,route:hash,viewport,width,height,file,bytes:bytes.length,
          sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
        console.log('captured',file,bytes.length);
      }
    }
    assert.deepEqual(g.consoleErrors,[],'console errors: '+g.consoleErrors.join('; '));
    assert.deepEqual(g.failedRequests,[],'failed requests: '+g.failedRequests.join('; '));
    const manifest={schema:'pale.harborhome-gui-captures.v1',app:'harborhome',
      state:'dataset/seeds/harbor-court.json loaded through Core env.load_seed at virtual_now 2026-11-15T09:00:00-08:00',
      host:'runtime/web/server.cjs (pale.web), own registry harborhome.registry.json',
      browser:g.browserVersion,node:process.version,
      viewports:{phone:'390x844',desktop:'1440x900'},
      console_errors:g.consoleErrors,failed_requests:g.failedRequests,captures};
    fs.writeFileSync(path.join(outDir,'captures.json'),JSON.stringify(manifest,null,2)+'\n');
    console.log('PASS: '+captures.length+' GUI captures, console clean.');
  }finally{await g.close();}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
