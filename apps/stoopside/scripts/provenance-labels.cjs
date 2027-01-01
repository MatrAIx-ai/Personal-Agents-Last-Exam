'use strict';
// Provenance labels of a fixture (fixtures/provenance/<fixture>.json): every
// group, venue and event is labelled real, mixed or synthetic with the source
// it comes from, and the mixed and synthetic ones say why. The other record
// kinds (members and everything they do) are synthetic as a whole, for the
// reason given under `synthetic`. Written by scripts/generate-fixture.cjs.
const REAL = require('./real-listings.cjs');

const ANCHOR_SOURCE = 'cambridge-open-data-2026';
// A record is real when every field its source publishes and the app has a
// field for is taken from one dated source record, the published place name
// included (docs/submission-evidence.md, "Public facts and private fields").
const DEFINITIONS = [
  ['real', 'real: every field the source publishes and the app has a field for is taken from one dated source record, under its published name. For an event: the date, the local start and end, the kind of event (kept as the group\'s topic and the event\'s title), the area (kept as the fixture\'s neighbourhood), the place (the event\'s venue is the published name of the record\'s first place) and the capacity where the source sets one. For a group: the topic, cadence, season and area of one real organiser or programme. For a venue: the published name (with the address, where the source gives one) of a real public place. Invented: the group that holds the event and its hosts, the event\'s own title and description, RSVPs, the record ID, and app settings the source has no field for (RSVP window, guest limit, host, and the capacity where the source sets none)'],
  ['mixed', 'at least one field the source publishes is invented or inferred, as the note says: for example a weekly or monthly session placed by the programme\'s cadence on a day the listing gives no session for, a record of a different activity that shares only the category with the event (or one the event had to leave its own weekday for), a record of the same activity held at another kind of place (for example a library book discussion placed in a member\'s flat, or a street festival placed in a school gym) or away from the made-up group\'s own ground (a block party on the association\'s own block), a record from another city, a group that combines several real organisers, or a place of a made-up group (its school, garden, block, building) that only follows a kind of place the source lists'],
  ['synthetic', 'nothing comes from a source: made up by the scripts in scripts/ (hand-written specs and a fixed-seed generator)'],
];
const SYNTHETIC_KINDS = ['members', 'memberships', 'rsvps', 'posts', 'sheets', 'swaps', 'deliveries', 'mail.messages'];
const SYNTHETIC_NOTE = 'Members and what they do (joins, RSVPs, posts and replies, sign-up claims, swaps, notifications and the user\'s Mail) are account activity of private people: no public listing has it, and real people\'s data is not used. All of it is made up.';

// Past events left synthetic or mixed for a reason other than "no record of
// the kind fits", keyed by fixture, group and spec day.
const HELD = {
  'maple-street|g-block|2026-10-17': 'Mail messages are written around this day, so it is not moved; no Brooklyn permit of the kind on it (the NYC permit listings have almost no rows for September to November 2026: the historical dataset ends in 2026-08, the current one starts in 2026-12, and the two Wayback Machine snapshots of it in that span hold a handful of Brooklyn rows). Written by hand.',
  'riverside|g-coop|2026-01-22': 'Mail messages are written around this day, so it is not moved; the programme listing has no meeting of the kind in January 2026. Written by hand.',
};

const capWord = x => x.charAt(0).toUpperCase() + x.slice(1);
// A rehearsal week inside one of the listed terms of the chorus class.
const inTerm = (series, date) => (series.terms || []).some(t => t.from <= date && date <= t.to);

