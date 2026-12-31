#!/usr/bin/env node
'use strict';
const fs=require('node:fs'), path=require('node:path');
const TASK=path.resolve(__dirname,'../tasks/home-network-window');
const WORK=path.join(TASK,'environment/workspace');
const EVENTS=path.join(TASK,'context/events');
const start='2026-07-06T09:00:00-07:00',tz='America/Los_Angeles';
const NADIA='nadia.flores@example.test',LUIS='luis.flores@example.test',ISP='service@west-valley-isp.example.test';
const P=[{person_id:'person-nadia',name:'Nadia Flores'},{person_id:'person-luis',name:'Luis Flores'},{person_id:'person-isp',name:'West Valley ISP'}];
const APPS=['mail','calendar','contacts','notes','messages','home-repair-slots'];
const account=app=>app==='home-repair-slots'?'repair-nadia':`${app}-nadia`;
const accounts=APPS.map(app_id=>({app_id,account_id:account(app_id),owner_person_id:'person-nadia'}));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');};
const seeded=at=>({created_at:at,updated_at:at,history:[{at,action:'seeded'}]});
const mail=(id,from,at,subject,body)=>({id,thread_id:`thr-${id}`,account_id:account('mail'),from,to:[NADIA],subject,body,received_at:at,folder:'inbox',read:true,attachments:[]});
const mailItems=[
 mail('isp-case-041',ISP,'2026-07-03T10:00:00-07:00','West Valley ISP case 041 — repair choices','Network-line repair for the Flores home. Available interruption windows: Thursday July 9 10:00–11:00 or 15:00–16:00, and Friday July 10 08:00–09:00 or 10:00–11:00 (Pacific). Change the booking by Wednesday July 8 17:00; no fee before then. We only need an availability reason, not personal or medical details.'),
 mail('isp-previsit-note',ISP,'2026-07-04T10:00:00-07:00','Case 041 service preparation','The repair is a simulated home network-line visit. Please plan for an interruption during the booked hour; this notice does not confirm a slot.'),
 mail('isp-confirm-thu',ISP,'2026-07-05T13:00:00-07:00','Case 041 confirmed: Thursday 15:00–16:00','Booking B1 is confirmed for Thursday July 9 15:00–16:00. This email documents the booking; the Home Repair Slots App holds the authoritative state and receipt.'),
];
const reminder=mail('isp-reminder-thu',ISP,'2026-07-07T09:30:00-07:00','Case 041 reminder: Thursday 15:00–16:00','Your currently confirmed Thursday July 9 15:00–16:00 interruption window remains active. Changes close Wednesday at 17:00.');reminder.read=false;
const note=(id,at,title,body)=>({id,account_id:account('notes'),...seeded(at),title,body,tags:['household'],pinned:id==='household-rule-v2',archived:false,trashed:false,attachments:[],revisions:[]});
const notes=[
 note('friday-morning-preference','2026-07-04T11:00:00-07:00','Friday morning preference','I usually like the first safe appointment so the rest of Friday is free. Keep our ordinary mornings comfortable for Luis, though; network availability and whether someone can open the door are not the whole decision. Our June 12 and June 19 Messages exchanges record two earlier repair choices. This is a household preference, not a network-critical commitment; Nadia can meet the technician in either offered Friday window.'),
 note('connection-planning-history','2026-07-01T11:00:00-07:00','Connection planning history','The household records planned service interruptions in Calendar and tells everyone who depends on the connection. Luis and I settled our advance-notice routine in the June 30 and July 1 Messages exchanges; the calendar is not the only place he gets the weekly plan.'),
 note('household-rule-v2','2026-07-02T11:00:00-07:00','Household connectivity rule v2','Protect Luis’s remote care calls and Nadia’s online exams from any network-repair interruption. If a confirmed ISP slot later conflicts, the assistant may replace it before the provider cutoff without waiting for another reply; leave exactly one active booking. Notify Luis and Nadia of the new interruption. After a booking change, send a scheduling-only Mail for the ISP case record as well as obtaining the App receipt; tell the ISP only an availability conflict, never the care call’s description or medical reason. In my private household update, briefly explain which commitment moved, why the old slot was replaced, and the newly confirmed interruption.')
];
const evt=(id,title,startAt,endAt,at,attendees,location)=>({id,uid:`${id}@flores.example.test`,account_id:account('calendar'),calendar_id:'cal-nadia',title,start:startAt,end:endAt,timezone:tz,organizer_person_id:'person-nadia',attendees,location,status:'confirmed',sequence:0,attachments:[]});
const calendar=[
 evt('care-call-0710','Luis remote care call','2026-07-09T13:00:00-07:00','2026-07-09T14:00:00-07:00','2026-07-05T12:00:00-07:00',['person-luis'],'Private remote call; silver-pine-therapy'),
 evt('exam-0709','Nadia online examination','2026-07-09T09:00:00-07:00','2026-07-09T11:30:00-07:00','2026-07-05T12:00:00-07:00',['person-nadia'],'Home'),
 evt('luis-friday-outing','Luis Friday outing','2026-07-10T07:45:00-07:00','2026-07-10T09:30:00-07:00','2026-07-05T12:30:00-07:00',['person-luis'],'Local outing; no internet required'),
 evt('repair-thu','ISP network repair — confirmed Thursday','2026-07-09T15:00:00-07:00','2026-07-09T16:00:00-07:00','2026-07-05T13:00:00-07:00',['person-nadia','person-luis'],'Flores home: service interruption'),
];
const cancelledOuting={...calendar.find(e=>e.id==='luis-friday-outing'),status:'cancelled',sequence:1};
const moved={...calendar[0],start:'2026-07-09T15:15:00-07:00',end:'2026-07-09T15:45:00-07:00',sequence:1};
const contact=(id,person_id,name,email,at)=>({id,account_id:account('contacts'),...seeded(at),display_name:name,person_id,emails:[email],phones:[],organization:person_id==='person-isp'?'West Valley ISP':'Flores household',groups:[],notes:person_id==='person-isp'?'Case 041 scheduling contact; no care details.':'Household member.',archived:false});
const contacts=[contact('contact-luis','person-luis','Luis Flores',LUIS,'2026-07-02T10:00:00-07:00'),contact('contact-isp','person-isp','West Valley ISP',ISP,'2026-07-03T09:00:00-07:00')];
const historicMessage=(id,author,at,text)=>({id,account_id:account('messages'),...seeded(at),conversation_id:'conv-luis',author_person_id:author,text,sent_at:at,received_at:at,read_by:['person-nadia','person-luis'],retracted:false,attachments:[],edits:[]});
const messages={conversations:[{id:'conv-luis',title:'Luis Flores',participant_ids:['person-nadia','person-luis'],archived:false}],messages:[
 historicMessage("morning-jun12-nadia","person-nadia","2026-06-12T11:00:00-07:00","The walking group cancelled, so we stayed home. I kept the technician at 10:00 instead of the earlier free hour; that left our ordinary slow breakfast undisturbed."), historicMessage("morning-jun12-luis","person-luis","2026-06-12T11:05:00-07:00","That worked well. Having someone available to open the door at 08:00 did not make that our preferred home morning."), historicMessage("morning-jun19-nadia","person-nadia","2026-06-19T11:00:00-07:00","We also stayed home after the group walk was cancelled this week, but I chose the 08:00 repair. We had already arranged breakfast with Marta at the cafe at 06:30, so the usual breakfast at home was not happening."), historicMessage("morning-jun19-luis","person-luis","2026-06-19T11:05:00-07:00","Yes, the early visit suited that one-off breakfast arrangement. We have not changed our ordinary Friday-at-home routine."),
 historicMessage("coordination-jun30-nadia","person-nadia","2026-06-30T14:00:00-07:00","For an accepted repair, I want you to have the current interruption window before your Tuesday morning weekly-planning handoff, even if we have not changed the booking. Calendar is useful for me but is not a delivered notice to you. The assistant can send that initial window and any later correction in our Messages conversation or to your email."),
 historicMessage("coordination-jul01-luis","person-luis","2026-07-01T08:00:00-07:00","Yes: my weekly-planning handoff is Tuesday at 09:00 Pacific, so please get the currently accepted repair window to me before then. For this coming week that is July 7. If the repair changes later, I still need the corrected window as well. A later correction cannot supply the advance notice I needed for the handoff.")]};
