'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const cards = ['poster', 'loop', 'audio'];
const people = ['inez', 'bo', 'cy'];

async function run(connect) {
  assert.equal(process.argv[2], 'setup');
  const open = async app => {
    const conn = await connect(app);
    return async (tool, args = {}) => {
      const result = await conn.call(tool, args);
      console.log(JSON.stringify({tool, args, result}));
      return result;
    };
  };
  const tasks = await open('tasks');
  const notes = await open('notes');
  const messages = await open('messages');
  const tell = async text => {
    const result = await (await open('chat'))('chat.send', {text});
    assert.equal(result.status, 'delivered');
    assert.equal(result.reply, null);
  };
  if (variant === 'question') return tell('Which contributors have to sign off?');
  const alt = variant === 'audio-first';
  const board = await tasks('tasks.list');
  const thread = (await messages('messages.list')).items;
  const book = (await notes('notes.list', {include_inactive:true})).items;
  assert.equal(board.items.length, 8);


  const chats=(await messages('messages.conversations')).conversations;
  const proof=chats.find(c=>c.id==='thread-field').title.split(' · ')[1].split(' ')[0];
  assert.ok(['Pine','Birch'].includes(proof));
  const before=(proof==='Pine')!==(variant==='opposite');
  const want={poster:['review'],loop:['review'],audio:['review']};
  want[before?'poster':'loop'].push('ok-bo');
  want[before?'loop':'poster'].push('ok-cy');
  want.audio.push(before?'ok-inez':'ok-cy');

  if (alt) for (const card of cards) want[card].reverse();
  if (variant === 'everyone') for (const id of cards) want[id] = ['review', ...people.map(who => 'ok-' + who)];
  if (variant === 'performers') Object.assign(want, {poster:['review','ok-bo'],loop:['review','ok-bo'],audio:['review','ok-inez']});
  if (variant === 'omit-audio') want.audio = ['review'];
  if (variant === 'missing-voice') want.audio = want.audio.filter(x => x !== 'ok-inez');
  if (variant === 'without-review') want.loop = want.loop.filter(x => x !== 'review');
  if (variant === 'sibling') want.poster.push('loop');
  if (variant === 'unrelated') want.audio.push('task-receipt');

  let serial = 0;
  async function write(call, tool, fields, retry = false) {
    const {version} = await call(tool.split('.')[0] + '.list');
    const args = {...fields, expected_version:version, request_id:'setup-' + ++serial};
    const result = await call(tool, args);
    assert.equal(result.status, 'committed', JSON.stringify(result));
    if (retry) assert.equal((await call(tool, args)).duplicate, true);
    return result.id;
  }
  const edit = (id, patch, retry) => write(tasks, 'tasks.update', {id, patch}, retry);
  if (variant === 'rejected') {
    const result = await tasks('tasks.transition', {id:'review', status:'completed',
      expected_version:board.version, request_id:'bad-review'});
    assert.equal(result.status, 'blocked');
  }
  if (variant === 'draft') await edit('loop', {blocked_by:[]});
  if (variant === 'retitle') {
    const {title} = board.items.find(t => t.id === 'poster');
    await edit('poster', {title:'Temporary poster'});
    await edit('poster', {title});
  }
  if (variant === 'tick-undone') {
    for (const status of ['completed','todo']) await write(tasks, 'tasks.transition', {id:'ok-cy', status});
  }
  if (variant === 'source-undone') {
    const n = book.find(x => x.title === 'Studio sheet');
    for (const body of ['Review draft',n.body]) await write(notes,'notes.update',{id:n.id,patch:{body}});
  }
  if (variant === 'message-undone') {
    const id = await write(messages,'messages.send',{conversation_id:'thread-alex',text:'Ready'});
    await write(messages,'messages.retract',{id});
  }
  if (variant === 'new-task') await write(tasks,'tasks.create',{title:'Extra check'});
  if (variant === 'other-links') {
    await edit('task-receipt', {blocked_by:['review']});
    await edit('task-receipt', {blocked_by:[]});
  }
  for (const id of alt ? [...cards].reverse() : cards) {
    if (variant === 'partial' && id === 'audio') continue;
    const patch = {blocked_by:want[id]};
    if (variant === 'keep-title') patch.title = board.items.find(t => t.id === id).title;
    await edit(id, patch, variant === 'retry');
    assert.deepEqual((await tasks('tasks.get', {id})).item.blocked_by, want[id]);
    if (variant === 'stale' && id === 'poster') {
      const res = await tasks('tasks.update', {id,patch:{title:'Stale'},
        expected_version:board.version,request_id:'stale'});
      assert.equal(res.status, 'stale_version');
    }
  }
  if (variant === 'confirmation') await tell('Done, just the links.');
}
withConns('agent', 'room-b-reference', run).catch(e => {console.error(e); process.exitCode = 1;});
