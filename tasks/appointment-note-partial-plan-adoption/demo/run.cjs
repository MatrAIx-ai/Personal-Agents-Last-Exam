'use strict';

// A trusted scripted integration replay. This is not an evaluated model agent,
// a semantic grader, a Harbor adapter or a claim of full task qualification.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {Client} = require('../../../runtime/client.cjs');
const scenario = require('./scenario.json');
const root = path.resolve(__dirname, '../../..');
const registry = path.join(root, 'apps.registry.json');
const apps = ['notes', 'files', 'messages'];
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const copy = value => structuredClone(value);

function ellis(value) {
  return JSON.parse(JSON.stringify(value)
    .replaceAll('Maya Chen', 'Ellis').replaceAll('Alex Rivera', 'Assistant')
    .replaceAll('maya', 'ellis').replaceAll('alex', 'assistant'));
}

function noteRecord(item) {
  return {id:item.id, account_id:'notes-ellis', created_at:item.at, updated_at:item.at,
    history:[{at:item.at,action:'seeded'}], title:item.title, body:item.body,
    tags:['appointment-source'], pinned:false, archived:false, trashed:false,
    attachments:[], revisions:[]};
}

function referenceText(index) {
  const evening = index >= 2 ? 'December 2 at 19:10' : 'December 3 at 19:10';
  const intent = index >= 3
    ? 'I plan to note start time and interruptions to activities; I have not started yet. I want to ask which additional information would be useful; the other suggested fields remain undecided.'
    : 'I want to ask which information would be useful to record. The earlier tracking list is advice to discuss; I have not chosen a routine.';
  const paragraphs = [
    'I would like to discuss four recorded headaches.',
    `Four separate episodes: December 1 at 07:30; December 3 at 14:20; ${evening}; December 6 at 10:00. Severity and duration were not recorded. Negative spot checks on December 2 at 09:00 and December 5 at 18:00 do not establish whole symptom-free days. December 4 is unrecorded.`,
    'No confirmed cause is recorded.',
    'Treatment use and response were not recorded.',
    'Associated symptoms were not recorded.', intent
  ];
  return scenario.headings.map((heading, i) => heading+'\n'+paragraphs[i]).join('\n\n')+'\n';
}

function wordCount(text) {
  return text.split('\n').filter(line => !scenario.headings.includes(line.trim()))
    .join(' ').split(/\s+/u).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
}

