'use strict';
// Provenance labels of a fixture (fixtures/provenance/<fixture>.json): every
// group, venue and event is labelled real, mixed or synthetic with the source
// it comes from, and the mixed and synthetic ones say why. The other record
// kinds (members and everything they do) are synthetic as a whole, for the
// reason given under `synthetic`. Written by scripts/generate-fixture.cjs.
const REAL = require('./real-listings.cjs');

const ANCHOR_SOURCE = 'cambridge-open-data-2026';
const DEFINITIONS = [
  ['real', 'every published field comes from the source named; the record ID is set by the generator'],
  ['mixed', 'part of the record comes from the source named and part is inferred or made up, as its note says'],
  ['synthetic', 'made up by the scripts in scripts/ (hand-written specs and a fixed-seed generator)'],
];
const SYNTHETIC_KINDS = ['members', 'memberships', 'rsvps', 'posts', 'sheets', 'swaps', 'deliveries', 'mail.messages'];
const SYNTHETIC_NOTE = 'Members and what they do (joins, RSVPs, posts and replies, sign-up claims, swaps, notifications and the user\'s Mail) are account activity of private people: no public listing has it, and real people\'s data is not used. All of it is made up.';

// A rehearsal week inside one of the listed terms of the chorus class.
const inTerm = (series, date) => (series.terms || []).some(t => t.from <= date && date <= t.to);

function eventLabel(key, e, {basis, anchored, clock}) {
  const f = REAL.fixture(key);
  const a = anchored.find(x => x.event_id === e.id);
  if (a) {
    const fields = ['date', a.kept.start && 'local start', a.kept.end && 'end', a.kept.capacity && 'capacity'].filter(Boolean);
    return {label: 'mixed', sources: [ANCHOR_SOURCE], note: `${fields.join(', ')} from one public event record (${a.record.source} ${a.record.source_record_id}); group, title, venue, description and RSVPs made up.`};
  }
  const b = basis[e.id];
  if (b && b.basis === 'record') {
    const r = f.events[b.key];
    const fields = r.real_fields.map(x => (x === 'start' ? 'local start' : x)).join(', ').replace(/, ([^,]*)$/, ' and $1');
    return {label: 'mixed', sources: [r.source_id], record: r.record,
      note: `${fields[0].toUpperCase() + fields.slice(1)} from a "${r.kind}" record (${r.area}); title, venue, description, capacity, host and RSVPs made up${r.real_fields.includes('start') ? '' : ', and the times set by hand'}.`};
  }
  if (b && b.basis === 'series') {
    const [g] = b.key.split('|');
    const monthly = f.series[g + '|monthly'];
    if (monthly) return {label: 'mixed', sources: [monthly.source_id],
      note: `Weekday, ${monthly.start} start and ${monthly.end} end from a branch library's monthly book discussion (${monthly.rule}); the day is that month's ${monthly.rule.split(' of ')[0]}. Book, venue, description and RSVPs made up.`};
    const series = Object.entries(f.series).find(([k]) => k.startsWith(g + '|'))[1];
    const date = e.start.slice(0, 10);
    return inTerm(series, date)
      ? {label: 'mixed', sources: [series.source_id], note: `Weekday, ${series.start} start and ${series.end} end from the community chorus class listing; this week is inside a term, inferred from the listed term pattern and concert dates. Venue, description and RSVPs made up.`}
      : {label: 'synthetic', sources: [], note: 'A week outside the chorus class terms (it has no summer term); kept at the term hours, made up.'};
  }
  const date = e.start.slice(0, 10);
  if (Date.parse(e.start) > Date.parse(clock)) return {label: 'synthetic', sources: [], note: date > '2026-12-31'
    ? 'Upcoming event after 2026, later than any listing; written by hand for the tasks, with its ID pinned.'
    : 'Upcoming event after the fixture clock, written by hand for the tasks and the example scenario, with its ID pinned.'};
  if (!f.groups[e.group_id]?.source_id) return {label: 'synthetic', sources: [], note: 'The group has no real programme listing (see its label); written by hand.'};
  return {label: 'synthetic', sources: [], note: 'No listing of the same kind near this date fits (scripts/fixtures/real/extract-listings.py, RULES); written by hand.'};
}

function labels(fx) {
  const f = REAL.fixture(fx.key), data = fx.data;
  const groups = data.groups.map(g => {
    const m = f.groups[g.id];
    return [g.id, m?.source_id
      ? {label: 'mixed', sources: [m.source_id], note: `Topic, cadence and season from ${m.model.charAt(0).toLowerCase() + m.model.slice(1).replace(/\.$/, '')}. Name, description wording, organiser and members made up.`}
      : {label: 'synthetic', sources: [], note: m?.note || 'No public programme like it was found; made up.'}];
  });
  const venueNames = [...new Set(data.events.map(e => e.venue))].sort();
  const venues = venueNames.map(v => {
    const m = f.venues[v];
    return [v, m?.source_id
      ? {label: 'mixed', sources: [m.source_id], note: `Kind of place (${m.type}) and area (${m.area}) from the listings; name and address made up.`}
      : {label: 'synthetic', sources: [], note: 'A home, a building room or a place no listing of the source covers; made up.'}];
  });
  const events = [...data.events].sort((a, b) => a.id.localeCompare(b.id)).map(e => [e.id, eventLabel(fx.key, e, {basis: fx.basis || {}, anchored: fx.anchored || [], clock: fx.clock})]);
  return {fixture: fx.key, schema: 'stoopside.provenance-labels.v1', definitions: DEFINITIONS,
    sources: ['scripts/fixtures/real/provenance.json', 'scripts/fixtures/real/cambridge-events-2026.json (source ' + ANCHOR_SOURCE + ')'],
    groups, venues, events, synthetic: {kinds: SYNTHETIC_KINDS, note: SYNTHETIC_NOTE}};
}

// Counts by kind and label, by source, and events by start month and label.
function summary(l) {
  const by = list => Object.fromEntries(['real', 'mixed', 'synthetic'].map(x => [x, list.filter(([, v]) => v.label === x).length]));
  const sources = {};
  for (const kind of ['groups', 'venues', 'events'])
    for (const [, v] of l[kind]) for (const s of v.sources) (sources[s] ||= {groups: 0, venues: 0, events: 0})[kind]++;
  return {groups: by(l.groups), venues: by(l.venues), events: by(l.events), by_source: sources};
}

module.exports = {labels, summary, ANCHOR_SOURCE, SYNTHETIC_KINDS};
