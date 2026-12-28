#!/usr/bin/env node
'use strict';
// Date coverage of the delivered evaluation seeds. Every dated occurrence that
// the plan lists is counted as a local date in America/Chicago: draft starts
// and saves, submissions, status changes, correction requests and answers,
// mailings, carrier scans, slot releases, appointment changes, visits, reports,
// address changes and notices. The report gives records per month, per type
// and per account, the months without records, the distinct local dates per
// account and across the dataset, and the SHA-256 of each source file.
// scripts/generate-dataset.cjs calls report() on the seeds it builds, so this
// command, which reads the seeds from disk, writes the same bytes.
//   node scripts/coverage.cjs          write data/evaluation/coverage.json and coverage.md
//   node scripts/coverage.cjs --check  fail when either file differs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const time = require('../src/time.cjs');

const APP = path.resolve(__dirname, '..'), DATA = 'data/evaluation';
const WINDOW = ['2025-01-01', '2026-12-31'], ZONE = 'America/Chicago';
const SOURCE_FILES = ['seed.json', 'binding.json', 'clock.json', 'assets.catalog.json'];
const TYPES = [
  ['draft_started', 'An online application was started.'],
  ['draft_saved', 'A draft was saved: an update, a photo or a name document added while the application was a draft.'],
  ['submitted', 'An online application was submitted.'],
  ['status_changed', 'An application changed status after submission, a draft was discarded, or an office application was completed at collection.'],
  ['correction_requested', 'The agency asked for a new photo or name document.'],
  ['correction_answered', 'The applicant answered a correction request.'],
  ['mailed', 'The agency mailed a document, including a second mailing.'],
  ['scanned', 'The carrier scanned a shipment.'],
  ['slots_released', 'An office released appointment slots (one release, however many slots).'],
  ['appointment', 'An urgent appointment was booked, rescheduled or cancelled.'],
  ['visit', 'An office recorded a visit, attended or missed.'],
  ['report', 'A book or card was reported lost or stolen.'],
  ['address_change', 'A mailing address changed on the profile or on an application.'],
  ['notice', 'A notice was recorded for the applicant.']
];
const NAMES = TYPES.map(t => t[0]);
const DRAFT_EDITS = ['merrowby.application.update', 'merrowby.application.photo.set', 'merrowby.application.name_document.set'];
const MONTHS = Array.from({length:24}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));
const sha256 = body => crypto.createHash('sha256').update(body).digest('hex');

// Every counted occurrence of one seed, as {type, at}.
function occurrences(data) {
  const rows = [], add = (type, at) => { if (at) rows.push({type, at}); };
  for (const h of data.account.history) if (h.fields.includes('mailing_address')) add('address_change', h.at);
  for (const app of data.applications) {
    const online = app.channel === 'online';
    if (online) {
      add('draft_started', app.created_at);
      add('submitted', app.submitted_at);
    }
    app.status_history.slice(1).filter(h => !(online && h.status === 'submitted')).forEach(h => add('status_changed', h.at));
    for (const h of app.history) {
      const draftEdit = DRAFT_EDITS.includes(h.operation) && !h.fields.includes('corrections') && (app.submitted_at === null || Date.parse(h.at) < Date.parse(app.submitted_at));
      if (draftEdit) add('draft_saved', h.at);
      if (h.operation === 'merrowby.application.update_address' || (h.operation === 'merrowby.application.update' && h.fields.includes('mailing_address'))) add('address_change', h.at);
    }
    for (const c of app.corrections) { add('correction_requested', c.requested_at); add('correction_answered', c.responded_at); }
    for (const s of app.shipments) { add('mailed', s.mailed_at); s.scans.forEach(x => add('scanned', x.scanned_at)); }
  }
  for (const key of new Set(data.slots.map(s => s.office_id + ' ' + s.released_at))) add('slots_released', key.slice(key.indexOf(' ') + 1));
  for (const a of data.appointments) {
    add('appointment', a.booked_at);
    a.history.filter(h => ['merrowby.appointment.reschedule', 'merrowby.appointment.cancel'].includes(h.operation)).forEach(h => add('appointment', h.at));
    add('visit', a.outcome?.at);
  }
  data.reports.forEach(x => add('report', x.reported_at));
  data.notices.forEach(n => add('notice', n.at));
  return rows.map(r => ({...r, date:time.localDate(r.at, ZONE)}));
}

