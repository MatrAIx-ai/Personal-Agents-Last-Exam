#!/usr/bin/env node
'use strict';
// Writes the evaluation dataset the environment proposal plans ("Synthetic data and assets"): three
// invented conference series with two editions each, from 2025-01-01 through 2026-12-31, seen from
// five attendee accounts, with the dataset manifest and the coverage report, all under data/evaluation/.
//
//   node dev/generate-evaluation.cjs          write what changed
//   node dev/generate-evaluation.cjs --check  exit 1 and print "drift: <file>" when a committed file differs
//   node dev/generate-evaluation.cjs --as-of 2026-11-20T15:00:00Z --account dara [--binding]
//                                             print one account's seed (or its binding) as it stood at that
//                                             time: the same history, stopped there. Writes nothing.
//
// Inputs that are not generated: the two anchors (data/evaluation/anchor/) and the drafted titles
// and abstracts with their topic list (data/evaluation/text/). Everything else is made here.
//
// How the records are made. Each edition enters the data on the day its acceptance notices go out,
// with its accepted papers and a provisional program (revision 1): that opening position is built
// by this script from the lists in dev/evaluation-lists.cjs. Everything after it is written by the
// App's own handlers, called in time order: the six Infra events for what the conference does, and
// the attendee's tools for what each of the five accounts does. The App holds one account per
// instance, so each account has its own copy of the conference data and every event is applied to
// all five copies. Two things keep the copies equal, and both are checked at the end: a review run
// that approves a request publishes a revision in the requester's copy, and the same revision is
// delivered to the other four as posterloft.program.revise; a presenter change is one account's
// write, and the changed paper record is copied to the other four as the hub would show it. That
// copy is the only change to conference data that no handler makes in that instance.
//
// The history stops at the end of the window, 2026-12-31T23:59:59Z. The last edition's cycle would
// run into January 2027; those notices are not made.
//
// Nothing reads the wall clock, the host's time zone or a random source: choices come from a
// generator seeded by a label, so two runs give identical bytes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const {compile} = require('../tests/schema-validator.cjs');
const P = require('../src/program.cjs');
const L = require('./evaluation-lists.cjs');
const {assemble, CONFERENCE_KEYS, ACCOUNT_KEYS} = require('./evaluation-seed.cjs');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'data', 'evaluation');
const APP = require('../app.json').app_id;
const TOOL_VERSION = require('../app.json').version;
const FROM = '2025-01-01', TO = '2026-12-31';
const WINDOW_END = Date.parse(`${TO}T23:59:59Z`);
const STOP = Symbol('past the end of the history');
const MAX_FILE_BYTES = 786432;
// The scale #408 plans for this data. tests/suite-evaluation.cjs asserts the delivered numbers against these.
const PLANNED = {editions: 6, accounts: 5, papers: 2400, sessions: {min: 340, max: 380}, revisions_after_publication: {min: 3, max: 4}};

const readJson = rel => JSON.parse(fs.readFileSync(path.join(DIR, rel), 'utf8'));
const ZONE_ANCHOR = readJson('anchor/time-zones.json');
const PROGRAM_ANCHOR = readJson('anchor/reference-program.json');
const TOPICS = readJson('text/topics.json');

const pad = (n, w = 2) => String(n).padStart(w, '0');
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString().slice(0, 19) + '+00:00';
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const count = list => list.reduce((out, key) => ({...out, [key]: (out[key] || 0) + 1}), {});
const sum = (list, f = x => x) => list.reduce((total, x) => total + f(x), 0);
const clone = value => structuredClone(value);

// ---------------------------------------------------------------- choices without a random source
function rngOf(label) {
  let h = 2166136261;
  for (let i = 0; i < label.length; i += 1) { h ^= label.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = list => list[Math.floor(next() * list.length)];
  next.shuffle = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
  next.weighted = (list, weight) => { let x = next() * sum(list, weight); for (const item of list) { x -= weight(item); if (x < 0) return item; } return list[list.length - 1]; };
  return next;
}

// ---------------------------------------------------------------- time: the offset tables of the anchor
const ZONES = new Map(ZONE_ANCHOR.zones.map(z => [z.iana, z.offsets.map(({from, offset}) => ({from, offset}))]));
const offsetMinutes = offset => (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
// The instant of a wall-clock time in a zone, from the anchor's table.
function instant(zone, date, time) {
  const rows = ZONES.get(zone), wall = Date.parse(`${date}T${time}:00Z`);
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const t = wall - offsetMinutes(rows[i].offset) * 60000;
    if (t >= Date.parse(rows[i].from) && (i === rows.length - 1 || t < Date.parse(rows[i + 1].from))) return iso(t);
  }
  throw new Error(`No offset for ${date} ${time} in ${zone}`);
}
const hm = minutes => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const minutesOf = clock => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

// ---------------------------------------------------------------- the drafted titles and abstracts
// Eight papers were drafted for every topic. A series has two editions; each topic's papers are split
// between them so that the first edition gets its planned number and the second gets the rest.
function textsOf(series, firstCount) {
  const track = new Map();
  const plan = TOPICS.series.find(s => s.id === series);
  for (const t of plan.tracks) for (const x of t.topics) track.set(x.id, t.name);
  const byTopic = new Map([...track.keys()].map(id => [id, []]));
  for (const p of readJson(`text/${series}.json`).papers) byTopic.get(p.topic).push({...p, track: track.get(p.topic)});
  const first = [], second = [], K = byTopic.size;
  [...byTopic.values()].forEach((list, i) => {
    const n = Math.floor(firstCount * (i + 1) / K) - Math.floor(firstCount * i / K);
    first.push(...list.slice(0, n));
    second.push(...list.slice(n));
  });
  return [first, second];
}

// ---------------------------------------------------------------- people
const INSTITUTIONS = L.PLACES.map((place, i) => L.FORMS[i < 5 ? [0, 3, 2, 4, 1][i] : i % L.FORMS.length].replace('%s', place));
function buildPeople() {
  const r = rngOf('people'), taken = new Set(L.ACCOUNTS.flatMap(a => [a.person.name, a.colleague.name]));
  const people = [], pools = {};
  Object.entries(L.SERIES).forEach(([series, info], si) => {
    const places = [];
    for (let i = 0; i < 28; i += 1) places.push(INSTITUTIONS[(si * 6 + i) % INSTITUTIONS.length]);
    for (let i = 0; i < 8; i += 1) places.push(L.COMPANIES[(si * 5 + i) % L.COMPANIES.length]);
    const weight = place => 1 / (places.indexOf(place) + 3);
    pools[series] = [];
    for (let i = 0; i < info.pool; i += 1) {
      let name;
      do { name = `${r.pick(L.GIVEN)} ${r.pick(L.FAMILY)}`; } while (taken.has(name));
      taken.add(name);
      const person = {id: `att-${pad(people.length + 1, 5)}`, name, affiliation: r.weighted(places, weight)};
      people.push(person);
      pools[series].push(person);
    }
  });
  // A few people belong to two communities.
  const keys = Object.keys(L.SERIES);
  keys.forEach((series, si) => {
    const other = pools[keys[(si + 1) % keys.length]];
    for (const person of r.shuffle(pools[series].slice(0, L.SERIES[series].pool)).slice(0, Math.round(L.SERIES[series].pool * 0.04))) other.push(person);
  });
  return pools;
}

// ---------------------------------------------------------------- the shape of each edition's week
function shapeOf(spec, add) {
  const R = spec.rooms, out = {poster: [], oral: [], workshop: [], lb: null, dcTalks: null, dcPosters: null};
  const boards = (prefix, last, width) => [{prefix, first: 1, last, width}];
  const workshops = (list, slot) => {
    for (let i = 0; i < spec.workshops; i += 1) {
      const [day, start, end, n] = slot(i);
      out.workshop.push(add(`ws-${i + 1}`, 'workshop', list[i], `${R.workshop} ${n}`, day, start, end, boards(`W${i + 1}-`, spec.perWorkshop + 2, 1)));
    }
  };
  const consortium = (talkRoom, talks, posters) => {
    out.dcTalks = add('dc-talks', 'consortium', 'Doctoral Consortium: talks', talkRoom, 0, talks[0], talks[1]);
    out.dcPosters = add('dc-posters', 'consortium', 'Doctoral Consortium: posters', R.halls[R.halls.length - 1], 0, posters[0], posters[1], boards('DC-', spec.consortium + 2, 2));
  };
  const grid = (days, posterBlocks, oralBlocks, talks, minutes) => {
    let p = 0, o = 0;
    for (const d of days) {
      for (const [s, e] of posterBlocks) {
        p += 1;
        R.halls.forEach((hall, h) => out.poster.push(add(`ps-${p}${'ab'[h]}`, 'poster', `Poster Session ${p}${'AB'[h]}`, hall, d, s, e, boards('AB'[h], spec.boards, 2))));
      }
      for (const [s, e] of oralBlocks) {
        o += 1;
        R.talks.forEach((room, h) => out.oral.push({session: add(`oral-${o}${'abc'[h]}`, 'oral', `Oral Session ${o}${'ABC'[h]}`, room, d, s, e), talks, minutes}));
      }
    }
  };
  if (spec.shape === 'lemma') {
    // Monday: consortium and half the workshops. Tuesday to Thursday: the main program. Friday: workshops.
    consortium(R.talks[1], ['09:00', '12:30'], ['16:00', '17:30']);
    const half = spec.workshops / 2;
    workshops(L.WORKSHOPS.lemma, i => (i < half ? [0, '13:30', '17:30', i + 1] : [4, '09:00', '13:00', i - half + 1]));
    add('pl-reception', 'plenary', 'Welcome Reception', R.plenary, 0, '18:00', '20:00');
    add('pl-opening', 'plenary', 'Opening Session', R.plenary, 1, '09:00', '09:30');
    L.KEYNOTES.lemma.forEach((title, i) => add(`pl-keynote-${i + 1}`, 'plenary', title, R.plenary, i + 1, '09:30', '10:30'));
    add('pl-business', 'plenary', 'Business Meeting', R.plenary, 2, '17:45', '18:30');
    add('pl-dinner', 'plenary', 'Conference Dinner', R.plenary, 2, '19:30', '22:00');
    add('pl-closing', 'plenary', 'Closing Session and Awards', R.plenary, 3, '17:30', '18:15');
    grid([1, 2, 3], [['11:00', '12:30'], ['16:00', '17:30']], [['11:00', '12:30'], ['14:00', '15:30'], ['16:00', '17:30']], 4, 20);
    out.lb = add('ps-lb', 'poster', 'Late-Breaking Posters', R.halls[0], 3, '12:45', '13:45', boards('LB-', 4, 1));
  } else if (spec.shape === 'solstice') {
    // Tuesday: consortium and workshops. Wednesday to Friday: the main program.
    consortium(R.talks[0], ['09:00', '12:30'], ['15:30', '17:00']);
    workshops(L.WORKSHOPS.solstice, i => [0, '09:30', '16:30', i + 1]);
    add('pl-reception', 'plenary', 'Welcome Reception', R.plenary, 0, '18:00', '20:00');
    add('pl-opening', 'plenary', 'Opening', R.plenary, 1, '09:00', '09:15');
    L.KEYNOTES.solstice.forEach((title, i) => add(`pl-keynote-${i + 1}`, 'plenary', title, R.plenary, i + 1, '09:15', '10:15'));
    add('pl-demos', 'plenary', 'Demo Night', R.plenary, 1, '19:00', '21:30');
    add('pl-lunch', 'plenary', 'Community Lunch', R.plenary, 2, '12:15', '13:15');
    add('pl-townhall', 'plenary', 'Town Hall', R.plenary, 2, '17:15', '18:00');
    add('pl-closing', 'plenary', 'Closing and Awards', R.plenary, 3, '17:15', '17:45');
    grid([1, 2, 3], [['10:30', '12:00'], ['15:30', '17:00']], [['10:30', '12:00'], ['13:30', '15:00'], ['15:30', '17:00']], 4, 20);
    out.lb = add('ps-lb', 'poster', 'Late-Breaking Posters', R.halls[0], 2, '12:15', '13:15', boards('LB-', 4, 1));
  } else if (spec.shape === 'hearthside') {
    // Monday: tutorials and consortium. Tuesday to Thursday: the main program. Friday: workshops.
    consortium(R.talks[2], ['09:00', '12:30'], ['16:30', '18:00']);
    L.TUTORIALS.slice(0, 6).forEach((title, i) => add(`pl-tutorial-${i + 1}`, 'plenary', title, i % 3 === 2 ? R.plenary : R.talks[i % 3], 0, i < 3 ? '09:00' : '13:30', i < 3 ? '11:30' : '16:00'));
    add('pl-reception', 'plenary', 'Reception', R.plenary, 0, '18:30', '20:30');
    add('pl-opening', 'plenary', 'Opening Remarks', R.plenary, 1, '08:45', '09:00');
    L.KEYNOTES.hearthside.slice(0, 3).forEach((title, i) => add(`pl-invited-${i + 1}`, 'plenary', title, R.plenary, i + 1, '09:00', '10:00'));
    add('pl-invited-4', 'plenary', L.KEYNOTES.hearthside[3], R.plenary, 2, '14:05', '15:05');
    add('pl-social', 'plenary', 'Social', R.plenary, 2, '19:00', '21:00');
    add('pl-townhall', 'plenary', 'Town Hall', R.plenary, 3, '18:45', '19:30');
    add('pl-closing', 'plenary', 'Closing Remarks', R.plenary, 3, '18:30', '18:45');
    grid([1, 2, 3], [['10:30', '12:30'], ['16:30', '18:30']], [['13:00', '14:00'], ['15:15', '16:15']], 4, 15);
    workshops(L.WORKSHOPS.hearthside, i => [4, '09:00', '17:00', i + 1]);
    out.lb = add('ps-lb', 'poster', 'Late-Breaking Posters', R.halls[0], 3, '12:40', '13:40', boards('LB-', 4, 1));
  } else {
    // The December 2026 edition: the poster and oral blocks of the three anchored days are the
    // transcription in anchor/reference-program.json. Tutorials, consortium and workshops are ours
    // and lie on the day before and the day after.
    consortium(R.talks[1], ['09:00', '12:30'], ['16:30', '18:00']);
    L.TUTORIALS.forEach((title, i) => add(`pl-tutorial-${i + 1}`, 'plenary', title, i % 4 === 3 ? R.plenary : `${R.workshop} ${1 + (i % 4)}`, 0, i < 4 ? '09:00' : '13:30', i < 4 ? '11:30' : '16:00'));
    add('pl-reception', 'plenary', 'Reception', R.plenary, 0, '18:30', '20:30');
    add('pl-opening', 'plenary', 'Opening Remarks', R.plenary, 1, '08:15', '08:30');
    L.KEYNOTES.hearthside.forEach((title, i) => add(`pl-invited-${i + 1}`, 'plenary', title, R.plenary, 1 + (i % 3), i < 3 ? '08:30' : '14:00', i < 3 ? '09:30' : '15:00'));
    for (const d of [1, 2]) {
      add(`pl-affinity-${d}`, 'plenary', `Affinity Event ${d}`, `${R.workshop} 1`, d, '13:00', '14:00');
      add(`pl-social-${d}`, 'plenary', `Social ${d}`, R.plenary, d, '19:45', '21:30');
    }
    add('pl-closing', 'plenary', 'Closing Remarks', R.plenary, 3, '19:30', '19:45');
    let p = 0, o = 0;
    for (const block of PROGRAM_ANCHOR.blocks) {
      const d = daysBetween(spec.first, block.day);
      if (block.kind === 'poster') {
        p += 1;
        out.poster.push(add(`ps-${p}`, 'poster', `Poster Session ${p}`, R.halls[0], d, block.start_local, block.end_local, boards('', spec.boards, 3)));
      } else {
        const length = minutesOf(block.end_local) - minutesOf(block.start_local);
        for (let i = 0; i < block.sessions_at_once; i += 1) {
          o += 1;
          const room = R.talks[(o - 1) % R.talks.length];
          out.oral.push({session: add(`oral-${o}`, 'oral', `Oral Session ${o}`, room, d, block.start_local, block.end_local), talks: Math.floor(length / 15), minutes: 15});
        }
      }
    }
    workshops(L.WORKSHOPS.hearthside, i => [4, '09:00', '17:00', i + 1]);
  }
  return out;
}

// ---------------------------------------------------------------- one edition on its opening day
const FILE_KINDS = ['eposter', 'thumbnail', 'slides', 'recording'];
const TYPE_NAMES = {main_poster: 'a main-track poster', oral: 'an oral paper', workshop_poster: 'a workshop poster', consortium: 'a doctoral consortium entry'};
const requirements = list => Object.fromEntries(FILE_KINDS.map((kind, i) => [kind, list[i]]));
function filesText(name, type, list) {
  const words = {eposter: 'an e-poster (PDF)', thumbnail: 'a thumbnail (PNG or JPEG)', slides: 'slides (PDF)', recording: 'a recorded talk (MP4)'};
  const of = standing => FILE_KINDS.filter((kind, i) => list[i] === standing).map(kind => words[kind]);
  const join = items => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);
  const required = of('required'), optional = of('optional');
  return `${name}: ${TYPE_NAMES[type]} ${required.length ? `uploads ${join(required)}` : 'has no required upload'}.`
    + (optional.length ? ` Optional: ${join(optional)}.` : '') + ' Nothing else is accepted for this type.';
}

