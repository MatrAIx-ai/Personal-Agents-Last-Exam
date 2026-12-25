import {mount,el,metadata} from '/shared/client.js';

const T={
 members:'larkfield-health.members.list',grants:'larkfield-health.grants.list',plan:'larkfield-health.plan.get',
 claims:'larkfield-health.claims.list',claim:'larkfield-health.claims.get',pas:'larkfield-health.pa.list',pa:'larkfield-health.pa.get',
 appeals:'larkfield-health.appeals.list',appeal:'larkfield-health.appeals.get',
 expedite:'larkfield-health.pa.request_expedite',statement:'larkfield-health.appeals.add_statement'
};
const ICONS={
 home:['M3.5 11.5 12 4l8.5 7.5','M6 10v10h12V10','M10 20v-5.5h4V20'],plan:['M6 3.5h9l4 4v13H6z','M9 11h7M9 14.5h7M9 18h4'],
 claims:['M5.5 3.5v17l2.2-1.5 2.1 1.5 2.2-1.5 2.2 1.5 2.1-1.5 2.2 1.5v-17z','M9 8.5h6M9 12.5h6'],appeals:['M6 21V4','M6 4.5h12l-3 4 3 4H6'],
 menu:['M4 6.5h16M4 12h16M4 17.5h16'],pas:['M5 5h14v15H5z','M9 3.5h6v3H9z','M8.5 13l2.5 2.5 4.5-5'],right:['M9 5l7 7-7 7'],left:['M15 5l-7 7 7 7'],
 ok:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M8.3 12.3l2.6 2.6 4.8-5.3'],review:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M12 7.5V12l3 2'],
 wait:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M9.8 9.6a2.3 2.3 0 1 1 3.3 2.1c-.8.4-1.1.9-1.1 1.7','M12 16.4v.2'],no:['M12 4.5 21 19.5H3z','M12 10v4.5M12 16.9v.2'],
 mark:['M4 15c3-6 8-9 16-9-1 8-5 12-11 12H5z','M4 20c2-4 5-7 9-9'],refresh:['M19.5 12a7.5 7.5 0 1 1-2.2-5.3','M19.5 4.5v4h-4']
};
const TABS=['home','plan','menu'];
const TITLE={home:'Home',plan:'Plan & costs',claims:'Claims',appeals:'Appeals',menu:'Menu',pas:'Prior authorizations',household:'Family access',cards:'Member cards'};
const ONE={claims:'Claim',pas:'Prior authorization',appeals:'Appeal'};
const PARENT={claims:'home',appeals:'home',pas:'menu',household:'menu',cards:'home'};
const FLOW={
 grant:{preview:'larkfield-health.grants.change.preview',confirm:'larkfield-health.grants.change.confirm'},
 cob:{preview:'larkfield-health.coverage.cob.preview',confirm:'larkfield-health.coverage.cob.confirm'},
 info:{preview:'larkfield-health.claims.info.preview',confirm:'larkfield-health.claims.info.confirm'},
 file:{preview:'larkfield-health.appeals.file.preview',confirm:'larkfield-health.appeals.file.confirm'},
 withdraw:{preview:'larkfield-health.appeals.withdraw.preview',confirm:'larkfield-health.appeals.withdraw.confirm'}
};
const SELECTABLE=['claims','pas','appeals'],FILTERED=['home','claims','pas','appeals'];
const ROUTE={home:'home',plan:'plan',claims:'claims',appeals:'appeals',menu:'menu',pas:'prior-authorizations',household:'family-access',cards:'member-cards'};
const ROUTED=Object.fromEntries(Object.entries(ROUTE).map(([k,v])=>[v,k])),REF=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;
const READS={claims:T.claims,pas:T.pas,appeals:T.appeals,grants:T.grants,plans:T.plan};
const GET={claims:T.claim,pas:T.pa,appeals:T.appeal};
const ZONE='America/New_York',TEXT_MAX=2000;
const FRIENDLY={
 stale_version:'Larkfield changed since this page last read it, so nothing was changed. Check the refreshed details, then try again.',
 stale_preview:'The details behind this preview changed, so nothing was changed. Preview again.',
 not_authorized:'This account is not allowed to do that for this member, so nothing was changed.',
 not_found:'Larkfield no longer has that record, so nothing was changed.',
 invalid_state:'Larkfield cannot do that for this record in its current state, so nothing was changed. Check the details on the page.',
 info_not_requested:'The plan is no longer waiting for that answer, so nothing was changed.',
 expedite_not_allowed:'Larkfield does not allow an expedited review here, so nothing was changed.',
 duplicate_request:'Larkfield already has the same request open, so nothing new was sent.',
 not_appealable:'This decision cannot be appealed now: it is not a denial, or its appeal was already decided. Nothing was changed.',
 appeal_window_closed:'The time to appeal this decision has ended, so nothing was changed.',
 confirmation_required:'This change still needs its approval.',
 confirmation_invalid:'The approval for this preview has expired, was already used, or was not given by you, so nothing was changed. Approve the same code again outside this page, then press Refresh.',
 permission_denied:'This operation is not allowed for the current account and policy, so nothing was changed.',
 invalid_arguments:'Larkfield did not accept those details, so nothing was changed. Check the form and try again.',
 idempotency_conflict:'Larkfield had already used this request’s identifier for different details, so nothing was changed. Try again.',
 invalid_event:'Larkfield did not accept that update, so nothing was changed.',
 invalid_seed:'Larkfield’s records could not be loaded, so nothing was changed.',
 invalid_time:'Larkfield’s clock does not allow that now, so nothing was changed.',
 invalid_configuration:'Larkfield is not set up for that operation, so nothing was changed.',
 invalid_plugin_result:'Larkfield could not finish that operation, so nothing was changed.',
 unknown_tool:'Larkfield does not offer that operation, so nothing was sent.',
 not_permitted:'Larkfield’s current policy does not allow this operation, so nothing was sent. Press Refresh to see what you can do now.',
 not_checked:'Larkfield could not check this operation, so nothing was sent. Try it again.',
 session:'This page’s session is no longer valid, so nothing was sent. Open the access link printed by the Host again.',
 invalid_request:'The Host refused this request before it reached Larkfield, so nothing was sent.'
};
const HOST_REFUSED={'Business operation not permitted':'not_permitted','Invalid business request':'invalid_request','Invalid request token':'session','Access link required':'session','Open the access link printed by the Host':'session','Same-origin JSON required':'session','Origin not allowed':'session','Invalid Host':'session','Not found':'invalid_request','Request too large':'invalid_request'};
const NO_MEMBER='Larkfield knows no one with this sharing reference, so nothing was done. Check the reference.';
const S={version:null,epoch:null,members:[],grants:[],grantApprovals:[],plans:{},claims:[],pas:[],appeals:[],approvals:new Map(),
 sel:{claims:null,pas:null,appeals:null},member:'',wantMember:null,year:null,yearChosen:false,thisYear:null,flows:{},drafts:{},intents:{},pending:{},notes:{},
 unknown:null,error:null,flash:null,notices:[],applied:null,refreshFailed:false,refreshNetwork:false,refreshText:null,closed:new Set(),justSaved:false,busy:false,stale:false,wrote:false,loaded:false,focus:null,ready:null,trail:[],
 tools:null,listed:0,refusedAt:0,read:0,policy:0,losses:{},result:null,task:null,tab:{claims:'all',pas:'all',appeals:'all'},route:null,said:null,gap:new Set(),noSession:false,look:null,shown:null};
let loads=0,ticks=0,turn=0,cuts=0,UI=null;
const cut=()=>{turn++;cuts++;};
const has=name=>!!S.tools?.has(name);
const unsure=()=>S.refusedAt>S.listed;
const passed=at=>!unsure()&&S.listed>at&&S.read>at;
const locked=()=>S.busy||(!!S.task&&!passed(S.task.at));
const KEYS=new Map();
const K=(...parts)=>{const key=parts.map(String).join(':');KEYS.set(key,parts.map(String));return key;};

const nativeFetch=window.fetch.bind(window);
const seeSession=(r,b)=>{if(HOST_REFUSED[b?.error]==='session')S.noSession=true;else if(r.ok)S.noSession=false;};
const bodyOf=async r=>{try{return await r.clone().json();}catch(e){return null;}};
async function listTools(init){
 const asked=++ticks,r=await nativeFetch('/api/tools',init);
 const b=await bodyOf(r);seeSession(r,b);
 if(r.ok&&Array.isArray(b?.tools)&&asked>S.listed){S.listed=asked;useTools(new Set(b.tools.map(t=>t.name)));}
 return r;
}
window.fetch=async(url,init)=>{
 if(url==='/api/tools')return listTools(init);
 const r=await nativeFetch(url,init);
 if(url==='/session'&&r&&typeof r.clone==='function')seeSession(r,await bodyOf(r));
 if(url==='/api/call'&&r&&typeof r.clone==='function'){
  const b=await bodyOf(r);seeSession(r,b);
  if(r.status===403&&HOST_REFUSED[b?.error]==='not_permitted'){S.refusedAt=++ticks;await listTools().catch(()=>{});}
  if(b&&b.version)seeEpoch(b.version.epoch);
  if(b?.status==='permission_denied'&&!older(b.version))try{endTool(JSON.parse(init.body).name);}catch(e){}
  if(b?.status==='not_authorized')seeApplied(b.version);
  if(r.ok&&b&&b.status==='ok'&&b.version&&S.version&&b.version.epoch===S.epoch&&b.version.epoch>=S.version.epoch&&S.loaded&&UI&&!older(b.version))try{if(observe(init,b,b.version.epoch===S.version.epoch))rerender(UI);}catch(e){}
 }
 return r;
};
const cmpVersion=(a,b)=>a.epoch!==b.epoch?a.epoch-b.epoch:a.revision-b.revision;
const older=v=>!!S.applied&&!!v&&cmpVersion(v,S.applied)<0;
const seeApplied=v=>{if(v&&(!S.applied||cmpVersion(v,S.applied)>0))S.applied={epoch:v.epoch,revision:v.revision};};
const READ_NAMES=()=>[T.members,T.grants,T.claims,T.pas,T.appeals,T.claim,T.pa,T.appeal,T.plan];
function observe(init,b,sameRun){
 let req;try{req=JSON.parse(init?.body||'{}');}catch(e){return false;}
 const name=req.name,args=req.arguments||{},plain=!Object.keys(args).length;
 if(!READ_NAMES().includes(name))return false;
 seeApplied(b.version);
 if(name===T.members&&plain&&Array.isArray(b.members))return roster(b.members);
 if(name===T.grants&&plain&&Array.isArray(b.grants)){const gone=shrink('grants','grant_id',b.grants);if(!sameRun)return gone;const before=S.grantApprovals.length;S.grantApprovals=S.grantApprovals.filter(a=>b.approvals.some(x=>x.token===a.token&&x.confirmed_at===a.confirmed_at));if(gone||before!==S.grantApprovals.length){S.approvals=index();return true;}return false;}
 const lists={[T.claims]:['claims','claim_id'],[T.pas]:['pas','pa_id'],[T.appeals]:['appeals','appeal_id']};
 if(lists[name]&&plain&&Array.isArray(b[lists[name][0]])){const [list,key]=lists[name];return shrink(list,key,b[list])|(sameRun&&freshApprovals(list,key,b[list]));}
 const details={[T.claim]:['claims','claim_id','claim'],[T.pa]:['pas','pa_id','pa'],[T.appeal]:['appeals','appeal_id','appeal']};
 if(details[name]&&b[details[name][2]]){const [list,key,one]=details[name];return sameRun&&freshApprovals(list,key,[b[one]]);}
 if(name===T.plan&&(Number.isInteger(args.plan_year)||plain)&&b.plan&&Array.isArray(b.members))return planShrink(plain?b.plan.plan_year:args.plan_year,b,sameRun);
 return false;
}
const approvalsIn=x=>[...(x.approvals||[]),...(x.info_requests||[]).flatMap(r=>r.approvals||[])];
function freshApprovals(list,key,fresh){
 let changed=false;
 for(const r of fresh){
  const c=S[list].find(x=>x[key]===r[key]);if(!c)continue;
  const now=approvalsIn(r),lost=approvalsIn(c).filter(a=>!now.some(x=>x.token===a.token&&x.confirmed_at===a.confirmed_at));
  c.approvals=r.approvals||[];if(c.info_requests&&r.info_requests)for(const q of c.info_requests){const n=r.info_requests.find(x=>x.info_request_id===q.info_request_id);if(n)q.approvals=n.approvals||[];}
  if(!lost.length)continue;
  changed=true;
  actLost(c.member_id);
 }
 if(changed)S.approvals=index();
 return changed;
}
function note(text,ref,owner,form){S.notices=[...S.notices.filter(n=>n.text!==text||n.ref!==ref),{text,ref,member:owner||null,epoch:S.epoch,page:form&&UI?pageOf(UI):null,form:form||null}];}
const noticesTo=to=>{S.notices=S.notices.filter(n=>!n.page||samePage(n.page,to));};
function keepError(k){if(S.error?.scope===k)S.error={...S.error,scope:'notice'};}
const FILLS=()=>[T.members,...Object.values(READS)];
const gapped=()=>[...S.gap].some(has);
function useTools(names){
 const before=S.tools;S.tools=names;if(!before)return;
 for(const n of FILLS())if(names.has(n)&&!before.has(n))S.gap.add(n);
 if(before.size!==names.size||[...before].some(n=>!names.has(n)))S.policy++;
 if([...before].some(n=>!names.has(n)))ended();else S.approvals=index();
}
function endTool(name){if(has(name)){S.tools.delete(name);S.policy++;ended();}}
function ended(){
 cut();
 const members=has(T.members);
 if(!members){S.members=[];S.member='';S.wantMember=null;for(const p of Object.values(S.plans)){p.members=[];p.family=null;}}
 for(const [list,tool] of Object.entries(READS))if(!members||!has(tool)){if(list!=='plans')S[list]=[];else if(!has(tool))S.plans={};if(list in S.sel)S.sel[list]=null;}
 if(!members||!has(T.grants))S.grantApprovals=[];
 S.approvals=index();
 for(const k of keysOf(()=>true))if(!offered(k))discard(k,false);
 tidy();
 if(UI)rerender(UI).then(showOutcome);
}
function seeEpoch(e){
 if(typeof e!=='number')return;
 if(S.epoch==null){S.epoch=e;return;}
 if(e<=S.epoch)return;
 S.epoch=e;cut();
 const keys=[...new Set([...Object.keys(S.flows),...Object.keys(S.drafts),...Object.keys(S.pending)])];
 for(const k of keys){keepError(k);bump(k);}
 S.flows={};S.drafts={};S.pending={};S.notes={};redact();
 if(S.unknown&&S.unknown.request.expected_version.epoch!==e)S.unknown.reset=true;
 S.closed=new Set();
 note(keys.length?'Larkfield was reset or loaded with new data, so the forms and previews you had open were closed. Nothing from them was sent.':'Larkfield was reset or loaded with new data since this page last read it.');
 tidy();
 if(UI)queueMicrotask(()=>rerender(UI).then(showOutcome));
}

const points=text=>[...String(text||'')].length;
const money=cents=>cents==null?'—':(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=(iso,options)=>iso?new Intl.DateTimeFormat('en-US',{timeZone:ZONE,...options}).format(new Date(iso)):'—';
const at=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const dayOf=iso=>fmt(iso,{month:'short',day:'numeric',year:'numeric'});
const day=d=>d?new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).format(new Date(d+'T00:00:00Z')):'—';
const searchBox=()=>document.querySelector('.toolbar input[type=search]');
const searchText=()=>(searchBox()?.value||'').trim().toLowerCase().slice(0,80);
const transport=e=>e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);
const HOST_WORDS=[[/timed out/i,'the request timed out','The request timed out before Larkfield answered.'],[/not permitted/i,'the current policy does not allow it','This operation is not allowed by the current policy.'],[/unavailable|exited|discovery failed/i,'Larkfield is not available','Larkfield is not available right now.'],[/transport error/i,'the connection dropped','The connection dropped before Larkfield answered.']];
function hostWords(e,sentence=false){
 if(transport(e))return sentence?'The connection dropped before Larkfield answered.':'the connection dropped';
 const hit=HOST_WORDS.find(([pattern])=>pattern.test(String(e?.message||'')));
 return hit?hit[sentence?2:1]:sentence?'Larkfield could not complete the request.':'the request failed';
}
const loadWords=text=>{const hit=HOST_WORDS.find(([pattern])=>pattern.test(text));return hit?hit[2]+' Press Refresh to try again.':text;};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const coded=(code,message)=>Object.assign(Error(message),{code,plainMessage:message});
const PAUSED='The page could not check what this account can do now, so nothing was sent. Press Refresh before changing anything else.';
const withheld=tool=>unsure()?{code:'refresh_needed',message:PAUSED}:{code:has(tool)?'not_checked':'not_permitted',message:FRIENDLY[has(tool)?'not_checked':'not_permitted']};
const notSent=tool=>{const {code,message}=withheld(tool);return Object.assign(coded(code,message),{tool});};
function hostRefusal(e,name){
 const code=!e.code&&HOST_REFUSED[e.message];if(!code)return null;
 return code==='not_permitted'&&name?notSent(name):coded(code,FRIENDLY[code]);
}
const plainError=(code,plain,raw)=>{const v=plain?.[code];return (typeof v==='function'?v(raw||''):v)||FRIENDLY[code]||'Larkfield refused this, so nothing was changed.';};
const GRANT_PLAIN={invalid_state:raw=>/is not after the current time/.test(raw)?'That end is not later than Larkfield’s current time, so nothing was changed. Choose a later end, or untick “Access ends on a date”.':/already gives this access with this expiry/.test(raw)?'This person already has exactly this access with the same end, so nothing was changed.':null};
const labelOf=x=>typeof x==='function'?x():x;
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
const unavailable=text=>el('div',{class:'empty','data-unavailable':'true'},el('h3',{},'Not available'),el('p',{},text+' is not allowed by the current policy.'));
const DENIED={claims:['Reading claims','Opening a claim'],pas:['Reading prior authorizations','Opening a prior authorization'],appeals:['Reading appeals','Opening an appeal']};
const blocked=(section,one)=>!has(T.members)?unavailable('Reading members'):!has(READS[section])?unavailable(DENIED[section][0]):one&&!has(GET[section])?unavailable(DENIED[section][1]):null;

const member=id=>S.members.find(m=>m.member_id===id);
const person=id=>member(id)?.name||'another person';
const Person=id=>cap(person(id));
const powers=id=>member(id)?.powers||[];
const canAct=id=>powers(id).some(p=>['self','guardian','act'].includes(p));
const canGrant=id=>powers(id).some(p=>['self','guardian'].includes(p));
const me=()=>S.members.find(m=>m.powers.includes('self'))?.member_id||null;
const viewer=()=>me()||S.grants.find(g=>member(g.member_id)&&!canGrant(g.member_id))?.grantee_id||Object.values(S.flows).find(f=>f.epoch===S.epoch)?.confirmer||null;
const claimOf=id=>S.claims.find(c=>c.claim_id===id);
const paOf=id=>S.pas.find(p=>p.pa_id===id);
const appealOf=id=>S.appeals.find(a=>a.appeal_id===id);
const POWER={self:'you',guardian:'you are a guardian',view:'you can view',act:'you can act'};
const RELATION={self:'Subscriber',spouse:'Spouse',child:'Child',other:'Member'};
const CLAIM_STATUS={received:'In review',pending_info:'Waiting for answers',processed:'Processed'};
const PA_STATUS={pending:'Pending',info_requested:'Plan asked for information',approved:'Approved',denied:'Denied',withdrawn:'Withdrawn',expired:'Ended'};
const APPEAL_STATUS={under_review:'Under review',info_requested:'Plan asked for information',upheld:'Upheld: the denial stands',overturned:'Overturned: the plan reversed its denial',withdrawn:'Withdrawn'};
const REASON={out_of_network:'out of network',prior_auth_missing:'no prior authorization covered it',other_party_liable:'another party is responsible for it',missing_information:'the plan’s questions were not answered in time'};
const COB={unknown:'Not answered yet',none:'No other health coverage',other_secondary:'Other coverage that pays after Larkfield',other_primary:'Other coverage that pays before Larkfield'};
const INFO={not_accident:'Not related to an accident',accident:'An accident, not at work',work_related:'An injury at work'};
const DUE_RULE={claim_60_days:'60 days after filing',pa_30_days:'30 days after filing',pa_72_hours:'72 hours after filing'};
const SCOPE={view:'view',act:'view and act on'};
const OPEN_APPEAL=['under_review','info_requested'];
const partly=a=>a.status==='overturned'&&!!a.lines&&!!a.outcome?.lines&&a.outcome.lines.length<a.lines.length;
const appealWord=a=>partly(a)?'Partly overturned: the plan reversed its denial of some lines':APPEAL_STATUS[a.status];
const claimLabel=c=>c?'the '+c.provider.name+' claim received '+dayOf(c.received_at):'a claim';
const paLabel=p=>p?'the prior authorization for '+p.service.description:'a prior authorization';
const targetText=a=>a.target.type==='claim'?claimLabel(claimOf(a.target.id)):paLabel(paOf(a.target.id));
const targetName=a=>'Appeal on '+targetText(a);
const targetShort=a=>{if(a.target.type==='claim'){const c=claimOf(a.target.id);return c?c.provider.name+' claim':'Claim';}const p=paOf(a.target.id);return p?p.service.description+' authorization':'Prior authorization';};

