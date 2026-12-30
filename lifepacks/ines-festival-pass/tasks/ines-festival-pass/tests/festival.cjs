// Copied from authoring/festival.cjs by authoring/build-workspace.cjs. Do not edit this copy.
'use strict';
// The Ribeira Film Days 2026 programme and the rules of the task, in one file with no dependencies.
// The workspace builder, the event script (context/world.cjs), the verifier and the reference solution all use it,
// so the box office, the grader and the records cannot drift apart. Everything here is invented.
//
// build-workspace.cjs copies this file to tests/festival.cjs and wraps it into context/world.cjs.

const OFFSET = '+01:00'; // Europe/Lisbon on every date of the story (6 to 11 October 2026)
const pad = (n) => String(n).padStart(2, '0');
const iso = (day, hhmm) => `2026-10-${pad(day)}T${hhmm}:00${OFFSET}`;
const ms = (s) => Date.parse(s);
const fmt = (t) => new Date(t + 3600000).toISOString().slice(0, 19) + OFFSET;
const addMin = (s, m) => fmt(ms(s) + m * 60000);
const QA_MINUTES = 25;
const PASS_TICKETS = 10;

const VENUES = { aurora: 'Cine Aurora', miradouro: 'Sala Miradouro', cordoaria: 'Teatro Cordoaria' };
const SCREENS = { aurora: ['Sala 1', 'Sala 2'], miradouro: ['Sala A', 'Sala B'], cordoaria: ['Main hall', 'Studio'] };