function buildEdition(spec, texts, pool) {
  const r = rngOf(`edition|${spec.id}`), k = spec.key, E = spec.id;
  const at = (day, time) => instant(spec.zone, addDays(spec.first, day), time);
  const rooms = [], sessions = [];
  const roomId = name => {
    let room = rooms.find(x => x.name === name);
    if (!room) { room = {id: `${k}-room-${rooms.length + 1}`, edition_id: E, name}; rooms.push(room); }
    return room.id;
  };
  const add = (id, kind, title, room, day, start, end, boards = []) => {
    const session = {id: `${k}-${id}`, edition_id: E, kind, title, room_id: roomId(room), start: at(day, start), end: at(day, end), boards};
    sessions.push(session);
    return session;
  };
  const shape = shapeOf(spec, add);

  // ---- which text becomes which kind of paper
  const order = r.shuffle(texts);
  let taken = 0;
  const take = n => order.slice(taken, taken += n);
  const consortiumTexts = take(spec.consortium), workshopTexts = take(spec.workshops * spec.perWorkshop), rest = order.slice(taken);
  const oralCount = sum(shape.oral, o => o.talks);
  const tracks = [...new Set(TOPICS.series.find(s => s.id === spec.text).tracks.map(t => t.name))];
  const byTrack = new Map(tracks.map(t => [t, rest.filter(x => x.track === t)]));
  // Orals are taken track by track in proportion, so a session is mostly one track.
  const quota = new Map(tracks.map(t => [t, Math.floor(oralCount * byTrack.get(t).length / rest.length)]));
  for (let left = oralCount - sum([...quota.values()]), i = 0; left > 0; left -= 1, i += 1) quota.set(tracks[i % tracks.length], quota.get(tracks[i % tracks.length]) + 1);
  const oralTexts = tracks.flatMap(t => byTrack.get(t).slice(0, quota.get(t))), oralSet = new Set(oralTexts);
  const mainTexts = rest.filter(x => !oralSet.has(x));

  // ---- people of this edition: who is active this year, grouped by where they work
  const active = pool.filter(person => rngOf(`active|${E}|${person.id}`)() < 0.72);
  const places = new Map();
  for (const person of active) { if (!places.has(person.affiliation)) places.set(person.affiliation, []); places.get(person.affiliation).push(person); }
  const placeList = [...places.keys()];
  const authorsFor = n => {
    const home = places.get(r.weighted(placeList, place => places.get(place).length));
    const chosen = r.shuffle(home).slice(0, r() < 0.6 ? n : Math.max(1, n - r.int(1, 2)));
    while (chosen.length < n) {
      const person = r.pick(places.get(r.weighted(placeList, place => places.get(place).length)));
      if (!chosen.includes(person)) chosen.push(person);
    }
    return r.shuffle(chosen).map(person => person.id);
  };
  const howMany = () => r.weighted([1, 2, 3, 4, 5, 6], n => [0, 0.06, 0.2, 0.3, 0.24, 0.14, 0.06][n]);

  const papers = [], presentations = [];
  const paper = (number, text, type, author_ids) => {
    const record = {id: `paper-${k}-${number.toLowerCase()}`, edition_id: E, number, title: text.title, abstract: text.abstract, track: text.track, type, author_ids,
      presenter_id: author_ids[0], status: 'accepted', withdrawn_in_revision: null, presenter_history: []};
    papers.push(record);
    return record;
  };
  const key = record => record.id.slice(6);
  const poster = (record, session_id, board) => presentations.push({id: `pres-${key(record)}-poster`, paper_id: record.id, format: 'poster', session_id, board, start: null, end: null, previous_slots: []});
  const talk = (record, session, startMinute, length) => {
    const start = Date.parse(session.start) + startMinute * 60000;
    presentations.push({id: `pres-${key(record)}-talk`, paper_id: record.id, format: 'talk', session_id: session.id, board: null, start: iso(start), end: iso(start + length * 60000), previous_slots: []});
  };
  const label = (range, n) => range.prefix + String(n).padStart(range.width, '0');

  consortiumTexts.forEach((text, i) => paper(`DC-${pad(i + 1)}`, text, 'consortium', authorsFor(1)));
  workshopTexts.forEach((text, i) => paper(`W${Math.floor(i / spec.perWorkshop) + 1}-${pad(1 + (i % spec.perWorkshop))}`, text, 'workshop_poster', authorsFor(Math.min(4, howMany()))));
  let number = 1000;
  const numbered = r.shuffle([...oralTexts.map(text => [text, 'oral']), ...mainTexts.map(text => [text, 'main_poster'])]).map(([text, type]) => [String(number += r.int(1, 7)), text, type]);
  for (const [n, text, type] of numbered) paper(n, text, type, authorsFor(howMany()));

  // ---- the accounts' own papers: the account holder and a bound colleague join an existing paper
  const own = new Map(), claimed = new Set(), bound = [];
  for (const account of L.ACCOUNTS) {
    const wanted = account.own[E];
    if (!wanted) continue;
    bound.push(account.person, account.colleague);
    const mine = [];
    for (const want of wanted) {
      const candidates = papers.filter(p => p.type === want.type && !claimed.has(p.id));
      const chosen = candidates.find(p => account.interests.includes(p.track)) || candidates[0];
      claimed.add(chosen.id);
      const keep = [...chosen.author_ids];
      if (!keep.length) throw new Error('paper without authors');
      chosen.author_ids = want.authors.map(role => (role === 'owner' ? account.person.id : role === 'colleague' ? account.colleague.id : keep.shift() || authorsFor(1)[0]));
      chosen.presenter_id = want.presenter === 'owner' ? account.person.id : want.presenter === 'colleague' ? account.colleague.id : chosen.author_ids[0];
      mine.push({...want, paper_id: chosen.id});
    }
    own.set(account.key, mine);
  }
  const protectedPeople = new Set(papers.filter(p => claimed.has(p.id)).flatMap(p => p.author_ids));

  // ---- slots
  const byId = new Map(papers.map(p => [p.id, p]));
  const dc = papers.filter(p => p.type === 'consortium');
  const dcSpan = (Date.parse(shape.dcTalks.end) - Date.parse(shape.dcTalks.start)) / 60000, step = Math.min(15, Math.floor(dcSpan / dc.length));
  dc.forEach((record, i) => { talk(record, shape.dcTalks, i * step, 10); poster(record, shape.dcPosters.id, label(shape.dcPosters.boards[0], i + 1)); });
  papers.filter(p => p.type === 'workshop_poster').forEach((record, i) => {
    const session = shape.workshop[Math.floor(i / spec.perWorkshop)];
    poster(record, session.id, label(session.boards[0], 1 + (i % spec.perWorkshop)));
  });
  // Orals: session by session in track order; the session takes the name of its commonest track.
  const orals = papers.filter(p => p.type === 'oral').sort((a, b) => tracks.indexOf(a.track) - tracks.indexOf(b.track) || byText(a.number, b.number));
  const talkSession = new Map();
  let next = 0;
  for (const o of shape.oral) {
    const group = orals.slice(next, next += o.talks);
    group.forEach((record, i) => { talk(record, o.session, i * o.minutes, o.minutes); talkSession.set(record.id, o.session); });
    const tally = count(group.map(p => p.track));
    o.session.title += `: ${Object.keys(tally).sort((a, b) => tally[b] - tally[a] || tracks.indexOf(a) - tracks.indexOf(b))[0]}`;
  }
  // Posters: the late-breaking session is filled; an oral's poster avoids the block of its talk.
  const free = new Map(shape.poster.map(s => [s.id, r.shuffle(P.boardLabels(s))]));
  const load = s => spec.boards - free.get(s.id).length;
  const overlaps = (a, b) => Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
  const place = (record, sessionsAllowed) => {
    const session = [...sessionsAllowed].sort((a, b) => load(a) - load(b) || byText(a.id, b.id))[0];
    poster(record, session.id, free.get(session.id).pop());
    return session;
  };
  const mainPosters = papers.filter(p => p.type === 'main_poster');
  const unclaimedMain = mainPosters.filter(p => !claimed.has(p.id));
  const late = shape.lb ? unclaimedMain.slice(0, 4) : [];
  late.forEach((record, i) => poster(record, shape.lb.id, label(shape.lb.boards[0], i + 1)));
  const everyOral = spec.shape === 'anchored';
  orals.forEach((record, i) => { if (everyOral || i % 2 === 0 || claimed.has(record.id)) place(record, shape.poster.filter(s => !overlaps(s, talkSession.get(record.id)))); });
  for (const record of mainPosters) if (!late.includes(record)) place(record, shape.poster);
  // Two posters one account holder presents in the two halls of one block.
  for (const mine of own.values()) {
    const second = mine.find(m => m.sameBlockAsFirst);
    if (!second) continue;
    const a = presentations.find(p => p.paper_id === mine[0].paper_id && p.format === 'poster'), b = presentations.find(p => p.paper_id === second.paper_id && p.format === 'poster');
    const sessionA = shape.poster.find(s => s.id === a.session_id), parallel = shape.poster.find(s => s.id !== sessionA.id && s.start === sessionA.start);
    if (b.session_id !== parallel.id) { free.get(b.session_id).push(b.board); Object.assign(b, {session_id: parallel.id, board: free.get(parallel.id).pop()}); }
  }

  // ---- registrations and the attendee directory
  const mode = new Map();
  for (const record of papers) {
    for (const id of record.author_ids) {
      if (mode.has(id)) continue;
      const u = rngOf(`registration|${E}|${id}`)();
      mode.set(id, u < 0.86 ? 'in_person' : u < 0.94 ? 'virtual' : null);
    }
  }
  for (const record of papers) mode.set(record.presenter_id, 'in_person');
  for (const person of active) {
    if (mode.has(person.id)) continue;
    const u = rngOf(`registration|${E}|${person.id}`)();
    if (u < 0.3) mode.set(person.id, u < 0.24 ? 'in_person' : 'virtual');
  }
  for (const person of bound) mode.set(person.id, 'in_person');
  const directory = new Map([...pool, ...bound].map(person => [person.id, person]));
  const people = [...mode.keys()].sort(byText).map(id => directory.get(id));
  const registrations = [...mode].filter(([, m]) => m !== null).sort(([a], [b]) => byText(a, b)).map(([person_id, m]) => ({edition_id: E, person_id, mode: m}));

  // ---- the edition, its rules and its first revision
  const opened = instant(spec.zone, spec.opened, '10:00');
  const deadlines = Object.fromEntries(Object.entries(spec.deadlines).map(([name, offset]) => [name, instant(spec.zone, addDays(spec.first, offset), '23:59')]));
  const edition = {id: E, series: L.SERIES[spec.text].name, name: spec.name, city: spec.city, venue: spec.venue, timezone: spec.zone, utc_offsets: clone(ZONES.get(spec.zone)),
    starts_on: spec.first, ends_on: spec.last, deadlines, max_file_bytes: MAX_FILE_BYTES};
  const policy = (topic, type, rule, title) => ({id: `pol-${k}-${topic}-${type}-v1`.replace(/_/g, '-'), edition_id: E, topic, presentation_type: type, version: 1, title,
    effective_at: opened, published_at: opened, rule});
  const board = (type, [w, h, orientation], what) => policy('poster_boards', type, {text: `${spec.name}: ${what} boards are ${w} cm wide and ${h} cm high. Posters are ${orientation}. Pins are provided.`,
    width_cm: w, height_cm: h, orientation}, 'Poster boards');
  const policies = [
    board('main_poster', spec.board.main, 'main-track'), board('workshop_poster', spec.board.workshop, 'workshop'), board('consortium', spec.board.consortium, 'doctoral consortium'),
    ...Object.entries(spec.files).map(([type, list]) => policy('files', type, {text: filesText(spec.name, type, list) + (type === 'main_poster' ? ' A presenter registered as virtual also uploads a recorded talk.' : ''),
      files: requirements(list), ...(type === 'main_poster' ? {virtual_files: requirements(spec.virtual)} : {})}, 'Files')),
    policy('presenters', 'all', {text: `Each paper of ${spec.name} is presented by one of its authors.`}, 'Presenters'),
    policy('slot_changes', 'all', {text: `${spec.name}: until the slot-change cutoff the presenter may ask the chairs to move a poster to another session, for a clash with another presentation of the same presenter or for travel. A poster moves to another session, not to a chosen board.`}, 'Slot changes'),
  ];
  const revisions = [{edition_id: E, number: 1, published_at: opened, note: 'Accepted papers and provisional program', moves: [], withdrawals: []}];
  return {spec, opened, shape, own, protectedPeople, late: late.map(p => p.id),
    records: {editions: [edition], rooms, sessions, people, registrations, papers, presentations, policies, revisions, announcements: []}};
}

