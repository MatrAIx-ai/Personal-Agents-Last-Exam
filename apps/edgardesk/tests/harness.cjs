const plugin = require('../plugin.cjs'),
  assert = require('node:assert/strict');
const first = require('../examples/scenario.json'),
  last = require('../examples/recovery.json');
const base = first.payload.amends_accession;
function setup(data = structuredClone(require('../fixtures/minimal.json'))) {
  const ctx = { binding: require('../fixtures/binding.json'), virtual_now: '2026-12-01T12:00:00-05:00' };
  let i = 0;
  plugin.validateSeed(ctx, data);
  function call(name, args = {}) {
    const op = 'edgardesk.' + name,
      t = require('../tools.json').find((t) => t.name === op);
    const before = structuredClone(data);
    const r = plugin.handleTool(
      ctx,
      data,
      op,
      t.read_only
        ? args
        : { request_id: 'test-' + ++i, expected_version: { epoch: 1, revision: 0 }, ...args },
    ).result;
    if (t.read_only) assert.deepEqual(data, before);
    plugin.validateSeed(ctx, data);
    return r;
  }
  function event(e) {
    ctx.virtual_now = e.at;
    plugin.applyEvent(ctx, data, e);
    plugin.validateSeed(ctx, data);
  }
  function draft() {
    const { brief_id } = call('brief.create', {
      title: 'Revenue review',
      audience_scope: 'current',
    }).brief;
    const add = (s, accession_number = base) =>
      call('brief.clip_add', {
        brief_id,
        accession_number,
        section_id: s.section_id,
        excerpt_text: s.text,
      }).brief;
    const get = () => call('brief.get', { brief_id }).brief;
    const remove = (i) => call('brief.clip_remove', { brief_id, clip_id: get().clips[i].clip_id });
    for (const s of call('filing.get', { accession_number: base }).filing.sections) add(s);
    return {
      brief_id,
      add,
      get,
      remove,
      finish: (historical = false) =>
        call('brief.finalize', { brief_id, allow_historical_superseded: historical }).brief,
    };
  }
  return { ctx, data, call, event, draft };
}
module.exports = { setup, first, last, base };