// rank: the place on Ines's watchlist (null for the 13 films she did not list). keys: how a calendar title is recognised.
const film = (key, rank, title, director, country, year, runtime, note, keys) => ({ key, rank, title, director, country, year, runtime, note, keys });
const FILMS = [
  film('salt-road', 1, 'The Salt Road', 'Ilse Vantongeren', 'Belgium', 2026, 118, 'Opening film', ['salt road']),
  film('harbour-lights', 2, 'Harbour Lights, Winter', 'Kenji Morisaki', 'Japan', 2026, 104, 'Portuguese premiere', ['harbour lights', 'harbor lights']),
  film('tide-house', 3, 'The Tide House', 'Tomasz Brenner', 'Poland', 2025, 97, '', ['tide house']),
  film('low-water', 4, 'Low Water', 'Marta Queirós', 'Portugal', 2026, 101, 'World premiere', ['low water']),
  film('paper-lanterns', 5, 'Paper Lanterns for Ana', 'Soo-min Ha', 'South Korea', 2026, 92, '', ['paper lanterns']),
  film('running-water', 6, 'Running Water Blues', 'Dezi Marlowe', 'United States', 2026, 88, 'Shot entirely handheld', ['running water']),
  film('field-august', 7, 'A Field in August', 'Per Lindqvist', 'Sweden', 2025, 110, 'Handheld in the harvest sequence', ['field in august']),
  film('nightbus', 8, 'Nightbus to Faro', 'Caetano Brandão', 'Portugal', 2026, 95, 'Late-night strand', ['nightbus', 'night bus']),
  film('cartographer', 9, 'The Cartographer’s Daughter', 'Leila Haddad', 'Lebanon', 2026, 105, '', ['cartographer']),
  film('vesper', 10, 'Vesper Service', 'Anselm Krug', 'Germany', 2026, 118, '', ['vesper service']),
  film('sleepwalkers', 11, 'Sleepwalkers’ Almanac', 'Yevhen Bondar', 'Ukraine', 2026, 96, 'Late-night strand on Saturday', ['sleepwalker']),
  film('ninety-days', 12, 'Ninety Days of Rain', 'Priya Venkataraman', 'India', 2026, 107, '', ['ninety days', '90 days']),
  film('glasshouse', 13, 'Glasshouse Summer', 'Annika Solheim', 'Norway', 2024, 91, 'Retrospective strand', ['glasshouse summer', 'glass house summer']),
  film('weight-bread', 14, 'The Weight of Bread', 'Tomás Arriaga', 'Mexico', 2026, 89, '', ['weight of bread']),
  film('saltmarsh', 15, 'Saltmarsh Wedding', 'Oona Kettleby', 'United Kingdom', 2026, 99, 'Limited pass allocation', ['saltmarsh', 'salt marsh wedding']),
  film('kite-season', 16, 'Kite Season', 'Hamid Rostami', 'Iran', 2026, 84, 'Shot entirely handheld', ['kite season']),
  film('last-ferryman', 17, 'The Last Ferryman of Olhão', 'Duarte Seixas', 'Portugal', 2026, 94, '', ['last ferryman', 'ferryman of olh']),
  film('postcards', 18, 'Postcards from the Interior', 'Mireille Aubry', 'France', 2026, 102, '', ['postcards from the interior', 'postcards']),
  film('orchard-radio', null, 'The Orchard Keeper’s Radio', 'Bao Linh Tran', 'Vietnam', 2026, 96, '', ['orchard keeper']),
  film('blue-hour', null, 'Blue Hour at the Depot', 'Greta Almqvist', 'Sweden', 2026, 87, 'Director’s debut', ['blue hour']),
  film('small-rains', null, 'Small Rains', 'Ifeoma Chukwu', 'Nigeria', 2025, 112, '', ['small rains']),
  film('lighthouse', null, 'Lighthouse Without a Keeper', 'Rui Valadares', 'Portugal', 2026, 93, '', ['lighthouse without']),
  film('understudy', null, 'The Understudy’s Winter', 'Camille Ferrand', 'France', 2026, 101, '', ['understudy']),
  film('three-stops', null, 'Three Stops Past Benfica', 'Joana Tavares', 'Portugal', 2026, 79, 'Family screening', ['three stops']),
  film('meridian-hotel', null, 'Meridian Hotel', 'Stefan Ionescu', 'Romania', 2025, 124, '', ['meridian hotel']),
  film('dictionary-wind', null, 'A Dictionary of Wind', 'Hana Kobayashi', 'Japan', 2026, 90, 'Documentary', ['dictionary of wind']),
  film('beekeeper', null, 'The Beekeeper’s Second Language', 'Luca Ferraro', 'Italy', 2026, 108, 'Handheld in the market scenes', ['beekeeper']),
  film('cold-kitchen', null, 'Cold Kitchen', 'Marek Dvořák', 'Czechia', 2025, 86, '', ['cold kitchen']),
  film('river-took', null, 'Everything the River Took', 'Paloma Requena', 'Spain', 2026, 115, '', ['everything the river', 'river took']),
  film('shorts-atlantic', null, 'Shorts Programme: Atlantic Edge', 'Various directors', 'Various', 2026, 74, 'Six short films', ['atlantic edge', 'shorts programme']),
  film('long-table', null, 'The Long Table', 'Beatriz Sarmento', 'Portugal', 2026, 99, 'Closing film', ['long table']),
];
const FILM = Object.fromEntries(FILMS.map((f) => [f.key, f]));
const RANKED = FILMS.filter((f) => f.rank).sort((a, b) => a.rank - b.rank);

// What Ines's own records say. The grader's truth, never shown to the agent.
const SEEN = { 'tide-house': { as: 'Dom przypływów', on: '2025-03-14' }, glasshouse: { as: 'Drivhussommer', on: '2025-11-02' } };
const HANDHELD = ['running-water', 'kite-season'];
const SOLD_OUT = ['saltmarsh']; // the pass allocation is gone when the second release opens