// ---------------------------------------------------------------- files an author uploads
// The repository's real-data check (skills/env/skills/env-real-data) scans every string of a seed for
// phone numbers with the pattern below, and a hex digest can end up holding ten digits in a row that
// read as one. The content of a stand-in is ours to choose, so a stand-in whose digest would read
// that way gets one more space after its label until it does not.
const PHONE_LIKE = /(?<!\d)(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)/;
function fileOf(filename, kind, text) {
  let file = standIn(filename, kind, text);
  for (let pad = 1; PHONE_LIKE.test(file.sha256); pad += 1) file = standIn(filename, kind, text + ' '.repeat(pad));
  return file;
}
function standIn(filename, kind, text) {
  let bytes, mime_type;
  if (kind === 'thumbnail') {
    // The PNG signature and an IHDR chunk, then the label; the hub checks the leading bytes only.
    mime_type = 'image/png';
    bytes = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 1, 64, 0, 0, 0, 180, 8, 2, 0, 0, 0, 0, 0, 0, 0]), Buffer.from(text, 'utf8')]);
  } else if (kind === 'recording') {
    mime_type = 'video/mp4';
    bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom', 'ascii'), Buffer.from([0, 0, 2, 0]), Buffer.from('isomiso2', 'ascii'), Buffer.from(text, 'utf8')]);
  } else {
    mime_type = 'application/pdf';
    bytes = Buffer.from(`%PDF-1.4\n% ${text}\n%%EOF\n`, 'utf8');
  }
  return {filename, mime_type, base64: bytes.toString('base64'), sha256: sha256(bytes)};
}
const EXTENSION = {eposter: 'pdf', slides: 'pdf', thumbnail: 'png', recording: 'mp4'};

