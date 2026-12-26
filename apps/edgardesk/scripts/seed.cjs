'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const source = require('../fixtures/evaluation.json');
const dataset = require('../contribution/dataset.json');
const catalog = require('../contribution/assets.catalog.json');
const { records } = require('../plugin.cjs');
const cik = (n) => String(n).padStart(10, '0');
function accession(code) {
  const [a, b, c] = code.split('_');
  return [cik(a), b, c.padStart(6, '0')].join('-');
}
function expand(profile = 'analyst', minimal = false) {
  const p = source.profiles.find((x) => x.id === profile);
  if (!p) throw Error('Unknown profile');
  const entities = source.entities
    .filter((e) => !minimal || e.provenance === 'synthetic')
    .map((e) => ({ ...e, cik: cik(e.cik) }));
  const filings = source.filings
    .filter((f) => !minimal || f.exhibits.some((x) => x.asset_id) || f.id === '9900142_26_604')
    .map(({ id, ...x }) => {
      const f = { ...x, cik: cik(x.cik), accession_number: accession(id) };
      if (f.amends_accession) f.amends_accession = accession(f.amends_accession);
      if (f.provenance === 'real') {
        f.primary_document = x.primary_document
          .map((v) => (typeof v === 'number' ? cik(v) : v))
          .join('');
        const url =
          'https://www.sec.gov/Archives/edgar/data/' +
          x.cik +
          '/' +
          f.accession_number.replaceAll('-', '') +
          '/';
        f.source_url = url + f.accession_number + '-index.htm';
        f.headline =
          entities.find((e) => e.cik === f.cik).name + ' · ' + f.form_type + ' · ' + f.filing_date;
        f.exhibits = x.exhibits.length
          ? x.exhibits.map((e) => ({ ...e, source_url: url + e.exhibit_id.split(' · ')[1] }))
          : [{ exhibit_id: 'Primary document', source_url: url + f.primary_document }];
        f.sections = source.facts
          .filter((v) => v.parent === id)
          .map(({ parent, id, filed, ...v }) => ({
            ...v,
            title: v.concept.replace(/([a-z])([A-Z])/g, '$1 $2'),
            section_id: 'us-gaap:' + v.concept,
            text:
              v.concept +
              ' · ' +
              (v.start ? v.start + ' to ' : '') +
              v.end +
              ' · USD ' +
              v.value.toLocaleString('en-US'),
          }));
      }
      return f;
    });
  return {
    account_id: 'edgardesk-priya',
    owner_person_id: 'person-priya',
    profile,
    entities,
    filings,
    watches: [],
    recusals: [
      {
        recusal_id: 'screen',
        recusal_key: profile,
        ciks: [cik(p.cik)],
        policy: 'suppress_alerts_and_citations',
        reason_tag: p.reason,
        status: 'active',
      },
    ],
    alerts: [],
    briefs: [],
    notices: [],
  };
}
function load(profile, virtual_now = '2026-12-01T12:00:00-05:00') {
  const data = expand(profile);
  const blobs = Object.fromEntries(
    catalog.assets.map((a) => [
      a.asset_id,
      fs.readFileSync(path.join(__dirname, '..', a.storage.path)).toString('base64'),
    ]),
  );
  return {
    data,
    virtual_now,
    request_id: 'load-' + data.profile + '-' + virtual_now,
    bundle: {
      catalog,
      blobs,
      dataset: {
        ...dataset,
        record_source_ids: dataset.sources.map((s) => s.source_id),
        expected_counts: { records: records(data).length, assets: catalog.assets.length },
      },
    },
  };
}
if (require.main === module) {
  const d = expand('analyst', true);
  dataset.expected_counts.records = records(d).length;
  for (const [p, obj] of [
    ['fixtures/minimal', d],
    ['contribution/dataset', dataset],
  ])
    fs.writeFileSync(path.join(__dirname, '..', p + '.json'), JSON.stringify(obj, null, 2) + '\n');
  console.log('Load bytes', Buffer.byteLength(JSON.stringify(load())));
}
module.exports = { load, expand };
