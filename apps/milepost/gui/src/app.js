// Each package runs independently on the public Web Host. Business data is read
// from the Agent connection only. No sample content or snapshot is sent here.
import {el as h} from '/shared/client.js';
const root = document.querySelector('#app');
const div = (cl,...kids) => h('div',{class:cl},...kids);
const text = (tag,content,cl='') => h(tag,{class:cl},content);
const small = s => text('small',s);
const link = (href,label,cl='') => h('a',{href,class:cl},label);
const btn = (label,onclick,cl='') => h('button',{type:'button',onclick,class:cl},label);
const input = (name,type='text',value='',more={}) => h('input',{name,type,value,required:true,...more});
const field = (label,control) => h('label',{},text('span',label),control);
function select(name,options,value,change) {
  const s=h('select',{name,required:true},options.map(([id,label])=>h('option',{value:id},label)));
  if(options.some(o=>o[0]===value)) s.value=value;
  if(change) s.onchange=()=>change(s.value);
  return s;
}
const title = s => s ? s[0].toUpperCase()+s.slice(1).replaceAll('_',' ') : '';
let csrf, data, route, notice, drawNumber=0, saving=false;
const retry = new Map();
const format = (iso,option) => new Intl.DateTimeFormat('en-US',{timeZone:data.zone,...option}).format(new Date(iso));
const day = iso => format(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const time = iso => format(iso,{hour:'numeric',minute:'2-digit'});
const stamp = iso => day(iso)+' · '+time(iso);
function address(page,params={}) {
  const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null && v!==''));
  return '#/'+page+(q.size?'?'+q:'');
}
function readRoute() {
  const [page,query]=location.hash.replace(/^#\/?/,'').split('?');
  return {page:page||pages[0][0],...Object.fromEntries(new URLSearchParams(query))};
}
async function request(url,body) {
  const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf||''},body:JSON.stringify(body)}:{});
  const value=await res.json();
  if(!res.ok) throw Object.assign(Error(value.error),{code:'http'+res.status});
  return value;
}
async function call(name,args={}) {
  const res=await request('/api/call',{name:app+'.'+name,arguments:args});
  if(!['ok','committed'].includes(res.status)) throw Object.assign(Error(res.message||res.status),{code:res.status});
  return res;
}
async function load(r) {
  // Never assemble a screen out of multiple revisions.
  for(let attempt=0;attempt<3;attempt++) {
    const pref=await call('preferences.get'), seen=JSON.stringify(pref.version);
    let mixed=false;
    async function read(op,args) {
      const res=await call(op,args);
      if(JSON.stringify(res.version)!==seen) mixed=true;
      return res;
    }
    const view=await readPage(r,read,pref);
    if(!mixed) return {...view,version:pref.version,zone:pref.time_zone,now:pref.as_of};
  }
  throw Error('This workspace is changing. Try refreshing in a moment.');
}
function explain(e) {
  if(!e.code && (e instanceof TypeError || e instanceof SyntaxError))
    return 'Connection interrupted. Retry without changing the form to avoid repeating this action.';
  return ({stale_version:'This page has changed. Refresh to see the latest version before trying again.',
    http403:'You do not have permission to do that.', invalid_arguments:'Check the fields and make sure the change is different.',
    not_found:'That item is unavailable. Refresh the page to see the current list.',...errors})[e.code] || 'Could not complete the request. Check your entries and retry.';
}
function message(node,s,kind='error') {
  node.textContent=s; node.className=kind; node.hidden=false; node.scrollIntoView({block:'nearest'});
}
function commit(op,args,success,redirect) {
  const version=data.version;
  return async function(status) {
    if(saving) return;
    saving=true;
    try {
      const values=typeof args==='function'?args():args;
      const payload={...values,expected_version:version};
      const key=op+JSON.stringify(payload);
      if(!retry.has(key)) retry.set(key,'page-'+crypto.randomUUID());
      const value=await call(op,{...payload,request_id:retry.get(key)});
      retry.delete(key);
      notice=typeof success==='function'?success(value):success;
      const dest=typeof redirect==='function'?redirect(value):redirect;
      if(dest && dest!==location.hash) location.hash=dest;
      else await render();
    } catch(e) {message(status,e.userMessage||explain(e));}
    finally {saving=false;}
  };
}
function form(label,save,...fields) {
  const error=h('p',{role:'alert',hidden:true}), submit=h('button',{type:'submit',class:'primary'},label);
  return h('form',{onsubmit:async e=>{
    e.preventDefault(); submit.disabled=true; error.hidden=true;
    try {await save(error);} finally {submit.disabled=false;}
  }},fields.flat(),error,submit);
}
function action(label,save,question,cl='') {
  const error=h('span',{role:'alert',hidden:true});
  return div('action',btn(label,()=>{if(!question||confirm(question)) save(error);},cl),error);
}
function invalid(s) {throw Object.assign(Error(s),{userMessage:s});}
function frame(content) {
  return [h('header',{},link(address(pages[0][0]),[h('img',{src:'/favicon.svg',alt:'',width:32,height:32}),brand],'brand'),
    div('stamp',stamp(data.now),small(data.zone.replaceAll('_',' '))),btn('Refresh',()=>render(),'refresh')),
    h('nav',{'aria-label':'Workspace'},pages.map(([page,label])=>h('a',{href:pageURL(page),'aria-current':page===route.page?'page':false},label))),
    h('main',{'data-page':route.page},notice?h('p',{role:'status',class:'success'},notice):null,content)];
}
async function render() {
  const id=++drawNumber, r=readRoute();
  root.setAttribute('aria-busy','true');
  try {
    if(!csrf) {
      const token=new URLSearchParams(location.hash.slice(1)).get('access');
      ({csrf}=await request('/session',token?{token}:null));
      if(token) {history.replaceState(null,'',location.pathname+address(pages[0][0]));r.page=pages[0][0];}
    }
    const next=await load(r);
    if(id!==drawNumber) return;
    route=r;data=next;
    const page=pages.find(([key])=>key===r.page);
    document.title=(page?.[1]||'Page not found')+' · '+brand;
    root.replaceChildren(...frame(page?page[2]():[text('h1','Page not found'),link(address(pages[0][0]),'Return home')]));
    notice=null;
  } catch(e) {
    if(id!==drawNumber) return;
    root.replaceChildren(h('main',{},text('h1',brand),h('p',{role:'alert'},!csrf?'Open the access link from the local Web Host.':explain(e)),
      btn('Retry',()=>render()),link(address(pages[0][0]),'Return home')));
    if(!e.code) console.error(e.message);
  } finally {
    if(id===drawNumber) {root.dataset.route=location.hash; root.setAttribute('aria-busy','false');}
  }
}