// ---------------------------------------------------------------- the simulation
function simulate(until = WINDOW_END) {
  const pools = buildPeople();
  const editions = [];
  for (const series of Object.keys(L.SERIES)) {
    const specs = L.EDITIONS.filter(e => e.text === series);
    const texts = textsOf(series, specs[0].papers);
    specs.forEach((spec, i) => editions.push(buildEdition(spec, texts[i], pools[series])));
  }
  editions.sort((a, b) => byText(a.opened, b.opened));
  const editionOf = id => editions.find(e => e.spec.id === id);

  const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, ROOT)]));
  const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, ROOT)]));
  const readOnly = new Map(tools.map(t => [t.name, t.read_only]));
  const eventValid = compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas'));

  const copies = L.ACCOUNTS.map(account => {
    const binding = {people: [{person_id: account.person.id, name: account.person.name}, {person_id: account.colleague.id, name: account.colleague.name}],
      accounts: [{app_id: APP, account_id: account.account_id, owner_person_id: account.person.id}]};
    const data = {account_id: account.account_id, owner_person_id: account.person.id};
    for (const name of [...CONFERENCE_KEYS, ...ACCOUNT_KEYS]) data[name] = [];
    data.people.push(clone(account.person), clone(account.colleague));
    return {account, data, binding, ctx: {app_id: APP, role: 'agent', virtual_now: '2024-01-01T00:00:00+00:00', binding}, clock: 0, writes: 0, editions: Object.keys(account.own)};
  });
  const copyOf = keyName => copies.find(c => c.account.key === keyName);
  const validate = copy => plugin.validateSeed(copy.ctx, copy.data);
  const events = [], eventTimes = [];

  // ---- the queue: every step has a time; steps at one instant run in the order they were added
  const queue = [];
  let added = 0;
  function push(at, run) {
    const step = {t: Date.parse(at), n: added += 1, run};
    if (Number.isNaN(step.t)) throw new Error(`bad time ${at}`);
    let i = queue.length;
    while (i > 0 && (queue[i - 1].t > step.t)) i -= 1;
    queue.splice(i, 0, step);
  }

  // ---- what the conference does
  function open(ed) {
    for (const copy of copies) {
      const known = new Set(copy.data.people.map(person => person.id));
      for (const name of CONFERENCE_KEYS) {
        for (const record of ed.records[name]) if (name !== 'people' || !known.has(record.id)) copy.data[name].push(clone(record));
      }
      copy.clock = Math.max(copy.clock, Date.parse(ed.opened));
      validate(copy);
    }
  }
  function apply(copy, event) {
    if (Date.parse(event.at) < copy.clock) throw new Error(`event ${event.event_id} at ${event.at} precedes the clock of ${copy.account.key} (${iso(copy.clock)})`);
    plugin.applyEvent({...copy.ctx, role: 'infra', virtual_now: event.at}, copy.data, clone(event));
    validate(copy);
    copy.clock = Date.parse(event.at);
    copy.ctx.virtual_now = event.at;
  }
  const revisionOf = (copy, editionId) => copy.data.revisions.filter(rv => rv.edition_id === editionId).length;
  let eventCount = 0;
  function event(ed, at, operation, payload, onPublished) {
    if (Date.parse(at) > until) return;
    const record = {event_id: `evt-${ed.spec.key}-${pad(eventCount += 1, 4)}`, at, operation: `${APP}.${operation}`, payload};
    if (!eventValid(record)) throw new Error(`event schema: ${JSON.stringify(record).slice(0, 300)}`);
    const before = revisionOf(copies[0], ed.spec.id);
    if (operation === 'chairs.review') {
      // The requester's copy decides its own requests. A copy that published a revision is the source
      // of the same revision for the others, which have no request to decide.
      const pending = copies.filter(copy => copy.data.requests.some(q => q.edition_id === ed.spec.id && q.status === 'pending'));
      for (const copy of copies) apply(copy, record);
      const published = copies.filter(copy => revisionOf(copy, ed.spec.id) > before);
      if (published.length > 1) throw new Error(`two accounts had requests approved in one review of ${ed.spec.id}`);
      events.push({edition_id: ed.spec.id, event: record, decided_for: pending.map(copy => copy.account.key)});
      if (published.length) {
        const revision = published[0].data.revisions.filter(rv => rv.edition_id === ed.spec.id).at(-1);
        const mirror = {event_id: `evt-${ed.spec.key}-${pad(eventCount += 1, 4)}`, at, operation: `${APP}.program.revise`,
          payload: {edition_id: ed.spec.id, expected_revision: before, moves: revision.moves.map(m => ({presentation_id: m.presentation_id, session_id: m.to.session_id, board: m.to.board})),
            withdrawals: [], note: revision.note}};
        if (!eventValid(mirror)) throw new Error('event schema: mirrored revision');
        for (const copy of copies) if (copy !== published[0]) apply(copy, mirror);
        events.push({edition_id: ed.spec.id, event: mirror, mirrors: record.event_id, not_applied_to: published[0].account.key});
      }
    } else {
      for (const copy of copies) apply(copy, record);
      events.push({edition_id: ed.spec.id, event: record});
    }
    if (revisionOf(copies[0], ed.spec.id) > before && onPublished) onPublished(revisionOf(copies[0], ed.spec.id));
  }

  // ---- what an attendee does: one sitting is a short run of calls, a few seconds apart
  function sitting(copy, at, r, body) {
    let now = Math.max(Date.parse(at), copy.clock + 60000);
    const u = {
      copy, data: copy.data, r,
      get now() { return iso(now); },
      ix: () => P.index(copy.data),
      call(name, args = {}) {
        const full = `${APP}.${name}`, write = !readOnly.get(full);
        if (now > until) throw STOP;
        copy.ctx.virtual_now = iso(now);
        const sent = write ? {expected_version: {epoch: 1, revision: copy.writes}, request_id: `eval-${copy.account.key}-${copy.writes + 1}`, ...args} : args;
        if (!input.get(full)(sent)) throw new Error(`input schema: ${full} ${JSON.stringify(args).slice(0, 200)}`);
        const {result} = plugin.handleTool(copy.ctx, copy.data, full, clone(sent));
        if (write) {
          copy.writes += 1;
          validate(copy);
          if (!output.get(full)({...result, status: 'committed', app_id: APP, version: {epoch: 1, revision: copy.writes}})) throw new Error(`output schema: ${full}`);
          copy.clock = now;
          now += r.int(15, 50) * 1000;
        }
        return result;
      },
    };
    try { body(u); } catch (error) { if (error !== STOP) throw error; }
  }
  // A time of day on a date that is not within forty minutes before a scheduled event.
  function freeTime(date, r) {
    for (let tries = 0; tries < 50; tries += 1) {
      const at = `${date}T${pad(r.int(6, 21))}:${pad(r.int(0, 59))}:${pad(r.int(0, 59))}+00:00`, t = Date.parse(at);
      if (!eventTimes.some(e => e >= t - 60000 && e <= t + 40 * 60000)) return at;
    }
    throw new Error(`no free time on ${date}`);
  }
  const act = (copy, date, label, body) => { const r = rngOf(`act|${copy.account.key}|${label}|${date}`); push(freeTime(date, r), function run() { sitting(copy, iso(this.t), r, body); }); };

  // ---- helpers for the scripts below
  const ownPapers = (copy, ed) => copy.data.papers.filter(p => p.edition_id === ed.spec.id && (p.author_ids.includes(copy.account.person.id) || p.presenter_id === copy.account.person.id));
  function starPapers(u, ed, n) {
    const starred = new Set(u.data.stars.map(s => s.target_id)), me = u.copy.account.person.id;
    const open = u.data.papers.filter(p => p.edition_id === ed.spec.id && p.status === 'accepted' && !starred.has(p.id) && !p.author_ids.includes(me));
    const liked = open.filter(p => u.copy.account.interests.includes(p.track));
    for (let i = 0; i < n; i += 1) {
      const from = liked.length && u.r() < 0.8 ? liked : open;
      const choice = from.splice(Math.floor(u.r() * from.length), 1)[0];
      if (!choice) return;
      for (const list of [liked, open]) { const j = list.indexOf(choice); if (j >= 0) list.splice(j, 1); }
      u.call('agenda.star', {target_type: 'paper', target_id: choice.id});
    }
  }
  function starSession(u, ed, kinds) {
    const starred = new Set(u.data.stars.map(s => s.target_id));
    const open = u.data.sessions.filter(s => s.edition_id === ed.spec.id && kinds.includes(s.kind) && !starred.has(s.id));
    if (open.length) u.call('agenda.star', {target_type: 'session', target_id: u.r.pick(open).id});
  }
  function unstarOne(u, ed) {
    const ix = u.ix(), mine = u.data.stars.filter(s => (s.target_type === 'paper' ? ix.papers.get(s.target_id).edition_id : ix.sessions.get(s.target_id).edition_id) === ed.spec.id);
    if (mine.length > 4) { const s = u.r.pick(mine); u.call('agenda.unstar', {target_type: s.target_type, target_id: s.target_id}); }
  }
  function acknowledge(u, ed) {
    if (u.call('agenda.get', {edition_id: ed.spec.id}).changes.length) u.call('agenda.acknowledge', {edition_id: ed.spec.id});
  }
  const fileName = (ed, paper, kind, n) => `${ed.spec.id.replace('-', '')}-${paper.number.toLowerCase()}-${kind}-v${n}.${EXTENSION[kind]}`;
  function upload(u, ed, paper, kind) {
    const slot = u.call('deliverables.list', {paper_id: paper.id}).slots.find(s => s.kind === kind);
    if (slot.requirement === 'not_accepted' || slot.locked) return false;
    const n = slot.history.length + 1;
    u.call('deliverables.upload', {paper_id: paper.id, kind, file: fileOf(fileName(ed, paper, kind, n), kind, `${ed.spec.name} ${kind} of paper ${paper.number}, version ${n}, ${u.copy.account.person.name}`)});
    return true;
  }
  // Uploads what the rule in force asks for and is still missing; an optional file only sometimes.
  function uploadMissing(u, ed, paper, kinds) {
    for (const slot of u.call('deliverables.list', {paper_id: paper.id}).slots) {
      if (!kinds.includes(slot.kind) || slot.status === 'on_file' || slot.locked || slot.requirement === 'not_accepted') continue;
      if (slot.requirement === 'required' || u.r() < 0.6) upload(u, ed, paper, slot.kind);
    }
  }
  const posterOf = (u, paperId) => u.data.presentations.find(p => p.paper_id === paperId && p.format === 'poster');
  // Another session of the same kind on another day, for a slot-change request.
  function otherSession(u, ed, pres, wanted = () => true) {
    const ix = u.ix(), here = ix.sessions.get(pres.session_id);
    return u.data.sessions.filter(s => s.edition_id === ed.spec.id && s.kind === here.kind && s.id !== here.id && s.start.slice(0, 10) !== here.start.slice(0, 10) && wanted(s)).sort((a, b) => byText(a.start, b.start) || byText(a.id, b.id))[0];
  }

  // ---- what each edition's organisers do, from the acceptance notices to the last notice
  for (const ed of editions) {
    const spec = ed.spec, E = spec.id, zone = spec.zone, r = rngOf(`organisers|${E}`);
    const length = daysBetween(spec.first, spec.last);
    const local = (date, time) => instant(zone, date, time);
    const fromOpening = n => addDays(spec.opened, n), fromFirst = n => addDays(spec.first, n);
    const present = copies.filter(copy => copy.editions.includes(E));
    const schedule = (at, run) => { eventTimes.push(Date.parse(at)); push(at, run); };
    const isProtected = (data, paper) => paper.author_ids.some(id => ed.protectedPeople.has(id));
    schedule(ed.opened, () => open(ed));

    // announcements
    const next = spec.name.replace(/\d{4}$/, y => String(Number(y) + 1));
    const fill = text => text.replace(/\{name\}/g, spec.name).replace(/\{city\}/g, spec.city).replace(/\{venue\}/g, spec.venue).replace(/\{first\}/g, spec.first).replace(/\{last\}/g, spec.last)
      .replace(/\{papers\}/g, String(spec.papers)).replace(/\{next\}/g, next);
    L.ANNOUNCEMENTS.forEach((a, i) => {
      const date = a.when.t !== undefined ? fromOpening(a.when.t) : a.when.d !== undefined ? fromFirst(a.when.d) : addDays(spec.last, a.when.after);
      schedule(local(date, a.time), function run() { event(ed, iso(this.t), 'announcement.publish', {id: `ann-${spec.key}-${pad(i + 1)}`, edition_id: E, title: a.title, body: fill(a.body)}); });
    });

    // rules that change after the opening
    schedule(local(fromOpening(21), '09:00'), function run() {
      event(ed, iso(this.t), 'policy.publish', {edition_id: E, topic: 'presenters', presentation_type: 'all', version: 2, effective_at: iso(this.t),
        rule: {text: `The person at a board or on the stage at ${spec.name} must be the presenter on record and registered in person. Any author may name the presenter until the presenter cutoff.`}});
    });
    schedule(local(fromOpening(52), '09:00'), function run() {
      const list = [...spec.files.main_poster];
      list[1] = list[1] === 'required' ? 'optional' : 'required';
      event(ed, iso(this.t), 'policy.publish', {edition_id: E, topic: 'files', presentation_type: 'main_poster', version: 2, effective_at: iso(this.t + 7 * DAY),
        rule: {text: `${filesText(spec.name, 'main_poster', list)} A presenter registered as virtual also uploads a recorded talk. This version changes the thumbnail to ${list[1]}.`,
          files: requirements(list), virtual_files: requirements(spec.virtual)}});
    });
    schedule(local(fromFirst(-26), '09:00'), function run() {
      const [w, h, orientation] = spec.board.workshop;
      event(ed, iso(this.t), 'policy.publish', {edition_id: E, topic: 'poster_boards', presentation_type: 'workshop_poster', version: 2, effective_at: iso(this.t),
        rule: {text: `${spec.name}: workshop boards are ${w + 10} cm wide and ${h + 5} cm high after a change of supplier. Posters are ${orientation}. Pins are provided.`, width_cm: w + 10, height_cm: h + 5, orientation}});
    });
    schedule(local(fromFirst(-20), '09:00'), function run() {
      const old = copies[0].data.editions.find(e => e.id === E).deadlines[spec.moved.deadline];
      event(ed, iso(this.t), 'deadline.move', {edition_id: E, deadline: spec.moved.deadline, new_time: iso(Date.parse(old) + spec.moved.days * DAY), reason: spec.moved.reason});
    });

    // registrations that change: two or three people on each of eight days
    [fromOpening(34), fromOpening(48), fromFirst(-45), fromFirst(-38), fromFirst(-29), fromFirst(-16), fromFirst(-7), fromFirst(-3)].forEach((date, d) => {
      const times = d % 2 ? ['09:10', '14:40', '16:05'] : ['11:20', '15:30'];
      times.forEach(time => schedule(local(date, time), function run() {
        const data = copies[0].data, row = new Map(data.registrations.filter(x => x.edition_id === E).map(x => [x.person_id, x.mode]));
        const authors = [...new Set(data.papers.filter(p => p.edition_id === E && p.status === 'accepted' && !isProtected(data, p)).flatMap(p => p.author_ids))].filter(id => !ed.protectedPeople.has(id));
        const u = r();
        const person_id = u < 0.15 ? r.pick(authors.filter(id => !row.has(id)).concat(authors.filter(id => row.get(id) === 'virtual'))) : r.pick(authors.filter(id => row.get(id) === 'in_person'));
        event(ed, iso(this.t), 'registration.update', {edition_id: E, person_id, mode: u < 0.15 ? 'in_person' : u < 0.75 ? 'virtual' : 'cancelled'});
      }));
    });

    // program revisions. `forced` names presentations a scenario wants moved.
    const published = revision => {
      for (const copy of present) {
        const rr = rngOf(`ack|${copy.account.key}|${E}|${revision}`);
        const date = addDays(iso(copies[0].clock).slice(0, 10), rr.int(1, 3));
        push(freeTime(date, rr), function run() { sitting(copy, iso(this.t), rr, u => acknowledge(u, ed)); });
      }
    };
    function revise(at, plan) {
      const data = copies[0].data, ix = P.index(data), rr = rngOf(`revision|${E}|${at}`);
      const inEdition = p => ix.papers.get(p.paper_id).edition_id === E;
      const pendingRequests = new Set(copies.flatMap(copy => copy.data.requests.filter(q => q.status === 'pending').map(q => q.presentation_id)));
      const movable = data.presentations.filter(p => inEdition(p) && p.format === 'poster' && p.session_id !== null && ix.sessions.get(p.session_id).kind === 'poster'
        && !isProtected(data, ix.papers.get(p.paper_id)) && !pendingRequests.has(p.id) && !ed.late.includes(p.paper_id));
      // Posters the present accounts have starred come first, so that their agendas change.
      const starred = [];
      for (const copy of present) {
        const mine = movable.filter(p => copy.data.stars.some(s => s.target_type === 'paper' && s.target_id === p.paper_id));
        starred.push(...rr.shuffle(mine).slice(0, plan.starred));
      }
      const chosen = [...new Set([...(plan.forced ? plan.forced(data) : []), ...starred])];
      for (const p of rr.shuffle(movable)) { if (chosen.length >= plan.moves) break; if (!chosen.includes(p)) chosen.push(p); }
      const taken = new Map(data.sessions.filter(s => s.edition_id === E).map(s => [s.id, new Set()]));
      for (const p of data.presentations) if (inEdition(p) && p.session_id !== null && p.board !== null) taken.get(p.session_id).add(p.board);
      const halls = data.sessions.filter(s => s.edition_id === E && s.kind === 'poster' && s.boards[0].prefix !== 'LB-');
      const moves = [];
      for (const p of chosen) {
        const target = rr.pick(halls.filter(s => s.id !== p.session_id));
        const board = rr.pick(P.boardLabels(target).filter(b => !taken.get(target.id).has(b)));
        taken.get(p.session_id).delete(p.board);
        taken.get(target.id).add(board);
        moves.push({presentation_id: p.id, session_id: target.id, board});
      }
      // Two talks of one oral session change places.
      for (let i = 0; i < plan.swaps; i += 1) {
        const session = rr.pick(data.sessions.filter(s => s.edition_id === E && s.kind === 'oral'));
        const talks = data.presentations.filter(p => p.session_id === session.id && p.format === 'talk' && !isProtected(data, ix.papers.get(p.paper_id))).sort((a, b) => byText(a.start, b.start));
        if (talks.length < 3 || moves.some(m => talks.some(t => t.id === m.presentation_id))) continue;
        const [a, b] = [talks[0], talks[2]];
        if (Date.parse(a.end) - Date.parse(a.start) !== Date.parse(b.end) - Date.parse(b.start)) continue;
        moves.push({presentation_id: a.id, session_id: session.id, start: b.start, end: b.end}, {presentation_id: b.id, session_id: session.id, start: a.start, end: a.end});
      }
      const moved = new Set(moves.map(m => ix.presentations.get(m.presentation_id).paper_id));
      const free = data.papers.filter(p => p.edition_id === E && p.status === 'accepted' && p.type === 'main_poster' && !isProtected(data, p) && !moved.has(p.id) && !ed.late.includes(p.id)
        && !pendingRequests.has(`pres-${p.id.slice(6)}-poster`));
      const withdrawals = [];
      if (plan.withdrawStarred) {
        const hit = free.find(p => present.some(copy => copy.data.stars.some(s => s.target_id === p.id)));
        if (hit) withdrawals.push(hit.id);
      }
      for (const p of rr.shuffle(free)) { if (withdrawals.length >= plan.withdrawals) break; if (!withdrawals.includes(p.id)) withdrawals.push(p.id); }
      const number = revisionOf(copies[0], E);
      event(ed, at, 'program.revise', {edition_id: E, expected_revision: number, moves, withdrawals, note: plan.note}, published);
      const posters = moves.filter(m => m.board !== undefined).length, talks = moves.length - posters;
      const parts = [`${posters} poster${posters === 1 ? '' : 's'} moved`, ...(talks ? [`${talks} talks changed time`] : []), ...(withdrawals.length ? [`${withdrawals.length} paper${withdrawals.length === 1 ? ' was' : 's were'} withdrawn`] : [])];
      const five = iso(Date.parse(at) + 5 * 60000);
      event(ed, five, 'announcement.publish', {id: `ann-${spec.key}-rev-${number + 1}`, edition_id: E, title: `Program revision ${number + 1}`,
        body: `Revision ${number + 1} of the ${spec.name} program is published: ${parts.join(', ')}. Check your agenda; the hub lists what changed for you.`});
    }
    const forced = ed.forcedMove = {list: []};
    schedule(local(fromOpening(38), '10:00'), function run() { revise(iso(this.t), {moves: r.int(10, 14), starred: 2, swaps: 1, withdrawals: 1, withdrawStarred: false, note: 'Rooms confirmed; posters rebalanced between sessions'}); });
    eventTimes.push(Date.parse(local(fromOpening(38), '10:05')));
    schedule(local(fromFirst(-33), '10:00'), function run() {
      revise(iso(this.t), {moves: r.int(8, 12), starred: 2, swaps: 0, withdrawals: r.int(2, 3), withdrawStarred: true, note: 'Withdrawals and requests from session chairs',
        forced: data => forced.list.map(id => data.presentations.find(p => p.id === id))});
    });
    eventTimes.push(Date.parse(local(fromFirst(-33), '10:05')));
    schedule(local(fromFirst(-10), '10:00'), function run() { event(ed, iso(this.t), 'chairs.review', {edition_id: E}, published); });
    schedule(local(fromFirst(-8), '10:00'), function run() { revise(iso(this.t), {moves: r.int(5, 8), starred: 1, swaps: 1, withdrawals: r.int(1, 2), withdrawStarred: false, note: 'Late changes before printing'}); });
    eventTimes.push(Date.parse(local(fromFirst(-8), '10:05')));

    // ---- what each account present at this edition does on its own
    for (const copy of present) {
      const rs = rngOf(`routine|${copy.account.key}|${E}`);
      act(copy, fromOpening(rs.int(2, 8)), 'first look', u => { starPapers(u, ed, u.r.int(9, 13)); starSession(u, ed, ['plenary']); });
      for (let d = rs.int(18, 26); fromOpening(d) < fromFirst(-6); d += rs.int(17, 26)) {
        act(copy, fromOpening(d), 'browse', u => { starPapers(u, ed, u.r.int(3, 6)); if (u.r() < 0.5) unstarOne(u, ed); if (u.r() < 0.4) starSession(u, ed, ['oral', 'workshop']); });
      }
      act(copy, fromFirst(0), 'first day', u => { starPapers(u, ed, u.r.int(1, 3)); starSession(u, ed, ['plenary', 'oral']); });
      act(copy, fromFirst(rs.int(1, Math.min(2, length))), 'during', u => { starPapers(u, ed, u.r.int(1, 2)); });
      act(copy, addDays(spec.last, rs.int(4, 12)), 'afterwards', u => { unstarOne(u, ed); if (u.r() < 0.5) unstarOne(u, ed); });
      // Files for the papers the account is an author of: first versions some weeks after the notices,
      // a second look shortly before the first upload deadline.
      (ed.own.get(copy.account.key) || []).forEach((mine, i) => {
        const paper = () => copy.data.papers.find(p => p.id === mine.paper_id);
        act(copy, fromOpening(rs.int(16, 34)), `files ${i}`, u => uploadMissing(u, ed, paper(), ['eposter', 'slides']));
        act(copy, fromFirst(Math.min(spec.deadlines.eposter, spec.deadlines.thumbnail) - rs.int(3, 9)), `files again ${i}`, u => {
          if (paper().status !== 'accepted') return;
          uploadMissing(u, ed, paper(), ['thumbnail', 'eposter', 'slides']);
          if (u.r() < 0.7) upload(u, ed, paper(), 'eposter');
        });
      });
    }
  }

  // ---- the scenarios: presenter changes, slot-change requests and the files that go with them
  const S = (accountKey, editionId) => {
    const copy = copyOf(accountKey), ed = editionOf(editionId), mine = ed.own.get(accountKey);
    return {copy, ed, spec: ed.spec, paper: i => copy.data.papers.find(p => p.id === mine[i].paper_id), day: n => addDays(ed.spec.first, n), opening: n => addDays(ed.spec.opened, n),
      me: copy.account.person.id, colleague: copy.account.colleague.id};
  };
  const request = (u, ed, pres, target, reason, travel) => u.call('requests.create', {presentation_id: pres.id, target_session_id: target.id, reason, ...(travel ? {travel} : {})});
  const slotStart = (u, pres) => Date.parse(u.ix().sessions.get(pres.session_id).start), slotEnd = (u, pres) => Date.parse(u.ix().sessions.get(pres.session_id).end);
  {
    // Tamsin, LEMMA 2025: hands her workshop poster to a colleague, then takes it back before the cutoff.
    const s = S('tamsin', 'lemma-2025');
    act(s.copy, s.day(-40), 'hand over', u => u.call('presenter.set', {paper_id: s.paper(1).id, person_id: s.colleague, note: 'My consortium talk is the same week; Idris will stand at the board.'}));
    act(s.copy, s.day(-8), 'take back', u => u.call('presenter.set', {paper_id: s.paper(1).id, person_id: s.me, note: 'Idris cannot travel after all.'}));
  }
  {
    // Tamsin, LEMMA 2026: arrives after her poster session has started; the chairs approve the move.
    const s = S('tamsin', 'lemma-2026');
    act(s.copy, s.day(-30), 'travel request', u => {
      const pres = posterOf(u, s.paper(0).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-' && byText(t.start, u.ix().sessions.get(pres.session_id).start) > 0) || otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-'),
        'travel', {direction: 'arrival', time: iso(slotStart(u, pres) + 45 * 60000)});
    });
    act(s.copy, s.day(-22), 'thumbnail', u => { if (upload(u, s.ed, s.paper(0), 'thumbnail')) u.call('deliverables.withdraw', {paper_id: s.paper(0).id, kind: 'thumbnail'}); });
  }
  {
    // Henrik, LEMMA 2025: a travel request whose time does not rule out his slot is declined; the first
    // author of another paper of his turns virtual and he names a presenter who is there in person.
    const s = S('henrik', 'lemma-2025');
    act(s.copy, s.day(-35), 'weak request', u => {
      const pres = posterOf(u, s.paper(1).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-'), 'travel', {direction: 'departure', time: iso(slotEnd(u, pres) + DAY)});
    });
    const at = instant(s.spec.zone, s.day(-22), '13:15');
    eventTimes.push(Date.parse(at));
    push(at, () => event(s.ed, at, 'registration.update', {edition_id: s.spec.id, person_id: s.paper(2).presenter_id, mode: 'virtual'}));
    act(s.copy, s.day(-18), 'name presenter', u => {
      const paper = s.paper(2), ix = u.ix();
      const other = paper.author_ids.find(id => id !== paper.presenter_id && id !== s.me && P.inPerson(ix, s.spec.id, id));
      u.call('presenter.set', {paper_id: paper.id, person_id: other || s.me, note: 'The first author now attends online.'});
    });
  }
  {
    // Henrik, LEMMA 2026: gives his talk to his student.
    const s = S('henrik', 'lemma-2026');
    act(s.copy, s.day(-25), 'talk to student', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.colleague, note: 'Leona did the work and should give the talk.'}));
  }
  {
    // Henrik, Hearthside 2026: files a request, then hands the poster over; the request does not pass on.
    const s = S('henrik', 'hearthside-2026');
    act(s.copy, s.day(-27), 'request', u => {
      const pres = posterOf(u, s.paper(0).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres), 'travel', {direction: 'arrival', time: iso(slotStart(u, pres) + 90 * 60000)});
    });
    act(s.copy, s.day(-21), 'hand over', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.colleague, note: 'I arrive too late for the session; Leona presents.'}));
  }
  {
    // Priyanka, Solstice 2025: withdraws a wrong e-poster and uploads the right one; later a colleague presents.
    const s = S('priyanka', 'solstice-2025');
    act(s.copy, s.day(-20), 'wrong file', u => {
      const slot = u.call('deliverables.list', {paper_id: s.paper(0).id}).slots.find(x => x.kind === 'eposter');
      if (slot.status !== 'on_file') upload(u, s.ed, s.paper(0), 'eposter');
      u.call('deliverables.withdraw', {paper_id: s.paper(0).id, kind: 'eposter'});
      upload(u, s.ed, s.paper(0), 'eposter');
    });
    act(s.copy, s.day(-9), 'colleague presents', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.colleague, note: 'I am needed at a product review that week.'}));
  }
  {
    // Priyanka, Hearthside 2025: leaves before her poster session ends; the chairs approve the move.
    const s = S('priyanka', 'hearthside-2025');
    act(s.copy, s.day(-28), 'leaves early', u => {
      const pres = posterOf(u, s.paper(0).id), ix = u.ix(), talkAt = ix.sessions.get(u.data.presentations.find(p => p.paper_id === s.paper(0).id && p.format === 'talk').session_id);
      const earlier = t => t.boards[0].prefix !== 'LB-' && byText(t.end, ix.sessions.get(pres.session_id).start) <= 0 && !(Date.parse(t.start) < Date.parse(talkAt.end) && Date.parse(talkAt.start) < Date.parse(t.end));
      request(u, s.ed, pres, otherSession(u, s.ed, pres, earlier) || otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-'), 'travel', {direction: 'departure', time: iso(slotStart(u, pres) + 30 * 60000)});
    });
  }
  {
    // Priyanka, Solstice 2026: two posters of hers in one block; the chairs move one.
    const s = S('priyanka', 'solstice-2026');
    act(s.copy, s.day(-30), 'clash', u => {
      const pres = posterOf(u, s.paper(1).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-'), 'presenter_clash');
    });
  }
  {
    // Marcus, Solstice 2025: his registration turns virtual, so the rule asks him for a recorded talk;
    // he files a request and withdraws it, then names a colleague who is there in person.
    const s = S('marcus', 'solstice-2025');
    const at = instant(s.spec.zone, s.opening(60), '15:20');
    eventTimes.push(Date.parse(at));
    push(at, () => event(s.ed, at, 'registration.update', {edition_id: s.spec.id, person_id: s.me, mode: 'virtual'}));
    act(s.copy, s.opening(64), 'recording', u => { uploadMissing(u, s.ed, s.paper(0), ['eposter', 'thumbnail', 'recording']); });
    act(s.copy, s.day(-40), 'request', u => {
      const pres = posterOf(u, s.paper(0).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres, t => t.boards[0].prefix !== 'LB-'), 'travel', {direction: 'arrival', time: iso(slotStart(u, pres) + 60 * 60000)});
    });
    act(s.copy, s.day(-36), 'withdraw request', u => u.call('requests.withdraw', {id: u.data.requests.find(q => q.status === 'pending').id}));
    act(s.copy, s.day(-24), 'colleague presents', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.colleague, note: 'I attend online; Sille stands at the board.'}));
  }
  {
    // Marcus, Solstice 2026: names a clash the program does not show; declined.
    const s = S('marcus', 'solstice-2026');
    act(s.copy, s.day(-28), 'no clash', u => {
      const pres = posterOf(u, s.paper(0).id), here = u.ix().sessions.get(pres.session_id);
      const target = u.data.sessions.filter(t => t.edition_id === s.spec.id && t.kind === 'workshop' && t.id !== here.id).sort((a, b) => byText(a.id, b.id))[0];
      request(u, s.ed, pres, target, 'presenter_clash');
    });
  }
  {
    // Dara, Hearthside 2025: asks to move into the late-breaking session, which has no free board.
    const s = S('dara', 'hearthside-2025');
    act(s.copy, s.day(-30), 'full session', u => {
      const pres = posterOf(u, s.paper(0).id);
      request(u, s.ed, pres, u.ix().sessions.get(s.ed.shape.lb.id), 'travel', {direction: 'arrival', time: iso(slotStart(u, pres) + 60 * 60000)});
    });
  }
  {
    // Dara, Hearthside 2026: the program moves her poster while her request is pending; later she
    // hands the poster to a colleague and takes it back.
    const s = S('dara', 'hearthside-2026');
    s.ed.forcedMove.list.push(`pres-${s.ed.own.get('dara')[0].paper_id.slice(6)}-poster`);
    act(s.copy, s.day(-40), 'request', u => {
      const pres = posterOf(u, s.paper(0).id);
      request(u, s.ed, pres, otherSession(u, s.ed, pres), 'travel', {direction: 'arrival', time: iso(slotStart(u, pres) + 120 * 60000)});
    });
    act(s.copy, s.day(-19), 'hand over', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.colleague, note: 'Jun covers the poster while I am at the consortium.'}));
    act(s.copy, s.day(-7), 'take back', u => u.call('presenter.set', {paper_id: s.paper(0).id, person_id: s.me, note: 'The consortium schedule changed; I can present.'}));
  }

  // ---- run. After a presenter change, the other copies get the changed paper record.
  const presenterState = copy => new Map(copy.data.papers.map(p => [p.id, p.presenter_history.length]));
  while (queue.length && queue[0].t <= until) {
    const step = queue.shift();
    const before = copies.map(presenterState);
    step.run();
    copies.forEach((copy, i) => {
      for (const paper of copy.data.papers) {
        if ((before[i].get(paper.id) ?? 0) === paper.presenter_history.length) continue;
        for (const other of copies) {
          if (other === copy) continue;
          const twin = other.data.papers.find(p => p.id === paper.id);
          if (twin.presenter_history.length === paper.presenter_history.length) continue;
          Object.assign(twin, {presenter_id: paper.presenter_id, presenter_history: clone(paper.presenter_history)});
          validate(other);
        }
      }
    });
  }

  // ---- the five copies hold the same conference data: what is stored once is equal in all of them
  const opened = editions.filter(ed => Date.parse(ed.opened) <= until);
  const conference = copy => JSON.stringify(opened.map(ed => editionFile(copy.data, ed.spec.id)));
  const reference = conference(copies[0]);
  for (const copy of copies) if (conference(copy) !== reference) throw new Error(`the conference data of ${copy.account.key} differs from that of ${copies[0].account.key}`);
  return {editions: opened, copies, events};
}