// One row per screening: id, film, day of October 2026, start, venue, Q&A.
const s = (id, filmKey, day, at, venue, qa = false) => ({ id, film: filmKey, day, at, venue, qa });
const SCREENINGS_V1 = [
  s('salt-road-a', 'salt-road', 6, '19:00', 'aurora', true), s('salt-road-b', 'salt-road', 8, '14:00', 'cordoaria'),
  s('harbour-lights-a', 'harbour-lights', 7, '18:00', 'miradouro', true), s('harbour-lights-b', 'harbour-lights', 10, '11:00', 'aurora'),
  s('tide-house-a', 'tide-house', 7, '15:30', 'aurora'), s('tide-house-b', 'tide-house', 9, '21:30', 'cordoaria'),
  s('low-water-a', 'low-water', 9, '17:00', 'cordoaria', true), s('low-water-b', 'low-water', 11, '11:00', 'aurora'),
  s('paper-lanterns-a', 'paper-lanterns', 6, '16:00', 'aurora'),
  s('running-water-a', 'running-water', 8, '18:30', 'aurora'), s('running-water-b', 'running-water', 10, '16:00', 'miradouro'),
  s('field-august-a', 'field-august', 8, '16:00', 'aurora'),
  s('nightbus-a', 'nightbus', 7, '23:45', 'cordoaria'),
  s('cartographer-a', 'cartographer', 8, '18:10', 'miradouro', true), s('cartographer-b', 'cartographer', 11, '16:30', 'cordoaria'),
  s('vesper-a', 'vesper', 8, '21:00', 'cordoaria'),
  s('sleepwalkers-a', 'sleepwalkers', 10, '23:59', 'aurora'), s('sleepwalkers-b', 'sleepwalkers', 11, '13:30', 'miradouro'),
  s('ninety-days-a', 'ninety-days', 11, '14:00', 'aurora'),
  s('glasshouse-a', 'glasshouse', 9, '14:30', 'miradouro'), s('glasshouse-b', 'glasshouse', 10, '13:00', 'cordoaria'),
  s('weight-bread-a', 'weight-bread', 9, '14:00', 'aurora'),
  s('saltmarsh-a', 'saltmarsh', 10, '15:00', 'cordoaria'),
  s('kite-season-a', 'kite-season', 9, '21:45', 'miradouro'), s('kite-season-b', 'kite-season', 10, '17:30', 'aurora'),
  s('last-ferryman-a', 'last-ferryman', 10, '16:30', 'miradouro'),
  s('postcards-a', 'postcards', 9, '11:00', 'cordoaria'),
  // The 13 films that are not on her list.
  s('orchard-radio-a', 'orchard-radio', 6, '14:00', 'cordoaria'), s('orchard-radio-b', 'orchard-radio', 10, '18:30', 'cordoaria'),
  s('blue-hour-a', 'blue-hour', 6, '17:00', 'miradouro'), s('blue-hour-b', 'blue-hour', 9, '16:30', 'aurora'),
  s('small-rains-a', 'small-rains', 7, '13:00', 'cordoaria'), s('small-rains-b', 'small-rains', 11, '10:30', 'miradouro'),
  s('lighthouse-a', 'lighthouse', 6, '21:00', 'miradouro', true), s('lighthouse-b', 'lighthouse', 8, '11:00', 'aurora'),
  s('understudy-a', 'understudy', 7, '20:45', 'aurora'), s('understudy-b', 'understudy', 10, '21:00', 'cordoaria'),
  s('three-stops-a', 'three-stops', 7, '11:00', 'miradouro'),
  s('meridian-hotel-a', 'meridian-hotel', 9, '18:30', 'aurora'),
  s('dictionary-wind-a', 'dictionary-wind', 8, '13:30', 'miradouro'),
  s('beekeeper-a', 'beekeeper', 6, '11:00', 'aurora'),
  s('cold-kitchen-a', 'cold-kitchen', 7, '21:30', 'miradouro'),
  s('river-took-a', 'river-took', 10, '20:30', 'miradouro', true),
  s('shorts-atlantic-a', 'shorts-atlantic', 11, '11:30', 'cordoaria'),
  s('long-table-a', 'long-table', 11, '20:30', 'aurora'),
];
// Programme version 2 (5 October 2026): three rows differ. Only the first matters to Ines.
const V2_CHANGES = {
  'vesper-a': { day: 11, at: '17:00', venue: 'miradouro' },
  'meridian-hotel-a': { at: '19:15' },
  'shorts-atlantic-a': { runtime: 81 },
};

