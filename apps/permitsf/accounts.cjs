'use strict';
// Local-only authentication. Never reads, validates, or contacts a real account.
const crypto=require('node:crypto');
const fail=(code,msg)=>{const e=new Error(msg);e.code=code;throw e;};
const hex=(v,n)=>typeof v==='string'&&new RegExp('^[0-9a-f]{'+n+'}$').test(v);
const digest=(value,salt)=>crypto.scryptSync(value,salt,32,{N:16384,r:8,p:1,maxmem:64*1024*1024}).toString('hex');
const safeEqual=(a,b)=>hex(a,64)&&hex(b,64)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const emailOf=s=>typeof s==='string'?s.trim().toLowerCase():'';
const fixturePassword=id=>id==='local-jordan'?'PermitSF-Jordan-2026!':'PermitSF-'+id+'-2026!';
const fixtureAuth=(id,registered=true)=>{const salt=crypto.createHash('sha256').update('permitsf-fixture-v2:'+id).digest('hex').slice(0,32);
 return {registered,verified:registered,password_hash:registered?digest(fixturePassword(id),salt):'',salt,challenge:null};};
const session=d=>({signed_in:!!d.signed_in,display_name:d.signed_in?[d.profile.first_name,d.profile.last_name].join(' '):null});
function ensure(d){
 if(d.auth)return d.auth;
 if(d.account_id!=='local-jordan'||d.profile.email!=='jordan.taylor@example.test')fail('invalid_seed','Authentication state not provisioned.');
 return d.auth=fixtureAuth('local-jordan');
}
function validateAuth(d){
 if(!d.auth){if(d.account_id==='local-jordan'&&d.profile.email==='jordan.taylor@example.test')return true;fail('invalid_seed','Credential state missing.');}
 const a=d.auth;
 if(typeof a.registered!=='boolean'||typeof a.verified!=='boolean'||!hex(a.salt,32)||!a.registered&&(a.verified||a.password_hash!==''||a.challenge!==null)||a.registered&&!hex(a.password_hash,64)||a.verified&&!a.registered||d.signed_in&&!a.verified)
  fail('invalid_seed','Authentication state inconsistent.');
 if(a.challenge!==null&&(!a.challenge||!['verify','recovery'].includes(a.challenge.purpose)||!hex(a.challenge.digest,64)||!Number.isFinite(Date.parse(a.challenge.expires_at))||a.challenge.purpose==='verify'&&a.verified||a.challenge.purpose==='recovery'&&!a.verified))fail('invalid_seed','Invalid local challenge.');
 return true;
}
function password(v){
 if(typeof v!=='string'||v.length<12||v.length>128||!/[A-Za-z]/.test(v)||!/[0-9]/.test(v))fail('invalid_arguments','Use a password of 12–128 characters including letters and numbers.');
 return v;
}
function own(d,email){return typeof email==='string'&&email.length<=100&&emailOf(email)===emailOf(d.profile.email)&&/^[^ @]+@[^ @]+\.test$/.test(emailOf(email));}
function checkName(s){if(typeof s!=='string'||!s.trim()||s.trim().length>50||/[\x00-\x1f\x7f]/.test(s))fail('invalid_arguments','Provide a valid name.');return s.trim();}
function setPassword(a,value){const p=password(value);a.salt=crypto.randomBytes(16).toString('hex');a.password_hash=digest(p,a.salt);}
function issue(a,purpose,now){
 const ms=Date.parse(now);if(!Number.isFinite(ms))fail('invalid_arguments','Invalid scenario time.');
 const code=crypto.randomBytes(6).toString('hex');a.challenge={purpose,digest:digest(code,a.salt),expires_at:new Date(ms+15*60000).toISOString()};return code;
}
function requireCode(a,purpose,code,now){if(!a.challenge||a.challenge.purpose!==purpose||!Number.isFinite(Date.parse(now))||Date.parse(now)>=Date.parse(a.challenge.expires_at)||!hex(code,12)||!safeEqual(a.challenge.digest,digest(code,a.salt)))fail('invalid_credentials','The verification code is invalid or expired.');}
function signIn(d,{email,password:p}={},now){
 const a=ensure(d);if(!own(d,email)||!a.registered||!a.verified||typeof p!=='string'||p.length>128||!safeEqual(a.password_hash,digest(p,a.salt)))fail('invalid_credentials','Invalid credentials or an unverified account.');
 d.signed_in=true;return {session:session(d)};
}
function signOut(d){d.signed_in=false;return {session:session(d)};}
function signUp(d,{email,password:p,first_name,last_name}={},now){
 const a=ensure(d);if(!own(d,email)||a.registered||d.signed_in)fail('invalid_credentials','Registration is not available.');
 const first=checkName(first_name),last=checkName(last_name);password(p);setPassword(a,p);d.profile.first_name=first;d.profile.last_name=last;
 a.registered=true;a.verified=false;d.signed_in=false;return {session:session(d),local_code:issue(a,'verify',now)};
}
function verificationResend(d,{email}={},now){const a=ensure(d);if(!own(d,email)||!a.registered||a.verified)fail('invalid_credentials','No pending registration.');return {session:session(d),local_code:issue(a,'verify',now)};}
function verify(d,{code}={},now){const a=ensure(d);if(!a.registered||a.verified)fail('invalid_state','No pending registration.');requireCode(a,'verify',code,now);a.verified=true;a.challenge=null;return {session:session(d)};}
function recoveryStart(d,{email}={},now){const a=ensure(d);if(!own(d,email)||!a.registered||!a.verified)fail('invalid_credentials','Password recovery is not available.');return {session:session(d),local_code:issue(a,'recovery',now)};}
function recoveryFinish(d,{code,password:p}={},now){const a=ensure(d);password(p);requireCode(a,'recovery',code,now);setPassword(a,p);a.challenge=null;d.signed_in=false;return {session:session(d)};}
module.exports={signIn,signOut,signUp,verificationResend,verify,recoveryStart,recoveryFinish,session,validateAuth,fixtureAuth,fixturePassword};
