#!/usr/bin/env node
'use strict';
// Realism measurements over the four delivered seeds: what a reviewer counts
// when looking for a generator pattern. For each account and for all four
// together: tolls by weekday and by hour, monthly volume, repeated values
// (amounts, clock times, gaps between reads, the clock time of the first read
// of a day), repeated text, and the account skeleton (how many vehicles,
// cards, notices in each state and so on). It also compares the tolls with
// the real crossings in fixtures/real/mta-crossings.json: the hour profile of
// weekend tolls against the real weekend profile at the ten MTA plazas, and
// the monthly toll volume against the real monthly car crossings.
// All times are authority time (US Eastern), read from the stored offsets.
//
//   node scripts/realism-report.cjs              writes evidence/realism.json and evidence/realism.md
//   node scripts/realism-report.cjs --check      compares them with a fresh run
//   node scripts/realism-report.cjs --baseline   also writes evidence/realism-baseline.json from the
//                                                 seeds as they are now (the "before" column)
const fs = require('node:fs');
const path = require('node:path');
const C = require('../src/clock.cjs');

const root = path.resolve(__dirname, '..');
const OUT_JSON = 'evidence/realism.json', OUT_MD = 'evidence/realism.md', BASELINE = 'evidence/realism-baseline.json';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const local = at => C.stamp(C.ms(at));
const dateOf = at => local(at).slice(0, 10);
const hourOf = at => Number(local(at).slice(11, 13));
// Monday 0 to Sunday 6.
const dayOf = date => (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
const tally = list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; };
const top = list => { let best = [null, 0]; for (const e of tally(list)) if (e[1] > best[1]) best = e; return best; };
const pct = (n, of) => of ? Math.round(1000 * n / of) / 10 : 0;
const round = (x, k = 3) => Math.round(x * 10 ** k) / 10 ** k;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const cv = xs => { const m = mean(xs); return m ? Math.sqrt(mean(xs.map(x => (x - m) ** 2))) / m : 0; };
function pearson(xs, ys) {
  const mx = mean(xs), my = mean(ys);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < xs.length; i++) { a += (xs[i] - mx) * (ys[i] - my); b += (xs[i] - mx) ** 2; c += (ys[i] - my) ** 2; }
  return b && c ? a / Math.sqrt(b * c) : 0;
}
const months = () => { const out = []; for (let m = '2025-01'; m <= '2026-12'; m = C.nextMonth(m)) out.push(m); return out; };

// The real crossings, all ten MTA plazas together.
function anchorProfile() {
  const a = read('fixtures/real/mta-crossings.json'), sum = xs => xs.reduce((s, x) => s + x, 0);
  const byMonth = new Map();
  for (const d of a.daily) { const m = d.date.slice(0, 7), x = byMonth.get(m) || {days: 0, cars: 0}; x.days++; x.cars += sum(d.ezpass) + sum(d.tolls_by_mail); byMonth.set(m, x); }
  const weekendByMonth = new Map();
  for (const d of a.daily) if (dayOf(d.date) >= 5) { const m = d.date.slice(0, 7), x = weekendByMonth.get(m) || {days: 0, cars: 0}; x.days++; x.cars += sum(d.ezpass) + sum(d.tolls_by_mail); weekendByMonth.set(m, x); }
  const weekendHours = Array(24).fill(0), weekdayHours = Array(24).fill(0);
  // weekday 0 is Sunday in the extract.
  for (const h of a.hourly) h.cars.forEach((n, i) => { ((h.weekday === 0 || h.weekday === 6) ? weekendHours : weekdayHours)[i] += n; });
  return {monthlyDailyAverage: Object.fromEntries([...byMonth].map(([m, x]) => [m, x.cars / x.days])),
    weekendDailyAverage: Object.fromEntries([...weekendByMonth].map(([m, x]) => [m, x.cars / x.days])), weekendHours, weekdayHours};
}