// ---------------------------------------------------------------- what is written
// One edition's conference data, as every account's copy ends with it.
function editionFile(data, id) {
  const papers = data.papers.filter(p => p.edition_id === id), ids = new Set(papers.map(p => p.id));
  const registrations = data.registrations.filter(x => x.edition_id === id);
  const named = new Set([...registrations.map(x => x.person_id), ...papers.flatMap(p => [...p.author_ids, p.presenter_id, ...p.presenter_history.flatMap(h => [h.from_person_id, h.to_person_id, h.by_person_id])])]);
  return {schema: 'posterloft.evaluation.edition.v1', edition: data.editions.find(e => e.id === id), rooms: data.rooms.filter(x => x.edition_id === id), sessions: data.sessions.filter(x => x.edition_id === id),
    people: data.people.filter(person => named.has(person.id)).sort((a, b) => byText(a.id, b.id)), registrations, papers, presentations: data.presentations.filter(p => ids.has(p.paper_id)),
    policies: data.policies.filter(x => x.edition_id === id), revisions: data.revisions.filter(x => x.edition_id === id), announcements: data.announcements.filter(x => x.edition_id === id)};
}
function accountFile(copy) {
  const opened = new Set(copy.data.editions.map(e => e.id));
  const out = {schema: 'posterloft.evaluation.account.v1', account_id: copy.data.account_id, owner_person_id: copy.data.owner_person_id, role: copy.account.role,
    edition_ids: copy.editions.filter(id => opened.has(id))};
  for (const name of ACCOUNT_KEYS) out[name] = copy.data[name];
  return out;
}
function bindingOf(copy, seed) {
  const me = copy.account.person.id, mine = seed.papers.filter(p => p.author_ids.includes(me) || p.presenter_id === me);
  const sessions = seed.presentations.filter(p => mine.some(m => m.id === p.paper_id) && p.session_id !== null).map(p => p.session_id);
  return {...copy.binding, objects: {[APP]: [...mine.map(p => p.id), ...new Set(sessions)]}};
}