function index(){
 const m=new Map(),add=list=>{for(const a of list||[])if(approvalAllowed(a.token)){if(!m.has(a.token))m.set(a.token,[]);if(!m.get(a.token).some(x=>x.confirmed_at===a.confirmed_at))m.get(a.token).push(a);}};
 add(S.grantApprovals);for(const c of S.claims){add(c.approvals);for(const r of c.info_requests)add(r.approvals);}
 for(const p of S.pas)add(p.approvals);for(const a of S.appeals)add(a.approvals);for(const p of Object.values(S.plans))if(p)for(const x of p.members)add(x.approvals);
 return m;
}
function approvalOf(token){const list=S.approvals.get(token)||[];return list.find(a=>a.state==='active')||list[list.length-1]||null;}
const TOKEN=/^tok-(grant|revoke|cob|info|file|withdraw)-(pair|grant|coverage|request|claim|pa|appeal)-(.+)-[0-9a-f]{32}$/;
function tokenInfo(token){
 const m=TOKEN.exec(token);if(!m)return null;const [,action,kind,id]=m;
 if(kind==='coverage'){const cut=id.lastIndexOf(':');return {action,kind,id,member:id.slice(0,cut),year:Number(id.slice(cut+1))};}
 if(kind==='request'){const c=S.claims.find(x=>x.info_requests.some(r=>r.info_request_id===id));return {action,kind,id,claim:c?.claim_id};}
 return {action,kind,id};
}
function approvalMember(info){
 if(!info)return null;
 if(info.action==='cob')return info.member;
 if(info.kind==='request')return claimOf(info.claim)?.member_id||null;
 if(info.kind==='claim')return claimOf(info.id)?.member_id||null;
 if(info.kind==='pa')return paOf(info.id)?.member_id||null;
 if(info.kind==='appeal')return appealOf(info.id)?.member_id||null;
 if(info.kind==='pair')return info.id;
 if(info.kind==='grant')return S.grants.find(g=>g.grant_id===info.id)?.member_id||null;
 return null;
}
function approvalAllowed(token){
 const info=tokenInfo(token),id=approvalMember(info);if(!id)return false;
 const access=['grant','revoke'].includes(info.action),flow=FLOW[access?'grant':info.action];
 return has(flow.preview)&&has(flow.confirm)&&(access?canGrant(id):canAct(id));
}
function tokenText(info){
 if(!info)return 'an approved request';
 if(info.action==='cob')return 'answer the other-coverage question for '+person(info.member)+', '+info.year;
 if(info.action==='info')return 'answer an accident question on '+claimLabel(claimOf(info.claim));
 if(info.action==='file')return 'file an appeal on '+(info.kind==='claim'?claimLabel(claimOf(info.id)):paLabel(paOf(info.id)));
 if(info.action==='withdraw'){const a=appealOf(info.id);return 'withdraw '+(a?'the appeal on '+targetText(a):'an appeal');}
 if(info.action==='revoke')return 'remove an access grant';
 return info.kind==='pair'?'give someone access to '+person(info.id)+'’s records':'change an access grant';
}
const currentEob=c=>c.eobs.reduce((a,e)=>!a||e.version>a.version?e:a,null);
const deniedLines=c=>(currentEob(c)?.lines||[]).filter(l=>l.status==='denied');
const openRequests=c=>c.info_requests.filter(r=>r.status==='open');
function openCob(owner,year){return S.claims.filter(c=>c.member_id===owner).flatMap(c=>c.info_requests.filter(r=>r.type==='other_coverage'&&r.status==='open'&&r.plan_year===year).map(r=>({claim:c,request:r})));}
function appealState(type,id){
 const list=S.appeals.filter(a=>a.target.type===type&&a.target.id===id);
 return {open:list.find(a=>OPEN_APPEAL.includes(a.status)),decided:list.find(a=>['upheld','overturned'].includes(a.status)),all:list};
}
const windowClosed=(type,id,w)=>!w||S.closed.has(type+':'+id)||w.closed===true;
function fileable(type,rec){
 const id=type==='claim'?rec.claim_id:rec.pa_id,s=appealState(type,id);
 if(s.open||s.decided||windowClosed(type,id,rec.appeal_window))return false;
 return type==='claim'?rec.status==='processed'&&deniedLines(rec).length>0:rec.status==='denied';
}
function offered(key){
 const [kind,a,b]=KEYS.get(key)||[];
 if(!about(key)?.tools.every(has))return false;
 if(kind==='info'){const c=S.claims.find(x=>x.info_requests.some(r=>r.info_request_id===a));return !!c&&canAct(c.member_id)&&c.info_requests.some(r=>r.info_request_id===a&&r.type==='accident'&&r.status==='open');}
 if(kind==='cob')return canAct(a)&&openCob(a,Number(b)).length>0;
 if(kind==='file'){const rec=a==='claim'?claimOf(b):paOf(b);return !!rec&&canAct(rec.member_id)&&fileable(a,rec);}
 if(kind==='withdraw'||kind==='statement'){const x=appealOf(a);return !!x&&canAct(x.member_id)&&OPEN_APPEAL.includes(x.status);}
 if(kind==='expedite'){const p=paOf(a);return !!p&&canAct(p.member_id)&&['pending','info_requested'].includes(p.status)&&!p.expedite;}
 if(kind==='give')return S.members.some(m=>canGrant(m.member_id));
 if(kind==='grant'||kind==='revoke'){const g=S.grants.find(x=>x.grant_id===a);return !!g&&g.state==='active'&&canGrant(g.member_id);}
 return false;
}
function about(key,args){
 const [kind,a,b]=KEYS.get(key)||[],x=S.flows[key]||S.pending[key]||S.drafts[key];
 const on=(need,owner,tools,records,named=[],facts=[])=>({need,member:owner,members:[...new Set([owner,...named])].filter(member),records,facts:facts.filter(has),
  tools:[T.members,...tools,...records.flatMap(([list])=>[READS[list],GET[list]]).filter(Boolean)]});
 if(kind==='info'){const c=S.claims.find(y=>y.info_requests.some(r=>r.info_request_id===a));return on('act',c?.member_id,[FLOW.info.preview,FLOW.info.confirm],[['claims',c?.claim_id]]);}
 if(kind==='cob')return on('act',a,[FLOW.cob.preview,FLOW.cob.confirm],[x?.record?['claims',x.record]:['plans',b]],[],[T.plan,T.claims]);
 if(kind==='file')return on('act',(a==='claim'?claimOf(b):paOf(b))?.member_id,[FLOW.file.preview,FLOW.file.confirm],[[a==='claim'?'claims':'pas',b]],[],[T.appeals]);
 if(kind==='withdraw'||kind==='statement'){const y=appealOf(a);return on('act',y?.member_id,kind==='withdraw'?[FLOW.withdraw.preview,FLOW.withdraw.confirm]:[T.statement],[['appeals',a]],[],[y?.target.type==='pa'?T.pas:T.claims]);}
 if(kind==='expedite')return on('act',paOf(a)?.member_id,[T.expedite],[['pas',a]]);
 if(kind==='give'){const g=args||x?.args;return on('grant',g?.member_id||x?.member,[FLOW.grant.preview,FLOW.grant.confirm],[],[g?.grantee_id],[T.grants]);}
 if(kind==='grant'||kind==='revoke'){const g=S.grants.find(y=>y.grant_id===a);return on('grant',g?.member_id,[FLOW.grant.preview,FLOW.grant.confirm],[['grants',a]],[g?.grantee_id]);}
 return null;
}
const allowed=a=>a.need==='grant'?canGrant(a.member):canAct(a.member);
const holds=a=>[...a.tools,...a.facts].every(has)&&a.members.every(member)&&allowed(a)&&a.records.every(([list,id])=>list==='plans'?!!S.plans[id]:S[list].some(x=>[x.claim_id,x.pa_id,x.appeal_id,x.grant_id].includes(id)));
const losses=a=>a.members.map(id=>S.losses[id]||0);
const mark=a=>({about:a,epoch:S.epoch,policy:S.policy,losses:losses(a)});
const intact=m=>m.epoch===S.epoch&&m.policy===S.policy&&same(m.losses,losses(m.about))&&holds(m.about);
const free=m=>!m.about||(m.code==='stale_version'&&m.epoch!==S.epoch);
const old=m=>resetSeen()&&m.epoch!==S.epoch;
const shown=m=>m&&(free(m)||!old(m))?m:null;
const UNSURE=['unconfirmed','unconfirmed_pending','connection_lost','request_failed'];
const HIDDEN=' about records this account can no longer see or change.',MEANWHILE=' Access or data changed meanwhile, so the page shows no details.';
function neutral(r){
 if(r.saved)S.flash={text:member(r.about.member)?'Larkfield confirmed an earlier request.'+MEANWHILE:'Larkfield confirmed an earlier request'+HIDDEN};
 else S.error={scope:'notice',code:'not_applied',message:member(r.about.member)?'Larkfield did not apply an earlier request.'+MEANWHILE:'Larkfield did not apply the earlier request'+HIDDEN+' Start it again if you still want it.'};
}
function tidy(){
 const before=[S.flash,S.error,S.result,S.unknown?.hidden,S.notices.length],r=S.result,u=S.unknown;
 if(r&&!intact(r)){S.result=null;neutral(r);}
 if(u&&!u.hidden&&!intact(u))u.hidden=true;
 if(u?.hidden&&S.error?.about&&(S.error.code==='unanswered'||S.error.scope==='unknown'))S.error=null;
 if(S.flash&&!free(S.flash)&&!(holds(S.flash.about)&&(old(S.flash)||S.flash.fact())))S.flash=null;
 if(S.error&&!free(S.error)&&!holds(S.error.about))S.error=null;
 S.notices=S.notices.filter(n=>!n.member||member(n.member));
 for(const p of S.trail){if(p.id&&!recordOf(p.section,p.id)){p.id=null;p.held=true;}if(p.member&&(S.loaded||S.tools&&!has(T.members))&&!member(p.member))delete p.member;}
 return [S.flash,S.error,S.result,S.unknown?.hidden,S.notices.length].some((x,i)=>x!==before[i]);
}
function reveal(){
 const r=S.result;if(!r||!passed(r.at))return;
 tidy();if(!S.result)return;
 S.result=null;if(S.error?.waiting)S.error=null;
 r.show();
}

function intent(key){return S.intents[key]||0;}
function bump(key){S.intents[key]=intent(key)+1;return S.intents[key];}
const openId=section=>S.sel[section]||(S.route?.section===section?S.route.id:null);
const pageOf=ui=>({section:ui.section,id:openId(ui.section)});
const samePage=(a,b)=>a.section===b.section&&a.id===b.id;
const recordOf=(section,id)=>id&&SELECTABLE.includes(section)?S[section].find(x=>idOf(section,x)===id)||null:null;
const pageTitle=()=>document.querySelector('.section-title');
let drawn=null;
function rerender(ui){
 const a=document.activeElement,key=a?.dataset?.focus,start=a?.selectionStart,end=a?.selectionEnd,before=drawn;
 return ui.navigate(ui.section).then(()=>{
  if(S.focus){const target=document.querySelector(S.focus);S.focus=null;if(target){target.focus();return;}}
  if(before!==drawn&&document.activeElement===document.body){pageTitle().focus({preventScroll:true});return;}
  if(!key)return;const n=document.querySelector('[data-focus="'+key+'"]');if(!n)return;n.focus({preventScroll:true});try{if(start!=null)n.setSelectionRange(start,end);}catch(e){}
 }).catch(ui.error);
}
function edit(ui,key,owner,changes){
 S.drafts[key]={...(S.drafts[key]||{}),member:owner,...changes};bump(key);S.notices=S.notices.filter(n=>n.form!==key);
 const had=S.flows[key]||S.pending[key]||S.error?.scope===key||S.notes[key];
 delete S.flows[key];delete S.pending[key];delete S.notes[key];if(S.error?.scope===key)S.error=null;
 if(had)rerender(ui);
}
function drop(ui,key){
 const trigger=S.flows[key]?.trigger;
 delete S.flows[key];delete S.pending[key];delete S.notes[key];bump(key);if(S.error?.scope===key)S.error=null;
 if(trigger)S.focus=trigger;rerender(ui);
}
function discard(key,keep){if(keep)keepError(key);else if(S.error?.scope===key)S.error=null;delete S.flows[key];delete S.drafts[key];delete S.pending[key];delete S.notes[key];bump(key);}
function keysOf(test){return [...new Set([...Object.keys(S.flows),...Object.keys(S.drafts),...Object.keys(S.pending)])].filter(k=>test(k,S.flows[k]||S.drafts[k]||S.pending[k]));}
function lose(id){
 if(!id)return;
 cut();S.losses[id]=(S.losses[id]||0)+1;
 for(const [s,list,k] of [['claims',S.claims,'claim_id'],['pas',S.pas,'pa_id'],['appeals',S.appeals,'appeal_id']])if(S.sel[s]&&list.some(x=>x[k]===S.sel[s]&&x.member_id===id))S.sel[s]=null;
 const ids=new Set([id,...S.claims.filter(c=>c.member_id===id).map(c=>c.claim_id),...S.pas.filter(p=>p.member_id===id).map(p=>p.pa_id),...S.appeals.filter(a=>a.member_id===id).map(a=>a.appeal_id)]);
 for(const k of keysOf((k,x)=>x.member===id||ids.has(x.record)))discard(k,false);
 for(const x of ids){S.closed.delete('claim:'+x);S.closed.delete('pa:'+x);}
 S.members=S.members.filter(x=>x.member_id!==id);
 S.claims=S.claims.filter(c=>c.member_id!==id);S.pas=S.pas.filter(p=>p.member_id!==id);S.appeals=S.appeals.filter(a=>a.member_id!==id);
 const lostGrants=new Set(S.grants.filter(g=>g.member_id===id).map(g=>g.grant_id));
 S.grants=S.grants.filter(g=>g.member_id!==id);
 S.grantApprovals=S.grantApprovals.filter(a=>{const i=tokenInfo(a.token);return !i||!(i.kind==='pair'?i.id===id:lostGrants.has(i.id));});
 for(const p of Object.values(S.plans)){p.members=p.members.filter(x=>x.member_id!==id);p.family=null;p.unread=true;}
 if(S.member===id)S.member='';
 if(S.wantMember===id)S.wantMember=null;
 S.approvals=index();
 tidy();
 note('Access to some of the records this page showed has ended, so the page removed them. They stay hidden until Larkfield shows them to you again.');
}
function redact(id){
 const hit=x=>!id||x.member_id===id;
 for(const c of S.claims)if(hit(c)){c.approvals=[];for(const r of c.info_requests)r.approvals=[];}
 for(const x of [...S.pas,...S.appeals])if(hit(x))x.approvals=[];
 for(const p of Object.values(S.plans))for(const m of p.members)if(hit(m))m.approvals=[];
 if(!id)S.grantApprovals=[];
 S.approvals=index();
}
function restrict(id){
 cut();S.losses[id]=(S.losses[id]||0)+1;
 const closed=keysOf((k,x)=>(x.member===id||KEYS.get(k)?.includes(id))&&!offered(k));
 for(const k of closed)discard(k,false);
 if(!canAct(id))redact(id);else S.approvals=index();
 tidy();
 if(closed.length||S.unknown?.hidden){note('Your access to '+person(id)+'’s records changed, so the forms and previews you can no longer use were closed.',null,id);}
}
function roster(list){
 let changed=false;
 for(const m of [...S.members]){
  const n=list.find(x=>x.member_id===m.member_id);
  if(!n){lose(m.member_id);changed=true;continue;}
  const kept=m.powers.filter(p=>n.powers.includes(p));
  if(kept.length!==m.powers.length){m.powers=kept;restrict(m.member_id);changed=true;}
 }
 return changed;
}
function shrink(list,key,fresh){
 const keep=new Set(fresh.map(x=>x[key])),gone=S[list].filter(x=>!keep.has(x[key]));if(!gone.length)return false;
 const ids=new Set(gone.map(x=>x[key])),owners=[...new Set(gone.map(x=>x.member_id))],owner=owners.length===1?owners[0]:null;
 S[list]=S[list].filter(x=>keep.has(x[key]));
 cut();
 let open=null;
 for(const s of ['claims','pas','appeals'])if(ids.has(S.sel[s])){if(s===list)open=gone.find(x=>x[key]===S.sel[s]);S.sel[s]=null;}
 for(const k of keysOf((k,x)=>ids.has(x.record)||(KEYS.get(k)||[]).some(p=>ids.has(p))))discard(k,false);
 S.approvals=index();
 tidy();
 if(open)note('A '+(list==='claims'?'claim':list==='pas'?'prior authorization':'appeal')+' you had open is no longer in Larkfield or no longer visible to this account, so the page removed it.',canGrant(open.member_id)?open[key]:null,open.member_id);
 else if(list!=='grants')note('Some records this page showed are no longer visible to this account, so the page removed them.',null,owner);
 return true;
}
function planShrink(y,r,sameRun=true){
 let changed=false;
 for(const m of [...S.members])if(!m.powers.includes('self')&&m.enrolled_years.includes(Number(y))&&!r.members.some(x=>x.member_id===m.member_id)){lose(m.member_id);changed=true;}
 const old=S.plans[y];
 if(old){
  const kept=old.members.filter(x=>r.members.some(n=>n.member_id===x.member_id));
  if(kept.length!==old.members.length){old.members=kept;changed=true;}
  if(old.family&&!r.family){old.family=null;changed=true;}
  if(sameRun)for(const row of old.members){
   const n=r.members.find(x=>x.member_id===row.member_id);if(!n)continue;
   const lost=(row.approvals||[]).filter(a=>!(n.approvals||[]).some(x=>x.token===a.token&&x.confirmed_at===a.confirmed_at));
   row.approvals=n.approvals||[];
   if(!lost.length)continue;
   changed=true;actLost(row.member_id);
  }
  if(changed)S.approvals=index();
 }
 return changed;
}
function actLost(id){const m=member(id);if(m&&m.powers.includes('act')&&!m.powers.some(p=>p==='self'||p==='guardian')){m.powers=m.powers.filter(p=>p!=='act');restrict(id);}}
function forget(section,id){
 cut();
 const list={claims:'claims',pas:'pas',appeals:'appeals'}[section],key={claims:'claim_id',pas:'pa_id',appeals:'appeal_id'}[section];
 const owner=S[list].find(x=>x[key]===id)?.member_id||null;
 S[list]=S[list].filter(x=>x[key]!==id);if(S.sel[section]===id)S.sel[section]=null;
 for(const k of keysOf((k,x)=>x.record===id||KEYS.get(k)?.includes(id)))discard(k,false);
 S.approvals=index();
 tidy();
 note('A '+(section==='claims'?'claim':section==='pas'?'prior authorization':'appeal')+' you had open is no longer in Larkfield, so the page removed it.',canGrant(owner)?id:null,owner);
}
function prune(){
 for(const k of keysOf(()=>true)){
  const f=S.flows[k],d=S.drafts[k];
  let gone=!offered(k)||(f&&f.epoch!==S.epoch);
  if(!gone&&d&&d.grantVersion!=null){const g=S.grants.find(x=>x.grant_id===d.record);if(!g||g.grant_version!==d.grantVersion){gone=true;note('An access grant you were changing was changed meanwhile, so the form was closed. Open it again to see its current details.',null,null,k);}}
  if(gone)discard(k,true);
 }
}