const brand='Milepost',app='milepost';
const pages=[['overview','Overview',overview],['skills','Skills',skills],['practice','Practice',practice],['plan','Study plan',plan]];
const pageURL=key=>address(key);
const errors={invalid_time:'End practice by the current student time and after the start of the record.',
  past_block:'Choose a start time in the future.',overlap:'That time overlaps another entry. Choose a different time.',
  not_removable:'Platform sessions stay in the practice log.',invalid_state:'That entry is now in the past. Refresh before making changes.'};
async function readPage(r,read,pref) {
  const [catalog,skills,levels,assessments,plan,sessions]=await Promise.all(
    ['courses.list','skills.list','mastery.get','assessments.list','plan.list','practice.list'].map(op=>read(op)));
  const upcoming=assessments.assessments.filter(a=>Date.parse(a.date)>Date.parse(pref.as_of));
  const chosen=assessments.assessments.find(a=>a.id===r.exam)||upcoming[0];
  const projection=r.page==='plan'&&upcoming.includes(chosen)?await read('plan.project',{assessment_id:chosen.id}):null;
  return {catalog:catalog.courses,skills:skills.skills,levels:new Map(levels.skills.map(s=>[s.skill_id,s])),
    upcoming,chosen,projection,all:assessments.assessments,blocks:plan.blocks,sessions:sessions.sessions,rules:pref.preferences};
}
const pct=n=>Number((n*100).toFixed(1))+'%';
const nameOf=id=>data.skills.find(s=>s.id===id)?.title||'Unknown skill';
const bar=(n,label)=>h('progress',{value:n,max:1,'aria-label':label+' '+pct(n)},pct(n));
const tag=(s,tone='')=>text('span',s,'tag '+tone);
function rules() {
  const p=data.rules;
  return div('box rules',text('h2','Study preferences'),text('p',p.block_minutes.min+'–'+p.block_minutes.max+' minutes per block · '+p.daily_cap_minutes+' minutes per day'),
    p.available_hours.map(w=>div('row',text('strong',w.day),h('span',{},w.from+' – '+w.to))),
    p.rest_days.length?small('Rest days · '+p.rest_days.join(', ')):null,
    small('Use these as a guide. The planner lets you make exceptions.'));
}
function skillRow(id,target) {
  const lv=data.levels.get(id);
  return div('skill entry',div('',text('strong',nameOf(id)),small(lv.last_practised_at?'Last practised '+day(lv.last_practised_at):'No recorded practice')),
    div('meter',bar(lv.level,nameOf(id)),small(pct(lv.level)+(target!=null?' · target '+pct(target):''))),
    link(address('practice',{skill:id}),'Log practice','outline'));
}
function overview() {
  const soon=data.upcoming[0], planned=data.blocks.filter(b=>b.status==='planned');
  return [div('hero',div('',small('YOUR LEARNING · '+day(data.now).toUpperCase()),text('h1',soon?'Next up: '+soon.title:'Your learning this week'),
      text('p',soon?stamp(soon.date)+' · '+soon.targets.length+' skills':'No upcoming assessments.'),
      link(address('plan'),'Open study plan','primary')),
      div('summary',text('strong',String(planned.reduce((n,b)=>n+b.minutes,0))),text('span','minutes planned'),small(planned.length+' upcoming blocks'))),
    div('layout',h('section',{},text('h2','Upcoming assessments'),
      !soon?div('box','No assessments scheduled.'):data.upcoming.map(a=>div('box',
        div('row',text('h3',a.title),link(address('plan',{exam:a.id}),'Check projection →')),small(stamp(a.date)),
        a.targets.map(t=>skillRow(t.skill_id,t.level))))),
      h('aside',{},rules(),div('box',text('h2','Past assessments'),data.all.filter(a=>!data.upcoming.includes(a)).map(a=>
        h('details',{class:'entry'},h('summary',{},a.title),small(stamp(a.date)),a.result?a.result.levels.map(l=>div('row',nameOf(l.skill_id),pct(l.level))):small('Waiting for a result')))) ))];
}
function skills() {
  const chosen=data.catalog.find(c=>c.id===route.course)||data.catalog[0];
  if(!chosen) return [text('h1','Skills'),text('p','No courses yet.')];
  const targets=data.upcoming.flatMap(a=>a.targets);
  return [text('h1','Courses and skills'),div('tabs',data.catalog.map(c=>link(address('skills',{course:c.id}),c.title,chosen===c?'active':''))),
    div('courses',h('aside',{class:'box'},text('h2',chosen.title),chosen.units.map(u=>link(address('skills',{course:chosen.id,unit:u.id}),'Unit '+u.position+' · '+u.title,route.unit===u.id?'active':''))),
      h('section',{},chosen.units.filter(u=>!route.unit||!chosen.units.some(v=>v.id===route.unit)||u.id===route.unit).map(u=>div('box',
        small('UNIT '+u.position),text('h2',u.title),u.skill_ids.map(id=>skillRow(id,targets.find(t=>t.skill_id===id)?.level)))),
        route.unit?link(address('skills',{course:chosen.id}),'Show all units'):null))];
}
// datetime-local has no offset. Resolve the wall clock in the student's zone,
// rejecting gaps and ambiguities at clock changes.
function wall(iso) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:data.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return v.year+'-'+v.month+'-'+v.day+'T'+v.hour+':'+v.minute;
}
function instant(value) {
  const base=Date.parse(value+':00Z'), offsets=new Set();
  for(const t of [base-86400000,base,base+86400000]) offsets.add(Date.parse(wall(t)+':00Z')-t);
  const choices=[...offsets].map(off=>base-off).filter(t=>wall(t)===value);
  if(choices.length!==1) invalid('This local time is skipped or repeated when clocks change. Choose a different time.');
  return new Date(choices[0]).toISOString().replace('.000Z','Z');
}
const pickSkill=id=>select('skill',data.skills.map(s=>[s.id,s.title]),id);
function practice() {
  const chosen=data.skills.find(s=>s.id===route.skill)||data.skills[0];
  if(!chosen) return [text('h1','Practice'),text('p','No skills yet.')];
  const skill=pickSkill(chosen.id), minutes=input('minutes','number','30',{min:5,max:300}), end=input('end','datetime-local',wall(data.now));
  const meter=div('current');
  function showLevel(){
    const level=data.levels.get(skill.value).level;
    meter.replaceChildren(text('strong','Current level · '+pct(level)),bar(level,nameOf(skill.value)));
  }
  skill.onchange=showLevel;showLevel();
  return [text('h1','Practice'),div('layout reverse',h('section',{class:'box'},text('h2','Log a session'),
    text('p','Record practice completed outside Milepost.','muted'),
    form('Log practice',commit('practice.record',()=>({skill_id:skill.value,minutes:Number(minutes.value),ended_at:instant(end.value)}),
      'Practice recorded. Your level is updated.',()=>address('practice',{skill:skill.value})),
      field('Skill',skill),meter,field('Minutes',minutes),field('Ended at · '+data.zone.replaceAll('_',' '),end))),
    h('section',{class:'box'},div('row',text('h2','Practice log'),tag(data.sessions.length+' sessions')),
      data.sessions.length?[...data.sessions].reverse().map(s=>div('entry row',div('grow',text('strong',nameOf(s.skill_id)),small(stamp(s.ended_at)+' · '+s.minutes+' min')),
        s.source==='student_report'?action('Remove',commit('practice.remove',{id:s.id},'Reported session removed.'),'Remove this reported session?','danger'):tag('Platform'))):small('No practice recorded yet.')))];
}
function plan() {
  const current=data.blocks.find(b=>b.id===route.edit&&b.status==='planned');
  const skill=pickSkill(current?.skill_id||route.skill||data.chosen?.targets[0]?.skill_id);
  const minutes=input('minutes','number',current?.minutes||data.rules.block_minutes.min,{min:5,max:240});
  const when=input('start','datetime-local',wall(current?.start||Date.parse(data.now)+3600000));
  const go=address('plan',{exam:data.chosen?.id});
  const changes=()=>({start:instant(when.value),minutes:Number(minutes.value),skill_id:skill.value});
  const editor=form(current?'Save changes':'Add block',commit(current?'plan.update_block':'plan.add_block',
    ()=>current?{id:current.id,patch:changes()}:changes(),current?'Block updated.':'Study block added.',go),
    field('Skill',skill),field('Start · '+data.zone.replaceAll('_',' '),when),field('Minutes',minutes));
  const list=blocks=>blocks.map((b,i)=>div('entry',i===0||day(blocks[i-1].start)!==day(b.start)?text('h3',day(b.start)):null,
    div('row',div('grow',text('strong',nameOf(b.skill_id)),small(time(b.start)+' – '+time(b.end)+' · '+b.minutes+' min')),tag(title(b.status)),
      b.status==='planned'?div('actions',link(address('plan',{edit:b.id,exam:data.chosen?.id}),'Edit','outline'),
        action('Remove',commit('plan.remove_block',{id:b.id},'Block removed.',go),'Remove this planned block?','danger')):null)));
  const future=data.blocks.filter(b=>b.status==='planned'), history=data.blocks.filter(b=>b.status!=='planned').reverse();
  return [text('h1','Study plan'),div('layout reverse',h('aside',{},div('box',text('h2',current?'Edit study block':'New study block'),editor,current?link(go,'Cancel edit'):null),rules()),
    h('section',{},div('box',text('h2','Upcoming blocks'),future.length?list(future):small('No upcoming blocks yet. Add one to get started.')),
      div('box',text('h2','Check your plan'),data.all.length?field('Assessment',select('exam',data.all.map(a=>[a.id,a.title]),data.chosen?.id,id=>{location.hash=address('plan',{exam:id});})):null,
      data.projection?data.projection.skills.map(s=>div('entry row',div('grow',text('strong',nameOf(s.skill_id)),
        small('Projected '+pct(s.projected_level)+' · target '+pct(s.target))),tag(s.reaches_target?'On target':'Needs practice',s.reaches_target?'good':'warn'))):
        small(data.all.length?'Past assessments have no projection. Choose an upcoming assessment.':'No assessments yet.')),
      h('details',{class:'box'},h('summary',{},'Study history ('+history.length+')'),history.length?list(history):small('No past blocks.'))))];
}
window.addEventListener('hashchange',render);
render();