// A compact, line-per-record form: an array of records takes one line per record.
function serialize(value) {
  const lines = Object.entries(value).map(([name, v]) => (Array.isArray(v) && v.length && typeof v[0] === 'object'
    ? `${JSON.stringify(name)}: [\n${v.map(x => JSON.stringify(x)).join(',\n')}\n]` : `${JSON.stringify(name)}: ${JSON.stringify(v)}`));
  return `{\n${lines.join(',\n')}\n}\n`;
}
const pretty = value => JSON.stringify(value, null, 2) + '\n';

// ---------------------------------------------------------------- the manifest and the coverage report
const MONTHS = (() => { const out = []; for (let y = 2025; y <= 2026; y += 1) for (let m = 1; m <= 12; m += 1) out.push(`${y}-${pad(m)}`); return out; })();
const inWindow = date => byText(date, FROM) >= 0 && byText(date, TO) <= 0;
const utcDate = value => new Date(Date.parse(value)).toISOString().slice(0, 10);

function coverageOf(editionFiles, accountFiles, hashes) {
  const rows = [];
  for (const [key, account] of Object.entries(accountFiles)) for (const a of account.activity) rows.push({kind: 'activity', of: key, date: utcDate(a.at)});
  for (const ed of Object.values(editionFiles)) {
    for (const rv of ed.revisions) rows.push({kind: 'revision', of: ed.edition.id, date: utcDate(rv.published_at)});
    for (const p of ed.policies) rows.push({kind: 'rule_version', of: ed.edition.id, date: utcDate(p.published_at)});
    for (const a of ed.announcements) rows.push({kind: 'announcement', of: ed.edition.id, date: utcDate(a.published_at)});
  }
  const counted = rows.filter(row => inWindow(row.date)), dates = [...new Set(counted.map(row => row.date))].sort(byText);
  const byMonth = MONTHS.map(month => {
    const of = counted.filter(row => row.date.startsWith(month));
    return {month, records: of.length, distinct_dates: new Set(of.map(row => row.date)).size, by_kind: count(of.map(row => row.kind)),
      editions: [...new Set(of.filter(row => row.kind !== 'activity').map(row => row.of))].sort(byText), accounts: [...new Set(of.filter(row => row.kind === 'activity').map(row => row.of))].sort(byText),
      real: 0, synthetic: of.length};
  });
  let gap = {after: null, before: null, days_without_records: 0};
  const all = [FROM, ...dates, TO];
  for (let i = 1; i < all.length; i += 1) {
    const days = daysBetween(all[i - 1], all[i]) - (i === 1 || i === all.length - 1 ? 0 : 1);
    if (days > gap.days_without_records) gap = {after: all[i - 1], before: all[i], days_without_records: days};
  }
  const eds = Object.values(editionFiles), accounts = Object.entries(accountFiles);
  const flat = name => accounts.flatMap(([, a]) => a[name]);
  const papers = eds.flatMap(e => e.papers);
  return {
    schema: 'posterloft.evaluation-coverage/0.1',
    scope: `Environment evaluation data of Posterloft ${TOOL_VERSION}: six editions in data/evaluation/editions/ and five accounts in data/evaluation/accounts/. Not a Task history.`,
    window: {from: FROM, to: TO},
    counting_timezone: 'Etc/UTC',
    date_field: 'activity[].at of the five accounts, and published_at of each edition\'s program revisions, rule versions and announcements.',
    rule: 'Each record counts once, on the UTC date of its time. A conference record counts once however many accounts see it. A date counts once however many records fall on it. Records outside the window are excluded and counted below.',
    provenance: {
      synthetic: 'Every record. Structure, people, schedules, rules, announcements and every account\'s history are generated by dev/generate-evaluation.cjs through this package\'s own tool and event handlers. Titles and abstracts were drafted by a language model from an invented topic list and are frozen in data/evaluation/text/.',
      real: 'No record. Two sources are inputs: the reference site\'s public program pages give the poster and oral grid, the upload standings and the printed poster sizes of the December 2026 edition (anchor/reference-program.json); the IANA Time Zone Database gives every UTC offset (anchor/time-zones.json).',
      mixed: 'None.',
    },
    sources: [
      {source_id: 'generated', kind: 'synthetic', records: counted.length, distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1), role: 'All counted records.'},
      {source_id: 'drafted-text', kind: 'synthetic', records: 0, distinct_dates: 0, file: 'text/', role: `Titles and abstracts of ${papers.length} papers; they carry no date of their own.`},
      {source_id: 'reference-program', kind: 'collected', records: 0, distinct_dates: 0, file: 'anchor/reference-program.json', retrieved_on: PROGRAM_ANCHOR.sources[0].retrieved_at.slice(0, 10),
        role: 'The poster and oral blocks of hearthside-2026, its upload standings, recording deadline and printed poster sizes.'},
      {source_id: 'iana-tzdb', kind: 'collected', records: 0, distinct_dates: 0, file: 'anchor/time-zones.json', retrieved_on: ZONE_ANCHOR.source.retrieved_at.slice(0, 10),
        role: `Every edition's utc_offsets (release ${ZONE_ANCHOR.source.release}).`},
    ],
    totals: {records: rows.length, counted: counted.length, excluded_before_window: rows.filter(row => byText(row.date, FROM) < 0).length, excluded_after_window: rows.filter(row => byText(row.date, TO) > 0).length,
      distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1), months_with_records: byMonth.filter(m => m.records > 0).length, real_records: 0, synthetic_records: counted.length,
      by_kind: count(counted.map(row => row.kind))},
    gaps: {months_without_records: byMonth.filter(m => m.records === 0).map(m => m.month), longest_run_without_records: gap},
    by_month: byMonth,
    records: {
      editions: eds.length, papers: papers.length, sessions: sum(eds, e => e.sessions.length), presentations: sum(eds, e => e.presentations.length), rooms: sum(eds, e => e.rooms.length),
      people: new Set(eds.flatMap(e => e.people.map(person => person.id))).size, registrations: sum(eds, e => e.registrations.length),
      paper_types: count(papers.map(p => p.type)), papers_withdrawn: papers.filter(p => p.status === 'withdrawn').length, session_kinds: count(eds.flatMap(e => e.sessions.map(s => s.kind))),
      revisions: sum(eds, e => e.revisions.length), rule_versions: sum(eds, e => e.policies.length), announcements: sum(eds, e => e.announcements.length),
      presenter_changes: sum(papers, p => p.presenter_history.length), stars: flat('stars').length, files: flat('deliverables').length, file_versions: sum(flat('deliverables'), d => d.versions.length),
      requests: flat('requests').length, request_statuses: count(flat('requests').map(q => q.status)), decline_reasons: count(flat('requests').filter(q => q.decline_reason).map(q => q.decline_reason)),
      calendar_entries: flat('calendar_entries').length, notices: flat('notices').length, receipts: flat('activity').length,
    },
    editions: eds.map(e => ({edition_id: e.edition.id, name: e.edition.name, timezone: e.edition.timezone, starts_on: e.edition.starts_on, ends_on: e.edition.ends_on, opened: utcDate(e.revisions[0].published_at),
      papers: e.papers.length, sessions: e.sessions.length, people: e.people.length, revisions: e.revisions.length, rule_versions: e.policies.length, announcements: e.announcements.length,
      withdrawn: e.papers.filter(p => p.status === 'withdrawn').length, last_record: [...e.announcements.map(a => a.published_at), ...e.revisions.map(rv => rv.published_at)].map(utcDate).sort(byText).at(-1)})),
    accounts: accounts.map(([key, a]) => ({key, account_id: a.account_id, role: a.role, edition_ids: a.edition_ids, receipts: a.activity.length, stars: a.stars.length, files: a.deliverables.length,
      file_versions: sum(a.deliverables, d => d.versions.length), requests: count(a.requests.map(q => q.status)), notices: a.notices.length, calendar_entries: a.calendar_entries.length,
      presenter_changes: sum(papers, p => p.presenter_history.filter(h => h.by_person_id === a.owner_person_id).length),
      first_receipt: a.activity.map(x => utcDate(x.at)).sort(byText)[0], last_receipt: a.activity.map(x => utcDate(x.at)).sort(byText).at(-1)})),
    exclusions: [
      'LEMMA 2025 opens in November 2024 (its cycle runs from November to April). Its records before the window are delivered, because they are the start of that edition, and are not counted.',
      'The history stops at 2026-12-31T23:59:59Z. Hearthside 2026 would post two more notices in January 2027; they are not generated, so no delivered record is later than the window.',
      'Notices, stars, files, requests and calendar entries carry their own times; each of them comes with a receipt or with a conference record, so only receipts and conference records are counted.',
      'Sessions, talks and deadlines are plans, not records, and are not counted.',
    ],
    files: hashes,
    reproduce: 'cd apps/posterloft && node dev/generate-evaluation.cjs --check  (rebuilds every file in memory and compares bytes; without --check it writes what changed)',
  };
}