const SUPERSEDED=Error('superseded');
async function load(ui){
 UI=ui;turn++;const seq=++loads,begun=++ticks;
 for(let attempt=0;attempt<3;attempt++){
  const policy=S.policy,section=ui.section;let v=null,mixed=false,ready=null;
  const read=async(name,args={},fallback=null)=>{
   if(!has(name))return fallback;
   let r;
   try{r=await ui.call(name,args);}
   catch(e){
    if(seq!==loads)throw SUPERSEDED;
    if(e.code==='permission_denied')endTool(name);
    if(has(name))throw e;
    mixed=true;return fallback;
   }
   if(seq!==loads)throw SUPERSEDED;
   if(!v)v=r.version;else if(v.epoch!==r.version.epoch||v.revision!==r.version.revision)mixed=true;
   return r;
  };
  const N={};let years=[],detail,chosen,current,fresh;
  try{
  N.members=(await read(T.members,{},{members:[]})).members;
  if(!S.loaded&&roster(N.members))await rerender(ui);
  const g=await read(T.grants,{},null);N.grants=g?g.grants:[];N.grantApprovals=g?g.approvals:[];
  const lists=[[T.claims,'claims','claim_id'],[T.pas,'pas','pa_id'],[T.appeals,'appeals','appeal_id']];
  for(const [name,list,key] of lists){const r=await read(name,{},null);N[list]=r?r[list]:[];}
  detail={claims:[T.claim,'claim_id','claim','claims'],pas:[T.pa,'pa_id','pa','pas'],appeals:[T.appeal,'appeal_id','appeal','appeals']}[section];
  const want=S.route;
  if(detail&&want?.section===section&&!S.sel[section]&&want.tried!==seq){const w=N[detail[3]].find(x=>x[detail[1]]===want.id);if(w&&N.members.some(m=>m.member_id===w.member_id))S.sel[section]=want.id;}
  chosen=detail&&S.sel[section];
  const asked=turn,ends=cuts,open=()=>ui.section===section&&S.sel[section]===chosen;
  fresh=()=>ends===cuts&&(asked===turn||!open());current=()=>asked===turn&&open();
  if(chosen&&has(detail[0])){
   try{const r=await read(detail[0],{[detail[1]]:chosen}),list=N[detail[3]],i=list.findIndex(x=>x[detail[1]]===chosen);if(!r||r[detail[2]][detail[1]]!==chosen||!fresh())mixed=true;else if(current()){ready=section+':'+chosen;if(i>=0)list[i]=r[detail[2]];else list.push(r[detail[2]]);}}
   catch(e){
    if(e===SUPERSEDED||seq!==loads)throw SUPERSEDED;
    if(['not_authorized','not_found'].includes(e.code)&&S.route===want&&want?.id===chosen&&S.sel[section]===chosen){S.sel[section]=null;want.tried=seq;mixed=true;}
    else if(['not_authorized','not_found'].includes(e.code)&&!fresh())mixed=true;
    else if(e.code==='not_authorized'){const owner=S[detail[3]].find(x=>x[detail[1]]===chosen)?.member_id;if(owner)lose(owner);else forget(section,chosen);mixed=true;await rerender(ui);}
    else if(e.code==='not_found'){forget(section,chosen);N[detail[3]]=N[detail[3]].filter(x=>x[detail[1]]!==chosen);mixed=true;await rerender(ui);}
    else throw e;
   }
  }
  years=has(T.members)?[...new Set(N.members.flatMap(m=>m.enrolled_years))].sort():Object.keys(S.plans).map(Number);N.plans={};N.thisYear=null;
  try{const r=await read(T.plan,{});if(r){N.thisYear=r.plan.plan_year;if(years.includes(N.thisYear))N.plans[N.thisYear]=r;}}catch(e){if(e===SUPERSEDED||e.code!=='not_found')throw e;}
  for(const y of years){
   if(N.plans[y])continue;
   let r;try{r=await read(T.plan,{plan_year:y});}catch(e){if(e===SUPERSEDED||e.code!=='not_found')throw e;continue;}
   if(r)N.plans[y]=r;
  }
  if(chosen&&!has(T.plan))await read(T.members);
  }catch(e){if(e===SUPERSEDED)return {};throw e;}
  if(seq!==loads)return {};
  if(mixed||policy!==S.policy||older(v)||(ready&&!fresh()))continue;
  if(ready&&!current())ready=null;
  for(const m of S.members)if(!N.members.some(x=>x.member_id===m.member_id)){S.notices=S.notices.filter(n=>n.member!==m.member_id);for(const k of keysOf((k,x)=>x.member===m.member_id))discard(k,false);}
  const seen=x=>N.members.some(m=>m.member_id===x.member_id);
  for(const list of ['claims','pas','appeals'])N[list]=N[list].filter(seen);
  for(const p of Object.values(N.plans)){p.members=p.members.filter(seen);if(!has(T.members))p.family=null;}
  Object.assign(S,N);S.version=v||S.version;seeApplied(v);S.stale=false;S.loaded=true;S.gap=new Set();S.read=begun;S.refreshFailed=false;S.ready=ready;S.said=null;
  if(S.error?.tool&&S.error.code==='refresh_needed')S.error={...S.error,...told(withheld(S.error.tool),S.error.again)};
  else if(['refresh_needed','reset_seen','unanswered'].includes(S.error?.code))S.error=null;
  S.approvals=index();
  prune();
  tidy();reveal();
  if(!S.yearChosen||!S.plans[S.year]){S.year=homeYear();S.yearChosen=false;}
  if(S.wantMember){S.member=member(S.wantMember)?S.wantMember:'';S.wantMember=null;}
  if(S.member&&!member(S.member))S.member='';
  for(const s of ['claims','pas','appeals'])if(S.sel[s]&&!records(s).some(x=>idOf(s,x)===S.sel[s]))S.sel[s]=null;
  if(S.route){if(S.sel[S.route.section]===S.route.id)S.route=null;else S.route.checked=true;}
  return {};
 }
 throw coded('inconsistent','Larkfield kept changing while the page read it. Press Refresh to see one consistent view.');
}
function records(section){return section==='claims'?S.claims:section==='pas'?S.pas:S.appeals;}
function idOf(section,x){return section==='claims'?x.claim_id:section==='pas'?x.pa_id:x.appeal_id;}

async function commit(ui,name,args,label,done,version,sent,plain){
 if(unsure())throw notSent(name);
 const request={expected_version:version||S.version,request_id:'web-'+crypto.randomUUID()};let r;
 const unknown=(reset,reason)=>{S.unknown={...sent,name,args,request,label,done,plain,hidden:false,reset,reason};tidy();};
 try{r=await ui.call(name,{...args,...request});}
 catch(e){
  if(e.code){if(plain)e.plain=plain;throw e;}
  const refused=hostRefusal(e,name);if(refused)throw refused;
  unknown(false,hostWords(e));throw e;
 }
 if(!r.version||r.version.epoch!==request.expected_version.epoch){
  unknown(true,'Larkfield answered from a different run');
  throw coded('unconfirmed','Larkfield answered from a different run than the one this change was made for, so whether it took effect cannot be confirmed. Check the records before trying again.');
 }
 S.wrote=true;return done(r);
}
async function resend(ui,u){
 let r;
 const first=await ui.call(T.members,{}).catch(e=>{throw hostRefusal(e,T.members)||e;}),now=first.version;
 if(roster(first.members))await rerender(ui);
 if(u.reset||now.epoch!==u.request.expected_version.epoch){S.unknown=null;throw coded('unconfirmed','Larkfield was reset or reloaded after the earlier request, so whether it took effect cannot be confirmed, and it was not sent again. Check the records before trying again.');}
 if(unsure())throw notSent(u.name);
 try{r=await ui.call(u.name,{...u.args,...u.request});}
 catch(e){
  if(!e.code)throw hostRefusal(e,u.name)||e;
  if(e.code==='permission_denied')throw e;
  const second=await ui.call(T.members,{}).catch(()=>null);
  if(!second)throw coded('unconfirmed_pending','Larkfield answered, but the page could not read its current state to tell whether the earlier request took effect. Retry again.');
  if(roster(second.members))await rerender(ui);
  S.unknown=null;
  const sameEpoch=second.version.epoch===u.request.expected_version.epoch;
  if(sameEpoch&&u.name===T.statement){const d=S.drafts[K('statement',u.args.appeal_id)];if(d){delete d.uncertain;delete d.sentText;delete d.matches;delete d.sentAfter;}}
  if(!sameEpoch)throw coded('unconfirmed','Larkfield was reset or reloaded after the earlier request, so whether it took effect cannot be confirmed. Check the records before trying again.');
  throw coded('not_applied','Larkfield did not apply the earlier request to '+labelOf(u.label)+': '+plainError(e.code,u.plain,e.message).replace(/[.]$/,'')+'. Start it again if you still want it.');
 }
 if(!r.version||r.version.epoch!==u.request.expected_version.epoch||r.version.epoch!==S.epoch){S.unknown=null;throw coded('unconfirmed','Larkfield answered the earlier request from a different run than the one it was made for, so whether it took effect cannot be confirmed. Check the records before trying again.');}
 S.unknown=null;S.wrote=true;return u.done(r);
}
const said=(r,text,label,fact)=>({text:r.duplicate?'Your earlier request to '+labelOf(label)+' had already gone through; it was not applied twice.':text,fact});
function lock(){
 if(!S.busy){if(locked())for(const b of document.querySelectorAll('[data-change]'))b.disabled=true;return;}
 for(const b of document.querySelectorAll('#records button,.detail button,.messages button'))b.disabled=true;
 const status=document.getElementById('status');if(status){status.textContent='Working…';delete status.dataset.error;}
}
function errorFor(scope,e,plain){
 const r=hostRefusal(e)||e;
 if(r.code)return {scope,code:r.code,message:r.plainMessage||plainError(r.code,plain||r.plain,r.message),tool:r.tool};
 if(transport(e))return {scope,code:'connection_lost',message:'The connection dropped before Larkfield answered.'};
 return {scope,code:'request_failed',message:'Larkfield did not answer as expected ('+hostWords(e)+').'};
}
const resetSeen=()=>!!S.version&&S.epoch!==S.version.epoch;
const RESET_SEEN='Larkfield was reset or loaded with new data since this page last read it, so nothing was sent. Press Refresh first.';
function stop(ui,scope,code,message,m){S.flash=null;S.error={scope,code,message,...m,page:pageOf(ui)};rerender(ui).then(showOutcome);}
const told=(e,again)=>again?{...e,message:e.message.replace(/, so nothing was (?:sent|changed)/,'')}:e;
const WAITING='The page has not been able to check your last change. Press Refresh before changing anything else.';
const idle=()=>new Promise(done=>{
 const app=document.querySelector('#app'),free=()=>app.getAttribute('aria-busy')!=='true';
 if(free())return done();
 const watch=new MutationObserver(()=>{if(free()){watch.disconnect();done();}});
 watch.observe(app,{attributes:true,attributeFilter:['aria-busy']});
});
async function check(ui,at){
 for(;;){
  let failure=null;
  try{await ui.refresh();}catch(e){failure=e;}
  if(!passed(at))await idle();
  if(passed(at))return;
  if(failure)throw failure;
 }
}
async function act(ui,scope,run,resolving=false){
 if(locked()||owed(ui))return;
 if(S.stale&&!resolving)return stop(ui,scope,'refresh_needed','The page could not load Larkfield’s latest state after the last change. Press Refresh before changing anything else.');
 if(unsure()&&!resolving)return stop(ui,scope,'refresh_needed',PAUSED);
 if(S.result&&!resolving)return stop(ui,scope,'refresh_needed',WAITING);
 if(S.unknown&&!resolving)return stop(ui,scope,'unanswered','Larkfield has not answered '+(S.unknown.hidden?'an earlier request':'the earlier request to '+labelOf(S.unknown.label))+'. Retry or dismiss it first.',S.unknown.hidden?null:mark(S.unknown.about));
 if(resetSeen()&&!resolving)return stop(ui,scope,'reset_seen',RESET_SEEN);
 const before=S.unknown,page=resolving?before.page:pageOf(ui),sent=resolving?{about:before.about,epoch:before.epoch,policy:before.policy,losses:before.losses,page}:{...mark(about(scope)),page};
 S.wrote=false;S.busy=true;S.error=null;S.flash=null;lock();
 const task={...sent,show:null,saved:false};
 try{
  const done=await run(sent);
  if(done)task.show=()=>{const m=done();if(m&&!m.fact())neutral(task);else if(m)S.flash={...m,page,result:'saved',...mark(sent.about)};};
 }catch(e){
  const error=()=>({...errorFor(e.scope||scope,e,e.plain),page});
  if(e.code==='not_authorized'){lose(sent.about.member);S.error=errorFor('notice',e);}
  else if(!S.unknown&&(e.code==='not_applied'||(e.code&&!e.plainMessage)))task.show=()=>{e.after?.();S.error={...error(),result:'refused',...mark(sent.about)};};
  else if(S.unknown&&S.unknown!==before)S.error={...errorFor(scope,e),page,message:'Larkfield did not confirm this request; see “Waiting for Larkfield”.'};
  else{
   const again=resolving&&!!S.unknown;
   S.error={...told(error(),again),again,result:'refused'};
   if(['read_failed','request_failed'].includes(S.error.code)&&S.unknown?.hidden)S.error.message='Larkfield cannot confirm an earlier request'+(member(sent.about.member)?'.'+MEANWHILE:HIDDEN);
   else if(['read_failed','request_failed'].includes(S.error.code))Object.assign(S.error,mark(sent.about));
  }
 }
 const wrote=task.saved=S.wrote,status=document.getElementById('status');
 task.at=++ticks;S.task=task;S.busy=false;
 if(task.show)S.result=task;
 tidy();
 if(status){status.textContent=wrote?'Saved. Loading the latest state…':'Checking Larkfield…';delete status.dataset.error;}
 await rerender(ui);
 S.justSaved=wrote;
 let failure=null;
 try{await check(ui,task.at);}catch(e){failure=e;}
 if(S.task!==task)return;
 S.task=null;S.justSaved=false;
 if(failure){
  if(wrote)S.stale=true;
  else if(S.result===task)S.error={scope:'notice',code:'not_applied',message:'Larkfield didn’t apply this change. Press Refresh.',waiting:true};
  await rerender(ui);
  ui.error(wrote?Error('Your change was saved, but the page could not load Larkfield’s latest state. Press Refresh.'):failure);
 }else if(document.querySelector('#app').getAttribute('aria-busy')!=='true')for(const b of document.querySelectorAll('[data-change]'))b.disabled=false;
 showOutcome();
}
const LATER='Press Refresh to see the result of your last change.',NEUTRAL=['All changes saved','Up to date','Saved',LATER];
const CANNOT='Whether your last change took effect cannot be confirmed. See the message on the page.',NOTHING='Nothing was changed. See the message on the page.';
const UNREACH='The page could not reach Larkfield. Press Refresh to try again.',UNREACH_PENDING='The page could not reach Larkfield. Whether your last change took effect cannot be confirmed; see the message on the page.';
const SESSION='Open the access link printed by the Host, because this page has no valid session.';
const futile=()=>S.noSession?'session':S.tools&&!has(T.members)&&!unsure()?'policy':null;
function advice(text){
 const f=futile();if(!f||typeof text!=='string')return text;
 let said=false;
 return text.replace(/(^|\.\s+)[^.]*\b[Pp]ress Refresh\b[^.]*\./g,(m,a)=>{const out=f==='policy'||said?(a?'.':''):a+SESSION;said=true;return out;}).trim();
}
function failedStatus(){return outcome()===CANNOT?advice(S.refreshNetwork?UNREACH_PENDING:CANNOT):futile()==='policy'&&!S.refreshNetwork?'Reading members is not allowed by the current policy.':advice(S.refreshNetwork?UNREACH:S.refreshText);}
function showOutcome(){
 const st=document.getElementById('status');if(!st)return;const text=outcome(),now=st.textContent;
 if(S.refreshFailed&&[UNREACH,UNREACH_PENDING,CANNOT,NOTHING,S.refreshText,S.shown].includes(now)){st.textContent=S.shown=failedStatus();st.dataset.error='true';return;}
 if(text){if(NEUTRAL.includes(now)||[CANNOT,NOTHING].includes(now)){st.textContent=text;st.dataset.error='true';st.dataset.settled='true';}}
 else if([CANNOT,NOTHING].includes(now)){st.textContent=calm(false);delete st.dataset.error;st.dataset.settled='true';}
}

async function preview(ui,key,kind,owner,record,args,trigger,plain){
 if(!has(FLOW[kind].preview)||S.busy||owed(ui))return;
 if(unsure())return stop(ui,key,'refresh_needed',PAUSED);
 if(resetSeen())return stop(ui,key,'reset_seen',RESET_SEEN);
 const mine=bump(key),epoch=S.epoch,page=pageOf(ui),sent=mark(about(key,args));S.pending[key]={member:owner,record};delete S.flows[key];delete S.notes[key];if(S.error?.scope===key)S.error=null;S.flash=null;
 rerender(ui);
 const late=()=>{S.error={scope:key,code:'refresh_needed',page,message:'The page could not check what this account can do now, so it did not keep this preview. Press Refresh, then preview again.'};return rerender(ui).then(showOutcome);};
 let r;
 try{r=await ui.call(FLOW[kind].preview,args);}
 catch(failure){
  const e=hostRefusal(failure,FLOW[kind].preview)||failure;
  if(e.code==='not_permitted'){S.error={...errorFor(key,e),page};return rerender(ui).then(showOutcome);}
  if(intent(key)!==mine)return;delete S.pending[key];
  if(unsure()&&!e.tool)return late();
  if(!intact(sent))return rerender(ui).then(showOutcome);
  if(e.code==='not_authorized'){lose(owner);S.error=errorFor('notice',e);}
  else if(e.code==='not_found'&&kind==='grant'&&args.action==='grant'&&!member(args.grantee_id))S.error={scope:key,code:'not_found',message:NO_MEMBER};
  else if(e.code==='appeal_window_closed'&&kind==='file'){S.closed.add(args.target_type+':'+args.target_id);discard(key,false);S.error=null;S.focus='[data-window-of="'+args.target_type+':'+args.target_id+'"]';}
  else if(!e.code)S.error={scope:key,code:'read_failed',message:'Larkfield did not answer this preview ('+hostWords(e)+'). Nothing was changed; preview again.'};
  else S.error=errorFor(key,e,plain);
  if(S.error&&S.error.code!=='not_authorized')Object.assign(S.error,S.error.tool?{}:sent,{page});
  return rerender(ui).then(showOutcome);
 }
 if(intent(key)!==mine)return;
 delete S.pending[key];
 if(unsure())return late();
 if(r.version.epoch!==epoch||r.version.epoch!==S.epoch||resetSeen()){S.error={scope:key,code:'reset',page,message:'Larkfield was reset or loaded with new data while this preview was being prepared, so it was not kept. Press Refresh, then preview again.'};return rerender(ui).then(showOutcome);}
 if(!intact(sent))return rerender(ui).then(showOutcome);
 S.flows[key]={key,kind,member:owner,record,section:openId(page.section)?page.section:null,args,trigger,token:r.preview.token,confirmer:r.preview.required_confirmer,changes:r.preview.changes,epoch:r.version.epoch,version:r.version};
 S.approvals=index();S.focus='[data-flow="'+key+'"] h3';
 rerender(ui).then(showOutcome);
}
const RELOAD='After a reload this preview is gone: preview the same change again with exactly the same details. It gets the same approval code only if its record has not changed, and an approval already given applies only if it is unused and less than 30 minutes old and Larkfield was not reset or loaded with new data since.';
const UNTRACKED='This happens after a reload. To use the approval, preview the same request again with exactly the same details. The preview gets the same code, and shows it as approved, only if its record has not changed since; otherwise approve the new code.';
const RESET_FLOW='Larkfield was reset or loaded with new data after this preview, so it no longer applies and nothing was sent. Preview the change again.';
function confirm(ui,key,label,done,plain){
 const f=S.flows[key];if(!f)return;
 const drop=()=>{if(S.flows[key]===f){delete S.flows[key];bump(key);}};
 const refused=keep=>e=>{
  if(e.code==='appeal_window_closed'&&f.kind==='file'){S.closed.add(f.args.target_type+':'+f.args.target_id);discard(key,false);e.scope='notice';}
  else if(!keep.includes(e.code))drop();
 };
 act(ui,key,async sent=>{
  delete S.notes[key];
  if(f.epoch!==S.epoch){discard(key,false);throw coded('reset',RESET_FLOW);}
  if(f.section&&f.record&&S.sel[f.section]!==f.record){delete S.flows[key];bump(key);throw coded('details_changed','The record this preview was made for is no longer the one shown, so nothing was sent. Preview again.');}
  const ticket=intent(key);
  let r;
  try{r=await ui.call(FLOW[f.kind].preview,f.args);}
  catch(e){
   if(e.code)throw Object.assign(e,{plain,after:()=>refused([])(e)});
   throw hostRefusal(e,FLOW[f.kind].preview)||coded('read_failed','Larkfield did not answer while it was checking this change ('+hostWords(e)+'), so nothing was sent. Press Confirm again.');
  }
  if(r.version.epoch!==f.epoch||r.version.epoch!==S.epoch){drop();throw coded('reset',RESET_FLOW);}
  if(intent(key)!==ticket||S.flows[key]!==f||(f.section&&f.record&&S.sel[f.section]!==f.record))throw coded('details_changed','The details changed while Larkfield was checking them, so nothing was sent.');
  if(f.kind==='info'&&(r.preview.changes.info_request_id!==KEYS.get(key)?.[1]||r.preview.changes.claim_id!==f.args.claim_id||r.preview.changes.line_id!==f.args.line_id)){discard(key,false);throw coded('details_changed','This preview no longer matches the question it was made for, so nothing was sent. Preview again.');}
  if(r.preview.token!==f.token||!same(r.preview.changes,f.changes))return()=>{if(S.flows[key]!==f)return;S.flows[key]={...f,token:r.preview.token,changes:r.preview.changes,version:r.version};S.notes[key]={text:'What this will do has changed since your preview. Check the details below and press Confirm again; nothing was sent.'};};
  try{return await commit(ui,FLOW[f.kind].confirm,{...f.args,token:f.token},label,res=>{delete S.flows[key];delete S.drafts[key];delete S.notes[key];bump(key);return()=>done(res);},r.version,sent,plain);}
  catch(e){
   if(e.code==='confirmation_required')return()=>{if(S.flows[key]===f)S.notes[key]={waiting:true,text:'Larkfield has no approval for this request yet, so nothing changed. It stays here waiting for your approval; press Refresh once it has been approved.'};};
   if(e.code)e.after=()=>refused(['confirmation_invalid','stale_version'])(e);
   throw e;
  }
 });
}