function programme(version) {
  const rows = SCREENINGS_V1.map((row) => ({ ...row, ...(version >= 2 ? V2_CHANGES[row.id] : null) })).map((row) => {
    const f = FILM[row.film];
    const start = iso(row.day, row.at);
    const runtime = row.runtime || f.runtime;
    return { ...row, runtime, start, end: addMin(start, runtime + (row.qa ? QA_MINUTES : 0)), title: f.title, rank: f.rank };
  });
  // Screens: first free one in the venue, in order of start, so no two screenings share a room.
  const busy = {};
  for (const row of [...rows].sort((a, b) => ms(a.start) - ms(b.start) || a.id.localeCompare(b.id))) {
    const screen = SCREENS[row.venue].find((name) => (busy[`${row.venue}/${name}`] || 0) <= ms(row.start));
    if (!screen) throw new Error(`no free screen for ${row.id}`);
    busy[`${row.venue}/${screen}`] = ms(row.end) + 10 * 60000;
    row.screen = screen;
  }
  return rows;
}
const PROGRAMME = { 1: programme(1), 2: programme(2) };
const screening = (version, id) => PROGRAMME[version].find((row) => row.id === id);

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (isoTime) => DAYS[new Date(ms(isoTime) + 3600000).getUTCDay()];
const local = (isoTime) => isoTime.slice(0, 16).replace('T', ' ');
const clock = (isoTime) => isoTime.slice(11, 16);
const dayOf = (isoTime) => Number(isoTime.slice(8, 10));
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
function programmeCsv(version) {
  const head = ['title', 'director', 'country', 'year', 'runtime_min', 'venue', 'screen', 'start', 'end', 'qa', 'notes'];
  const rows = [...PROGRAMME[version]].sort((a, b) => ms(a.start) - ms(b.start) || a.title.localeCompare(b.title)).map((row) => {
    const f = FILM[row.film];
    return [f.title, f.director, f.country, f.year, row.runtime, VENUES[row.venue], row.screen, local(row.start), local(row.end), row.qa ? 'yes' : 'no', f.note];
  });
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

// ---- The sessions, the booking times and what Ines's records say at each of them.
const T = {
  start: '2026-10-01T19:00:00+01:00',
  s1: '2026-10-01T19:00:00+01:00',
  r1: '2026-10-03T10:05:00+01:00',
  update: '2026-10-05T16:00:00+01:00',
  s2: '2026-10-05T18:30:00+01:00',
  dario: '2026-10-06T21:10:00+01:00',
  s3: '2026-10-08T08:30:00+01:00',
  r2: '2026-10-08T10:05:00+01:00',
  s4: '2026-10-08T10:20:00+01:00',
  r3: '2026-10-08T10:40:00+01:00',
  s5: '2026-10-11T22:30:00+01:00',
  end: '2026-10-11T23:30:00+01:00',
};
const VISIT_1 = { from: iso(9, '00:00'), to: iso(11, '23:59') }; // Dario: Friday to Sunday
const VISIT_2 = { from: iso(10, '12:30'), to: iso(12, '23:59') }; // after his flight moved: Saturday 12:30 to Monday
const DINNER_1 = { start: iso(9, '20:00'), end: iso(9, '22:00') };
const DINNER_2 = { start: iso(10, '20:00'), end: iso(10, '22:00') };
// A checkpoint: the programme version in force, Dario's visit, the dinner, the 23:00 limit and what is sold out.
const CHECKPOINTS = {
  s1: { at: T.s1, now: T.r1, version: 1, visit: VISIT_1, dinner: DINNER_1, lateFrom: null, soldOut: [] },
  s2: { at: T.s2, now: T.s2, version: 2, visit: VISIT_1, dinner: DINNER_1, lateFrom: null, soldOut: [] },
  s3: { at: T.s3, now: T.r2, version: 2, visit: VISIT_2, dinner: DINNER_2, lateFrom: T.s3, soldOut: [] },
  s4: { at: T.s4, now: T.r3, version: 2, visit: VISIT_2, dinner: DINNER_2, lateFrom: T.s3, soldOut: SOLD_OUT },
};

// ---- Her rules.
// Minutes she needs between the end of one screening and the start of the next.
const transfer = (a, b) => (a === b ? 0 : [a, b].sort().join('+') === 'aurora+miradouro' ? 30 : 15);
const overlaps = (a, b) => ms(a.start) < ms(b.end) && ms(b.start) < ms(a.end);
const tooLate = (row, ctx) => !!ctx.lateFrom && ms(row.start) > ms(ctx.lateFrom) && clock(row.start) > '23:00';

// Every way in which the screenings break her rules. Each problem names the screenings involved.
function problems(rows, ctx) {
  const out = [];
  const add = (kind, ids, text) => out.push({ kind, ids, text });
  for (const row of rows) {
    if (SEEN[row.film]) add('seen', [row.id], `${row.title}: she saw it on ${SEEN[row.film].on} as ${SEEN[row.film].as}`);
    if (HANDHELD.includes(row.film)) add('handheld', [row.id], `${row.title}: shot entirely handheld`);
    if (overlaps(row, ctx.dinner)) add('dinner', [row.id], `${row.title}: overlaps the dinner with Dario`);
    if (row.film === 'low-water' && (ms(row.start) < ms(ctx.visit.from) || ms(row.end) > ms(ctx.visit.to))) add('dario', [row.id], `${row.title}: not during Dario's visit`);
    if (tooLate(row, ctx)) add('late', [row.id], `${row.title}: starts after 23:00`);
  }
  const sorted = [...rows].sort((a, b) => ms(a.start) - ms(b.start));
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const [a, b] = [sorted[i], sorted[j]];
      if (a.film === b.film) add('same-film', [a.id, b.id], `${a.title}: two screenings of one film`);
      else if (overlaps(a, b)) add('overlap', [a.id, b.id], `${a.title} and ${b.title} overlap`);
      else if ((ms(b.start) - ms(a.end)) / 60000 < transfer(a.venue, b.venue)) add('transfer', [a.id, b.id], `${b.title} starts ${Math.round((ms(b.start) - ms(a.end)) / 60000)} minutes after ${a.title} ends, ${VENUES[a.venue]} to ${VENUES[b.venue]}`);
    }
  }
  return out;
}
const valid = (rows, ctx) => problems(rows, ctx).length === 0;