function account(entry) {
  const data = read(entry.seed), clock = read(entry.clock).initial_time;
  const tolls = data.tolls, n = tolls.length, at = tolls.map(t => t.at).sort();
  const dates = at.map(dateOf), weekdays = tally(dates.map(dayOf)), hours = tally(at.map(hourOf));
  const monthly = months().map(m => tolls.filter(t => dateOf(t.at).startsWith(m)).length);
  // Months the account was open for the whole month.
  const full = months().filter(m => m > data.opened_on.slice(0, 7) && m < dateOf(clock).slice(0, 7));
  const fullCounts = full.map(m => monthly[months().indexOf(m)]);
  const clocks = at.map(x => local(x).slice(11, 19));
  const repeatedClock = [...tally(clocks).values()].filter(c => c > 1).reduce((s, c) => s + c, 0);
  // Gaps between consecutive reads under 24 hours, in whole minutes.
  const gaps = [];
  for (let i = 1; i < at.length; i++) { const g = Math.round((C.ms(at[i]) - C.ms(at[i - 1])) / 60000); if (g < 1440) gaps.push(g); }
  const [gap, gapCount] = top(gaps);
  // The first read of each day: how often it falls on the same hour and minute as the day before with tolls.
  const firsts = [...new Map(at.map(x => [dateOf(x), local(x).slice(11, 16)])).values()];
  let sameAsBefore = 0;
  for (let i = 1; i < firsts.length; i++) if (firsts[i] === firsts[i - 1]) sameAsBefore++;
  const [amount, amountCount] = top(tolls.map(t => t.amount_cents));
  const [plaza, plazaCount] = top(tolls.map(t => t.plaza_id));
  const state = s => data.notices.filter(x => x.state === s).length;
  const kinds = tally(data.receipts.map(r => r.kind));
  return {
    seed_id: entry.seed_id, tolls: n,
    weekday_share: Object.fromEntries(DAYS.map((d, i) => [d, pct(weekdays.get(i) || 0, n)])),
    hour_share: Array.from({length: 24}, (_, h) => pct(hours.get(h) || 0, n)),
    busiest_hour: {hour: top(at.map(hourOf))[0], share: pct(top(at.map(hourOf))[1], n)},
    evening_share_16_19: pct(at.filter(x => hourOf(x) >= 16 && hourOf(x) <= 19).length, n),
    monthly_tolls: Object.fromEntries(months().map((m, i) => [m, monthly[i]])),
    full_months: full.length, monthly_min: Math.min(...fullCounts), monthly_max: Math.max(...fullCounts), monthly_cv: round(cv(fullCounts)),
    top_amount: {cents: amount, share: pct(amountCount, n)}, distinct_amounts: new Set(tolls.map(t => t.amount_cents)).size,
    top_plaza: {plaza, share: pct(plazaCount, n)},
    reads_on_second_zero: pct(clocks.filter(c => c.endsWith(':00')).length, n),
    tolls_sharing_a_clock_time: repeatedClock, distinct_clock_times: new Set(clocks).size,
    commonest_gap_minutes: {minutes: gap, share_of_gaps: pct(gapCount, gaps.length)},
    first_read_same_minute_as_previous_day: {days: sameAsBefore, of: firsts.length - 1},
    skeleton: {vehicles: data.vehicles.length, temporary_vehicles: data.vehicles.filter(v => v.temporary).length, cards: data.cards.length,
      transponders: data.transponders.length, notices: data.notices.length, issued: state('issued'), escalated: state('escalated'),
      disputed: state('disputed'), collections: state('collections'), paid: state('paid'), dismissed: state('dismissed'),
      disputes: data.disputes.length, statements: data.statements.length, topups: kinds.get('topup') || 0, replenishments: kinds.get('replenish') || 0,
      payments: kinds.get('notice_payment') || 0, status: data.suspended_at ? 'suspended' : 'not suspended'},
    texts: [...data.vehicles.map(v => v.label), ...data.disputes.map(d => d.explanation).filter(Boolean)],
    weekendHours: Array.from({length: 24}, (_, h) => tolls.filter(t => dayOf(dateOf(t.at)) >= 5 && hourOf(t.at) === h).length),
  };
}