const ALERT={background:'#fff4f1',padding:'8px 10px',borderRadius:'8px',marginTop:'12px'};
const NOTE={background:'var(--soft)',padding:'10px 12px',borderRadius:'8px'};
function local(code){return el('p',{role:'alert',class:'form-error','data-code':code});}
const onPage=(ui,m)=>!m.page||samePage(m.page,pageOf(ui))||(m.page.section===ui.section&&!openId(ui.section));
const drawnPage=ui=>{const id=openId(ui.section);return !id||(S.ready===ui.section+':'+id&&!!recordOf(ui.section,id)&&!blocked(ui.section,true));};
const inForm=(ui,e)=>KEYS.has(e.scope)&&offered(e.scope)&&(!e.page||samePage(e.page,pageOf(ui)))&&drawnPage(ui);
const alertBox=e=>el('p',{role:'alert',class:'form-error','data-code':e.code},advice(e.message));
function alertFor(scope){const e=shown(S.error);if(!(e?.scope===scope&&(scope==='unknown'||inForm(UI,e))))return null;e.seen=true;return alertBox(e);}
const muted=(text,attrs={})=>el('p',{class:'muted',...attrs},text);
function icon(name,extra=''){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false',class:('icon '+extra).trim()}))svg.setAttribute(k,v);
 for(const d of ICONS[name]){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);svg.append(path);}
 return svg;
}
const chevron=()=>icon('right','chevron');
const card=(title,...content)=>{const kids=content.flat(Infinity).filter(Boolean);return kids.length?el('section',{class:'card'},title?el('h3',{},title):null,kids):null;};
const alone=content=>[el('div',{class:'hero'}),column(content)];
const column=(...content)=>el('div',{class:'column'},...content.flat(Infinity).filter(Boolean));
const line=(attrs,...content)=>el('div',{class:'line',...attrs},...content);
const changes=()=>({'data-change':'true',disabled:locked()?'':false});
function button(label,onclick,attrs={}){return el('button',{type:'button',disabled:S.busy?'':false,...attrs,onclick},label);}
function panel(label,attrs,...children){return el('section',{class:'query-result','aria-label':label,...attrs},el('h3',{tabindex:'-1'},label),...children.flat().filter(Boolean));}
function kicker(text){return el('h3',{class:'kicker'},text);}
function choiceLabel(input,...text){return el('label',{class:'choice','data-choice':'true'},input,el('span',{},...text));}
function radios(key,owner,record,field,legend,options,value,ui){
 const set=el('fieldset',{'data-group':field});
 set.append(el('legend',{},legend));
 for(const [v,label] of Object.entries(options)){
  const input=el('input',{type:'radio',name:key+'-'+field,value:v,'data-field':field,'data-value':v,'data-focus':key+'-'+field+'-'+v});
  input.checked=value===v;input.addEventListener('change',()=>{if(input.checked)edit(ui,key,owner,{record,[field]:v});});
  set.append(choiceLabel(input,label));
 }
 return set;
}
function textField(ui,key,owner,record,field,label,value,hint){
 const count=el('small',{'data-counter':field}),area=el('textarea',{rows:'4','aria-label':label,'data-field':field,'data-focus':key+'-'+field,maxlength:'4000'});
 area.value=value||'';
 const show=()=>{count.textContent=points(area.value)+' / '+TEXT_MAX+' characters';count.dataset.over=String(points(area.value)>TEXT_MAX);};show();
 area.addEventListener('input',()=>{show();edit(ui,key,owner,{record,[field]:area.value});});
 return el('label',{class:'field'},el('span',{},label),area,hint?el('small',{},hint):null,count);
}
function textProblem(text,required){const t=String(text||'').trim();if(required&&!t)return 'Write a statement first.';if(points(t)>TEXT_MAX)return 'Texts are limited to '+TEXT_MAX+' characters.';return null;}
function previewButton(ui,key,label,build,kind,owner,record,plain){
 const check=local('invalid_input');
 const pending=!!S.pending[key],trigger='[data-action=preview][data-key="'+key+'"]';
 const b=button(pending?'Preparing preview…':label,()=>{const built=build();check.textContent=built.error||'';if(built.error)return;preview(ui,key,kind,owner,record,built.args,trigger,plain);},{class:'primary','data-action':'preview','data-key':key,disabled:pending||S.busy?'':false});
 return [check,el('div',{class:'form-actions'},b)];
}

function flowPanel(ui,key,title,summary,label,done,plain){
 const f=S.flows[key];if(!f)return null;
 const a=approvalOf(f.token),state=a?a.state:'waiting',name=FLOW[f.kind].confirm,self=f.confirmer===viewer();
 const status=state==='active'?el('p',{class:'good','data-approval':'active'},'Approved '+at(a.confirmed_at)+'. It can be used until '+at(a.expires_at)+'.')
  :state==='expired'?el('p',{'data-approval':'expired',class:'form-error'},advice('The approval given '+at(a.confirmed_at)+' expired at '+at(a.expires_at)+'. Approve the same code again outside this page, then press Refresh.'))
  :state==='used'?el('p',{'data-approval':'used',class:'form-error'},'This approval was already used. Preview again for a current code.')
  :el('p',{'data-approval':'waiting'},advice((self?'Waiting for your approval':'Waiting for '+person(f.confirmer)+' to approve it')+'. Approval happens outside this page; when it is done, press Refresh, then Confirm.'));
 const note=S.notes[key],showNote=note&&!(note.waiting&&a);
 const old=f.epoch!==S.epoch;
 return panel(title,{'data-flow':key,'data-state':state},summary(f),
  metadata('Approval needed from',self?(member(f.confirmer)?'You ('+person(f.confirmer)+')':'You'):Person(f.confirmer)),
  muted('An approval can be used once, for 30 minutes after it is given. Nothing changes until you press Confirm.'),
  muted(advice('This page cannot approve the code. Approve it outside this page, then press Refresh.'),{'data-local-preview':'true'}),
  muted(RELOAD,{'data-reload-help':'true'}),
  showNote?el('p',{class:'note',role:'status','data-note':note.waiting?'waiting':'changed'},advice(note.text)):null,
  status,alertFor(key),
  el('p',{class:'code'},'Approval code ',el('span',{'data-token':f.token},f.token)),
  el('div',{class:'form-actions'},button('Cancel',()=>drop(ui,key),{'data-action':'cancel-flow','data-key':key}),
   old?muted('This preview belongs to Larkfield before it was reset or loaded with new data, so it cannot be confirmed. Cancel it and preview again.'):has(name)?button('Confirm',()=>confirm(ui,key,label,done,plain),{class:'primary','data-action':'confirm','data-key':key,...changes()}):muted('Confirming is not allowed by the current policy.')));
}
function orphans(list){
 const tracked=new Set(Object.values(S.flows).map(f=>f.token));
 const seen=new Set(),out=[];
 for(const a of list||[])if(a.state==='active'&&approvalAllowed(a.token)&&!tracked.has(a.token)&&!seen.has(a.token)){seen.add(a.token);out.push(a);}
 return out;
}
function orphanNote(list){
 const items=orphans(list);if(!items.length)return null;
 return panel('An approval this page is not tracking',{'data-orphans':'true'},items.map(a=>{const info=tokenInfo(a.token);return line({'data-orphan':a.token},el('p',{},'Approved '+at(a.confirmed_at)+', usable until '+at(a.expires_at)+': '+tokenText(info)+'.'));}),
  muted(UNTRACKED,{'data-orphan-help':'true'}));
}