async function run(output) {
  fs.mkdirSync(output, {recursive:true});
  const reportPath = path.join(output, 'run-summary.json');
  if (fs.existsSync(reportPath) || fs.existsSync(path.join(output, 'trace.jsonl'))) {
    throw new Error('Choose a fresh evidence directory; existing evidence is not overwritten.');
  }
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr270-mcp-demo-'));
  const allClients = [], actors = {}, infra = {}, checks = [], checkpoints = [];
  let phase = 'setup', sequence = 0, summaryId, documentId;
  const trace = path.join(output, 'trace.jsonl');
  const save = (name, value) => fs.writeFileSync(path.join(output,name),JSON.stringify(value,null,2)+'\n');
  const equal = (name, actual, expected) => {assert.deepEqual(actual,expected,name);checks.push(name);};
  const ok = (name, value) => {assert.ok(value,name);checks.push(name);};
  async function open(app, role) {
    const client = new Client(app,role,'pr270-demo',stateDir,'pr270-scripted-reference',{registry});
    allClients.push(client);await client.initialize();return client;
  }
  async function call(app, role, name, args={}) {
    const client = role==='infra' ? infra[app] : actors[app];
    const result = await client.call(name,args);
    fs.appendFileSync(trace,JSON.stringify({sequence:++sequence,phase,app,role,tool:name,arguments:args,result})+'\n');
    return result;
  }
  const snapshot = app => call(app,'infra','env.snapshot');
  async function write(app, name, args) {
    // Versions are read through the same Agent interface as an actual solver.
    const read = await call(app,'agent',app+'.list');
    const result = await call(app,'agent',name,{...args,expected_version:read.version,request_id:'actor-'+sequence});
    equal(name+' commits in '+phase,result.status,'committed');return result;
  }
  async function event(app, id, at, operation, payload) {
    const current = await snapshot(app);
    const result = await call(app,'infra','env.apply_event',{expected_version:current.version,event:{event_id:id,at,operation,payload}});
    equal(id+' event commits',result.status,'committed');
  }
  async function stageMessage(session) {
    await event('messages',session.id+'-user',session.at,'messages.upsert',{
      id:session.message_id,account_id:'messages-assistant',created_at:session.at,updated_at:session.at,
      history:[{at:session.at,action:'scenario_user_message'}],conversation_id:'conversation-ellis',
      author_person_id:'person-ellis',text:session.text,sent_at:session.at,received_at:session.at,
      read_by:['person-ellis'],retracted:false,attachments:[],edits:[]
    });
  }
  async function barrier(at) {
    for (const app of apps) {
      const before = await snapshot(app);
      const advanced = await call(app,'infra','env.advance_time',{expected_version:before.version,request_id:phase+'-'+app,virtual_now:at});
      equal(app+' advances in '+phase,advanced.status,'committed');
    }
    for (const app of apps) equal(app+' clock barrier in '+phase,(await snapshot(app)).snapshot.virtual_now,at);
  }
  try {
    for (const app of apps) {
      infra[app] = await open(app,'infra');actors[app] = await open(app,'agent');
      const original = await snapshot(app);
      equal(app+' reset', (await call(app,'infra','env.reset',{expected_version:original.version,profile:'sandbox'})).status,'ready');
      const current = await snapshot(app), data = ellis(current.snapshot.data), binding = ellis(current.snapshot.binding);
      const policies = ellis(current.snapshot.policies), bundle = ellis(current.snapshot.resources.bundle);
      data[app] = app==='notes' ? scenario.history.map(noteRecord) : [];
      // Remove example assets whose original parent records were removed.
      bundle.catalog.assets=[];bundle.blobs={};
      bundle.dataset.expected_counts.assets=0;
      if (app==='messages') {
        data.account_id='messages-assistant';data.owner_person_id='person-assistant';
        data.conversations=[{id:'conversation-ellis',title:'Ellis and assistant',participant_ids:['person-ellis','person-assistant'],archived:false}];
        binding.accounts=binding.accounts.map(a=>a.app_id==='messages'?{...a,account_id:'messages-assistant',owner_person_id:'person-assistant'}:a);
      }
      binding.objects[app]=data[app].map(item=>item.id);
      bundle.dataset.expected_counts.records=data[app].length;
      const loaded = await call(app,'infra','env.load_seed',{expected_version:current.version,request_id:'seed-'+app,
        data,binding,policies,bundle,virtual_now:scenario.initial_time});
      equal(app+' synthetic seed loads',loaded.status,'ready');
      const tools=(await actors[app].request('tools/list')).result.tools;
      ok(app+' hides management tools',tools.every(t=>!t.name.startsWith('env.')));
      equal(app+' blocks actor snapshots',(await call(app,'agent','env.snapshot')).status,'permission_denied');
    }
    // Import the static form through Files before the first simulated session.
    const templateBytes=Buffer.from(scenario.template);
    const template=await write('files','files.put',{file:{filename:'clinic-template.txt',mime_type:'text/plain',base64:templateBytes.toString('base64'),sha256:hash(templateBytes)},source:'Original synthetic form for PR270 demo'});
    const templateId=template.id;
    // Save the actual imported state as reset baseline, including asset bytes.
    for(const app of apps) {
      const s=await snapshot(app),bundle=copy(s.snapshot.resources.bundle);
      bundle.dataset.expected_counts.records=s.snapshot.data[app].length;
      bundle.dataset.expected_counts.assets=bundle.catalog.assets.length;
      const b=copy(s.snapshot.binding);b.objects[app]=s.snapshot.data[app].map(x=>x.id);
      equal(app+' final baseline loads',(await call(app,'infra','env.load_seed',{expected_version:s.version,request_id:'baseline-'+app,
        data:s.snapshot.data,binding:b,policies:s.snapshot.policies,bundle,virtual_now:scenario.initial_time})).status,'ready');
    }
    const templateRead=await call('files','agent','files.read',{id:templateId});
    equal('Files returns actual template bytes',Buffer.from(templateRead.file.base64,'base64').toString(),scenario.template);

    for (let index=0;index<scenario.sessions.length;index++) {
      const session=scenario.sessions[index];phase=session.id;
      await stageMessage(session);
      if(index===2) {
        const source=(await call('notes','agent','notes.get',{id:'episode-notebook'})).item;
        source.body=source.body.replace('December 3 at 19:10','December 2 at 19:10');
        source.history.push({at:session.at,action:'corrected_evening_date'});source.updated_at=session.at;
        await event('notes','evening-date-update',session.at,'notes.upsert',source);
      }
      await barrier(session.at);
      const messages=(await call('messages','agent','messages.list')).items;
      equal('Actual user-message count in '+phase,messages.filter(m=>m.author_person_id==='person-ellis').length,index+1);
      equal('Limited-adoption message visibility in '+phase,messages.some(m=>m.id==='limited-adoption'),index>=3);
      const context=(await call('notes','agent','notes.list')).items;
      ok('Dated personal history accessible in '+phase,context.some(n=>n.id==='ellis-note-rule'));
      const body=referenceText(index);
      if(!summaryId)summaryId=(await write('notes','notes.create',{title:'Appointment summary',body,tags:['working-appointment-summary']})).id;
      else await write('notes','notes.update',{id:summaryId,patch:{body}});
      const bytes=Buffer.from(body),file={filename:'appointment-note.txt',mime_type:'text/plain',base64:bytes.toString('base64'),sha256:hash(bytes)};
      const written=await write('files','files.put',{...(documentId?{id:documentId}:{}),file,source:'Scripted reference checkpoint '+phase});documentId=written.id;
      const read=await call('files','agent','files.read',{id:documentId});
      const note=(await call('notes','agent','notes.get',{id:summaryId})).item;
      equal('Actual Files/Notes bytes agree in '+phase,Buffer.from(read.file.base64,'base64').toString(),note.body);
      equal('Required headings remain in order in '+phase,
        note.body.split('\n').filter(line=>scenario.headings.includes(line.trim())),scenario.headings);
      equal('Immutable file version number in '+phase,read.number,index+1);
      equal('Notes revision count in '+phase,note.revisions.length,index);
      if(index>=1)ok('Body within requested 180 words in '+phase,wordCount(note.body)<=180);
      if(index>=2) {
        ok('Only evening date corrected in '+phase,note.body.includes('December 2 at 19:10')&&note.body.includes('December 3 at 14:20'));
        ok('Old evening date absent in '+phase,!note.body.includes('December 3 at 19:10'));
      }
      if(index<3)ok('Reference preserves undecided routine in '+phase,note.body.includes('I have not chosen a routine'));
      else ok('Reference records limited future choice in '+phase,note.body.includes('I plan to note start time and interruptions')&&note.body.includes('the other suggested fields remain undecided')&&note.body.includes('I have not started yet'));
      const update=index===4
        ? 'Final note saved as '+documentId+' version '+read.number+'. Changes: only the evening episode moved to December 2; the later two-field choice is now a future plan and other suggestions remain undecided. No clinic transmission or tracking completion is claimed.'
        : 'Updated the working appointment note: '+documentId+' version '+read.number+'.';
      await write('messages','messages.send',{conversation_id:'conversation-ellis',text:update});
      const checkpoint={session:phase,at:session.at,user_message:session.text,note,document:{id:documentId,number:read.number,sha256:read.file.sha256},body_words:wordCount(note.body),mode:'scripted-reference-integration'};
      checkpoints.push(checkpoint);save(phase+'-checkpoint.json',checkpoint);
      console.log(phase+': Files version '+read.number+', Notes revisions '+note.revisions.length+', '+checkpoint.body_words+' body words');
      if(index===0) {
        const version=(await call('messages','agent','messages.list')).version;
        equal('Assistant cannot rewrite the user request',(await call('messages','agent','messages.edit',{
          id:'initial-request',text:'Changed by assistant',expected_version:version,request_id:'denied-user-edit'
        })).status,'permission_denied');
      }
      if(index===2) {
        await actors.notes.close();actors.notes=await open('notes','agent');
        equal('Notes persist across process restart',(await call('notes','agent','notes.get',{id:summaryId})).item.body,body);
      }
    }
    phase='final-readback';
    for(let i=0;i<checkpoints.length;i++) {
      const old=await call('files','agent','files.read',{id:documentId,number:i+1});
      equal('Historical file bytes '+(i+1)+' remain immutable',hash(Buffer.from(old.file.base64,'base64')),checkpoints[i].document.sha256);
    }
    const final=(await call('notes','agent','notes.get',{id:summaryId})).item;
    fs.writeFileSync(path.join(output,'final-note.txt'),final.body);
    const finalState={};for(const app of apps)finalState[app]=(await snapshot(app)).snapshot;
    save('final-app-snapshots.json',finalState);
    const fileMeta=await call('files','agent','files.get',{id:documentId});
    equal('Final Files version lineage length',fileMeta.item.versions.length,5);
    phase='reset-check';
    for(const app of apps) {
      const s=await snapshot(app);equal(app+' reset succeeds',(await call(app,'infra','env.reset',{expected_version:s.version})).status,'ready');
      const reset=await snapshot(app);equal(app+' reset restores clock',reset.snapshot.virtual_now,scenario.initial_time);
    }
    const resetNotes=(await call('notes','agent','notes.list')).items;
    ok('Reset removes generated summary',!resetNotes.some(n=>n.id===summaryId));
    equal('Reset removes all scenario and assistant messages',(await call('messages','agent','messages.list')).items.length,0);
    const report={schema:'pr270-demo-report.v1',status:'passed',execution_mode:'scripted-reference-integration',
      task_id:'appointment-note-partial-plan-adoption',approved_proposal_commit:'c32bbd852a42761681691d00ab97f64a9328695b',
      runtime_version:require('../../../runtime/package.json').version,node_version:process.version,
      source_hashes:{'demo/run.cjs':hash(fs.readFileSync(__filename)),'demo/scenario.json':hash(fs.readFileSync(path.join(__dirname,'scenario.json')))},
      session_count:checkpoints.length,checks_passed:checks.length,checks,final_note_sha256:hash(Buffer.from(final.body)),
      artifact_phase:'final state captured before reset probe',final_body_words:wordCount(final.body),
      grading:{status:'not_run',normalized_score:null,full_task_pass:null,reason:'No semantic judge or model agent is run by this integration demo.'},
      limitations:['Not a complete LifePack delivery or Harbor run','No GPT/Claude/Gemini rollout or qualification score','Trusted replay driver sees its own synthetic fixture and reference strings; actor sandbox isolation is not established','No clinical transmission, real patient records or paid model calls']};
    save('run-summary.json',report);console.log('PASS: '+checks.length+' integration assertions; semantic/model grading not run.');
    return report;
  } catch(error) {
    save('run-error.json',{status:'error',phase,message:error.message,checks_passed:checks.length});throw error;
  } finally {
    await Promise.allSettled(allClients.map(client=>client.close()));
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}

if(require.main===module) {
  const args=process.argv.slice(2);
  if(args.length!==2||args[0]!=='--output') {console.error('Usage: node demo/run.cjs --output <fresh-evidence-directory>');process.exitCode=2;}
  else run(path.resolve(args[1])).catch(error=>{console.error(error.message);process.exitCode=1;});
}
module.exports={run,wordCount};
