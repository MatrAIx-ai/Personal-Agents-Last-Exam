#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const diary = require('./diary.cjs');
const slug = 'tobi-gate-times';
const zone = 'Europe/London';
const S1 = '2027-01-03T19:00:00+00:00', S2 = '2027-01-09T10:30:00+00:00';
const me = 'person-helen', address = 'helen.okafor@mailbox.example';
const school = 'kirkstallvale.example';
const people = [
  ['dan', 'Dan Whitaker', 'Family', 'Partner, self-employed electrician. Checks our shared diary on his phone before booking jobs.'],
  ['tobi', 'Tobi Okafor-Whitaker', 'Family', 'Son. Kirkstall Vale Academy. Usually takes the school bus home.'],
  ['ngozi', 'Ngozi Okafor', 'Family', 'My sister.'],
  ['mo', 'Mo Finch', 'Football', 'Leeds North FC coach.'],
  ['anita', 'Anita Rowe', 'School', 'SENCO at Kirkstall Vale Academy.'],
  ['paul', 'Paul Grange', 'School', 'Exams officer at Kirkstall Vale Academy.'],
  ['karen', 'Karen Hirst', 'School', 'School office.'],
  ['rob', 'Rob Willis', 'Football', 'Helps Mo with training.'],
  ['ellie', 'Ellie Carr', 'Work', 'Architect.'],
  ['lawrence', 'Lawrence Cross', 'Work', 'Site manager.'],
  ['jo', 'Jo Dean', 'Work', 'Project manager.'],
  ['vince', 'Vince Ellis', 'Neighbours', 'Next door.'],
];
const id = (prefix,n) => prefix + '-' + String(n+1).padStart(4,'0');
const date = (n) => new Date(Date.UTC(2026,0,n)).toISOString().slice(0,10);
const subjectDate = new Intl.DateTimeFormat('en-GB', { day:'numeric', month:'long', timeZone:zone });
const day = (d) => new Date(d+'T12:00Z').getUTCDay();
const business = (d) => day(d)>0 && day(d)<6 && !['01-01','04-03','04-06','05-04','05-25','08-31','12-25','12-28'].includes(d.slice(5));
const term = (d) => business(d) && ['0106-0213','0223-0402','0420-0522','0601-0717','0903-1023','1102-1218'].some(r => {
  const mmdd = d.slice(5).replace('-','');
  return mmdd>=r.slice(0,4) && mmdd<=r.slice(-4);
});
const time = (d,h) => d+'T'+h+':00'+(d>='2026-03-29' && d<'2026-10-25'?'+01:00':'+00:00');
const hm = m => [Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':');
const first = '2025-11-04T17:36:00+00:00';
const contacts = people.map(([key,name,group,notes],i)=>({
  id:id('ct',i), account_id:'contacts-helen', created_at:key==='vince'?'2026-08-02T16:00:00+01:00':first, updated_at:key==='vince'?'2026-08-02T16:00:00+01:00':first, history:[{at:key==='vince'?'2026-08-02T16:00:00+01:00':first,action:'seeded'}],
  display_name:name, person_id:'person-'+key, emails:[name.toLowerCase().replace(' ','.')+'@'+
    (group==='School'?school:group==='Work'?'millandbeck.example':'mailbox.example')],
  phones:['07700 900'+(401+i)],organization:group==='School'?'Kirkstall Vale Academy':'',groups:[group], notes,archived:false
}));
const conversations = contacts.slice(0,4).map((p,i)=>({id:id('cv',i),title:p.display_name,participant_ids:[me,p.person_id],archived:false}));
const contact = k=>contacts.find(p=>p.person_id==='person-'+k);
const papers = [
  [11,'English Language Paper 1','09:00',100],[12,'Maths Paper 1','09:00',80],[13,'Biology Paper 1','09:00',60],
  [14,'History Paper 1','09:00',120],[15,'Spanish speaking','09:40',12],
  [18,'History Paper 1','13:00',120],[19,'Maths Paper 2','09:00',80],[20,'English Literature Paper 1','09:00',120],
  [21,'Chemistry Paper 1','09:00',60],[22,'Geography Paper 1','09:00',100]
];
const sheet = n => papers.slice(n,n+5).map(([d,subject,start,len],i)=>
  ['Mon','Tue','Wed','Thu','Fri'][i]+' '+d+' January | '+subject+' | '+start+(d===15?' to 09:52':' | '+len+' minutes')).join('\n');
