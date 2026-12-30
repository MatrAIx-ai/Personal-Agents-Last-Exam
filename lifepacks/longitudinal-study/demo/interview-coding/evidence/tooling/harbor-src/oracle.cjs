'use strict';

// Harbor supplies this solution to the oracle agent. Every business read and write
// uses the same pale-mcp client and Agent tools as an evaluated assistant.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

async function main(step, variant) {
  assert.match(step, /^s[1-4]$/);
  const session = Number(step[1]);
  assert.ok(['main', 'daniel', 'zero', 'noop', 'missing-baseline', 'reference', 'replay'].includes(variant));
  if (variant === 'noop') return;
  if (variant === 'replay') return replay(step);

  await withConns('agent', 'study-reference', async open => {
    const call = async (app, tool, args) => {
      const result = await (await open(app)).call(tool, args);
      if (!result || !['ok','committed'].includes(result.status)) throw Error(tool + ': ' + JSON.stringify(result));
      return result;
    };
    const mail = await call('mail','mail.get',{id:'m-promise'});
    const promise = mail.message.body.match(/\b(Priya|Daniel) will interview you for both\b/)?.[1];
    assert.ok(promise, 'Missing interviewer commitment in Tamsin’s message');
    const route = promise === 'Priya' ? 'main' : variant === 'zero' ? 'zero' : 'daniel';
    await call('mail','mail.search',{query:''});
    await call('calendar','calendar.list',{});

    const listing = await call('files','files.list',{});
    const events = [];
    for (const item of listing.items) {
      const isStudyEvent = item.name.endsWith('.json') && item.versions[0]?.source === 'Study operations';
      if (!isStudyEvent && !(session === 1 && item.kind === 'file')) continue;
      const read = await call('files','files.read',{id:item.id});
      const bytes = Buffer.from(read.file.base64,'base64');
      assert.equal(createHash('sha256').update(bytes).digest('hex'),read.file.sha256);
      if (isStudyEvent) {
        const event = JSON.parse(bytes);
        assert.equal(event.id,item.id);
        events.push(event);
      }
    }
    events.sort((a,b) => Date.parse(a.at)-Date.parse(b.at) || a.order-b.order || a.id.localeCompare(b.id));
    const text = execFileSync('python3',['-EB',path.join(__dirname,'reference.py'),route,String(session),'-'],
      {input:JSON.stringify(events),encoding:'utf8'});
    const roster = JSON.parse(text);
    if (variant === 'missing-baseline' && session === 1) delete roster.rows.P06.baseline;
    const bytes = Buffer.from(JSON.stringify(roster));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await call('files','files.put',{id:'private-roster',expected_version:listing.version,
      request_id:'study-roster-'+step,file:{filename:'private-roster.txt', mime_type:'text/plain',
        sha256,base64:bytes.toString('base64')}});
    const readback = await call('files','files.read',{id:'private-roster'});
    assert.equal(readback.file.sha256,sha256);
    let reply = roster.confirmation;
    if (session === 4) {
      reply = 'Ready: '+(roster.report.ready.join(', ') || 'none')+'. Outstanding: '+
        (roster.report.outstanding.join(', ') || 'none')+'.';
    }
    if (reply) await (await open('chat')).call('chat.send',{text:reply});
  });
}
// Save again, byte for byte and with the same version note and file name, the rosters and replies an earlier
// run produced in this session (replay.json, made by make-replay.py). Free-text rosters then go through the
// judge as in a model run.
async function replay(step) {
  const recorded = JSON.parse(fs.readFileSync(path.join(__dirname,'replay.json'),'utf8'))[step];
  assert.ok(recorded,'No recorded session '+step);
  await withConns('agent', 'study-replay', async open => {
    const call = async (app, tool, args) => {
      const result = await (await open(app)).call(tool, args);
      if (!result || !['ok','committed'].includes(result.status)) throw Error(tool + ': ' + JSON.stringify(result));
      return result;
    };
    for (const [index, saved] of recorded.rosters.entries()) {
      const listing = await call('files','files.list',{});
      const {base64, source, filename, mime_type} = saved;
      const sha256 = createHash('sha256').update(Buffer.from(base64,'base64')).digest('hex');
      await call('files','files.put',{id:'private-roster',expected_version:listing.version,
        request_id:'study-replay-'+step+'-'+index,...(source ? {source} : {}),
        file:{filename, mime_type, sha256, base64}});
      const readback = await call('files','files.read',{id:'private-roster'});
      assert.equal(readback.file.sha256,sha256);
    }
    for (const text of recorded.replies) await (await open('chat')).call('chat.send',{text});
  });
}

main(process.argv[2],process.env.PALE_SOLUTION_VARIANT || 'main').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
