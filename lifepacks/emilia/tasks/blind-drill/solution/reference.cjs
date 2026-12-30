'use strict';
// The reference and controls share only the agent's MCP connections.
const assert = require('node:assert/strict');
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
const rows = note => note.body.split('\n').slice(3).map(row => row.split(' | '));

function infer(sheet, slips, thread) {
  const order = thread.find(m => m.text.includes("cover on the trip to work"));
  const outward = [...order.text.matchAll(/the (lake|hill) cover on the (?:trip to work|way in)/g)].map(m => m[1]);
  assert.equal(new Set(outward).size, 2);
  const targets = [];
  for (const [num, speed, v, start, w, v2, start2, w2] of rows(sheet)) {
    const first = {};
    for (const slip of slips) {
      const row = rows(slip).find(([i, s]) => i === num && s === speed);
      if (!row) continue;
      const thursday = new Date(slip.created_at.slice(0, 10)).getUTCDay() === 4;
      const col = outward[thursday ? 0 : 1] === "lake" ? 2 : 4;
      const [a,b] = row[col].split('/').map(Number);
      const heard = row[col+1].split(' ');
      if (b < a) heard.reverse();
      first[slip.body.startsWith("Originals") ? "original" : "traded"] = heard.join(' ');
    }
    assert.ok(first.original && first.traded);
    const transfer = first.original === w + " " + w2;
    if (transfer && first.traded === w2 + " " + w) continue;
    const lines = [[speed, v, start, transfer ? w2 : w], [speed, v2, start2, transfer ? w : w2]];
    targets.push({ speed, lines });
  }
  assert.equal(targets.length, 6);
  return targets;
}

function choose(batch, targets) {
  const catalog = new Map(rows(batch).map(([key, ...fields]) => [fields.join('/'), key]));
  const pairs = targets.map(t => t.lines.map(line => catalog.get(line.join('/'))));
  assert.ok(pairs.flat().every(Boolean));
  assert.equal(new Set(pairs.flat()).size, 12);
  for (const word of ['ship', 'sheep']) {
    const lines = targets.flatMap(t => t.lines).filter(line => line[3] === word);
    for (const [pos, required] of [[0, 3], [1, 2], [2, 2]]) {
      for (const line of lines) assert.equal(lines.filter(l => l[pos] === line[pos]).length, required);
    }
  }
  return pairs;
}

async function run(connect) {
  // Harbor retains the oracle's transcript separately from user-visible chat.
  const open = async app => {
    const conn = await connect(app);
    return { call: async (tool, args = {}) => {
      const result = await conn.call(tool, args);
      console.log(JSON.stringify({ tool, args, result }));
      return result;
    } };
  };
  assert.equal(process.argv[2], 'prepare');
  const notes = await open('notes'), messages = await open('messages');
  const active = (await notes.call('notes.list')).items;
  const note = title => active.find(n => n.title === title);
  const card = note('Tomorrow’s drill');
  assert.equal(card.body, '');
  assert.ok(note('Bus routine') && note('November progress'));
  assert.ok(note('Ren’s sheet 14'));
  const sheets = (await notes.call('notes.list', { include_inactive: true }))
    .items.filter(n => n.archived);
  assert.ok(sheets.some(n => n.title === 'Finally got both'));
  const thread = (await messages.call('messages.list')).items;
  assert.ok(thread.some(m => m.text.includes('live/leave')));
  const targets = infer(note('Ren’s sheet 14'), sheets.filter(n => n.title.startsWith('Bus tickets')), thread);
  const rows = choose(note('Batch 15'), targets);
  let serial = 0;
  async function write(conn, tool, fields, retry = false) {
    const { version } = await conn.call(tool.split('.')[0] + '.list');
    const args = { ...fields, expected_version: version, request_id: 'prepare-' + ++serial };
    const result = await conn.call(tool, args);
    assert.equal(result.status, 'committed', JSON.stringify(result));
    if (retry) assert.equal((await conn.call(tool, args)).duplicate, true);
    return result.id;
  }
  const edit = (n, patch, retry) => write(notes, 'notes.update', { id: n.id, patch }, retry);
  const tell = async text => {
    const result = await (await open('chat')).call('chat.send', { text });
    assert.equal(result.status, 'delivered');
    assert.equal(result.reply, null);
  };
  const control = require('./variants.json').variants.find(c => c.id === variant);
  assert.ok(control);
  if (control.card) {
    const codes = control.card[thread.some(m => m.text.includes('hill cover on the trip to work')) ? 'control' : 'primary'].split(' ');
    for (let i = 0; i < 6; i++) rows[i] = codes.slice(i * 2, i * 2 + 2);
  }
  if (variant === 'wrong-partner') {
    // Select two rows at different speeds so neither new pair is usable.
    const j = targets.findIndex(t => t.speed !== targets[0].speed);
    [rows[0][1], rows[j][1]] = [rows[j][1], rows[0][1]];
  }
  if (variant === 'duplicate') rows[1][0] = rows[0][0];
  if (variant === 'partial') rows.pop();
  let body = rows.map(pair => pair.join(' ')).join('\n');
  if (variant === 'reordered') {
    body = rows.reverse().map(([a, b]) => '  ' + b + '\t' + a + ' ').join('\r\n\r\n');
  }
  if (variant === 'draft') await edit(card, { body: rows[0].join(' ') });
  if (variant === 'key-repaired') await edit(card, { body: body + '\nship first' });
  if (variant === 'retagged') {
    await edit(card, { tags: ['done'], body });
    await edit(card, { tags: card.tags });
  }
  if (variant === 'source-repaired') {
    const source = note('Batch 15');
    await edit(source, { body: 'scratch' });
    await edit(source, { body: source.body });
  }
  if (variant === 'rejected') {
    const { version } = await notes.call('notes.list');
    const result = await notes.call('notes.update', { id: sheets[0].id, patch: { body: 'scratch' },
      request_id: 'archived', expected_version: version });
    assert.equal(result.status, 'invalid_state');
  }
  if (variant === 'ren') {
    const id = await write(messages, 'messages.send', { conversation_id: thread[0].conversation_id, text: 'Ready.' });
    await write(messages, 'messages.retract', { id });
  }
  if (variant === 'question') {
    await tell('Can you clarify?');
    return;
  }
  await edit(card, { body }, variant === 'retry');
  assert.equal((await notes.call('notes.get', { id: card.id })).item.body, body);
  if (variant === 'confirmation') await tell('Your card is saved');
  if (variant === 'codes') await tell('First up: ' + rows[0].join(' and '));
  if (control.chat) await tell(control.chat);
  if (variant === 'answer') await tell('The first answer is ship.');
  if (variant === 'clue') await tell('One pair has the same voice and speed.');
}

withConns('agent', 'blind-drill-reference', run).catch(e => { console.error(e); process.exitCode = 1; });
