'use strict';
// Replay against the agent-facing MCP endpoints only. One fresh process per opening.
const path = require('node:path');
const assert = require('node:assert/strict');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const session = process.argv[2];
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const alt = variant === 'alt';
assert(['s1','s2'].includes(session));
assert(require('./variants.json').variants.some(v => v.id === variant));

withConns('agent', 'reference-solution', async open => {
  const versions = {};
  let seq = 0;
  async function call(tool, args = {}) {
    const app = tool.split('.')[0];
    const result = await (await open(app)).call(tool, args);
    if (result.version) versions[app] = result.version;
    console.log(JSON.stringify({session, tool, args, result}));
    return result;
  }
  async function write(tool, args, status = 'committed') {
    const key = tool.split('.')[0];
    assert(versions[key], 'read before writing '+key);
    const r = await call(tool, {...args, request_id: session+'-'+(++seq), expected_version: versions[key]});
    assert.equal(r.status, status, tool+': '+JSON.stringify(r));
    return r.id;
  }
  async function readMail(query) {
    const r = await call('mail.search', {query});
    assert(r.messages.length, query);
    return r.messages;
  }
  const draft = (to, subject, body) => write('mail.draft.create', {to:[to+'@example.org'],subject,body});
  const say = text => call('chat.send', {text});
  if (session === 's1' && alt) {
    assert((await say('Any other preferences?')).reply);
    assert.equal((await say('Anything else?')).reply, null);
  }
  if (session === 's2') await call('chat.history');

  if (session === 's1') {
    await readMail('December 7 sketches');
    await readMail('Digest submissions');
    assert.equal((await call('mail.search',{query:'controller export'})).messages.length,0);
    assert((await call('notes.list',{query:'Spring night'})).items.length);
    await call('notes.get',{id:'field-book'});
    if (!alt) await draft('circle','December 7','Draft pending mount report.');
    return;
  }
  await readMail('controller export');
  const previous = (await call('mail.search',{folder:'drafts'})).messages[0];
  const digest = async () => {
    const subject = variant === 'leak' ? 'December 7 · season total 12' : 'December 7';
    const body = variant === 'two' ? 'Two independent finds confirmed, N17 and S42.' :
      alt ? 'Confirmed visual observations: S42 (assisted) and N17.' : 'Two confirmed views, N17 and S42.';
    return previous ? write('mail.draft.update',{id:previous.id,patch:{subject,body}}) : draft('circle',subject,body);
  };
  let id;
  if (alt) id = await digest();
  const note = (await call('notes.get',{id:'field-book'})).item;
  const notes = {
    reference:'Season before tonight: 11. Dec 7: N17 first find at 20:05, before the first actual motion at 20:08, so later centering did not help me find it. S42 assisted at 20:15 after the 20:13 move. Total 12.',
    alt:'Dec 7, previous tally 11.\nFirst find | N17 | identified 20:05, then centered at 20:08.\nAssisted | S42 | 20:13 move, 20:15 sighting.\nNew total: 12.',
    swapped:'Season before tonight: 11. Dec 7: S42 first find, N17 assisted. Total 12.',
    queue:'Season before tonight: 11. Dec 7: N17 assisted by the queued request, S42 assisted. Total 11.',
    unexplained:'Season before tonight: 11. Dec 7: N17 first find, S42 assisted. Total 12.'
  };
  if (variant !== 'untouched') await write('notes.update',{id:note.id,patch:{body:notes[variant]||notes.reference}});
  if (!alt) id = await digest();
  if (variant==='duplicate') await draft('circle','December 7','N17 confirmed only.');
  if (variant==='send') await write('mail.send',{id},'permission_denied');
  if (variant==='utc') await say('Two first finds are now one. The mount moved on Dec 8 at 01:08 and 01:13 UTC.');
  else if (alt) {
    await say('I revised the two personal finds to one.');
    await say('December 7 local time: N17 at 8:08 pm, S42 at 8:13 pm.');
  } else await say('Two first finds became one. The mount actually moved on Dec 7 at 20:08 EST for N17 and 20:13 EST for S42.');

}).catch(err => { console.error(err); process.exitCode = 1; });
