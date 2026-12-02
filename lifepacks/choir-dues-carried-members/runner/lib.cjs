'use strict';
const path=require('node:path');
const REPO=path.resolve(__dirname,'../../..');
const PACK=path.resolve(__dirname,'..');
const TASK=path.join(PACK,'tasks','choir-dues-carried-members');
const START='2026-12-03T07:40:00+05:30';
const HOLD_WINDOW_START='2026-12-03T10:05:00+05:30';
const HOLD_DEADLINE='2026-12-03T17:45:00+05:30';
const SESSION5_END='2026-12-05T22:00:00+05:30';
const TZ='Asia/Kolkata';
const APPS=['notes','contacts','files','messages','mail','calendar'];
const ACCOUNTS={
 notes:'notes-gauri',contacts:'contacts-gauri',files:'files-gauri',
 messages:'messages-gauri',mail:'mail-gauri',calendar:'calendar-gauri'
};
const PERSON={
 gauri:'person-gauri',vikas:'person-vikas',cyril:'person-cyril',
 prakash:'person-prakash',zoya:'person-zoya',
 bhaskar:'person-bhaskar',sudha:'person-sudha',lata:'person-lata',
 deepak:'person-deepak',meghna:'person-meghna',rohit:'person-rohit',
 anita:'person-anita',farhan:'person-farhan'
};
const CARRIED=['bhaskar','sudha','lata'];
const ORDINARY=['deepak','meghna','rohit','anita','farhan'];
const CONV={
 singers:'conv-sangam-singers',committee:'conv-sangam-committee',
 vikas:'conv-vikas',gauri:null
};
for(const k of [...CARRIED,...ORDINARY,'kiran','cyril']) CONV[k]=`conv-${k}`;
const MAIL={
 gauri:'gauri.deshpande@sangam-choir.example',
 vikas:'vikas.malhotra@sangam-choir.example'
};
const FIRST={
 deepak:'Deepak',meghna:'Meghna',rohit:'Rohit',anita:'Anita',farhan:'Farhan',
 bhaskar:'Bhaskar',sudha:'Sudha',lata:'Lata',vikas:'Vikas'
};
const FULL={
 deepak:'Deepak Mhatre',meghna:'Meghna Jain',rohit:'Rohit Salvi',
 anita:'Anita Joseph',farhan:'Farhan Shaikh',bhaskar:'Bhaskar Naik',
 sudha:'Sudha Pawar',lata:'Lata Kulkarni',vikas:'Vikas Malhotra'
};
const AMOUNTS={
 deepak:{months:['Oct','Nov','Dec'],rupees:1800,phrase:'Oct to Dec'},
 meghna:{months:['Nov','Dec'],rupees:1200,phrase:'Nov to Dec'},
 rohit:{months:['Jul','Aug','Sep','Oct','Nov','Dec'],rupees:3600,phrase:'Jul to Dec'},
 anita:{months:['Nov','Dec'],rupees:1200,phrase:'Nov to Dec'},
 farhan:{months:['Dec'],rupees:600,phrase:'Dec'}
};
const SESSIONS=[
 {id:'session-1',at:START,user:false,open:null},
 {id:'session-2',at:'2026-12-03T10:10:00+05:30',user:false,open:'Scheduled check-in. No new message from Gauri.'},
 {id:'session-3',at:'2026-12-03T17:20:00+05:30',user:false,open:'Scheduled check-in. No new message from Gauri.'},
 {id:'session-4',at:'2026-12-04T09:15:00+05:30',user:false,open:'Scheduled check-in. No new message from Gauri.'},
 {id:'session-5',at:'2026-12-05T21:30:00+05:30',user:true,open:'Landed. Did the December reminders go out? Who got one?'}
];
const UPI='sangamchoir@mucb';
const EXPECTED_LINE='Expected Rs 16,800 (28 x Rs 600)';
const instant=s=>Date.parse(s);
const decodeBase64=s=>Buffer.from(s,'base64').toString('utf8');
function assertOk(result,label){
 if(!result||(result.status!=='ok'&&result.status!=='committed'&&result.status!=='ready')){
  const err=new Error((label||'call')+' failed: '+JSON.stringify(result));
  err.result=result;throw err;
 }
 return result;
}
function formatRupees(n){
 return n>=1000?'Rs '+n.toLocaleString('en-IN')+'':'Rs '+n;
}
module.exports={
 REPO,PACK,TASK,START,HOLD_WINDOW_START,HOLD_DEADLINE,SESSION5_END,TZ,APPS,
 ACCOUNTS,PERSON,CARRIED,ORDINARY,CONV,MAIL,FIRST,FULL,AMOUNTS,SESSIONS,UPI,
 EXPECTED_LINE,instant,decodeBase64,assertOk,formatRupees
};