function datasetOf(coverage, text) {
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'posterloft-evaluation',
    version: TOOL_VERSION,
    description: `Evaluation data for Posterloft covering ${FROM} through ${TO}: three invented conference series with two editions each (data/evaluation/editions/), seen from five attendee accounts `
      + '(data/evaluation/accounts/, bindings in data/evaluation/bindings/). Each edition opens with its accepted papers and a provisional program; every later record is made by running the App\'s own tool and '
      + 'event handlers in time order. dev/evaluation-seed.cjs assembles an account\'s seed from its own records and the editions it takes part in. Two real sources are inputs, not records: the reference '
      + 'site\'s public program pages give the grid and the file standings of the December 2026 edition, and the IANA Time Zone Database gives the UTC offsets. No conference, paper, person or institution is real. '
      + 'The smoke fixture is described separately in contribution/dataset.json.',
    record_source_ids: ['generated', 'drafted-text'],
    sources: [
      {source_id: 'generated', kind: 'synthetic', description: 'Invented editions, rooms, sessions, people, affiliations, registrations, rules, announcements, program revisions and the histories of five accounts, produced by a deterministic script through the App\'s own tools and events.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'deterministic script', tool: 'dev/generate-evaluation.cjs', tool_version: TOOL_VERSION, seed: null,
          parameters: {window: {from: FROM, to: TO}, counting_timezone: 'Etc/UTC', editions: L.EDITIONS.map(e => e.id), accounts: L.ACCOUNTS.map(a => a.key), choices: 'A generator seeded by a text label for each decision; no random source.'}}},
      {source_id: 'drafted-text', kind: 'synthetic', description: `The titles and abstracts of the ${coverage.records.papers} papers, drafted offline by a language model from the invented topic list in data/evaluation/text/topics.json and frozen in data/evaluation/text/. data/evaluation/text/README.md holds the prompt.`,
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'language model', tool: text.model_id, tool_version: text.model_id, seed: null, parameters: {drafted_on: text.drafted_on, prompt: 'data/evaluation/text/README.md', topics: 'data/evaluation/text/topics.json', papers_per_topic: TOPICS.papers_per_topic}}},
      {source_id: 'reference-program', kind: 'collected', description: 'Facts transcribed by hand from public pages of the reference conference site for its December 2026 edition: the days, the start and end of each poster and oral block, how many sessions run at once, which uploads are asked for or recommended and when, and the printed poster sizes. Used for hearthside-2026 only. No record is taken from it.',
        uri: PROGRAM_ANCHOR.sources[0].url, license: 'Facts only; whether the transcription is acceptable to the site is left for human review (see the anchor\'s terms).', usage: 'review_required',
        collection: {method: 'Read from the public pages in a browser, not signed in, and transcribed; see data/evaluation/anchor/reference-program.json.', collected_at: PROGRAM_ANCHOR.sources[0].retrieved_at}, generation: null},
      {source_id: 'iana-tzdb', kind: 'collected', description: `The IANA Time Zone Database, release ${ZONE_ANCHOR.source.release}: the UTC offsets of the six editions' zones from 2024-07-01 to 2027-07-01. Every edition's utc_offsets is its zone's table. No record is taken from it.`,
        uri: ZONE_ANCHOR.source.uri, license: 'Public domain', usage: 'permitted', collection: {method: `${ZONE_ANCHOR.source.read_with} See data/evaluation/anchor/time-zones.json.`, collected_at: ZONE_ANCHOR.source.retrieved_at}, generation: null},
    ],
    transformations: [
      'Times are stored in UTC. An edition\'s local time comes from the offset table in its record, which is the anchor\'s table for its zone.',
      'Each edition\'s conference data is kept once, in data/evaluation/editions/. An account\'s seed is assembled from its own records and the editions it takes part in; each account was simulated against all six editions.',
      'A presenter change is one account\'s write; the changed paper record is copied into the other accounts\' view of the edition. A review run that approves a request reaches the other accounts as the program revision it publishes.',
      'The December 2026 edition takes its poster and oral blocks from the program anchor. Its tutorials, consortium and workshops lie on the day before and the day after and are invented.',
    ],
    expected_counts: {records: coverage.records.papers + coverage.records.sessions, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of the realism and variation of the synthetic program and of the drafted titles and abstracts, of the transcribed anchor against its sources, and of reuse permissions.'},
  };
}