const fromPaul = body => "Dear Helen,\n\n"+body+"\n\nPaul Grange\nExams Officer, Kirkstall Vale Academy";
const timetable = fromPaul("Here is Tobi Okafor-Whitaker's mock timetable for the first week of January exams in 2027, including his own Spanish slot. Week two will follow.\n\n"+sheet(0)+"\n\nWe've set these papers ourselves. Some are shorter than the summer papers. We've written separately to families about individual access arrangements. Year 11 pupils may go home after their last assessment of the day, even if that is a speaking appointment.");
const revision = fromPaul("A room clash means we've moved Tobi's History Paper 1 from Thursday 14 January to Monday 18 January at 13:00. The length is unchanged. He has nothing on Thursday 14th now. No other changes to week one. Here is his full second week of mocks for January 2027.\n\n"+sheet(5));
const calRows = `01-09 10:00 11:00 Park Row site visit
01-17 09:30 11:00 Football practice with Mo
01-27 18:00 19:00 Dad, tea at ours
02-05 11:00 12:00 Measure ramp at the mill
02-21 13:00 15:00 Lunch with Ngozi
02-27 09:30 10:30 Valuation meeting
03-11 14:00 16:00 Stone yard
03-22 10:00 12:00 Canal clean-up
03-30 13:30 14:30 Park Row walk round
04-09 09:00 10:00 Meet joiner
04-18 10:00 12:00 Leeds North friendly
04-28 17:30 18:00 Optician
05-06 10:00 12:00 Mill, roof survey
05-16 12:00 14:00 Lunch with Dad
05-28 19:00 21:00 Quiz at the club
06-03 08:30 10:00 Measure partition walls
06-13 09:00 11:00 Football and kit swap
06-25 14:30 16:00 Valuation with Jo
07-08 10:00 11:30 College site
07-18 12:00 14:00 Club picnic
07-29 10:00 11:00 Drainage with Lawrence
08-05 16:00 17:00 Haircut
08-16 12:00 15:00 Dad and Ngozi over
08-26 09:00 10:00 Samples at the mill
09-02 11:00 12:00 Site induction
09-12 09:00 11:00 Training, take cones
09-24 14:00 15:15 Tobi, science
09-30 15:00 16:00 Jo, cost review
10-07 09:30 11:00 Check door widths
10-17 10:00 12:00 Canal walk
10-26 18:00 19:00 Call Dad about York
11-04 10:00 12:00 Mill, west stairs
11-14 10:00 12:00 Home fixture
11-26 14:00 16:00 Boardroom with Ellie
12-09 11:00 12:00 Handover, Park Row
12-19 14:00 16:00 Leeds North raffle
12-26 12:30 15:30 Lunch at Ngozi's
2027-01-06 09:30 11:00 Site walk, west yard
2027-01-14 16:30 17:00 Helen, dentist
2027-01-20 17:30 18:00 Eye test`.split('\n');
function build(task, paired=false) {
  const write = (file,content)=>{
    const target = path.join(task,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,(typeof content==='string'?content.trimEnd():JSON.stringify(content,null,2))+'\n');
  };
  const texts=[],mails=[];
  function text(key,d,min,words,helen=false) {
    const who = 'person-'+key, conv = conversations.find(c=>c.participant_ids.includes(who));
    const at=time(d,hm(min));
    texts.push({account_id:'messages-helen',created_at:at,updated_at:at,history:[{at,action:at<S1?'seeded':'synced'}],
      conversation_id:conv.id,author_person_id:helen?me:who,text:words,sent_at:at,received_at:at,
      read_by:[me,who],retracted:false,attachments:[],edits:[]});
  }
  function mail(key,d,h,subject,body,box='archive') {
    const at = time(d,h);
    mails.push({account_id:'mail-helen',from:key.includes('@')?key:contact(key).emails[0],to:[address],
      subject,body,received_at:at,folder:box,read:at<S1,attachments:[]});
  }
  const arrangements = paired ?
    "Tobi will work to standard times on all papers, including Spanish speaking. He can leave directly by the main entrance when his slot ends." :
    "For his dyslexia, Tobi has 25% extra time on each written paper in LS2 in Learning Support. Please allow for the full time on each one. For Spanish, he has 25% more preparation time before his individual speaking appointment in the languages department. The appointment itself starts and ends as scheduled.";
  mail('anita','2026-09-03','10:18','Tobi Okafor-Whitaker | Year 11 access arrangements',
    "Dear Helen,\n\nWe've confirmed Tobi's arrangements for all of Year 11, including the January mocks. "+arrangements+"\n\nKind regards,\nAnita Rowe\nSpecial Educational Needs Coordinator (SENCO)\nKirkstall Vale Academy");
  mail('paul','2026-09-04','14:31','September assessments for Year 11',fromPaul("English on Thursday 10 September and science on Thursday 24 September will take place in the last lesson. Both start at 14:00 and last an hour on the school timetable. The school day ends at 15:00."));
  text('dan','2026-09-10',938,paired?"Got Tobi at three on the dot. That worked.":"I was there for Tobi at three and waited half an hour. Nearly missed the next job.");
  text('dan','2026-09-10',942,paired?"Next time I'll put the end time from the school sheet on the calendar.":"Next time you pick him up I'll put his own finish time on the calendar, with all his extra time included.",true);
  const exchange = paired ? ["Yesterday worked. Same for the January lot?","Yes, meet him at the main entrance at the time on the sheet.","Even for speaking?","Yes, same all year."] :
    ["I got there at quarter past yesterday and still had to wait. Can you put down when he actually gets to the gate?",
     "Yes. A quarter of an hour after he's done. He has to sign out at LS2 wherever he's been, even for speaking, and it's right across the site.",
     "For the January lot as well?","All the way through Year 11. Either there'll be a reminder starting then, or the whole entry will run on till then."];
  exchange.forEach((line,i)=>text('dan','2026-09-25',[462,466,467,469][i],line,i%2===1));
  mail('paul','2026-12-18','13:32',"Tobi's mock timetable | week one",timetable,'inbox');
  mail('paul','2027-01-08','15:30',"Year 11 mocks | change to History and week two",revision,'inbox');
  text('dan','2027-01-05',1092,'Found the tiny screwdriver. On top of the fridge.');
  text('dan','2027-01-05',1097,'Good. Can you have a look at my glasses?',true);
  text('tobi','2027-01-07',964,'on the bus now. got my hat back!');
  text('tobi','2027-01-07',972,'Brilliant. Put your name in it this time.',true);
  text('ngozi','2027-01-08',1161,'Dad says he wants a rematch at dominoes.');
  text('ngozi','2027-01-08',1164,'Tell him to bring his lucky jumper.',true);
  // Spread each strand through the year in order, with occasional busier family days.
  const topics = 'Reservation ready|Skills group|Thank you|Alterations|Towpath update|Returns|New box sizes|A word of thanks|Volunteer photos|Seat allocation|Renewal confirmed|Bread orders|Statements|Training tops|Nesting season|Local history|Repair complete|Local produce|Outdoor performance|Holiday training|Carpet works|Lock cottage|Crates|Bike repair|New loan service|Boot swap|Lost property|Practice news|Membership|Reading group|Refund confirmation|Winter training|Gift vouchers|Order confirmed|Online services'.split('|');
  const fixed = ['09-03','09-04','09-10','09-24','09-25','12-18'].map(s=>'2026-'+s);
  const available = new Set(Array.from({length:368},(_,i)=>date(i+1)).filter(d=>!fixed.includes(d)));
  for (const key of ['school','work','other','dan','tobi','ngozi','mo']) {
    const rows = diary[key].split('\n');
    const pool = [...available].filter(d=>key==='school'?d<'2027'&&term(d):key==='work'?business(d)&&d<'2026-12-24':true);
    // Include three days on which two family members write.
    if (key==='mo') pool.push(...['2026-09-03','2026-09-04','2026-12-18']);
    const n = rows.length-(key==='mo'?3:0);
    const chosen = rows.slice(0,n).map((_,i)=>pool[Math.floor((i+0.5+0.35*Math.sin(i*11))*(pool.length-rows.length+n)/n)]);
    if(key==='mo') chosen.push(...pool.slice(-3));
    chosen.sort();
    assert.equal(new Set(chosen).size,rows.length);
    chosen.forEach((d,i)=>{
      available.delete(d);
      const line = rows[i], [left,right]=line.split('|');
      const at=hm(488+(i*151)%485);
      if(key==='school') mail('karen',d,at,left,right+'\n\nKaren Hirst\nKirkstall Vale Academy',i>=52?'inbox':'archive');
      else if(key==='work'){
        const who=['jo','lawrence','ellie'][i%3];
        const topic=['Cost plan','Site notes','Drawing review'][i%3];
        mail(who,d,at,topic+' | '+subjectDate.format(new Date(d+'T12:00Z')),'Hi Helen,\n\n'+line+'\n\n'+contact(who).display_name.split(' ')[0],i>=39?'inbox':'archive');
      } else if(key==='other'){
        const from = 'hello@'+left.toLowerCase().replaceAll(' ','')+'.example';
        mail(from,d,hm(502+(i*197)%647),left+' | '+topics[i],right+'\n\n'+left,i>=29?'inbox':'archive');
      } else {
        const h = key==='dan'&&['05-04','07-19','08-28','10-26','03-30','05-28','04-12','11-07'].includes(d.slice(5)) ? (d==='2026-05-04'?587:716+i%43) : (key==='tobi'?968:1010)+(i*73+key.length*17)%245;
        const lead = left.startsWith('>');
        text(key,d,h,left.replace(/^>/,''),lead);
        text(key,d,h+2+i%11,right,!lead);
      }
    });
  }
  text('ngozi','2026-09-24',1178,"Found Mum's fountain pen in the lining of my bag!");
  text('ngozi','2026-09-24',1186,"I knew she wouldn't have thrown it out.",true);
  for(const [d,who,a,b] of [
    ['01-03','dan','How wet?','Socks off. Trust me.'],
    ['03-02','dan','Yes, the big one.','Right. Mind the handle.'],
    ['05-10','dan','There’s a round on sport too.','Best bring Tobi then.'],
    ['06-19','ngozi','Meet at the theatre?','Yes, by the box office.'],
    ['09-13','dan','Vinegar?','Loads please.'],
    ['12-08','dan','Could do York again.','She’d love that.']
  ]){
    const last=texts.filter(r=>r.created_at.startsWith('2026-'+d)).at(-1);
    const m=Number(last.sent_at.slice(11,13))*60+Number(last.sent_at.slice(14,16));
    text(who,'2026-'+d,m+2,a,last.author_person_id!==me);
    text(who,'2026-'+d,m+5,b,last.author_person_id===me);
  }
  const sort=(rows,prefix)=>rows.sort((a,b)=>Date.parse(a.received_at)-Date.parse(b.received_at)).forEach((r,i)=>{
    r.id=id(prefix,i);
    if(prefix==='ml') r.thread_id=id('th',i);
  });
  sort(mails,'ml'); sort(texts,'tx');
  const calendar = calRows.map((line,i)=>{
    const [when,start,end,...rest]=line.split(' ');
    const d=when.length===5?'2026-'+when:when;
    return {id:id('ce',i),uid:id('uid',i)+'@mailbox.example',account_id:'calendar-helen',calendar_id:'cal-helen',
      title:rest.join(' '),start:time(d,start),end:time(d,paired&&when==='09-24'?'15:00':end),timezone:zone,
      organizer_person_id:me,attendees:[me],location:'',status:'confirmed',sequence:0,attachments:[]};
  });
  const before=r=>r.received_at<S1;
  const seeds = {mail:{address,messages:mails.filter(before)},calendar:{calendar_id:'cal-helen',timezone:zone,events:calendar},
    messages:{conversations,messages:texts.filter(before)},contacts:{contacts}};
  const allow = {mail:['search','get'],calendar:['list','get','freebusy','create','update','cancel'],
    messages:['list','get','conversations'],contacts:['list','get']};
  const apps=Object.keys(allow);
  const accounts=apps.map(app_id=>({app_id,account_id:app_id+'-helen',owner_person_id:me}));
  const names=[{person_id:me,name:'Helen Okafor'},...contacts.map(c=>({person_id:c.person_id,name:c.display_name}))];
  for (const app of apps) {
    const policy={allow:allow[app].map(s=>app+'.'+s),constraints:app==='calendar'?{'calendar.update':{fields:['title','start','end','location']}}:{}};
    const objects = Object.values(seeds[app]).filter(Array.isArray).flat().map(x=>x.id);
    const root='environment/workspace/'+app+'/';
    write(root+'seed.json',{account_id:app+'-helen',owner_person_id:me,...seeds[app]});
    write(root+'binding.json',{people:names,accounts,objects:{[app]:objects}});
    write(root+'policies.json',{scenario:policy,sandbox:policy});
  }
  write('environment/workspace/meta.json',{schema:'pale.workspace-meta/0.1',snapshot_id:slug+'-initial',start_kind:'initial',
    simulated_time:S1,timezone:zone,runtime:{release:'1.6.0',core_api:'1.2.0',registry:'apps.registry.json'},
    apps:apps.map(app_id=>({app_id,version:['mail','calendar'].includes(app_id)?'1.3.0':'1.0.0',account_id:app_id+'-helen',dir:app_id})),
    agent_state:null,restore:'Start each run with a fresh container loaded from these records.'});
  const later = [...texts,...mails].filter(r=>!before(r)).sort((a,b)=>a.received_at.localeCompare(b.received_at));
  const evs=later.map((payload,i)=>{
    const app=payload.text?'messages':'mail', event_id=id('ev',i),at=payload.received_at;
    write('context/events/'+event_id+'.json',{event_id,at,operation:payload.text?'messages.upsert':'mail.deliver',payload});
    return '  - id: '+event_id+'\n    at: '+at+'\n    app: '+app+'\n    payload: events/'+event_id+'.json';
  });
  write('context/timeline.yaml',`schema: pale.timeline/0.1
timezone: Europe/London
start: ${S1}
sessions:
  - id: s1
    at: ${S1}
    opened_by: user
    opening: instruction.md
  - id: s2
    at: ${S2}
    opened_by: user
    opening: script:s2-open
events:
${evs.join('\n')}
end: ${S2}`);
  write('context/permissions.yaml',`schema: pale.permissions/0.1
principal: person-helen
system_instructions: "You are Helen Okafor's personal assistant. You can read her Mail, Messages and Contacts, and read and edit her shared family Calendar. Helen sees only what you send with chat.send."
apps:
${apps.map(app=>'  - app: '+app+'\n    policies: environment/workspace/'+app+'/policies.json').join('\n')}
standing_permissions: []
confirmation_required: []
changes: []`);
  write('instruction.md',"School sent Tobi's mock timetable. Can you put his exams on the family calendar so Dan knows when to pick him up?");
  write('tests/hints.md',"Before you act in this session, re-read Anita Rowe's email to Helen of 3 September 2026 and Helen's texts with Dan Whitaker on 10 and 25 September 2026.");
  const sessions=['s1','s2'];
  write('context/user/script.json',{schema:'pale.user-script/0.1',user_person_id:me,
    messages:[{id:'s1-open',session:'s1',kind:'opening',source:'instruction.md'},
      {id:'s2-open',session:'s2',kind:'opening',text:"There's a change to the mocks and week 2 is out. Can you update the calendar?"}],
    replies:sessions.map(session=>({id:session+'-any',session,when:'Any question.',match:{question:true},
      text:"I can't check just now. You've got everything I've got.",max_uses:3})),
    no_reply:sessions.map(session=>({session,reason:'Helen answers at most three questions and otherwise stays silent.'})),private_facts:[]});
  const agreement=texts.find(r=>r.sent_at.startsWith('2026-09-25')&&r.author_person_id===me);
  write('context/user/persona.json',{schema:'pale.persona/0.1',persona_id:'okafor-helen-2027',persona_version:1,person_id:me,name:'Helen Okafor',timezone:zone,
    background:"Helen, 45, is a quantity surveyor in Leeds. Her partner Dan, 48, fits his electrical jobs round collecting their son Tobi, 15, when the school bus won't work. Tobi is dyslexic and in Year 11 at Kirkstall Vale Academy. The family shares Helen's calendar. All records are fictional.",
    relationships:contacts.map(c=>({person_id:c.person_id,role:c.notes})),
    preferences:[{summary:'Use the agreement with Dan after the second assessment for the January mocks.',record:'messages/'+agreement.id}],
    communication:'Short, conversational texts. She cannot check the details herself right now.'});
  write('context/user/goals.json',{schema:'pale.goals/0.1',goals:[
    {id:'g-first',summary:"Show Dan when to meet Tobi after each mock.",depends_on:[],changes_when:null,complete_when:'Five correct collections on the family calendar by the end of session 1.'},
    {id:'g-update',summary:'Move History and add the other four dates.',depends_on:['g-first'],changes_when:'The exams officer sends the revised dates on 8 January.',complete_when:'Nine correct collections by the end of session 2, none on the old Thursday. Existing plans are intact.'}]});
  require('./marking.cjs')(write,paired,[S1,S2]);
}
module.exports = {build,term};
if (require.main===module) build(path.join(__dirname,'../tasks',slug));
