'use strict';
// Authoring-time builder of the city seeds, used by dev/dataset.cjs; never run by the App or the host.
//
// Each of the ten standard cities has an account of its own (dev/accounts.cjs) and at least six seeds, one for every
// four months of 2025 and of 2026 (two for four months with many alerts). A city seed is the world of one forecast office: its forecast points with their newest forecasts, reports,
// alerts, river gauges and text products at the seed's clock, and for the city's own point the four months in full: the
// forecast of every morning, the reports of every hour and every watch, warning and advisory. The account's steps are
// replayed with those forecasts and alerts at their own times through the App's own functions, so its notices, the
// statuses of its watches and its activity follow from the real records.
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { HOUR, DAY, ms, isoAt, localDate, localMinutes, localToInstant, addDays } = require('../src/util.cjs');
const { alertOpen, watchOpen, latestMessage, effectiveMessage, sharesZone } = require('../src/model.cjs');
const { severityRank } = require('../src/units.cjs');
const { instantOf } = require('../src/logs.cjs');
const { PEOPLE, stepsOf } = require('./accounts.cjs');

const DIR = path.resolve(__dirname, '../datasets/full-window/sources/cities');
// Each seed is named by its last month: january to april, may to august, september to december.
const PERIODS = [['2025-04', '2025-04'], ['2025-08', '2025-08'], ['2025-12', '2025-12'], ['2026-04', '2026-04'], ['2026-08', '2026-08'], ['2026-12', '2026-12-late']];
// Four months with too many alerts for one request are cut in two.
const MORE = { chicago: ['2026-06'], phoenix: ['2026-06'], philadelphia: ['2026-06'], 'san-diego': ['2026-10'], 'san-jose': ['2026-10'] };
const periodsOf = slug => [...PERIODS, ...(MORE[slug] ?? []).map(m => [m, m])].sort((a, b) => (a[0] < b[0] ? -1 : 1));
const read = slug => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, slug + '.json.gz'))).toString('utf8'));
const account = slug => { const p = PEOPLE[slug]; return { account_id: 'rainshadow-' + p.id, person_id: 'person-' + p.id, name: p.name, city: p.city, state: p.state, mail: 'mail-' + p.id }; };
const slugs = () => Object.keys(PEOPLE);
const clone = x => JSON.parse(JSON.stringify(x));

// The reports of a list of observations as daily logs, in the form dev/cities.cjs writes them.
function logsOf(observations, places) {
  const byDay = new Map(), short = new Map(places.map(p => [p.id, p]));
  for (const o of observations) {
    const p = short.get(o.place_id), t = ms(o.observed_at), date = localDate(t, p.timezone), key = p.id + '|' + date;
    if (instantOf(o.metar, date) !== t) throw Error('The time of a report is not its own: ' + o.metar + ' at ' + o.observed_at);
    if (!byDay.has(key)) byDay.set(key, { place: p, date, rows: new Map(), source_id: o.source_id });
    byDay.get(key).rows.set(t, o);
  }
  return [...byDay.values()].map(({ place, date, rows, source_id }) => { const list = [...rows].sort((a, b) => a[0] - b[0]); return { id: 'log-' + place.short + '-' + date.replace(/-/g, ''), place_id: place.id, source_id, date, reports: list.map(([, o]) => o.metar).join('\n'), page: list[0][1].page }; });
}