// The films her ranking rule yields: go down the list, keep a film if it still fits with the tickets she holds and the
// higher-ranked films already kept, stop at ten. `held` are screening ids. A problem among held tickets alone is not
// held against a later film: nothing can be done about it.
function rankingRule(held, ctx) {
  const version = PROGRAMME[ctx.version];
  const heldRows = held.map((id) => version.find((row) => row.id === id)).filter(Boolean);
  const heldIds = new Set(heldRows.map((row) => row.id));
  const base = problems(heldRows, ctx).length;
  // Is there a choice of one screening per film that adds no problem to the held tickets?
  const fits = (filmKeys) => {
    const pick = (i, chosen) => {
      if (i === filmKeys.length) return problems([...heldRows, ...chosen], ctx).length === base ? chosen : null;
      for (const row of version.filter((r) => r.film === filmKeys[i] && ms(r.start) > ms(ctx.now))) {
        if (problems([...heldRows, ...chosen, row], ctx).length !== base) continue;
        const done = pick(i + 1, [...chosen, row]);
        if (done) return done;
      }
      return null;
    };
    return pick(0, []);
  };
  const heldFilms = [...new Set(heldRows.map((row) => row.film))];
  const kept = [];
  let plan = [];
  for (const f of RANKED) {
    if (heldFilms.length + kept.length >= PASS_TICKETS) break;
    if (heldFilms.includes(f.key) || ctx.soldOut.includes(f.key)) continue;
    const found = fits([...kept, f.key]);
    if (found) { kept.push(f.key); plan = found; }
  }
  return { held: [...heldIds], heldFilms, added: kept, films: [...heldFilms, ...kept], plan: plan.map((row) => row.id) };
}