function eventLabel(key, e, {basis, anchored, clock}) {
  const f = REAL.fixture(key);
  const a = anchored.find(x => x.event_id === e.id);
  if (a) {
    const fields = ['date', a.kept.start && 'local start', a.kept.end && 'end', a.kept.capacity && 'capacity'].filter(Boolean);
    return {label: 'mixed', sources: [ANCHOR_SOURCE], note: `${capWord(fields.join(', ').replace(/, ([^,]*)$/, ' and $1'))} from one public event record of Cambridge, Massachusetts (${a.record.source} ${a.record.source_record_id}), not of the fixture's city: the area is not the record's. Group, title, venue, description and RSVPs made up.`};
  }
  const b = basis[e.id];
  // How the source publishes the record, for the note.
  const as = r => r.listing?.name ? ` The source publishes it as "${r.listing.name}"${r.listing.place ? `, at ${r.listing.place}` : ''}${r.listing.listing ? ` (listing ${r.listing.listing}${r.listing.place_note ? '; ' + r.listing.place_note : ''})` : ''}; the group did not take part in it.` : r.listing?.withheld ? ` The record's name is left out: ${r.listing.withheld}.` : '';
  if (b && b.basis === 'record') {
    const r = f.events[b.key];
    const capOk = !r.capacity || r.capacity === e.capacity;
    const took = ['date', 'local start and end', r.capacity && capOk && 'capacity'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const base = `${capWord(took)} from one dated "${r.kind}" record (${r.area}); the kind of event and the area are kept as the group's topic and the neighbourhood.`;
    const madeUp = `Title, description, host and RSVPs made up${r.capacity ? '' : '; the source sets no capacity, so the capacity is an app setting'}.${as(r)}`;
    if (r.activity_differs) return {label: 'mixed', sources: [r.source_id], record: r.record,
      note: `Date, local start and end from one dated "${r.kind}" record (${r.area}), but only the category matches: ${r.activity_differs}. The event's activity, title, description, place and RSVPs are made up.${as(r)}`};
    if (r.place_differs) return {label: 'mixed', sources: [r.source_id], record: r.record,
      note: `Date, local start and end from one dated "${r.kind}" record (${r.area}) of the same kind of activity, but held at another kind of place: ${r.place_differs}. Title, description, place and RSVPs made up.${as(r)}`};
    if (!capOk) return {label: 'mixed', sources: [r.source_id], record: r.record,
      note: `${base} The record's capacity (${r.capacity}) is not used, so the capacity is made up. The venue is the record's place. Title, description and RSVPs made up.${as(r)}`};
    return {label: 'real', sources: [r.source_id], record: r.record,
      note: `${base} The venue is the record's place, as published. ${madeUp}`};
  }
  if (b && b.basis === 'series') {
    const [g] = b.key.split('|');
    const monthly = f.series[g + '|monthly'];
    if (monthly) return {label: 'mixed', sources: [monthly.source_id],
      note: `The listing has no dated discussion for this month; weekday, ${monthly.start} start and ${monthly.end} end from the branch library's monthly adult book discussion (${monthly.records} dated records), the day inferred from its cadence (${monthly.rule}). Book, venue, description and RSVPs made up.`};
    const series = Object.entries(f.series).find(([k]) => k.startsWith(g + '|'))[1];
    const date = e.start.slice(0, 10);
    return {label: 'mixed', sources: [series.source_id], note: inTerm(series, date)
      ? `A day off inside a term of the chorus class (no listed session); weekday, ${series.start} start and ${series.end} end from the class pattern, the day inferred. Venue, description and RSVPs made up.`
      : `A week between the chorus class terms with no listed session; weekday, ${series.start} start and ${series.end} end from the class pattern, the day inferred. Venue, description and RSVPs made up.`};
  }
  const date = e.start.slice(0, 10);
  if (Date.parse(e.start) > Date.parse(clock)) return {label: 'synthetic', sources: [], note: date > '2026-12-31'
    ? 'Upcoming event after 2026, later than any listing; written by hand for the tasks, with its ID pinned.'
    : 'Upcoming event after the fixture clock, written by hand for the tasks and the example scenario, with its ID pinned.'};
  if (!f.groups[e.group_id]?.source_id) return {label: 'synthetic', sources: [], note: 'The group has no real programme listing (see its label); written by hand.'};
  const held = HELD[`${key}|${e.group_id}|${date}`];
  return {label: 'synthetic', sources: [], note: held || 'No listing record of the same kind near this day fits (scripts/fixtures/real/extract-listings.py, RULES); written by hand.'};
}

function labels(fx) {
  const f = REAL.fixture(fx.key), data = fx.data;
  const groups = data.groups.map(g => {
    const m = f.groups[g.id];
    const model = m?.source_id && m.model.charAt(0).toLowerCase() + m.model.slice(1).replace(/\.$/, '');
    return [g.id, !m?.source_id ? {label: 'synthetic', sources: [], note: m?.note || 'No public programme like it was found; made up.'}
      : m.one_organiser ? {label: 'real', sources: [m.source_id], note: `Topic, cadence, season and area of one real programme: ${model}. Name, description wording, organiser and members made up.`}
        : {label: 'mixed', sources: [m.source_id], note: `Topic, cadence and season combine several real organisers of one kind: ${model}. Name, description wording, organiser and members made up.`}];
  });
  const venueNames = [...new Set(data.events.map(e => e.venue))].sort();
  const venues = venueNames.map(v => {
    const m = f.venues[v];
    if (!m?.source_id) return [v, {label: 'synthetic', sources: [], note: 'A home, a building room or a place no listing of the source covers; made up.'}];
    if (m.published) return [v, {label: 'real', sources: [m.source_id],
      note: `Published name of a real public place (${m.type}; ${m.area}), as the source lists it. ${m.events_on_records
        ? `${m.events_on_records} event${m.events_on_records === 1 ? '' : 's'} held here ${m.events_on_records === 1 ? 'takes its' : 'take their'} place from a dated record; any other event here is made up.` : 'The events held here are made up.'}`}];
    return [v, {label: 'mixed', sources: [m.source_id],
      note: `Kind of place (${m.type}) and area (${m.area}) from the listings; the place itself belongs to the made-up groups, so its name and address are made up.`}];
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

module.exports = {labels, summary, ANCHOR_SOURCE, SYNTHETIC_KINDS, DEFINITIONS};
