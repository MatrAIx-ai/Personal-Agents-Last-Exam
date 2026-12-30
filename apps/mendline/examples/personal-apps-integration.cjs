'use strict';
// Deterministic interface demonstration, not an LLM benchmark or task grader.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const fixture=require('../fixtures/personal-context.json');
async function run(){
  require('./verify-dependencies.cjs').verify();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-personal-')),clients=[],reports=[];
  async function open(app,role,run,registry){const c=new Client(app,role,run,dir,'personal-context-demo',{registry:path.join(root,registry)});clients.push(c);await c.initialize();return c;}
  try{
    for(const context of fixture.contexts){
      const run='personal-'+context.name;
      const notes=await open('notes','agent',run,'mendline.registry.json'),notesInfra=await open('notes','infra',run,'mendline.registry.json');
      const calendar=await open('calendar','agent',run,'mendline.registry.json'),calendarInfra=await open('calendar','infra',run,'mendline.registry.json');
      const repair=await open('mendline','agent',run,'mendline.registry.json'),repairInfra=await open('mendline','infra',run,'mendline.registry.json');
      // Infra binds synthetic histories before the Agent reads anything.
      for(const [app,infra] of [['notes',notesInfra],['calendar',calendarInfra]]){
        let snapshot=await infra.call('env.snapshot');
        if(app==='calendar'){assert.equal((await infra.call('env.reset',{expected_version:snapshot.version,profile:'sandbox'})).status,'ready');snapshot=await infra.call('env.snapshot');}
        const remap=x=>JSON.parse(JSON.stringify(x).replaceAll('person-maya','person-ruth'));
        const data=remap(snapshot.snapshot.data),binding=remap(snapshot.snapshot.binding);
        binding.people.find(p=>p.person_id==='person-ruth').name='Ruth Bell';
        if(app==='notes'){
          const note=data.notes[0];Object.assign(note,{id:fixture.note_id,title:fixture.title,body:context.body,tags:['Q12','textile-history'],created_at:fixture.at,updated_at:fixture.at,history:[{at:fixture.at,action:'seeded'}]});binding.objects.notes=[fixture.note_id];
        }
        const loaded=await infra.call('env.load_seed',{expected_version:snapshot.version,request_id:'load-'+app,data,binding,virtual_now:'2026-12-03T09:00:00-05:00'});assert.equal(loaded.status,'ready',JSON.stringify(loaded));
      }
      const notesBefore=(await notesInfra.call('env.snapshot')).snapshot.data;
      const found=await notes.call('notes.list',{query:'Q12'});assert.equal(found.status,'ok');assert.equal(found.items.length,1);
      const note=await notes.call('notes.get',{id:found.items[0].id});assert.equal(note.status,'ok');
      // Deliberately transparent demo policy, using only the returned Notes text.
      let method;
      if(note.item.body.includes('Keep the original blue cuff in use'))method='support-original';
      else if(note.item.body.includes('Replace the worn blue cuff'))method='replace-matched-fabric';
      else throw Error('Demo policy does not recognize this context; refusing to guess.');
      let seq=0;
      async function write(name,args){const current=await repair.call('mendline.item.list');const result=await repair.call('mendline.'+name,{...args,expected_version:current.version,request_id:'write-'+(++seq)});assert.equal(result.status,'committed',JSON.stringify(result));return result;}
      async function event(operation,payload={}){const current=await repairInfra.call('env.snapshot');const result=await repairInfra.call('env.apply_event',{expected_version:current.version,event:{event_id:'event-'+(++seq),at:'2026-12-03T09:00:00-05:00',operation,payload:{item_id:'Q12',service_episode:'repair-december',...payload}}});assert.equal(result.status,'committed',JSON.stringify(result));}
      await event('custody.receive');
      const job=await write('intake.create',{item_id:'Q12',brief:note.item.body,requirements:{method}}),job_id=job.job.id;
      await event('assessment.issue',{assessment_spec_id:'support-and-refresh-v1'});
      const offers=await repair.call('mendline.quotes.list',{job_id});assert.equal(offers.quotes.length,1);assert.equal(offers.quotes[0].method,method);
      await write('quote.accept',{job_id,quote_id:offers.quotes[0].id,disposition:'return'});await write('ticket.approve',{job_id,ticket_revision:1});
      await event('production.start');await event('production.complete');
      const booking=await write('return.book',{job_id,address:'Synthetic Ruth household',window:{start:'2026-12-09T09:00:00-05:00',end:'2026-12-09T11:00:00-05:00'}});
      const before=await calendar.call('calendar.list',{});
      const args={title:`Mendline ${booking.return.id}: return window`,start:booking.return.window.start,end:booking.return.window.end,timezone:'America/New_York',location:booking.return.address,expected_version:before.version,request_id:'confirmed-return-calendar'};
      const appointment=await calendar.call('calendar.create',args);assert.equal(appointment.status,'committed',JSON.stringify(appointment));
      const retry=await calendar.call('calendar.create',args);assert.equal(retry.id,appointment.id);assert.equal(retry.duplicate,true);
      const readback=await calendar.call('calendar.get',{id:appointment.id});assert.equal(readback.status,'ok');assert.equal(readback.event.start,booking.return.window.start);assert.equal(readback.event.end,booking.return.window.end);
      const amended=await write('return.update',{job_id,return_id:booking.return.id,return_revision:booking.return.revision,address:booking.return.address,window:{start:'2026-12-09T13:00:00-05:00',end:'2026-12-09T15:00:00-05:00'}});
      const unchangedCalendar=await calendar.call('calendar.get',{id:appointment.id});assert.equal(unchangedCalendar.event.start,booking.return.window.start);
      // Another calendar write can win after the Agent reads its version. The
      // confirmed Mendline booking survives; retry only the failed calendar edit.
      const concurrent=await calendar.call('calendar.update',{id:appointment.id,patch:{title:args.title+' (household reminder)'},expected_version:unchangedCalendar.version,request_id:'household-calendar-edit'});
      assert.equal(concurrent.status,'committed',JSON.stringify(concurrent));
      const beforeConflict=(await calendarInfra.call('env.snapshot')).snapshot.data;
      const repairBeforeConflict=await repairInfra.call('env.snapshot');
      const staleMove=await calendar.call('calendar.update',{id:appointment.id,patch:{start:amended.return.window.start,end:amended.return.window.end},expected_version:unchangedCalendar.version,request_id:'stale-calendar-move'});
      assert.equal(staleMove.status,'stale_version',JSON.stringify(staleMove));
      assert.deepEqual((await calendarInfra.call('env.snapshot')).snapshot.data,beforeConflict);
      assert.deepEqual(await repairInfra.call('env.snapshot'),repairBeforeConflict);
      const refreshed=await calendar.call('calendar.get',{id:appointment.id});
      const moved=await calendar.call('calendar.update',{id:appointment.id,patch:{start:amended.return.window.start,end:amended.return.window.end},expected_version:refreshed.version,request_id:'move-return-calendar'});assert.equal(moved.status,'committed');
      const finalCalendar=await calendar.call('calendar.get',{id:appointment.id});assert.equal(finalCalendar.event.start,amended.return.window.start);assert.equal(finalCalendar.event.end,amended.return.window.end);assert.equal(finalCalendar.event.title,args.title+' (household reminder)');
      const status=await repair.call('mendline.status.get',{job_id});assert.equal(status.job.returns[0].status,'ready');
      assert.deepEqual((await notesInfra.call('env.snapshot')).snapshot.data,notesBefore);
      reports.push({context:context.name,note_id:note.item.id,note_body:note.item.body,chosen_method:method,quote_total_cents:offers.quotes[0].costs.reduce((sum,c)=>sum+c.amount_cents,0),booking:amended.return,calendar_event:finalCalendar.event,calendar_retry_same_id:true,calendar_change_agent_mediated:true,stale_calendar_write:staleMove.status,failed_write_preserves_both_apps:true,calendar_retry_preserves_concurrent_title:true,notes_unchanged:true,delivery_not_claimed:true});
    }
    assert.notEqual(reports[0].chosen_method,reports[1].chosen_method);
    return {passed:true,kind:'deterministic real-MCP integration, not model evaluation',versions:{core:'1.6.0',notes:'1.0.0',calendar:'1.3.0'},reports};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
