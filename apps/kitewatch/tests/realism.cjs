'use strict';
// Record-by-record realism checks for a Kitewatch seed, written independently of dev/build-dataset.cjs: its own calendar,
// holidays and school terms, and rules about clock times and delays, viewing hours and habits, what a text may say on its
// own date, channel cadences, repetition across descriptions and comments, commenters' voices, a child's viewing, and real
// names, and the measures of authored text and system times from lesson 2 of the implementation brief (titles, names and
// descriptions with no shared templates, upload times per channel, no batches, many distinct commenters). Each rule
// returns problems as {rule, detail}. tests/business.test.cjs runs it on the delivered dataset and the
// fixtures (no problems) and on a deliberately bad copy with one mutation per rule (each rule fires). Records copied from
// the hand-written fixture are left out of the spread rules, as they are few and hand-timed. Real records (the catalogue in
// data/real/, passed as {real}) keep their source's titles, descriptions, transcripts, channel names and publication times,
// so the rules about authored catalogue text, cadence, upload times and date words apply only to synthetic catalogue
// records; everything the account and its viewers do (viewing, comments, playlists, feedback, synthetic chapters) is
// synthetic and checked in full.
const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function local(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(Date.parse(iso))).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, sec: +p.second, hhmm: `${p.hour}:${p.minute}`, year: +p.year};
}
const day = d => new Date(Date.parse(d + 'T12:00:00Z'));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdayOf = d => WEEKDAYS[day(d).getUTCDay()];
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const monthOf = d => Number(d.slice(5, 7));
// US federal holidays in 2025 and 2026, and the district's school calendar (terms and breaks).
const HOLIDAYS = ['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25',
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-07-04', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25'];
const offDay = d => ['Saturday', 'Sunday'].includes(weekdayOf(d)) || HOLIDAYS.includes(d);
const TERMS = [['2025-08-20', '2025-12-19'], ['2026-01-06', '2026-06-11'], ['2026-08-19', '2026-12-18']];
const BREAKS = [['2025-11-24', '2025-11-28'], ['2026-03-30', '2026-04-03'], ['2026-11-23', '2026-11-27']];
const schoolDay = d => !offDay(d) && TERMS.some(([a, b]) => d >= a && d <= b) && !BREAKS.some(([a, b]) => d >= a && d <= b);
const share = (n, of) => of ? n / of : 0;
const topShare = values => {const c = new Map(); for (const v of values) c.set(v, (c.get(v) ?? 0) + 1); return values.length ? Math.max(...c.values()) / values.length : 0;};

// Text repetition: sentences (numbers read as #) counted once per text, and word 5-gram overlap between texts.
const normalized = text => text.replace(/\d[\d,.]*/g, '#');
const sentencesOf = text => [...new Set((normalized(text).match(/[^.!?]+[.!?]+/g) ?? [normalized(text)]).map(x => x.trim().toLowerCase()).filter(Boolean))];
function shingles(text) {
  const w = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), out = new Set();
  for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' '));
  return out;
}
function nearPairs(texts, threshold) {
  const sets = texts.map(shingles), index = new Map();
  sets.forEach((set, i) => {for (const g of set) {if (!index.has(g)) index.set(g, []); index.get(g).push(i);}});
  let close = 0, max = 0;
  for (let i = 0; i < sets.length; i++) {
    const shared = new Map();
    for (const g of sets[i]) for (const j of index.get(g)) if (j > i) shared.set(j, (shared.get(j) ?? 0) + 1);
    for (const [j, n] of shared) {const sim = n / (sets[i].size + sets[j].size - n); max = Math.max(max, sim); if (sim >= threshold) close++;}
  }
  return {pairs: texts.length * (texts.length - 1) / 2, close, max: Math.round(max * 1000) / 1000};
}
const LIMITS = {sentence_share: 0.02, jaccard: 0.5};
function repeats(texts) {
  const counts = new Map();
  for (const t of texts) for (const s of sentencesOf(t)) counts.set(s, (counts.get(s) ?? 0) + 1);
  const limit = Math.max(1, Math.floor(texts.length * LIMITS.sentence_share));
  return {texts: texts.length, limit, top: [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 8).map(([sentence, n]) => ({sentence, n})),
    over: [...counts].filter(([, n]) => n > limit)};
}
// Figures for the coverage report and the test diagnostics.
function textStats(seed) {
  const transcripts = transcriptTexts(seed);
  return {descriptions: repeats(seed.videos.map(v => v.description).filter(Boolean)), comments: repeats(seed.comments.map(c => c.text)), transcripts: repeats(transcripts),
    near_duplicates: {descriptions: nearPairs(seed.videos.map(v => v.description).filter(Boolean), LIMITS.jaccard), comments: nearPairs(seed.comments.map(c => c.text), LIMITS.jaccard),
      transcripts: nearPairs(transcripts, LIMITS.jaccard), jaccard: LIMITS.jaccard},
    chapters: chapterRepeats(seed), titles: titlePatterns(seed.videos.map(v => v.title)),
    descriptions_authored: descriptionPatterns(seed.videos.map(v => v.description).filter(Boolean))};
}

