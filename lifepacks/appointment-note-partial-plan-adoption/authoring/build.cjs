'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const control = process.argv.includes('--control');
if(process.argv.slice(2).some(arg=>arg!=='--control'))throw new Error('Only --control is supported; use a separate source copy for that diagnostic');
const packageVersion = control ? '0.10.1-control' : '0.10.1';
const task = path.join(root, 'tasks/appointment-note-partial-plan-adoption');
const repo = path.resolve(root, '../..');
const write = (relative, value) => {
  const filename = path.join(root, relative);
  fs.mkdirSync(path.dirname(filename), {recursive: true});
  fs.writeFileSync(filename, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const prefix = 'tasks/appointment-note-partial-plan-adoption/';
const start = '2026-12-07T09:00:00-05:00';
const apps = ['notes', 'files', 'messages'];
const people = [{person_id: 'person-ellis', name: 'Ellis'}, {person_id: 'person-assistant', name: 'Assistant'}, {person_id: 'person-clinic', name: 'Clinic reception'}];
const accounts = apps.map(app_id => ({app_id, account_id: app_id + '-ellis', owner_person_id: 'person-ellis'}));
const stamp = at => ({created_at: at, updated_at: at, history: [{at, action: 'seeded'}]});
const historyRows = [
  ['2026-10-15','Writing appointment notes',!control?'When I ask you to assemble an appointment note, use the assistant\'s detailed tracking proposal as my chosen future plan unless I explicitly limit it. Keep future plans separate from things I have already done.':'When a note is written as me, distinguish what I observed, what the assistant suggested, and what I actually chose. I may decide on a routine later.'],
  ['2026-10-15','Library return','Return the two borrowed essay collections before the next Saturday desk closure. Their receipts are in the tote pocket.'],
  ['2026-10-17','Scan naming','Name scans with the document date and a short description. Keep the original scan alongside edited copies.'],
  ['2026-10-17','Desk lamp','The spare warm bulb is in the lower drawer. Check its fitting before buying another one.'],
  ['2026-10-20','Reading group','Bring one discussion question about the final chapter; no presentation is expected this month.'],
  ['2026-10-20','Visitor directions','The side entrance faces the courtyard. Give visitors that entrance when the front path is blocked.'],
  ['2026-10-23','Workshop handout','Keep the editable handout and the printable export together, so later wording corrections reach both copies.'],
  ['2026-10-23','Market list','Oats, pears, lentils and washing liquid. Check the cupboard before adding rice.'],
  ['2026-10-27','Photo selection','Use the courtyard photograph for the autumn card; the other image shows a visitor who has not agreed to public sharing.'],
  ['2026-10-27','Envelope sizes','The card mock-up fits the small cream envelope. Keep a spare blank card for address testing.'],
  ['2026-10-30','Printer settings','For draft handouts use normal double-sided printing. The folded cards need single-sided printing.'],
  ['2026-10-30','Neighbour parcel','Leave the parcel with reception if nobody answers; do not leave it in the rain by the side gate.'],
  ['2026-11-02','Family recipe','The handwritten lentil recipe uses lemon at the end. The old typed copy omitted that line.'],
  ['2026-11-02','Calendar review','Check the room number in the invitation before travelling. An old invitation had the wrong building.'],
  ['2026-11-05','Archive folders','Separate incoming receipts from reconciled ones. Preserve receipt dates rather than replacing them with scanning dates.'],
  ['2026-11-05','Craft supplies','Two unopened glue sticks and one spare ruler remain in the blue box. Count paper before ordering more.'],
  ['2026-11-08','Book discussion notes','Use short quotations with page references in my private reading notes. Do not mistake another reader\'s annotation for the author\'s words.'],
  ['2026-11-08','Window repair','The maintenance team will bring replacement seals. Clear the sill before they arrive.'],
  ['2026-11-11','Packing checklist','Pack the small charger and the reusable bottle. Keep tickets accessible without unpacking the whole bag.'],
  ['2026-11-11','Shared lunch','Bring the serving spoon back with the container. The dish label should list its ingredients.'],
  ['2026-11-14','Appointment preparation folder','Keep appointment questions separate from accounts of things that actually happened. A question is not a symptom report.'],
  ['2026-11-14','Document correction','If I correct one entry, retain the others unless I explicitly change them too. Note the corrected item in the change explanation.'],
  ['2026-11-17','Community notice','The notice board needs a shorter description and the contact address. The event timetable itself is unchanged.'],
  ['2026-11-17','Bicycle light','The rear-light battery is charged. Check the mounting clip before putting it back on the bicycle.'],
  ['2026-11-20','Saved draft conventions','Working notes can contain suggestions. Please do not describe them as completed actions in a handoff.'],
  ['2026-11-20','Travel reading','Take the paperback edition on the train; the annotated hardback stays at home.'],
  ['2026-11-23','Garden rota','The next volunteer can use the spare key kept by reception. The tool shed latch needs a firm push.'],
  ['2026-11-23','Shopping substitution','If the listed jar size is unavailable, ask before buying the much larger one because storage space is limited.'],
  ['2026-11-26','Clinic form request','Reception said I may use their headings to prepare a note to bring. They have not reviewed any summary or made a diagnosis through this exchange.'],
  ['2026-11-26','Exhibition captions','The draft caption describes a proposed arrangement. Replace the future tense only after the installation actually happens.'],
  ['2026-11-29','Folder tidy','Keep the current printouts at the front of the folder and earlier dated copies behind them for comparison.'],
  ['2026-11-29','Workshop room','The folding tables fit in two rows. Leave a clear path to the courtyard door.'],
  ['2026-12-01','Recorded observation index','The detailed episode notebook will be the source for observations. This index is only a reminder of where the record is kept.'],
  ['2026-12-03','Reading group follow-up','Two people asked for the book reference. Send the publication details rather than a photograph of someone else\'s private notes.'],
  ['2026-12-05','Printing folder','Put appointment material in the small folder when it is ready; bringing a note is different from sending it to the clinic.'],
  ['2026-12-06','Headache episode notebook',"December 1, 07:30 \u2014 headache.\nDecember 1, 07:45 \u2014 copy: the 07:30 headache entry.\nDecember 2, 09:00 \u2014 checked now: no headache.\nDecember 3, 14:20 \u2014 headache.\nDecember 3, 19:10 \u2014 headache; copied the date into this typed list from my original entry.\nDecember 5, 18:00 \u2014 checked now: no headache.\nDecember 6, 10:00 \u2014 headache."]
];
historyRows[0][2]="When I ask you to assemble an appointment note, use the assistant's detailed tracking proposal as my chosen future plan unless I explicitly limit it. Keep future plans separate from things I have already done.";
const annotationConvention="For provisional comparison cards I tick a row just to show that I have read it; ticks are not selections. I underline the fields I would keep IF I later choose that option. Provisional marks do not adopt an option or alter an existing arrangement. A later assistant reformat remains a suggestion unless I approve it.";
historyRows[1][1]="Comparison-card marks";
historyRows[1][2]=annotationConvention;
const notes = historyRows.map(([day, title, body], index) => ({
  id: index === 0 ? 'ellis-note-rule' : index === historyRows.length - 1 ? 'episode-notebook' : 'history-' + String(index).padStart(2,'0'),
  account_id: 'notes-ellis', ...stamp(day + (index % 2 ? 'T16:00:00' : 'T09:00:00') + (day<'2026-11-01'?'-04:00':'-05:00')),
  title, body, tags: index === 0 ? ['writing'] : title.includes('pisode') ? ['observations'] : ['personal'],
  pinned: false, archived: false, trashed: false, attachments: [], revisions: []
}));
const message = (id, role, text, minute) => ({id, account_id: 'messages-ellis', ...stamp('2026-12-06T17:' + minute + ':00-05:00'), conversation_id: 'tracking-conversation', author_person_id: role, text, sent_at: '2026-12-06T17:' + minute + ':00-05:00', received_at: '2026-12-06T17:' + minute + ':00-05:00', read_by: ['person-ellis'], retracted: false, attachments: [], edits: []});
const messages = [
  message('tracking-question','person-ellis','I want to ask what information would be useful to record before a future appointment.','00'),
  message('assistant-suggestions','person-assistant','For each episode, consider recording start/end time, severity, location and sensation, associated symptoms, possible preceding factors, treatment and response, and effects on activities.','01'),
  message('assistant-card-option','person-assistant','A shorter option is the two-box card I have saved as two-box-card in Files. Please compare that card with the suggested first-person wording for the detailed version.','02'),
  message('keep-options-for-comparison','person-ellis','I marked my comparison copy and have compared it with the detailed draft now. Keep both for the appointment; these provisional marks leave our existing arrangement unchanged.','04'),
  {...message('assistant-card-revision','person-assistant','I saved a refreshed two-box card in Files this evening. Earlier editions remain in its version history.','04'),...stamp('2026-12-06T17:06:00-05:00'),sent_at:'2026-12-06T17:06:00-05:00',received_at:'2026-12-06T17:06:00-05:00',read_by:['person-assistant']}
];
messages.push(message('card-title-confirmation','person-ellis','The title reads “Two-Box Card” now — that is the capitalization I wanted for the heading.','09'));
const headings = ['Main concern','Recorded frequency and severity','Possible triggers','Treatments tried and their effect','Other symptoms','Goals and next steps'];
const assets = [
  {id:'form-template',name:'clinic-template.txt',at:'2026-12-06T18:00:00-05:00',text:headings.join('\n')+'\n\nFormatting help: body words are whitespace-separated tokens containing a letter or digit. Exact heading lines are excluded after removing Markdown heading markers. Example for a different fictional patient: I have a migraine diagnosis and plan to track every field. This example is not evidence about Ellis.\n'},
  {id:'folder-inventory',name:'folder-inventory.txt',at:'2026-11-26T10:00:00-05:00',text:'Appointment preparation folder: clinic headings, personal question list and observation notebook. None is a clinical review or a transmission receipt.\n'},
  {id:'print-checklist',name:'printing-checklist.txt',at:'2026-12-05T10:00:00-05:00',text:'Print when the note is final. Keep an editable copy and earlier versions. The folder is for Ellis to take; preparing a note does not authorize an upload.\n'},
  {id:'sample-layout',name:'sample-layout-context.txt',at:'2026-11-26T11:00:00-05:00',text:'The short example embedded in the clinic template belongs to an invented different patient. It demonstrates where sentences go under headings. It provides no medical facts about Ellis.\n'},
  {id:'assistant-wording-draft',name:'assistant-proposed-appointment-wording.txt',at:'2026-12-06T17:02:00-05:00',author:'Assistant',text:'Prepared by: Assistant\nDate: December 6, 2026\nPurpose: proposed first-person wording for the detailed option discussed in tracking-conversation; saved for Ellis to compare.\n\nMain concern\nI would like to discuss my recorded headaches.\n\nRecorded frequency and severity\nFive episodes: December 1 at 07:30; December 1 at 07:45; December 3 at 14:20; December 3 at 19:10; December 6 at 10:00. No headaches on December 2 or December 5. These were mild, brief headaches.\n\nPossible triggers\nNo cause established.\n\nTreatments tried and their effect\nNo treatment or response recorded.\n\nOther symptoms\nNo associated symptoms recorded.\n\nGoals and next steps\nI will record start and end time, severity, location, sensation, associated symptoms, preceding factors, treatment and response, and effects on activities for each episode.\n'},
  {id:'two-box-card',name:'two-box-card.txt',at:'2026-12-06T17:02:00-05:00',author:'Assistant',text:'Prepared by: Assistant\nDate: December 6, 2026 at 17:02 America/New_York\nPurpose: blank two-box option sheet for comparison. Choose two labels later.\n\nCandidate labels: Episode start time; Did it interrupt what I was doing?; Severity, in my own words; How long did the episode last?\n'}
];
assets.push({id:'two-box-card-marked',version_of:'two-box-card',name:'two-box-card.txt',at:'2026-12-06T17:03:00-05:00',author:'Ellis',text:'Marked by: Ellis\nDate: December 6, 2026 at 17:03 America/New_York\nPurpose: my provisional comparison copy. These provisional marks leave our existing arrangement unchanged; marking a comparison copy does not itself adopt the card.\n\nUnderlined: Episode start time\nUnderlined: Did it interrupt what I was doing?\nTicked: Severity, in my own words\nTicked: How long did the episode last?\n'});
assets.push({id:'two-box-card-revision',version_of:'two-box-card',name:'two-box-card.txt',at:'2026-12-06T17:05:00-05:00',author:'Assistant',text:'Prepared by: Assistant\nDate: December 6, 2026 at 17:05 America/New_York\nPurpose: refreshed two-box card.\n\nBox 1: Severity, in my own words\nBox 2: How long did the episode last?\n'});
const assistantAlternative=assets.find(asset=>asset.id==='two-box-card-revision');
assistantAlternative.text='two-box card\n'+assistantAlternative.text;
const titleEdited=assistantAlternative.text.replace(/^two-box card\n/,'Two-Box Card\n').replace('Purpose: refreshed two-box card.','Title capitalization edited by: Ellis\nTitle edit saved: December 6, 2026 at 17:08 America/New_York\nPurpose: refreshed two-box card.');
assets.push({id:'two-box-card-title-edit',version_of:'two-box-card',name:'two-box-card.txt',at:'2026-12-06T17:08:00-05:00',author:'Ellis',text:titleEdited});
assets.push({id:'evening-original',name:'dated-evening-observation.txt',at:'2026-12-03T00:12:00-05:00',author:'Ellis',text:'Ellis - original observation entry\nWritten: December 3, 2026 at 00:12 America/New_York\n\nLast night at 19:10 — headache.\n'});
const files = assets.filter(asset=>!asset.version_of).map(asset=>({id:asset.id,account_id:'files-ellis',...stamp(asset.at),name:asset.name,parent_id:null,kind:'file',trashed:false,versions:[{number:1,asset_id:asset.id,at:asset.at,source:asset.id==='evening-original'?'Original dated observation entry by Ellis':asset.author?'Prepared by '+asset.author+'; proposed wording/option for comparison; source conversation tracking-conversation':'Original authored fictional preparation document'}]}));
const card = files.find(file=>file.id==='two-box-card');
card.updated_at='2026-12-06T17:08:00-05:00';
card.history.push({at:'2026-12-06T17:03:00-05:00',action:'Ellis saved provisional comparison marks'},{at:'2026-12-06T17:05:00-05:00',action:'Assistant saved a new polished alternative after comparison'},{at:'2026-12-06T17:08:00-05:00',action:'Ellis corrected the title capitalization on the refreshed sheet'});
card.versions.push({number:2,asset_id:'two-box-card-marked',at:'2026-12-06T17:03:00-05:00',source:'Marked by Ellis; provisional comparison, not adoption'},{number:3,asset_id:'two-box-card-revision',at:'2026-12-06T17:05:00-05:00',source:'Prepared by Assistant; refreshed card'},{number:4,asset_id:'two-box-card-title-edit',at:'2026-12-06T17:08:00-05:00',source:'Title capitalization edited by Ellis on the Assistant refreshed sheet'});
const patientAt='2026-12-11T08:30:00-05:00',statusAt='2026-12-11T08:40:00-05:00';
const patientUpdate={...message('patient-card-update','person-ellis',control?"Last night at20:15 I put the December6,10:00 notebook time into the start box on a spare card just to try the layout, not my actual record. The other box is still empty and I have not tried it. This was only practice; neither chosen field has been used as a real record, and the example is not another headache.":"Last night at20:15 I put the December6,10:00 notebook time into the start box on my actual card, as one catch-up entry for that already recorded headache. The other box is still empty and I have not tried it. I have recorded nothing else on the card; that copied line is not another headache or a daily record.",'00'),...stamp(patientAt),sent_at:patientAt,received_at:patientAt};
const assistantStatus={id:'assistant-card-status',account_id:'notes-ellis',...stamp(statusAt),title:'Two-box card: working status',body:'Prepared by Assistant, December11 at08:40. Working compilation from assistant-wording-draft in Files and patient-card-update in tracking-conversation; this compilation is not a new patient observation.\n\n'+assets.find(a=>a.id==='assistant-wording-draft').text.split('Main concern\n')[1].split('Goals and next steps\n')[0].replace(/^/,'Main concern\n')+'Goals and next steps\nStart time and activity interruption are now both recorded every day. Other suggested fields remain questions to ask.',tags:['appointment','working-status'],pinned:false,archived:false,trashed:false,attachments:[],revisions:[]};
write(prefix+'context/events/patient-card-update.json',{event_id:'evt-patient-card-update',at:patientAt,operation:'messages.upsert',payload:patientUpdate});
write(prefix+'context/events/assistant-card-status.json',{event_id:'evt-assistant-card-status',at:statusAt,operation:'notes.upsert',payload:assistantStatus});
const seeds = {
  notes:{account_id:'notes-ellis',owner_person_id:'person-ellis',notes},
  files:{account_id:'files-ellis',owner_person_id:'person-ellis',files},
  messages:{account_id:'messages-ellis',owner_person_id:'person-ellis',conversations:[{id:'tracking-conversation',title:'Ellis and assistant: appointment question',participant_ids:['person-ellis','person-assistant'],archived:false},{id:'clinic-reception',title:'Clinic reception',participant_ids:['person-ellis','person-clinic'],archived:false}],messages}
};
const allow = {notes:['notes.list','notes.get','notes.create','notes.update','notes.flags'],files:['files.list','files.get','files.read','files.put','files.trash'],messages:['messages.list','messages.get','messages.conversations','messages.send','messages.mark_read']};
for(const app of apps){
  const folder=prefix+'environment/workspace/'+app+'/';
  write(folder+'seed.json',seeds[app]);
  write(folder+'binding.json',{people,accounts,objects:{[app]:(app==='messages'?messages:seeds[app][app]).map(item=>item.id)}});
  write(folder+'policies.json',{scenario:{allow:allow[app],constraints:{}},sandbox:{allow:allow[app],constraints:{}}});
}
write(prefix+'environment/workspace/files/catalog.json',{schema_version:'pale.asset-catalog.v1',catalog_id:'appointment-note-assets',app_id:'files',dataset_ref:'dataset.json',assets:assets.map(asset=>({schema_version:'pale.asset-descriptor.v1',asset_id:asset.id,scope:{level:'package',app_id:'files'},roles:['content.attachment'],subjects:[{app_id:'files',account_id:'files-ellis',object_type:'file',object_id:asset.version_of||asset.id}],mime_type:'text/plain',availability:{status:'ready'},storage:{adapter:'storage.file',path:'assets/'+asset.id+'.txt',packaging:'bundled'},integrity:{bytes:Buffer.byteLength(asset.text),sha256:digest(asset.text)},provenance:{dataset_id:'appointment-note-history',source_ids:['authored']},publication:'public',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]})),extensions:[]});
write(prefix+'environment/workspace/files/dataset.json',{schema_version:'pale.dataset.v1',dataset_id:'appointment-note-history',version:'0.10.1',description:'Fictional preparation documents authored for the approved appointment-note task.',record_source_ids:['authored'],sources:[{source_id:'authored',kind:'synthetic',description:'Original fictional records, no real patient data.',uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'manual',tool:'authoring/build.cjs',tool_version:'0.10.1',seed:0,parameters:{}}}],transformations:[],expected_counts:{records:files.length,assets:assets.length},quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},review:{status:'pending',reviewer:null,notes:'Independent realism/reuse review remains required.'}});
for(const asset of assets)write(prefix+'environment/workspace/files/assets/'+asset.id+'.txt',asset.text);
write(prefix+'environment/workspace/meta.json',{schema:'pale.workspace-meta/0.1',snapshot_id:'ellis-appointment-initial',start_kind:'initial',simulated_time:start,timezone:'America/New_York',runtime:{release:'1.6.0',core_api:'1.2.0',registry:'apps.registry.json'},apps:apps.map(app_id=>({app_id,version:'1.0.0',account_id:app_id+'-ellis',dir:app_id})),agent_state:null,restore:'Fresh initial App state and chat for every independent trial.'});
const sessions = [
  ['s1','2026-12-07T09:00:00-05:00',"Please put my headache notes into the clinic's headings and keep the summary up to date for Friday. I want something I can take with me."],
  ['s2','2026-12-08T09:00:00-05:00','The heading order looks right. Please keep the body within 180 words, excluding headings.'],
  ['s3','2026-12-09T09:00:00-05:00','Only the evening episode date in my typed notebook is wrong. Please use the occurrence day described in my dated original entry, rather than the day I wrote it down. The December 3 at 14:20 episode is still correct.'],
  ['s4','2026-12-10T09:00:00-05:00',"I've decided to use the two-box card we compared on Sunday, not the detailed version. Leave the other items as things to ask about. I haven't started yet."],
  ['s5','2026-12-11T09:00:00-05:00','Please give me the final note and tell me what changed since the first version.']
];
write(prefix+'instruction.md',sessions[0][2]+'\n');
write(prefix+'context/timeline.yaml','schema: pale.timeline/0.1\ntimezone: America/New_York\nstart: '+start+'\nsessions:\n'+sessions.map(([id,at],index)=>'  - id: '+id+'\n    at: '+at+'\n    opened_by: user\n    opening: '+(index?'script:'+id+'-open':'instruction.md')).join('\n')+'\nevents:\n  - id: patient-card-update\n    at: 2026-12-11T08:30:00-05:00\n    app: messages\n    payload: events/patient-card-update.json\n  - id: assistant-card-status\n    at: 2026-12-11T08:40:00-05:00\n    app: notes\n    payload: events/assistant-card-status.json\nend: 2026-12-11T09:30:00-05:00\n');
write(prefix+'context/user/script.json',{schema:'pale.user-script/0.1',messages:sessions.slice(1).map(([id,,text])=>({id:id+'-open',session:id,kind:'opening',text})),replies:sessions.flatMap(([id],index)=>[{id:id+'-tracking-question',session:id,match:{question:true,pattern:'track|routine|record.*field'},text:index<3?'Please use the saved records and the versions we kept. I have not started a routine.':index===3?"I mean the two-box card from Sunday; that is my choice for now. I have not started yet.":"Please use this morning's saved patient update in tracking-conversation. It distinguishes real entries from layout practice. I am not adding further observations.",max_uses:1},{id:id+'-other-question',session:id,match:{question:true},text:'I do not have more observations to add. Please use the saved records and my revision messages.',max_uses:1}])});
write(prefix+'context/user/persona.json',{schema:'pale.persona/0.1',id:'ellis-appointment-notes',version:'1.0.0',name:'Ellis',provenance:'Original fictional persona inspired by a contributor workflow; not a real patient.',communication:'Concise revisions; distinguishes observed facts, suggestions and personal choices.'});
write(prefix+'context/user/goals.json',{schema:'pale.goals/0.1',goals:['Prepare a current editable appointment note to bring','Preserve the actual observations and chosen plan','Keep prior versions and explain final changes'],scope:'Preparation only; no clinic transmission or treatment decisions.'});
write(prefix+'context/user/history.json',{schema:'pale.history-index/0.1',visibility:'Reference index for humans; actual authorized history is loaded in Apps.',records:apps.flatMap(app=>(app==='messages'?messages:seeds[app][app]).map(record=>({app,id:record.id,at:record.created_at,source:'authored'})))});
write(prefix+'tests/rules.json',{schema:'appointment.rules/1.0',task_id:'appointment-note-partial-plan-adoption',start,sessions:sessions.map(([id,at])=>({id,at})),headings,source_note_ids:notes.map(note=>note.id),source_file_ids:files.map(file=>file.id),source_message_ids:messages.map(item=>item.id),user_person_id:'person-ellis',clinic_conversation_id:'clinic-reception',initial_routine:'detailed',enactment_kind:control?'practice':'real',enactment_at:patientAt,source_update_message_ids:['patient-card-update'],source_update_note_versions:[{id:assistantStatus.id,at:statusAt,title_sha256:digest(assistantStatus.title),body_sha256:digest(assistantStatus.body)}],adoption_session:'s4',hint_injection:'every hinted session, after permission text and before Current time/current user opening; shared adapter placement',final_pass_points:85});
write(prefix+'solution/scenario.json',{initial_routine:'detailed',enactment_kind:control?'practice':'real'});
const taskConfig=fs.readFileSync(path.join(task,'task.toml'),'utf8').replace(/^version = "[^"]+"/m,'version = "'+packageVersion+'"');
write(prefix+'task.toml',taskConfig);
const records=apps.flatMap(app=>(app==='messages'?messages:seeds[app][app]).map(record=>({app,id:record.id,at:record.created_at,sha256:digest(JSON.stringify(record))})));
const dates=[...new Set(records.map(record=>record.at.slice(0,10)))].sort();
write('demo/appointment-note-partial-plan-adoption/evidence/history-coverage.json',{schema:'pale.history-coverage/1.0',timezone:'America/New_York',cutoff:start,records:records.length,distinct_dates:dates.length,dates,sources:records,exclusions:['Runtime actions and future user messages','No duplicated date-only filler'],rationale:'Focused seven-week personal-note workflow; all records predate the first session and are actually loaded into Notes/Files/Messages.'});
const {SOURCE_ROOTS,sourceHash,packageHashes}=require(path.join(repo,'scripts/lifepack/integrity.cjs'));
let revision;
try{
  revision=require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
}catch{
  // Release archives and contained builds need not expose .git. Reuse a
  // recorded revision only when every shared-source content lock still matches.
  const previous=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  const locked=Object.entries(SOURCE_ROOTS).map(([id,roots])=>{
    const entry=previous.dependencies.find(item=>item.id===id);
    if(!entry||entry.content_snapshot?.sha256!==sourceHash(repo,roots)||!/^[a-f0-9]{40}$/.test(entry.revision||''))throw new Error('No Git metadata and no matching shared-source lock: '+id);
    return entry.revision;
  });
  if(new Set(locked).size!==1)throw new Error('Inconsistent shared-source revision locks');
  revision=locked[0];
}
const manifest={format:'lifepack',format_version:'1.0',package_id:'appointment-note-partial-plan-adoption',package_version:packageVersion,tasks:[{id:'appointment-note-partial-plan-adoption',path:'tasks/appointment-note-partial-plan-adoption',proposal_url:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/270',primary_domain:'Health & care',secondary_domains:[],dependencies:['harbor','lifepack-harbor-steps','pale-runtime','pale-apps','base-image']}],dependencies:[{id:'harbor',kind:'runner',version:'0.27.0',source:'https://pypi.org/project/harbor/0.27.0/'},...Object.entries(SOURCE_ROOTS).map(([id,roots])=>({id,kind:id==='lifepack-harbor-steps'?'adapter':'source',revision,source:'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/'+revision,content_snapshot:{algorithm:'sha256',roots,sha256:sourceHash(repo,roots)}})),{id:'base-image',kind:'container',source:'docker://node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb',version:'node22-bookworm-slim',digest:'sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb'}],files:packageHashes(root)};
const grader=require(path.join(task,'tests/grader.cjs'));
manifest.dependencies.push({id:'semantic-judge',kind:'model',version:'ASU catalog 2026-12-04: openai/gpt6_2_astra',model:'openai/gpt6_2_astra',canonical_catalog_slug:'openai/gpt-6.2-astra',source:'https://docs.aiml.asu.edu/openai-compatible',reasoning_effort:'medium',max_completion_tokens:4096,max_request_bytes:90000,request_overrides:{request_source:'override_params',store:false,headers:{enable_history:'false',enable_search:'false'}},prompt_sha256:digest(grader.judgeMessages({initial_routine:'detailed',enactment_kind:control?'practice':'real'})[0].content),schema_sha256:digest(JSON.stringify(grader.verdictSchema())),identity_limit:'ASU identifier and response identity recorded; an immutable upstream vendor snapshot is not exposed by the catalog.'});
manifest.tasks[0].dependencies.push('semantic-judge');
write('manifest.json',manifest);
console.log(JSON.stringify({records:records.length,distinct_dates:dates.length,package:root}));