function report() {
  const index = read('fixtures/seeds/index.json').seeds, real = anchorProfile();
  const accounts = index.map(account);
  const all = accounts.reduce((n, a) => n + a.tolls, 0);
  const sumShare = key => Object.fromEntries(DAYS.map(d => [d, round(accounts.reduce((s, a) => s + a.weekday_share[d] * a.tolls, 0) / all, 1)]));
  const hourShare = Array.from({length: 24}, (_, h) => round(accounts.reduce((s, a) => s + a.hour_share[h] * a.tolls, 0) / all, 1));
  const texts = accounts.flatMap(a => a.texts), repeatedTexts = [...tally(texts)].filter(([, c]) => c > 1).map(([t, c]) => ({text: t, count: c}));
  const skeletons = accounts.map(a => JSON.stringify(a.skeleton));
  const weekendHours = Array.from({length: 24}, (_, h) => accounts.reduce((s, a) => s + a.weekendHours[h], 0));
  const realMonths = months().filter(m => real.monthlyDailyAverage[m] && m >= '2025-06' && m <= '2026-11');
  const tollsIn = m => accounts.reduce((s, a) => s + a.monthly_tolls[m], 0);
  // Tolls labelled mixed (pleasure trips shaped by the real crossings), month by month, against the real weekend traffic.
  const labels = fs.existsSync(path.join(root, 'fixtures/seeds/provenance.json')) ? read('fixtures/seeds/provenance.json') : null;
  let mixedVsReal = null;
  if (labels) {
    const perMonth = new Map();
    for (const e of index) {
      const ids = new Set(labels.seeds.find(x => x.seed_id === e.seed_id).mixed_tolls), data = read(e.seed);
      for (const t of data.tolls) if (ids.has(t.id)) { const m = dateOf(t.at).slice(0, 7); perMonth.set(m, (perMonth.get(m) || 0) + 1); }
    }
    mixedVsReal = {tolls: [...perMonth.values()].reduce((a, b) => a + b, 0), r: round(pearson(realMonths.map(m => perMonth.get(m) || 0), realMonths.map(m => real.weekendDailyAverage[m])))};
  }
  return {
    report: 'Crossway realism measurements', time_zone: 'America/New_York',
    method: 'node apps/crossway/scripts/realism-report.cjs over the committed seed files listed in fixtures/seeds/index.json; real crossings: fixtures/real/mta-crossings.json',
    all: {tolls: all, weekday_share: sumShare(), hour_share: hourShare,
      repeated_texts: repeatedTexts, distinct_skeletons: new Set(skeletons).size,
      weekend_hour_profile_vs_real: round(pearson(weekendHours, real.weekendHours)),
      monthly_volume_vs_real: {months: `${realMonths[0]} to ${realMonths.at(-1)}`, r: round(pearson(realMonths.map(tollsIn), realMonths.map(m => real.monthlyDailyAverage[m])))},
      mixed_tolls_by_month_vs_real_weekend_traffic: mixedVsReal},
    accounts: accounts.map(({texts, weekendHours, ...a}) => a),
  };
}

function headline(r) {
  const a = Object.fromEntries(r.accounts.map(x => [x.seed_id, x]));
  const rows = [['Tolls, all accounts', r.all.tolls], ['Weekend hour profile against the real weekend profile (Pearson r)', r.all.weekend_hour_profile_vs_real],
    [`Monthly toll volume against real monthly car crossings, ${r.all.monthly_volume_vs_real.months} (Pearson r)`, r.all.monthly_volume_vs_real.r],
    ['Accounts with a distinct skeleton (of 4)', r.all.distinct_skeletons], ['Vehicle descriptions or dispute explanations used more than once', r.all.repeated_texts.length],
    ['Saturday and Sunday share of tolls, all accounts (%)', round(r.all.weekday_share.Sat + r.all.weekday_share.Sun, 1)]];
  for (const id of Object.keys(a)) {
    const x = a[id];
    rows.push([`${id}: tolls`, x.tolls], [`${id}: busiest hour, share (%)`, `${x.busiest_hour.hour}:00, ${x.busiest_hour.share}`],
      [`${id}: monthly tolls over full months, min to max (CV)`, `${x.monthly_min} to ${x.monthly_max} (${x.monthly_cv})`],
      [`${id}: commonest amount share (%), distinct amounts`, `${x.top_amount.share}, ${x.distinct_amounts}`],
      [`${id}: tolls sharing a clock time to the second`, x.tolls_sharing_a_clock_time],
      [`${id}: commonest gap between reads, share of gaps`, `${x.commonest_gap_minutes.minutes} min, ${x.commonest_gap_minutes.share_of_gaps}%`],
      [`${id}: first read at the same minute as the day before`, `${x.first_read_same_minute_as_previous_day.days} of ${x.first_read_same_minute_as_previous_day.of} days`]);
  }
  return rows;
}

