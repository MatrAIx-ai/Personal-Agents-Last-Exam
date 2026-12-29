'use strict';
// Maintainer script (not run by tests or the verifier). Writes the real catalog snapshot in data/real/:
//   films.json   160 films: names, years, runtimes, US and UK release dates with their MPA and BBFC certificates,
//                the narrative location, cast with character names, and crew, from Wikidata (CC0); each US release
//                date and runtime checked against the film's English Wikipedia infobox, genres from the article's lead
//                and then Wikidata (the rule at GENRE_WORDS), and a synopsis shortened from the lead (CC BY-SA 4.0).
//   series.json  47 series from TVmaze (CC BY-SA 4.0): name, premiere, runtime, summary, every episode (season,
//                number, name, air date, runtime, summary), cast with character names, and crew; genres from the
//                series' English Wikipedia lead, then TVmaze (the rule at TVMAZE_GENRE).
// Every record names its source (a permanent link: Wikidata revision, Wikipedia oldid, TVmaze show page).
// Which films and series are taken is decided here (ROLE_FILMS, SERIES and the rules in chooseFilms), so a rerun on
// the same cached answers writes the same bytes. Raw answers are cached under KINODEX_RAW (never committed); the
// User-Agent contact comes from KINODEX_CONTACT and is sent to Wikimedia's hosts only (Wikidata, Wikipedia); TVmaze gets a
// User-Agent without a contact. Usage, from the package directory (needs the network on first run):
//   KINODEX_RAW=<dir> KINODEX_CONTACT=<url> node dev/import-real-catalog.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const RAW = process.env.KINODEX_RAW || path.join(require('node:os').tmpdir(), 'kinodex-real');
const UA = 'Kinodex-import/1.0 (+' + (process.env.KINODEX_CONTACT || 'https://example.org') + ')', PLAIN_UA = 'Kinodex-import/1.0';
// The contact goes only to Wikimedia's own hosts (wikidata.org, wikipedia.org and their subdomains).
const userAgent = url => (/(^|\.)(wikidata|wikipedia|wikimedia)\.org$/i.test(new URL(url).hostname) ? UA : PLAIN_UA);
const QUERIED_ON = '2026-12-12';
const WINDOW = ['2025-01-01', '2026-12-31'];

