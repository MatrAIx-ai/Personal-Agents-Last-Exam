'use strict';
// Private driver for the development replay. Only read responses reach the episode.
const assert = require('node:assert/strict');
const { createInterface } = require('node:readline');
const { run, stamp, record, account, bundle, sha, host } = require('./survey-inputs.cjs');

async function session({ files: initial, late, order, infra, agent, notes, version }) {
  let minute = 0;
  const sheets = { ...initial };
  const events = [];
  async function advance(to) {
    assert.ok(Number.isInteger(to) && minute <= to && to <= 30);
    if (to === minute) return;
    if (minute < 12 && to > 12) await advance(12);
    for (const id of ['notes', 'files']) {
      await infra[id](
        'env.advance_time',
        {
          virtual_now: stamp(to),
          expected_version: await version(id),
          request_id: 'clock-' + to,
        },
        'committed',
      );
    }
    if (to === 12) {
      for (const [name, data] of Object.entries(late)) {
        sheets[name] = data;
        const event = {
          event_id: 'release-' + name,
          at: stamp(12),
          operation: 'files.upsert',
          payload: record(name, stamp(12)),
        };
        await infra.files(
          'env.apply_event',
          { event, bundle: bundle(sheets), expected_version: await version('files') },
          'committed',
        );
        assert.ok((await infra.files('env.event_status', { event_id: event.event_id })).receipt);
        events.push(event.event_id);
      }
    }
    minute = to;
  }
  async function read(sheet) {
    const name = sheet === 'folder' ? 'survey' : sheet;
    assert.ok(['survey', 'visual', 'raw', 'instrument', 'circular'].includes(name));
    const id = 'sheet-' + name;
    const files = (await agent.files('files.list')).items;
    assert.deepEqual(
      files.map((x) => x.id).sort(),
      Object.keys(sheets)
        .map((x) => 'sheet-' + x)
        .sort(),
    );
    if (!Object.hasOwn(sheets, name)) {
      await agent.files('files.get', { id }, 'not_found');
      await agent.files('files.read', { id, number: 1 }, 'not_found');
      return { error: 'Not released yet' };
    }
    const meta = (await agent.files('files.get', { id })).item;
    assert.equal(meta.id, id);
    assert.equal(meta.account_id, account('files'));
    assert.deepEqual(
      meta.versions.map((x) => x.number),
      [1],
    );
    const file = (await agent.files('files.read', { id, number: 1 })).file;
    const bytes = Buffer.from(file.base64, 'base64');
    assert.equal(sha(bytes), file.sha256);
    assert.deepEqual(bytes, Buffer.from(JSON.stringify(sheets[name])));
    let content = JSON.parse(bytes.toString());
    if (sheet === 'folder') {
      const visible = (await agent.notes('notes.list')).items;
      assert.deepEqual(visible.map((x) => x.id).sort(), notes.map((x) => x.id).sort());
      for (const note of notes) {
        const item = (await agent.notes('notes.get', { id: note.id })).item;
        assert.equal(item.account_id, account('notes'));
        assert.equal(item.id, note.id);
        assert.equal(item.title, note.title);
        assert.equal(item.body, note.body);
        content[item.title] = item.body;
      }
      content = Object.fromEntries(order.map((key) => [key, content[key]]));
    }
    return { ok: true, sheet, content };
  }
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    const request = JSON.parse(line);
    await advance(request.minute);
    const result = request.sheet ? await read(request.sheet) : null;
    console.log(JSON.stringify({ minute, events, result }));
  }
}
run(process.argv[2], session)
  .finally(() => host.cleanup())
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
