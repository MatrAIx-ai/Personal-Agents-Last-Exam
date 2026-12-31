'use strict';
// Errors, money and time-zone helpers. Times are ISO strings with an offset; stores own an IANA zone.
const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};
const copy=value=>structuredClone(value);
const ms=iso=>Date.parse(iso);
const HOUR=3600000,MINUTE=60000;
const formats=new Map();
function parts(at,tz){
  if(!formats.has(tz))formats.set(tz,new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',weekday:'short'}));
  return Object.fromEntries(formats.get(tz).formatToParts(new Date(at)).map(p=>[p.type,p.value]));
}
const offsetOf=(at,tz)=>{const p=parts(at,tz);return Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(at/1000)*1000;};
function iso(at,tz){
  const off=offsetOf(at,tz),sign=off<0?'-':'+',abs=Math.abs(off)/MINUTE,two=n=>String(n).padStart(2,'0');
  return new Date(at+off).toISOString().slice(0,19)+sign+two(Math.floor(abs/60))+':'+two(abs%60);
}
const localDate=(at,tz)=>{const p=parts(typeof at==='string'?ms(at):at,tz);return `${p.year}-${p.month}-${p.day}`;};
function zoned(date,time,tz){ // local wall time -> instant; two passes settle daylight-saving changes
  const wall=Date.parse(`${date}T${time.length===5?time+':00':time}Z`);let at=wall;
  for(let i=0;i<2;i++)at=wall-offsetOf(at,tz);
  return iso(at,tz);
}
const addDays=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const weekday=date=>new Date(date+'T00:00:00Z').getUTCDay();
const hours=(store,date)=>weekday(date)===0?store.hours.sunday:store.hours.monday_saturday;
const money=cents=>'$'+(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const clock=(at,tz)=>new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(at));
const day=date=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(new Date(date+'T12:00:00Z'));
module.exports={fail,copy,ms,HOUR,MINUTE,iso,localDate,zoned,addDays,hours,money,clock,day};