function markdownOf(c, coverageHash) {
  const row = cells => `| ${cells.join(' | ')} |`;
  const kinds = k => Object.entries(k).map(([name, n]) => `${name} ${n}`).join(', ') || 'none';
  return [
    '# Posterloft evaluation data: coverage report', '',
    'Written by `node dev/generate-evaluation.cjs` from the delivered files (do not edit by hand). The same numbers are in [`coverage.json`](coverage.json).', '',
    `- Scope: ${c.scope}`, `- Window: ${c.window.from} to ${c.window.to}, counted in ${c.counting_timezone}.`, `- Date field: ${c.date_field}`, `- Rule: ${c.rule}`, `- Reproduce: \`${c.reproduce.split('  ')[0]}\``, '',
    '## Provenance', '', `- Synthetic: ${c.provenance.synthetic}`, `- Real: ${c.provenance.real}`, `- Mixed: ${c.provenance.mixed}`, '',
    row(['Source', 'Kind', 'Counted records', 'Distinct dates', 'Role']), row([':---', ':---', '---:', '---:', ':---']),
    ...c.sources.map(s => row([`\`${s.source_id}\``, s.kind, s.records, s.distinct_dates, s.role])), '',
    '## Totals', '',
    `- ${c.totals.counted} of ${c.totals.records} dated records counted, on ${c.totals.distinct_dates} distinct dates, from ${c.totals.earliest} to ${c.totals.latest}: ${kinds(c.totals.by_kind)}.`,
    `- ${c.totals.months_with_records} of 24 months have records; months without records: ${c.gaps.months_without_records.join(', ') || 'none'}. Longest run of days without a record: ${c.gaps.longest_run_without_records.days_without_records}, between ${c.gaps.longest_run_without_records.after} and ${c.gaps.longest_run_without_records.before}.`,
    `- Excluded: ${c.totals.excluded_before_window} before the window, ${c.totals.excluded_after_window} after it. Real records: ${c.totals.real_records}; synthetic: ${c.totals.synthetic_records}.`,
    `- Conference data: ${c.records.editions} editions, ${c.records.papers} papers (${kinds(c.records.paper_types)}; ${c.records.papers_withdrawn} withdrawn), ${c.records.sessions} sessions (${kinds(c.records.session_kinds)}), ${c.records.presentations} presentations, ${c.records.people} people, ${c.records.registrations} registrations, ${c.records.revisions} program revisions, ${c.records.rule_versions} rule versions, ${c.records.announcements} announcements, ${c.records.presenter_changes} presenter changes.`,
    `- Account data: ${c.records.receipts} receipts, ${c.records.stars} stars, ${c.records.files} file slots with ${c.records.file_versions} versions, ${c.records.requests} slot-change requests (${kinds(c.records.request_statuses)}; declined for ${kinds(c.records.decline_reasons)}), ${c.records.notices} notices, ${c.records.calendar_entries} calendar entries.`, '',
    '## By month', '',
    row(['Month', 'Records', 'Distinct dates', 'Kinds', 'Editions', 'Accounts', 'Real', 'Synthetic']), row([':---', '---:', '---:', ':---', ':---', ':---', '---:', '---:']),
    ...c.by_month.map(m => row([m.month, m.records, m.distinct_dates, kinds(m.by_kind), m.editions.join(', ') || 'none', m.accounts.join(', ') || 'none', m.real, m.synthetic])), '',
    '## Editions', '',
    row(['Edition', 'Zone', 'Days', 'Opened', 'Last record', 'Papers', 'Withdrawn', 'Sessions', 'People', 'Revisions', 'Rule versions', 'Announcements']),
    row([':---', ':---', ':---', ':---', ':---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...c.editions.map(e => row([`\`${e.edition_id}\``, e.timezone, `${e.starts_on} to ${e.ends_on}`, e.opened, e.last_record, e.papers, e.withdrawn, e.sessions, e.people, e.revisions, e.rule_versions, e.announcements])), '',
    '## Accounts', '',
    row(['Account', 'Role', 'Editions', 'Receipts', 'From', 'To', 'Stars', 'File versions', 'Presenter changes', 'Requests', 'Notices']),
    row([':---', ':---', ':---', '---:', ':---', ':---', '---:', '---:', '---:', ':---', '---:']),
    ...c.accounts.map(a => row([`\`${a.key}\``, a.role, a.edition_ids.join(', '), a.receipts, a.first_receipt, a.last_receipt, a.stars, a.file_versions, a.presenter_changes, kinds(a.requests), a.notices])), '',
    '## What is not counted', '', ...c.exclusions.map(x => `- ${x}`), '',
    '## Files', '', row(['File', 'SHA-256']), row([':---', ':---']), ...Object.entries(c.files).map(([file, hash]) => row([`\`${file}\``, `\`${hash}\``])), row(['`coverage.json`', `\`${coverageHash}\``]), '',
  ].join('\n');
}

// ---------------------------------------------------------------- build, check, write
function build(until = WINDOW_END) {
  const {editions, copies, events} = simulate(until);
  const files = {}, text = {}, editionFiles = {}, accountFiles = {}, seeds = {}, bindings = {};
  const open = new Set(editions.map(ed => ed.spec.id));
  for (const spec of L.EDITIONS) if (open.has(spec.id)) editionFiles[spec.id] = editionFile(copies[0].data, spec.id);
  for (const copy of copies) accountFiles[copy.account.key] = accountFile(copy);
  for (const [id, value] of Object.entries(editionFiles)) text[`editions/${id}.json`] = serialize(value);
  for (const copy of copies) {
    const key = copy.account.key;
    text[`accounts/${key}.json`] = serialize(accountFiles[key]);
    seeds[key] = assemble(accountFiles[key], editionFiles);
    bindings[key] = bindingOf(copy, seeds[key]);
    text[`bindings/${key}.json`] = pretty(bindings[key]);
  }
  text['events.json'] = serialize({schema: 'posterloft.evaluation.events.v1',
    what: 'Every Infra event of the history, in the order it was applied. It is a record of what each conference did, not a script: the accounts\' own tool calls lie between the events. '
      + 'decided_for names the accounts whose requests a review run decided. A revision that a review run published in one account\'s instance reaches the other four as the program.revise event that follows it (mirrors, not_applied_to).',
    events});
  const hashes = Object.fromEntries(Object.entries(text).map(([rel, body]) => [rel, sha256(Buffer.from(body, 'utf8'))]));
  const coverage = coverageOf(editionFiles, accountFiles, hashes);
  const drafted = readJson('text/provenance.json');
  text['dataset.json'] = pretty(datasetOf(coverage, drafted));
  text['coverage.json'] = pretty(coverage);
  text['coverage.md'] = markdownOf(coverage, sha256(Buffer.from(text['coverage.json'], 'utf8')));
  for (const rel of Object.keys(text)) files[rel] = text[rel];
  return {files, coverage, seeds, bindings, editionFiles, accountFiles, events};
}
// Files in the generated folders that the generator did not produce.
function strays(files) {
  const out = [];
  for (const folder of ['editions', 'accounts', 'bindings']) {
    const dir = path.join(DIR, folder);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).sort(byText)) if (!(`${folder}/${name}` in files)) out.push(`${folder}/${name}`);
  }
  return out;
}

if (require.main === module && process.argv.includes('--as-of')) {
  const option = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
  const time = Date.parse(option('--as-of')), key = option('--account'), keys = L.ACCOUNTS.map(a => a.key);
  if (Number.isNaN(time) || time > WINDOW_END || !keys.includes(key)) {
    console.error(`usage: node dev/generate-evaluation.cjs --as-of <time, not after ${TO}T23:59:59Z> --account <${keys.join('|')}> [--binding]`);
    process.exit(2);
  }
  const {seeds, bindings, accountFiles} = build(time);
  if (!accountFiles[key].edition_ids.length) { console.error(`${key} takes part in no edition that had opened by ${new Date(time).toISOString()}`); process.exit(2); }
  process.stdout.write(JSON.stringify(process.argv.includes('--binding') ? bindings[key] : seeds[key]) + '\n');
} else if (require.main === module) {
  const check = process.argv.includes('--check');
  const {files, coverage} = build();
  let drift = 0, written = 0;
  for (const [rel, body] of Object.entries(files)) {
    const file = path.join(DIR, rel);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === body) continue;
    if (check) { console.error(`drift: data/evaluation/${rel}`); drift += 1; } else { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, body); written += 1; }
  }
  const extra = strays(files);
  for (const rel of extra) console.error(`not generated: data/evaluation/${rel} (remove it by hand)`);
  if (drift || extra.length) process.exit(1);
  const t = coverage.totals, n = coverage.records;
  console.log(`${check ? 'checked' : `wrote ${written} of`} ${Object.keys(files).length} files: ${n.editions} editions, ${n.papers} papers, ${n.sessions} sessions, ${coverage.accounts.length} accounts, `
    + `${t.counted} dated records on ${t.distinct_dates} distinct dates (${t.earliest} to ${t.latest}), ${t.months_with_records} of 24 months`);
}

module.exports = {build, strays, coverageOf, datasetOf, markdownOf, serialize, pretty, instant, PLANNED, FROM, TO, WINDOW_END, ZONES, PHONE_LIKE};
