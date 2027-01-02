#!/usr/bin/env node
'use strict';
// Compares the distribution of the evaluation dataset with published figures on home care: reads the seed files, writes
// evidence/data/distribution.json (every number), distribution.md (the tables and the reasons) and distribution.svg (the
// chart). Nothing here reads the generator's settings: each number is counted from the seeds.
//
//   node scripts/dataset-distribution.cjs            write the three files
//   node scripts/dataset-distribution.cjs --check    recompute and compare, write nothing
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./dataset-lib.cjs');
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');

const OUT = path.join(lib.ROOT, 'evidence/data');
const HOUR = 3600000, DAY = 24 * HOUR;
const sum = list => list.reduce((a, b) => a + b, 0), mean = list => sum(list) / list.length;
const sd = list => Math.sqrt(mean(list.map(x => (x - mean(list)) ** 2)));
const median = list => { const s = [...list].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const round = (x, digits = 1) => Number(x.toFixed(digits));
const tally = (list, keys) => Object.fromEntries(keys.map(k => [k, list.filter(x => x === k).length]));

// ---- Published figures -------------------------------------------------------------------------------------------------
// Each was read on the page named, in January 2027. `note` says how far the source is from a US home-care agency's families.
const SOURCES = {
  virginia: {title: 'Glass et al., "Medicaid Waiver Personal Care Services: Results of a Statewide Survey", Health Care Financing Review 30(2), 2008–09 (Virginia, 819 clients, 2003)', url: 'https://www.cms.gov/files/document/hcfr-30-02-053pdf',
    note: 'Medicaid clients who qualify for a nursing facility, so heavier care than an agency\'s average client; a third are under 65.'},
  ontario_visits: {title: 'King et al., Health Services Insights, 2023 (an agency in the Toronto area, 14,735 clients; the share is for the weeks before the pandemic)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10644723/', note: 'Canada, publicly funded personal support; visits are short.'},
  ontario_team: {title: 'McKay et al., "Who\'s Coming Through the Door? Quantifying Care Continuity of Personal Support Services in Home Care", Healthcare Policy 21(4), 2026 (an agency in the Toronto area, 9,003 clients, 1.1 million visits, July 2023 to June 2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13602456/', note: 'Canada; 4.8 hours of care a week on average.'},
  california: {title: 'California Legislative Analyst\'s Office, The 2026-27 Budget: In-Home Supportive Services', url: 'https://sbud.senate.ca.gov/system/files/2026-05/lao-ihss-analysis-the-2026-27-budget-in-home-supportive-services.pdf', note: 'State Medicaid program; in most cases the recipient hires the caregiver, often a relative, and not an agency.'},
  phi: {title: 'PHI, Can Home Care Companies Manage Overtime Hours?, 2012 (Addus HealthCare; Community Care Systems, Illinois)', url: 'https://www.phinational.org/wp-content/uploads/legacy/clearinghouse/overtime-casestudies-20120209.pdf', note: 'Two home-care companies; about 95% of the Illinois one\'s clients are in the state\'s program for people of 60 and over with low incomes.'},
  pennsylvania: {title: 'PA Health & Wellness (Pennsylvania Medicaid plan), Electronic Visit Verification', url: 'https://www.pahealthwellness.com/providers/resources/electronic-visit-verification--evv-.html', note: 'A target the plan sets its agencies, not a measured rate.'},
  cdc: {title: 'CDC, National Center for Health Statistics, National Health Statistics Reports 208, 2024 (data of 2020)', url: 'https://cdc.gov/nchs/data/nhsr/nhsr208.pdf', note: 'Patients of Medicare home health agencies, after an illness or a hospital stay.'},
  bls: {title: 'Bureau of Labor Statistics, Unpaid Eldercare in the United States, 2023–24, table 7', url: 'https://www.bls.gov/news.release/elcare.t07.htm', note: 'What unpaid family helpers do on a day they help, not paid caregivers.'},
  carescout: {title: 'CareScout, 2025 Cost of Care Survey', url: 'https://investor.genworth.com/news-events/press-releases/detail/1054/carescout-releases-2025-cost-of-care-survey-results', note: 'National median hourly rate of a non-medical caregiver.'}
};

// ---- The dataset -------------------------------------------------------------------------------------------------------
function measure() {
  const clock = lib.manifest().state_as_of, households = [];
  for (const {slug} of lib.manifest().seeds) {
    const seed = JSON.parse(fs.readFileSync(path.join(lib.DATASET_DIR, slug, 'seed.json'), 'utf8')), zone = seed.agency.time_zone;
    const done = seed.visits.filter(v => rules.statusOf(seed, 'visit', v, clock) === 'completed').map(v => {
      const local = time.localTime(zone, Date.parse(v.start)), hours = (Date.parse(v.end) - Date.parse(v.start)) / HOUR;
      return {...v, day: local.slice(0, 10), hour: Number(local.slice(11, 13)), hours, week: time.weekOf(zone, Date.parse(v.start))};
    });
    const weeks = [...new Set(done.map(v => v.week))].sort().slice(1, -1);        // whole weeks: without the first and the last
    const weekly = weeks.map(w => sum(done.filter(v => v.week === w).map(v => v.hours)));
    const days = [...new Set(done.map(v => v.day))], on = weekday => weeks.filter(w => done.some(v => v.week === w && time.weekday(v.day) === weekday)).length / weeks.length;
    // The main caregiver: the most visits in the last eight weeks (of two equal ones, the one who has come longer). Tenure:
    // going back from the clock in steps of four weeks, how long that person has come in every one of them.
    const within = (v, from, to) => { const ago = (Date.parse(clock) - Date.parse(v.start)) / DAY; return ago >= from && ago < to; };
    const tenure = id => { let steps = 0; while (done.some(v => v.caregiver_id === id && within(v, steps * 28, steps * 28 + 28))) steps++; return steps * 28 / 30.44; };
    const recent = new Map(); for (const v of done.filter(v => within(v, 0, 56))) recent.set(v.caregiver_id, (recent.get(v.caregiver_id) || 0) + 1);
    const main = [...recent].sort((x, y) => y[1] - x[1] || tenure(y[0]) - tenure(x[0]))[0][0];
    const months = [...new Set(done.map(v => v.day.slice(0, 7)))].sort(), seenIn = m => new Set(done.filter(v => v.day.startsWith(m)).map(v => v.caregiver_id));
    const team = months.slice(3).map((m, i) => { const now = seenIn(m), before = new Set(months.slice(i, i + 3).flatMap(x => [...seenIn(x)])); return {size: now.size, fresh: [...now].filter(c => !before.has(c)).length}; });
    const tasks = new Set(done.flatMap(v => v.tasks.map(t => t.name))), helps = words => [...tasks].some(t => words.test(t));
    const birth = seed.client.date_of_birth;
    households.push({slug, hours_per_week: mean(weekly), hours_per_visit: mean(done.map(v => v.hours)), visits_per_week: done.filter(v => weeks.includes(v.week)).length / weeks.length,
      saturday: on(6) > 0.5, sunday: on(7) > 0.5, more_than_once_a_day: days.filter(d => done.filter(v => v.day === d).length > 1).length / days.length > 0.25,
      visits: seed.visits.length, cancelled_by_family: seed.visits.filter(v => v.cancelled_by === 'family').length, cancelled_by_agency: seed.visits.filter(v => v.cancelled_by === 'agency').length,
      no_show: seed.visits.filter(v => v.status === 'caregiver_no_show').length, caregivers_in_2026: new Set(done.filter(v => v.day.startsWith('2026')).map(v => v.caregiver_id)).size,
      main_caregiver_months: tenure(main), team, female: seed.client.gender === 'Female', age: Math.floor((Date.parse(clock) - Date.parse(birth)) / (365.2425 * DAY)),
      bathing: helps(/shower|bath/i), housework: helps(/laundry|tidy|counters/i), meals: helps(/meal|lunch/i), rate: seed.agency.hourly_rate_cents / 100, agency: seed.agency.name,
      services: [...new Set(done.map(v => v.service))], starts: done.map(v => v.hour), lengths: done.map(v => v.hours)});
  }
  const H = households, share = key => round(100 * H.filter(h => h[key]).length / H.length), total = key => sum(H.map(h => h[key])), teams = H.flatMap(h => h.team);
  const starts = H.flatMap(h => h.starts), lengths = H.flatMap(h => h.lengths);
  const noShows = list => round(100 * sum(list.map(h => h.no_show)) / sum(list.map(h => h.visits)), 2);
  return {
    households: H.length, visits: total('visits'), completed: starts.length,
    hours_per_week: {mean: round(mean(H.map(h => h.hours_per_week))), median: round(median(H.map(h => h.hours_per_week))), min: round(Math.min(...H.map(h => h.hours_per_week))), max: round(Math.max(...H.map(h => h.hours_per_week))),
      bands: [['under 8', 0, 8], ['8–15', 8, 16], ['16–23', 16, 24], ['24–31', 24, 32], ['32–39', 32, 40], ['40 and over', 40, 999]].map(([label, lo, hi]) => [label, H.filter(h => h.hours_per_week >= lo && h.hours_per_week < hi).length])},
    hours_per_visit: {mean_over_clients: round(mean(H.map(h => h.hours_per_visit)), 2), sd_over_clients: round(sd(H.map(h => h.hours_per_visit)), 2), mean_over_visits: round(mean(lengths), 2),
      bands: [['under 2½', 0, 2.5], ['2½–3', 2.5, 3.25], ['3½–4', 3.25, 4.25], ['4½–5', 4.25, 5.25], ['5½–6', 5.25, 6.5], ['over 6½', 6.5, 99]].map(([label, lo, hi]) => [label, round(100 * lengths.filter(x => x >= lo && x < hi).length / lengths.length)])},
    start_hour: Array.from({length: 13}, (_, i) => i + 6).map(h => [h, round(100 * starts.filter(x => x === h).length / starts.length)]),
    before_noon: round(100 * starts.filter(h => h < 12).length / starts.length), noon_to_four: round(100 * starts.filter(h => h >= 12 && h < 16).length / starts.length), from_four: round(100 * starts.filter(h => h >= 16).length / starts.length),
    saturday: share('saturday'), sunday: share('sunday'), more_than_once_a_day: share('more_than_once_a_day'),
    bathing: share('bathing'), housework: share('housework'), meals: share('meals'),
    cancelled_by_family: round(100 * total('cancelled_by_family') / total('visits'), 2), cancelled_by_agency: round(100 * total('cancelled_by_agency') / total('visits'), 2), no_show: round(100 * total('no_show') / total('visits'), 2), no_show_first_ten: noShows(H.slice(0, 10)), no_show_added: noShows(H.slice(10)),
    caregivers_in_2026: {mean: round(mean(H.map(h => h.caregivers_in_2026)), 2), sd: round(sd(H.map(h => h.caregivers_in_2026)), 2), min: Math.min(...H.map(h => h.caregivers_in_2026)), max: Math.max(...H.map(h => h.caregivers_in_2026))},
    main_caregiver_six_months_or_less: round(100 * H.filter(h => h.main_caregiver_months <= 6).length / H.length),
    team: {median_size: median(teams.map(t => t.size)), median_new: median(teams.map(t => t.fresh)), continuity: round(100 * (1 - sum(teams.map(t => t.fresh)) / sum(teams.map(t => t.size))))},
    female: share('female'), age: {mean: round(mean(H.map(h => h.age))), min: Math.min(...H.map(h => h.age)), max: Math.max(...H.map(h => h.age)), under_65: round(100 * H.filter(h => h.age < 65).length / H.length)},
    rate: {median: median([...new Map(H.map(h => [h.agency, h.rate])).values()]), min: Math.min(...H.map(h => h.rate)), max: Math.max(...H.map(h => h.rate)), agencies: new Set(H.map(h => h.agency)).size},
    per_household: H.map(h => ({slug: h.slug, agency: h.agency, visits_per_week: round(h.visits_per_week), hours_per_week: round(h.hours_per_week), hours_per_visit: round(h.hours_per_visit, 2), caregivers_in_2026: h.caregivers_in_2026, main_caregiver_months: round(h.main_caregiver_months), age: h.age, services: h.services}))
  };
}

// ---- The comparison: [what, dataset, published, source, comment] -----------------------------------------------------------
// 681 of 819 clients: the survey's table gives, of the clients who need help with a task, how many get it from their aide.
const AIDE = {housework: round(100 * 681 / 819), meals: round(100 * 628 / 819), bathing: round(100 * 677 / 819)};
const IHSS_WEEK = round(125.1 * 12 / 52);
function comparison(d) {
  return [
    ['Hours per week', d.hours_per_week.mean + ' on average per client (median ' + d.hours_per_week.median + ', ' + d.hours_per_week.min + ' to ' + d.hours_per_week.max + ')', '15 (Addus clients); ' + IHSS_WEEK + ' (California, 125.1 a month in 2025–26); most clients of Community Care Systems 4 to 20', ['phi', 'california'],
      'Between the two averages, with both light and heavy users. The first ten households alone had nobody above 21 hours; the new ones add the heavier users.'],
    ['Length of a visit', d.hours_per_visit.mean_over_clients + ' h on average per client (SD ' + d.hours_per_visit.sd_over_clients + ')', '5.36 h on weekdays (SD 2.78); 2 to 4 h a day at Community Care Systems', ['virginia', 'phi'],
      'Shorter than Virginia\'s, whose clients all qualify for a nursing facility, and at the upper end of the Illinois company\'s. The first ten households had regular visits of 2 to 4 hours; visits of 5, 6 and 8 hours were added.'],
    ['Time of day', d.before_noon + '% start before noon, ' + d.noon_to_four + '% from noon to 4 PM, ' + d.from_four + '% later', 'none found', [], 'No published distribution of start times was found for the United States. The values chosen: mornings most, since bathing, dressing and morning medication are the main tasks; evenings for the clients who have a second visit for supper or bed.'],
    ['Clients with care on Saturdays', d.saturday + '%', 'about 40%', ['virginia'], ''],
    ['Clients with care on Sundays', d.sunday + '%', '30%', ['virginia'], ''],
    ['Clients with more than one visit a day', d.more_than_once_a_day + '%', '13.1% (the aide came once a day for 86.9%)', ['virginia'], 'Three of 32 households; the first ten had none.'],
    ['Services: a caregiver helps with bathing', d.bathing + '%', AIDE.bathing + '% (677 of 819); 94.9% of home health patients need such help', ['virginia', 'cdc'], ''],
    ['Services: a caregiver helps with housework', d.housework + '%', AIDE.housework + '% (681 of 819)', ['virginia'], ''],
    ['Services: a caregiver helps with meals', d.meals + '%', AIDE.meals + '% (628 of 819); 32.7% of unpaid helpers prepare food on a day they help', ['virginia', 'bls'], ''],
    ['Visits cancelled by the client or family', d.cancelled_by_family + '%', '3.1% a week before the pandemic', ['ontario_visits'], 'Visits the agency cancels (' + d.cancelled_by_agency + '%) are nearly all on the office\'s holidays; no figure was found for them, and the value follows from the days the offices close.'],
    ['Caregiver no-shows', d.no_show + '%', 'no more than 0.5% of scheduled visits', ['pennsylvania'], 'A target, not a measured rate. The Ontario study gives 0.09% of authorized service as missed by the provider, a narrower definition. The first ten households have ' + d.no_show_first_ten + '%; the new ones have fewer (' + d.no_show_added + '%), so that the whole stays under the limit.'],
    ['Different caregivers in a year', d.caregivers_in_2026.mean + ' on average in 2026 (SD ' + d.caregivers_in_2026.sd + ', ' + d.caregivers_in_2026.min + ' to ' + d.caregivers_in_2026.max + ')', '5.51 (SD 5.07, 1 to 25)', ['virginia'], 'The average is close, the spread narrower: one household was written with many caregivers, and the most here is ' + d.caregivers_in_2026.max + '.'],
    ['Main caregiver there for six months or less', d.main_caregiver_six_months_or_less + '%', '32%', ['virginia'], 'Main caregiver: the most visits in the last eight weeks. Several of the new households change theirs in the second half of 2026.'],
    ['New caregivers in a month', 'median ' + d.team.median_new + '; ' + d.team.continuity + '% of the month\'s caregivers had come in the three months before', 'median 0 for clients with up to five hours a week; one or more were more likely with more hours; above 81% at every level of care', ['ontario_team'], ''],
    ['Clients who are women', d.female + '%', '65.8% (Ontario); 76.1% (Virginia)', ['ontario_visits', 'virginia'], ''],
    ['Age of the clients', d.age.mean + ' on average (' + d.age.min + ' to ' + d.age.max + '); ' + d.age.under_65 + '% under 65', '76.9 on average (Ontario); 67.0, with 36.1% under 65 (Virginia)', ['ontario_visits', 'virginia'], ''],
    ['Hourly rate of an agency', '$' + d.rate.median + ' (median of ' + d.rate.agencies + ' agencies, $' + d.rate.min + ' to $' + d.rate.max + ')', '$35 (national median, 2025)', ['carescout'], '']
  ];
}

// ---- Chart (SVG, a static picture for the repository page) --------------------------------------------------------------------
const INK = '#191919', SOFT = '#666666', GRID = '#e7e7e7', BASE = '#c2c2c2', OURS = '#257de0', PUBLISHED = '#191919';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const label = (x, y, text, {size = 13, fill = INK, anchor = 'start', weight = 400} = {}) => '<text x="' + round(x) + '" y="' + round(y) + '" font-size="' + size + '" fill="' + fill + '" text-anchor="' + anchor + '" font-weight="' + weight + '">' + esc(text) + '</text>';
const line = (x1, y1, x2, y2, stroke, width = 1) => '<line x1="' + round(x1) + '" y1="' + round(y1) + '" x2="' + round(x2) + '" y2="' + round(y2) + '" stroke="' + stroke + '" stroke-width="' + width + '"/>';
const hbar = (x, y, w, h) => { const r = Math.min(4, w); return '<path d="M' + round(x) + ' ' + y + 'h' + round(w - r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' ' + r + 'h-' + round(w - r) + 'z" fill="' + OURS + '"/>'; };
const vbar = (x, y, w, h) => h < 1 ? '' : (r => '<path d="M' + round(x) + ' ' + round(y + h) + 'v-' + round(h - r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r + 'h' + round(w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + round(h - r) + 'z" fill="' + OURS + '"/>')(Math.min(4, h));
const diamond = (x, y) => '<path d="M' + round(x) + ' ' + (y - 7) + 'l7 7l-7 7l-7 -7z" fill="' + PUBLISHED + '" stroke="#ffffff" stroke-width="2"/>';
// Rows of one dataset bar and one published mark on a common scale.
function rows(x, y, width, title, note, max, unit, list) {
  const left = x + 218, plot = width - 218 - 96, out = [label(x, y, title, {size: 15, weight: 600}), label(x, y + 19, note, {size: 12, fill: SOFT})], top = y + 34;
  for (let k = 0; k <= 4; k++) { const gx = left + plot * k / 4; out.push(line(gx, top, gx, top + list.length * 32, k ? GRID : BASE), label(gx, top + list.length * 32 + 17, round(max * k / 4, 1) + unit, {size: 11, fill: SOFT, anchor: 'middle'})); }
  list.forEach(([name, ours, published], i) => { const cy = top + i * 32 + 16; out.push(label(left - 10, cy + 4, name, {anchor: 'end'}), hbar(left, cy - 7, plot * ours / max, 14), diamond(left + plot * published / max, cy),
    label(left + plot + 12, cy + 4, ours + ' / ' + published, {size: 12, fill: SOFT})); });
  return out.join('');
}
function columns(x, y, width, title, note, list) {
  const top = y + 44, height = 120, max = Math.max(...list.map(r => r[1])), slot = width / list.length, peak = list.findIndex(r => r[1] === max), out = [label(x, y, title, {size: 15, weight: 600}), label(x, y + 19, note, {size: 12, fill: SOFT})];
  list.forEach(([name, n], i) => { const h = height * n / max, w = Math.min(24, slot - 6), bx = x + slot * i + (slot - w) / 2; out.push(vbar(bx, top + height - h, w, h), label(bx + w / 2, top + height + 17, name, {size: 11, fill: SOFT, anchor: 'middle'}), i === peak ? label(bx + w / 2, top + height - h - 6, n, {size: 12, anchor: 'middle'}) : ''); });
  out.push(line(x, top + height, x + width, top + height, BASE));
  return out.join('');
}
function chart(d) {
  const W = 1120, H = 800, body = [
    label(40, 44, 'Porchlight\'s evaluation dataset beside published figures on home care', {size: 20, weight: 600}),
    label(40, 68, d.households + ' households, ' + d.visits.toLocaleString('en-US') + ' visits. Sources and limits of each figure: distribution.md.', {fill: SOFT}),
    hbar(40, 86, 26, 12), label(74, 97, 'dataset', {}), diamond(150, 92), label(164, 97, 'published', {}), label(252, 97, 'the numbers at the right of a row: dataset / published', {size: 12, fill: SOFT}),
    rows(40, 140, 560, 'Share of clients', 'percent; Virginia 2003, women: Ontario', 100, '%', [['Care on Saturdays', d.saturday, 40], ['Care on Sundays', d.sunday, 30], ['More than one visit a day', d.more_than_once_a_day, 13.1], ['Help with bathing', d.bathing, AIDE.bathing],
      ['Help with housework', d.housework, AIDE.housework], ['Help with meals', d.meals, AIDE.meals], ['Main caregiver new (≤ 6 months)', d.main_caregiver_six_months_or_less, 32], ['Women', d.female, 65.8]]),
    rows(640, 140, 440, 'Share of visits', 'percent; no-shows: a Pennsylvania plan\'s limit', 4, '%', [['Cancelled by the family', d.cancelled_by_family, 3.1], ['Caregiver no-shows', d.no_show, 0.5]]),
    rows(640, 308, 440, 'Averages per client', 'hours, and caregivers in a year; Illinois and Virginia', 20, '', [['Hours per week', d.hours_per_week.mean, 15], ['Hours per visit', d.hours_per_visit.mean_over_clients, 5.36], ['Caregivers in a year', d.caregivers_in_2026.mean, 5.51]]),
    columns(40, 540, 310, 'Households by hours per week', 'number of households', d.hours_per_week.bands.map(([l, n]) => [l.replace(' and over', '+').replace('under ', '<'), n])),
    columns(405, 540, 310, 'Visits by length', 'percent of visits, in hours', d.hours_per_visit.bands.map(([l, n]) => [l.replace('under ', '<').replace('over ', '>'), n])),
    columns(770, 540, 310, 'Visits by start hour', 'percent of visits; no published figure found', d.start_hour.map(([h, n]) => [(h % 12 || 12) + (h < 12 ? 'a' : 'p'), n])),
    label(40, 776, 'Every record is synthetic. The three lower panels show the dataset alone.', {size: 12, fill: SOFT})];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="system-ui, -apple-system, \'Segoe UI\', Helvetica, Arial, sans-serif" role="img" aria-label="Bars for the dataset and marks for published figures; the same numbers are in the tables of distribution.md"><rect width="100%" height="100%" fill="#ffffff"/>' + body.join('\n') + '</svg>\n';
}

function report(d) {
  const cell = s => String(s).replace(/\|/g, '\\|'), list = comparison(d), used = [...new Set(list.flatMap(r => r[3]))], number = Object.fromEntries(used.map((k, i) => [k, i + 1]));
  return ['# Is the synthetic data realistic? The dataset beside published figures', '',
    'Written by `node scripts/dataset-distribution.cjs` from the seed files of `datasets/evaluation/` (`--check` recomputes it). It covers all ' + d.households + ' households: ' + d.visits.toLocaleString('en-US') + ' visits, ' + d.completed.toLocaleString('en-US') + ' of them completed. All numbers of the dataset are counted from the seeds; they are in [`distribution.json`](distribution.json).', '',
    'No dataset of a home-care agency\'s visits is public, so the comparison is with surveys and program reports. They differ in place, year and kind of client, as the source list says; where two sources are far apart, both are given.', '',
    '![The dataset beside published figures](distribution.svg)', '', '## Side by side', '', '| | Dataset | Published | Source | Comment |', '| --- | --- | --- | --- | --- |',
    ...list.map(([what, ours, published, sources, comment]) => '| ' + [what, ours, published, sources.map(k => '[' + number[k] + ']').join(' ') || '–', comment].map(cell).join(' | ') + ' |'), '',
    '## Sources', '', ...used.map(k => number[k] + '. [' + SOURCES[k].title + '](' + SOURCES[k].url + '). ' + SOURCES[k].note), '',
    'The shares for bathing, housework and meals are computed from the counts of the survey\'s first table: clients whose aide helps with the task, of all 819.', '',
    '## What was changed to come closer', '',
    'The first ten households had regular visits of 2 to 4 hours, nobody above 21 hours a week, no client with two visits on more than a quarter of the days, half of the clients women, nobody under 75 and 0.71% no-shows. The 22 households added for PR #224 (2027-01-01) were written to fill these gaps: long days (up to 8 hours, seven days a week), one-visit weeks, second visits in the afternoon and evening, clients from 36 to 94, a lower no-show rate, more frequent changes of the main caregiver, and one household that meets many caregivers. The first ten are unchanged.', '',
    '## What still differs', '', '- The number of caregivers a client meets varies less than in Virginia: nobody here has more than ' + d.caregivers_in_2026.max + ' in a year.', '- No client here has left the agency: every household is still with its agency at the clock, as the App opens one current account. Real agencies also have former clients.',
    '- Requests, substitute offers, disputes and messages have no published rate that was found. Their frequency follows the reviewer\'s targets on PR #224 (2026-12-23: 5 to 10 requests a year, a note on about a third of the visits) and otherwise the author\'s choice, so that every status occurs.', '',
    '## Per household', '', '| Household | Agency | Client\'s age | Visits a week | Hours a week | Hours a visit | Caregivers in 2026 | Services |', '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...d.per_household.map(h => '| ' + [h.slug, h.agency, h.age, h.visits_per_week, h.hours_per_week, h.hours_per_visit, h.caregivers_in_2026, h.services.join(', ')].join(' | ') + ' |'), ''].join('\n');
}

const d = measure(), files = {'distribution.json': JSON.stringify({dataset: d, published: {virginia_2003: {saturday: 40, sunday: 30, more_than_once_a_day: 13.1, hours_per_weekday: 5.36, caregivers_in_a_year: 5.51, aide_six_months_or_less: 32, aide_helps: AIDE, female: 76.1}, ontario: {cancelled_by_client: 3.1, female: 65.8, age: 76.9, continuity_above: 81},
  california_hours_per_week: IHSS_WEEK, addus_hours_per_week: 15, pennsylvania_missed_visits_limit: 0.5, hourly_rate: 35}, sources: SOURCES}, null, 2) + '\n', 'distribution.md': report(d), 'distribution.svg': chart(d)};
const stale = Object.entries(files).filter(([name, text]) => !fs.existsSync(path.join(OUT, name)) || fs.readFileSync(path.join(OUT, name), 'utf8') !== text).map(([name]) => name);
if (process.argv.includes('--check')) {
  if (stale.length) { console.error('Out of date: ' + stale.join(', ') + '. Run node scripts/dataset-distribution.cjs.'); process.exitCode = 1; } else console.log('The distribution report matches the seeds.');
} else { for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), text); console.log('Wrote ' + Object.keys(files).map(n => 'evidence/data/' + n).join(', ') + '.'); }