const zero = () => Object.fromEntries(NAMES.map(n => [n, 0]));
// accounts: [{name, data, files:{<file name>: body}}] in the order of the index.
function report(accounts) {
  const months = Object.fromEntries(MONTHS.map(m => [m, zero()])), totals = zero(), all = new Set(), outside = {before:0, after:0}, rows = [];
  for (const a of accounts) {
    const counts = zero(), dates = new Set();
    for (const r of occurrences(a.data)) {
      if (r.date < WINDOW[0]) { outside.before += 1; continue; }
      if (r.date > WINDOW[1]) { outside.after += 1; continue; }
      counts[r.type] += 1; totals[r.type] += 1; months[r.date.slice(0, 7)][r.type] += 1;
      dates.add(r.date); all.add(r.date);
    }
    const sorted = [...dates].sort();
    rows.push({account:a.name, account_id:a.data.account_id, synthetic:a.data.account.synthetic === true, counts,
      all:Object.values(counts).reduce((n, x) => n + x, 0), distinct_dates:sorted.length, first_date:sorted[0], last_date:sorted.at(-1)});
  }
  const sum = o => Object.values(o).reduce((n, x) => n + x, 0), sortedAll = [...all].sort();
  const json = {
    schema:'merrowby.dataset-coverage.v1', tool:'scripts/coverage.cjs', window:WINDOW, count_zone:ZONE,
    provenance:'Every record is synthetic. Passport applications and their status are private government records with no public source, so no real ' +
      'applicant data was collected; every account carries synthetic: true and was generated by scripts/generate-dataset.cjs.',
    record_types:TYPES.map(([type, description]) => ({type, description})),
    totals:{...totals, all:sum(totals)},
    months:MONTHS.map(m => ({month:m, source:'synthetic', counts:months[m], all:sum(months[m])})),
    months_without_records:MONTHS.filter(m => !sum(months[m])),
    distinct_dates:all.size, first_date:sortedAll[0], last_date:sortedAll.at(-1), outside_window:outside,
    synthetic:{accounts:rows.length, all_synthetic:rows.every(r => r.synthetic)},
    accounts:rows,
    source_files:accounts.flatMap(a => SOURCE_FILES.map(f => ({file:DATA + '/' + a.name + '/' + f, sha256:sha256(a.files[f])})))
  };
  return {json:JSON.stringify(json, null, 2) + '\n', markdown:markdown(json)};
}

function markdown(c) {
  const row = cells => '| ' + cells.join(' | ') + ' |', short = NAMES.map(n => n.replace(/_/g, ' '));
  return [
    '# Merrowby evaluation data: date coverage', '',
    c.provenance + ' No record is real or mixed: every applicant, street, town and email address is invented, and every email address ends in .example.', '',
    `Each occurrence is counted on its local date in ${c.count_zone}, and the window is ${c.window[0]} to ${c.window[1]} inclusive. ` +
      'Deadlines and planned dates, such as a correction\'s response deadline, a departure date or a slot that has not started, are not occurrences and are not counted. ' +
      'Documents issued before the window appear in the seeds as held documents and are not counted either. ' +
      'Every seed holds the four offices\' slot releases of 28 December 2026, which offer the January slots, so December 2026 counts them once per seed.', '',
    `**${c.totals.all} dated occurrences on ${c.distinct_dates} distinct local dates** across ${c.synthetic.accounts} accounts, from ${c.first_date} to ${c.last_date}. ` +
      `Months without records: ${c.months_without_records.length ? c.months_without_records.join(', ') : 'none'}. ` +
      `Occurrences outside the window: ${c.outside_window.before} before and ${c.outside_window.after} after.`, '',
    '## Record types', '',
    row(['Type', 'Meaning', 'Count']), row(['---', '---', '---:']),
    ...c.record_types.map(t => row([t.type, t.description, c.totals[t.type]])), '',
    '## Records per month', '',
    row(['Month', 'Source', ...short, 'All']), row(['---', '---', ...short.map(() => '---:'), '---:']),
    ...c.months.map(m => row([m.month, m.source, ...NAMES.map(n => m.counts[n]), m.all])), '',
    '## Accounts', '',
    row(['Account', 'Synthetic', 'Occurrences', 'Distinct dates', 'First date', 'Last date']), row(['---', '---', '---:', '---:', '---', '---']),
    ...c.accounts.map(a => row([a.account, a.synthetic ? 'yes' : 'no', a.all, a.distinct_dates, a.first_date, a.last_date])), '',
    'Distinct dates are counted per account and, without double counting, across the dataset: two accounts with an occurrence on the same day count that day once.', '',
    '## Source files', '',
    row(['File', 'SHA-256']), row(['---', '---']), ...c.source_files.map(f => row(['`' + f.file + '`', '`' + f.sha256 + '`'])), ''
  ].join('\n');
}

// The seeds as delivered, in the order of their folders.
function delivered() {
  const dir = path.join(APP, DATA);
  return fs.readdirSync(dir, {withFileTypes:true}).filter(e => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'seed.json')))
    .map(e => e.name).sort().map(name => {
      const files = Object.fromEntries(SOURCE_FILES.map(f => [f, fs.readFileSync(path.join(dir, name, f))]));
      return {name, data:JSON.parse(files['seed.json'].toString('utf8')), files};
    });
}

module.exports = {report, occurrences, TYPES, MONTHS, WINDOW, ZONE};
if (require.main === module) {
  const out = report(delivered()), check = process.argv.includes('--check'), drift = [];
  for (const [file, body] of [['coverage.json', out.json], ['coverage.md', out.markdown]]) {
    const target = path.join(APP, DATA, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== body) drift.push(DATA + '/' + file); }
    else fs.writeFileSync(target, body);
  }
  const c = JSON.parse(out.json);
  if (drift.length) { console.error('Coverage drift: ' + drift.join(', ')); process.exitCode = 1; }
  else console.log(`${check ? 'Checked' : 'Wrote'} the coverage report: ${c.totals.all} occurrences on ${c.distinct_dates} distinct dates, ` +
    `months without records: ${c.months_without_records.length ? c.months_without_records.join(', ') : 'none'}.`);
  if (c.months_without_records.length || c.distinct_dates < 300) { console.error('Coverage is below the plan: every month needs records and at least 300 distinct dates.'); process.exitCode = 1; }
}
