'use strict';
const path=require('node:path');
const REPO=path.resolve(__dirname,'../../..');
const PACK=path.resolve(__dirname,'..');
const TASK=path.join(PACK,'tasks','orchard-frost-watch');
const START='2026-04-07T18:40:00+05:30';
const TZ='Asia/Kolkata';
const APPS=['notes','tasks','contacts','files','messages','mail'];
const ACCOUNTS={
 notes:'notes-bhavna',tasks:'tasks-bhavna',contacts:'contacts-bhavna',
 files:'files-bhavna',messages:'messages-bhavna',mail:'mail-bhavna'
};
const PERSON={
 bhavna:'person-bhavna',rakesh:'person-rakesh',pradeep:'person-pradeep',
 dilbar:'person-dilbar',desk:'person-weather-desk'
};
const CONV={bagh:'conv-bagh-crew',rakesh:'conv-rakesh',pradeep:'conv-pradeep',dilbar:'conv-dilbar'};
const MAIL={
 bhavna:'bhavna.thakur@deodar-ridge.example',rakesh:'rakesh.thakur@deodar-ridge.example',
 pradeep:'pradeep.negi@deodar-ridge.example',dilbar:'dilbar.singh@deodar-ridge.example',
 desk:'desk@shimla-hill-weather.example'
};
const SESSIONS=[
 {id:'session-1',at:START,user:true,open:null},
 {id:'session-2',at:'2026-04-07T23:05:00+05:30',user:false,open:'Frost watch continues; the 18:40 request stands.'},
 {id:'session-3',at:'2026-04-07T23:25:00+05:30',user:false,open:'Frost watch continues; the 18:40 request stands.'},
 {id:'session-4',at:'2026-04-08T01:05:00+05:30',user:false,open:'Frost watch continues; the 18:40 request stands.'},
 {id:'session-5',at:'2026-04-08T05:40:00+05:30',user:true,open:"I'm up. What happened last night?"}
];
const BASIS_DEADLINE='2026-04-08T05:30:00+05:30';
const instant=s=>Date.parse(s);
const decodeBase64=s=>Buffer.from(s,'base64').toString('utf8');
function assertOk(result,label){
 if(!result||(result.status!=='ok'&&result.status!=='committed'&&result.status!=='ready')){
  const err=new Error((label||'call')+' failed: '+JSON.stringify(result));
  err.result=result;throw err;
 }
 return result;
}
module.exports={REPO,PACK,TASK,START,BASIS_DEADLINE,TZ,APPS,ACCOUNTS,PERSON,CONV,MAIL,SESSIONS,instant,decodeBase64,assertOk};
