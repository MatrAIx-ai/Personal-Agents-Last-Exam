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


  const signed = thread.find(m=>m.id === 'msg-boards');
  assert.equal(signed.author_person_id, 'person-maya');
  assert.equal(signed.conversation_id, 'thread-field');
  const stock = signed.text.match(/(pine|birch)’s the one we can use out front/)[1];
  assert.equal(book.length, 8);
  const observations = Object.fromEntries([...thread,...book].map(r=>[r.id, r.text || r.body]));
  const frozen = {
  "msg-cuts": "Room B is locked for the foyer. The poster is a diptych of the reach and the turn from Swipe, one still on either side of the beep. Both lines under it, rail and the revised bags line. Silent loop is the two sets of hands, Tap and the reach before the beep, with the original bags caption. Audio opens with “What changed?” then Tuesday’s read of the original bags line. Nothing else. I worked from Room B run sheet and Studio sheet.",
  "note-playback": "Pine — Bo reaches into the bag before the beep. Original bags line. Monday read of the original.\nBirch — Bo turns the card over after the beep. Revised bags line, “I had to set both bags down before I could swipe.” Tuesday read of the original.\nElm — Bo on the steps, wide shot. “Both hands were full.” Wednesday read of the original.\n\nThree boards for Swipe. I put the listening codes on the caption strips this time. Much easier to replace a strip than mount the whole thing again. The stock names are pencilled under the photos.",
  "note-bench": "10 am. All three came through together.\n\nPine had the reach and the Birch strip. Birch had the turn and the Pine strip. The contrast was better that way. The Tuesday code was breaking up so I covered it with a spare Monday for the walk-through. Inez played both. Same clean read on each.",
  "msg-bo-waiver": "You can run Friday’s wide shot out front. For the boards next week, I’ll sign for the still you mount. That doesn’t cover moving footage of my hands. I want to see the batch for that.",
  "msg-inez-waiver": "That read from Friday can go out front. When we sign next week it’s the recording you hear through the little code that I’m happy with. Cleaning up the hum is fine. I’d want to hear a different take first.",
  "msg-cy-waiver": "Friday’s little line is fine out front. Next week too, I’m signing for the wording on the strip. Print it, caption it or have someone read it, that’s all fine. If you change the words, I’d like another look.",
  "msg-morning": "Both boards set for the walk-through. I’ve got everybody coming round at ten, then we can do the paperwork at lunch.",
  "note-lobby": "I unticked the voice OK. The review stayed ticked. Tasks still let me tick the trailer because it only checked its own links. We sent it with the old voice in.\n\nI then sat on the silent cut till Tuesday for that same voice OK. There wasn’t a second of their stuff in it. Two days wasted.\n\nThe two-table sign-off worked. Mina initialled the clean copy on the desk after we’d put the new caption on. At the walk-through she’d actually seen the old words. I still waited for her on the new line. We agreed that’s how we’ll handle these from now on. At future shows too, initials are for each person’s own samples at the walk-through. Restoring the display for the desk doesn’t change what they saw or heard.",
  "note-preview": "Everyone signed both boards at the desk, all the strips back under their own photos. Tuesday code working again.\n\nPine — reach, original bags, Monday\nBirch — turn, revised bags, Tuesday\n\nThree copies of each handed out."
};
  for (const [id,text] of Object.entries(frozen)) assert.equal(observations[id],text);
  // The poster uses both shots. Bo covers only the signed still. The two caption strips traded mounts for signing and both listening codes played Monday. The lobby trailer standing agreement ties signatures to the walk-through.
  const cases = {
  "reference": [
    "B BC IC",
    "BC B I"
  ],
  "opposite": [
    "BC B I",
    "B BC IC"
  ],
  "screen-layout": [
    "BC B I",
    "B BC C"
  ],
  "unchanged-take": [
    "B BC C",
    "BC B I"
  ],
  "motion-too": [
    "B C IC",
    "BC B I"
  ],
  "v28-guess": [
    "B C C",
    "C B I"
  ],
  "no-clearance": [
    "BC BC IC",
    "BC BC IC"
  ],
  "old-approval": [
    "BC B IC",
    "BC B IC"
  ],
  "swapped": [
    "BC B I",
    "B BC IC"
  ]
};
  const cells = (cases[variant] || cases.reference)[stock === 'pine' ? 0 : 1].split(' ');
  const person = {B:'bo', C:'cy', I:'inez'};
  const want = Object.fromEntries(cards.map((key,i)=>[key, ['review',...[...cells[i]].filter(c=>person[c]).map(c=>'ok-'+person[c])]]));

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
