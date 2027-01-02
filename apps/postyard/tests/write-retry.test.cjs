'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const tools = require('../tools.json');
const {fixture} = require('./harness.cjs');

// The page's client talks to the real store through a stand-in for Core's receipt rules:
// a known request_id replays only the identical request and is checked before the version.
function serve() {
  const data = structuredClone(require('../fixtures/minimal.json'));
  data.settings.owner_confirmation = false;
  const world = fixture({data, logging: false, virtual_now: '2026-11-18T11:00:00-08:00'});
  const server = {world, revision: 0, receipts: new Map(), lose: 0, drop: 0, sent: []};
  const version = () => ({epoch: 1, revision: server.revision});
  const refuse = status => ({status, message: status, applied: false, version: version()});
  server.exec = (name, args) => {
    const tool = tools.find(t => t.name === name);
    try {
      if (tool.read_only) return {...world.call(name, args), status: 'ok', version: version()};
      const print = JSON.stringify({name, args});
      const prior = server.receipts.get(args.request_id);
      if (prior) return prior.print === print ? {...prior.result, duplicate: true} : refuse('idempotency_conflict');
      if (args.expected_version.revision !== server.revision) return refuse('stale_version');
      const out = world.call(name, args);
      server.revision++;
      const result = {...out, status: 'committed', version: version()};
      server.receipts.set(args.request_id, {print, result});
      return result;
    } catch (error) {
      if (!error.code) throw error;
      return refuse(error.code);
    }
  };
  global.location = {hash: '', pathname: '/', search: ''};
  global.sessionStorage = {getItem() {}, setItem() {}};
  global.fetch = async (url, init) => {
    const reply = body => ({ok: true, json: async () => structuredClone(body)});
    if (url === '/session') return reply({csrf: 'token'});
    if (url === '/api/tools') return reply({tools});
    const {name, arguments: args} = JSON.parse(init.body);
    if (args.request_id) {
      server.sent.push(args);
      if (server.drop > 0) { server.drop--; throw new TypeError('Failed to fetch'); }
    }
    const result = server.exec(name, args);
    if (args.request_id && server.lose > 0) { server.lose--; throw new TypeError('Failed to fetch'); }
    return reply(result);
  };
  return server;
}

async function client() {
  const api = await import('../gui/web/api.js');
  const {state} = await import('../gui/web/state.js');
  await api.connect();
  api.forgetIntents?.();
  return {api, state};
}

const later = '2026-11-20T10:00:00-08:00';
const creates = [
  ['notes.post', {text: 'Once only'}],
  ['notes.reply', {reply_to: 'ac-0001:p1', text: 'Once only'}],
  ['notes.repost', {object_id: 'ac-0001:p1', text: 'Once only'}],
  ['notes.schedule', {text: 'Once only', publish_at: later}],
  ['blog.drafts.create', {title: 'Once only', slug: 'once-only', body: 'Body'}],
];
const count = world => {
  const d = world.data;
  return d.notes.filter(n => n.text === 'Once only').length + d.posts.filter(p => p.slug === 'once-only').length;
};

for (const [name, args] of creates) {
  test(name + ': two lost answers and a manual retry create one record', async () => {
    for (const refreshed of [false, true]) {
      const server = serve();
      const {state} = await client();
      let c = await state();
      server.lose = 2;
      await assert.rejects(c.write(name, {...args}), {code: 'network_error'});
      assert.equal(count(server.world), 1);
      if (refreshed) c = await state();
      const result = await c.write(name, {...args});
      assert.equal(result.duplicate, true);
      assert.equal(count(server.world), 1);
      assert.equal(new Set(server.sent.map(a => a.request_id)).size, 1);
    }
  });
}

test('a confirmed write and changed content each get a new request', async () => {
  const server = serve();
  const {state} = await client();
  const c = await state();
  await c.write('notes.post', {text: 'Once only'});
  await c.write('notes.post', {text: 'Once only'});
  assert.equal(count(server.world), 2);
  server.lose = 2;
  await assert.rejects(c.write('notes.post', {text: 'Draft wording'}));
  await c.write('notes.post', {text: 'Final wording'});
  assert.notEqual(server.sent.at(-1).request_id, server.sent.at(-2).request_id);
});

test('a request that never arrived is retried on the current version', async () => {
  const server = serve();
  const {state} = await client();
  const c = await state();
  server.drop = 2;
  await assert.rejects(c.write('notes.post', {text: 'Once only'}));
  server.exec('postyard.notes.post', {text: 'Elsewhere', expected_version: {epoch: 1, revision: 0}, request_id: 'other'});
  const result = await c.write('notes.post', {text: 'Once only'});
  assert.equal(result.status, 'committed');
  assert.equal(count(server.world), 1);
});

test('writes to existing records replay after lost answers', async () => {
  const server = serve();
  const {state} = await client();
  let c = await state();
  const retry = async (name, args) => {
    server.lose = 2;
    await assert.rejects(c.write(name, args), {code: 'network_error'});
    c = await state();
    const result = await c.write(name, args);
    assert.equal(result.duplicate, true, name);
    return result;
  };
  const draft = await c.write('blog.drafts.create', {title: 'T', slug: 'retry-t', body: 'B'});
  const edited = await retry('blog.drafts.update', {id: draft.id, title: 'T', slug: 'retry-t', body: 'C'});
  await retry('blog.schedule', {id: draft.id, revision: edited.revision, publish_at: later});
  await retry('blog.unschedule', {id: draft.id});
  await retry('blog.publish', {id: draft.id, revision: edited.revision});
  await retry('blog.edit_published', {id: draft.id, base_revision: edited.revision, title: 'T', slug: 'retry-t', body: 'D', correction_note: 'Fix'});
  await retry('blog.unpublish', {id: draft.id});
  const note = await c.write('notes.post', {text: 'Gone'});
  await retry('notes.delete', {id: note.id});
  await retry('people.block', {account_id: 'ac-0007'});
  await retry('people.unblock', {account_id: 'ac-0007'});
  await retry('profile.update_self', {display_name: 'New name', bio: 'Bio', links: []});
});