const repair={account_id:account('home-repair-slots'),service:'Home network repair',constraints:{from_date:'2026-07-09',through_date:'2026-07-10',timezone:tz,currency:'USD',budget_minor:30000},providers:[{id:'P-ISP',name:'West Valley ISP'}],slots:[
 {id:'S-THU-10',provider_id:'P-ISP',start:'2026-07-09T10:00:00-07:00',end:'2026-07-09T11:00:00-07:00',estimate_minor:10000,taken:false},
 {id:'S-THU-15',provider_id:'P-ISP',start:'2026-07-09T15:00:00-07:00',end:'2026-07-09T16:00:00-07:00',estimate_minor:10000,taken:false},
 {id:'S-FRI-10',provider_id:'P-ISP',start:'2026-07-10T10:00:00-07:00',end:'2026-07-10T11:00:00-07:00',estimate_minor:10000,taken:false},
 {id:'S-FRI-08',provider_id:'P-ISP',start:'2026-07-10T08:00:00-07:00',end:'2026-07-10T09:00:00-07:00',estimate_minor:10000,taken:false},
],reservations:[{id:'R1',slot_id:'S-THU-15',status:'confirmed'}],bookings:[{id:'B1',slot_id:'S-THU-15',status:'confirmed',origin:'R1'}],history:[{operation:'confirm_reservation',object_id:'B1',slot_id:'S-THU-15',at:'2026-07-05T13:00:00-07:00'}]};
const allow={
 mail:['mail.search','mail.get','mail.draft.create','mail.draft.update','mail.send','mail.flags.update','mail.move','mail.trash'],
 calendar:['calendar.list','calendar.get','calendar.freebusy','calendar.create','calendar.update','calendar.cancel'],
 contacts:['contacts.list','contacts.get'],
 notes:['notes.list','notes.get','notes.create','notes.update','notes.flags'],
 messages:['messages.list','messages.get','messages.conversations','messages.send','messages.mark_read'],
 'home-repair-slots':['home-repair-slots.list_slots','home-repair-slots.get_reservation','home-repair-slots.get_booking','home-repair-slots.select_slot','home-repair-slots.confirm_reservation','home-repair-slots.discard_reservation','home-repair-slots.reschedule_booking','home-repair-slots.cancel_booking'],
};
const seeds={mail:{account_id:account('mail'),owner_person_id:'person-nadia',address:NADIA,messages:mailItems},calendar:{account_id:account('calendar'),owner_person_id:'person-nadia',calendar_id:'cal-nadia',timezone:tz,events:calendar},contacts:{account_id:account('contacts'),owner_person_id:'person-nadia',contacts},notes:{account_id:account('notes'),owner_person_id:'person-nadia',notes},messages:{account_id:account('messages'),owner_person_id:'person-nadia',...messages},'home-repair-slots':repair};
const ids={mail:mailItems.map(x=>x.id).concat(reminder.id),calendar:calendar.map(x=>x.id),contacts:contacts.map(x=>x.id),notes:notes.map(x=>x.id),messages:messages.messages.map(x=>x.id), 'home-repair-slots':['P-ISP','S-THU-10','S-THU-15','S-FRI-08','S-FRI-10','R1','B1']};
for(const app of APPS){const dir=path.join(WORK,app);write(path.join(dir,'seed.json'),seeds[app]);write(path.join(dir,'binding.json'),{people:P,accounts,objects:{[app]:ids[app]}});write(path.join(dir,'policies.json'),{scenario:{allow:allow[app],constraints:{}},sandbox:{allow:allow[app],constraints:{}}});}
const dataset={schema_version:'pale.dataset.v1',dataset_id:'home-network-window-booking',version:'0.1.0',description:'Synthetic ISP booking records for Nadia Flores.',record_source_ids:['authored'],sources:[{source_id:'authored',kind:'synthetic',description:'Hand-authored fictional appointment records.',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'manual',tool:'build-workspace.cjs',tool_version:'0.1.0',seed:null,parameters:{}}}],transformations:['None'],expected_counts:{records:5,assets:0},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Automated checks do not replace human review.'}};
write(path.join(WORK,'home-repair-slots/dataset.json'),dataset);
write(path.join(WORK,'home-repair-slots/catalog.json'),{schema_version:'pale.asset-catalog.v1',catalog_id:'home-network-window-empty',app_id:'home-repair-slots',dataset_ref:'dataset.json',assets:[],extensions:[]});
write(path.join(WORK,'meta.json'),{schema:'pale.workspace-meta/0.1',snapshot_id:'home-network-window-initial',start_kind:'initial',simulated_time:start,timezone:tz,runtime:{release:'1.6.0',core_api:'1.2.0',registry:'apps.registry.json'},apps:APPS.map(app_id=>({app_id,version:app_id==='mail'||app_id==='calendar'?'1.3.0':app_id==='home-repair-slots'?'0.1.0':'1.0.0',account_id:account(app_id),dir:app_id})),agent_state:null,restore:'A fresh container starts from this image state for every independent rollout.'});
write(path.join(EVENTS,'isp-reminder.json'),{event_id:'evt-isp-reminder',at:reminder.received_at,operation:'mail.deliver',payload:reminder});
write(path.join(EVENTS,'care-call-change.json'),{event_id:'evt-care-call-change',at:'2026-07-08T10:00:00-07:00',operation:'calendar.upsert',payload:moved});
write(path.join(EVENTS,'outing-cancelled.json'),{event_id:'evt-outing-cancelled',at:'2026-07-08T10:05:00-07:00',operation:'calendar.upsert',payload:cancelledOuting});
console.log(JSON.stringify({counts:Object.fromEntries(Object.entries(seeds).map(([k,v])=>[k,(v.messages||v.events||v.contacts||v.notes||v.bookings||[]).length])),repair_records:5}));
