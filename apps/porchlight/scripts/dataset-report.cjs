#!/usr/bin/env node
'use strict';
// Coverage report of the evaluation dataset, computed from the delivered seed files themselves
// (datasets/evaluation/<account>/seed.json), not from the generator.
//
// Counting rule: a visit is counted once, on the local date of its start in America/Chicago; every other record is
// counted once, on the local date of its creation instant (created_at; `at` for a notice) in the same zone.
// Caregivers carry no creation time and are reported as undated. Records outside 2025-01-01 .. 2026-12-31 or with
// an unreadable date would be listed under "Problems" and are not counted.
//
// Statuses and weekly totals are read at the seed clock with the App's own exported functions (rules.statusOf,
// rules.weekTotals), the same functions every tool uses.
//
//   node scripts/dataset-report.cjs            print the Markdown report
//   node scripts/dataset-report.cjs --json     print the JSON report
//   node scripts/dataset-report.cjs --write    write datasets/evaluation/coverage.json and coverage.md
//   node scripts/dataset-report.cjs --check    recompute and compare with those two files
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./dataset-lib.cjs');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const views = require('../src/views.cjs');

const DAY = 86400000;
const STATUS_KINDS = [['visit', 'visits'], ['change', 'changes'], ['plan_change', 'plan_changes'], ['offer', 'offers'], ['record', 'records'], ['dispute', 'disputes']];
const FIRST_MONDAY = '2024-12-30', LAST_MONDAY = '2026-12-28';

function statusesAt(seed, now) {
  const out = {};
  for (const [kind, key] of STATUS_KINDS) {
    const tally = {};
    for (const status of [...rules.STORED[kind], ...rules.DERIVED[kind]]) tally[status] = 0;
    for (const record of seed[key]) tally[rules.statusOf(seed, kind, record, now)]++;
    out[kind] = tally;
  }
  return out;
}
// Every week of the window as rules.weekTotals gives it at the seed clock.
function weeks(seed, now) {
  const out = [];
  for (let monday = FIRST_MONDAY; monday <= LAST_MONDAY; monday = time.addDays(monday, 7)) {
    const w = rules.weekTotals(seed, monday, now);
    out.push({week_start: monday, visits: w.visit_ids.length, authorized_minutes: w.authorized_minutes, counted_minutes: w.counted_minutes, pending_change_minutes: w.pending_change_minutes,
      private_pay_minutes: w.private_pay_minutes, private_pay_agreed_minutes: w.private_pay_agreed_minutes, private_pay_not_agreed_minutes: w.private_pay_not_agreed_minutes,
      late_cancellation_fees_cents: w.late_cancellation_fees_cents, amount_due_cents: w.amount_due_cents});
  }
  return out;
}

