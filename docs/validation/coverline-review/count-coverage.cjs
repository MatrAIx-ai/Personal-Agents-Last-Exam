'use strict';

const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '../../../apps/coverline');
const seedFile = path.join(app, 'fixtures/minimal.json');
const bytes = readFileSync(seedFile);
const seed = JSON.parse(bytes);
const timezone = 'America/Los_Angeles';
const days = new Intl.DateTimeFormat('en-CA', {timeZone: timezone, dateStyle: 'short'});
const localDay = timestamp => days.format(new Date(timestamp));
const hash = content => createHash('sha256').update(content).digest('hex');
const records = [];

for (const application of seed.applications) {
  for (const version of application.versions) {
    records.push({
      kind: version.revision === 1 ? 'quote_request' : 'application_revision',
      provider: application.provider_id, id: application.id, version: version.revision,
      at: version.submitted_at, source: version.disclosure_id
    });
  }
}
for (const question of seed.requests) {
  // A question stores its reply deadline. Its first notice records when it was asked.
  const notice = seed.notices.find(item => item.object_id === question.application_id
    && item.text.endsWith('Request ' + question.id + '.'));
  if (!notice) throw new Error('No dated notice for ' + question.id);
  records.push({
    kind: 'provider_question', provider: question.provider_id, id: question.id,
    at: notice.at, source: question.source_ref, date_source: notice.id
  });
}
for (const quote of seed.quotes) {
  records.push({
    kind: quote.quote_revision === 1 ? 'written_terms' : 'written_terms_revision',
    provider: quote.provider_id, id: quote.id, version: quote.quote_revision,
    at: quote.issued_at, source: quote.source_ref, pdf_sha256: quote.document_sha256
  });
}

const requestedWindow = {start: '2025-01-01', end: '2026-12-31'};
const months = Object.fromEntries([2025, 2026].flatMap(year =>
  Array.from({length: 12}, (_, month) => [year + '-' + String(month + 1).padStart(2, '0'), 0])
));
const providerCounts = {};
const providerDays = {};
const kindCounts = {};
for (const record of records) record.day = localDay(record.at);
const inWindow = records.filter(record => record.day >= requestedWindow.start && record.day <= requestedWindow.end);
for (const record of inWindow) {
  months[record.day.slice(0, 7)]++;
  (providerDays[record.provider] ??= new Set()).add(record.day);
  providerCounts[record.provider] = (providerCounts[record.provider] || 0) + 1;
  kindCounts[record.kind] = (kindCounts[record.kind] || 0) + 1;
}
const distinctDays = [...new Set(inWindow.map(record => record.day))].sort();
console.log(JSON.stringify({
  dataset: 'coverline-m1',
  seed: {path: 'apps/coverline/fixtures/minimal.json', sha256: hash(bytes)},
  timezone,
  requestedWindow,
  distinct_days: distinctDays,
  earliest_day: distinctDays[0] ?? null,
  latest_day: distinctDays.at(-1) ?? null,
  outside_window: records.length - inWindow.length,
  totals: {
    records: inWindow.length, distinct_days: distinctDays.length,
    by_month: months, by_provider: providerCounts, by_kind: kindCounts,
    distinct_days_by_provider: Object.fromEntries(Object.entries(providerDays)
      .map(([provider, dates]) => [provider, dates.size])),
    by_provenance_source: {authored: {records: inWindow.length, distinct_days: distinctDays.length}}
  },
  records
}, null, 2));
