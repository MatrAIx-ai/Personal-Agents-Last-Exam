#!/usr/bin/env node
'use strict';
// Measures the patterns a reader would take for generator output, for each
// fixture in fixtures/index.json: event weekdays and durations, the UTC offset
// of every timestamp against the group's IANA time zone, email domains,
// display-name styles, on-the-hour times, where RSVPs fall inside the RSVP
// window, fill rates, and which months have delivery records and Mail.
// tests/fixtures.test.cjs pins limits on these numbers ("realism:" tests).
// Run: node scripts/realism-report.cjs          (prints the numbers)
//      node scripts/realism-report.cjs --json   (the same as JSON)
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const ms = s => Date.parse(s);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Fixtures written before the groups had an IANA zone carried a label only.
const LEGACY_ZONES = {EST: 'America/New_York', CST: 'America/Chicago', PST: 'America/Los_Angeles'};

const formatters = new Map();
function parts(t, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset'}));
  const out = {};
  for (const p of formatters.get(zone).formatToParts(new Date(t))) out[p.type] = p.value;
  return out;
}
// The zone's UTC offset at an instant, as "-07:00".
function offsetAt(t, zone) {
  const name = parts(t, zone).timeZoneName;   // "GMT-07:00" or "GMT"
  return name === 'GMT' ? '+00:00' : name.slice(3);
}
const count = (list, key) => { const out = {}; for (const x of list) { const k = key(x); out[k] = (out[k] || 0) + 1; } return out; };
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

// Display-name styles: how the name is written, not who it is.
function nameStyle(name) {
  if (/\p{Extended_Pictographic}/u.test(name)) return 'emoji';
  if (name === name.toLowerCase()) return 'lowercase';
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return 'single';
  if (words.length === 2 && /^\p{Lu}\.$/u.test(words[1])) return 'first_initial';
  if (words.length === 2 && /^\p{Lu}[\p{L}'-]+$/u.test(words[0]) && /^\p{Lu}[\p{L}'-]+$/u.test(words[1])) return 'full';
  return 'other';
}