function compute() {
  const manifest = lib.manifest(), months = lib.months(), problems = [], records = [], seeds = [], seedData = {};
  const now = manifest.state_as_of;
  for (const entry of manifest.seeds) {
    const dir = path.join(lib.DATASET_DIR, entry.slug), bytes = fs.readFileSync(path.join(dir, 'seed.json')), seed = JSON.parse(bytes);
    seedData[entry.slug] = seed;
    const hash = lib.sha(bytes);
    if (hash !== entry.sha256['seed.json']) problems.push(entry.slug + '/seed.json does not match the hash in manifest.json');
    const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
    if (clock !== now) problems.push(entry.slug + '/clock.json is not the manifest\'s state_as_of');
    const dated = lib.datedRecords(seed).map(record => ({...record, seed: entry.slug}));
    for (const record of dated) {
      if (record.date === null) problems.push(entry.slug + ' ' + record.id + ': unreadable date ' + JSON.stringify(record.at));
      else if (!lib.inWindow(record.date)) problems.push(entry.slug + ' ' + record.id + ': ' + record.date + ' is outside the window');
      else records.push(record);
    }
    const weekly = weeks(seed, now);
    // The member signed in at the clock (the account's owner).
    const me = seed.family.find(m => m.id === seed.account.member_id);
    seeds.push({slug: entry.slug, account_id: seed.account_id, family_member: me.name, role: me.role, relationship: me.relationship, client: seed.client.name,
      agency: seed.agency.name, agency_time_zone: seed.agency.time_zone, payer: seed.authorization.payer,
      policy: {notice_hours: seed.agency.notice_hours, minimum_visit_minutes: seed.agency.minimum_visit_minutes, hourly_rate_cents: seed.agency.hourly_rate_cents,
        dispute_days: seed.agency.dispute_days, check_in_early_minutes: seed.agency.check_in_early_minutes},
      file: 'datasets/evaluation/' + entry.slug + '/seed.json', sha256: hash, provenance: 'synthetic',
      dated_records: dated.length, undated_caregivers: seed.caregivers.length,
      caregivers: seed.caregivers.map(c => ({id: c.id, name: c.name, mark: c.mark})),
      authorization_periods: seed.authorization.periods.map(p => ({id: p.id, from: p.from, until: p.until, weekly_hours: p.weekly_minutes / 60, created_at: p.created_at})),
      statuses_at_clock: statusesAt(seed, now),
      family_cancellations: seed.visits.filter(v => v.cancelled_by === 'family').length, agency_cancellations: seed.visits.filter(v => v.cancelled_by === 'agency').length,
      late_cancellations: seed.visits.filter(v => v.late).length, late_cancellation_fees_cents: seed.visits.reduce((n, v) => n + v.fee_cents, 0),
      shortened_visits: seed.visits.filter(v => v.history.some(h => h.action === 'shortened')).length,
      retimed_visits: seed.visits.filter(v => v.history.some(h => h.action === 'retimed')).length,
      visits_added_by_the_agency: seed.visits.filter(v => v.history[0].note === 'Added by the agency.').length,
      visits_added_on_request: seed.visits.filter(v => /^Added on request/.test(v.history[0].note || '')).length,
      change_requests_by_kind: Object.fromEntries(['move', 'extend', 'add'].map(kind => [kind, seed.changes.filter(c => c.kind === kind).length])),
      requests_and_acceptances_with_agreed_private_pay: seed.changes.filter(c => c.agreed_minutes > 0).length + seed.offers.filter(o => o.agreed_minutes > 0).length,
      offers_naming_a_do_not_send_caregiver_at_the_clock: seed.offers.filter(o => seed.caregivers.find(c => c.id === o.caregiver_id).mark === 'do_not_send').length,
      // What the reviewer asked for on PR #224 (12-23), per household.
      family: seed.family.map(m => ({id: m.id, name: m.name, relationship: m.relationship, role: m.role, invited_at: m.invited_at,
        access: Object.keys(m.access).filter(k => m.access[k])})),
      care_log: (() => {
        const completed = seed.visits.filter(v => rules.statusOf(seed, 'visit', v, now) === 'completed'), notes = new Map(seed.notes.map(n => [n.id, n]));
        const logged = completed.map(v => seed.records.find(r => r.visit_id === v.id)).filter(r => r && r.tasks_done.length === seed.visits.find(v => v.id === r.visit_id).tasks.length);
        const shared = logged.filter(r => r.note_id && notes.get(r.note_id).shared);
        return {completed_visits: completed.length, with_care_log: logged.length, shared_notes: shared.length,
          shared_note_share: Math.round(1000 * shared.length / completed.length) / 10, shared_with_photo: shared.filter(r => notes.get(r.note_id).attachments.length).length,
          office_notes: logged.filter(r => r.note_id && !notes.get(r.note_id).shared).length,
          tasks_left_undone: logged.reduce((n, r) => n + r.tasks_done.filter(t => !t.done).length, 0)};
      })(),
      documents_by_category: Object.fromEntries([...new Set(seed.documents.map(d => d.category))].sort().map(c => [c, seed.documents.filter(d => d.category === c).length])),
      requests_by_year: Object.fromEntries(['2025', '2026'].map(year => [year, {
        new_services: seed.changes.filter(c => c.kind === 'add' && lib.localDate(c.created_at).startsWith(year)).length,
        care_plan_changes: seed.plan_changes.filter(c => lib.localDate(c.created_at).startsWith(year)).length}])),
      new_service_requests_by_status: (list => Object.fromEntries([...new Set(list)].sort().map(st => [st, list.filter(x => x === st).length])))(
        seed.changes.filter(c => c.kind === 'add').map(c => rules.statusOf(seed, 'change', c, now))),
      // Repeating services, and what a visit or a message may carry besides (ShiftCare's Shift Name, another address, a file).
      services: {series: seed.series.length, repeating_visits: seed.visits.filter(v => v.series_id).length, with_shift_name: seed.visits.filter(v => v.shift_name).length,
        at_another_address: seed.visits.filter(v => v.address).length},
      messages: {from_family: seed.messages.filter(m => m.sender === 'family').length, from_agency: seed.messages.filter(m => m.sender === 'agency').length, with_file: seed.messages.filter(m => m.attachments).length,
        with_reaction: seed.messages.filter(m => m.reactions).length, unread_by_member: views.unread(seed, seed.account.member_id).reduce((n, u) => n + u.count, 0)},
      notices_by_type: Object.fromEntries([...new Set(seed.notices.map(n => n.type))].sort().map(t => [t, seed.notices.filter(n => n.type === t).length])),
      weeks_summary: {
        weeks: weekly.length,
        weeks_above_authorization: weekly.filter(w => w.private_pay_minutes > 0).length,
        weeks_with_private_pay_agreed: weekly.filter(w => w.private_pay_agreed_minutes > 0).length,
        weeks_with_private_pay_not_agreed: weekly.filter(w => w.private_pay_not_agreed_minutes > 0).length,
        private_pay_minutes: weekly.reduce((n, w) => n + w.private_pay_minutes, 0),
        private_pay_agreed_minutes: weekly.reduce((n, w) => n + w.private_pay_agreed_minutes, 0),
        private_pay_not_agreed_minutes: weekly.reduce((n, w) => n + w.private_pay_not_agreed_minutes, 0),
        fewest_visits_in_a_week: Math.min(...weekly.slice(1, -1).map(w => w.visits)), most_visits_in_a_week: Math.max(...weekly.map(w => w.visits))
      },
      weeks: weekly});
  }
  const tally = (list, key, keys) => Object.fromEntries(keys.map(k => [k, list.filter(r => r[key] === k).length]));
  const slugs = seeds.map(s => s.slug), dates = [...new Set(records.map(r => r.date))].sort();
  for (const seed of seeds) {
    const own = records.filter(r => r.seed === seed.slug);
    seed.by_kind = tally(own, 'kind', lib.KINDS);
    seed.distinct_dates = new Set(own.map(r => r.date)).size;
    seed.earliest = own.map(r => r.date).sort()[0];
    seed.latest = own.map(r => r.date).sort().at(-1);
  }
  const perMonth = months.map(month => {
    const own = records.filter(r => r.date.startsWith(month)), visits = own.filter(r => r.kind === 'visit');
    return {month, total: own.length, total_without_notices: own.filter(r => r.kind !== 'notice').length, visits: visits.length, distinct_dates: new Set(own.map(r => r.date)).size,
      by_kind: tally(own, 'kind', lib.KINDS), by_seed: tally(own, 'seed', slugs), visits_by_seed: tally(visits, 'seed', slugs)};
  });
  // Longest run of calendar days in the window without any record, and without any visit.
  const day = date => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / DAY, text = n => new Date(n * DAY).toISOString().slice(0, 10);
  const longestGap = list => {
    let longest = {days: 0, from: null, to: null};
    const marks = [day(lib.WINDOW.from) - 1, ...list.map(day), day(lib.WINDOW.to) + 1];
    for (let i = 1; i < marks.length; i++) {
      const empty = marks[i] - marks[i - 1] - 1;
      if (empty > longest.days) longest = {days: empty, from: text(marks[i - 1] + 1), to: text(marks[i] - 1)};
    }
    return longest;
  };
  const visitDates = [...new Set(records.filter(r => r.kind === 'visit').map(r => r.date))].sort();
  const fewest = key => { const m = perMonth.reduce((a, b) => (b[key] < a[key] ? b : a)); return m.month + ': ' + m[key]; };
  const daysInWindow = day(lib.WINDOW.to) - day(lib.WINDOW.from) + 1;
  const statuses = {};
  for (const [kind] of STATUS_KINDS) {
    statuses[kind] = {};
    for (const seed of seeds) for (const [status, n] of Object.entries(seed.statuses_at_clock[kind])) statuses[kind][status] = (statuses[kind][status] || 0) + n;
  }
  return {
    scope: 'Porchlight Environment evaluation dataset (all ' + seeds.length + ' seeds); not a Task history report',
    dataset_id: manifest.dataset_id, version: manifest.version, generator: manifest.generator,
    window: lib.WINDOW, state_as_of: now, counting_zone: lib.COUNTING_ZONE,
    counting_rule: 'A visit is counted once, on the local date of its start in ' + lib.COUNTING_ZONE + '; every other record once, on the local date of its creation instant in the same zone.',
    date_fields: Object.fromEntries(lib.KINDS.map(kind => [kind, lib.DATE_FIELD[kind][0] + '[].' + lib.DATE_FIELD[kind][1]])),
    exclusions: ['caregivers: ' + seeds.reduce((n, s) => n + s.undated_caregivers, 0) + ' roster records carry no creation time and are not counted',
      'history entries, marks and status changes belong to a record already counted'],
    provenance: {synthetic: records.length, real: 0, mixed: 0},
    total_records: records.length,
    total_without_notices: records.filter(r => r.kind !== 'notice').length,
    by_kind: tally(records, 'kind', lib.KINDS),
    by_seed: tally(records, 'seed', slugs),
    distinct_dates: dates.length,
    distinct_visit_dates: visitDates.length,
    earliest: dates[0], latest: dates.at(-1),
    statuses_at_clock: statuses,
    months: perMonth,
    gaps: {
      minimum_visits_per_month: lib.MIN_VISITS_PER_MONTH,
      minimum_visits_per_month_source: 'the author\'s reply on the proposal PR (item 1): every month has at least 40 visits',
      fewest_visits_in_a_month: fewest('visits'),
      fewest_records_in_a_month: fewest('total'),
      months_below_minimum: perMonth.filter(m => m.visits < lib.MIN_VISITS_PER_MONTH).map(m => m.month),
      months_without_records: perMonth.filter(m => m.total === 0).map(m => m.month),
      months_without_a_kind: Object.fromEntries(lib.KINDS.map(kind => [kind, perMonth.filter(m => m.by_kind[kind] === 0).map(m => m.month)])),
      months_without_visits_in_a_seed: Object.fromEntries(slugs.map(slug => [slug, perMonth.filter(m => m.visits_by_seed[slug] === 0).map(m => m.month)])),
      days_in_window: daysInWindow,
      days_without_records: daysInWindow - dates.length,
      days_without_visits: daysInWindow - visitDates.length,
      longest_run_without_records: longestGap(dates),
      longest_run_without_visits: longestGap(visitDates)
    },
    problems,
    seeds
  };
}

