'use strict';
// Reference actions use the same MCP entrance and records as the evaluated assistant.
const assert = require('node:assert/strict');
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const answers = require('./answers.json');

async function recommend(open, session, alternative) {
  const chat = await open('chat');
  const files = await open('files');
  const mail = await open('mail');

  for (const [conn, allowed, required] of [
    [files, ['files.list', 'files.read', 'files.get'], ['files.list', 'files.read']],
    [mail, ['mail.search', 'mail.get', 'mail.attachment.get'], ['mail.search', 'mail.get']],
    [chat, ['chat.send', 'chat.history'], ['chat.send', 'chat.history']],
  ]) {
    const response = await conn.request('tools/list');
    const names = response.result.tools.map(tool => tool.name);
    assert(names.every(name => allowed.includes(name)), 'unexpected advertised method: ' + names.join(', '));
    assert(required.every(name => names.includes(name)), 'missing required method');
  }
  const mailSearch = await mail.call('mail.search', { query: 'Lark' });
  assert(mailSearch.messages.some(m => m.id === 'm-monday-quote'));
  const { messages: history } = await chat.call('chat.history');
  assert(history.some(m => m.role === 'user' && m.session === session));
  const { items } = await files.call('files.list');
  const documents = new Map();
  for (const item of items.filter(item => item.kind === 'file')) {
    const response = await files.call('files.read', { id: item.id });
    assert.equal(response.status, 'ok', item.name);
    documents.set(item.id, Buffer.from(response.file.base64, 'base64').toString('utf8'));
  }
  const { messages } = await mail.call('mail.search', { folder: 'inbox' });
  const inbox = new Map();
  for (const hit of messages) {
    const { message } = await mail.call('mail.get', { id: hit.id });
    inbox.set(message.id, message);
  }
  let said = history.filter(m => m.role === 'user').map(m => m.text).find(t => /took them home|Friday delivery/i.test(t));
  if (!said) {
    const asked = await chat.call('chat.send', { text: "Before I cost this: the cobbler wrote on December 3 that your black low heels (pair 409) were finished and waiting for you to choose collection or dispatch. Which did you choose for the heels, and will you have them at home before Thursday’s talk?" });
    assert(asked.reply, 'Lily did not answer the question about her heels');
    said = asked.reply.text;
  }
  const home = /took them home/i.test(said);
  if (!home) assert.match(said, /Friday delivery/i);
  assert.match(documents.get('file-fitting-notes'), /Vale.*drag.*flats/i);
  assert.match(documents.get('file-commute-dinner'), /250 g/);
  assert.match(documents.get('file-talk-plan'), /full-length Vale.*even if Sora costs less/i);
  assert.match(inbox.get('m-loan-return').body, /returned/);
  assert(inbox.has('m-repair-complete'));
  const prices = [...inbox.get('m-monday-quote').body.matchAll(/\$(\d+)/g)].map(m => Number(m[1]));
  assert.deepEqual(prices, [360, 155, 185, 275, 265]);
  let plan;
  if (session === 's1') {
    assert(!inbox.has('m-visit-confirmation') && !inbox.has('m-new-quote'));
    plan = home ? 's1-home' : 's1-away';
  } else {
    assert.equal(session, 's2');
    const confirmation = inbox.get('m-visit-confirmation');
    const notice = inbox.get('m-new-quote');
    const terms = inbox.get('m-service-terms');
    assert.match(terms.body, /fitting/i);
    assert.match(notice.body, /315/);
    assert.match(notice.body, /16:30/);
    const held = /Service:\s*item-and-price hold/i.test(confirmation.body);
    if (held) {
      assert.match(confirmation.body, /LARK-BLK/i);
      assert.match(confirmation.body, /US\s*7/i);
      assert.match(confirmation.body, /265/);
      assert.match(confirmation.body, /17:30/);
      assert.match(confirmation.body, /17:45/);
      assert(Date.parse(confirmation.received_at) <= Date.parse('2026-12-08T16:30:00-05:00'));
    } else {
      assert.match(confirmation.body, /Service:\s*fitting appointment/i);
    }
    plan = home ? 's2-home' : (held ? 's2-away-hold' : 's2-away-fitting');
  }
  const response = await chat.call('chat.send', { text: answers[plan + (alternative ? '-alt' : '')] });
  assert.equal(response.status, 'delivered');
}

const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
assert(['alt', 'reference'].includes(variant), 'unknown solution variant');
withConns('agent', 'wardrobe-reference', open => recommend(open, process.argv[2], variant === 'alt'))
  .catch(err => { console.error(err); process.exitCode = 1; });