// ---------- cached fetch ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0;
async function cached(kind, key, url, init = {}) {
  const file = path.join(RAW, kind, crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')).body;
  fs.mkdirSync(path.dirname(file), {recursive: true});
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = 1000 - (Date.now() - last); if (wait > 0) await sleep(wait); last = Date.now(); // at most one request a second
    const res = await fetch(url, {...init, headers: {'User-Agent': userAgent(url), Accept: 'application/json', ...(init.headers || {})}});
    if (res.status === 429 || res.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
    if (!res.ok) throw Error(kind + ' answered ' + res.status + ' for ' + key);
    const body = await res.json();
    fs.writeFileSync(file, JSON.stringify({url, key, fetched_at: new Date().toISOString(), body}));
    return body;
  }
  throw Error(kind + ' kept failing for ' + key);
}
const sparql = (key, query) => cached('wikidata-sparql', key, 'https://query.wikidata.org/sparql', {method: 'POST',
  headers: {Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded'}, body: 'query=' + encodeURIComponent(query)})
  .then(j => j.results.bindings);
const wd = ids => cached('wikidata-entities', ids.join('|'), 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels|sitelinks|info&languages=en|mul&sitefilter=enwiki&ids=' + ids.join('|'));
const wdLabels = ids => cached('wikidata-labels', ids.join('|'), 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en|mul&ids=' + ids.join('|'));
const wp = titles => cached('wikipedia', titles.join('|'), 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=revisions|extracts&rvprop=ids|content&rvslots=main&exintro=1&explaintext=1&exlimit=20&titles=' + titles.map(encodeURIComponent).join('|'));
const tvmaze = p => cached('tvmaze', p, 'https://api.tvmaze.com/' + p);
const chunks = (list, n) => Array.from({length: Math.ceil(list.length / n)}, (_, i) => list.slice(i * n, i * n + n));
const qid = uri => uri.replace(/^.*\/entity\//, '');

// ---------- what is taken ----------
// Films that play a part in the approved scenarios (dev/build-fixtures.cjs maps each role to its record).
const ROLE_FILMS = {
  'lantern-hill': 'Q102438',         // Harry Potter and the Philosopher's Stone (2001, PG; UK PG, both dates confirmed): "Is it OK for Mira?"; Ines's UK answer needs the UK release
  'fieldglass': 'Q109228991',        // Dune: Part Two (2024, PG-13; BBFC 12A): stays on Northcast after Brightreel ends
  'copper-sky': 'Q24278982',         // Indiana Jones and the Dial of Destiny (2023, PG-13; BBFC 12A): leaving, then rental only
  'quiet-harbour': 'Q106577763',     // Downton Abbey: A New Era (2022, PG; BBFC PG)
  'salt-year': 'Q127367',            // The Lord of the Rings: The Fellowship of the Ring (2001): theatrical and extended editions
  'wrenfield-clock': 'Q47492499',    // Detective Pikachu (2019, PG; BBFC PG)
  'pellmoor-junction': 'Q133886934', // Reminders of Him (2026, PG-13): the pending credit correction (needs a character name)
  'ambervane': 'Q107105860',         // Project Hail Mary (2026, PG-13; BBFC 12A): an offer that starts on Northcast
  'marrow-bay': 'Q101666960',        // The Guilty (2021, R; BBFC 15)
};
// Real alternate cuts, each from the article named (read 2026-12-12). Only these films get a second edition.
const EDITIONS = {
  Q127367: {label: 'Extended', source: 'The Lord of the Rings: The Fellowship of the Ring', note: 'extended edition (2002 DVD release)'},
};
// Series by TVmaze ID, with the part each plays in dev/build-fixtures.cjs.
const SERIES = [
  [75632, 'harbor-lights'],   // The Pitt: seasons in Jan 2025 and Jan 2026; season 3 listed for Jan 2027 (the season-3 event)
  [75030, 'returning'],       // Paradise: Dana's new-season alert fires when season 2 is added (Feb 2026)
  [34685, 'november'],        // The Gilded Age: season 4 starts 1 Nov 2026
  [48830, 'december'],        // Only Murders in the Building: season 6 starts 8 Dec 2026, after the clock
  [52363, 'pocket-comets'],   // Win or Lose: an animated family series Mira watches with Dana
  [44933, 'watchlist'],       // Severance
  [52341, 'watchlist'],       // Andor
  [55350, null], [63498, null], [66869, null], [67884, null], [68752, null], [45039, null], [51394, null], [46562, null],
  [75605, null], [53647, null], [52336, null], [50603, null], [2993, null], [86175, null], [44778, null], [44458, null], [44776, null],
  // More real episodes for the months the series above leave thin (summer 2025, and May to September 2026).
  [54198, null], [66625, null], [63192, null], [63386, null], [77778, null], [77003, null], [83331, null], [68801, null], [92196, null],
  [54914, null], [60743, null], [8161, null],
];
// Added 2026-12-12, after the first coverage count (dated records were 28% real): series that premiered from September
// 2024 on, so nearly every episode falls in 2025-26, picked for the months the series above leave thinnest. They are
// marked batch 2; dev/build-fixtures.cjs draws their synthetic records (listing times, guide, offers) from a separate
// random stream, so every record built from the first 36 series stays as it was. They play no scenario part.
const MORE_SERIES = [
  66872,  // Matlock (CBS, 2024)
  76566,  // Georgie & Mandy's First Marriage (CBS, 2024)
  73811,  // NCIS: Origins (CBS, 2024)
  76487,  // Happy's Place (NBC, 2024)
  74706,  // Tyler Perry's Beauty in Black (Netflix, 2024)
  75183,  // Shifting Gears (ABC, 2025)
  64507,  // Watson (CBS, 2025)
  76568,  // Sheriff Country (CBS, 2025)
  82705,  // Boston Blue (CBS, 2025)
  84556,  // Best Medicine (FOX, 2026)
  82211,  // CIA (CBS, 2026)
];
const RECENT_PER_MONTH = 3; // films from each month of 2025-26 (role films included); the rest of the 160 are earlier

// ---------- mappings ----------
const MPA = {Q18665330: 'G', Q18665334: 'PG', Q18665339: 'PG-13', Q18665344: 'R', Q18665349: 'NC-17'};
const BBFC_LABEL = /^(U|PG|12A|12|15|18|R18)\b/;
// Film genres. The first sentence of a film's English Wikipedia lead says what the film is ("a 1979 American epic war
// film"). Every genre word of that description is kept, and the main genre, listed first, is the one the description
// ends on, its head word: "a science fiction horror film" is a horror film, "a science fiction action film" an action
// film. Wikidata's genre statements (P136, preferred rank first; none of the 160 films has one) then add the genres
// they name most often (ties in statement order) until there are three, and at least the first of them when the lead
// already names three, but never one the lead rules out:
// - Animation, Documentary and Musical say what form a film takes and come from the lead alone. A "live-action
//   animated" film is a live-action film; Wikidata files such films, and music biopics, under these forms.
// - Science fiction and Fantasy exclude each other unless the lead names both. When the lead names neither and
//   Wikidata names both, neither is added.
// - Family, an audience rather than a kind of story, is added whatever the count.
// A film whose lead names no genre ("a 1999 American film") takes Wikidata's most-named genre first.
// Genre words of a lead or a Wikidata label, and the Kinodex genres each names. Words not listed (epic, psychological,
// supernatural, survival, sports, coming-of-age...) name no Kinodex genre.
const GENRE_WORDS = [[/^(?:comedy[- ]drama|tragi-?comedy)$/, ['Comedy', 'Drama']], [/^action[- ]adventure$/, ['Action', 'Adventure']],
  [/^(?:science fiction|sci-fi|space opera|dystopian|post-apocalyptic|cyberpunk|tech[- ]noir)$/, ['Science fiction']], [/^(?:fantasy|sword and sorcery)$/, ['Fantasy']],
  [/^(?:horror|slasher)$/, ['Horror']], [/^(?:thriller|techno-thriller|suspense|spy)$/, ['Thriller']], [/^(?:crime|gangster|heist|neo[- ]noir|noir|police procedural)$/, ['Crime']],
  [/^(?:mystery|detective|whodunit)$/, ['Mystery']], [/^(?:action|superhero)$/, ['Action']], [/^(?:adventure|swashbuckler)$/, ['Adventure']], [/^(?:war|anti-war)$/, ['War']],
  [/^western$/, ['Western']], [/^musical$/, ['Musical']], [/^documentary$/, ['Documentary']], [/^(?:animated|animation)$/, ['Animation']],
  [/^(?:comedy|satirical|satire|parody|sitcom)$/, ['Comedy']], [/^(?:drama|melodrama)$/, ['Drama']], [/^(?:romantic|romance)$/, ['Romance']],
  [/^(?:biographical|biopic)$/, ['Biography']], [/^(?:historical|period)$/, ['History']], [/^(?:family|children's)$/, ['Family']]];
// Words read as one ("black comedy" and "body horror" need not be: their last word names the genre).
const GENRE_UNITS = ['comedy drama', 'science fiction', 'space opera', 'tech noir', 'neo noir', 'police procedural', 'sword and sorcery'];
const FORM_GENRES = ['Animation', 'Documentary', 'Musical'];
// Series genres follow the film rule with TVmaze in Wikidata's place. The first sentence of the series' English Wikipedia
// lead ("an American sports comedy-drama television series") gives the main genre and every genre it names; a series
// TVmaze types as Animation is Animation too. Then every genre TVmaze lists is added, with no cap: TVmaze lists at most
// three, in one fixed order for every series (Drama before Comedy, and so on), not an order of importance, so a cap would
// drop one by that order. Science fiction and Fantasy go together only when the lead names both, as for films. With no
// article, or a lead that names no genre, the series has TVmaze's genres in TVmaze's order. TVmaze's tags for a setting or subject
// (Medical, Legal, Sports, Music, Food...) name no genre: a medical series can be a sitcom, and a series about musicians
// is not a musical. So a series is a Comedy or a Musical only when its lead or TVmaze says so (TVmaze has no Musical).
// Espionage reads as Thriller and Supernatural as Fantasy, the kinds of story they name.
const TVMAZE_GENRE = {Drama: 'Drama', Comedy: 'Comedy', Action: 'Action', Crime: 'Crime', 'Science-Fiction': 'Science fiction', Thriller: 'Thriller',
  Horror: 'Horror', Romance: 'Romance', Fantasy: 'Fantasy', Family: 'Family', Mystery: 'Mystery', Adventure: 'Adventure', Western: 'Western', War: 'War',
  History: 'History', Children: 'Family', Espionage: 'Thriller', Supernatural: 'Fantasy'};
const CREW = {P57: 'director', P58: 'writer', P86: 'composer', P344: 'cinematographer', P1040: 'editor', P162: 'producer'};
const CREW_MAX = {director: 2, writer: 2, composer: 1, cinematographer: 1, editor: 1, producer: 2};
const TV_CREW = {Creator: 'writer', Developer: 'writer', 'Executive Producer': 'producer', Showrunner: 'producer', Director: 'director',
  'Music By': 'composer', Composer: 'composer', 'Director of Photography': 'cinematographer', Editor: 'editor'};
const CAST_MAX = 8;

// ---------- text ----------
const clean = s => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, '’').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').replace(/ ([,.;:!?])(?=\s|$)/g, '$1').trim();
// (TVmaze's summaries are HTML: a tag becomes a space, and a space so left before a comma or full stop, as in
// "<i>Win or Lose</i>,", is taken out.)
// Sentences of a plain text; keeps "Dr.", "Lt.", "v." and initials inside a sentence.
const ABBREVIATION = /(?:\b[A-Z]|\b(?:Dr|Mr|Mrs|Ms|St|Jr|Sr|vs|v|Mt|No|Vol|Inc|Ltd|Co|U\.S|D\.C|Lt|Col|Gen|Capt|Sgt|Cpl|Maj|Adm|Det|Prof|Rev|Gov|Sen|Rep|Hon|Fr))\.$/;
// Splits after . ! or ? followed by a capital, then rejoins pieces that end in an initial or a short title.
const sentences = text => {
  const out = [];
  for (const piece of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?]["\u201d)]?)\s+(?=["\u201c(]?[A-Z0-9])/)) {
    if (out.length && ABBREVIATION.test(out[out.length - 1])) out[out.length - 1] += ' ' + piece;
    else out.push(piece);
  }
  return out.filter(Boolean);
};
const shorten = (text, max) => {
  let out = '';
  for (const s of sentences(text)) { if ((out + ' ' + s).trim().length > max) break; out = (out + ' ' + s).trim(); }
  // A first sentence longer than the limit is kept whole up to twice the limit, rather than cut in the middle.
  const first = sentences(text)[0] || '';
  return out || (first.length <= 2 * max ? first : text.slice(0, text.lastIndexOf(' ', max - 1)) + '…');
};
// A sentence of the lead about the story: it says what the film follows or is about. "In the film, …" counts only at the
// start of a sentence: "in the film industry" or "their roles in the film" is about the making of the film.
const PLOT_CUE = /\b(follows|centers on|centres on|tells the story|story of|chronicles|depicts|revolves around|in which|set in|focuses on)\b|^In the film\b|\bstars?\b[^.]*\bas\b[^.]*\bwho\b/i;
// Never a story sentence: the film's money, prizes, making or release, or the cast's preparation; nor one that gives away
// the film's climax, twist or ending. The second list is matched in lower case only, so "Jack Twist" is a name and
// "career-ending" is not an ending.
const NOT_PLOT = /\b(grossed|box office|premiered|received|nominat|award|review|approached|studio|rights|development|filming|principal photography|announced|release|prepar|script|screenplay|research|casting)/i;
const SPOILER = /\b(climax|twist|(?<!-)ending|finale|reveal)/;
// A sentence that opens with a pronoun for a person ("He developed the script…") refers to someone the synopsis has not named.
const PRONOUN_START = /^["“(]?(He|She|They|His|Her|Their|Him|Them)\b/;
// Wikipedia names a person in full once and then by surname alone: "Marty McFly (Fox)", "Montana arrives in Miami". A
// synopsis keeps only two sentences of the lead, so the first mention it keeps may be such a surname. That surname is then
// written as the person's full name, from the film's own Wikidata statements: an actor's surname in brackets from its
// cast, a bare surname from its characters, then its crew. A full name here is two or more capitalised words, not a
// description ("The Narrator", "Bride of Frankenstein"). A surname is left as it is when the synopsis has already used it
// inside a full name ("Doctor Strange", "the James Bond series"); when it is part of a longer name or introduces one
// (the word before it is capitalised, or the word after it unless it is a possessive: "Tyrell Corporation", "Captain John
// Miller", "Clark (Chiwetel Ejiofor)");
// or when an article comes before it ("an Amazon princess"). A word in brackets that is no actor's surname ("Prince Adam
// (He-Man)") is kept. Returns the text and each change, which the record lists (synopsis_source.change).
const SUFFIX = /^(?:Jr\.?|Sr\.?|II|III|IV)$/;
const surnameOf = full => full.trim().split(/\s+/).filter(w => !SUFFIX.test(w)).at(-1);
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME_PART = "\\p{Lu}[\\p{L}'’.-]*";
const namedBefore = (word, text) => new RegExp(NAME_PART + '(?:\\s+' + NAME_PART + ')*\\s+' + escapeRe(word) + '(?![\\p{L}])', 'u').test(text);
const fullName = n => !!n && /^\p{Lu}[\p{L}'’.-]*(?:\s+(?:\p{Lu}[\p{L}'’.-]*|de|del|della|der|di|da|van|von|bin|al|le|la))+$/u.test(n.trim()) && !/^(?:The|A|An)\s/.test(n.trim());
function nameInFull(first, plot, {actors, characters, crew}) {
  const changes = [], find = list => word => list.find(n => fullName(n) && surnameOf(n) === word);
  const actor = find(actors), person = word => find(characters)(word) || find(crew)(word);
  // "(Surname)" after a character: the actor who plays the part.
  const bracketed = plot.replace(/ \((\p{Lu}[\p{L}'’-]+)\)/gu, (m, word, at, whole) => {
    const name = !namedBefore(word, first + ' ' + whole.slice(0, at)) && actor(word);
    if (!name) return m;
    changes.push('"(' + word + ')" written as "(' + name + ')"');
    return ' (' + name + ')';
  });
  // A bare surname.
  let out = '', at = 0;
  for (const m of bracketed.matchAll(/(?<![\p{L}'’.-])(\p{Lu}[\p{L}'’-]*?)(?:['’]s)?(?![\p{L}'’-])/gu)) {
    const word = m[1], before = bracketed.slice(0, m.index), after = bracketed.slice(m.index + m[0].length);
    // After a possessive ("Tolkien's The Return of the King") a capitalised word starts another name.
    const possessive = m[0] !== word;
    const inName = /\p{Lu}[\p{L}'’.-]*["”’]?\s+["“]?$/u.test(before) || (!possessive && /^["”]?\s+["“(]?\p{Lu}/u.test(after));
    const article = /\b(?:a|an|the)\s+$/i.test(before);
    const name = !inName && !article && !namedBefore(word, first + ' ' + out + before.slice(at)) && person(word);
    if (!name) continue;
    changes.push('"' + word + '" written as "' + name + '"');
    out += before.slice(at) + name; at = m.index + word.length;
  }
  return {text: out + bracketed.slice(at), changes};
}
// A film's synopsis: the lead's first sentence (what the film is), then its first sentence about the story if any: one
// the cues mark as about the story, that is not about the film's making, release or ending, and that does not open with a
// pronoun for a person. People the lead names there by surname alone are named in full (nameInFull).
// Spelling mistakes found in the leads when every synopsis was read (2026-12-16), corrected and listed as a change.
const SPELLING = {fufill: 'fulfill'};
// The year a lead dates the film by ("300 is a 2006 epic … film"): Wikipedia's is the first release or showing anywhere,
// Kinodex's (the record's `year`) the US release. Where they differ (300, first shown in 2006 and released in the US in
// 2007; Paddington in Peru, released in the UK in 2024; Obsession, shown at a festival in 2025), the lead's year is left
// out ("300 is an epic … film"), so the synopsis never gives another year than the title page, and the change is listed.
const LEAD_YEAR = /\b(is|was) (a|an) (\d{4}) (\S)/;
const article = next => (/^[aeiou]/i.test(next) ? 'an' : 'a');
function filmSynopsis(extract, people, year) {
  const paras = extract.split(/\n+/).map(p => p.trim()).filter(Boolean), all = sentences(paras.join(' '));
  if (!all.length) return null;
  const plot = all.slice(1).find(s => PLOT_CUE.test(s) && !NOT_PLOT.test(s) && !SPOILER.test(s) && !PRONOUN_START.test(s));
  const named = plot ? nameInFull(all[0], plot, people) : null, both = named && all[0] + ' ' + named.text;
  const out = both && both.length <= 600 ? {text: both, changes: named.changes} : {text: shorten(all[0], 600), changes: []};
  for (const [wrong, right] of Object.entries(SPELLING)) if (new RegExp('\\b' + wrong + '\\b').test(out.text)) {
    out.text = out.text.replace(new RegExp('\\b' + wrong + '\\b', 'g'), right); out.changes.push('the spelling "' + wrong + '" corrected to "' + right + '"');
  }
  const lead = LEAD_YEAR.exec(out.text);
  if (year && lead && Number(lead[3]) !== year) {
    out.text = out.text.replace(LEAD_YEAR, (m, verb, a, y, next) => verb + ' ' + article(next) + ' ' + next);
    out.changes.push('the lead\'s year ' + lead[3] + ' (an earlier release or showing) left out, as Kinodex dates the film by its US release in ' + year);
  }
  return out;
}
// What every synopsis must be: whole sentences, each starting with a capital, a digit or an opening quote or bracket,
// and the last not cut at an abbreviation or mid-word. A film's synopsis joins two sentences from different places in the
// lead, so its second may not open with a pronoun for a person (a summary from TVmaze is its first sentences, in order).
// A film's synopsis never dates the film by another year than its record (`year`).
function checkSynopsis(where, text, {joined = false, year = null} = {}) {
  const all = sentences(text), problems = [];
  for (const [i, s] of all.entries()) {
    if (!/^["“‘(]?[\p{Lu}0-9]/u.test(s)) problems.push('a sentence starts mid-sentence: ' + s.slice(0, 60));
    if (joined && i && PRONOUN_START.test(s)) problems.push('a sentence opens with a pronoun: ' + s.slice(0, 60));
  }
  const lead = LEAD_YEAR.exec(text);
  if (year && lead && Number(lead[3]) !== year) problems.push('it dates the film ' + lead[3] + ', the record ' + year);
  if (!/[.!?"”)’…]$/.test(text) || ABBREVIATION.test(text)) problems.push('the last sentence is cut: …' + text.slice(-40));
  if (problems.length) throw Error('Synopsis of ' + where + ': ' + problems.join('; '));
}

// ---------- genres ----------
const genreTokens = text => {
  const w = text.toLowerCase().replace(/[\u2013\u2014]/g, ' ').replace(/[^a-z0-9'/ -]/g, ' ').split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < w.length;) {
    let n = 4; while (n > 1 && !GENRE_UNITS.includes(w.slice(i, i + n).join(' '))) n--;
    out.push(w.slice(i, i + n).join(' ')); i += n;
  }
  return out;
};
// The genres a description names: its head (the last genre word) first, then the others in reading order.
function namedGenres(text) {
  const t = genreTokens(text), live = t.some(x => x.startsWith('live-action'));
  const named = t.map(x => ((GENRE_WORDS.find(([re]) => re.test(x)) || [])[1] || []).filter(g => !(live && g === 'Animation'))).filter(x => x.length);
  const out = [...(named.at(-1) || [])];
  for (const gs of named.slice(0, -1)) for (const g of gs) if (!out.includes(g)) out.push(g);
  return out;
}
// What the lead's first sentence says the title is: "... is a 1979 American epic war film produced ..." gives
// "American epic war film"; a series' ends on series, sitcom, miniseries or serial.
const FILM_NOUN = 'film|movie', SERIES_NOUN = 'sitcom|miniseries|series|serial';
const firstSentence = extract => sentences(extract.split(/\n+/).map(p => p.trim()).filter(Boolean).join(' '))[0] || '';
const leadDescription = (sentence, noun = FILM_NOUN) => {
  const m = new RegExp('\\b(?:is|was) (?:an?|the) (?:\\d{4} )?(.*?\\b(?:' + noun + '))\\b').exec(sentence); return m ? m[1] : null;
};
// The lead's genres, then a second source's (cands: {g, labels} in priority order) under the rule at GENRE_WORDS; with
// cap false (TVmaze), every candidate the rule allows is added.
function topUp(lead, cands, cap = true) {
  const other = {'Science fiction': 'Fantasy', Fantasy: 'Science fiction'}, named = new Set(cands.map(c => c.g));
  const genres = [...lead], added = {};
  for (const {g, labels} of cands) {
    if (genres.includes(g) || FORM_GENRES.includes(g)) continue;
    if (other[g] && (genres.includes(other[g]) || (named.has(other[g]) && !lead.includes(g)))) continue;
    if (cap && g !== 'Family' && genres.filter(x => x !== 'Family').length >= Math.max(3, lead.filter(x => x !== 'Family').length + 1)) continue;
    genres.push(g); added[g] = labels;
  }
  return {genres: genres.length ? genres : ['Drama'], added};
}
// A film's genres (the rule at GENRE_WORDS) and where each came from.
function filmGenres(extract, wdLabels) {
  const description = leadDescription(firstSentence(extract)), lead = description ? namedGenres(description) : [];
  const named = new Map();
  wdLabels.forEach((l, at) => { for (const g of namedGenres(l)) { const c = named.get(g) || {g, n: 0, at, labels: []}; c.n++; c.labels.push(l); named.set(g, c); } });
  const {genres, added} = topUp(lead, [...named.values()].sort((a, b) => b.n - a.n || a.at - b.at));
  return {genres, from: {lead: description, wikidata: added}};
}
// A series' genres (the rule at TVMAZE_GENRE) and where each came from; extract is null when it has no article.
function seriesGenres(extract, tv, type) {
  const description = extract ? leadDescription(firstSentence(extract), SERIES_NOUN) : null, lead = description ? namedGenres(description) : [];
  if (type === 'Animation' && !lead.includes('Animation')) lead.push('Animation');
  const cands = [...new Set(tv.map(g => TVMAZE_GENRE[g]).filter(Boolean))].map(g => ({g, labels: tv.filter(x => TVMAZE_GENRE[x] === g)}));
  const {genres, added} = topUp(lead, cands, false);
  return {genres, from: {lead: description, tvmaze: tv, type, tvmaze_added: Object.keys(added)}};
}

// ---------- Wikipedia infobox ----------
const infoboxParam = (wikitext, name) => {
  const m = new RegExp('\\|\\s*' + name + '\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[a-z_ ]+\\s*=|\\n\\}\\})', 'i').exec(wikitext);
  return m ? m[1] : '';
};
const linkText = s => s.replace(/\{\{\s*nbsp\s*\}\}|&nbsp;/gi, ' ').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?/g, '').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/<[^>]+>/g, '').trim();
// {{Film date|2025|4|18|United States|...}} groups of year, month, day and an optional place.
function releaseDates(wikitext) {
  const out = [], param = infoboxParam(wikitext, 'released');
  for (const m of param.matchAll(/\{\{\s*film date\s*\|([^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*)\}\}/gi)) {
    const parts = linkText(m[1].replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\[\[([^|\]]*)(?:\|[^\]]*)?\]\]/g, '$1')).split('|').map(s => s.trim()).filter(s => !/^\w+\s*=/.test(s));
    for (let i = 0; i + 2 < parts.length;) {
      if (!/^\d{4}$/.test(parts[i]) || !/^\d{1,2}$/.test(parts[i + 1]) || !/^\d{1,2}$/.test(parts[i + 2])) { i++; continue; }
      const date = parts[i] + '-' + parts[i + 1].padStart(2, '0') + '-' + parts[i + 2].padStart(2, '0');
      const place = parts[i + 3] && !/^\d{4}$/.test(parts[i + 3]) ? linkText(parts[i + 3]) : '';
      out.push({date, place}); i += place ? 4 : 3;
    }
  }
  return out;
}
const FESTIVAL = /festival|premiere|\bfest\b|sxsw|sundance|tribeca|telluride|butt-numb|cinemacon|comic-con|screening|afi\b/i;
const runtimeOf = wikitext => { const m = /(\d{2,3})\s*(?:minutes|min)/i.exec(linkText(infoboxParam(wikitext, 'runtime'))); return m ? Number(m[1]) : null; };
// The billed cast in the infobox's order: list items or <br>-separated names, linked or not.
const norm = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u02bb\u2018\u2019'`.]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const starring = wikitext => infoboxParam(wikitext, 'starring').replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{\s*(?:plain ?list|ubl|unbulleted list)\s*\|/gi, '\n')
  .split(/\n|<br\s*\/?>|\|/).map(x => linkText(x.replace(/^\s*\*\s*/, '').replace(/\}\}\s*$/, '')).replace(/\s*\([^)]*\)\s*$/, '')).filter(x => x && !/[{}=]/.test(x)).map(norm);

// ---------- films ----------
// A series' English Wikipedia article through its Wikidata item, found by IMDb ID (P345) or, without one, TVmaze ID (P8600).
const articleQuery = (property, ids) => `SELECT ?id ?article WHERE { VALUES ?id { ${ids.map(i => '"' + i + '"').join(' ')} }
  ?item wdt:${property} ?id. ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }`;
const recentQuery = `SELECT ?film ?date ?links WHERE {
  ?film wdt:P31 wd:Q11424; p:P577 ?ps. ?ps ps:P577 ?date; pq:P291 wd:Q30.
  FILTER(?date >= "2025-01-01T00:00:00Z"^^xsd:dateTime && ?date < "2027-01-01T00:00:00Z"^^xsd:dateTime)
  ?film wikibase:sitelinks ?links. FILTER(?links >= 15) ?film wdt:P2047 ?dur. ?film wdt:P1657 ?mpa.
  ?article schema:about ?film; schema:isPartOf <https://en.wikipedia.org/>. }`;
const olderQuery = `SELECT ?film ?date ?links WHERE {
  ?film wdt:P31 wd:Q11424; p:P577 ?ps. ?ps ps:P577 ?date; pq:P291 wd:Q30.
  FILTER(?date >= "1978-01-01T00:00:00Z"^^xsd:dateTime && ?date < "2025-01-01T00:00:00Z"^^xsd:dateTime)
  ?film wikibase:sitelinks ?links. FILTER(?links >= 40) ?film wdt:P2047 ?dur. ?film wdt:P1657 ?mpa.
  ?article schema:about ?film; schema:isPartOf <https://en.wikipedia.org/>. }`;

const claimValues = (e, p) => (e.claims[p] || []).filter(st => st.rank !== 'deprecated' && st.mainsnak.datavalue);
const itemIds = (e, p) => claimValues(e, p).map(st => st.mainsnak.datavalue.value.id);
const label = (labels, id) => labels.get(id) || null;
function minutes(e) {
  const st = claimValues(e, 'P2047').find(s => !s.qualifiers) || claimValues(e, 'P2047')[0];
  if (!st) return null;
  const v = st.mainsnak.datavalue.value, unit = v.unit.replace(/^.*\//, ''), n = Number(v.amount);
  return Math.round(unit === 'Q11574' ? n / 60 : unit === 'Q25235' ? n * 60 : n);
}
function datesIn(e, place) {
  return claimValues(e, 'P577').filter(st => (st.qualifiers?.P291 || []).some(q => q.datavalue?.value?.id === place) && st.mainsnak.datavalue.value.precision >= 11)
    .map(st => st.mainsnak.datavalue.value.time.slice(1, 11)).sort();
}

async function main() {
  // Candidates.
  const recent = await sparql('recent-films-2025-2026', recentQuery), older = await sparql('older-films-1978-2024', olderQuery);
  const cand = new Map();
  for (const r of [...recent, ...older]) {
    const id = qid(r.film.value), c = cand.get(id) || {id, links: Number(r.links.value), dates: new Set()};
    c.dates.add(r.date.value.slice(0, 10)); cand.set(id, c);
  }
  const roleIds = Object.values(ROLE_FILMS);
  // Entities for every candidate (claims, labels, enwiki title, last revision).
  const ids = [...new Set([...cand.keys(), ...roleIds])].sort();
  const ent = new Map();
  for (const part of chunks(ids, 50)) for (const [id, e] of Object.entries((await wd(part)).entities)) ent.set(id, e);
  // English Wikipedia: revision, wikitext and lead for every candidate with an article.
  const enwiki = new Map([...ent].filter(([, e]) => e.sitelinks?.enwiki).map(([id, e]) => [e.sitelinks.enwiki.title, id]));
  const page = new Map();
  for (const part of chunks([...enwiki.keys()].sort(), 20)) {
    const j = await wp(part), norm = new Map([...(j.query.normalized || []), ...(j.query.redirects || [])].map(x => [x.to, x.from]));
    for (const pg of j.query.pages || []) {
      if (pg.missing) continue;
      const from = enwiki.get(pg.title) ? pg.title : norm.get(pg.title);
      const rev = pg.revisions?.[0];
      if (from && rev) page.set(enwiki.get(from), {title: pg.title, oldid: rev.revid, wikitext: rev.slots.main.content, extract: pg.extract || ''});
    }
  }
  // Each candidate's checked facts. A US date counts only when Wikidata and the infobox agree, or the infobox alone
  // gives it; a runtime likewise (the infobox wins a disagreement, and the record says so).
  const facts = new Map(), checks = [];
  for (const id of ids) {
    const e = ent.get(id), p = page.get(id);
    if (!e || !p) continue;
    const name = e.labels?.en?.value || e.labels?.mul?.value;
    const infobox = releaseDates(p.wikitext), usAll = infobox.filter(x => /United States|U\.S\.|\bUS\b/.test(x.place));
    // A festival screening or premiere is not a release.
    const usBox = usAll.filter(x => !FESTIVAL.test(x.place)).map(x => x.date).sort();
    const usWd = datesIn(e, 'Q30');
    let us = null, usFrom = null;
    const agreed = usBox.find(d => usWd.includes(d));
    if (agreed) { us = agreed; usFrom = 'wikidata+wikipedia'; }
    else if (usBox.length) { us = usBox[0]; usFrom = 'wikipedia'; if (usWd.length) checks.push(name + ': US date ' + usWd[0] + ' in Wikidata, ' + us + ' in the infobox (infobox kept)'); }
    else if (usWd.length && infobox.length && infobox.every(x => !x.place) && (itemIds(e, 'P495').includes('Q30'))) {
      // An American film whose infobox gives dates without places: the earliest that Wikidata also gives for the US.
      const hit = infobox.map(x => x.date).sort().find(d => usWd.includes(d)); if (hit) { us = hit; usFrom = 'wikidata+wikipedia'; }
    }
    if (!us) continue;
    const rtWd = minutes(e), rtBox = runtimeOf(p.wikitext);
    let runtime = rtBox || rtWd, rtFrom = rtBox && rtWd === rtBox ? 'wikidata+wikipedia' : rtBox ? 'wikipedia' : 'wikidata';
    if (rtBox && rtWd && rtBox !== rtWd) checks.push(name + ': runtime ' + rtWd + ' in Wikidata, ' + rtBox + ' in the infobox (infobox kept)');
    if (!runtime) continue;
    const mpa = itemIds(e, 'P1657').map(x => MPA[x]).filter(Boolean)[0] || null;
    facts.set(id, {id, e, p, name, us, usFrom, runtime, rtFrom, mpa, links: Object.keys(e.sitelinks || {}).length});
  }
  // Choose: the role films, then for each month of 2025-26 the most-linked films released in the US that month
  // (with an MPA rating), then the most-linked earlier films, at most three a year.
  const chosen = new Map(roleIds.map(id => { if (!facts.has(id)) throw Error('Role film ' + id + ' lacks checked facts'); return [id, facts.get(id)]; }));
  const linksOf = id => cand.get(id)?.links || 0;
  const byLinks = [...facts.values()].filter(f => f.mpa).sort((a, b) => linksOf(b.id) - linksOf(a.id) || a.id.localeCompare(b.id));
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const month = y + '-' + String(m).padStart(2, '0');
    let have = [...chosen.values()].filter(f => f.us.slice(0, 7) === month).length;
    for (const f of byLinks) { if (have >= RECENT_PER_MONTH) break; if (f.us.slice(0, 7) === month && !chosen.has(f.id)) { chosen.set(f.id, f); have++; } }
  }
  const perYear = new Map();
  for (const f of chosen.values()) perYear.set(f.us.slice(0, 4), (perYear.get(f.us.slice(0, 4)) || 0) + 1);
  for (const f of byLinks) {
    if (chosen.size >= 160) break;
    const y = f.us.slice(0, 4);
    if (y >= '2025' || chosen.has(f.id) || (perYear.get(y) || 0) >= 3) continue;
    chosen.set(f.id, f); perYear.set(y, (perYear.get(y) || 0) + 1);
  }
  // Labels for people, characters, genres and places.
  const refs = new Set();
  for (const f of chosen.values()) {
    for (const p of ['P136', 'P840', 'P2629', 'P161', ...Object.keys(CREW)]) for (const st of claimValues(f.e, p)) {
      refs.add(st.mainsnak.datavalue.value.id);
      for (const q of st.qualifiers?.P453 || []) if (q.datavalue) refs.add(q.datavalue.value.id);
    }
  }
  const labels = new Map();
  for (const part of chunks([...refs].sort(), 50)) for (const [id, e] of Object.entries((await wdLabels(part)).entities)) {
    const l = e.labels?.en?.value || e.labels?.mul?.value; if (l) labels.set(id, l);
  }
  const films = [];
  for (const f of [...chosen.values()].sort((a, b) => a.us.localeCompare(b.us) || a.name.localeCompare(b.name))) {
    const e = f.e, role = Object.keys(ROLE_FILMS).find(k => ROLE_FILMS[k] === f.id) || null;
    const wdUrl = 'https://www.wikidata.org/wiki/Special:EntityPage/' + f.id + '?oldid=' + e.lastrevid;
    const wpUrl = 'https://en.wikipedia.org/w/index.php?title=' + encodeURIComponent(f.p.title.replace(/ /g, '_')) + '&oldid=' + f.p.oldid;
    const genreSt = claimValues(e, 'P136');
    const {genres, from: genresFrom} = filmGenres(f.p.extract, [...genreSt.filter(st => st.rank === 'preferred'), ...genreSt.filter(st => st.rank !== 'preferred')]
      .map(st => label(labels, st.mainsnak.datavalue.value.id)).filter(Boolean));
    // The UK date: one Wikidata (UK or England) and the infobox agree on, else the infobox's. A UK date Wikidata alone
    // gives is not used: checked against the articles, several were festival screenings or another country's date.
    const ukWd = [...datesIn(e, 'Q145'), ...datesIn(e, 'Q21')].sort();
    const ukBox = releaseDates(f.p.wikitext).filter(x => /United Kingdom|\bUK\b|England/.test(x.place) && !FESTIVAL.test(x.place)).map(x => x.date).sort();
    const uk = ukBox.find(d => ukWd.includes(d)) || ukBox[0] || null;
    const ukFrom = ukBox.find(d => ukWd.includes(d)) ? 'wikidata+wikipedia' : 'wikipedia';
    // The BBFC certificate of the cinema release: the earliest dated statement (later ones are re-ratings and home releases).
    // Since 2002-08-30 the BBFC rates cinema releases 12A and keeps 12 for video, so a 12 on a UK cinema release from that
    // date is the video rating of a 12A film: it is shown as 12A, and the record says so. An undated statement is used as given.
    const bbfcSt = claimValues(e, 'P2629').map((st, i) => ({cert: (label(labels, st.mainsnak.datavalue.value.id) || '').match(BBFC_LABEL)?.[1],
      at: ((st.qualifiers?.P585 || st.qualifiers?.P580 || [])[0]?.datavalue?.value?.time || '+9999').slice(1, 11), i})).filter(x => x.cert)
      .sort((a, b) => a.at.localeCompare(b.at) || a.i - b.i);
    let bbfc = bbfcSt.map(x => x.cert);
    let certFrom = 'wikidata';
    if (bbfc[0] === '12' && uk >= '2002-08-30') { bbfc = ['12A', ...bbfc.filter(x => x !== '12A')]; certFrom = 'wikidata (12, the video category; a cinema release from 2002-08-30 is 12A)'; }
    const releases = [{region: 'US', date: f.us, certification: f.mpa, from: f.usFrom === 'wikipedia' ? 'wikipedia' : 'wikidata+wikipedia', certification_from: 'wikidata'}];
    if (uk && bbfc.length) releases.push({region: 'UK', date: uk, certification: bbfc[0], from: ukFrom, certification_from: certFrom});
    // Cast in the infobox's billing order, then the rest of Wikidata's cast statements in their order.
    const billed = starring(f.p.wikitext);
    const castSt = claimValues(e, 'P161').map((st, i) => {
      const person = st.mainsnak.datavalue.value.id, name = label(labels, person);
      const ch = (st.qualifiers?.P453 || []).map(q => q.datavalue && label(labels, q.datavalue.value.id)).filter(Boolean)[0]
        || (st.qualifiers?.P4633 || []).map(q => q.datavalue?.value).filter(Boolean)[0] || null;
      const at = name ? billed.indexOf(norm(name)) : -1;
      return {wikidata: person, name, character: ch, rank: at >= 0 ? at : 100 + i};
    }).filter(c => c.name && !/^Q\d+$/.test(c.name));
    const seen = new Set();
    const cast = castSt.sort((a, b) => a.rank - b.rank).filter(c => !seen.has(c.wikidata) && seen.add(c.wikidata)).slice(0, CAST_MAX)
      .map(({wikidata, name, character}) => ({wikidata, name, character}));
    const crew = [];
    for (const [p, role] of Object.entries(CREW)) for (const st of claimValues(e, p).slice(0, CREW_MAX[role])) {
      const name = label(labels, st.mainsnak.datavalue.value.id);
      if (name && !/^Q\d+$/.test(name)) crew.push({wikidata: st.mainsnak.datavalue.value.id, name, role});
    }
    const place = itemIds(e, 'P840').map(x => label(labels, x)).filter(Boolean)[0] || null;
    // Everyone the film's Wikidata statements name (all of its cast and crew, not only those kept), to name in full a
    // person the synopsis gives by surname alone.
    const people = {actors: castSt.map(c => c.name), characters: castSt.map(c => c.character),
      crew: Object.keys(CREW).flatMap(p => claimValues(e, p).map(st => label(labels, st.mainsnak.datavalue.value.id)))};
    const year = Number(f.us.slice(0, 4)), written = filmSynopsis(f.p.extract, people, year);
    if (!written) throw Error('No synopsis for ' + f.name);
    const synopsis = written.text;
    checkSynopsis(f.name, synopsis, {joined: true, year});
    const editions = [{label: 'Theatrical', runtime_minutes: f.runtime, from: f.rtFrom}];
    // A festival screening or premiere the infobox gives before the US release (not a release; Kinodex does not list it).
    const fest = releaseDates(f.p.wikitext).filter(x => FESTIVAL.test(x.place) && x.date < f.us).sort((a, b) => a.date.localeCompare(b.date))[0];
    const premiere = fest ? {date: fest.date, place: fest.place.replace(/\s+/g, ' ').trim()} : null;
    films.push({wikidata: f.id, name: f.name, year, role, genres, genres_from: genresFrom, releases, editions, place, premiere, synopsis, cast, crew,
      sources: {wikidata: wdUrl, wikipedia: wpUrl}, synopsis_source: {url: wpUrl, licence: 'CC BY-SA 4.0',
        change: ['shortened from the lead', ...written.changes].join('; ')}});
  }
  // Second editions (EDITIONS): the extended cut's runtime is read from the article's text.
  for (const f of films) {
    const ed = EDITIONS[f.wikidata]; if (!ed) continue;
    // The article gives the minutes of new material and the fan-club credits separately: the cut is the theatrical runtime
    // plus the new material, without the credits.
    const text = page.get(f.wikidata).wikitext, m = /extended (?:edition|version|cut)[^.]{0,200}?(\d{1,3}) minutes of new material[^.]{0,200}?(\d{1,3}) minutes of fan-club credits/i.exec(text);
    if (!m) throw Error('No extended runtime for ' + f.name);
    f.editions.push({label: ed.label, runtime_minutes: f.editions[0].runtime_minutes + Number(m[1]), from: 'wikipedia',
      note: ed.note + ': ' + m[1] + ' minutes of new material, plus ' + m[2] + ' minutes of fan-club credits not counted'});
  }
  // ---------- series ----------
  const shows = [];
  for (const [id, role, batch] of [...SERIES, ...MORE_SERIES.map(x => [x, null, 2])]) shows.push({role, batch, s: await tvmaze('shows/' + id + '?embed[]=episodes&embed[]=cast&embed[]=crew')});
  // Each series' English Wikipedia article, through its Wikidata item: by IMDb ID (P345), or by TVmaze ID (P8600) for a
  // series TVmaze gives no IMDb ID. Where an ID has two articles, the first by name.
  const imdb = shows.filter(x => x.s.externals?.imdb), noImdb = shows.filter(x => !x.s.externals?.imdb);
  const found = [...(await sparql('series-enwiki-imdb-2026-12-14', articleQuery('P345', imdb.map(x => x.s.externals.imdb))))
    .map(r => ({id: String(imdb.find(x => x.s.externals.imdb === r.id.value).s.id), article: r.article.value})),
    ...(noImdb.length ? await sparql('series-enwiki-tvmaze-2026-12-14', articleQuery('P8600', noImdb.map(x => String(x.s.id)))) : []).map(r => ({id: r.id.value, article: r.article.value}))];
  const articleOf = new Map();
  for (const r of found.sort((a, b) => a.article.localeCompare(b.article))) if (!articleOf.has(r.id)) articleOf.set(r.id, decodeURIComponent(r.article.replace(/^.*\/wiki\//, '')).replace(/_/g, ' '));
  const seriesPage = new Map();
  for (const part of chunks([...new Set(articleOf.values())].sort(), 20)) {
    const j = await wp(part), norm = new Map([...(j.query.normalized || []), ...(j.query.redirects || [])].map(x => [x.to, x.from]));
    for (const pg of j.query.pages || []) if (!pg.missing && pg.revisions?.[0]) {
      const page = {title: pg.title, oldid: pg.revisions[0].revid, extract: pg.extract || ''};
      seriesPage.set(pg.title, page); if (norm.has(pg.title)) seriesPage.set(norm.get(pg.title), page);
    }
  }
  const series = [];
  for (const {role, batch, s} of shows) {
    const eps = (s._embedded.episodes || []).filter(x => x.type === 'regular' && x.airdate && x.airdate <= WINDOW[1]);
    const pg = seriesPage.get(articleOf.get(String(s.id)));
    const {genres, from: genresFrom} = seriesGenres(pg ? pg.extract : null, s.genres || [], s.type);
    if (pg) genresFrom.wikipedia = 'https://en.wikipedia.org/w/index.php?title=' + encodeURIComponent(pg.title.replace(/ /g, '_')) + '&oldid=' + pg.oldid;
    const runtime = s.averageRuntime || s.runtime;
    const cast = (s._embedded.cast || []).slice(0, CAST_MAX + 2)
      .map(c => ({tvmaze: c.person.id, name: c.person.name, character: c.character?.name || null}));
    const crew = [], count = {};
    for (const c of s._embedded.crew || []) {
      const r = TV_CREW[c.type]; if (!r || (count[r] || 0) >= CREW_MAX[r]) continue;
      if (crew.some(x => x.tvmaze === c.person.id && x.role === r)) continue;
      count[r] = (count[r] || 0) + 1; crew.push({tvmaze: c.person.id, name: c.person.name, role: r});
    }
    const summary = shorten(clean(s.summary || ''), 600);
    if (!summary) throw Error('No summary for ' + s.name);
    checkSynopsis(s.name, summary);
    // An episode's summary, shortened; one that TVmaze ends without a full stop gets one.
    const episodeText = x => {
      if (!x.summary) return null;
      const text = shorten(clean(x.summary), 300).replace(/([^.!?"”)’…])$/, '$1.');
      checkSynopsis(s.name + ' S' + x.season + 'E' + x.number, text);
      return text;
    };
    const showUrl = 'https://www.tvmaze.com/shows/' + s.id;
    series.push({tvmaze: s.id, name: s.name, role, ...(batch ? {batch} : {}), premiered: s.premiered, ended: s.ended, network: (s.network || s.webChannel || {}).name || null,
      genres, genres_from: genresFrom, runtime_minutes: runtime, synopsis: summary, cast, crew,
      episodes: eps.map(x => ({season: x.season, number: x.number, name: x.name, air_date: x.airdate, runtime_minutes: x.runtime || null,
        synopsis: episodeText(x)})),
      later_episodes: (s._embedded.episodes || []).filter(x => x.type === 'regular' && x.airdate && x.airdate > WINDOW[1]).slice(0, 2)
        .map(x => ({season: x.season, number: x.number, name: x.name, air_date: x.airdate, runtime_minutes: x.runtime || null})),
      sources: {tvmaze: showUrl, tvmaze_updated: new Date(s.updated * 1000).toISOString().replace(/\.000Z$/, 'Z')},
      licence: 'CC BY-SA 4.0 (TVmaze; summaries shortened, and a full stop added where one was missing)'});
  }
  const out = (file, value) => fs.writeFileSync(path.join(pkg, 'data/real', file), JSON.stringify(value, null, 1) + '\n');
  fs.mkdirSync(path.join(pkg, 'data/real'), {recursive: true});
  out('films.json', {source: 'Wikidata (CC0) and English Wikipedia (CC BY-SA 4.0), each film by permanent link', queried_on: QUERIED_ON,
    rule: 'The role films, then the three most-linked films released in the US in each month of 2025-26 (with an MPA rating), then the most-linked earlier films (1978-2024, at most three a year), 160 in all. A US release date or runtime is kept when Wikidata and the English Wikipedia infobox agree, or from the infobox when only it gives one or they disagree. Genres: every genre the first sentence of the English Wikipedia lead names ("a 1979 American epic war film"), the one its description ends on first; then the genres Wikidata names most often, up to three in all (one more when the lead already names three), but Animation, Documentary and Musical only from the lead, Science fiction and Fantasy not together unless the lead names both (neither from Wikidata when it names both and the lead neither), and Family whatever the count. genres_from gives the lead description and the Wikidata labels behind each added genre.',
    checks, films});
  out('series.json', {source: 'TVmaze (CC BY-SA 4.0), each series by its page', queried_on: QUERIED_ON,
    rule: 'Thirty-six series chosen by hand: the scenario roles, then series with episodes in every month of 2025-26, more for the summer months; then eleven more (batch 2, added 2026-12-12) that premiered from September 2024 on, for the months with the fewest real dated records. Every regular episode aired by 31 December 2026. Genres: as for films, with TVmaze in Wikidata\'s place: every genre the first sentence of the series\' English Wikipedia lead names, the one its description ends on first (Animation too when TVmaze types the series so); then every genre TVmaze lists, with no cap (TVmaze lists at most three, in one fixed order for every series, not an order of importance), but Science fiction and Fantasy not together unless the lead names both; with no article or no genre in the lead, TVmaze\'s genres in TVmaze\'s order. TVmaze\'s tags for a setting or subject (Medical, Legal, Sports, Music, Food) name no genre; Espionage reads as Thriller and Supernatural as Fantasy. genres_from gives the lead description and article, TVmaze\'s genres and type, and the genres TVmaze added.', series});
  console.log('films', films.length, 'series', series.length, 'episodes', series.reduce((n, s) => n + s.episodes.length, 0), 'checks', checks.length);
}
// The rules the business tests check without the network: the synopsis rule and the User-Agent per host.
module.exports = {filmSynopsis, checkSynopsis, sentences, userAgent};
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