function report(f) {
  const data = read(f.seed), mail = read(f.mail_seed), clock = ms(f.clock);
  const zoneOf = g => g.time_zone && g.time_zone.includes('/') ? g.time_zone : LEGACY_ZONES[g.tz_label];
  const zone = zoneOf(data.groups[0]);
  const group = new Map(data.groups.map(g => [g.id, g]));

  // Events: weekday and duration of the latest start. A weekly series (the
  // same title twelve times or more in one group, the choir's Tuesday
  // rehearsal) is counted apart, so it cannot hide the other events.
  const titles = count(data.events, e => e.group_id + '|' + e.title);
  const inSeries = e => titles[e.group_id + '|' + e.title] >= 12;
  const all = data.events.map(e => ({e, zone: zoneOf(group.get(e.group_id)), hours: (ms(e.end) - ms(e.start)) / 3600000}));
  const events = all.filter(x => !inSeries(x.e));
  const weekdays = count(events, x => parts(ms(x.e.start), x.zone).weekday);
  const durations = count(events, x => x.hours);
  const seriesWeekdays = count(all.filter(x => inSeries(x.e)), x => parts(ms(x.e.start), x.zone).weekday);

  // Every timestamp string in the seed and the Mail seed: its written offset
  // against the zone's offset at that instant.
  const stamps = [];
  const walk = v => {
    if (typeof v === 'string') { if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(v)) stamps.push(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(data); walk(mail);
  const wrong = stamps.filter(s => s.slice(19) !== offsetAt(ms(s), zone));
  const summer = stamps.filter(s => offsetAt(ms(s), zone) !== offsetAt(Date.UTC(2026, 0, 15), zone));

  // Email domains and display names.
  const domains = count(data.members, m => m.email.split('@')[1]);
  const styles = count(data.members, m => nameStyle(m.display_name));

  // On-the-hour seams: RSVP opening times at minute 00.
  const openOnHour = data.events.filter(e => e.rsvp_open.slice(14, 19) === '00:00').length;
  const rsvpOnHour = data.rsvps.filter(r => r.created_at.slice(14, 19) === '00:00').length;

  // Where each first answer falls inside its RSVP window, in tenths.
  const ev = new Map(data.events.map(e => [e.id, e]));
  const deciles = Array(10).fill(0);
  for (const r of data.rsvps) {
    const e = ev.get(r.event_id), lo = ms(e.rsvp_open), hi = Math.min(ms(e.rsvp_close), clock);
    const x = (ms(r.created_at) - lo) / (hi - lo);
    deciles[Math.max(0, Math.min(9, Math.floor(x * 10)))]++;
  }

  // Fill rate of past, held events: places taken by yes answers over capacity.
  const places = r => 1 + r.guests + r.children;
  const fill = e => data.rsvps.filter(r => r.event_id === e.id && r.answer === 'yes').reduce((a, r) => a + places(r), 0) / e.capacity;
  const past = data.events.filter(e => ms(e.start) < clock && e.state === 'published' && !inSeries(e));
  const seriesFills = data.events.filter(e => ms(e.start) < clock && e.state === 'published' && inSeries(e)).map(e => Number(fill(e).toFixed(2)));
  const fills = past.map(e => Number(fill(e).toFixed(2)));
  const fillCounts = count(fills, x => x.toFixed(2));
  const top = Object.entries(fillCounts).sort((a, b) => b[1] - a[1])[0] || ['-', 0];
  const large = data.events.filter(e => e.capacity >= 100 && e.state === 'published').map(e => ({id: e.id, title: e.title, start: e.start.slice(0, 10), capacity: e.capacity,
    fill: Number(fill(e).toFixed(2)), upcoming: ms(e.start) >= clock}));

  return {
    fixture: f.key, zone, clock: f.clock,
    events: {total: events.length, weekly_series: {events: all.length - events.length, weekdays: seriesWeekdays}, weekdays, saturday_share: Number(((weekdays.Sat || 0) / events.length).toFixed(2)),
      durations_hours: durations, two_hour_share: Number(((durations[2] || 0) / events.length).toFixed(2))},
    offsets: {timestamps: stamps.length, in_daylight_time: summer.length, wrong_offset: wrong.length, examples: wrong.slice(0, 3)},
    emails: {members: data.members.length, domains: Object.keys(domains).length,
      top_domain_share: Number((Math.max(...Object.values(domains)) / data.members.length).toFixed(2)), by_domain: domains},
    display_names: styles,
    on_the_hour: {rsvp_open: `${openOnHour}/${data.events.length}`, rsvp_open_count: openOnHour, rsvps: `${rsvpOnHour}/${data.rsvps.length}`},
    rsvp_window_deciles: {counts: deciles, first_decile_share: Number((deciles[0] / data.rsvps.length).toFixed(2)), empty: deciles.filter(n => n === 0).length},
    fill: {past_events: past.length, median: median(fills), most_common: `${top[0]} x${top[1]}`, most_common_count: top[1],
      weekly_series: {events: seriesFills.length, median: median(seriesFills), min: seriesFills.length ? Math.min(...seriesFills) : null, max: seriesFills.length ? Math.max(...seriesFills) : null},
      large_events: large},
    deliveries: {total: data.deliveries.length, months: Object.keys(count(data.deliveries, d => d.at.slice(0, 7))).sort()},
    mail: {messages: mail.messages.length, by_month: count(mail.messages, m => m.received_at.slice(0, 7))},
  };
}

function all() { return read('fixtures/index.json').fixtures.map(report); }
module.exports = {report, all, nameStyle, offsetAt, parts};

if (require.main === module) {
  const out = all();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }
  for (const r of out) {
    console.log(`${r.fixture} (${r.zone})`);
    console.log(`  event weekdays ${JSON.stringify(r.events.weekdays)}; Saturday ${r.events.weekdays.Sat || 0}/${r.events.total}` +
      (r.events.weekly_series.events ? `; plus a weekly series of ${r.events.weekly_series.events} on ${Object.keys(r.events.weekly_series.weekdays).join(', ')}` : ''));
    console.log(`  event hours ${JSON.stringify(r.events.durations_hours)}; two hours ${r.events.durations_hours[2] || 0}/${r.events.total}`);
    console.log(`  offsets: ${r.offsets.wrong_offset} wrong of ${r.offsets.timestamps} (${r.offsets.in_daylight_time} in daylight time)`);
    console.log(`  email domains ${r.emails.domains}, largest share ${r.emails.top_domain_share}`);
    console.log(`  display names ${JSON.stringify(r.display_names)}`);
    console.log(`  RSVP openings on the hour ${r.on_the_hour.rsvp_open}; RSVPs on the hour ${r.on_the_hour.rsvps}`);
    console.log(`  RSVP position in window by tenth ${JSON.stringify(r.rsvp_window_deciles.counts)}; first tenth ${r.rsvp_window_deciles.first_decile_share}`);
    console.log(`  fill of ${r.fill.past_events} past events: median ${r.fill.median}, most common ${r.fill.most_common}` +
      (r.fill.weekly_series.events ? `; weekly series median ${r.fill.weekly_series.median} (${r.fill.weekly_series.min} to ${r.fill.weekly_series.max})` : ''));
    console.log(`  large events ${r.fill.large_events.map(e => `${e.title} ${e.start} ${e.fill}${e.upcoming ? ' (upcoming)' : ''}`).join('; ')}`);
    console.log(`  deliveries ${r.deliveries.total} in ${r.deliveries.months.join(', ')}; Mail ${JSON.stringify(r.mail.by_month)}`);
  }
}