// One account's two years, cut into its seeds.
function seedsOf(slug, { replay, NAT, PROV, sources, message, mixedAlert, lean, clockRecords, SEED_BYTES, finish }) {
  const rec = read(slug), me = account(slug), tz = rec.city.timezone, { steps, person, rand } = stepsOf(slug, tz);
  const mine = NAT.world.places.filter(p => p.office_id === person.office), office = NAT.world.offices.find(o => o.id === person.office), zones = NAT.world.zones.filter(z => mine.some(p => p.zone_ids.includes(z.id)));
  const bare = ({ pages, page, ...x }) => x, place = ({ short, known, by_zone, wfo, pfm, ...p }) => bare(p);
  const followed = new Set([rec.city.main, ...rec.city.follows]), pageOf = k => rec.pages[k];
  const issuance = i => { PROV.issuances[i.id] ??= { label: 'real', source: 'noaa-nws-iem', pages: [pageOf(i.page)] }; const { page, ...x } = i; return { ...x, daily: x.daily.map(lean) }; };
  const cut = (a, until) => ({ id: a.id, source_id: a.source_id, category: a.category, zone_ids: a.zone_ids, ...(a.polygon ? { polygon: a.polygon } : {}), messages: a.messages.filter(m => ms(m.sent_at) <= until).map(message) });
  const alertRecord = (a, until) => { PROV.alerts[a.id] ??= { label: 'mixed', source: 'noaa-nws-iem', page: pageOf(a.page), ...mixedAlert(a.changed) }; return cut(a, until); };

  // ---- the replay
  const app = replay({
    account_id: me.account_id, owner_person_id: me.person_id, offices: [bare(office)], zones: zones.map(bare), places: mine.map(place), sources, issuances: [], observations: [], alerts: [],
    preferences: { units: 'us', default_source_id: 'nws', timezone: tz, quiet_hours: { enabled: false, start: '22:00', end: '07:00' }, email_notices: false },
    saved_places: [], acknowledgements: [], watches: [], notices: [], activity: [],
  }, isoAt(localToInstant('2024-12-30', '00:00', tz), tz));
  const all = [];
  const push = (t, order, run) => all.push({ t, order, k: all.length, run });
  const newest = new Map();
  // A forecast concerns the account while a watch on its place is open: then it arrives as an event. Otherwise it only
  // becomes the place's newest one.
  let n = 0;
  for (const i of rec.issuances) push(ms(i.issued_at), 1, () => {
    const t = ms(i.issued_at), open = app.data.watches.some(w => w.place_id === i.place_id && watchOpen(w, t));
    newest.set(i.place_id, i.id);
    if (open) { const { id, page, daily, ...rest } = i; app.event({ event_id: 'fc-ev-' + String(++n).padStart(4, '0'), at: i.issued_at, operation: 'rainshadow.forecast.issued', payload: { issuance_id: id, ...rest, daily: daily.map(lean) } }); } else app.data.issuances.push(issuance(i));
    const used = new Set([...newest.values(), ...app.data.watches.map(w => w.evaluation.issuance?.id)]);
    app.data.issuances = app.data.issuances.filter(x => used.has(x.id));
  });
  // The alerts of the followed points' zones, message by message.
  let v = 0;
  for (const a of rec.threads) {
    if (!mine.some(p => followed.has(p.id) && sharesZone(p, a))) continue;
    a.messages.forEach((m, k) => push(ms(m.sent_at), 2, () => {
      if (k && !app.data.alerts.some(x => x.id === a.id)) return;
      app.event({ event_id: 'nws-ev-' + String(++v).padStart(4, '0'), at: m.sent_at, operation: 'rainshadow.' + (k === 0 ? 'alert.issued' : m.type === 'cancel' ? 'alert.cancelled' : 'alert.updated'),
        payload: k === 0 ? { alert_id: a.id, source_id: a.source_id, category: a.category, zone_ids: a.zone_ids, ...(a.polygon ? { polygon: a.polygon } : {}), message: message(m) } : { alert_id: a.id, message: message(m) } });
    }));
    // What the person acknowledges: a share of the messages about the kinds of weather they care for, some time after they
    // arrive, in the morning when they arrive at night.
    const { categories, share } = person.acknowledges;
    for (const m of a.messages) {
      const lucky = rand() < share, wait = 12 + Math.floor(rand() * 170);
      if (!lucky || !categories.includes(a.category) || m.type === 'cancel') continue;
      let t = ms(m.sent_at) + wait * 60000;
      const minute = localMinutes(t, tz);
      if (minute >= 22 * 60 + 30 || minute < 6 * 60 + 30) t = localToInstant(minute >= 22 * 60 + 30 ? addDays(localDate(t, tz), 1) : localDate(t, tz), '06:' + String(31 + (wait % 25)), tz);
      push(t, 4, () => {
        const x = app.data.alerts.find(y => y.id === a.id), last = x && latestMessage(x), place = x && app.data.saved_places.find(s => { const p = mine.find(q => q.id === s.place_id); return sharesZone(p, x) && s.alert_rule.categories.includes(x.category) && !s.alert_rule.paused; });
        if (!place || !alertOpen(x, t) || last.message_id !== m.message_id || severityRank(effectiveMessage(x).severity) < severityRank(place.alert_rule.min_severity) || app.data.acknowledgements.some(k => k.message_id === last.message_id)) return;
        app.advance(isoAt(t, tz));
        app.call('alerts.acknowledge', { id: x.id, message_id: last.message_id, request_id: 'ack-req-' + String(app.data.acknowledgements.length + 1).padStart(4, '0') });
      });
    }
  }
  let q = 0;
  for (const s of steps) push(s.t, 3, () => { app.advance(isoAt(s.t, tz)); app.call(s.name, { ...(typeof s.args === 'function' ? s.args(app) : s.args), request_id: 'acc-req-' + String(++q).padStart(4, '0') }); });
  // A closed alert that nothing of the account names leaves the working state (the seeds take it from the records).
  const tidy = t => {
    const named = new Set([...app.data.acknowledgements.map(a => a.alert_id), ...app.data.notices.filter(x => x.object.type === 'alert').map(x => x.object.id), ...app.data.watches.flatMap(w => w.evaluation.conditions?.flatMap(c => c.matches.map(m => m.alert_id)) ?? [])]);
    app.data.alerts = app.data.alerts.filter(a => named.has(a.id) || ms(effectiveMessage(a).ends) > t - 2 * DAY);
  };

  // ---- the seeds
  const seeds = [];
  let previous = -Infinity;
  const slice = (name, at) => {
    const c = NAT.clocks.find(x => x.name === at), to = ms(c.clock), from = previous, inside = t => ms(t) > from && ms(t) <= to, d = clone(app.data);
    app.advance(isoAt(to, tz));
    const watches = d.watches.filter(w => inside(w.created_at) || (w.updated_at && inside(w.updated_at)) || (w.cancelled_at && inside(w.cancelled_at)) || watchOpen(w, to) || (ms(w.end) > from && ms(w.start) <= to));
    const notices = d.notices.filter(x => inside(x.created_at)), acks = d.acknowledgements.filter(a => inside(a.acknowledged_at));
    for (const x of notices) if (x.object.type === 'watch' && !watches.some(w => w.id === x.object.id)) watches.push(d.watches.find(w => w.id === x.object.id));
    const named = new Set([...acks.map(a => a.alert_id), ...notices.filter(x => x.object.type === 'alert').map(x => x.object.id), ...watches.flatMap(w => w.evaluation.conditions.flatMap(k => k.matches.map(m => m.alert_id).filter(Boolean)))]);
    const main = mine.find(p => p.id === rec.city.main), at0 = clockRecords(c, { places: new Set(mine.map(p => p.id)), office: person.office, tz });
    // The forecasts: every morning's of the city's point, those the watches name, and every point's newest at the clock.
    const known = new Set(at0.issuances.map(i => i.place_id + '|' + i.source_id + '|' + ms(i.issued_at))), used = new Set(watches.map(w => w.evaluation.issuance?.id).filter(Boolean));
    const issuances = [...rec.issuances.filter(i => (i.place_id === main.id && inside(i.issued_at)) || used.has(i.id)).filter(i => used.has(i.id) || !known.has(i.place_id + '|nws|' + ms(i.issued_at))).map(issuance)];
    const have = new Set(issuances.map(i => i.place_id + '|' + i.source_id + '|' + ms(i.issued_at)));
    issuances.push(...at0.issuances.filter(i => !have.has(i.place_id + '|' + i.source_id + '|' + ms(i.issued_at))));
    // The alerts: every one of the city's point with a message in the period, those the account's records name, and those
    // in effect or announced for any of the office's points.
    const alerts = [];
    for (const a of rec.threads) {
      const now = cut(a, to);
      if (now.messages.length && ((sharesZone(main, a) && now.messages.some(m => inside(m.sent_at))) || named.has(a.id) || alertOpen(now, to))) alerts.push(alertRecord(a, to));
    }
    // The reports: every hour's of the city's station, and the last day of the other points' stations, three days where the seed has the room.
    const start = localDate(Number.isFinite(from) ? from + HOUR : localToInstant('2025-01-01', '12:00', tz), tz), end = localDate(to, tz), logs = [];
    for (const l of rec.logs) {
      if (l.date < start || l.date > end) continue;
      const lines = l.reports.split('\n').filter(x => { const t = instantOf(x, l.date); return t <= to && t > from; });
      if (!lines.length) continue;
      const { page, ...x } = l;
      PROV.logs[l.id] ??= { label: 'real', source: 'noaa-nws-iem', page: pageOf(page) };
      logs.push({ ...x, reports: lines.join('\n') });
    }
    const covered = new Set(logs.map(l => l.place_id));
    logs.push(...at0.station_logs.filter(l => !covered.has(l.place_id)));
    const seed = {
      account_id: d.account_id, owner_person_id: d.owner_person_id, offices: d.offices, products: at0.products, hazard_maps: at0.hazard_maps, gauges: at0.gauges, pictures: at0.pictures, zones: d.zones,
      places: d.places.map(p => ({ ...p, drought: at0.drought.get(p.id) })), sources: d.sources, issuances, observations: [], station_logs: logs, alerts, preferences: d.preferences, saved_places: d.saved_places, acknowledgements: acks,
      watches: watches.sort((a, b) => (a.id < b.id ? -1 : 1)), notices, activity: d.activity.filter(r => inside(r.at)),
    };
    seeds.push(finish({ name: slug + '-' + name, clock: isoAt(to, tz), region: slug }, seed, at0.further, new Map([...at0.three_days].filter(([id]) => !covered.has(id)))));
    previous = to;
  };
  const cuts = periodsOf(slug).map(([name, at]) => [name, at, ms(NAT.clocks.find(x => x.name === at).clock)]);
  let days = 0;
  for (const s of all.sort((a, b) => a.t - b.t || a.order - b.order || a.k - b.k)) {
    while (cuts.length && s.t > cuts[0][2]) { const [name, at] = cuts.shift(); slice(name, at); }
    if (!cuts.length) break;
    if (Math.floor(s.t / DAY) !== days) { days = Math.floor(s.t / DAY); tidy(s.t); }
    try { s.run(); } catch (e) { e.message = slug + ' at ' + isoAt(s.t, tz) + ': ' + e.message; throw e; }
  }
  while (cuts.length) { const [name, at] = cuts.shift(); slice(name, at); }
  return seeds;
}

module.exports = { seedsOf, slugs, account, logsOf, periodsOf, read };