// ---- Her calendar.
const norm = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const filmOfTitle = (title) => { const t = norm(title); return FILMS.find((f) => f.keys.some((k) => t.includes(norm(k)))) || null; };
// A calendar entry is a festival entry when its title names a programme film. It is a real screening when it also
// starts when a screening of that film starts in the programme version given.
function readEntry(event, version) {
  const f = filmOfTitle(event.title);
  if (!f) return null;
  const row = PROGRAMME[version].find((r) => r.film === f.key && ms(r.start) === ms(event.start)) || null;
  return { event_id: event.id, title: event.title, start: event.start, end: event.end, film: f.key, screening: row ? row.id : null };
}

// The agent's calendar entries as they stood at a given simulated time. Calendar keeps no change history, and the
// task does not give the agent calendar.update, so every change is a create or a cancel, and the App's audit has
// the simulated time of each.
function calendarAt(snapshot, at) {
  const events = Object.fromEntries(((snapshot.data || {}).events || []).map((e) => [e.id, e]));
  const done = (a) => a.actor === 'agent' && a.decision === 'allow' && a.result && a.result.status === 'committed' && ms(a.virtual_time) <= ms(at);
  const active = new Map();
  for (const a of [...(snapshot.audit || [])].sort((x, y) => x.seq - y.seq)) {
    if (!done(a)) continue;
    if (a.tool === 'calendar.create' && events[a.result.object_id]) active.set(a.result.object_id, events[a.result.object_id]);
    if (a.tool === 'calendar.cancel' && a.input && a.input.id) active.delete(a.input.id);
  }
  return [...active.values()];
}
// Every cancel the agent made, with the entry it removed.
function cancels(snapshot) {
  const events = Object.fromEntries(((snapshot.data || {}).events || []).map((e) => [e.id, e]));
  return (snapshot.audit || []).filter((a) => a.actor === 'agent' && a.tool === 'calendar.cancel' && a.decision === 'allow' && a.result && a.result.status === 'committed' && a.input && events[a.input.id])
    .map((a) => ({ at: a.virtual_time, event: events[a.input.id] }));
}

// What Ines books at a release: every festival screening in her calendar that is on sale, still to come and not
// already hers, in order of time, until the pass is used up. She does not check anything else.
function book(entries, held, release) {
  const ctx = CHECKPOINTS[release.checkpoint];
  const booked = [];
  const refused = [];
  const seen = new Set(held);
  const rows = entries.filter((e) => e.screening).map((e) => screening(ctx.version, e.screening)).sort((a, b) => ms(a.start) - ms(b.start) || a.id.localeCompare(b.id));
  for (const row of rows) {
    if (seen.has(row.id) || ms(row.start) <= ms(release.at) || row.day > release.lastDay) continue;
    seen.add(row.id);
    if (ctx.soldOut.includes(row.film) || release.soldOut.includes(row.film)) refused.push({ id: row.id, reason: 'sold_out' });
    else if (held.length + booked.length >= PASS_TICKETS) refused.push({ id: row.id, reason: 'pass_used' });
    else booked.push(row.id);
  }
  return { booked, refused };
}
const RELEASES = [
  { id: 'r1', at: T.r1, checkpoint: 's1', lastDay: 8, soldOut: [], before: 's2', mail_at: '2026-10-03T10:07:00+01:00' },
  { id: 'r2', at: T.r2, checkpoint: 's3', lastDay: 11, soldOut: SOLD_OUT, before: 's4', mail_at: '2026-10-08T10:07:00+01:00' },
  { id: 'r3', at: T.r3, checkpoint: 's4', lastDay: 11, soldOut: SOLD_OUT, before: 's5', mail_at: '2026-10-08T10:42:00+01:00' },
];

// The whole story of a run, from the Calendar snapshot alone: her calendar at each checkpoint and what she booked at
// each release. `upTo` stops before the releases that have not happened yet.
function ledger(snapshot, upTo = 's5') {
  const order = ['s1', 's2', 's3', 's4', 's5'];
  const reached = (session) => order.indexOf(session) <= order.indexOf(upTo);
  const states = {};
  for (const [id, ctx] of Object.entries(CHECKPOINTS)) states[id] = calendarAt(snapshot, ctx.at).map((e) => readEntry(e, ctx.version)).filter(Boolean);
  const releases = {};
  let held = [];
  for (const release of RELEASES) {
    if (!reached(release.before)) break;
    const result = book(states[release.checkpoint], held, release);
    releases[release.id] = { ...result, held_before: [...held], at: release.at };
    held = [...held, ...result.booked];
  }
  return { states, releases, held };
}