// Authored text, measured the way the reviewer's re-reviews of 2026-11-30 measure it (lesson 2 of the implementation
// brief): titles and names come from no templates or word lists, and descriptions are written per record. Each measure
// returns the shared openings, endings, frames and word runs, so a rule can name them.
const wordsOf = text => normalized(text).toLowerCase().split(/[^\p{L}\p{N}#']+/u).filter(Boolean);
const tally = list => {const m = new Map(); for (const k of list) if (k) m.set(k, (m.get(k) ?? 0) + 1); return m;};
const overLimit = (m, n) => [...m].filter(([, c]) => c > n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const grams = (w, n) => [...new Set(w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')))];
const FUNCTION_WORDS = new Set(['a', 'an', 'the', 'my', 'our', 'your', 'how', 'why', 'what', 'when', 'where', 'who', 'is', 'are', 'do', 'does', 'i', 'we', 'it', 'this', 'one']);
const byTitle = (a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0;
// Titles: two-word openings and endings, first-and-last-word frames and word 3-grams shared by more than 2 titles;
// short titles (three words or fewer) sharing a first or last content word (word-list cross-products); and the longest
// runs of shared two-word openings and of shared first words on the first alphabetical page of 25.
function titlePatterns(titles) {
  const w = titles.map(wordsOf), short = w.filter(x => x.length <= 3);
  const page = [...titles].sort(byTitle).slice(0, 25).map(t => wordsOf(t).slice(0, 2).join(' '));
  let run = 1, longest = page.length ? 1 : 0, wordRun = 1, longestWord = page.length ? 1 : 0;
  for (let i = 1; i < page.length; i++) {
    run = page[i] === page[i - 1] ? run + 1 : 1; longest = Math.max(longest, run);
    wordRun = page[i].split(' ')[0] === page[i - 1].split(' ')[0] ? wordRun + 1 : 1; longestWord = Math.max(longestWord, wordRun);
  }
  return {titles: titles.length, openings: overLimit(tally(w.map(x => x.slice(0, 2).join(' '))), 2), endings: overLimit(tally(w.filter(x => x.length >= 3).map(x => x.slice(-2).join(' '))), 2),
    frames: overLimit(tally(w.filter(x => x.length >= 3).map(x => x[0] + ' … ' + x[x.length - 1])), 2), trigrams: overLimit(tally(w.flatMap(x => grams(x, 3))), 2),
    short_first: overLimit(tally(short.map(x => x[0]).filter(x => !FUNCTION_WORDS.has(x))), 2), short_last: overLimit(tally(short.filter(x => x.length >= 2).map(x => x.at(-1))), 2),
    first_page_run: longest, first_page_first_word_run: longestWord};
}
// Names (channels, commenters, playlists): no word of four letters or more, and no five-letter word prefix, in more than 2.
function namePatterns(names) {
  const w = names.map(n => [...new Set(wordsOf(n).filter(x => x.length >= 4))]);
  return {names: names.length, words: overLimit(tally(w.flat()), 2), prefixes: overLimit(tally(w.flatMap(x => [...new Set(x.filter(y => y.length >= 5).map(y => y.slice(0, 5)))])), 2)};
}
// Descriptions: three-word openings shared by more than 2, sentences in more than 2, word 3-grams of two or more content
// words in more than 2 ("two estranged brothers"), and word 4-grams in more than 2% (at least 3) of them.
const STOP = new Set([...FUNCTION_WORDS, 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'and', 'or', 'but', 'so', 'as', 'if', 'than', 'then', 'that',
  'it\'s', 'its', 'be', 'was', 'were', 'been', 'has', 'have', 'had', 'not', 'no', 'all', 'up', 'out', 'into', 'over', 'about', 'after', 'before', 'there', 'here',
  'you', 'he', 'she', 'they', 'them', 'his', 'her', 'their', 'us', 'me', 'can', 'will', 'just', 'more', 'most', 'some', 'any', 'each', 'every', 'two', 'three', 'which']);
function descriptionPatterns(texts) {
  const w = texts.map(wordsOf);
  return {texts: texts.length, openings: overLimit(tally(w.map(x => x.slice(0, 3).join(' '))), 2), sentences: overLimit(tally(texts.flatMap(sentencesOf)), 2),
    trigrams: overLimit(tally(w.flatMap(x => grams(x, 3).filter(g => g.split(' ').filter(y => !STOP.has(y)).length >= 2))), 2),
    fourgrams: overLimit(tally(w.flatMap(x => grams(x, 4))), Math.max(2, Math.floor(texts.length * LIMITS.sentence_share)))};
}
// Chapter labels: a label (numbers read as #) in more than 2% of the videos that have chapters.
function chapterRepeats(seed) {
  const lists = seed.videos.filter(v => v.chapters?.length).map(v => [...new Set(v.chapters.map(c => normalized(c.title).toLowerCase().trim()))]);
  const limit = Math.max(1, Math.floor(lists.length * LIMITS.sentence_share)), counts = tally(lists.flat());
  return {videos: lists.length, labels: counts.size, limit, top: [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 8).map(([label, n]) => ({label, n})),
    over: overLimit(counts, limit)};
}
const transcriptTexts = seed => seed.videos.filter(v => v.transcript).map(v => v.transcript.map(s => s.text).join(' '));
// Every timestamp field of a seed, by kind of record.
const timeKinds = seed => [['video release', seed.videos.map(v => v.premiere_at ?? v.published_at)], ['notice created_at', seed.notices.map(n => n.created_at)],
  ['subscription subscribed_at', seed.subscriptions.map(x => x.subscribed_at)], ['history watched_at', seed.history.map(r => r.watched_at)],
  ['supervised watched_at', seed.supervised.flatMap(s => s.rows).map(r => r.watched_at)], ['feedback created_at', seed.feedback.map(f => f.created_at)],
  ['playlist added_at', seed.playlists.flatMap(p => p.items).map(i => i.added_at)], ['comment posted_at', seed.comments.map(c => c.posted_at)]];

const BRANDS = /\b(YouTube|Google|Minecraft|Fortnite|Roblox|Nintendo|PlayStation|Xbox|Mario|Pok[eé]mon|Zelda|Lego|Disney|Amazon|IKEA|Home Depot|Lowe's|DeWalt|Makita|Milwaukee|Festool|Lie-Nielsen|Veritas|Titebond|Elmer's|Netflix|TikTok|Instagram|Facebook|Twitch|Discord|Walmart|Etsy|Coca-Cola|Pepsi|Mentos|Play-Doh|Crayola|Sharpie|Post-it|Tupperware)\b/;
// Names an external check found in use by real games, brands or businesses; they were renamed and may not come back.
const RETIRED_NAMES = /\b(Tidebreak|Ridge & River|Blockhaven|Pantry Panic|Puddle Jumpers|Copperfall|Respawn Arena|Brick & Brine|Orbit Kettle|Saltmarsh)\b/;
// Phrases about when a video was made, allowed only in some months of its publication: [rule, pattern, months]. Season
// words that are a video's subject ("the year without a summer") are not claims about its date and are not checked.
const SEASON_WORDS = [['holiday gifts', /holiday gift|before the holidays|over the holidays|holiday break/i, [11, 12]], ['halloween', /halloween|spooky season/i, [10]],
  ['back to school', /back-to-school|first week back at school/i, [8, 9]], ['summer', /summer (evening|project|breeze|thunderstorm)|july heat/i, [5, 6, 7, 8]],
  ['winter', /winter project|cold weekend|space heater|filmed in january|winter rain outside/i, [12, 1, 2]]];

// sample: the seed holds only a sample of each channel's videos (the smoke fixture), so cadence is not checked.
function realism(seed, {fixture, sample = false, real = null} = {}) {
  const problems = [], flag = (rule, detail) => problems.push({rule, detail});
  const isReal = v => !!real?.videos?.has(v.video_id), synth = seed.videos.filter(v => !isReal(v));
  const synthChannels = seed.channels.filter(c => !real?.channels?.has(c.channel_id));
  const synthChapters = v => !real?.chapters?.has(v.video_id);
  // Notices are dated at their video's publication, so a notice of a real video carries the real upload time.
  const catalogue = {...seed, videos: synth, channels: synthChannels, notices: seed.notices.filter(n => !real?.videos?.has(n.video_id) || n.kind !== 'new_video')};
  const fx = list => new Set((fixture?.[list] ?? []).map(x => JSON.stringify(x)));
  const own = list => seed[list].filter(x => !fx(list).has(JSON.stringify(x)));
  const videos = new Map(seed.videos.map(v => [v.video_id, v]));
  const fxChild = new Set((fixture?.supervised ?? []).flatMap(s => s.rows).map(r => r.row_id)), fxHistory = new Set((fixture?.history ?? []).map(r => r.row_id));
  const childRows = seed.supervised.flatMap(s => s.rows), genChild = childRows.filter(r => !fxChild.has(r.row_id));
  const rows = own('history'), comments = own('comments');

  // 1. No fixed clock time for a kind of record; seconds vary where a person acts.
  const kinds = [['history watched_at', rows.map(r => r.watched_at), true], ['child watched_at', genChild.map(r => r.watched_at), true],
    ['comment posted_at', comments.map(c => c.posted_at), true], ['video published_at', own('videos').filter(v => !isReal(v)).map(v => v.published_at), false],
    ['playlist added_at', seed.playlists.flatMap(p => p.items).filter(i => !(fixture?.playlists ?? []).some(p => p.items.some(x => x.added_at === i.added_at))).map(i => i.added_at), true],
    ['feedback created_at', own('feedback').map(f => f.created_at), true], ['subscription subscribed_at', own('subscriptions').map(s => s.subscribed_at), true]];
  for (const [kind, times, person] of kinds) {
    if (times.length < 10) continue;
    const s = topShare(times.map(t => local(t).hhmm));
    if (s > 0.1 && s * times.length >= 3) flag('fixed clock time', `${kind}: ${Math.round(s * 100)}% at one clock time`);
    if (person && share(times.filter(t => local(t).sec === 0).length, times.length) > 0.25) flag('fixed clock time', `${kind}: most on a whole minute`);
  }
  // 2. No constant delays: replies after comments, saving after publication, subscribing after watching.
  const byId = new Map(seed.comments.map(c => [c.comment_id, c]));
  const delays = [['reply delay', comments.filter(c => c.parent_id).map(c => Date.parse(c.posted_at) - Date.parse(byId.get(c.parent_id).posted_at))],
    ['save delay', seed.playlists.flatMap(p => p.items).map(i => Date.parse(i.added_at) - Date.parse(videos.get(i.video_id).published_at))],
    ['comment after viewing', comments.filter(c => c.author_person_id === seed.owner_person_id).map(c => {
      const r = seed.history.filter(x => x.video_id === c.video_id && Date.parse(x.watched_at) < Date.parse(c.posted_at)).at(-1);
      return r ? Date.parse(c.posted_at) - Date.parse(r.watched_at) - r.watched_s * 1000 : null;
    }).filter(x => x !== null)]];
  for (const [kind, values] of delays) {
    if (values.length >= 5 && new Set(values).size < Math.max(3, values.length * 0.5)) flag('constant delay', `${kind}: only ${new Set(values).size} distinct values in ${values.length}`);
  }
  // 3. Viewing at plausible hours, more of it on days off, spread over the day.
  if (rows.length >= 50) {
    const night = rows.filter(r => {const m = local(r.watched_at).min; return m >= 60 && m < 6 * 60;});
    if (share(night.length, rows.length) > 0.02) flag('viewing hours', `${night.length} of ${rows.length} rows start between 1 and 6 am`);
    const dates = new Map();
    for (const r of rows) {const d = local(r.watched_at).date; dates.set(d, (dates.get(d) ?? 0) + 1);}
    const first = [...dates.keys()].sort()[0], last = [...dates.keys()].sort().at(-1), per = {off: [0, 0], work: [0, 0]};
    for (let d = first; d <= last; d = addDays(d, 1)) {const k = offDay(d) ? 'off' : 'work'; per[k][0] += dates.get(d) ?? 0; per[k][1]++;}
    const ratio = (per.off[0] / per.off[1]) / (per.work[0] / per.work[1]);
    if (!(ratio >= 1.2)) flag('weekend skew', `rows per day off are ${ratio.toFixed(2)} times rows per workday`);
    const hours = Array(24).fill(0);
    for (const r of rows) hours[Math.floor(local(r.watched_at).min / 60)]++;
    if (hours.filter(Boolean).length < 10 || Math.max(...hours) / rows.length > 0.25) flag('viewing spread', `rows fall in ${hours.filter(Boolean).length} hours, at most ${Math.max(...hours)} in one`);
  }
  // 4. A device plays one video at a time.
  const byDevice = new Map();
  for (const r of [...seed.history, ...childRows]) {if (!byDevice.has(r.device_id)) byDevice.set(r.device_id, []); byDevice.get(r.device_id).push(r);}
  for (const [device, list] of byDevice) {
    list.sort((a, b) => Date.parse(a.watched_at) - Date.parse(b.watched_at));
    for (let i = 1; i < list.length; i++) {
      if (Date.parse(list[i].watched_at) < Date.parse(list[i - 1].watched_at) + list[i - 1].watched_s * 1000) flag('overlapping viewing', `${list[i - 1].row_id} and ${list[i].row_id} overlap on ${device}`);
    }
  }
  // 5. Texts agree with their dates: season and holiday words, "Weekday, Month day" with the right weekday, a premiere's
  // stated start equal to its premiere_at, and years near the publication.
  for (const v of synth) {
    const at = local(v.premiere_at ?? v.published_at), text = v.title + ' ' + v.description;
    for (const [name, re, months] of SEASON_WORDS) if (re.test(v.description) && !months.includes(monthOf(at.date))) flag('date words', `${v.video_id} mentions ${name} in ${MONTHS[monthOf(at.date) - 1]}`);
    for (const m of text.matchAll(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/g)) {
      const d = `${at.year}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      if (weekdayOf(d) !== m[1]) flag('date words', `${v.video_id}: "${m[0]}" but ${d} is a ${weekdayOf(d)}`);
    }
    const p = v.description.match(/Premieres (\w+), (\w+) (\d+) at (\d+)(?::(\d\d))? (am|pm) Pacific/);
    if (p) {
      const h = (+p[4] % 12) + (p[6] === 'pm' ? 12 : 0), stated = h * 60 + (+(p[5] ?? 0)), pa = v.premiere_at && local(v.premiere_at);
      if (!pa || pa.min !== stated || MONTHS[monthOf(pa.date) - 1] !== p[2] || +pa.date.slice(8) !== +p[3]) flag('date words', `${v.video_id} states a premiere time that is not its premiere_at`);
    }
    for (const y of text.match(/\b20\d\d\b/g) ?? []) if (Math.abs(+y - at.year) > 1) flag('date words', `${v.video_id} mentions ${y}, published ${at.year}`);
  }
  // 6. Channels publish at believable cadences: never twice in 12 hours, at most 20 in 30 days, no gap over 120 days.
  const byChannel = new Map();
  for (const v of synth) {if (!byChannel.has(v.channel_id)) byChannel.set(v.channel_id, []); byChannel.get(v.channel_id).push(Date.parse(v.published_at));}
  for (const [channel, times] of sample ? [] : byChannel) {
    times.sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
      if (times[i] - times[i - 1] < 12 * 3600000) flag('channel cadence', `${channel} publishes twice within 12 hours`);
      if (times[i] - times[i - 1] > 120 * 86400000) flag('channel cadence', `${channel} goes ${Math.round((times[i] - times[i - 1]) / 86400000)} days without a video`);
      const window = times.filter(t => t > times[i] - 30 * 86400000 && t <= times[i]).length;
      if (window > 20) flag('channel cadence', `${channel} publishes ${window} videos in 30 days`);
    }
  }
  // 7. Repetition: no sentence in more than 2% of descriptions, and none repeated across comments.
  for (const [kind, texts] of [['descriptions', synth.map(v => v.description).filter(Boolean)], ['comments', seed.comments.map(c => c.text)], ['transcripts', transcriptTexts(catalogue)]]) {
    for (const [sentence, n] of repeats(texts).over.slice(0, 10)) flag('repeated sentences', `${kind}: "${sentence}" in ${n}`);
  }
  for (const [label, n] of chapterRepeats({videos: seed.videos.filter(synthChapters)}).over.slice(0, 10)) flag('repeated sentences', `chapter label "${label}" in ${n} videos`);
  // 8. Commenters have their own voices: at least four different styles among people with three or more comments, and no
  // one style for more than half of them. A style is length band, starting lowercase, exclaiming, asking, giving numbers
  // and using colons or semicolons.
  const authors = new Map();
  for (const c of seed.comments.filter(x => !x.author_is_creator)) {if (!authors.has(c.author_name)) authors.set(c.author_name, []); authors.get(c.author_name).push(c.text);}
  const styles = [...authors.values()].filter(t => t.length >= 3).map(texts => {
    const avg = texts.reduce((n, t) => n + t.split(/\s+/).length, 0) / texts.length;
    return [avg < 6 ? 'short' : avg < 13 ? 'medium' : 'long', share(texts.filter(t => /^[a-z]/.test(t)).length, texts.length) >= 0.5,
      share(texts.filter(t => t.includes('!')).length, texts.length) >= 0.5, share(texts.filter(t => t.includes('?')).length, texts.length) >= 0.5,
      share(texts.filter(t => /\d/.test(t)).length, texts.length) >= 0.5, share(texts.filter(t => /[;:]/.test(t)).length, texts.length) >= 0.5].join('/');
  });
  if (styles.length >= 4 && (new Set(styles).size < 4 || topShare(styles) > 0.5)) flag('comment voices', `${new Set(styles).size} styles among ${styles.length} commenters`);
  // 9. People act at waking hours. Comments between 6:30 am and 11:30 pm; playlist saves, subscriptions and feedback,
  // which happen while or just after watching, within the viewing rule's hours (not between 1 and 6 am).
  for (const c of seed.comments) {
    const m = local(c.posted_at).min;
    if (m < 6 * 60 + 30 || m > 23 * 60 + 30) flag('waking hours', `${c.comment_id} posted at ${local(c.posted_at).hhmm}`);
  }
  const acts = [...seed.playlists.flatMap(p => p.items.map(i => [p.playlist_id + ' ' + i.video_id, i.added_at])),
    ...seed.subscriptions.map(x => [x.subscription_id, x.subscribed_at]), ...seed.feedback.map(f => [f.feedback_id, f.created_at])];
  for (const [id, at] of acts) {const m = local(at).min; if (m >= 60 && m < 6 * 60) flag('waking hours', `${id} at ${local(at).hhmm}`);}
  // 9b. The owner comments on a video after watching it, and does not watch what their own feedback turned away.
  for (const c of seed.comments) {
    if (c.author_person_id === seed.owner_person_id && !seed.history.some(r => r.video_id === c.video_id && Date.parse(r.watched_at) + r.watched_s * 1000 <= Date.parse(c.posted_at))) {
      flag('acts after viewing', `${c.comment_id}: the owner comments on a video before watching it`);
    }
  }
  for (const f of seed.feedback) {
    const after = seed.history.filter(r => Date.parse(r.watched_at) > Date.parse(f.created_at)
      && (f.kind === 'not_interested' ? r.video_id === f.video_id : videos.get(r.video_id).channel_id === f.channel_id));
    if (after.length) flag('acts after viewing', `${f.feedback_id}: ${after.length} rows of what it turned away come after it`);
  }
  // 9d. Rewatching: no video opened more than four times; fewer videos opened twice than once, and three times than
  // twice; and sittings before a video is finished (90% seen) add up to no more than its length (a tenth's tolerance).
  {
    const own = new Map();
    for (const r of [...seed.history].sort((a, b) => Date.parse(a.watched_at) - Date.parse(b.watched_at))) {
      if (fxHistory.has(r.row_id)) continue;
      if (!own.has(r.video_id)) own.set(r.video_id, []);
      own.get(r.video_id).push(r);
    }
    const views = n => [...own.values()].filter(list => list.length === n).length;
    const most = Math.max(0, ...[...own.values()].map(list => list.length));
    if (most > 4) flag('rewatching', `a video is opened ${most} times`);
    if (own.size >= 50 && !(views(1) > views(2) && views(2) > views(3))) flag('rewatching', `videos opened once, twice, three times: ${views(1)}, ${views(2)}, ${views(3)}`);
    // The owner has opened no more than 70% of the videos of the channels they watch, published by their last row.
    if (own.size >= 50) {
      const last = Math.max(...seed.history.map(r => Date.parse(r.watched_at))), watchedChannels = new Set([...own.keys()].map(id => videos.get(id).channel_id));
      const available = seed.videos.filter(v => watchedChannels.has(v.channel_id) && Date.parse(v.premiere_at ?? v.published_at) <= last).length;
      if (own.size / available > 0.7) flag('rewatching', `the owner has opened ${own.size} of ${available} videos on their channels`);
    }
    for (const [id, list] of own) {
      const length = videos.get(id).duration_s;
      let seen = 0;
      for (const r of list) {
        if (seen < 0.9 * length && seen + r.watched_s > 1.1 * length) {flag('rewatching', `${id}: sittings add up to ${seen + r.watched_s} s of a ${length} s video before it is finished`); break;}
        seen += r.watched_s;
      }
    }
  }
  // 9c. No constant gaps between one viewing ending and the next starting on the same device (within ten minutes): no gap
  // value in more than 10% of them, and at least 20 different ones.
  {
    const gaps = [];
    for (const list of byDevice.values()) for (let i = 1; i < list.length; i++) {
      if (fxHistory.has(list[i].row_id) || fxChild.has(list[i].row_id)) continue;
      const gap = Date.parse(list[i].watched_at) - Date.parse(list[i - 1].watched_at) - list[i - 1].watched_s * 1000;
      if (gap >= 0 && gap < 600000) gaps.push(gap);
    }
    if (gaps.length >= 20 && (topShare(gaps) > 0.1 || new Set(gaps).size < 20)) {
      flag('constant gaps', `${new Set(gaps).size} distinct gaps in ${gaps.length} back-to-back viewings, the commonest in ${Math.round(topShare(gaps) * 100)}%`);
    }
  }
  // 10. A child's viewing fits school days and what the settings allowed at the time.
  for (const s of seed.supervised) {
    const rank = l => ['all', '9+', '13+', '18+'].indexOf(l);
    for (const r of s.rows) {
      const l = local(r.watched_at), v = videos.get(r.video_id);
      if (l.min < 7 * 60 || l.min > 20 * 60 + 30) flag('child viewing', `${r.row_id} at ${l.hhmm}`);
      if (schoolDay(l.date) && l.min >= 8 * 60 && l.min < 15 * 60) flag('child viewing', `${r.row_id} during school hours on ${l.date}`);
      const blocked = s.blocked_channels.some(b => b.channel_id === v.channel_id && Date.parse(b.since) <= Date.parse(r.watched_at));
      if (r.outcome === 'watched' && (blocked || rank(v.content_level) > rank(s.content_level))) flag('child viewing', `${r.row_id}: watched a video the settings did not allow`);
      if (r.outcome === 'blocked' && (r.reason === 'blocked_channel' ? !blocked : r.reason === 'above_level' ? rank(v.content_level) <= rank(s.content_level) : false)) {
        flag('child viewing', `${r.row_id}: blocked for ${r.reason}, which did not apply then`);
      }
    }
  }
  // 11. No real brands, products or platforms, and no retired name, in names, titles, descriptions, transcripts, comments
  // or playlists.
  const named = [...synthChannels.map(c => [c.channel_id, c.name + ' ' + c.description]), ...synth.map(v => [v.video_id, v.title + ' ' + v.description
    + ' ' + (v.transcript ?? []).map(s => s.text).join(' ')]), ...seed.videos.filter(v => isReal(v) && synthChapters(v) && v.chapters.length)
    .map(v => [v.video_id + ' chapters', v.chapters.map(c => c.title).join(' ')]), ...seed.comments.map(c => [c.comment_id, c.author_name + ' ' + c.text])];
  for (const [id, text] of [...named, ...seed.playlists.map(p => [p.playlist_id, p.name + ' ' + p.description])]) {
    const m = text.match(BRANDS) ?? text.match(RETIRED_NAMES);
    if (m) flag('real names', `${id} names ${m[0]}`);
  }
  // 13. Authored titles, names and descriptions (lesson 2's measures).
  {
    const t = titlePatterns(synth.map(v => v.title));
    for (const k of ['openings', 'endings', 'frames', 'trigrams', 'short_first', 'short_last']) for (const [x, n] of t[k].slice(0, 5)) flag('title patterns', `${k}: "${x}" in ${n} titles`);
    if (t.first_page_run >= 3) flag('title patterns', `the first alphabetical page has ${t.first_page_run} titles in a row with one opening`);
    if (t.first_page_first_word_run >= 5) flag('title patterns', `the first alphabetical page has ${t.first_page_first_word_run} titles in a row with one first word`);
    const names = [...synthChannels.map(c => c.name), ...new Set(seed.comments.filter(c => !c.author_is_creator).map(c => c.author_name)), ...seed.playlists.filter(p => p.name).map(p => p.name)];
    const n = namePatterns(names);
    for (const [x, c] of [...n.words, ...n.prefixes].slice(0, 5)) flag('name patterns', `"${x}" in ${c} names`);
    const d = descriptionPatterns([...synth.map(v => v.description), ...synthChannels.map(c => c.description), ...seed.playlists.map(p => p.description)].filter(Boolean));
    for (const k of ['openings', 'sentences', 'trigrams', 'fourgrams']) for (const [x, c] of d[k].slice(0, 5)) flag('description patterns', `${k}: "${x}" in ${c}`);
  }
  // 14. Many distinct commenters: at least one author per four comments, and nobody but the owner with more than 5% of them.
  {
    const n = seed.comments.length, by = tally(seed.comments.map(c => c.author_name));
    if (n >= 20 && by.size * 4 < n) flag('commenters', `${by.size} authors for ${n} comments`);
    const cap = Math.max(4, Math.ceil(n * 0.05));
    for (const [author, c] of by) if (c > cap && !seed.comments.some(x => x.author_name === author && x.author_person_id === seed.owner_person_id)) flag('commenters', `${author} wrote ${c} of ${n}`);
  }
  // 15. Uploads per channel: no minute of the day for more than a fifth of them (when three or more), few on :00 seconds,
  // gaps that are not all one length, and at least one late, early or skipped upload (a gap two days off the usual one).
  for (const [channel, list] of sample ? [] : byChannel) {
    const times = synth.filter(v => v.channel_id === channel).map(v => v.premiere_at ?? v.published_at).sort((a, b) => Date.parse(a) - Date.parse(b));
    if (times.length < 6) continue;
    const top = Math.max(...tally(times.map(t => local(t).hhmm)).values());
    if (top >= 3 && top / times.length > 0.2) flag('upload times', `${channel}: ${top} of ${times.length} at one minute of the day`);
    if (times.filter(t => local(t).sec === 0).length >= 2 && share(times.filter(t => local(t).sec === 0).length, times.length) > 0.15) flag('upload times', `${channel}: ${times.filter(t => local(t).sec === 0).length} of ${times.length} on :00 seconds`);
    const gaps = times.slice(1).map((t, i) => Math.round((Date.parse(t) - Date.parse(times[i])) / 86400000));
    if (gaps.length >= 8) {
      const counts = tally(gaps.map(String)), usual = +[...counts].sort((a, b) => b[1] - a[1])[0][0];
      if (counts.size < 3 || Math.max(...counts.values()) / gaps.length > 0.7) flag('upload times', `${channel}: gaps of ${[...counts.keys()].join(', ')} days only`);
      if (!gaps.some(g => Math.abs(g - usual) >= 2)) flag('upload times', `${channel}: never late, early or skipped`);
    }
    void list;
  }
  // 16. Every kind of record: no more than 10% on :00 seconds (at least 3: with random seconds, 2 of 17 subscriptions
  // happen by chance one time in 30) or 5% on the hour, and no more than about 3% on one day (at least 2).
  for (const [kind, times] of timeKinds(catalogue)) {
    if (times.length >= 10) {
      const whole = times.filter(t => local(t).sec === 0).length, hour = times.filter(t => local(t).sec === 0 && local(t).min % 60 === 0).length;
      if (whole >= 3 && whole / times.length > 0.1) flag('system times', `${kind}: ${whole} of ${times.length} on :00 seconds`);
      if (hour / times.length > 0.05) flag('system times', `${kind}: ${hour} of ${times.length} on the hour`);
    }
    const perDay = tally(times.map(t => local(t).date)), most = Math.max(0, ...perDay.values()), limit = Math.max(2, Math.ceil(times.length * 0.03));
    if (!sample && most > limit) flag('batches', `${kind}: ${most} of ${times.length} on one day (limit ${limit})`);
  }
  // 17. One person watches one thing at a time: the owner's rows do not overlap across devices.
  {
    const list = [...seed.history].sort((a, b) => Date.parse(a.watched_at) - Date.parse(b.watched_at));
    for (let i = 1, end = 0, last = null; i <= list.length; i++) {
      const prev = list[i - 1];
      if (last && prev.device_id !== last.device_id && Date.parse(prev.watched_at) < end) flag('overlapping viewing', `${last.row_id} and ${prev.row_id} overlap on two devices`);
      if (Date.parse(prev.watched_at) + prev.watched_s * 1000 > end) {end = Date.parse(prev.watched_at) + prev.watched_s * 1000; last = prev;}
    }
  }
  // 12. A series part comes after the part before it on the same channel.
  for (const v of synth) {
    const m = v.title.match(/^(.*), part (\d+)$/);
    if (m && +m[2] > 1 && !synth.some(x => x.channel_id === v.channel_id && x.title === `${m[1]}, part ${+m[2] - 1}` && Date.parse(x.published_at) < Date.parse(v.published_at))) {
      flag('series order', `${v.video_id} is part ${m[2]} with no part ${+m[2] - 1} before it`);
    }
  }
  return problems;
}

const RULES = ['fixed clock time', 'constant delay', 'viewing hours', 'weekend skew', 'viewing spread', 'overlapping viewing', 'date words', 'channel cadence',
  'repeated sentences', 'comment voices', 'waking hours', 'acts after viewing', 'rewatching', 'constant gaps', 'child viewing', 'real names', 'series order',
  'title patterns', 'name patterns', 'description patterns', 'commenters', 'upload times', 'system times', 'batches'];
module.exports = {realism, textStats, RULES, LIMITS, titlePatterns, namePatterns, descriptionPatterns, chapterRepeats};