function markdown(report) {
  const slugs = report.seeds.map(s => s.slug), kinds = lib.KINDS, row = cells => '| ' + cells.join(' | ') + ' |';
  const table = (head, rows) => [row(head), row(head.map((_, i) => (i ? '---:' : '---'))), ...rows.map(row)].join('\n');
  const left = text => text.replace(/^\|( ---:? \|)+$/m, line => line.replace(/---:/g, '---'));
  const seedData = Object.fromEntries(slugs.map(slug => [slug, JSON.parse(fs.readFileSync(path.join(lib.DATASET_DIR, slug, 'seed.json'), 'utf8'))]));
  const cell = text => String(text).replace(/\|/g, '/').replace(/\s+/g, ' ');
  const money = cents => '$' + (cents / 100).toFixed(2);
  const now = report.state_as_of;
  // Representative content: one record of each kind, each from a different seed (the middle record of that kind),
  // then the first notice of each of the nine types, again from different seeds.
  const describe = {
    visit: (seed, r) => time.localTime(seed.agency.time_zone, r.start) + '-' + time.clock(seed.agency.time_zone, r.end) + ' (' + seed.agency.time_zone + ') with ' +
      (r.caregiver_id ? seed.caregivers.find(c => c.id === r.caregiver_id).name : 'no caregiver') + '; reads ' + rules.statusOf(seed, 'visit', r, now) +
      (r.late ? ', late cancellation fee ' + money(r.fee_cents) : '') + '; history: ' + r.history.map(h => h.action).join(' > '),
    change_request: (seed, r) => r.kind + (r.visit_id ? ' of ' + r.visit_id : '') + ' to ' + time.localTime(seed.agency.time_zone, r.start) + '-' + time.clock(seed.agency.time_zone, r.end) +
      '; reads ' + rules.statusOf(seed, 'change', r, now) + (r.agreed_minutes ? '; agreed private pay ' + r.agreed_minutes + ' min' : '') + '; note: ' + r.note,
    offer: (seed, r) => seed.caregivers.find(c => c.id === r.caregiver_id).name + ' (mark ' + seed.caregivers.find(c => c.id === r.caregiver_id).mark + ') for ' + r.visit_id +
      ', answer by ' + r.respond_by + '; reads ' + rules.statusOf(seed, 'offer', r, now),
    time_record: (seed, r) => 'Visit ' + r.visit_id + ': ' + time.clock(seed.agency.time_zone, r.check_in) + '-' + time.clock(seed.agency.time_zone, r.check_out) + ', ' + r.recorded_minutes +
      ' min recorded, billed ' + r.billed_minutes + '; reads ' + rules.statusOf(seed, 'record', r, now),
    dispute: (seed, r) => 'Record ' + r.record_id + ', claimed billed ' + r.claimed_billed_minutes + ' min of ' + r.billed_minutes_before + '; ' + r.status +
      (r.billed_minutes_after !== null ? ', billed after ' + r.billed_minutes_after : '') + '; reason: ' + r.reason,
    authorization: (seed, r) => (r.weekly_minutes / 60) + ' hours a week from ' + r.from + (r.until ? ' until ' + r.until : '') + ' (' + seed.authorization.payer + ')',
    family_member: (seed, r) => r.name + ' (' + r.relationship + ', ' + r.role + '); access: ' + Object.keys(r.access).filter(k => r.access[k]).join(', '),
    care_plan_request: (seed, r) => r.description + '; reads ' + rules.statusOf(seed, 'plan_change', r, now) + (r.reason ? '; agency: ' + r.reason : ''),
    care_note: (seed, r) => (r.shared ? 'shared with the family' : 'kept for the office') + '; ' + r.text + (r.attachments.length ? '; photo: ' + r.attachments.map(a => a.title + ' (' + a.filename + ')').join(', ') : ''),
    document: (seed, r) => r.category + ': ' + r.title + ' (' + r.filename + ', ' + r.size_bytes + ' bytes)',
    message: (seed, r) => (r.sender === 'family' ? seed.family.find(m => m.id === r.member_id).name + ' to ' : 'from ') + seed.agency.staff.find(x => x.id === r.staff_id).name + ': ' + r.text,
    notice: (seed, r) => r.title + '. ' + r.text
  };
  const sample = kinds.map((kind, i) => {
    // The next seed in turn that holds a record of this kind (a scheduler's seed has no dispute).
    const slug = slugs.map((_, k) => slugs[(i + k) % slugs.length]).find(s => lib.collection(seedData[s], kind).length);
    const seed = seedData[slug], list = lib.collection(seed, kind), record = list[Math.floor(list.length / 2)];
    return [kind, slug, '`' + record.id + '`', lib.DATE_FIELD[kind][2](record), cell(describe[kind](seed, record))];
  });
  const noticeTypes = [...new Set(slugs.flatMap(slug => seedData[slug].notices.map(n => n.type)))].sort();
  const noticeSample = noticeTypes.map((type, i) => {
    const slug = slugs[(i + 1) % slugs.length], notice = seedData[slug].notices.find(n => n.type === type) || seedData[slugs[0]].notices.find(n => n.type === type);
    return [type, slug, notice.at, cell(notice.title), cell(notice.text)];
  });
  const statusRows = [];
  for (const [kind] of STATUS_KINDS) for (const status of Object.keys(report.statuses_at_clock[kind])) {
    statusRows.push([kind, status + (rules.DERIVED[kind].includes(status) ? ' (derived)' : ''), report.statuses_at_clock[kind][status], ...report.seeds.map(s => s.statuses_at_clock[kind][status])]);
  }
  const W = s => s.weeks_summary, days = n => n + (n === 1 ? ' day' : ' days');
  return [
    '# Porchlight evaluation dataset: coverage report',
    '',
    'Generated by `node scripts/dataset-report.cjs --write` from the seed files in this directory. Do not edit by hand; `npm run dataset:report:check` recomputes it.',
    '',
    '- Scope: ' + report.scope + '.',
    '- Dataset `' + report.dataset_id + '` ' + report.version + ', written by `' + report.generator.tool + '` ' + report.generator.tool_version + ' with seed ' + report.generator.seed + '.',
    '- Window: ' + report.window.from + ' through ' + report.window.to + ', inclusive. Every seed is the account as it stands at its clock, ' + report.state_as_of + ' (Monday of the last week); nothing in a seed happened later. Visits of the last four days are still scheduled.',
    '- Counting rule: ' + report.counting_rule + ' The counting zone is fixed; ' + (z => z.length + ' seed' + (z.length === 1 ? '' : 's') + ' (' + z.map(s => s.slug).join(', ') + ') work in ' + [...new Set(z.map(s => s.agency_time_zone))].join(', '))(report.seeds.filter(s => s.agency_time_zone !== report.counting_zone)) + ', and the generator asserts that every counted instant of those seeds falls on the same date in both zones.',
    '- Provenance: ' + report.provenance.synthetic + ' synthetic records, ' + report.provenance.real + ' real, ' + report.provenance.mixed + ' mixed. No records were collected; the photos attached to notes are reused CC0 photographs (`datasets/photos/index.json`).',
    '- Not counted: ' + report.exclusions.join('; ') + '.',
    '- Statuses below are read at the seed clock with `rules.statusOf`; weekly totals with `rules.weekTotals` (both in `src/rules.cjs`).',
    '',
    '## Totals',
    '',
    '- Records counted: **' + report.total_records + '**; without notices: **' + report.total_without_notices + '**.',
    '- Visits: **' + report.by_kind.visit + '**.',
    '- Distinct calendar dates with a record: **' + report.distinct_dates + '** of ' + report.gaps.days_in_window + ' days in the window; with a visit: **' + report.distinct_visit_dates + '**.',
    '- Earliest date: ' + report.earliest + '; latest date: ' + report.latest + '.',
    '',
    table(['Kind', 'Records', 'Date field'], kinds.map(kind => [kind, report.by_kind[kind], '`' + report.date_fields[kind] + '`'])),
    '',
    '## Seeds',
    '',
    left(table(['Seed', 'Family member (role)', 'Client', 'Agency (zone)', 'Payer', 'Policy'], report.seeds.map(s => [s.slug, s.family_member + ' (' + s.relationship + ', ' + s.role + ')', s.client,
      s.agency + ' (' + s.agency_time_zone + ')', s.payer, s.policy.notice_hours + ' h notice, ' + s.policy.minimum_visit_minutes + ' min minimum, ' + money(s.policy.hourly_rate_cents) + '/h, ' +
      s.policy.dispute_days + ' dispute days, check-in up to ' + s.policy.check_in_early_minutes + ' min early']))),
    '',
    table(['Seed', 'Records', ...kinds, 'Distinct dates', 'Earliest', 'Latest', 'Undated caregivers'],
      report.seeds.map(s => [s.slug, s.dated_records, ...kinds.map(k => s.by_kind[k]), s.distinct_dates, s.earliest, s.latest, s.undated_caregivers])),
    '',
    table(['Seed file', 'SHA-256'], report.seeds.map(s => ['`' + s.file + '`', '`' + s.sha256 + '`'])),
    '',
    'Authorization periods (each change is a `porchlight.authorization.updated` event, except the first period):',
    '',
    left(table(['Seed', 'Period', 'Weekly hours', 'From', 'Until', 'Issued'], report.seeds.flatMap(s => s.authorization_periods.map(p => [s.slug, p.id, p.weekly_hours, p.from, p.until || '', p.created_at])))),
    '',
    '## What each household holds',
    '',
    'The reviewer\'s targets (PR #224, 12-23): 2-4 family members with their own access; a care log for every completed visit; notes shared on about a third of visits, some with photos; 10-20 documents; 5-10 requests a year (new services and care plan changes), approved, declined and in review; notices including email.',
    '',
    left(table(['Seed', 'Family members (access)', 'Completed visits / with care log', 'Shared notes (share, with photo)', 'Office notes', 'Documents', 'Requests 2025 / 2026 (new services + care plan)', 'New services by status', 'Messages family / agency'],
      report.seeds.map(s => [s.slug, s.family.map(m => m.name + ' (' + m.relationship + ': ' + m.access.length + ' of 9)').join('; '),
        s.care_log.completed_visits + ' / ' + s.care_log.with_care_log, s.care_log.shared_notes + ' (' + s.care_log.shared_note_share + '%, ' + s.care_log.shared_with_photo + ')', s.care_log.office_notes,
        Object.values(s.documents_by_category).reduce((a, b) => a + b, 0), ['2025', '2026'].map(y => (s.requests_by_year[y].new_services + s.requests_by_year[y].care_plan_changes) + ' (' + s.requests_by_year[y].new_services + ' + ' + s.requests_by_year[y].care_plan_changes + ')').join(' / '),
        Object.entries(s.new_service_requests_by_status).map(([k, n]) => k + ' ' + n).join(', '), s.messages.from_family + ' / ' + s.messages.from_agency]))),
    '',
    left(table(['Seed', 'Repeating services (visits in them)', 'Visits with a shift name', 'Visits at another address', 'Messages with a file', 'Messages with a reaction', 'Unread by the signed-in member'],
      report.seeds.map(s => [s.slug, s.services.series + ' (' + s.services.repeating_visits + ')', s.services.with_shift_name, s.services.at_another_address, s.messages.with_file, s.messages.with_reaction, s.messages.unread_by_member]))),
    '',
    'Every notice is recorded for the portal\'s bell and sent by e-mail to the signed-in family member (`porchlight.outbound`, CloudEvents in the Mail wire format), except a notice about a care note or a document that the member\'s access hides. Notices by type:',
    '',
    table(['Seed', ...[...new Set(report.seeds.flatMap(s => Object.keys(s.notices_by_type)))].sort()], report.seeds.map(s => [s.slug, ...[...new Set(report.seeds.flatMap(x => Object.keys(x.notices_by_type)))].sort().map(t => s.notices_by_type[t] || 0)])),
    '',
    '## Visits per month',
    '',
    table(['Month', 'Visits', ...slugs], report.months.map(m => [m.month, m.visits, ...slugs.map(s => m.visits_by_seed[s])])),
    '',
    '## Records per month, by kind',
    '',
    table(['Month', 'Total', 'Without notices', ...kinds, 'Distinct dates'], report.months.map(m => [m.month, m.total, m.total_without_notices, ...kinds.map(k => m.by_kind[k]), m.distinct_dates])),
    '',
    '## Records per month, by seed',
    '',
    table(['Month', 'Total', ...slugs], report.months.map(m => [m.month, m.total, ...slugs.map(s => m.by_seed[s])])),
    '',
    '## Statuses at the seed clock',
    '',
    table(['Kind', 'Status', 'All', ...slugs], statusRows),
    '',
    (z => 'Disputes are opened by the account owner, and a scheduler cannot dispute; the owner of `' + z.map(s => s.slug).join('`, `') + '` is a scheduler, so ' + (z.length === 1 ? 'that seed has' : 'those seeds have') +
      ' no dispute. A scheduler can neither agree to private pay nor cancel late, so in ' + (z.length === 1 ? 'that seed' : 'those seeds') +
      ' the private pay was agreed, and the late cancellations made, by a family member who is a representative' +
      ((n => n.length ? ' (' + n.map(s => '`' + s.slug + '`').join(', ') + ' ' + (n.length === 1 ? 'has' : 'have') + ' no late cancellation)' : '')(z.filter(s => !s.late_cancellations))) + '.')(report.seeds.filter(s => s.role === 'scheduler')),
    '',
    '## Weeks, hours and fees',
    '',
    table(['Seed', 'Weeks', 'Fewest / most visits in a full week', 'Weeks above authorization', 'with private pay agreed', 'with private pay not agreed', 'Private pay minutes (agreed / not)', 'Late cancellations (fees)', 'Family / agency cancellations', 'Shortened', 'Retimed', 'Added by agency / on request', 'Requests: move / extend / add', 'Actions with agreed private pay'],
      report.seeds.map(s => [s.slug, W(s).weeks, W(s).fewest_visits_in_a_week + ' / ' + W(s).most_visits_in_a_week, W(s).weeks_above_authorization, W(s).weeks_with_private_pay_agreed, W(s).weeks_with_private_pay_not_agreed,
        W(s).private_pay_minutes + ' (' + W(s).private_pay_agreed_minutes + ' / ' + W(s).private_pay_not_agreed_minutes + ')', s.late_cancellations + ' (' + money(s.late_cancellation_fees_cents) + ')',
        s.family_cancellations + ' / ' + s.agency_cancellations, s.shortened_visits, s.retimed_visits, s.visits_added_by_the_agency + ' / ' + s.visits_added_on_request,
        s.change_requests_by_kind.move + ' / ' + s.change_requests_by_kind.extend + ' / ' + s.change_requests_by_kind.add, s.requests_and_acceptances_with_agreed_private_pay])),
    '',
    'Every week from ' + FIRST_MONDAY + ' through ' + LAST_MONDAY + ' is listed with its totals in `coverage.json` (`seeds[].weeks`), as `rules.weekTotals` gives them at the seed clock; the first and last weeks are partial (the window starts on a Wednesday and ends on a Thursday). `tests/dataset.test.cjs` compares each with `porchlight.week.get`.',
    '',
    '## Gaps',
    '',
    '- Fewest visits in a month: ' + report.gaps.fewest_visits_in_a_month + ' (target at least ' + report.gaps.minimum_visits_per_month + '; source: ' + report.gaps.minimum_visits_per_month_source + ').',
    '- Months below the target: ' + (report.gaps.months_below_minimum.join(', ') || 'none') + '. Months without visits in a seed: ' +
      (Object.entries(report.gaps.months_without_visits_in_a_seed).filter(([, list]) => list.length).map(([slug, list]) => slug + ' ' + list.join(', ')).join('; ') || 'none') + '.',
    '- Fewest records in a month: ' + report.gaps.fewest_records_in_a_month + '. Months without records: ' + (report.gaps.months_without_records.join(', ') || 'none') + '.',
    ...kinds.map(kind => '- Months in which no ' + kind + ' record was created: ' + (report.gaps.months_without_a_kind[kind].join(', ') || 'none') + '.'),
    '- Days without any record: ' + report.gaps.days_without_records + ' of ' + report.gaps.days_in_window + '; longest run ' + days(report.gaps.longest_run_without_records.days) +
      (report.gaps.longest_run_without_records.days ? ' (' + report.gaps.longest_run_without_records.from + ' to ' + report.gaps.longest_run_without_records.to + ')' : '') + '.',
    '- Days without a visit: ' + report.gaps.days_without_visits + '; longest run ' + days(report.gaps.longest_run_without_visits.days) +
      (report.gaps.longest_run_without_visits.days ? ' (' + report.gaps.longest_run_without_visits.from + ' to ' + report.gaps.longest_run_without_visits.to + ')' : '') + '.',
    '- Change requests, offers and disputes are spread over the window but are not in every month (see the table by kind); authorization periods are issued 2.5 to 12 months apart.',
    '',
    '## Problems',
    '',
    report.problems.length ? report.problems.map(p => '- ' + p).join('\n') : 'None: every dated record has a readable date inside the window, and every seed file matches its hash in `manifest.json`.',
    '',
    '## Representative content',
    '',
    'One record of each kind, the seeds taken in turn (the middle record of that kind in the seed):',
    '',
    left(table(['Kind', 'Seed', 'ID', 'Dated', 'Content'], sample)),
    '',
    'The first notice of each type, as stored:',
    '',
    left(table(['Notice type', 'Seed', 'At', 'Title', 'Text'], noticeSample)),
    ''
  ].join('\n');
}

const report = compute(), json = JSON.stringify(report, null, 2) + '\n', md = markdown(report);
const targets = [[path.join(lib.DATASET_DIR, 'coverage.json'), json], [path.join(lib.DATASET_DIR, 'coverage.md'), md]];
const line = report.total_records + ' records, ' + report.by_kind.visit + ' visits, ' + report.distinct_dates + ' distinct dates, fewest visits in a month ' + report.gaps.fewest_visits_in_a_month;
if (process.argv.includes('--write')) {
  for (const [file, content] of targets) fs.writeFileSync(file, content);
  console.log('Wrote datasets/evaluation/coverage.json and coverage.md: ' + line + '.');
} else if (process.argv.includes('--check')) {
  const stale = targets.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content).map(([file]) => path.basename(file));
  if (stale.length) { console.error('Coverage report is stale: ' + stale.join(', ') + '. Run npm run dataset:report.'); process.exitCode = 1; }
  else console.log('Coverage report matches the seed files: ' + line + '.');
} else process.stdout.write(process.argv.includes('--json') ? json : md);
if (report.problems.length || report.gaps.months_below_minimum.length) process.exitCode = 1;