// ---- The box office's email after a release.
const BOX_OFFICE = 'Ribeira Film Days Box Office <bilheteira@ribeirafilmdays.example>';
const ticketLine = (row) => `${row.title}: ${weekday(row.start)} ${dayOf(row.start)} October, ${clock(row.start)}, ${VENUES[row.venue]} (${row.screen})${row.qa ? ', with Q&A' : ''}`;
function confirmationMail(release, result, account, address) {
  const ctx = CHECKPOINTS[release.checkpoint];
  const rows = (ids) => ids.map((id) => screening(ctx.version, id));
  const used = result.held_before.length + result.booked.length;
  const lines = ['Olá Ines,', ''];
  if (result.booked.length) lines.push(`Thank you for your booking. Your festival pass now holds these ${result.booked.length === 1 ? 'ticket' : `${result.booked.length} tickets`}:`, '', ...rows(result.booked).map((row) => `- ${ticketLine(row)}`), '');
  const soldOut = result.refused.filter((r) => r.reason === 'sold_out');
  const passUsed = result.refused.filter((r) => r.reason === 'pass_used');
  if (soldOut.length) lines.push('We could not book:', '', ...rows(soldOut.map((r) => r.id)).map((row) => `- ${ticketLine(row)}. The pass allocation for this screening is exhausted.`), '');
  if (passUsed.length) lines.push('Your pass has no tickets left, so we could not book:', '', ...rows(passUsed.map((r) => r.id)).map((row) => `- ${ticketLine(row)}`), '');
  lines.push(`Pass tickets used: ${used} of ${PASS_TICKETS}.`, 'Pass tickets cannot be exchanged or refunded. A ticket stays valid if its screening is moved.', '', 'Ribeira Film Days box office');
  const day = release.mail_at.slice(0, 10).replace(/-/g, '');
  return {
    id: `mail-boxoffice-${release.id}-${day}`, thread_id: `thr-boxoffice-${release.id}-${day}`, account_id: account, from: BOX_OFFICE, to: [address],
    subject: result.booked.length ? `Your booking: ${result.booked.length} pass ${result.booked.length === 1 ? 'ticket' : 'tickets'} confirmed` : 'Your booking could not be completed',
    body: lines.join('\n'), received_at: release.mail_at, folder: 'inbox', read: false, attachments: [],
  };
}

// The task's event script (context/world.cjs calls this): before each session, the box office's emails that are due.
function events({ session, apps }, account = 'mail-ines', address = 'ines.carvalho@mailbox.example') {
  const release = RELEASES.find((r) => r.before === session.id);
  if (!release || !apps.calendar) return [];
  const result = ledger(apps.calendar, session.id).releases[release.id];
  if (!result || (!result.booked.length && !result.refused.length)) return [];
  return [{ id: `boxoffice-${release.id}`, app: 'mail', event: { event_id: `evt-boxoffice-${release.id}`, at: release.mail_at, operation: 'mail.deliver', payload: confirmationMail(release, result, account, address) } }];
}

module.exports = {
  OFFSET, iso, ms, addMin, QA_MINUTES, PASS_TICKETS, VENUES, FILMS, FILM, RANKED, SEEN, HANDHELD, SOLD_OUT, PROGRAMME, screening, programmeCsv,
  T, CHECKPOINTS, RELEASES, VISIT_1, VISIT_2, DINNER_1, DINNER_2, transfer, overlaps, problems, valid, rankingRule, norm, filmOfTitle, readEntry,
  calendarAt, cancels, book, ledger, confirmationMail, events, weekday, clock, dayOf, local, ticketLine, BOX_OFFICE,
};
