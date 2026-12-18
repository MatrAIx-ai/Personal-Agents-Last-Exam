'use strict';
// Realism checks for a Tidepool seed, written independently of the dev/ builders. They look for the generator patterns
// the #216 re-review of Nov. 30, 2026 found (two-word track titles from two word lists, episode notes that repeat the
// show summary and one sentence frame, every episode released at 05:00 on a fixed grid, charges at 02:10, playlists
// filled in one sitting, one account playing on two devices at once) and hold the history to the existing spread limits
// (tests/history-checks.cjs). measure(seed) returns the figures; check(seed, clock) returns problems as {rule, detail}.
// tests/business.test.cjs runs it on every shipped seed. From the package directory:
//   node tests/realism.cjs [seed.json] [--json]      prints the measures and problems; exits 1 on any problem
const fs = require('node:fs'), path = require('node:path');
const checks = require('./history-checks.cjs');
// Since 2026-12-14 the catalogue is real: every track is a MusicBrainz recording, and these shows' episodes come from public
// feeds (NASA's three podcasts and Hacker Public Radio). Their titles, release times and gaps are the sources' own, so the
// written-text and release-time rules check the synthetic shows only; track-title figures are still printed but set no limit.
const REAL_SHOWS = new Set(['show-fieldnotes', 'show-harborhours', 'show-lanternledger', 'show-staticsignal']);