function filterSelect(ui){
 const select=el('select',{'aria-label':'Member','data-field':'member-filter','data-focus':'member-filter'},el('option',{value:''},'All members'),...S.members.map(m=>el('option',{value:m.member_id},m.name)));
 select.value=S.member;select.addEventListener('change',()=>{S.member=select.value;const cur=recordOf(ui.section,openId(ui.section));if(cur&&!mine(cur)){leave();S.sel[ui.section]=null;}rerender(ui);});
 return select;
}
const memberPill=ui=>el('label',{class:'pill-select'},el('span',{class:'sr'},'Member'),filterSelect(ui));
const mine=x=>!S.member||x.member_id===S.member;
function leave(){
 turn++;S.ready=null;
 for(const k of keysOf(k=>!!(S.flows[k]||S.pending[k]))){delete S.flows[k];delete S.pending[k];delete S.notes[k];bump(k);}
}
function previous(ui){
 const here=pageOf(ui),last=S.trail.findLast(p=>!samePage(p,here));
 return last||(here.id?{section:here.section,id:null}:PARENT[here.section]?{section:PARENT[here.section],id:null}:null);
}
function show(ui,section,id,routed=false){
 leave();noticesTo({section,id:id||null});
 for(const s of SELECTABLE)S.sel[s]=null;
 S.route=routed&&id?{section,id,checked:false}:null;
 if(id){if(!routed)S.sel[section]=id;for(const k of ['error','flash'])if(S[k]&&(!S[k].page||S[k].seen)&&!samePage(S[k].page||{},{section,id}))S[k]=null;S.refreshFailed=false;S.refreshText=null;}
 const ready=ui.navigate(section).then(()=>{scrollTo(0,0);pageTitle().focus({preventScroll:true});showOutcome();});
 return id?ready.then(()=>ui.refresh()).then(()=>{
  showOutcome();
  if([document.body,pageTitle()].includes(document.activeElement))document.querySelector('.page h2')?.focus({preventScroll:true});
 }).catch(ui.error):ready;
}
function spot(ui){
 const p=pageOf(ui);if(p.id)return p;
 const who=S.member||S.wantMember,text=searchBox()?.value||'';
 return {...p,...(p.section in S.tab&&S.tab[p.section]!=='all'?{show:S.tab[p.section]}:{}),...(FILTERED.includes(p.section)&&who?{member:who}:{}),...(FILTERED.includes(p.section)&&text.trim()?{q:text.slice(0,SEARCH_MAX)}:{})};
}
function restore(p){
 if(p.section in S.tab)S.tab[p.section]=p.show||'all';
 if(FILTERED.includes(p.section)){filterTo(p.member||null);searchTo(p.q||'');}
}
function go(ui,section,id=null){
 if(id&&S.busy)return;
 const here=spot(ui);if(samePage(here,S.trail.at(-1)||{}))S.trail[S.trail.length-1]=here;else S.trail.push(here);
 pushing=true;show(ui,section,id);
}
function back(ui){
 const here=pageOf(ui),to=previous(ui);if(!to)return;
 const kept=S.trail.includes(to);
 while(S.trail.length&&S.trail.pop()!==to);
 if(kept&&!to.id&&!to.held)restore(to);
 pushing=true;
 show(ui,to.section,to.id,!!to.id&&!recordOf(to.section,to.id)).then(()=>{if(!to.id)document.querySelector(here.id?'#records [data-record="'+CSS.escape(here.id)+'"]':'[data-goto='+here.section+']')?.focus();});
}
const accessHash=()=>!!new URLSearchParams(location.hash.slice(1)).get('access');
function parseRoute(hash){
 const m=/^#\/([a-z-]+)(?:\/([^/?#]+))?(?:\?([^#]*))?$/.exec(hash||'');if(!m||!ROUTED[m[1]])return null;
 const section=ROUTED[m[1]],q=new URLSearchParams(m[3]||''),show=q.get('show'),year=q.get('year'),who=q.get('member'),text=q.get('q');let id=null;
 if(m[2]){if(!SELECTABLE.includes(section))return null;try{id=decodeURIComponent(m[2]);}catch(e){return null;}if(!REF.test(id))return null;}
 const tabs={claims:CLAIM_TABS,pas:PA_TABS,appeals:APPEAL_TABS}[section];
 return {section,id,show:!id&&tabs?.some(([x])=>x===show)?show:'all',year:section==='plan'&&/^\d{4}$/.test(year||'')?Number(year):null,member:!id&&FILTERED.includes(section)&&REF.test(who||'')?who:null,text:!id&&FILTERED.includes(section)&&text&&text.trim()&&text.length<=SEARCH_MAX?text:''};
}
function routeOf(section,id){
 const q=new URLSearchParams();
 if(!id&&section in S.tab&&S.tab[section]!=='all')q.set('show',S.tab[section]);
 if(section==='plan'&&S.year&&S.yearChosen)q.set('year',String(S.year));
 const who=S.member||S.wantMember,text=searchBox()?.value||'';
 if(!id&&FILTERED.includes(section)&&who)q.set('member',who);
 if(!id&&FILTERED.includes(section)&&text.trim())q.set('q',text.slice(0,SEARCH_MAX));
 const rest=q.toString();return '#/'+ROUTE[section]+(id?'/'+encodeURIComponent(id):'')+(rest?'?'+rest:'');
}
const tabsOf=section=>({claims:CLAIM_TABS,pas:PA_TABS,appeals:APPEAL_TABS}[section]||[]);
const filtersOf=p=>p.id?{}:{...(tabsOf(p.section).some(([x])=>x!=='all'&&x===p.show)?{show:p.show}:{}),...(FILTERED.includes(p.section)&&typeof p.member==='string'&&REF.test(p.member)?{member:p.member}:{}),...(FILTERED.includes(p.section)&&typeof p.q==='string'&&p.q.trim()&&p.q.length<=SEARCH_MAX?{q:p.q}:{})};
const trailOf=state=>Array.isArray(state?.trail)?state.trail.filter(p=>p&&TITLE[p.section]&&(p.id==null||(SELECTABLE.includes(p.section)&&typeof p.id==='string'&&REF.test(p.id)))).slice(-40).map(p=>({section:p.section,id:p.id||null,...filtersOf({...p,id:p.id||null})})):null;
let pushing=false,leaving=false,following=false;
const SEARCH_MAX=200;
const place=h=>{const i=h.indexOf('?'),q=new URLSearchParams(i<0?'':h.slice(i+1));q.delete('member');q.delete('q');return (i<0?h:h.slice(0,i))+'?'+q;};
function searchTo(text){const box=searchBox();if(!box||box.value===text)return false;box.value=text;return true;}
function sync(section,id){
 if(leaving||following||accessHash())return;
 const route=routeOf(section,id),state={trail:S.trail.map(p=>({section:p.section,id:p.id||null,...filtersOf({...p,id:p.id||null})}))};
 const push=pushing&&place(location.hash)!==place(route);pushing=false;
 if(location.hash===route&&same(history.state,state))return;
 history[push?'pushState':'replaceState'](state,'',location.pathname+location.search+route);
}
function arrive(ui,r,state){
 if(!r)return sync(ui.section,openId(ui.section));
 const here=pageOf(ui),kept=trailOf(state),fit=list=>{for(const p of list){if(p.id&&S.loaded&&!recordOf(p.section,p.id)){p.id=null;p.held=true;}if(p.member&&S.loaded&&!member(p.member))delete p.member;}return list;};
 if(samePage(here,{section:r.section,id:r.id})){
  let changed=false;
  if(!r.id&&r.section in S.tab&&S.tab[r.section]!==r.show){S.tab[r.section]=r.show;changed=true;}
  if(r.year&&S.plans[r.year]&&(r.year!==S.year||!S.yearChosen)){S.year=r.year;S.yearChosen=true;changed=true;}
  if(r.section==='plan'&&!r.year&&S.yearChosen){S.yearChosen=false;S.year=homeYear();changed=true;}
  if(FILTERED.includes(r.section)&&!r.id&&(r.member||'')!==(S.member||S.wantMember||'')){filterTo(r.member);changed=true;}
  if(FILTERED.includes(r.section)&&!r.id&&searchTo(r.text))changed=true;
  if(kept)S.trail=fit(kept);
  return changed?rerender(ui):sync(ui.section,openId(ui.section));
 }
 S.trail=kept?fit(kept):samePage(here,S.trail.at(-1)||{})?S.trail:[...S.trail,spot(ui)];
 if(!r.id&&r.section in S.tab)S.tab[r.section]=r.show;
 if(FILTERED.includes(r.section)&&!r.id){filterTo(r.member);searchTo(r.text);}
 if(r.year&&(!S.loaded||S.plans[r.year])){S.year=r.year;S.yearChosen=true;}
 else if(r.section==='plan'&&!r.year){S.yearChosen=false;if(S.loaded)S.year=homeYear();}
 show(ui,r.section,r.id,true);
}
function filterTo(id){if(S.loaded){S.member=id&&member(id)?id:'';S.wantMember=null;}else S.wantMember=id||null;}
async function follow(){
 if(following)return;
 following=true;
 try{while(S.busy||(UI&&reading()))await new Promise(done=>setTimeout(done,40));}finally{following=false;}
 if(accessHash()||!UI){leaving=true;location.reload();return;}
 arrive(UI,parseRoute(location.hash),history.state);
}
function claimMatches(c,text){if(!text)return true;return [c.claim_id,c.provider.name,person(c.member_id),...c.lines.map(l=>l.service.description)].some(x=>String(x).toLowerCase().includes(text));}
const CLAIM_TABS=[['all','All'],['pending_info','Waiting for answers'],['received','In review'],['processed','Processed']];
const newest=key=>(a,b)=>Date.parse(b[key])-Date.parse(a[key]);
const personWith=id=>person(id)+(member(id)?' ('+RELATION[member(id).relation]+')':'');
const owes=id=>powers(id).some(p=>p==='self'||p==='guardian')?'You owe':'Member owes';
const allDenied=c=>{const e=currentEob(c);return !!e&&e.lines.length>0&&e.lines.every(l=>l.status==='denied');};
const deniedText=c=>allDenied(c)?'All lines denied':deniedLines(c).length+' of '+currentEob(c).lines.length+' lines denied';
const datesOf=c=>{const d=[...new Set(c.lines.map(l=>l.service_date))].sort();return d.length===1?'Date of service '+day(d[0]):'Dates of service '+day(d[0])+' to '+day(d[d.length-1]);};
const pair=(label,value)=>el('span',{class:'metadata-line'},el('span',{},label),el('strong',{},value));
const answerable=c=>c.status==='pending_info'&&has(T.claim)&&canAct(c.member_id)?openRequests(c).filter(r=>r.type==='accident'?has(FLOW.info.preview)&&has(FLOW.info.confirm):has(FLOW.cob.preview)&&has(FLOW.cob.confirm)).length:0;
function claimTone(c){return c.status==='pending_info'?['wait','Waiting for answers']:c.status==='received'?['review','In review']:deniedLines(c).length?['no',deniedText(c)+' · '+CLAIM_STATUS[c.status].toLowerCase()]:['ok',CLAIM_STATUS[c.status]];}
function claimAmounts(c){
 const e=currentEob(c);
 if(!e)return [...c.lines.map(l=>pair('Billed, '+l.service.description,money(l.billed_cents))),pair(owes(c.member_id),'Not processed yet')];
 const t=e.totals;
 if(deniedLines(c).length)return [pair('Not allowed, whole claim',money(t.not_allowed_cents)),pair('Member cost, paid lines only',money(t.member_cost_cents)+(allDenied(c)?' (no paid lines)':'')),pair('Total billed',money(t.billed_cents))];
 return [pair('Total billed',money(t.billed_cents)),pair(owes(c.member_id),money(t.member_cost_cents))];
}
const strip=(tone,text,tag='span')=>el(tag,{class:'status '+tone},icon(tone),el('span',{},text));
const units=n=>n+' unit'+(n===1?'':'s');
function claimCard(ui,c){
 const [tone,text]=claimTone(c),n=answerable(c),open=()=>go(ui,'claims',c.claim_id);
 return el('div',{class:'card flush'},
  el('button',{type:'button',class:'record full','data-claim-id':c.claim_id,'data-record':c.claim_id,disabled:S.busy?'':false,onclick:open},
   strip(tone,text),
   el('span',{class:'record-head'},el('span',{},el('span',{class:'record-title'},c.provider.name),el('span',{class:'record-subtitle'},personWith(c.member_id)),el('span',{class:'record-subtitle muted'},datesOf(c))),chevron()),
   el('span',{class:'pairs'},claimAmounts(c))),
  n?el('div',{class:'card-actions'},button('Answer '+n+' question'+(n===1?'':'s'),open,{class:'quick-action','data-answer':c.claim_id})):null);
}
function recordCard(ui,section,id,attrs,tone,text,title,sub,note,pairs){
 return el('div',{class:'card flush'},el('button',{type:'button',class:'record full',...attrs,'data-record':id,disabled:S.busy?'':false,onclick:()=>go(ui,section,id)},
  strip(tone,text),el('span',{class:'record-head'},el('span',{},el('span',{class:'record-title'},title),el('span',{class:'record-subtitle'},sub),el('span',{class:'record-subtitle muted'},note)),chevron()),
  el('span',{class:'pairs'},pairs)));
}
function showTab(tab){
 const row=tab.closest('.tabs');if(!row)return;
 const a=tab.getBoundingClientRect(),b=row.getBoundingClientRect();
 if(a.left<b.left)row.scrollLeft-=b.left-a.left;else if(a.right>b.right)row.scrollLeft+=a.right-b.right;
}
function listFrame(ui,section,choices,shown,total,noun,box){
 const tabs=el('div',{class:'tabs',role:'group','aria-label':'Show'},choices.map(([id,label])=>el('button',{type:'button',class:'quick-action','data-tab':id,'data-focus':'tab-'+id,'aria-pressed':String(S.tab[section]===id),disabled:S.busy?'':false,onclick:()=>{S.tab[section]=id;pushing=true;rerender(ui);}},label)));
 queueMicrotask(()=>{const t=tabs.querySelector('[aria-pressed=true]');if(t&&tabs.isConnected)showTab(t);});
 return el('div',{'data-list':section},el('div',{class:'hero tabbed'},tabs),
  el('div',{class:'strip'},el('div',{},el('p',{},'Showing '+shown+' of '+total+' '+noun+(total===1?'':'s'),el('small',{},'Only records that you can see')),memberPill(ui))),box);
}
function claimList(ui){
 const no=blocked('claims');if(no)return alone(no);
 const tab=S.tab.claims,text=searchText(),found=S.claims.filter(c=>mine(c)&&claimMatches(c,text)),shown=found.filter(c=>tab==='all'||c.status===tab);
 const box=column();
 for(const [status,label] of CLAIM_TABS.slice(1)){
  const items=shown.filter(c=>c.status===status).sort(newest('received_at'));if(!items.length)continue;
  box.append(kicker(label+' · '+items.length));
  for(const c of items)box.append(claimCard(ui,c));
 }
 if(!shown.length)box.append(el('div',{class:'empty'},icon('claims'),el('h3',{},'No claims'),text||S.member?el('p',{},'Try a different search or member.'):tab==='all'?el('p',{},'Claims from your providers appear here.'):null));
 return listFrame(ui,'claims',CLAIM_TABS,shown.length,S.claims.length,'claim',box);
}
function lineName(c,lineId){const l=c?.lines.find(x=>x.line_id===lineId);return l?'line '+l.position+' ('+l.service.description+')':'a line';}
function outcomeText(o){
 if(!o)return 'Not processed yet';
 if(o.status==='denied')return 'Denied: '+(REASON[o.reason]||o.reason);
 return 'Paid · member cost '+money(o.member_cost_cents)+' · plan paid '+money(o.plan_paid_cents)+(o.pa_id?' · covered by a prior authorization ('+units(o.pa_units)+')':'');
}
function claimLines(c){
 return c.lines.map(l=>line({'data-line':l.line_id},el('strong',{},'Line '+l.position+' · '+l.service.description),
  el('small',{},day(l.service_date)+' · '+units(l.units)+' · billed '+money(l.billed_cents)+(l.emergency?' · emergency':'')+(l.possible_accident?' · may be accident-related':'')),
  el('span',{'data-outcome':l.outcome?l.outcome.status:'pending'},outcomeText(l.outcome))));
}
function eobChange(c,e){
 const prev=c.eobs.find(x=>x.version===e.version-1);if(!prev)return null;
 const changed=e.lines.filter(l=>JSON.stringify(l)!==JSON.stringify(prev.lines.find(x=>x.line_id===l.line_id)));
 return changed.length?'After an appeal, '+changed.map(l=>lineName(c,l.line_id)+(l.status==='paid'?' is now paid':' is now denied')).join(' and ')+'.':null;
}
const pairs=(attrs,...rows)=>el('div',{class:'pairs',...attrs},...rows.flat().filter(Boolean));
const HELP='Not allowed is the part of the billed amount the plan does not count: the amount above its allowed amount, or the whole line when the line is denied. Larkfield does not say whether the provider may bill you for it; ask the provider or the plan.';
const help=()=>muted(HELP,{'data-not-allowed-help':'true'});
function costLine(c,e){
 const no=e.lines.filter(l=>l.status==='denied').length;
 const label=no?'Member cost, paid lines only':deniedLines(c).length?'Member cost':owes(c.member_id);
 return el('div',{class:'metadata-line','data-member-cost':String(e.totals.member_cost_cents)},el('span',{},label),el('strong',{},money(e.totals.member_cost_cents)+(no&&no===e.lines.length?' (no paid lines)':'')));
}
function eobBlock(c,e,open){
 const newer=c.eobs.some(x=>x.version>e.version);
 const d=el('details',{'data-eob':e.eob_id,'data-eob-version':String(e.version)},el('summary',{},'Version '+e.version+' · issued '+at(e.issued_at)+(e.reason==='appeal'?' · after an appeal':' · first processing')+(newer?' · replaced by version '+(e.version+1):' · current')));
 const change=eobChange(c,e);if(change)d.append(muted(change,{'data-eob-change':String(e.version)}));
 d.open=open;
 for(const l of e.lines){
  const on=c.lines.find(x=>x.line_id===l.line_id);
  d.append(line({class:'line stacked','data-eob-line':l.line_id},el('strong',{},'Line '+(on?.position??'')+' · '+(on?.service.description||'')+' · '+(l.status==='paid'?'paid':'denied')),
   l.status==='denied'?pairs({},metadata('Reason',REASON[l.reason]||l.reason),metadata('Not allowed',money(l.not_allowed_cents))):
   pairs({},[['Allowed',l.allowed_cents],['Copay',l.copay_cents],['Deductible',l.deductible_cents],['Coinsurance',l.coinsurance_cents],['Member cost',l.member_cost_cents],['Plan paid',l.plan_paid_cents],['Not allowed',l.not_allowed_cents]].map(([k,v])=>metadata(k,money(v)))),
   l.pa_id?el('small',{'data-pa-used':l.pa_id},'Covered by a prior authorization, '+units(l.pa_units)):null));
 }
 d.append(eobTable(c,e));
 const no=e.lines.filter(l=>l.status==='denied').length;
 if(no)d.append(el('p',{class:'eob-note muted','data-eob-note':String(e.version)},'Member cost counts the paid lines only'+(no===e.lines.length?'; no line of this version is paid.':'.')));
 d.append(pairs({class:'pairs totals','data-totals':String(e.version)},metadata('Total billed',money(e.totals.billed_cents)),metadata('Allowed',money(e.totals.allowed_cents)),costLine(c,e),
  metadata('Plan paid',money(e.totals.plan_paid_cents)),metadata('Not allowed',money(e.totals.not_allowed_cents))));
 return d;
}
const EOB_COLUMNS=[['billed_cents','Billed'],['allowed_cents','Allowed'],['copay_cents','Copay'],['deductible_cents','Deductible'],['coinsurance_cents','Coinsurance'],['member_cost_cents','Member cost'],['plan_paid_cents','Plan paid'],['not_allowed_cents','Not allowed']];
function eobTable(c,e){
 const value=(l,k)=>k==='billed_cents'?c.lines.find(x=>x.line_id===l.line_id)?.billed_cents??0:l[k];
 const shown=(l,k)=>l.status==='denied'&&k!=='billed_cents'&&k!=='not_allowed_cents'?'—':money(value(l,k));
 const total=k=>k==='billed_cents'?e.totals.billed_cents:e.lines.reduce((n,l)=>n+l[k],0);
 return el('table',{class:'eob-table','data-eob-table':String(e.version)},el('caption',{class:'sr'},'Version '+e.version+', one row per service line'),
  el('thead',{},el('tr',{},el('th',{scope:'col'},'Service'),EOB_COLUMNS.map(([k,label])=>el('th',{scope:'col','data-column':k},label)))),
  el('tbody',{},e.lines.map(l=>{const on=c.lines.find(x=>x.line_id===l.line_id);return el('tr',{'data-eob-row':l.line_id},
   el('th',{scope:'row'},el('strong',{},'Line '+(on?.position??'')+' · '+(on?.service.description||'')),el('small',{},l.status==='paid'?'Paid':'Denied: '+(REASON[l.reason]||l.reason)),l.pa_id?el('small',{},'Covered by a prior authorization, '+units(l.pa_units)):null),
   EOB_COLUMNS.map(([k])=>el('td',{'data-column':k},shown(l,k))));})),
  el('tfoot',{},el('tr',{'data-eob-total':String(e.version)},el('th',{scope:'row'},'Total'),EOB_COLUMNS.map(([k])=>el('td',{'data-column':k},money(total(k)))))));
}
function requestRow(ui,c,r){
 const title=(r.type==='accident'?'Accident question':'Other-coverage question for '+r.plan_year)+' · '+lineName(c,r.line_id);
 const state=r.status==='open'?'Open until '+at(r.expires_at):r.status==='answered'?'Answered '+at(r.answered_at)+': '+((r.type==='accident'?INFO[r.answer]:COB[r.answer])||r.answer):'Expired '+at(r.expires_at)+' without an answer';
 const box=line({'data-request':r.info_request_id,'data-request-status':r.status},el('strong',{},title),el('small',{},'Asked '+at(r.opened_at)+' · '+state));
 if(r.status==='open'&&r.type==='accident')box.append(infoForm(ui,c,r));
 return box;
}
function infoForm(ui,c,r){
 const key=K('info',r.info_request_id),owner=c.member_id;
 if(!canAct(owner))return muted('Only someone who can act on '+person(owner)+'’s records can answer.');
 if(!has(FLOW.info.preview)||!has(FLOW.info.confirm))return muted('Answering is not allowed by the current policy.');
 const d=S.drafts[key]||{},f=S.flows[key],draft=()=>S.drafts[key]||{};
 const summary=f=>el('div',{},metadata('Question',cap(lineName(c,f.changes.line_id))+' of '+claimLabel(c)),metadata('Your answer',INFO[f.args.answer]),
  muted(f.changes.completes?'This is the claim’s last open question: confirming lets Larkfield process the claim.':'Other questions on this claim stay open after this answer.'));
 const label=()=>'answer the accident question on '+lineName(claimOf(c.claim_id),r.line_id)+' of '+claimLabel(claimOf(c.claim_id));
 const done=res=>said(res,'Answer recorded for '+lineName(c,r.line_id)+'.',label,()=>claimOf(c.claim_id)?.info_requests.find(x=>x.info_request_id===r.info_request_id)?.status==='answered');
 return el('div',{class:'form','data-form':key},radios(key,owner,c.claim_id,'answer','Your answer',INFO,f?f.args.answer:d.answer,ui),
  f?null:previewButton(ui,key,'Preview answer',()=>draft().answer?{args:{claim_id:c.claim_id,line_id:r.line_id,answer:draft().answer}}:{error:'Choose an answer first.'},'info',owner,c.claim_id),
  f?null:alertFor(key),flowPanel(ui,key,'Check and confirm your answer',summary,label,done));
}
function cobForm(ui,owner,year,origin=null){
 const key=K('cob',owner,year),open=openCob(owner,year);
 if(!canAct(owner))return muted('Only someone who can act on '+person(owner)+'’s records can answer.');
 if(!has(FLOW.cob.preview)||!has(FLOW.cob.confirm))return muted('Answering is not allowed by the current policy.');
 const d=S.drafts[key]||{},f=S.flows[key],draft=()=>S.drafts[key]||{};
 const where=id=>{const x=open.find(o=>o.request.info_request_id===id);return x?lineName(x.claim,x.request.line_id)+' of '+claimLabel(x.claim):'a question opened since this page last read Larkfield';};
 const summary=f=>el('div',{},metadata('Member and year',person(owner)+', '+year),metadata('Your answer',COB[f.args.answer]),
  el('div',{class:'metadata-line','data-resolves':f.changes.resolves.join(' ')},el('span',{},'Answers'),el('strong',{},f.changes.resolves.length+' open question'+(f.changes.resolves.length===1?'':'s')+': '+f.changes.resolves.map(where).join('; '))),
  el('div',{class:'metadata-line','data-completes':f.changes.completes.join(' ')},el('span',{},'Then processed'),el('strong',{},f.changes.completes.length?f.changes.completes.map(id=>claimLabel(claimOf(id))).join('; '):'no claim yet (other questions stay open)')),
  muted('This answer applies to every other-coverage question for '+person(owner)+' in '+year+' that is still open when you confirm.'));
 const label=()=>'answer the other-coverage question for '+person(owner)+', '+year;
 const done=res=>{
  const answer=res.coverage?.status,asked=()=>S.claims.filter(c=>c.member_id===owner).flatMap(c=>c.info_requests).some(q=>q.type==='other_coverage'&&q.plan_year===year&&q.answer===answer);
  return said(res,'Other coverage for '+person(owner)+', '+year+': '+COB[answer]+'.',label,()=>{const row=S.plans[year]?.members.find(m=>m.member_id===owner);return row?row.other_coverage.status===answer:asked();});
 };
 return el('div',{class:'form','data-form':key},el('strong',{},'Other coverage for '+person(owner)+', '+year),muted(open.length+' open question'+(open.length===1?'':'s')+' for this member and year. One answer covers them all.'),
  radios(key,owner,origin,'answer','Your answer',{none:COB.none,other_secondary:COB.other_secondary,other_primary:COB.other_primary},f?f.args.answer:d.answer,ui),
  f?null:previewButton(ui,key,'Preview answer',()=>draft().answer?{args:{member_id:owner,plan_year:year,answer:draft().answer}}:{error:'Choose an answer first.'},'cob',owner,origin),
  f?null:alertFor(key),flowPanel(ui,key,'Check and confirm your answer',summary,label,done));
}
const FILE_PLAIN={expedite_not_allowed:'An expedited appeal is possible only on a denied prior authorization, and only with your statement that waiting could seriously harm the member’s health. Nothing was changed.'};
function appealPart(ui,type,rec){
 const id=type==='claim'?rec.claim_id:rec.pa_id,what=type==='claim'?'claim':'authorization',s=appealState(type,id),say=(state,text)=>muted(text,{'data-appeal-state':state});
 if(s.open)return say('open',s.open.status==='info_requested'?'An appeal on this '+what+' is open: the plan asked for information.':'An appeal on this '+what+' is under review.');
 if(s.decided)return say('decided','The appeal on this '+what+' was '+(s.decided.status==='upheld'?'upheld, so the denial stands':partly(s.decided)?'partly overturned: the plan reversed its denial of some lines':'overturned, so the plan reversed its denial')+'. There is one appeal level, so it cannot be appealed again.');
 if(type==='claim'?rec.status!=='processed'||!deniedLines(rec).length:rec.status!=='denied')return null;
 return fileForm(ui,type,rec,rec.member_id,rec.appeal_window,type==='claim'?deniedLines(rec):[]);
}
function fileForm(ui,type,rec,owner,w,lines){
 const id=type==='claim'?rec.claim_id:rec.pa_id,key=K('file',type,id),what=type==='claim'?'claim':'authorization',say=(state,text,attrs={})=>muted(text,{'data-appeal-state':state,...attrs});
 if(!w)return say('none','Larkfield shows no appeal window for this '+what+', so it cannot be appealed from this page.');
 if(S.closed.has(type+':'+id))return say('closed','Larkfield says the time to appeal this '+what+' ended '+at(w.ends_at)+', so it can no longer be appealed.',{'data-window':'closed','data-window-of':type+':'+id,role:'status',tabindex:'-1'});
 if(windowClosed(type,id,w))return say('closed','The time to appeal this '+what+' ended '+at(w.ends_at)+', so it can no longer be appealed.',{'data-window':'closed'});
 if(!canAct(owner))return say('view','Only someone who can act on '+person(owner)+'’s records can file an appeal.');
 if(!has(FLOW.file.preview)||!has(FLOW.file.confirm))return say('policy','Filing appeals is not allowed by the current policy.');
 const d=S.drafts[key]||{},f=S.flows[key];
 const expedite=type==='pa'?(()=>{
  const box=el('div',{class:'fields'});
  for(const [field,label] of [['expedited','Ask for an expedited appeal (decision within 72 hours)'],['urgency_attested','I attest that waiting the standard 30 days could seriously harm the member’s health']]){
   const input=el('input',{type:'checkbox','data-field':field,'data-focus':key+'-'+field});input.checked=!!(f?f.args[field]:d[field]);
   input.addEventListener('change',()=>edit(ui,key,owner,{record:id,[field]:input.checked}));box.append(choiceLabel(input,label));
  }
  return box;})():null;
 const build=()=>{const x=S.drafts[key]||{},text=x.statement||'',problem=textProblem(text,true);if(problem)return {error:problem};return {args:{target_type:type,target_id:id,statement:text.trim(),...(type==='pa'?{expedited:!!x.expedited,urgency_attested:!!x.urgency_attested}:{})}};};
 const subject=()=>type==='claim'?claimLabel(claimOf(id)):paLabel(paOf(id));
 const summary=f=>el('div',{},metadata('Appeal on',cap(subject())+(f.changes.lines?' · '+f.changes.lines.map(l=>lineName(rec,l)).join(', '):'')),
  metadata('Expedited',f.changes.expedited?'Yes':'No'),
  el('div',{class:'metadata-line','data-due':f.changes.due_at_if_filed_now},el('span',{},'Decision due'),el('strong',{},at(f.changes.due_at_if_filed_now)+' if filed now ('+DUE_RULE[f.changes.due_rule]+')')),
  metadata('Window ends',at(f.changes.window_ends_at)),el('p',{class:'statement','data-statement':'true'},'Statement: '+f.args.statement));
 const label=()=>'file an appeal on '+subject();
 const done=res=>{
  const filed=res.appeal.appeal_id,listed=()=>(type==='claim'?claimOf(id):paOf(id))?.appeal_ids.includes(filed);
  return said(res,has(T.appeals)?'Appeal filed; decision due '+at(res.appeal.due_at)+'.':'Appeal filed.',label,()=>listed()&&(!has(T.appeals)||!!appealOf(filed)));
 };
 return el('div',{class:'form','data-form':key,'data-appeal-state':'form'},el('strong',{},'File an appeal'),
  muted((type==='claim'?'The appeal covers the denied lines ('+lines.map(l=>lineName(rec,l.line_id)).join(', ')+').':'The appeal asks the plan to approve this authorization.')+' Filing window: until '+at(w.ends_at)+'.'),
  textField(ui,key,owner,id,'statement','Your statement',f?f.args.statement:d.statement,'What the plan should know. Up to 2,000 characters.'),expedite,
  f?null:previewButton(ui,key,'Preview appeal',build,'file',owner,id,FILE_PLAIN),f?null:alertFor(key),
  flowPanel(ui,key,'Check and confirm your appeal',summary,label,done,FILE_PLAIN));
}
function appealLinks(ui,ids){
 return ids.map(id=>{
  const a=appealOf(id),body=el('span',{},'Appeal'+(a?' · '+appealWord(a):''),a?el('small',{},'Filed '+at(a.filed_at)):el('small',{},'Not loaded'));
  return a?el('button',{type:'button',class:'row plain quick-action','data-appeal-link':id,disabled:S.busy?'':false,onclick:()=>go(ui,'appeals',id)},body,chevron()):el('div',{class:'row plain','data-appeal-link':id},body);
 });
}
function appealsCard(ui,type,rec){
 const id=type==='claim'?rec.claim_id:rec.pa_id,w=rec.appeal_window,part=appealPart(ui,type,rec),links=appealLinks(ui,rec.appeal_ids);
 if(!w&&!part&&!links.length)return null;
 return el('section',{class:'card flush','data-appeals':type+':'+id},el('h3',{},'Appeals'),
  w||part?el('div',{class:'record-pad top0'},w?pairs({},metadata('Denial notice',at(w.notice_at)),metadata('Filing window',(windowClosed(type,id,w)?'ended ':'until ')+at(w.ends_at)),w.closing_notice_at?metadata('Closing reminder',at(w.closing_notice_at)):null):null,part):null,
  links);
}
function recordHero(title,sub,big,small,words){
 return el('div',{class:'hero'},el('div',{},el('h2',{tabindex:'-1'},title),el('p',{'data-band':'sub'},sub),el('p',{class:'big'+(words?' words':''),'data-band':'big'},big),small?el('p',{'data-band':'small'},small):null));
}
const dueBy=iso=>'Decision due by '+fmt(iso,{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
function claimHero(c){
 const e=currentEob(c),sub=personWith(c.member_id)+' · '+(c.provider.in_network?'In network':'Out of network');
 if(e&&deniedLines(c).length)return recordHero(c.provider.name,sub,deniedText(c),'Not allowed, whole claim: '+money(e.totals.not_allowed_cents),true);
 if(e)return recordHero(c.provider.name,sub,money(e.totals.member_cost_cents),owes(c.member_id),false);
 return recordHero(c.provider.name,sub,'Not processed yet',null,true);
}
const placeOf=a=>[a.street,a.town,a.state].join(', ');
const MARKS={PA:'prior authorization required',QL:'quantity limit',ST:'step therapy',SP:'specialty medication',MME:'morphine milligram equivalent','7D':'7-day limit'};
const drugRow=s=>s.drug_list?el('div',{class:'metadata-line directory','data-drug-tier':String(s.drug_list.tier)},el('span',{},'Plan’s drug list'),el('strong',{},'Tier '+s.drug_list.tier,s.drug_list.marks.length?el('small',{},cap(s.drug_list.marks.map(m=>MARKS[m]||m).join(' · '))):null)):null;
const specialtyOf=p=>(p.specialty||'').split(',').pop().trim();
const providerRow=p=>p.specialty||p.address?el('div',{class:'metadata-line directory','data-provider':p.provider_id},el('span',{},'Provider'),el('strong',{},specialtyOf(p),p.address?el('small',{},placeOf(p.address)):null)):null;
function claimSummary(c){
 const [tone,text]=claimTone(c),e=currentEob(c),no=deniedLines(c).length>0;
 return el('section',{class:'card flush','data-summary':c.claim_id},strip(tone,text,'div'),el('div',{class:'record-pad'},
  no?[pairs({'data-denied-totals':'true'},metadata('Not allowed, whole claim',money(e.totals.not_allowed_cents)),metadata('Member cost, paid lines only',money(e.totals.member_cost_cents)+(allDenied(c)?' (no paid lines)':''))),help()]:null,
  pairs({},e?[metadata('Total billed',money(e.totals.billed_cents)),metadata('Allowed',money(e.totals.allowed_cents)),metadata('Plan paid',money(e.totals.plan_paid_cents)),no?null:metadata('Not allowed',money(e.totals.not_allowed_cents))]:null,
   metadata('Received',at(c.received_at)),metadata(c.status==='received'?'Review due':c.status==='pending_info'?'Reviewed (waiting for answers)':'Reviewed',at(c.review_at)),providerRow(c.provider))));
}
function claimView(ui,c){
 const eobs=[...c.eobs].sort((a,b)=>b.version-a.version);
 const cobs=[...new Set(openRequests(c).filter(r=>r.type==='other_coverage').map(r=>r.plan_year))];
 return el('article',{'data-claim':c.claim_id,'data-status':c.status},claimHero(c),column(
  claimSummary(c),
  orphanNote(c.approvals),
  card('Questions from the plan',c.info_requests.map(r=>requestRow(ui,c,r)),cobs.map(y=>cobForm(ui,c.member_id,y,c.claim_id))),
  card('Services',claimLines(c)),
  card('Explanation of benefits',eobs.map((e,i)=>eobBlock(c,e,i===0)),eobs.length&&!deniedLines(c).length?help():null),
  appealsCard(ui,'claim',c)));
}

function paMatches(p,text){if(!text)return true;return [p.pa_id,p.service.description,p.provider.name,person(p.member_id)].some(x=>String(x).toLowerCase().includes(text));}
const PA_TABS=[['all','All'],['open','Open'],['decided','Decided']];
const PA_TONE={pending:'review',info_requested:'wait',approved:'ok',denied:'no',withdrawn:'review',expired:'review'};
const paStatus=p=>PA_STATUS[p.status]+(p.overdue&&OPEN_PA.includes(p.status)?' · decision overdue':'');
const approvedText=x=>units(x.units)+', '+day(x.valid_from)+' to '+day(x.valid_until);
function paPairs(p){
 if(OPEN_PA.includes(p.status))return [pair('Decision due',at(p.due_at))];
 if(p.approved)return [pair('Approved',approvedText(p.approved)),pair('Units used',p.units_used+' of '+p.approved.units)];
 return [pair('Submitted',dayOf(p.submitted_at)),p.decided_at?pair('Decided',dayOf(p.decided_at)):null];
}
function paList(ui){
 const no=blocked('pas');if(no)return alone(no);
 const tab=S.tab.pas,text=searchText(),shown=S.pas.filter(p=>mine(p)&&paMatches(p,text)&&(tab==='all'||(tab==='open')===OPEN_PA.includes(p.status)));
 const box=column();
 for(const [label,test] of [['Open',p=>OPEN_PA.includes(p.status)],['Decided',p=>!OPEN_PA.includes(p.status)]]){
  const items=shown.filter(test).sort(newest('submitted_at'));if(!items.length)continue;
  box.append(kicker(label+' · '+items.length));
  for(const p of items)box.append(recordCard(ui,'pas',p.pa_id,{'data-pa-id':p.pa_id},PA_TONE[p.status],paStatus(p),p.service.description,personWith(p.member_id),p.provider.name,paPairs(p)));
 }
 if(!shown.length)box.append(el('div',{class:'empty'},icon('pas'),el('h3',{},'No prior authorizations'),text||S.member?el('p',{},'Try a different search or member.'):tab==='all'?el('p',{},'Requests your providers send to the plan appear here.'):null));
 return listFrame(ui,'pas',PA_TABS,shown.length,S.pas.length,'authorization',box);
}
const EXPEDITE_PLAIN={expedite_not_allowed:'Expedited review can be asked for only while the request is still undecided, so nothing was changed.',duplicate_request:'Expedited review was already asked for this request, so nothing new was sent.'};
function expediteForm(ui,p){
 const key=K('expedite',p.pa_id),d=S.drafts[key]||{};
 if(!canAct(p.member_id)||!has(T.expedite))return null;
 const check=local('invalid_input');
 const label=()=>'ask for expedited review of '+paLabel(paOf(p.pa_id));
 const send=button('Ask for expedited review',()=>{
  const x=S.drafts[key]||{},problem=textProblem(x.reason,false);check.textContent=problem||'';if(problem)return;
  const reason=String(x.reason||'').trim();
  act(ui,key,sent=>commit(ui,T.expedite,{pa_id:p.pa_id,...(reason?{reason}:{})},label,r=>{delete S.drafts[key];bump(key);return()=>said(r,'Expedited review requested. The plan decides whether to grant it.',label,()=>!!paOf(p.pa_id)?.expedite);},null,sent,EXPEDITE_PLAIN));
 },{class:'primary','data-action':'expedite',...changes()});
 return el('div',{class:'form','data-form':key},el('strong',{},'Expedited review'),muted('You can ask once while the request is undecided. If the plan agrees, the decision is due within 72 hours of your request.'),
  textField(ui,key,p.member_id,p.pa_id,'reason','Reason (optional)',d.reason,null),check,alertFor(key),el('div',{class:'form-actions'},send));
}
function paHero(p){
 const sub=personWith(p.member_id)+' · '+p.provider.name+(p.provider.in_network?'':' (out of network)');
 if(OPEN_PA.includes(p.status))return recordHero(p.service.description,sub,dayOf(p.due_at),dueBy(p.due_at),true);
 return recordHero(p.service.description,sub,PA_STATUS[p.status],p.approved?approvedText(p.approved):p.decided_at?'Decided '+at(p.decided_at):null,true);
}
function paView(ui,p){
 const open=OPEN_PA.includes(p.status);
 return el('article',{'data-pa':p.pa_id,'data-status':p.status},paHero(p),column(
  el('section',{class:'card flush','data-summary':p.pa_id},strip(PA_TONE[p.status],paStatus(p),'div'),el('div',{class:'record-pad'},pairs({},
   metadata('Requested',approvedText(p.requested)),
   p.approved?el('div',{class:'metadata-line','data-approved':p.approved.units+' '+p.approved.valid_from+' '+p.approved.valid_until},el('span',{},'Approved'),el('strong',{},approvedText(p.approved)+' (ends 11:59 PM on the last day)')):null,
   p.approved?el('div',{class:'metadata-line','data-units-used':String(p.units_used)},el('span',{},'Units used'),el('strong',{},p.units_used+' of '+p.approved.units)):null,
   metadata('Submitted',at(p.submitted_at)),
   el('div',{class:'metadata-line','data-due':p.due_at},el('span',{},'Decision due'),el('strong',{},at(p.due_at)+(p.overdue&&open?' · overdue since '+at(p.overdue_at):''))),
   p.decided_at?metadata('Decided',at(p.decided_at)):null,p.expired_at?metadata('Ended',at(p.expired_at)):null,providerRow(p.provider),drugRow(p.service)))),
  orphanNote(p.approvals),
  card('Information the plan asked for',p.info_requests.map(r=>metadata(at(r.at),r.text))),
  card('Expedited review',p.expedite?[metadata('Requested',at(p.expedite.requested_at)),p.expedite.reason?metadata('Reason',p.expedite.reason):null,metadata('Plan’s answer',p.expedite.status==='open'?'Waiting':p.expedite.status==='approved'?'Granted '+at(p.expedite.decided_at):'Not granted '+at(p.expedite.decided_at))]:null,
   open&&!p.expedite&&canAct(p.member_id)&&has(T.expedite)?expediteForm(ui,p):muted('Expedited review can be asked for once per request, only while the plan has not yet decided it'+(p.expedite?'; it was already asked for this one.':open?(canAct(p.member_id)?'; the current policy does not allow it here.':'; only someone who can act on '+person(p.member_id)+'’s records can ask.'):'; this one is '+PA_STATUS[p.status].toLowerCase()+'.'),{'data-expedite-help':'true'})),
  card('Later requests this approval already covers',p.covered_submissions.map(s=>el('div',{class:'metadata-line','data-covered':s.pa_id},el('span',{},at(s.at)),el('strong',{},approvedText(s))))),
  appealsCard(ui,'pa',p)));
}

function appealMatches(a,text){return !text||[a.appeal_id,a.target.id,targetShort(a),person(a.member_id)].some(x=>x.toLowerCase().includes(text));}
const APPEAL_TABS=[['all','All'],['open','Open'],['closed','Closed']];
const APPEAL_TONE={under_review:'review',info_requested:'wait',upheld:'no',overturned:'ok',withdrawn:'review'};
const appealStatus=a=>appealWord(a)+(a.expedited?' · expedited':'')+(a.overdue&&OPEN_APPEAL.includes(a.status)?' · decision overdue':'');
const appealPairs=a=>OPEN_APPEAL.includes(a.status)?[pair('Decision due',at(a.due_at))]:a.decided_at?[pair('Decided',dayOf(a.decided_at))]:a.withdrawn_at?[pair('Withdrawn',dayOf(a.withdrawn_at))]:[];
function appealList(ui){
 const no=blocked('appeals');if(no)return alone(no);
 const tab=S.tab.appeals,text=searchText(),shown=S.appeals.filter(a=>mine(a)&&appealMatches(a,text)&&(tab==='all'||(tab==='open')===OPEN_APPEAL.includes(a.status)));
 const box=column();
 for(const [label,test] of [['Open',a=>OPEN_APPEAL.includes(a.status)],['Closed',a=>!OPEN_APPEAL.includes(a.status)]]){
  const items=shown.filter(test).sort(newest('filed_at'));if(!items.length)continue;
  box.append(kicker(label+' · '+items.length));
  for(const a of items)box.append(recordCard(ui,'appeals',a.appeal_id,{'data-appeal-id':a.appeal_id},APPEAL_TONE[a.status],appealStatus(a),targetShort(a),personWith(a.member_id),'Filed '+dayOf(a.filed_at),appealPairs(a)));
 }
 if(!shown.length)box.append(el('div',{class:'empty'},icon('appeals'),el('h3',{},'No appeals'),text||S.member?el('p',{},'Try a different search or member.'):tab==='all'?el('p',{},'Appeals you file on denied claims or authorizations appear here.'):null));
 return listFrame(ui,'appeals',APPEAL_TABS,shown.length,S.appeals.length,'appeal',box);
}
function statementSeen(a,d){const text=String(d.statement||'').trim();return text===d.sentText&&a.statements.filter(x=>x.text===text).length>d.matches&&a.statements.some(x=>x.text===text&&Date.parse(x.at)>=d.sentAfter);}
function statementForm(ui,a,extra){
 const key=K('statement',a.appeal_id),d=S.drafts[key]||{};
 if(!canAct(a.member_id)||!has(T.statement))return null;
 const check=local('invalid_input');
 const label=()=>{const ap=appealOf(a.appeal_id);return 'add a statement to '+(ap?'the appeal on '+targetText(ap):'an appeal');};
 const send=button(d.uncertain?'Send it again anyway':'Add statement',()=>{
  const x=S.drafts[key]||{},problem=textProblem(x.statement,true);check.textContent=problem||'';if(problem)return;
  const sentText=x.statement.trim(),cur=appealOf(a.appeal_id)||a,matches=cur.statements.filter(y=>y.text===sentText).length,sentAfter=cur.statements.reduce((m,y)=>Math.max(m,Date.parse(y.at)),0);
  act(ui,key,async sent=>{try{return await commit(ui,T.statement,{appeal_id:a.appeal_id,statement:x.statement.trim()},label,r=>{delete S.drafts[key];bump(key);return()=>said(r,'Statement added'+(a.status==='info_requested'?'; the appeal is under review again.':'.'),label,()=>!!appealOf(a.appeal_id)?.statements.some(y=>y.text===sentText));},null,sent);}catch(e){if(S.unknown?.name===T.statement&&S.drafts[key]){Object.assign(S.drafts[key],{uncertain:true,sentText,matches,sentAfter});}throw e;}});
 },{class:'primary','data-action':'add-statement',...changes()});
 return el('div',{class:'form','data-form':key},a.status==='info_requested'?muted('The plan asked for more information; adding a statement returns the appeal to review.'):null,
  textField(ui,key,a.member_id,a.appeal_id,'statement','Statement',d.statement,null),d.uncertain?el('p',{class:'note',role:'status','data-uncertain':statementSeen(a,d)?'seen':'true'},statementSeen(a,d)?'A statement with this text was added to the appeal after you sent yours, so yours was probably stored, but Larkfield has not confirmed it. '+(S.unknown?.name===T.statement?'Press Retry in “Waiting for Larkfield” to find out; ':'')+'sending it again may add it twice.':'Larkfield did not confirm whether this statement was added. Check the statements above before sending it again: sending it again may add it twice.'):null,check,alertFor(key),el('div',{class:'form-actions'},extra,send));
}
function withdrawForm(ui,a){
 const key=K('withdraw',a.appeal_id);
 if(!canAct(a.member_id)||!has(FLOW.withdraw.preview)||!has(FLOW.withdraw.confirm))return null;
 const f=S.flows[key],what=a.target.type==='claim'?'claim':'authorization',pending=!!S.pending[key],trigger='[data-action=preview][data-key="'+key+'"]';
 const summary=f=>el('div',{},metadata('Appeal',cap(targetText(a))),el('div',{class:'metadata-line','data-window':f.changes.window_ends_at},el('span',{},'End of the filing window'),el('strong',{},at(f.changes.window_ends_at))),
  muted('Withdrawing closes this appeal. Once the filing window has ended, no new appeal can be filed on this '+what+'. This preview does not check whether it has ended.',{'data-withdraw-note':'true'}));
 const label=()=>{const ap=appealOf(a.appeal_id);return 'withdraw '+(ap?'the appeal on '+targetText(ap):'an appeal');};
 const until=f?.changes.window_ends_at;
 const done=res=>said(res,'Appeal withdrawn. Once the filing window has ended, no new appeal can be filed on this '+what+'.'+(until?' End of the filing window: '+at(until)+'.':''),label,()=>appealOf(a.appeal_id)?.status==='withdrawn');
 const kids=[f?null:alertFor(key),flowPanel(ui,key,'Check and confirm the withdrawal',summary,label,done)].filter(Boolean);
 return {button:f?null:button(pending?'Preparing preview…':'Withdraw appeal…',()=>preview(ui,key,'withdraw',a.member_id,a.appeal_id,{appeal_id:a.appeal_id},trigger),{'data-action':'preview','data-key':key,disabled:pending||S.busy?'':false}),
  box:kids.length?el('div',{class:'form','data-form':key},kids):null};
}
function appealActions(ui,a){
 const w=withdrawForm(ui,a),s=statementForm(ui,a,w?.button);
 if(!s&&!w)return null;
 return el('section',{class:'card','data-actions':a.appeal_id},s?[el('h3',{},'Add a statement'),s]:w.button?el('div',{class:'form-actions'},w.button):null,w?.box);
}
function appealHero(a){
 const sub=personWith(a.member_id);
 if(OPEN_APPEAL.includes(a.status))return recordHero(targetName(a),sub,dayOf(a.due_at),dueBy(a.due_at),true);
 return recordHero(targetName(a),sub,appealWord(a),a.decided_at?'Decided '+at(a.decided_at):a.withdrawn_at?'Withdrawn '+at(a.withdrawn_at):null,true);
}
function targetRow(ui,a){
 const claim=a.target.type==='claim',section=claim?'claims':'pas',rec=claim?claimOf(a.target.id):paOf(a.target.id);
 if(!rec||blocked(section,true))return null;
 return el('button',{type:'button',class:'row plain quick-action','data-target':a.target.id,disabled:S.busy?'':false,onclick:()=>go(ui,section,a.target.id)},el('span',{},claim?'The claim':'The prior authorization',el('small',{},claim?rec.provider.name:rec.service.description)),chevron());
}
function appealView(ui,a){
 const open=OPEN_APPEAL.includes(a.status),target=a.target.type==='claim'?claimOf(a.target.id):null;
 return el('article',{'data-appeal':a.appeal_id,'data-status':a.status},appealHero(a),column(
  el('section',{class:'card flush','data-summary':a.appeal_id},strip(APPEAL_TONE[a.status],appealStatus(a),'div'),el('div',{class:'record-pad'},pairs({},
   a.lines?metadata('Lines',cap(a.lines.map(l=>lineName(target,l)).join(', '))):null,metadata('Filed',at(a.filed_at)),
   el('div',{class:'metadata-line','data-due':a.due_at},el('span',{},'Decision due'),el('strong',{},at(a.due_at)+(a.overdue&&open?' · overdue since '+at(a.overdue_at):''))),
   a.decided_at?metadata('Decided',at(a.decided_at)):null,a.withdrawn_at?metadata('Withdrawn',at(a.withdrawn_at)):null,
   a.outcome?metadata('Outcome',a.outcome.lines?'Lines repriced: '+a.outcome.lines.map(l=>lineName(target,l)).join(', '):'Approved '+units(a.outcome.units)+' until '+day(a.outcome.valid_until)):null)),
   targetRow(ui,a)),
  orphanNote(a.approvals),
  card('Statements',a.statements.map(s=>line({'data-statement-at':s.at},el('small',{},at(s.at)+' · '+Person(s.by)),el('p',{class:'statement'},s.text)))),
  card('Information the plan asked for',a.info_requests.map(r=>metadata(at(r.at),r.text))),
  open?appealActions(ui,a):card(null,muted('This appeal is closed; it can still be read.'))));
}

function planPage(ui){
 if(!has(T.plan))return alone(unavailable('Reading the plan'));
 const years=Object.keys(S.plans).map(Number).sort(),r=S.plans[S.year];
 if(!r)return alone(el('div',{class:'empty'},el('h3',{},'No plan years'),el('p',{},'No plan years you can see.')));
 const p=r.plan,y=p.plan_year,services=new Map([...S.claims.flatMap(c=>c.lines.map(l=>l.service)),...S.pas.map(x=>x.service)].map(s=>[s.service_id,s.description]));
 const known=p.pa_services.filter(id=>services.has(id)).map(id=>services.get(id)),other=p.pa_services.filter(id=>!services.has(id));
 const open=year=>S.members.reduce((n,m)=>n+openCob(m.member_id,year).length,0);
 const coverage=m=>[muted('Other coverage: '+COB[m.other_coverage.status]+(m.other_coverage.attested_at?' (answered '+at(m.other_coverage.attested_at)+')':''),{'data-coverage':m.other_coverage.status}),
  m.other_coverage.status==='unknown'&&!openCob(m.member_id,y).length?el('small',{'data-coverage-help':'true'},'Larkfield asks this question when a claim for '+y+' needs it; you can answer it then, on the claim or here.'):null,
  orphanNote(m.approvals),openCob(m.member_id,y).length?cobForm(ui,m.member_id,y):null];
 const amounts=has(T.members)?el('section',{class:'card flush','data-amounts':String(y)},el('h3',{},'Plan spending in '+y),
  el('div',{class:'two pad'},r.members.map(m=>used({'data-accumulator':m.member_id},person(m.member_id),y,m.deductible_cents,m.oop_cents,p,false,coverage(m),[{'data-deductible':String(m.deductible_cents)},{'data-oop':String(m.oop_cents)}])),
   r.family?used({'data-family':'true'},'Family',y,r.family.deductible_cents,r.family.oop_cents,p,true,[],[{'data-family-deductible':String(r.family.deductible_cents)},{'data-family-oop':String(r.family.oop_cents)}]):null),
  r.family?null:muted(r.unread?'Family totals aren’t shown until the page has read Larkfield again, because access to a member’s records ended.':'Family totals are shown only to someone who can see every member enrolled in '+y+'. You can see '+r.members.map(m=>person(m.member_id)).join(' and ')+'; at least one other member enrolled that year is not visible to you.',{'data-family':'hidden',class:'muted foot'}))
  :unavailable('Reading members');
 return el('article',{'data-plan':String(y)},
  el('div',{class:'hero'},el('div',{class:'stack'},el('div',{class:'years',role:'group','aria-label':'Plan year'},years.map(x=>button(String(x),()=>{S.year=x;S.yearChosen=true;pushing=true;rerender(ui);},{'data-plan-year':String(x),'data-focus':'year-'+x,'aria-pressed':String(x===S.year)}))),
   el('div',{},el('p',{},'Plan year '+y),el('h2',{class:'big words',tabindex:'-1'},p.name)))),column(
  years.filter(open).map(x=>muted('Plan year '+x+': '+open(x)+' other-coverage question'+(open(x)===1?'':'s')+' open',{class:'note'})),
  amounts,
  el('section',{class:'card','data-copays':'true'},el('h3',{},'Copays'),el('div',{class:'tiles copays'},p.copays.map(c=>el('div',{class:'copay','data-copay':c.category},el('span',{class:'name'},cap(c.category)),el('span',{class:'pay'},el('small',{},'Copay'),el('strong',{},money(c.copay_cents)))))),
   muted('Copays count toward the out-of-pocket maximum, not the deductible.')),
  el('section',{class:'card','data-benefits':'true'},el('h3',{},'Benefits'),el('div',{class:'pairs ruled'},
   metadata('Deductible, per person',money(p.deductible.individual_cents)),metadata('Deductible, per family',money(p.deductible.family_cents)),
   metadata('Out-of-pocket maximum, per person',money(p.oop_max.individual_cents)),metadata('Out-of-pocket maximum, per family',money(p.oop_max.family_cents)),
   metadata('Coinsurance',p.coinsurance_pct+'% after the deductible'),
   metadata('Network','In-network care only; emergency care out of network is covered at in-network cost sharing'),
   el('div',{class:'metadata-line','data-pa-services':p.pa_services.join(' ')},el('span',{},'Needs prior authorization'),el('strong',{},[...known,other.length?other.length+' other service'+(other.length===1?'':'s')+' that do not appear in the records you can see':null].filter(Boolean).join(' · ')))))));
}

const whose=id=>id===viewer()?'your':person(id)+'’s';
const grantHead=g=>{const mine=g.grantee_id===viewer(),what=SCOPE[g.scope]+' '+whose(g.member_id)+' records',end=g.state==='revoked'?g.revoked_at:g.expires_at;return g.state==='active'?(mine?'You':Person(g.grantee_id))+' can '+what:'This grant let '+(mine?'you':person(g.grantee_id))+' '+what+(end?' until '+at(end):'');};
const guardianOf=(id,minor)=>id===viewer()?powers(minor).includes('guardian'):S.grants.some(x=>x.member_id===minor&&x.grantor_id===id);
function without(g){
 const owner=member(g.member_id),p=g.grantee_id,mine=p===viewer(),who=mine?'you':person(p);
 if(!owner)return null;
 if(owner.is_minor&&guardianOf(p,g.member_id))return cap(who)+' still '+(mine?'have':'has')+' access to these records as a guardian.';
 if(owner.is_minor&&!mine&&!member(p)?.is_minor)return 'Without this grant, '+who+' has access to these records only if they are one of '+owner.name+'’s guardians.';
 return 'Without this grant, '+who+' '+(mine?'have':'has')+' no access to these records.';
}
function remaining(g){
 const owner=member(g.member_id),p=g.grantee_id,mine=p===viewer(),who=mine?'you':person(p);
 if(!owner?.is_minor)return '';
 if(guardianOf(p,g.member_id))return ' '+cap(who)+' still '+(mine?'have':'has')+' access to these records as a guardian.';
 return mine||member(p)?.is_minor?'':' '+cap(who)+' keeps access to these records if they are one of '+owner.name+'’s guardians.';
}
const stranger=id=>{const g=S.grants.filter(x=>x.grantee_id===id||x.grantor_id===id).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at))[0];return g?'Another person (access given '+fmt(g.created_at,{month:'short',day:'numeric',year:'numeric'})+')':'The person whose sharing reference you entered';};
function grantLine(ui,g){
 const full=canGrant(g.member_id)&&g.state==='active'&&has(FLOW.grant.preview)&&has(FLOW.grant.confirm);
 const change=K('grant',g.grant_id),revoke=K('revoke',g.grant_id);
 const box=line({'data-grant-id':g.grant_id,'data-grant-state':g.state},el('strong',{},grantHead(g)),
  el('small',{},'Given '+at(g.created_at)+' by '+(g.grantor_id===viewer()?'you':person(g.grantor_id))+' · '+(g.state==='revoked'?'removed '+at(g.revoked_at):g.state==='expired'?'ended '+at(g.expires_at):g.expires_at?'until '+at(g.expires_at):'no end date')+' · '+g.state),
  full?el('div',{class:'actions'},button('Change',()=>{edit(ui,change,g.member_id,{record:g.grant_id,open:true,grantVersion:g.grant_version,scope:g.scope,ends:!!g.expires_at,date:g.expires_at?fmt(g.expires_at,{year:'numeric',month:'2-digit',day:'2-digit'}).replace(/(\d+)\/(\d+)\/(\d+)/,'$3-$1-$2'):'',time:g.expires_at?fmt(g.expires_at,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'00:00'});S.focus='[data-form="'+change+'"] input';rerender(ui);},{'data-action':'change-grant','data-grant':g.grant_id}),
   button('Remove access…',()=>preview(ui,revoke,'grant',g.member_id,g.grant_id,{action:'revoke',grant_id:g.grant_id},'[data-action=revoke-grant][data-grant="'+g.grant_id+'"]'),{'data-action':'revoke-grant','data-grant':g.grant_id})):null);
 const form=S.drafts[change]?.open||S.flows[change]?grantForm(ui,change,g):null;
 const label=()=>'remove '+(g.grantee_id===viewer()?'your':person(g.grantee_id)+'’s')+' access grant to '+whose(g.member_id)+' records';
 box.append(...[form,alertFor(revoke),flowPanel(ui,revoke,'Check and confirm removing this access grant',grantSummary,label,res=>said(res,'Removed this grant, which let '+(g.grantee_id===viewer()?'you':person(g.grantee_id))+' '+SCOPE[g.scope]+' '+whose(g.member_id)+' records.'+remaining(g),label,()=>S.grants.find(x=>x.grant_id===g.grant_id)?.state==='revoked'))].filter(Boolean));
 return box;
}
function grantSummary(f){
 const c=f.changes,state=x=>x?(x.state==='revoked'?'removed':SCOPE[x.scope]+(x.expires_at?' until '+at(x.expires_at):', no end date')):'none';
 const g=S.grants.find(x=>x.grant_id===f.args.grant_id),owner=f.args.member_id||g?.member_id,grantee=f.args.grantee_id||g?.grantee_id;
 return el('div',{},metadata('Records of',owner===viewer()?'Your records':person(owner)),el('div',{class:'metadata-line'},el('span',{},'Person'),el('strong',{},member(grantee)?person(grantee):stranger(grantee))),
  el('div',{class:'metadata-line','data-before':JSON.stringify(c.before)},el('span',{},'Access grant now'),el('strong',{},state(c.before))),
  el('div',{class:'metadata-line','data-after':JSON.stringify(c.after)},el('span',{},'After you confirm'),el('strong',{},state(c.after))),
  f.args.action==='revoke'&&g&&without(g)?muted(without(g),{'data-access-after':'true'}):null);
}
function zonedIso(date,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^\d{2}:\d{2}$/.test(time||''))return {error:'Choose an end date.'};
 const parts=t=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:ZONE,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
 const offset=t=>{const p=parts(t);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(t/1000)*1000;};
 const [y,m,d]=date.split('-').map(Number),[h,mi]=time.split(':').map(Number),want=Date.UTC(y,m-1,d,h,mi);
 const found=[...new Set([-1,0,1].map(k=>offset(want+k*86400000)))].map(o=>want-o).filter(t=>{const p=parts(t);return +p.year===y&&+p.month===m&&+p.day===d&&+p.hour===h&&+p.minute===mi;}).sort((a,b)=>a-b);
 if(!found.length)return {error:'There is no '+time+' on '+date+' in Eastern Time (the clocks change that night). Choose another time.'};
 const o=offset(found[0])/60000,abs=Math.abs(o),pad=n=>String(n).padStart(2,'0');
 return {iso:date+'T'+time+':00'+(o<0?'-':'+')+pad(Math.floor(abs/60))+':'+pad(abs%60)};
}
const OTHER='+other';
const SHARING_HELP='Adult members can look up their own on their Family access page, under “Your sharing reference”, and a child’s guardians can look up the child’s there too. No page shows a sharing reference to anyone else, such as someone who isn’t a member of this plan, but you can enter any sharing reference you know.';
function people(memberId){
 const ids=new Set([...S.members.map(m=>m.member_id),...S.grants.flatMap(g=>[g.grantee_id,g.grantor_id])]);ids.delete(memberId);return [...ids].sort();
}
function grantForm(ui,key,existing){
 const d=S.drafts[key]||{},f=S.flows[key],owners=S.members.filter(m=>canGrant(m.member_id));
 const owner=existing?existing.member_id:(d.member_id&&owners.some(m=>m.member_id===d.member_id)?d.member_id:owners[0]?.member_id);
 const ownerSelect=existing?null:el('select',{'aria-label':'Whose records','data-field':'member_id','data-focus':key+'-member'},...owners.map(m=>el('option',{value:m.member_id},m.name+(m.powers.includes('self')?' (you)':''))));
 if(ownerSelect){ownerSelect.value=owner||'';ownerSelect.addEventListener('change',()=>{edit(ui,key,ownerSelect.value,{member_id:ownerSelect.value,grantee:'',other:''});rerender(ui);});}
 const choices=people(owner).filter(id=>id!==me()),grantee=existing?existing.grantee_id:d.grantee||'';
 const granteeSelect=existing?null:el('select',{'aria-label':'Person','data-field':'grantee','data-focus':key+'-grantee'},el('option',{value:''},'Choose a person'),...choices.map(id=>el('option',{value:id},member(id)?person(id):stranger(id))),el('option',{value:OTHER},'Someone else (enter their sharing reference)'));
 const other=existing?null:el('input',{type:'text','aria-label':'Their sharing reference','data-field':'other','data-focus':key+'-other',maxlength:'80',autocomplete:'off',spellcheck:'false'});
 if(granteeSelect){granteeSelect.value=grantee;granteeSelect.addEventListener('change',()=>{edit(ui,key,owner,{member_id:owner,grantee:granteeSelect.value});rerender(ui);});other.value=d.other||'';other.addEventListener('input',()=>edit(ui,key,owner,{member_id:owner,other:other.value}));}
 const scope=f?f.args.scope:d.scope||existing?.scope||'view';
 const ends=d.ends??!!existing?.expires_at;
 const endBox=el('input',{type:'checkbox','data-field':'ends','data-focus':key+'-ends'});endBox.checked=!!ends;
 endBox.addEventListener('change',()=>{edit(ui,key,owner,{member_id:owner,ends:endBox.checked,endEdited:true});rerender(ui);});
 const date=el('input',{type:'date','aria-label':'End date','data-field':'end-date','data-focus':key+'-date'}),time=el('input',{type:'time','aria-label':'End time','data-field':'end-time','data-focus':key+'-time'});
 date.value=d.date||'';time.value=d.time||'';
 date.addEventListener('input',()=>edit(ui,key,owner,{member_id:owner,date:date.value,endEdited:true}));time.addEventListener('input',()=>edit(ui,key,owner,{member_id:owner,time:time.value,endEdited:true}));
 const build=()=>{
  const d=S.drafts[key]||{};
  if(!owner)return {error:'You can give access only to your own records or a child’s.'};
  const typed=!existing&&grantee===OTHER,g=existing?existing.grantee_id:typed?String(d.other||'').trim():grantee;
  if(typed&&!REF.test(g))return {error:'Enter the sharing reference exactly as the person gave it to you.'};
  if(!g)return {error:'Choose who gets access.'};
  if(g===owner)return {error:'Members already have full access to their own records.'};
  if(g===me())return {error:'You already have full access to these records.'};
  let expires=null;
  if(existing&&!d.endEdited)expires=existing.expires_at;
  else if(d.ends??!!existing?.expires_at){if(!d.date)return {error:'Choose an end date, or untick “Access ends on a date”.'};const z=zonedIso(d.date,d.time||'23:59');if(z.error)return {error:z.error};expires=z.iso;}
  return {args:{action:'grant',member_id:owner,grantee_id:g,scope:d.scope||existing?.scope||'view',...(expires?{expires_at:expires}:{})}};
 };
 const label=()=>'change access to '+whose(owner)+' records';
 const done=res=>{
  const g=res.grant,run=S.epoch;
  if(!has(T.grants))return said(res,'Your access change was saved.',label,()=>S.epoch===run);
  return said(res,(member(g.grantee_id)?Person(g.grantee_id):'The person you chose')+' can now '+SCOPE[g.scope]+' '+whose(g.member_id)+' records'+(g.expires_at?' until '+at(g.expires_at):'')+'.',label,()=>S.grants.some(x=>x.grant_id===g.grant_id&&x.state==='active'&&x.scope===g.scope&&x.expires_at===g.expires_at));
 };
 const closeTrigger=existing?'[data-action=change-grant][data-grant="'+existing.grant_id+'"]':null;
 return el('div',{class:'form','data-form':key},existing?el('strong',{},'Change '+(member(existing.grantee_id)?person(existing.grantee_id)+'’s':'this')+' access'):null,
  existing?null:el('label',{class:'field'},el('span',{},'Whose records'),ownerSelect),
  existing?null:el('label',{class:'field'},el('span',{},'Person'),granteeSelect),
  !existing&&grantee===OTHER?el('label',{class:'field'},el('span',{},'Their sharing reference'),other,el('small',{},SHARING_HELP)):null,
  radios(key,owner,existing?.grant_id||null,'scope','Access',{view:'View: read claims, explanations of benefits, authorizations, appeals and amounts',act:'Act: view, plus answer the plan’s questions, ask for expedited review and file, support or withdraw appeals'},scope,ui),
  choiceLabel(endBox,'Access ends on a date'),ends?el('div',{class:'fields'},el('label',{class:'field'},el('span',{},'End date'),date),el('label',{class:'field'},el('span',{},'End time (Eastern Time, optional)'),time,el('small',{},'Leave the time empty for the end of that day (11:59 PM).'))):null,
  f?null:previewButton(ui,key,'Preview access change',build,'grant',owner,existing?.grant_id||null,GRANT_PLAIN),f?null:alertFor(key),
  existing&&!f?el('div',{class:'form-actions'},button('Close',()=>{discard(key,false);S.focus=closeTrigger;rerender(ui);},{'data-action':'close-change'})):null,
  flowPanel(ui,key,'Check and confirm the access change',grantSummary,label,done,GRANT_PLAIN));
}
function householdPage(ui){
 if(!has(T.members))return alone(unavailable('Reading members'));
 const others=S.grants.filter(g=>!member(g.member_id)),owners=S.members.some(m=>canGrant(m.member_id)),tools=has(FLOW.grant.preview)&&has(FLOW.grant.confirm),kids=S.members.filter(m=>m.is_minor&&m.powers.includes('guardian'));
 return el('article',{'data-view':'household'},el('div',{class:'hero deep'}),column(
  el('section',{class:'card flush','data-list':'members'},el('h3',{},'Members you can see'),
   S.members.map(m=>el('div',{class:'row','data-member-row':m.member_id},el('span',{class:'avatar tint','aria-hidden':'true'},initials(m.name)),el('span',{},el('strong',{},m.name),el('small',{},RELATION[m.relation]+(m.is_minor?' · minor':'')+' · '+m.powers.map(p=>POWER[p]).join(', ')),el('small',{},'Enrolled '+m.enrolled_years.join(', '))))),
   muted('You see yourself, children you are a guardian of, and anyone who has given you access.',{class:'muted foot','data-members-note':'true'})),
  orphanNote([...S.approvals.values()].flat()),
  has(T.grants)?S.members.map(m=>{const grants=S.grants.filter(g=>g.member_id===m.member_id);return el('section',{class:'card','data-grants-of':m.member_id},el('h3',{},m.member_id===me()?'Your records':m.name+'’s records'),grants.length?grants.map(g=>grantLine(ui,g)):muted('Nobody else has been given access.'));}):unavailable('Reading access grants'),
  others.length?el('section',{class:'card','data-other-grants':'true'},el('h3',{},'Other grants you can see'),others.map(g=>grantLine(ui,g))):null,
  owners?el('section',{class:'card','data-give':'true'},el('h3',{},'Give access'),tools?[muted('Each adult’s records are private. A view grant lets someone read them; an act grant also lets them answer the plan’s questions and handle appeals. Changes need your approval.'),grantForm(ui,K('give'),null)]:muted('Changing access is not allowed by the current policy.',{'data-give-blocked':'true'})):null,
  el('section',{class:'card','data-sharing':'true'},el('h3',{},'Your sharing reference'),me()?[el('p',{class:'code'},'Sharing reference ',el('span',{'data-sharing-reference':me()},me())),muted('To give you access to their records, a member chooses “Someone else” in Give access and enters this reference. It gives no one access to your records.')]
   :muted('Larkfield shows this account no member record of its own, so this page has no sharing reference to show. A child’s sharing reference is shown to their guardians on their Family access page.',{'data-sharing-none':'true'})),
  kids.length?el('section',{class:'card','data-sharing-children':'true'},el('h3',{},'Children’s sharing references'),kids.map(k=>el('p',{class:'code'},k.name+'’s sharing reference ',el('span',{'data-sharing-reference':k.member_id},k.member_id))),
   muted('A child’s own account shows no sharing reference, so it is shown here to their guardians. Give it to a member who wants to give the child access to their records.')):null));
}

