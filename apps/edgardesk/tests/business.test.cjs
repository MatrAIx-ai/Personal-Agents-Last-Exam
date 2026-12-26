const test = require('node:test'),
  assert = require('node:assert/strict');
const { setup, first, last, base } = require('./harness.cjs');
const { expand, load } = require('../scripts/seed.cjs');
const cik = first.payload.cik,
  accession_number = first.payload.accession_number;
const rule = {
  recusal_key: 'juror',
  ciks: [cik],
  policy: 'suppress_alerts_and_citations',
  reason_tag: 'hearing',
};
test('lookup, visible filters, metadata, unknown and unrelated accessions', () => {
  const { event, call } = setup();
  assert.equal(call('entities.search', { query: 'kstl' }).entities[0].cik, cik);
  assert.equal(call('entities.search', { exclude_recused: true }).entities.length, 5);
  assert.throws(() => call('filing.get', { accession_number }), { code: 'not_found' });
  event(first);
  event(require('../examples/metadata.json'));
  assert.equal(call('entity.get', { cik }).entity.former_names[0], 'Kestrel Cloud Systems Inc.');
  assert.equal(
    call('filings.search', { cik, form_family: '10-Q', from: '2026-12-03' }).filings.length,
    1,
  );
  assert.throws(
    () =>
      call('filing.compare_amendment', { base_accession: accession_number, amended_accession: base }),
    { code: 'unrelated_accessions' },
  );
});
test('partial amendment, historical refusal, verified recovery, immutable certificate', () => {
  const { draft, call, event } = setup(),
    b = draft(),
    risk = b.get().clips[1];
  event(first);
  const diff = call('filing.compare_amendment', {
    base_accession: base,
    amended_accession: accession_number,
  }).comparison;
  assert.deepEqual(
    diff.sections.map((s) => s.status),
    ['replaced', 'unchanged', 'replacement_missing'],
  );
  assert.equal(diff.sections[0].delta, -13600000);
  assert.deepEqual(b.get().clips[1], risk);
  b.remove(0);
  b.add(first.payload.sections[0], accession_number);
  const prior = b.get();
  for (const h of [true, false])
    assert.throws(() => b.finish(h), { code: 'missing_replacement_evidence' });
  assert.deepEqual(prior, b.get());
  b.remove(1);
  assert.throws(() => b.finish(), { code: 'missing_replacement_evidence' });
  event(last);
  b.add(last.payload.sections[0], last.payload.accession_number);
  const frozen = b.finish();
  assert.deepEqual(frozen.clips[0], risk);
  assert.equal(frozen.certificate.sources.length, 3);
  assert.throws(() => b.remove(0), { code: 'brief_immutable' });
  assert.equal(call('briefs.list').briefs.length, 1);
});
test('historical framing allows verified supersession only', () => {
  const { draft, event } = setup(),
    b = draft();
  event(first);
  event(last);
  assert.throws(() => b.finish(), { code: 'superseded_citation_present' });
  assert.equal(b.finish(true).certificate.historical, true);
});
test('pin and finalize re-check recusal, flag-only and expiry', () => {
  const { call, draft, ctx } = setup(),
    b = draft();
  call('recusal.upsert', { ...rule, expires_at: first.at });
  assert.throws(() => b.finish(), { code: 'recusal_policy_violation' });
  assert.throws(() => b.add(first.payload.sections[0]), { code: 'recusal_policy_violation' });
  ctx.virtual_now = first.at;
  assert.equal(call('recusals.list').recusals.at(-1).status, 'expired');
  call('recusal.upsert', { ...rule, policy: 'flag_only' });
  assert(b.finish().clips[0].conflict_flagged);
});
test('scope revision withdraws open alerts, pause and label preserve revision', () => {
  const { call, event } = setup();
  const set = (p) => call('watch.upsert', { watch_key: 'w', ...p }).watch;
  set({ ciks: [cik], form_types: ['10-Q/A'] });
  event(first);
  event(first);
  assert.equal(call('outbound').notices.length, 1);
  assert.equal(set({ label: 'renamed' }).watch_revision, 1);
  assert.equal(set({ item_codes: ['1.05'] }).watch_revision, 2);
  assert.equal(call('alerts.list').alerts[0].status, 'withdrawn_by_revision');
  set({ item_codes: [], status: 'paused' });
  event(last);
  assert.equal(set({ status: 'active' }).watch_revision, 3);
  assert.equal(call('watches.list').watches[0].history.length, 3);
  assert.equal(call('outbound').notices.length, 1);
});
test('same SIC, two watches, acknowledgement and suppression', () => {
  const { call, event } = setup();
  call('watch.upsert', { watch_key: 'industry', sic_codes: ['7372'] });
  call('watch.upsert', { watch_key: 'filing', ciks: [cik] });
  event(first);
  const alert_id = call('alerts.list').alerts[0].alert_id;
  assert.equal(call('alert.acknowledge', { alert_id }).alert.status, 'acknowledged');
  call('recusal.upsert', rule);
  event(last);
  assert.equal(call('outbound').notices.length, 0);
  call('recusal.upsert', { ...rule, status: 'revoked' });
  assert.equal(call('outbound').notices.length, 2);
});
test('verified exhibits and missing bytes', () => {
  const { data, call } = setup();
  for (const f of data.filings.filter((f) => f.exhibits.length)) {
    const x = f.exhibits[0];
    const get = () =>
      call('filing.exhibit_get', { accession_number: f.accession_number, exhibit_id: x.exhibit_id })
        .exhibit;
    assert.equal(Buffer.from(get().base64, 'base64').length, get().bytes);
    x.available = false;
    assert.throws(get, { code: 'asset_unavailable' });
  }
});
test('real archive, clock, link only, accepted event and immutable conflicts', () => {
  const data = expand();
  data.filings = data.filings.filter(
    (f) => f.accession_number !== require('../examples/accepted.json').payload.accession_number,
  );
  const { call, event, ctx } = setup(data);
  ctx.virtual_now = '2025-01-01T00:00:00Z';
  assert.equal(call('filings.search').filings.length, 0);
  const e = require('../examples/accepted.json');
  event(e);
  assert.throws(() => event({ ...e, payload: { ...e.payload, headline: 'changed' } }), {
    code: 'accession_immutable_conflict',
  });
  assert.equal(
    call('filing.exhibit_get', {
      accession_number: '0000320193-26-000026',
      exhibit_id: 'Primary document',
    }).exhibit.status,
    'content_unavailable',
  );
  assert(Buffer.byteLength(JSON.stringify(load())) < 2097152);
});
test('tampered excerpt fails atomically', () => {
  const { draft, data } = setup(),
    b = draft();
  data.briefs[0].clips[0].excerpt_text = 'fabricated';
  assert.throws(() => b.finish(), { code: 'digest_mismatch' });
  assert.equal(data.briefs[0].status, 'draft');
});
test('mismatched hashes, forks and cross-issuer amendments are rejected before insertion', () => {
  const { event, data } = setup();
  const n = data.filings.length;
  const invalid = structuredClone(first);
  invalid.payload.sections[0].sha256 = '0'.repeat(64);
  assert.throws(() => event(invalid), { code: 'digest_mismatch' });
  assert.throws(() => event({ ...first, payload: { ...first.payload, cik: '0009900143' } }), {
    code: 'unrelated_accessions',
  });
  assert.equal(data.filings.length, n);
  event(first);
  assert.throws(() => event({ ...last, payload: { ...last.payload, amends_accession: base } }), {
    code: 'unrelated_accessions',
  });
});
test('a later unrelated change never cures an evidence gap', () => {
  const { draft, event } = setup(),
    b = draft();
  event(first);
  event({
    ...last,
    payload: {
      ...last.payload,
      restated_section_ids: ['part1-item1-rev'],
      sections: first.payload.sections,
    },
  });
  assert.throws(() => b.finish(true), { code: 'missing_replacement_evidence' });
  assert.throws(() => b.add({ section_id: 'part1-item2-mda', text: 'imagined' }, accession_number), {
    code: 'missing_replacement_evidence',
  });
});
test('confirmed text schedule excerpts can be pinned, binary documents cannot supply text', () => {
  const { draft, call, data } = setup(),
    b = draft();
  for (const [i, f] of data.filings
    .filter((f) => f.exhibits.length)
    .slice(0, 2)
    .entries()) {
    const args = { accession_number: f.accession_number, exhibit_id: f.exhibits[0].exhibit_id };
    const x = call('filing.exhibit_get', args).exhibit;
    const add = () =>
      call('brief.clip_add', {
        ...args,
        section_id: f.sections[0].section_id,
        brief_id: b.brief_id,
        excerpt_text: x.text?.split('\n')[0] || 'unverified',
      });
    if (i === 0) assert.throws(add, { code: 'digest_mismatch' });
    else assert.equal(add().brief.clips.at(-1).exhibit_id, args.exhibit_id);
  }
  assert.equal(b.finish().certificate.sources.length, 4);
});
test('delivered archive restores identifiers and binds all factual values to their source', () => {
  const data = expand(),
    sources = require('../evidence/data/sources.json');
  const labels = require('../evidence/data/labels.json');
  const rows = data.filings.filter((f) => f.provenance === 'real');
  assert.equal(rows.length, 240);
  const mapping = new Map(Object.entries(sources.filings).map(([k, v]) => [v.accession_number, k]));
  for (const f of rows) {
    const id = mapping.get(f.accession_number);
    assert.equal(f.cik, sources.filings[id].cik);
    assert.equal(f.source_url, sources.filings[id].url);
    assert.equal(labels[id].page_sha256, sources.inputs['sub' + f.cik].sha256);
    for (const s of f.sections)
      assert.equal(labels[id + '_' + s.concept].page_sha256, sources.inputs['facts' + f.cik].sha256);
  }
});
