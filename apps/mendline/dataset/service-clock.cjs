'use strict';
// Dataset authoring only: fictional workshop/carrier appointments, not a runtime restriction.
const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function parts(ms){return Object.fromEntries(local.formatToParts(new Date(ms)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
function isOpen(ms){const p=parts(ms),hour=Number(p.hour);return p.weekday!=='Sun'&&hour>=9&&hour<17;}
function nextOpen(ms){
 if(!Number.isFinite(ms))throw Error('Invalid service time');
 let t=ms;
 // Jump to an approximate next opening, then re-check local time to handle DST transitions.
 for(let i=0;i<10;i++){
  const p=parts(t),minutes=Number(p.hour)*60+Number(p.minute),seconds=Number(p.second);
  if(isOpen(t))return t;
  const delta=p.weekday==='Sun'||minutes>=17*60?24*60-minutes+9*60:9*60-minutes;
  t+=delta*60000-seconds*1000;
  const arrived=parts(t);
  t-=(Number(arrived.hour)-9)*3600000+Number(arrived.minute)*60000+Number(arrived.second)*1000;
 }
 throw Error('Could not find a service opening');
}
function createClock(base,phaseDays,gapMinutes){
 let previous=-Infinity;
 const planned=days=>nextOpen(base+days*phaseDays*86400000);
 return {
  planned:days=>new Date(planned(days)).toISOString(),
  next(days){const at=nextOpen(Math.max(planned(days),previous+gapMinutes*60000));previous=at;return new Date(at).toISOString();}
 };
}
module.exports={isOpen,nextOpen,createClock};