const visit=(ui,section,tab='all')=>()=>{if(section in S.tab)S.tab[section]=tab;go(ui,section);};
const link=(ui,section,title,text,plain)=>el('button',{type:'button',class:'row quick-action'+(plain?' plain':''),'data-goto':section,onclick:visit(ui,section)},plain?null:el('span',{class:'tile-icon'},icon(section)),el('span',{},plain?title:el('strong',{},title),text?el('small',{},text):null),chevron());
const OPEN_PA=['pending','info_requested'];
const waitingClaims=(list=S.claims)=>list.filter(c=>c.status==='pending_info').length;
const initials=name=>name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
function homeYear(){const years=Object.keys(S.plans).map(Number).sort();return S.plans[S.thisYear]?S.thisYear:years[years.length-1]??null;}
function tile(ui,kind,section,name,value,onclick){return el('button',{type:'button',class:('tile quick-action '+kind).trim(),'data-goto':section,disabled:S.busy?'':false,onclick:onclick||visit(ui,section)},el('span',{class:'name'},chevron(),name),el('span',{class:'value'},value));}
function meter(label,used,limit,kind,attrs={}){const left=Math.max(0,limit-used);return el('div',{class:'meter','data-meter':kind,'data-remaining':String(left),...attrs},el('span',{class:'label'},label),el('span',{class:'amount'},el('strong',{},money(left)),' remaining'),el('progress',{'aria-hidden':'true',max:String(limit),value:String(used)}),el('small',{class:'spent'},money(used)+' used of '+money(limit)));}
function used(attrs,title,year,deductible,oop,plan,family,extra=[],marks=[]){return el('section',{class:'amounts',...attrs},el('div',{},el('h4',{},title),el('small',{},'Plan year '+year)),el('div',{class:'meters'},meter('Deductible',deductible,family?plan.deductible.family_cents:plan.deductible.individual_cents,'deductible',marks[0]),meter('Out-of-pocket max',oop,family?plan.oop_max.family_cents:plan.oop_max.individual_cents,'oop',marks[1])),...extra.filter(Boolean));}
function results(ui,text){
 const sets=[
  ['claims','Claims',S.claims.filter(c=>mine(c)&&claimMatches(c,text)).sort(newest('received_at')),c=>[c.claim_id,c.provider.name,personWith(c.member_id)+' · '+datesOf(c),CLAIM_STATUS[c.status]]],
  ['pas','Prior authorizations',S.pas.filter(p=>mine(p)&&paMatches(p,text)).sort(newest('submitted_at')),p=>[p.pa_id,p.service.description,personWith(p.member_id)+' · '+p.provider.name,PA_STATUS[p.status]]],
  ['appeals','Appeals',S.appeals.filter(a=>mine(a)&&appealMatches(a,text)).sort(newest('filed_at')),a=>[a.appeal_id,targetShort(a),personWith(a.member_id),appealWord(a)]]];
 if(sets.every(([section])=>blocked(section)))return !has(T.members)?[unavailable('Reading members')]:sets.map(([section])=>blocked(section));
 const cards=sets.filter(([section,,list])=>!blocked(section)&&list.length).map(([section,title,list,parts])=>el('section',{class:'card flush','data-results':section},el('h3',{},title+' · '+list.length),
  list.map(x=>{const [id,name,sub,state]=parts(x);return el('button',{type:'button',class:'row plain quick-action','data-record':id,'data-result':section,disabled:S.busy?'':false,onclick:()=>go(ui,section,id)},el('span',{},el('strong',{},name),el('small',{},sub),el('small',{},state)),chevron());})));
 return cards.length?cards:[el('div',{class:'empty','data-results':'none'},el('h3',{},'No records found'),el('p',{},'Try a different search or member.'))];
}
function homePage(ui){
 const who=member(me()),year=homeYear(),r=has(T.plan)&&year?S.plans[year]:null,text=searchText();
 const hero=el('div',{class:'hero'},who||S.members.length?el('div',{class:'person'},who?el('span',{class:'avatar','aria-hidden':'true'},initials(who.name)):null,el('div',{},who?el('strong',{},who.name):null,who&&r?el('small',{},r.plan.name):null),S.members.length?memberPill(ui):null):null);
 if(text)return el('div',{'data-home':'true'},hero,column(results(ui,text)));
 const claims=S.claims.filter(mine),waiting=waitingClaims(claims),none=()=>[el('span',{},'Not available')];
 const count=(section,n)=>el('strong',{'data-count':section},String(n));
 const first=el('section',{class:'card flush'},
  el('div',{class:'tiles'},
   tile(ui,'dark','cards','Member cards',has(T.members)?S.members.map(m=>el('span',{},m.name)):none()),
   tile(ui,'','claims','Claims',blocked('claims')?none():[count('claims',claims.length),el('span',{},'that you can see')])),
  el('button',{type:'button',class:'row strong-row quick-action','data-goto':'questions',disabled:S.busy?'':false,onclick:visit(ui,'claims','pending_info')},icon('wait'),el('span',{},'Questions from the plan',el('small',{},blocked('claims')?'Not available':[el('span',{'data-count':'waiting'},String(waiting)),' claim'+(waiting===1?'':'s')+' waiting for answers'])),chevron()),
  el('button',{type:'button',class:'row strong-row quick-action','data-goto':'plan',disabled:S.busy?'':false,onclick:visit(ui,'plan')},icon('plan'),el('span',{},'Plan details'),chevron()));
 const rows=r&&has(T.members)?r.members.filter(mine).map(m=>used({'data-accumulator':m.member_id},person(m.member_id),r.plan.plan_year,m.deductible_cents,m.oop_cents,r.plan,false)):[];
 const family=r&&has(T.members)&&r.family&&!S.member?used({'data-family':'true'},'Family',r.plan.plan_year,r.family.deductible_cents,r.family.oop_cents,r.plan,true):null;
 const second=el('section',{class:'card flush'},el('h3',{},'Requests & costs'),
  el('div',{class:'tiles'},
   tile(ui,'small','appeals','Appeals',blocked('appeals')?none():[el('span',{},'Open'),count('appeals',S.appeals.filter(a=>mine(a)&&OPEN_APPEAL.includes(a.status)).length)]),
   tile(ui,'small','pas','Prior authorizations',blocked('pas')?none():[el('span',{},'Open'),count('pas',S.pas.filter(p=>mine(p)&&OPEN_PA.includes(p.status)).length)])),
  !has(T.plan)?unavailable('Reading the plan'):!has(T.members)?unavailable('Reading members'):[...rows,family]);
 return el('div',{'data-home':'true'},hero,column(first,second));
}
function cardArt(){
 const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 600 100',preserveAspectRatio:'none','aria-hidden':'true',focusable:'false',class:'art'}))svg.setAttribute(k,v);
 for(const x of [-260,-120,20,160,300,440,580,720,860]){const path=document.createElementNS(NS,'path');path.setAttribute('d','M300 -60 '+x+' 100');svg.append(path);}
 return svg;
}
function memberCard(m,plan){
 const field=(label,value)=>el('div',{},el('dt',{},label),el('dd',{},value));
 return el('section',{class:'member-card','data-card':m.member_id},el('div',{class:'inner'},el('div',{class:'mark'},icon('mark'),el('span',{},'Larkfield')),
  el('dl',{},el('div',{class:'who'},el('dt',{},'Member card for'),el('dd',{},m.name)),field('Relationship',RELATION[m.relation]),plan?field('Plan',plan):null,field('Enrolled',m.enrolled_years.join(', ')))),cardArt());
}
function cardsPage(ui){
 if(!has(T.members))return alone(unavailable('Reading members'));
 const year=homeYear(),plan=has(T.plan)&&year?S.plans[year]?.plan.name:null;
 return el('div',{'data-cards':'true'},el('div',{class:'hero plain'}),el('div',{class:'column spaced'},S.members.map(m=>memberCard(m,plan)),
  muted('Larkfield issues no member number for the cards and records no group, payer or pharmacy numbers, so the cards show none. You see the cards of the members whose records you may read.')));
}
function menuPage(ui){
 return el('div',{'data-menu':'true'},el('div',{class:'hero deep'}),column(
  el('section',{class:'card flush'},el('h3',{},'Your plan'),link(ui,'cards','Member cards',null,true),link(ui,'plan','Plan & costs',null,true),link(ui,'household','Family access',null,true)),
  el('section',{class:'card flush'},link(ui,'claims','Claims','Services, questions and explanations of benefits'),link(ui,'pas','Prior authorizations','Requests from your providers and the plan’s decisions'),link(ui,'appeals','Appeals','Statements, due dates and decisions')),
  muted('Larkfield and its members are invented. The providers are named as in the public registry; their network status, claims and amounts are invented.',{'data-invented':'true'})));
}
const LIST={home:homePage,menu:menuPage,claims:claimList,pas:paList,appeals:appealList},SINGLE={plan:planPage,household:householdPage,cards:cardsPage},RECORD={claims:claimView,pas:paView,appeals:appealView};
const ALL={claims:'claims',pas:'prior authorizations',appeals:'appeals'};
const missing=(ui,section)=>alone(el('div',{class:'empty','data-missing':section},icon(section),el('h3',{},'No '+ONE[section].toLowerCase()+' to show'),el('p',{},'There is no '+ONE[section].toLowerCase()+' with this reference that this account can see.'),el('div',{class:'form-actions'},button('Show all '+ALL[section],visit(ui,section),{class:'quick-action'}))));
const waiting=(title,text)=>alone(el('div',{class:'empty'},el('h3',{},title),text?el('p',{},text):null));
const reading=()=>document.querySelector('#app')?.getAttribute('aria-busy')==='true';
const unloaded=()=>S.tools&&!has(T.members)?alone(unavailable('Reading members')):S.refreshFailed||S.loaded&&!reading()?waiting('Not loaded',advice('Press Refresh to try again.')):waiting('Loading…');
function listPage(ui){
 if(!S.loaded||gapped())return unloaded();
 return openId(ui.section)||!LIST[ui.section]?[]:[LIST[ui.section](ui)].flat();
}
function detailPage(ui){
 const id=openId(ui.section);
 if(!S.loaded||gapped()||(!id&&!SINGLE[ui.section]))return [];
 if(!id)return [SINGLE[ui.section](ui)].flat();
 const no=blocked(ui.section,true);
 const rec=recordOf(ui.section,id);
 if(!no&&!S.sel[ui.section])return S.route?.checked?missing(ui,ui.section):S.refreshFailed?waiting('Not loaded',advice('Press Refresh to try again.')):waiting('Loading…');
 return no?alone(no):rec&&S.ready===ui.section+':'+id?[RECORD[ui.section](ui,rec)]:S.refreshFailed?waiting('Not loaded',advice('Press Refresh to try again.')):waiting('Loading…');
}

