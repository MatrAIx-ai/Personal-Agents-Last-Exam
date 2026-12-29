#!/usr/bin/env node
'use strict';
// Offline preflight. Keep evidence and replay manifests outside the Core seed.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { day } = require('../src/calendar.cjs'),
  { windowDates, stages } = require('../src/fees.cjs');
const plugin = require('../plugin.cjs'),
  { compile } = require('../tests/schema-validator.cjs');
const root = path.resolve(__dirname, '..'),
  dir = path.join(root, 'schemas');
const valid = compile(require('../schemas/seed.schema.json'), dir);
const validEvent = compile(require('../schemas/events.schema.json'), dir);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
function audit(seed, manifest, catalog = require('../contribution/assets.catalog.json')) {
  const errors = [];
  const expect = (ok, why) => {
    if (!ok) errors.push(why);
  };
  expect(valid(seed), 'Seed schema');
  try {
    plugin.validateSeed({ binding: require('../fixtures/binding.json') }, seed);
  } catch (e) {
    errors.push(e.message);
  }
  const pub = seed.patents.filter((p) => p.provenance === 'real_public');
  const grants = pub.filter((p) => p.cohort === 'maintenance'),
    apps = pub.filter((p) => p.cohort === 'prosecution'),
    recent = pub.filter((p) => p.cohort === 'recent');
  const counts = {
    public: pub.length,
    maintenance: grants.length,
    prosecution: apps.length,
    recent: recent.length,
  };
  expect(
    pub.length === 270 && new Set(pub.map((p) => p.application_number.replace(/\D/g, ''))).size === 270,
    '270 distinct applications',
  );
  expect(
    grants.length === 150 && apps.length === 90 && recent.length === 30,
    'Cohorts must be 150 / 90 / 30',
  );
  expect(new Set(pub.flatMap((p) => p.cpc_codes.map((c) => c.slice(0, 3)))).size >= 6, 'Six CPC classes');
  const source = new Map((manifest.sources || []).map((s) => [s.document_id, s]));
  const seedBytes = Buffer.byteLength(JSON.stringify(seed));
  expect(seedBytes <= 2 * 1024 * 1024 - 65536, 'Insufficient room for the stdio request envelope');
  for (const p of pub) {
    const id = p.patent_id;
    expect(
      p.ipc_codes.length && p.ipc_codes.every((x) => /^[A-H]\d{2}[A-Z]\d+\/\d+$/.test(x)),
      'Missing or invalid IPC ' + id,
    );
    const last = p.file_history.at(-1);
    if (last?.code.startsWith('ABANDONED'))
      expect(p.legal_status === 'abandoned', 'Inconsistent abandonment ' + id);
    if (p.cohort === 'prosecution') {
      const history = source.get(id)?.history;
      expect(
        history?.sha256 && history.legal_status === p.legal_status,
        'Missing history or status mismatch ' + id,
      );
      if (history?.grant_number)
        expect(p.family.includes(history.grant_number), 'Missing grant counterpart ' + id);
    }
    const grant = p.file_history.find((x) => x.code === 'GRANT');
    if (/B[12]$/.test(id) || grant || p.grant_date || p.legal_status === 'granted') {
      expect(
        p.grant_date && p.grant_date === grant?.at && ['granted', 'expired'].includes(p.legal_status),
        'Inconsistent grant date or status ' + id,
      );
    }
    expect(p.claims.length && p.claims.length === source.get(id)?.claims, 'Incomplete claim set ' + id);
    for (const c of p.claims) {
      try {
        const text = claimText(p, c);
        expect(text.trim() && !text.startsWith(c.claim_number + '. '), 'Invalid claim text ' + id);
        expect(
          c.depends_on.every((n) => n < c.claim_number && p.claims.some((q) => q.claim_number === n)),
          'Missing parent claim ' + id,
        );
      } catch {
        errors.push('Missing claim text ' + id + ' ' + c.claim_number);
      }
    }
    expect(p.specification_passages.length >= 3, 'Missing specification paragraphs ' + id);
  }
  const inScope = (d) => d >= '2025-01-01' && d <= '2026-12-31';
  for (const stage of stages) {
    const rows = grants.filter((p) => p.selected_stage === stage);
    expect(rows.length === 50, stage + ' needs 50 grants');
    for (const p of rows) {
      const dates = windowDates(p.grant_date, stage);
      const fees = seed.fees.filter((f) => f.patent_id === p.patent_id && f.window_stage === stage);
      expect(
        p.patent_type === 'utility' &&
          inScope(dates.regular_due_at) &&
          fees.some((f) => f.history.some((h) => h.code && h.at && day(h.at) >= dates.window_open_at)),
        p.patent_id + ' missing fee history or incorrect window',
      );
      expect(manifest.in_force_at_open?.includes(p.patent_id), p.patent_id + ' needs an in-force check');
    }
  }
  for (const p of apps)
    expect(
      p.publication_date >= '2022-01-01' &&
        p.publication_date <= '2026-12-31' &&
        seed.office_actions.some(
          (o) => o.patent_id === p.patent_id && o.rejections.some((r) => r.cited_references.length),
        ),
      p.patent_id + ' missing public action or citations',
    );
  for (const p of recent) expect(p.publication_date?.startsWith('2026-'), p.patent_id + ' publication year');
  for (const m of ['2026-11', '2026-12'])
    expect(
      recent.some((p) => p.publication_date?.startsWith(m)),
      m + ' anchor',
    );
  const docs = new Set(),
    crops = new Set(),
    sheets = new Set();
  for (const row of manifest.sources || []) {
    const clean =
      row.screening?.copyright_notice === false &&
      row.screening.mask_work_notice === false &&
      row.screening.figure_notice === false;
    expect(
      clean &&
        row.reuse === 'cleared' &&
        /^https:\/\//.test(row.source_url) &&
        row.version &&
        row.document_id &&
        row.retrieved_at &&
        row.represented_date &&
        /^[a-f0-9]{64}$/.test(row.sha256),
      '37 CFR 1.71(d)/(e) and 1.84(s) clearance or provenance missing for ' + row.document_id,
    );
    docs.add(row.document_id);
  }
  const assets = new Map();
  let bytes = 0;
  for (const a of catalog.assets) {
    const file = a.storage.path;
    if (!/^assets\/[A-Za-z0-9_-]+\.png$/.test(file)) {
      errors.push('Expected local PNG ' + a.asset_id);
      continue;
    }
    const b = fs.readFileSync(path.join(root, file));
    bytes += b.length;
    expect(
      b.length === a.integrity.bytes &&
        crypto.createHash('sha256').update(b).digest('hex') === a.integrity.sha256 &&
        b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
        b[24] === 1 &&
        b[25] === 0 &&
        a.mime_type === 'image/png',
      a.asset_id + ' invalid image',
    );
    assets.set(a.asset_id, [b.readUInt32BE(16), b.readUInt32BE(20)]);
  }
  expect(bytes <= 1048576 && catalog.assets.length <= 64, 'Reference profile exceeded');
  const checkDoc = (id) => expect(docs.has(id), 'Unscreened document ' + id);
  for (const p of [...pub, ...seed.cited_documents]) checkDoc(p.publication_number);
  let fullSheets = 0,
    fullSheetBytes = 0;
  for (const p of pub) {
    const d = p.drawings[0];
    if (!d) {
      errors.push('Missing figure ' + p.patent_id);
      continue;
    }
    const [x, y, w, h] = d.crop,
      [width, height] = assets.get(d.asset_id) || [];
    expect(x + w <= width && y + h <= height && w > 0 && h > 0, 'Crop out of range ' + p.patent_id);
    const figure = source.get(p.patent_id)?.figure;
    expect(
      w >= 500 &&
        h >= 500 &&
        figure?.asset_id === d.asset_id &&
        JSON.stringify(figure.crop) === JSON.stringify(d.crop),
      'Incorrect source crop ' + p.patent_id,
    );
    expect(figure?.resolution !== 'thumbnail', 'Low-resolution source ' + p.patent_id);
    if (figure?.resolution === 'full') {
      const file = path.join(root, 'gui', 'sheets', p.patent_id + '.png');
      const png = /^US[0-9]+[AB][12]$/.test(p.patent_id) && fs.existsSync(file) && fs.readFileSync(file);
      expect(
        png &&
          png.length > 25 &&
          png[24] === 1 &&
          png[25] === 0 &&
          png.readUInt32BE(16) === figure.sheet_dimensions?.[0] &&
          png.readUInt32BE(20) === figure.sheet_dimensions?.[1] &&
          crypto.createHash('sha256').update(png).digest('hex') === figure.sheet_sha256 &&
          figure.source_dimensions?.every((n) => n > 1000) &&
          figure.source_page === d.source_page &&
          /^[a-f0-9]{64}$/.test(figure.sha256),
        'Missing or invalid drawing sheet ' + p.patent_id,
      );
      fullSheets++;
      fullSheetBytes += png?.length || 0;
    }
    sheets.add(d.asset_id);
    crops.add([d.asset_id, ...d.crop].join(':'));
  }
  expect(
    sheets.size === 30 &&
      crops.size === 270 &&
      [...sheets].every((s) => pub.filter((x) => x.drawings[0]?.asset_id === s).length === 9),
    '30 sheets of nine distinct crops',
  );
  expect(fullSheets === 48, '48 native sheets required');
  for (const o of [...seed.office_actions, ...seed.documents]) {
    const app = apps.find((p) => p.patent_id === o.patent_id);
    if (app) {
      const row = source.get(o.document_id);
      expect(
        row?.field === '102rejection' &&
          row.applicant_patent_id === app.patent_id &&
          row.source_rows?.length &&
          row.license &&
          /^[a-f0-9]{40}$/.test(row.version),
        'Missing examiner source ' + o.oa_id,
      );
      expect(
        o.mailed_at &&
          app.file_history.some(
            (h) => h.at === day(o.mailed_at) && /^(NON FINAL ACTION|FINAL REJECTION) MAILED$/.test(h.code),
          ),
        'Unrecorded mailing ' + o.oa_id,
      );
    }
    if (pub.some((x) => x.patent_id === o.patent_id)) checkDoc(o.document_id);
    for (const r of o.rejections) {
      const isPublic = apps.some((p) => p.patent_id === o.patent_id);
      if (isPublic) {
        const ground = /^35_USC_(102|103|112)$/.exec(r.statutory_ground);
        expect(ground && r.examiner_text.includes(ground[1]), 'Missing examiner ground ' + o.oa_id);
      }
      for (const ref of r.cited_references) {
        if (isPublic) {
          const pin = /^¶\[(\d{4})\]$/.exec(ref.pinpoint);
          const cited = seed.cited_documents.find((d) => d.patent_id === ref.cited_patent_id);
          expect(
            pin &&
              r.examiner_text.includes(pin[1]) &&
              cited?.specification_passages.some(
                (x) => x.paragraph_ref === ref.pinpoint && x.text === ref.excerpt,
              ),
            'Missing exact public pinpoint ' + ref.reference_id,
          );
        }
        try {
          pluginReference(seed, ref);
        } catch {
          errors.push('Unresolved pinpoint ' + ref.reference_id);
        }
      }
    }
  }
  const months = Object.fromEntries(
    Array.from({ length: 24 }, (_, i) => [
      String(2025 + Math.floor(i / 12)) + '-' + String(1 + (i % 12)).padStart(2, '0'),
      { facts: 0, replay: 0, by_source: {} },
    ]),
  );
  const dates = new Set(),
    seen = new Set(),
    replayIds = new Set();
  let excluded = 0;
  for (const fact of manifest.facts || []) {
    const d = day(fact.at),
      p = seed.patents.find((x) => x.patent_id === fact.patent_id);
    if (!inScope(d) || fact.projected) {
      excluded++;
      continue;
    }
    expect(
      p &&
        fact.source_id &&
        fact.source_event_id &&
        ['transaction', 'mailing', 'citation', 'fee'].includes(fact.kind) &&
        (p.provenance === fact.provenance ||
          (p.is_user_owned && fact.provenance === 'synthetic_period_completion')),
      'Bad dated source ' + fact.source_event_id,
    );
    const key = JSON.stringify([fact.patent_id, fact.source_event_id]);
    if (seen.has(key)) continue;
    seen.add(key);
    dates.add(d);
    const m = months[d.slice(0, 7)],
      source = fact.provenance + '/' + fact.source_id;
    m.facts++;
    m.by_source[source] = (m.by_source[source] || 0) + 1;
  }
  for (const e of manifest.replay || []) {
    const d = day(e.at);
    expect(
      validEvent(e) && !e.payload.delivery_receipt && inScope(d) && !replayIds.has(e.event_id),
      'Invalid replay ' + e.event_id,
    );
    if (inScope(d) && !replayIds.has(e.event_id)) months[d.slice(0, 7)].replay++;
    replayIds.add(e.event_id);
  }
  const gaps = Object.keys(months).filter((m) => !months[m].facts);
  expect(!gaps.length, 'Missing months ' + gaps.join(', '));
  expect(replayIds.size >= 450 && replayIds.size <= 600, '450–600 replay events');
  const sorted = [...dates].sort();
  return {
    passed: !errors.length,
    errors,
    counts,
    seedBytes,
    claims: pub.reduce((n, p) => n + p.claims.length, 0),
    ipc: pub.filter((p) => p.ipc_codes.length).length,
    bytes,
    assets: catalog.assets.length,
    fullSheets,
    fullSheetBytes,
    months,
    gaps,
    excluded,
    distinct_dates: dates.size,
    earliest: sorted[0],
    latest: sorted.at(-1),
    facts: seen.size,
    replay: replayIds.size,
  };
}
const { resolveReference: pluginReference, claimText } = require('../src/model.cjs').domain;
module.exports = { audit };
if (require.main === module) {
  try {
    const seed = read(process.argv[2] || path.join(root, 'fixtures/seed-full.json'));
    const manifest = read(process.argv[3] || path.join(root, 'fixtures/corpus-manifest.json'));
    const result = audit(seed, manifest);
    console.log(JSON.stringify(result, null, 2));
    if (!result.passed) process.exitCode = 1;
  } catch (e) {
    console.error('Corpus preflight failed', e.message);
    process.exitCode = 1;
  }
}