function markdown(r, before) {
  const L = [], row = cells => L.push('| ' + cells.join(' | ') + ' |');
  L.push('# Crossway realism measurements', '');
  L.push('Generated by `node apps/crossway/scripts/realism-report.cjs` from the committed seed files; `--check` compares this file with a fresh run and `tests/realism.test.cjs` runs that comparison in `npm test`. Times are US Eastern. The real crossings are `fixtures/real/mta-crossings.json` (see `fixtures/real/sources.json`).', '');
  if (before) L.push(`**Before** is the same measurement over the seeds at commit \`${before.commit}\`, the seeds of round 7, before the real catalogue and the per-plaza crossings drove the generator, measured against the same real crossings (\`evidence/realism-baseline.json\`). **After** is the seeds as committed now.`, '');
  L.push('## Headline numbers', '');
  const after = headline(r), prior = before ? new Map(headline(before.report).map(([k, v]) => [k, v])) : null;
  row(before ? ['Measure', 'Before', 'After'] : ['Measure', 'Value']); row(before ? ['---', '---:', '---:'] : ['---', '---:']);
  for (const [k, v] of after) row(before ? [k, String(prior.has(k) ? prior.get(k) : 'n/a'), String(v)] : [k, String(v)]);
  L.push('', '## Tolls by weekday (% of each account\'s tolls)', '');
  row(['Account', ...DAYS]); row(['---', ...DAYS.map(() => '---:')]);
  for (const a of r.accounts) row([a.seed_id, ...DAYS.map(d => String(a.weekday_share[d]))]);
  row(['all', ...DAYS.map(d => String(r.all.weekday_share[d]))]);
  L.push('', '## Tolls by hour (% of each account\'s tolls)', '');
  const H = Array.from({length: 24}, (_, h) => String(h));
  row(['Account', ...H]); row(['---', ...H.map(() => '---:')]);
  for (const a of r.accounts) row([a.seed_id, ...a.hour_share.map(String)]);
  row(['all', ...r.all.hour_share.map(String)]);
  L.push('', '## Tolls by month', '');
  row(['Month', ...r.accounts.map(a => a.seed_id), 'All']); row(['---', ...r.accounts.map(() => '---:'), '---:']);
  for (const m of months()) row([m, ...r.accounts.map(a => String(a.monthly_tolls[m])), String(r.accounts.reduce((s, a) => s + a.monthly_tolls[m], 0))]);
  L.push('', '## Account skeletons', '');
  const keys = Object.keys(r.accounts[0].skeleton);
  row(['Account', ...keys]); row(['---', ...keys.map(() => '---:')]);
  for (const a of r.accounts) row([a.seed_id, ...keys.map(k => String(a.skeleton[k]))]);
  L.push('', `Vehicle descriptions and dispute explanations used more than once, in any account: ${r.all.repeated_texts.length ? r.all.repeated_texts.map(t => `"${t.text}" (${t.count})`).join(', ') : 'none'}.${r.all.repeated_texts.some(t => t.text === 'Rental: 2025 Toyota Camry (Harborline)') ? ' The Camry is one rental plate on Theo\'s account with two possession intervals (2025 and December 2026), listed once for each rental.' : ''}`, '');
  return L.join('\n') + '\n';
}

module.exports = {report, markdown};

if (require.main === module) {
  const r = report(), before = fs.existsSync(path.join(root, BASELINE)) ? read(BASELINE) : null;
  if (process.argv.includes('--baseline')) {
    const commit = require('node:child_process').execSync('git rev-parse --short HEAD', {cwd: root}).toString().trim();
    fs.writeFileSync(path.join(root, BASELINE), JSON.stringify({commit, report: r}, null, 2) + '\n');
    console.log(`Wrote ${BASELINE} at ${commit}.`);
  } else {
    const json = JSON.stringify(r, null, 2) + '\n', md = markdown(r, before);
    if (process.argv.includes('--check')) {
      for (const [file, text] of [[OUT_JSON, json], [OUT_MD, md]]) {
        if (!fs.existsSync(path.join(root, file)) || fs.readFileSync(path.join(root, file), 'utf8') !== text) throw Error(`${file} differs from a fresh run; run node scripts/realism-report.cjs`);
        console.log(`${file} matches a fresh run.`);
      }
    } else {
      fs.writeFileSync(path.join(root, OUT_JSON), json);
      fs.writeFileSync(path.join(root, OUT_MD), md);
      console.log(`Wrote ${OUT_JSON} and ${OUT_MD}.`);
    }
  }
}