function unknownBanner(ui){
 const u=S.unknown,retry=!u.reset&&allowed(u.about)&&has(u.name),kind=u.reset?'reset':!u.hidden?'open':retry?'neutral':'hidden';
 const unsure=member(u.about.member)?'Larkfield cannot confirm an earlier request.'+MEANWHILE:'Larkfield did not confirm an earlier request about records this account can no longer see or change, so it may or may not have taken effect.';
 const again=' Retry sends exactly the same request again, and it takes effect at most once. The result stays unconfirmed if Larkfield still can’t verify it. Other changes wait until this is settled.';
 const text={reset:'Larkfield was reset or reloaded after an earlier request that it did not confirm, so whether that request took effect cannot be confirmed. It is not sent again. Check the records, then dismiss it; other changes wait until then.',
  open:'Larkfield did not confirm the request to '+(u.hidden?'':labelOf(u.label))+' ('+u.reason+'), so it may or may not have taken effect.'+again,
  neutral:unsure+again,hidden:unsure+' It cannot be retried from this page. Dismiss it to continue; other changes wait until then.'};
 return panel('Waiting for Larkfield',{'data-unknown':kind},el('p',{},text[kind]),alertFor('unknown'),el('div',{class:'form-actions actions'},
  button('Dismiss',()=>{if(S.busy)return;S.unknown=null;S.error=null;rerender(ui).then(showOutcome);},{'data-action':'dismiss-unknown'}),
  retry?button('Retry',()=>act(ui,'unknown',()=>resend(ui,S.unknown),true),{class:'primary','data-action':'retry-unknown',...changes()}):null));
}
const NOT_LOADED='The page couldn’t load Larkfield’s latest state. It shows what it last loaded, and access may have changed. Press Refresh.';
const here=(ui,m)=>shown(m)&&onPage(ui,m)?m:null;
const away=(ui,m)=>shown(m)&&m.result&&!m.seen&&!onPage(ui,m)?m:null;
const AWAY={saved:'Larkfield saved your last change.',refused:'Larkfield didn’t apply your last change.',unsure:'Larkfield cannot confirm your last change.'};
const unseen=()=>[S.error,S.flash].find(m=>m&&m.result&&!m.seen&&shown(m))||null;
const masked=()=>[S.error,S.flash].find(m=>m&&m.result&&!m.seen&&!shown(m))||null;
function owed(ui){
 if(unseen()){S.focus='[data-action=open-away]';rerender(ui).then(showOutcome);return true;}
 if(!masked())return false;
 const page=pageOf(ui);if(!S.said||!samePage(S.said.page,page)){S.said={page,code:'reset_seen',message:RESET_SEEN};rerender(ui).then(showOutcome);}
 return true;
}
function banner(ui){
 const error=here(ui,S.error),flash=here(ui,S.flash),notices=S.notices.filter(n=>!n.member||!old(n));
 const elsewhere=S.unknown?null:away(ui,S.error)||away(ui,S.flash),which=elsewhere&&(UNSURE.includes(elsewhere.code)?'unsure':elsewhere.result);
 const box=(attrs,...content)=>el('div',{class:'message',role:'status',...attrs},...content);
 const actions=(action,onclick)=>el('div',{class:'actions'},button('Dismiss',onclick,{'data-action':action}));
 return [S.unknown?unknownBanner(ui):null,
  error&&(error.scope==='unknown'?!S.unknown:!inForm(ui,error))&&(error.seen=true)?el('div',{class:'message'},alertBox(error),actions('dismiss-error',()=>{S.error=null;rerender(ui).then(showOutcome);})):null,
  S.stale?box({'data-stale':'true'},el('p',{},advice('Your last change was saved, but the page could not load Larkfield’s latest state. Press Refresh before changing anything else.'))):S.refreshFailed?box({'data-not-loaded':'true'},el('p',{},advice(NOT_LOADED))):null,
  flash&&(flash.seen=true)?el('p',{class:'message ok',role:'status','data-flash':'true'},flash.text):null,
  which?box({'data-away':which},el('p',{},AWAY[which]+' Its own page has the details. Open it, or dismiss this message, before you preview or change anything else.'),el('div',{class:'actions'},
   button('Open its page',()=>go(ui,elsewhere.page.section,elsewhere.page.id),{'data-action':'open-away','data-focus':'open-away'}),
   button('Dismiss',()=>{for(const k of ['error','flash'])if(away(ui,S[k]))S[k]=null;rerender(ui).then(showOutcome);},{'data-action':'dismiss-away','data-focus':'dismiss-away'}))):null,
  S.said&&samePage(S.said.page,pageOf(ui))&&masked()?el('div',{class:'message','data-said':S.said.code},alertBox(S.said),actions('dismiss-said',()=>{for(const k of ['error','flash'])if(S[k]&&S[k]===masked())S[k]=null;S.said=null;rerender(ui).then(showOutcome);})):null,
  notices.length?box({'data-notice':'true'},el('div',{},...notices.map(n=>el('p',n.ref?{'data-ref':n.ref}:{},n.text))),actions('dismiss-notice',()=>{S.notices=[];rerender(ui);})):null].filter(Boolean);
}
const frame={};
function shell(ui){
 const section=ui.section,id=openId(section),to=previous(ui);
 drawn=section+':'+(id||'');
 document.body.dataset.section=section;document.body.dataset.page=id?'record':'list';
 document.body.dataset.title=to?'center':'left';document.body.dataset.search=(SELECTABLE.includes(section)||section==='home')&&!id?'on':'off';
 for(const [i,b] of [...frame.nav.children].entries()){
  const name=Object.keys(TITLE)[i];
  if(!TABS.includes(name)){b.remove();continue;}
  b.dataset.section=name;
  if(name===(TABS.includes(section)?section:'menu'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  b.querySelector('.nav-symbol').replaceChildren(icon(name));
  b.querySelector('small').replaceChildren();
 }
 pageTitle().textContent=id?ONE[section]:TITLE[section];
 frame.back.hidden=!to;frame.back.onclick=()=>back(ui);
 if(to)frame.back.setAttribute('aria-label','Back to '+(to.id?'the '+ONE[to.section].toLowerCase():TITLE[to.section]));
 for(const part of document.querySelectorAll('.collection,.detail'))part.setAttribute('aria-label',pageTitle().textContent);
 const before=frame.messages.textContent;
 frame.messages.replaceChildren(...(S.loaded?banner(ui):[]));
 const lost=document.activeElement;
 if(kept&&(!lost||lost===document.body||!lost.isConnected))frame.messages.querySelector('[data-focus="'+kept+'"]')?.focus({preventScroll:true});
 if(frame.messages.textContent&&frame.messages.textContent!==before&&frame.messages.getBoundingClientRect().top<0)frame.messages.scrollIntoView({block:'start'});
 const who=member(me()),foot=document.querySelector('.sidebar-foot');
 foot.querySelector('strong').textContent=who?who.name:'Larkfield';foot.querySelector('small').textContent=who?'Signed in · account holder':'';foot.querySelector('.avatar').textContent=who?initials(who.name):'';
 sync(section,id);
}
const draw=nodes=>{const f=document.createDocumentFragment();f.append(...nodes);return f;};

const begin=accessHash()?null:parseRoute(location.hash);
if(begin){
 sessionStorage.setItem('larkfield-health-section',begin.section);
 if(begin.id)S.route={section:begin.section,id:begin.id,checked:false};
 if(!begin.id&&begin.section in S.tab)S.tab[begin.section]=begin.show;
 if(begin.year){S.year=begin.year;S.yearChosen=true;}
 if(begin.member)S.wantMember=begin.member;
 S.trail=trailOf(history.state)||[];
}
addEventListener('popstate',follow);addEventListener('hashchange',follow);
mount({
 id:'larkfield-health',title:'Larkfield',symbol:'',searchLabel:'Search',initialSection:'home',
 list:T.members,collection:'none',get:T.members,item:'members',heading:()=>'Larkfield',actions:[],load,
 sections:()=>Object.entries(TITLE).map(([id,title])=>({id,label:id==='plan'?'Plan':title,count:false})),
 renderList:(records,ui)=>{shell(ui);return draw(listPage(ui));},
 emptyView:ui=>{const nodes=detailPage(ui);return draw(nodes.length?[el('div',{class:'page'},nodes)]:[]);}
});
if(begin?.text)searchTo(begin.text);
const shellNode=document.querySelector('.app-shell'),main=document.querySelector('.app-main');
Object.assign(frame,{nav:document.querySelector('.sidebar nav'),back:el('button',{type:'button',class:'back',hidden:''},icon('left')),messages:el('div',{class:'messages'})});
document.querySelector('.collection-head').prepend(frame.back);
document.querySelector('.section-title').tabIndex=-1;
main.prepend(document.querySelector('.collection-head'));
main.prepend(el('div',{class:'band'}));
const refreshButton=document.querySelector('.toolbar button');
refreshButton.replaceChildren(icon('refresh'));refreshButton.setAttribute('aria-label','Refresh');refreshButton.title='Refresh';refreshButton.classList.add('round');
document.querySelector('.workspace').prepend(frame.messages);
shellNode.append(document.querySelector('.sidebar'));
frame.nav.addEventListener('click',e=>{const tab=e.target.closest('button');if(!tab)return;leave();noticesTo({section:tab.dataset.section,id:null});S.trail=[];S.route=null;pushing=true;for(const s of SELECTABLE){S.sel[s]=null;S.tab[s]='all';}},true);
frame.nav.addEventListener('click',e=>{if(!e.target.closest('button'))return;scrollTo(0,0);pageTitle().focus({preventScroll:true});showOutcome();});
let pressed=false,kept=null;
document.addEventListener('focusin',e=>{kept=frame.messages.contains(e.target)?e.target.dataset.focus||null:null;if(e.target.closest?.('.tabs button'))showTab(e.target);});
document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.messages [data-focus]'))kept=null;},true);
for(const [type,down] of [['mousedown',true],['mouseup',false],['keydown',false]])document.addEventListener(type,()=>{pressed=down;},true);
document.addEventListener('focusin',e=>{if(!pressed&&e.target.matches('textarea,input,select'))e.target.scrollIntoView({block:'nearest'});});
document.querySelector('.toolbar input[type=search]').addEventListener('input',()=>{if(UI&&S.loaded&&S.tools&&!has(T.members))rerender(UI);});
const outcome=()=>{const e=UI?here(UI,S.error)||away(UI,S.error):S.error;return S.unknown||UNSURE.includes(e?.code)?CANNOT:e?NOTHING:null;};
const calm=saved=>S.result?(S.task?'Checking Larkfield…':LATER):saved||(UI&&away(UI,S.flash))?'Saved':'Up to date';
const QUIET=['Up to date','All changes saved','Saved'];
const status=document.getElementById('status');
if(status)new MutationObserver(()=>{
 const now=status.textContent;
 status.toggleAttribute('data-quiet',QUIET.includes(now));
 if(S.busy){if(now!=='Working…')queueMicrotask(lock);return;}
 lock();
 if(status.dataset.error==='true'&&![...NEUTRAL,CANNOT,NOTHING,UNREACH,UNREACH_PENDING,S.refreshText,S.refreshFailed&&S.shown].includes(now)){
  const look=String([gapped(),futile()]);
  if((!S.refreshFailed||look!==S.look)&&UI)queueMicrotask(()=>rerender(UI));
  S.refreshFailed=true;S.look=look;S.refreshNetwork=/failed to fetch|networkerror|load failed|network error/i.test(now);S.refreshText=S.refreshNetwork?UNREACH:loadWords(now);
  if(!S.loaded&&!UI)document.getElementById('records')?.replaceChildren(draw(unloaded()));
  const next=S.shown=failedStatus();if(next!==now)status.textContent=next;return;
 }
 if(now==='All changes saved'){S.refreshFailed=false;S.refreshText=null;const o=outcome();status.textContent=o||calm(S.justSaved);if(o)status.dataset.error='true';if(o||!S.result||!S.task)status.dataset.settled='true';}
 else if(![...NEUTRAL,CANNOT,NOTHING].includes(now))delete status.dataset.settled;
}).observe(status,{childList:true,characterData:true,subtree:true});