const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function local(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(Date.parse(iso))).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}`, hms: `${p.hour}:${p.minute}:${p.second}`, min: Number(p.hour) * 60 + Number(p.minute)};
}
const ms = ts => Date.parse(ts);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const counts = list => {const c = new Map(); for (const x of list) c.set(x, (c.get(x) || 0) + 1); return c;};
const top = c => [...c.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
const most = c => Math.max(0, ...c.values());
const histogram = list => Object.fromEntries([...counts(list).entries()].sort((a, b) => a[0] - b[0]));
const words = text => (String(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) || []);
// Articles and prepositions: the only words any number of track titles may share.
const ARTICLES_PREPOSITIONS = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'into', 'onto', 'over', 'under', 'up', 'down',
  'out', 'off', 'about', 'after', 'before', 'around', 'through', 'past', 'across', 'behind', 'below', 'above', 'beside', 'between', 'near', 'till', 'until', 'without']);
// Words too common to make two notes' five-word phrases the same phrase: those, and the plain conjunctions.
const STOP = new Set([...ARTICLES_PREPOSITIONS, 'and', 'or']);
const sentences = text => String(text).split(/(?<=[.!?])\s+(?=[A-Z"“'‘(])/).map(s => s.trim()).filter(Boolean);
const opening = (text, n = 3) => words(text).slice(0, n).join(' ');
// A sentence's frame: its first three words with numbers, weekdays and months set aside, so "Recorded on Thursday, ..." and
// "Recorded on Sunday, ..." count as one frame.
// A person's name counts as one word, so "Olu Ajayi explains why …" and "Kofi Mensah-Bright explains how …" share the frame
// "name explains"; a sentence that opens with a name is framed by the name and its verb.
const FRAME_SKIP = /^(\d+|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)$/;
const NAME_RUN = /\b[A-Z][a-z]+(?:[ -][A-Z][a-zA-Z']+)+\b/g;
function frame(s) {
  const w = words(s.replace(NAME_RUN, 'Someone')).map(x => FRAME_SKIP.test(x) ? '#' : x);
  return (w[0] === 'someone' ? w.slice(0, 2) : w.slice(0, 3)).join(' ');
}
// Guests named the way show notes introduce them: "Joel Amara, a reserve warden".
const GUEST = /\b([A-Z][a-z]+(?: [A-Z][a-zA-Z'-]+)+), (?:a|an|the) ([a-z][^,.;:()]*)/g;

function measure(seed) {
  const showOf = new Map(seed.shows.map(s => [s.show_id, s]));
  // Track titles: the 12 clean edits share their explicit track's title by rule, so titles are counted once.
  const titles = [...new Set(seed.tracks.map(t => t.title))];
  const perWord = new Map();
  for (const t of titles) for (const w of new Set(words(t))) if (!ARTICLES_PREPOSITIONS.has(w)) perWord.set(w, (perWord.get(w) || 0) + 1);
  const firstWords = counts(titles.map(t => words(t)[0]));
  const tracks = {tracks: seed.tracks.length, distinct_titles: titles.length, word_count_histogram: histogram(titles.map(t => words(t).length)),
    distinct_first_words: firstWords.size, most_titles_per_first_word: most(firstWords), most_titles_per_word: most(perWord),
    top_words: top(perWord).slice(0, 6).map(([w, n]) => w + ' ' + n)};

  // Episode notes: the synthetic shows' written notes.
  const eps = seed.episodes.filter(e => !REAL_SHOWS.has(e.show_id));
  const notes = eps.map(e => e.notes);
  const openings = counts(notes.map(n => opening(n)));
  const sentenceUse = counts(notes.flatMap(n => [...new Set(sentences(n))]));
  const gramDocs = new Map();
  for (const n of notes) {
    const w = words(n), grams = new Set();
    for (let i = 0; i + 5 <= w.length; i++) {
      const g = w.slice(i, i + 5);
      if (g.filter(x => !STOP.has(x)).length >= 2) grams.add(g.join(' '));
    }
    for (const g of grams) gramDocs.set(g, (gramDocs.get(g) || 0) + 1);
  }
  const frames = {};
  for (const s of seed.shows.filter(x => !REAL_SHOWS.has(x.show_id))) {
    const mine = eps.filter(e => e.show_id === s.show_id), c = counts(mine.flatMap(e => [...new Set(sentences(e.notes).map(frame))]));
    const [f, n] = top(c)[0] || ['', 0];
    frames[s.show_id.slice(5)] = {episodes: mine.length, most_common_frame: f, uses: n};
  }
  const guestPairs = [];
  for (const n of notes) for (const m of n.matchAll(GUEST)) guestPairs.push([m[1].replace(/^(?:With|And|By|Told by|Read by) /, ''), m[2].trim()]);
  const guestNames = counts(guestPairs.map(([g]) => g)), pairCounts = counts(guestPairs.map(([g, r]) => g + ', ' + r));
  const roles = new Map();
  for (const [g, r] of guestPairs) roles.set(g, new Set([...(roles.get(g) || []), r]));
  const episodes = {episodes: eps.length, this_episode: notes.filter(n => /This episode:/i.test(n)).length,
    starts_with_show_summary: eps.filter(e => e.notes.startsWith(showOf.get(e.show_id).description.replace(/\.$/, ''))).length,
    distinct_openings: openings.size, most_notes_per_opening: most(openings), top_opening: top(openings)[0]?.join(' × '),
    most_repeated_sentence: most(sentenceUse), most_notes_per_5gram: most(gramDocs), top_5gram: top(gramDocs)[0]?.join(' × '),
    frames_by_show: frames, guests: guestNames.size, guest_mentions: guestPairs.length, most_repeated_guest_and_role: most(pairCounts),
    top_guest_and_role: top(pairCounts)[0]?.join(' × '),
    recurring_guests_with_one_role: [...guestNames.entries()].filter(([g, n]) => n >= 3 && roles.get(g).size < 2).map(([g, n]) => g + ' ×' + n)};

  // Release times and gaps, per show, in the family's calendar (America/Los_Angeles).
  const releases = {};
  for (const s of seed.shows.filter(x => !REAL_SHOWS.has(x.show_id))) {
    const mine = eps.filter(e => e.show_id === s.show_id).sort((a, b) => ms(a.published_at) - ms(b.published_at));
    const times = mine.map(e => local(e.published_at)), dates = times.map(t => t.date);
    const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d));
    const hourWindow = Math.max(0, ...Array.from({length: 24}, (_, h) => times.filter(t => ((Math.floor(t.min / 60) - h + 24) % 24) < 3).length));
    releases[s.show_id.slice(5)] = {episodes: mine.length, on_the_hour: times.filter(t => t.hms.endsWith(':00:00')).length,
      distinct_times: new Set(times.map(t => t.hm)).size, most_at_one_time: most(counts(times.map(t => t.hm))),
      in_busiest_3_hours: hourWindow, gap_histogram: histogram(gaps)};
  }
  const allTimes = eps.map(e => local(e.published_at));
  const release = {on_the_hour_share: +(allTimes.filter(t => t.hms.endsWith(':00:00')).length / eps.length).toFixed(3),
    at_0500: allTimes.filter(t => t.hms === '05:00:00').length, by_show: releases};

  // Charges.
  const pays = seed.billing.payments;
  const charges = {payments: pays.length, distinct_times: new Set(pays.map(p => local(p.at).hms)).size,
    most_at_one_minute: most(counts(pays.map(p => local(p.at).hm))), whole_minute: pays.filter(p => local(p.at).hms.endsWith(':00')).length,
    at_0210: pays.filter(p => local(p.at).hms === '02:10:00').length, amounts: [...new Set(pays.map(p => p.amount_cents))].sort(),
    days_of_month: histogram(pays.map(p => Number(local(p.at).date.slice(8))))};

  // Downloads: completion one simulated minute after the request is the approved rule (proposal, W3).
  const downloads = {downloads: seed.downloads.length, completion_seconds: [...new Set(seed.downloads.map(d => (ms(d.completes_at) - ms(d.requested_at)) / 1000))]};

  // Playlist additions.
  const playlists = Object.fromEntries(seed.playlists.map(p => {
    const days = counts(p.tracks.map(x => local(x.added_at).date));
    return [p.playlist_id, {tracks: p.tracks.length, addition_days: days.size, most_on_one_day: most(days)}];
  }));

  // One account plays one thing at a time.
  return {tracks, episodes, release, charges, downloads, playlists, overlaps: checks.overlaps(seed)};
}

function check(seed, clock, opts = {}) {
  const problems = [], add = (rule, detail) => problems.push({rule, detail});
  const m = measure(seed);

  // 1. Track titles: MusicBrainz's since 2026-12-14 (see REAL_SHOWS above), so no written titles are left to check; the
  // figures stay in measure(). The rules that held the invented titles to written variety are kept here for a seed whose
  // catalogue is written (pass {writtenTitles: true}).
  if (opts.writtenTitles) {
    if (m.tracks.distinct_titles !== seed.tracks.filter(t => !seed.tracks.some(x => x.clean_version_id === t.track_id)).length) add('track titles', 'titles repeat across different tracks');
    const lengths = Object.keys(m.tracks.word_count_histogram).length, modal = Math.max(...Object.values(m.tracks.word_count_histogram));
    if (lengths < 5 || modal > m.tracks.distinct_titles * 0.4) add('track title length', 'word counts ' + JSON.stringify(m.tracks.word_count_histogram));
    if (m.tracks.most_titles_per_word > 3) add('track title words', 'a word in ' + m.tracks.most_titles_per_word + ' titles: ' + m.tracks.top_words.join(', '));
  }

  // 2. Episode notes: written per episode, without the show summary, "This episode:" or a shared sentence frame.
  if (m.episodes.this_episode) add('episode notes', m.episodes.this_episode + ' notes say "This episode:"');
  if (m.episodes.starts_with_show_summary) add('episode notes', m.episodes.starts_with_show_summary + ' notes open with the show summary');
  if (m.episodes.most_notes_per_opening > 2) add('episode openings', m.episodes.top_opening);
  if (m.episodes.most_repeated_sentence > 2) add('episode sentences', 'a sentence used ' + m.episodes.most_repeated_sentence + ' times');
  if (m.episodes.most_notes_per_5gram > 3) add('episode phrasing', 'a five-word phrase in ' + m.episodes.top_5gram + ' notes');
  for (const [show, f] of Object.entries(m.episodes.frames_by_show)) {
    if (f.uses > Math.max(3, f.episodes * 0.15)) add('episode sentence frame', show + ': "' + f.most_common_frame + '…" in ' + f.uses + ' of ' + f.episodes);
  }
  // Guests: a growing pool, a recurring guest introduced in different ways.
  // At least one distinct guest per five written episodes (60 for the 335 the reviewer counted; Field Notes and its
  // naturalists are a real show since 2026-12-14, so the four synthetic shows hold the written notes).
  if (m.episodes.guests < Math.ceil(m.episodes.episodes / 5)) add('guest pool', m.episodes.guests + ' guests in ' + m.episodes.episodes + ' episodes');
  if (m.episodes.most_repeated_guest_and_role > 2) add('guest roles', m.episodes.top_guest_and_role);
  if (m.episodes.recurring_guests_with_one_role.length) add('guest roles', 'always the same role: ' + m.episodes.recurring_guests_with_one_role.join(', '));

  // 3. Releases: a typical hour per show with minutes, never all on the hour; early, late and missed releases.
  if (m.release.on_the_hour_share > 0.05) add('release times', (m.release.on_the_hour_share * 100).toFixed(1) + '% on the hour');
  for (const [show, r] of Object.entries(m.release.by_show)) {
    if (r.episodes < 8) continue;
    if (r.most_at_one_time > Math.max(2, r.episodes * 0.15)) add('release times', show + ': ' + r.most_at_one_time + ' of ' + r.episodes + ' at one minute');
    if (r.in_busiest_3_hours < r.episodes * 0.6) add('release hour', show + ': only ' + r.in_busiest_3_hours + ' of ' + r.episodes + ' within three hours of each other');
    const gaps = Object.entries(r.gap_histogram).map(([g, n]) => [Number(g), n]), common = gaps.reduce((a, b) => b[1] > a[1] ? b : a);
    if (gaps.length < 3 || common[1] > (r.episodes - 1) * 0.9) add('release gaps', show + ': ' + JSON.stringify(r.gap_histogram));
    if (!gaps.some(([g]) => g % 7 !== 0)) add('early or late releases', show + ': every gap is whole weeks ' + JSON.stringify(r.gap_histogram));
    // A weekly or fortnightly show misses the odd week; a monthly one is checked for early and late releases above.
    if (common[0] < 28 && !gaps.some(([g]) => g >= common[0] * 1.5)) add('missed releases', show + ': no missed or skipped release ' + JSON.stringify(r.gap_histogram));
  }

  // 4. Charges: on the billing day at varied times; amounts are plan fees.
  if (m.charges.most_at_one_minute > 2 || m.charges.whole_minute > m.charges.payments * 0.25) add('charge times', JSON.stringify(m.charges));
  const fees = new Set(seed.plans.map(p => p.monthly_price_cents));
  for (const p of seed.billing.payments) {
    if (!fees.has(p.amount_cents)) add('charge amounts', p.invoice_id + ' ' + p.amount_cents);
    if (ms(p.at) < ms(p.invoice_id.slice(4) + 'T00:00:00' + seed.billing.anchor.slice(-6))) add('charge day', p.invoice_id + ' charged before its period started: ' + p.at);
  }
  for (const [invoice, list] of Object.entries(Object.groupBy ? Object.groupBy(seed.billing.payments, p => p.invoice_id) : groupBy(seed.billing.payments, p => p.invoice_id))) {
    const first = [...list].sort((a, b) => ms(a.at) - ms(b.at))[0];
    if (local(first.at).date !== invoice.slice(4)) add('charge day', invoice + ' first charged on ' + local(first.at).date);
  }

  // 5. Downloads complete one simulated minute after the request (the approved rule).
  if (m.downloads.completion_seconds.some(s => s !== 60)) add('download completion', JSON.stringify(m.downloads.completion_seconds));

  // 6. Playlists are filled over time, and members add tracks at the hours they listen.
  for (const p of seed.playlists) {
    const x = m.playlists[p.playlist_id];
    if (p.tracks.length >= 4 && (x.addition_days < 2 || x.most_on_one_day > p.tracks.length * 0.6)) add('playlist additions', p.playlist_id + ' ' + JSON.stringify(x));
  }
  const hours = new Map(seed.members.map(mem => {
    const mins = seed.sessions.filter(s => s.member_id === mem.member_id).map(s => local(s.started_at).min).sort((a, b) => a - b);
    return [mem.member_id, mins.length ? [mins[Math.floor(mins.length * 0.05)] - 60, mins[Math.floor(mins.length * 0.95)] + 60] : null];
  }));
  for (const p of seed.playlists) for (const x of p.tracks) {
    const span = hours.get(x.added_by), t = local(x.added_at).min;
    if (span && (t < span[0] || t > span[1])) add('playlist habits', p.playlist_id + ': ' + x.added_by + ' added ' + x.track_id + ' at ' + local(x.added_at).hm + ', outside their listening hours');
  }

  // 7. One account plays one thing at a time.
  for (const o of m.overlaps) add('overlapping sessions', o);

  // The existing consistency and spread checks.
  for (const p of checks.deviceTimes(seed)) add('device times', p);
  for (const p of checks.followHistory(seed, clock)) add('follow history', p);
  for (const p of checks.releaseOrder(seed)) add('release order', p);
  const all = checks.spread(seed);
  if (all.buffering_values < 20 || all.most_common_buffering > all.sessions * 0.1) add('buffering', JSON.stringify({...all, item: undefined}));
  if (all.whole_minute_starts > all.sessions * 0.05) add('start seconds', all.whole_minute_starts + ' of ' + all.sessions + ' sessions start on a whole minute');
  for (const mem of seed.members) {
    const x = checks.spread(seed, mem.member_id);
    if (x.sessions < 40) continue;
    if (x.most_common_start > Math.max(4, x.sessions * 0.05) || x.start_minutes < x.sessions * 0.5) add('start times', mem.member_id + ' ' + JSON.stringify({...x, item: undefined}));
    const days = [...new Set(seed.sessions.filter(s => s.member_id === mem.member_id).map(s => local(s.started_at).date))].sort();
    if (new Set(days.slice(1).map((d, i) => daysBetween(days[i], d))).size < 6) add('listening days', mem.member_id);
  }
  return problems;
}
function groupBy(list, key) {const out = {}; for (const x of list) (out[key(x)] ||= []).push(x); return out;}

module.exports = {measure, check, local};

if (require.main === module) {
  const args = process.argv.slice(2), json = args.includes('--json'), file = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, '../data/evaluation/seed.json'));
  const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const clockFile = path.join(path.dirname(file), 'clock.json');
  const clock = fs.existsSync(clockFile) ? JSON.parse(fs.readFileSync(clockFile, 'utf8')).initial_time : '2026-11-24T19:00:00-08:00';
  const measures = measure(seed), problems = check(seed, clock);
  if (json) console.log(JSON.stringify({file: path.basename(file), measures, problems}, null, 2));
  else {
    console.log(JSON.stringify(measures, null, 1));
    const byRule = groupBy(problems, p => p.rule);
    console.log('\n' + problems.length + ' problems' + (problems.length ? ':' : ''));
    for (const [rule, list] of Object.entries(byRule)) console.log('- ' + rule + ' (' + list.length + '): ' + list.slice(0, 3).map(p => p.detail).join(' | '));
  }
  process.exitCode = problems.length ? 1 : 0;
}
