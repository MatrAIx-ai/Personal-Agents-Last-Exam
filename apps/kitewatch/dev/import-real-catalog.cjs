#!/usr/bin/env node
'use strict';
// Maintainer script (not run by tests or the verifier). Writes Kitewatch's real catalogue snapshot in data/real/:
//   channels.json  the channels: organisations from Wikidata (CC0) whose own videos are on Wikimedia Commons, and creator
//                  channels on PeerTube instances, each with its source page, read date and the licence of its text.
//   videos.json    their videos published 2025-01-01..2026-12-13 (the collection date): title, description, length,
//                  publication time, licence, author and source page of each, the English timed text of Commons files
//                  where it holds real captions, and the chapters PeerTube lists for a video.
// What is taken is decided here (ORGS, PEERTUBE and the filters below), so a rerun on the cached answers writes the same
// bytes. Raw answers are cached under KITEWATCH_RAW (default <tmp>/kitewatch-raw; never committed); the User-Agent contact comes from KITEWATCH_CONTACT. Wikimedia sites get at most one request a second,
// through their APIs only; each PeerTube instance gets at most one a second, its robots.txt is read first and obeyed,
// and makertube.net, which blocks AI crawlers in its robots.txt, is never contacted. The YouTube API is not used.
// Usage, from the package directory (the network is needed only for answers not yet cached):
//   KITEWATCH_RAW=<dir> KITEWATCH_CONTACT=https://github.com/byshail node dev/import-real-catalog.cjs [--offline]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const RAW = process.env.KITEWATCH_RAW || path.join(os.tmpdir(), 'kitewatch-raw');
const CONTACT = process.env.KITEWATCH_CONTACT;
const OFFLINE = process.argv.includes('--offline');
if (!CONTACT && !OFFLINE) throw Error('Set KITEWATCH_CONTACT (a URL, never an email address), or pass --offline to use the cache only.');
const UA = 'Kitewatch-import/1.0 (+' + (CONTACT || 'offline') + ')';
const COLLECTED = '2026-12-14';                      // UTC date of the collection (2026-12-13 in America/Los_Angeles)
const WINDOW = ['2025-01-01', '2026-12-13'];         // publication dates taken (Pacific); nothing later existed when collected
const TZ = 'America/Los_Angeles';
const EXCLUDED_HOSTS = new Set(['makertube.net']);   // it blocks AI crawlers in its robots.txt (Disallow: / for them)
// Videos left out by hand, with the reason (data/real/videos.json lists them). Besides two personal videos of creators, these are
// copies of a work already in the catalogue, found where two videos showed the same frame (the catalogue keeps one record
// per work, as with the renditions merged above): translations and other-language videos of the Wikimedia Foundation (the
// catalogue is English, as the PeerTube videos are), no-voice-over copies of a voiced Wiki Minute, the other cuts and
// formats of the WP25 anthem, videos posted twice, and other cuts or formats of one NASA asset.
const TRANSLATED = (lang, of) => `the ${lang} version of a Wikimedia Foundation Wiki Minute${of ? ' (' + of + ')' : ''}; the catalogue takes the English versions`;
const TWICE = (kept, what, how) => `the same video as ${kept} (${what}), posted again ${how}; the catalogue keeps the first`;
const ANTHEM = cut => `another ${cut} of the WP25 Anthem video (vid-c177962531), which the catalogue keeps`;
const PERSONAL = 'a personal video of its creator; not used in a family dataset'; // listed without the title
const EXCLUDED_VIDEOS = {
  'vid-p-gyZ5Xt4j5KBPgJqEPsCejF': PERSONAL,
  'vid-p-nWHufU6pcBAwEL75Z65h6Y': PERSONAL,
  'vid-c168524739': TRANSLATED('Arabic', 'vid-c162800830'),
  'vid-c168524741': TRANSLATED('French', 'vid-c162800830'),
  'vid-c168524742': TRANSLATED('Spanish', 'vid-c162800830'),
  'vid-c168524747': TRANSLATED('German', 'vid-c162800830'),
  'vid-c168524748': TRANSLATED('Portuguese', 'vid-c162800830'),
  'vid-c168525438': TRANSLATED('German', 'vid-c162801204'),
  'vid-c168525442': TRANSLATED('Portuguese', 'vid-c162801204'),
  'vid-c168525449': TRANSLATED('French', 'vid-c162801204'),
  'vid-c168525474': TRANSLATED('Spanish', 'vid-c162801204'),
  'vid-c168525935': TRANSLATED('German', 'vid-c162801479'),
  'vid-c168525936': TRANSLATED('French', 'vid-c162801479'),
  'vid-c168525940': TRANSLATED('Portuguese', 'vid-c162801479'),
  'vid-c168525942': TRANSLATED('Spanish', 'vid-c162801479'),
  'vid-c192612701': 'a Portuguese-language video of the Wikimedia Foundation; the catalogue is English',
  'vid-c199730002': 'a Dutch-language talk of the Wikimedia Foundation; the catalogue is English',
  'vid-c181841013': ANTHEM('language version (Interlingua)'),
  'vid-c171899159': 'the version without voice-over of vid-c162800830, which the catalogue keeps',
  'vid-c171907098': 'the version without voice-over of vid-c162801204, which the catalogue keeps',
  'vid-c171912022': 'the version without voice-over of vid-c162801479, which the catalogue keeps',
  'vid-c195455602': 'the version without voice-over of vid-c195455608, which the catalogue keeps',
  'vid-c178406683': ANTHEM('cut (alternate cut)'),
  'vid-c178410209': ANTHEM('format (no subtitles)'),
  'vid-c178420798': ANTHEM('format (no voice-over and no music)'),
  'vid-c178721191': ANTHEM('cut (alternate cut, vertical, with subtitles)'),
  'vid-c178721192': ANTHEM('cut (alternate cut with subtitles)'),
  'vid-c178448857': ANTHEM('format (vertical, captioned)'),
  'vid-c178454709': ANTHEM('format (vertical, sound effects only)'),
  'vid-c178704725': ANTHEM('format (vertical)'),
  'vid-c178455864': ANTHEM('format (vertical, no subtitles)'),
  'vid-c188478940': 'the same video as vid-c187787778 (AVATAR, NASA), posted again by Goddard; the catalogue keeps the first',
  'vid-c203543080': 'the same video as vid-c203686104 (Voyager 1 reaches one light year from Earth), posted again the same day as the NASA Minute; the catalogue keeps the first',
  'vid-p-awr8E5tv7YVMQ6gmzhrumJ': 'the same tutorial as vid-p-xkv4cQGWPTPgaxtTx9cBma, uploaded again by the creator; the catalogue keeps the first',
  'vid-c186685055': TWICE('vid-c187145944', 'PUNCH satellites lifted to the work stand', 'by Goddard'),
  'vid-c158511215': TWICE('vid-c187798962', 'PUNCH satellites arrive at Vandenberg', 'by Goddard'),
  'vid-c188794597': TWICE('vid-c188602241', 'the Artemis II and Expedition 74 call', 'by NASA, the same day'),
  'vid-c187149743': TWICE('vid-c198055728', 'Lucy\'s Journey', 'under a longer title'),
  'vid-c204754507': TWICE('vid-c158941390', 'BepiColombo\'s sixth flyby, Mercury views', 'under another ESA asset number'),
  'vid-c204754545': TWICE('vid-c158941546', 'BepiColombo\'s sixth Mercury flyby, the movie', 'under another ESA asset number'),
  'vid-c199783145': TWICE('vid-c198426484', 'the President\'s call to the International Space Station', 'under another file name'),
  'vid-c199781046': TWICE('vid-c198107585', 'the Roman Space Telescope mission trailer', 'under another title'),
  'vid-c187810636': TWICE('vid-c184049021', 'the Planetary Defenders trailer', 'under another title'),
  'vid-c187682372': 'the Spanish version of vid-c187152786 (What You Need To Know About The Building Blocks of Life); the catalogue is English',
  // Found on the real seed's pages (2026-12-14): the same work twice, by length and title on one channel, or by NASA asset ID.
  'vid-c203710403': 'the same film as vid-c204209925 (The Europa Concept, 3,767 s), posted the same day under a sentence of its description as the title; the catalogue keeps vid-c204209925',
  'vid-c204718334': 'another format (ProResLT) of vid-c204718165 (Narrated Tour of Beta Carinae, NASA asset 1530542), which the catalogue keeps',
  'vid-c204472087': 'another cut (ProResLT) of vid-c204471130 (Narrated Tour of Galactic Center, NASA asset 1532611), which the catalogue keeps',
  'vid-c204472319': 'another cut (ProResLT) of vid-c204470066 (Narrated Tour of Fornax A, NASA asset 1532657), which the catalogue keeps',
  'vid-c204473253': 'another cut (ProResLT) of vid-c204472770 (Narrated Tour of the Large Magellanic Cloud, NASA asset 1530795), which the catalogue keeps',
  'vid-c203548046': 'the south-up version of vid-c203547779 (Moon Phase and Libration, 2027), the same animation turned for southern viewers; the catalogue keeps the north-up one',
  'vid-c175926819': TWICE('vid-c178582420', 'Sean Duffy\'s message, 77 s', 'the same day under another file name'),
  'vid-c186440668': TWICE('vid-c178582420', 'Sean Duffy\'s message, 77 s', 'the same day under another file name'),
  'vid-c187908006': TWICE('vid-c187800815', 'the Artemis II crew\'s arrival, about 50 minutes', 'later the same day'),
  'vid-p-ssdxJSBNQeqTLC5F1BUyVs': 'the same tutorial as vid-p-3DNjBzRMVTeYvCLJqkJ4Su (271 s), uploaded again by the creator six days later; the catalogue keeps the first',
  'vid-p-cG6sULQLBBxBYVJRvtb7VM': 'the same webinar as vid-p-6V9ukMHyu5Z1C6imRG1DSm (4,153 s), uploaded again by the creator five days later; the catalogue keeps the first',
  // Found when the trim of 2026-12-16 brought both into the seeds with the same poster frame.
  'vid-c191866465': TWICE('vid-c187619918', 'What Do Astronauts Eat In Space, 93 s', 'by NASA the same day under another file name'),
  // Two camera views of one Orion engine firing whose file names are codes (art002m1200912311, art002m1200912324) and whose
  // file pages give the same description word for word: no title of their own tells them apart, so the catalogue keeps one.
  'vid-c192480397': 'another camera view (383 s) of the Orion perigee raise burn of vid-c192479810 (831 s): both file names are codes and both file pages give the same description, so no real title tells them apart; the catalogue keeps the longer',
};
// Videos whose own picture and every frame dev/screen-frames.py tried (20%, 40%, 60%) is a title, logo or warning card.
for (const [id, why] of Object.entries(JSON.parse(fs.readFileSync(path.join(pkg, 'dev/dataset/frame-picks.json'), 'utf8')).dropped))
  EXCLUDED_VIDEOS[id] = 'no picture of its own content: ' + why;


// ---------- cached, rate-limited fetch ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lastAt = new Map();
const limiter = host => /(^|\.)wiki(media|data|pedia)\.org$/.test(host) ? 'wikimedia' : host;
const cacheFile = url => {const u = new URL(url); return path.join(RAW, u.host, crypto.createHash('sha1').update(url).digest('hex').slice(0, 20) + '.json');};
async function fetchRaw(url, {json = true} = {}) {
  const file = cacheFile(url);
  if (fs.existsSync(file)) {const c = JSON.parse(fs.readFileSync(file, 'utf8')); return {status: c.status, body: c.body};}
  if (OFFLINE) return {status: -2, body: null};
  const host = new URL(url).host, key = limiter(host);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = 1100 - (Date.now() - (lastAt.get(key) || 0)); if (wait > 0) await sleep(wait); lastAt.set(key, Date.now());
    let res;
    try {res = await fetch(url, {headers: {'User-Agent': UA, Accept: json ? 'application/json' : '*/*'}});}
    catch (e) {if (attempt === 4) return {status: 0, body: String(e)}; await sleep(3000 * (attempt + 1)); continue;}
    if (res.status === 429 || res.status >= 500) {await sleep(4000 * (attempt + 1)); continue;}
    const text = await res.text();
    let body = text; if (json) {try {body = JSON.parse(text);} catch {body = text.slice(0, 2000);}}
    fs.writeFileSync(file, JSON.stringify({url, fetched_at: new Date().toISOString(), status: res.status, body}));
    return {status: res.status, body};
  }
  return {status: -1, body: null};
}
// robots.txt: the groups for our agent, for AI crawlers (AI_CRAWLERS) and for *; a Disallow prefix that matches the path stops
// the request.
const AI_CRAWLERS = /kitewatch|gptbot|chatgpt|ccbot|claude|anthropic|google-extended|perplexity|bytespider|cohere|meta-externalagent|applebot-extended|amazonbot/;
const robotsCache = new Map();
// Wikimedia sites are read only through their APIs, which are meant for scripts under the API etiquette and the
// User-Agent policy (https://www.mediawiki.org/wiki/API:Etiquette, https://meta.wikimedia.org/wiki/User-Agent_policy);
// their robots.txt addresses crawlers of article pages and is not applied to API calls.
async function allowed(url) {
  const u = new URL(url);
  if (EXCLUDED_HOSTS.has(u.host)) return false;
  if (limiter(u.host) === 'wikimedia') return true;
  if (!robotsCache.has(u.host)) {
    const r = await fetchRaw(u.origin + '/robots.txt', {json: false}), rules = [];
    let agents = [], fresh = false;
    for (const raw of String(r.status === 200 ? r.body : '').split('\n')) {
      const line = raw.replace(/#.*/, '').trim(), m = /^(user-agent|disallow|allow)\s*:\s*(.*)$/i.exec(line);
      if (!m) continue;
      if (/user-agent/i.test(m[1])) {if (fresh) {agents = []; fresh = false;} agents.push(m[2].toLowerCase());}
      else {fresh = true; if (agents.some(a => a === '*' || AI_CRAWLERS.test(a))) rules.push([m[1].toLowerCase(), m[2]]);}
    }
    robotsCache.set(u.host, rules);
  }
  const rules = robotsCache.get(u.host), p = u.pathname + u.search;
  const hit = rules.filter(([, prefix]) => prefix && p.startsWith(prefix)).sort((a, b) => b[1].length - a[1].length)[0];
  return !hit || hit[0] === 'allow';
}
async function get(url, opts) {
  if (!(await allowed(url))) return {status: 'robots', body: null};
  return fetchRaw(url, opts);
}

// ---------- text and dates ----------
const entities = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;|&#8217;/g, '’')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;|&#160;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const strip = s => entities((s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// A description keeps its line breaks: a new line, <br>, a paragraph or a list item of the source is a new line here, and
// an empty line between paragraphs is kept (one at most). Spaces inside a line are collapsed.
// Some Commons descriptions were copied from NASA's Scientific Visualization Studio with their line breaks lost, so a line
// runs into the next with no space ("Produced VideoWatch this video on the NASA Goddard YouTube channel.Complete
// transcript available.Music Credit: …"). Those joins are restored as new lines where they can be told for certain: a
// full stop, "!" or "?" directly followed by a capitalised word, and one of the studio's own line openings (GLUED_LINES)
// directly after a letter or a closing mark. A capital inside a word (YouTube, SpaceX, BepiColombo) is never split.
const GLUED_LINES = /(?<=[A-Za-z0-9)\]”"’])(?=(?:Music(?: [Cc]redits?)?|Sound [Ee]ffects|Additional (?:[Ii]magery|[Gg]raphics|[Vv]ideo|[Ff]ootage|[Aa]nimation)|Video [Cc]redit|Credits?|Alt text):|(?:Watch this video|Complete transcript|Horizontal version|Vertical version|Get the (?:vertical|horizontal) version|Produced by|Download (?:the|this))\b)/g;
// The same loss joins other lines too, found by reading every description of the catalogue: a closing bracket or the
// end of a credit run into the next line ("(3840x2160, 60fps)Universal Production Music", "Universal Production
// MusicThis video can be freely shared", "B-RollNew Space Weather Missions", "Credit: NASA/Sophia RobertsThe prominent
// mirror", "in HalfIn October 2025"), and a music list runs its tracks together ("by the Music YardSunny Morning
// Instrumental"). Each of these openers is a new line. A colon with no space after it ("Music:Wander",
// "questions:The next mission") gets its space, a credit glued to a full stop ("download.credit:") its own line, and a Wikimedia user named by the link to their page ("User:Diego_Moya")
// is named as the page names them ("Diego Moya").
// GLUED_MORE also splits a word run into an upper-case line opening (a name, a credit or a heading: "Solar WindNASA’s",
// "Space WeatherBROLL PACKAGE", "SetTRT:3:35"), into a quoted title ("Jonas Pomo"Ornaments"", "Production
// Music“Exoplanet”") or into a sentence that starts with "A" ("Rob AndreoliA tall"), and a sentence's full stop run into an
// upper-case word or a code ("available.NASA utilizes", "known star.S301 orbits"), but not a web address ("images.NASA.gov"). Real names that join cases (GeoTIFF,
// QuickOSM, RapidSVN, NetCDF, SpaceX) are never split: only these openers are.
const GLUED_MORE = /(?<=[a-z0-9]\))(?=[A-Z][a-z]{2,})|(?<=\bUniversal Production(?: Music)?)(?=[A-Z])|(?<=\bVideo)(?=(?:The|This|These)\b)|(?<=\bB-Roll(?: – Overview)?)(?=[A-Z])|(?<=[a-z])(?=(?:The |This video|Footage taken|No Audio|Voice over|Music[;:]|Watch the full|Any embedded|In the |In (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}))|(?<=[a-z])(?=[A-Z][a-z]+(?: [A-Z][a-z]+)* Instrumental\b)|(?<=[a-z]{2}\.)(?=[Cc]redits?:)|(?<=[a-z])(?=NASA\b|B-?ROLL\b|TRT:)|(?<=[a-z])(?=["“][A-Z])|(?<=[a-z]{3})(?=A [a-z])|(?<=[a-z]{2}[.!?])(?=[A-Z]{2,}\b(?!\.[A-Za-z])|[A-Z]\d)/g;
const unglue = line => line.replace(/\bUser:([A-Za-z0-9.-]+(?:_[A-Za-z0-9.-]+)*)/g, (_, name) => name.replace(/_/g, ' ')).replace(/(?<=[a-z]):(?=[A-Z][a-z]|["“][A-Z])/g, ': ')
  .replace(/(?<=[a-z0-9)\]”"’][.!?])(?=[A-Z][a-z])/g, '\n').replace(GLUED_LINES, '\n').replace(GLUED_MORE, '\n');
function lines(html) {
  const text = entities(String(html || '').replace(/\r/g, '').replace(/<br\s*\/?>|<\/?p\b[^>]*>|<\/?li\b[^>]*>|<\/?div\b[^>]*>|<\/h\d>/gi, '\n').replace(/<[^>]+>/g, ' '));
  return text.split('\n').flatMap(l => unglue(l.replace(/[^\S\n]+/g, ' ').trim()).split('\n')).map(l => l.trim())
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
// A file page whose description field holds only a file name gives no description, as some videos have none:
// - one word with "_" ("RASSOR_Excavation_Testing_Timelapse", "jsc2026m000960_Go_Flight_Zebulon_Scoville_SOCIAL"), or an
//   uploader's test word ("TestA");
// - the file's own name, or its title, written as a file: with "_" for a space or a dot, NASA's "~orig", or an extension
//   ("U_S_ Spacewalk 97 Animation" for "U S Spacewalk 97 Animation (jsc2026m000130).webm", "NASA Minute Aug. 21,
//   2026~orig"), compared without case, spaces and punctuation, and without the name's trailing code bracket.
// A description that repeats the title in plain words is the uploader's own text and stays, as does a one-word
// description that is a word ("Woolwich", "Jell-O") and a longer text that only mentions a file.
const FILE_MARK = /_|~orig\b|\.(?:webm|ogv|mp4|mov|mpe?g)\b/i;
const nameKey = x => String(x).toLowerCase().replace(/~orig\b/g, '').replace(/\.(?:webm|ogv|mp4|mov|mpe?g)$/, '').replace(/[^a-z0-9]+/g, '');
function noFileName(text, file, title) {
  if (/^\S+$/.test(text) && (text.includes('_') || /^test[a-z0-9]?$/i.test(text))) return '';
  if (!file || !FILE_MARK.test(text)) return text;
  const stem = file.replace(/\.[A-Za-z0-9]+$/, ''), key = nameKey(text);
  return [stem, stem.replace(/\s*\([^()]*\)\s*$/, ''), title].some(x => x && nameKey(x) === key) ? '' : text;
}
// A "_" that a file name wrote for the full stop of an abbreviation, in a description that copies the name, is the full
// stop again, as "U S" in a title is "U.S.": a month before a day ("Jan_ 8, 2025": "Jan. 8, 2025") and initials ("U_S_
// Spacewalk": "U.S. Spacewalk"). It runs after noFileName, so a description that is only the file's name stays empty.
const ABBREV_DOT = /\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)_(?= \d)|\b(?:[A-Z]_){2,}(?= )/g;
const abbrevDots = text => text.replace(ABBREV_DOT, m => m.replace(/_/g, '.'));
// Shortened to at most max characters at the end of a line or a sentence, keeping the line breaks; a text with no such
// end inside the limit is cut at a word, with "…".
const shorten = (text, max) => {
  if (text.length <= max) return text;
  const parts = text.split(/((?<=[.!?])[^\S\n]+(?=[A-Z0-9“"(])|\n+)/);
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {const next = out + (i ? parts[i - 1] : '') + parts[i]; if (next.length > max) break; out = next;}
  out = out.trim();
  return out || text.slice(0, text.lastIndexOf(' ', max - 1)).trim() + '…';
};
// The person or body credited for the picture of a video. A Commons Artist field from the Scientific Visualization Studio
// or ESO lists every credit of the video, the music among them ("NASA's Scientific Visualization Studio - “Aglow and
// Just So – Instrumental” by Jay Price [PRS] via Universal Production MusicSound Effects: pixabay.com…"). The author kept
// is the visual credit: the music and sound credits, and lines that are no credit ("Watch this video…", "Complete
// transcript available", "Alt text: …"), are left out.
const CREDIT_LINES = /(?<=^|[\sA-Za-z0-9)\]”"’.])(?=(?:Music(?: [Cc]redits?)?|Sound [Ee]ffects|Additional (?:[Ii]magery|[Gg]raphics|[Vv]ideo|[Ff]ootage)|Video [Cc]redit|Alt text|Directed by|Editing|Written by|Web and technical support|Footage and photos):|(?:Watch this video|Complete transcript|Get the (?:vertical|horizontal) version)\b)/g;
const SOUND = /\[(?:PRS|ASCAP|BMI|GMR|SACEM|STIM|SESAC|SOCAN|APRA)[\]}]|\bmusic\b|sound effects|pixabay|^["“]/i;
const NOT_CREDIT = /^(?:watch this video|complete transcript|alt text|get the (?:vertical|horizontal) version)/i;
function visualAuthor(artist) {
  const text = strip(artist), dash = /^(NASA['’]s Scientific Visualization Studio) - (.*)$/.exec(text);
  const [head, rest] = dash ? [dash[1], dash[2]] : ['', text];
  const parts = rest.split(CREDIT_LINES), kept = parts.filter(s => s.trim() && !SOUND.test(s.trim()) && !NOT_CREDIT.test(s.trim()));
  if (kept.length === parts.length) return text.slice(0, 300);     // nothing to leave out: the field as it is
  const credit = kept.map(s => s.replace(/[\s;,]+$/, '').replace(/(?<![A-Z.]\w?)\.$/, '').trim()).join('; ');
  return (head && credit ? head + ' - ' + credit : head || credit).slice(0, 300);
}
const MON = {january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12};
const pad = n => String(n).padStart(2, '0');
// The file's own date as YYYY-MM-DD, from the Commons "date" field in its common spellings; null when it has no day.
function ownDay(text) {
  let m = /(\d{4})-(\d{2})-(\d{2})/.exec(text); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i.exec(text);
  if (m) return `${m[3]}-${pad(MON[m[2].toLowerCase()])}-${pad(+m[1])}`;
  m = /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}),?\s+(\d{4})/i.exec(text);
  if (m) return `${m[3]}-${pad(MON[m[1].toLowerCase()])}-${pad(+m[2])}`;
  return null;
}
const fmtDay = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'});
const pacificDay = iso => fmtDay.format(new Date(iso));
const inWindow = day => day >= WINDOW[0] && day <= WINDOW[1];

// ---------- the channels taken ----------
// Organisations: a Wikidata item (its YouTube channel ID, P2397, is kept as a CC0 fact) whose own works on Commons are its
// videos. match picks the organisation's files by the file page's Artist field alone (the first organisation that
// matches, in this order); a file credited to someone else, or only funded by the organisation, is not taken.
const ORGS = [
  {key: 'nasa-jpl', qid: 'Q189325', handle: '@nasajpl', match: /^NASA Jet Propulsion Laboratory|^NASA\/JPL|^JPL\b|^Jet Propulsion Laboratory/i},
  {key: 'nasa-kennedy', qid: 'Q48821', handle: '@nasakennedy', match: /^NASA Kennedy Space Center|^Kennedy Space Center/i},
  {key: 'nasa-goddard', qid: 'Q52152', handle: '@nasagoddard', match: /^NASA['’]?s Scientific Visualization Studio|^NASA Goddard|^Goddard Space Flight Center/i},
  {key: 'nasa-johnson', qid: 'Q208371', handle: '@nasajohnson', match: /^NASA Johnson Space Center|^Johnson Space Center/i},
  {key: 'nasa', qid: 'Q23548', handle: '@nasa', match: /^NASA\b|^National Aeronautics and Space Administration/i},
  {key: 'eso', qid: 'Q151991', handle: '@eso', match: /^ESO\b|^European Southern Observatory/i},
  {key: 'esa', qid: 'Q42262', handle: '@esa', match: /^ESA\b|^European Space Agency/i},
  {key: 'wikimedia', qid: 'Q180', handle: '@wikimedia', match: /^Wikimedia Foundation|for the Wikimedia Foundation|^\S+ \(WMF\)$/i},
  {key: 'loc', qid: 'Q131454', handle: '@libraryofcongress', match: /^Library of Congress/i},
];
// Commons searches: run month by month on the upload date, so none reaches the 600-result limit; then each file goes to
// the first organisation whose match fits its Artist or Credit field.
const COMMONS_QUERIES = [
  // Silent ISS time-lapses (expeditions 72-76), uploaded several hundred a day, and the short SDO clips are left out in
  // the search itself. (Free-text exclusions such as -GOES also drop many Kennedy pages, so weather-satellite loops are
  // left to the author and length filters instead.)
  {label: 'nasa', q: '"NASA" -intitle:SDO -intitle:ISS072 -intitle:ISS073 -intitle:ISS074 -intitle:ISS075 -intitle:ISS076', monthly: true},
  {label: 'wikimedia', q: '"Wikimedia Foundation"', monthly: true},
  {label: 'esa', q: '"European Space Agency"', monthly: false},
  {label: 'eso', q: '"European Southern Observatory"', monthly: false},
  {label: 'loc', q: '"Library of Congress"', monthly: false},
];
// Creator channels on PeerTube: the uploader is the author (own work, own or open-source games, own animation), the content
// suits a family, the instance's robots.txt allows the request and its terms (/api/v1/config/about) raise no objection.
const PEERTUBE = {
  'luanti_videos@video.gamerstavern.online': 'ch-luanti-videos', 'minetestvideos@share.tube': 'ch-luanti-videos-share', 'xolatgames_videos@fediverse.tv': 'ch-xolatgames',
  'lunatics_reports@tv.filmfreedom.net': 'ch-lunatics-reports', 'lunatics_timelapses@tv.filmfreedom.net': 'ch-lunatics-timelapses',
  'lunatics_wip@tv.filmfreedom.net': 'ch-lunatics-wip', 'lunatics_tutorials@tv.filmfreedom.net': 'ch-lunatics-tutorials',
  'yoyo@spectra.video': 'ch-docs-yoyo', 'moosadee@spectra.video': 'ch-moosadee',
  'qwast@videos.qwast-gis.com': 'ch-gis-opencourseware', 'merginmaps@videos.qwast-gis.com': 'ch-mergin-maps', 'qgishydro@videos.qwast-gis.com': 'ch-qgis-hydro',
  'katehildenbrand@video.katehildenbrand.com': 'ch-roots-and-calluses', 'makingwaves@video.katehildenbrand.com': 'ch-kate-making-waves',
  // Added for the months the first fourteen leave short: the official channel of State of the Map 2026 (2026-09), and the
  // iGEM Foundation's 2026 talks and team presentations (2026-10 and 2026-11), at most MAX_PER_MONTH videos a month each.
  'sotm_2026@peertube.openstreetmap.fr': 'ch-sotm-2026',
  '2026_live_stage_talks@video.igem.org': 'ch-igem-talks', '2026_presentations@video.igem.org': 'ch-igem-presentations',
};
// A channel that uploads a whole conference at once contributes at most this many videos a month (spread evenly over the
// month's uploads in publication order), so one event does not swamp the catalogue.
const MAX_PER_MONTH = {'ch-igem-talks': 45, 'ch-igem-presentations': 25};
const PT_LICENCES = {1: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], 2: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
  7: ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/']};

// ---------- Commons ----------
const COMMONS = 'https://commons.wikimedia.org/w/api.php?';
const months = () => {const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${pad(m)}`); return out;};
async function commonsSearch(q) {
  const rows = [];
  let cont = {};
  for (let page = 0; page < 12; page++) {
    const r = await get(COMMONS + new URLSearchParams({action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrnamespace: '6', gsrsearch: q,
      gsrsort: 'create_timestamp_desc', gsrlimit: '50', prop: 'videoinfo|info', viprop: 'timestamp|user|size|extmetadata|timedtext|url', viurlwidth: '960',
      viextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|DateTimeOriginal|Credit|ImageDescription|Categories|AttributionRequired', ...cont}));
    if (r.status !== 200) throw Error('Commons answered ' + r.status + ' for ' + q);
    for (const p of r.body?.query?.pages || []) rows.push(p);
    if (!r.body?.continue) return {rows, full: false};
    cont = {gsroffset: r.body.continue.gsroffset, continue: r.body.continue.continue};
  }
  return {rows, full: true};
}
// One upload-date range [from, to) of a query, halved until each part returns fewer than 600 files.
async function commonsRange(q, from, to) {
  const r = await commonsSearch(`filetype:video creationdate:>=${from} creationdate:<${to} ${q}`);
  if (!r.full) return r.rows;
  const a = Date.parse(from + 'T00:00:00Z'), b = Date.parse(to + 'T00:00:00Z'), mid = new Date(a + Math.round((b - a) / 86400000 / 2) * 86400000).toISOString().slice(0, 10);
  if (mid === from || mid === to) throw Error('Commons search still reaches 600 results in one day: ' + q + ' ' + from);
  return [...await commonsRange(q, from, mid), ...await commonsRange(q, mid, to)];
}
// The work behind several renditions of one file (H and V, 720p and 4K): its NASA, SVS, ESA or ESO asset ID, or its title.
const assetKey = title => {
  const t = title.replace(/^File:/, '');
  for (const re of [/\b(SVS\d{4,5})\b/, /\b([A-Z]{2,5}-\d{8}-[A-Z]{2,4}-[A-Z0-9]{3,8}-\d{4})/, /\b(JPL-\d{8}-[A-Za-z0-9]+-\d{4})/, /\b(jsc\d{4}[me]\d+)/i,
    /\b(ESA\d{6})\b/, /\b(potm\d+[a-z]?)\b/i, /\b(eso\d{4}[a-z]?)\b/i, /\(([A-Za-z0-9_-]{11})\)\.(webm|ogv)$/]) {const m = re.exec(t); if (m) return m[1].toLowerCase();}
  return t.toLowerCase().replace(/\.(webm|ogv|mpg|mpeg)$/, '').replace(/\b(\d{3,4}p|4k|uhd|hd|lq|hq|vp9|av1|\d+fps|vert(ical)?|horz|horizontal|[hv]|9-16|16-9|4-5|1-1)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
};
// ---------- titles ----------
// A Commons video's title is its own title: the file name without its extension and without what the uploader added to
// make the file name unique. Commons has no title field apart from the file name, so the title is the file name minus:
// - trailing identifiers in brackets (up to three): the NASA Library photo ID that the file page's source names (in full,
//   or its start), a centre or asset code (KSC…, MSFC…, MAF…, SVS…, iss072m…, jsc2026m…, art002m…, a long number), a file
//   slug (one word of eight or more characters with digits, hyphens or underscores, not a year range), an encoding
//   ("2160p 30fps VP9 LQ-128kbit AAC", "NO AUDIO") and a layout tag ("Horizontal", "Vertical Mode");
// - a leading date ("2026-04-06 "), NASA asset code ("AFRC-2025-14521-01 ") or centre and date code ("HQ 2026 0731 ",
//   "NHQ 2026 0828 ", "MSFC 20260412 "), a trailing " - 720p", a trailing NASA date code
//   ("… 251124") and a trailing ESA video ID ("Meet Smile ESA509439");
// - a spacewalk segment's time range written as a file code ("93-04.30.00.000-05.45.00.000"), shown as its times.
// Brackets that are part of the title stay: "(Official NASA Trailer)", "(2025)", "(EMRIs)", "(URT-12)", "(Part 2 of 2)".
// Where that leaves two or more videos of one channel with the same title, a removed bracket that holds a clip's own words
// ("SVS2 - 14760 - Drone - Mirrors Pushed into Cleanroom") gives each its label without the codes ("Drone - Mirrors Pushed
// into Cleanroom"); a label that is itself a code is not used, and those videos keep the same title, as their source
// gives it (CLIP_LABEL in main()).
// A title that is only a file code ("AFS-8-101", "2609 023 AR EN", "Video1027055359", "WP25Netha") is replaced by the
// file page's own words: the descriptive part of its NASA photo ID ("Artemis III Firing Room 1 Launch Sim"), else the
// first sentence of its description, cut at a word before 100 characters with "…" when it is longer.
const normId = s => String(s).toLowerCase().replace(/\.(webm|ogv|mp4|mov|mpg)$/i, '').replace(/[_\s.]+/g, ' ').replace(/\s*-\s*/g, '-').trim();
const photoId = credit => /Photo\sID:<\/b>\s*<a[^>]*>([^<]+)<\/a>/.exec(credit || '')?.[1] ?? null;
const CODE = /^(?:(?:KSC|MSFC|MAF|SSC|AFRC|GSFC|GRC|LRC|JSC|JPL|NHQ|SLS|WSTF|ARC|HQ)(?:[- ]|\d|$)|SVS\s?\d|iss0\d\dm|jsc\d{4}m|art0\d\dm|\d{6,}|\d{4}-\d{2}-\d{2}\b)/i;
const ENCODING = /\b(?:\d{3,4}p(?:\d{2})?|\d+ ?fps|vp9|av1|aac|h\.?26[45]|uhd|\d+k(?:bit)?|prores(?:lt)?|no ?audio|nocaptions|4k|8k)\b/i;
const LAYOUT = /^(?:horizontal|vertical)(?: (?:video|mode|version))?$/i;
function identifierKind(inner, pid) {
  const b = normId(inner), p = pid ? normId(pid) : null, s = inner.trim();
  if (p && (b === p || p.startsWith(b) || b.startsWith(p) || b.split(' ')[0].length >= 6 && b.split(' ')[0] === p.split(/[ -]/)[0])) return 'photo ID';
  if (CODE.test(s)) return 'code';
  if (!/\s/.test(s) && s.length >= 8 && /[\d_-]/.test(s) && !/^\d{4}(?:-\d{4})?$/.test(s)) return 'slug';
  if (ENCODING.test(s) && !/[a-z]{4,}/i.test(s.replace(new RegExp(ENCODING.source, 'gi'), '').replace(/\b(?:LQ|kbit|VOY|YT|version|copy)\b/gi, ''))) return 'encoding';
  if (LAYOUT.test(s)) return 'layout';
  return null;
}
const lastBracket = t => {const m = /\s*\(((?:[^()]|\([^()]*\))*)\)\s*$/.exec(t); return m ? [t.slice(0, m.index), m[1]] : null;};
const plainWords = t => t.split(/[\s-]+/).map(w => w.replace(/^["“‘'(]+|["”’')!?.,:;]+$/g, '')).filter(w => /^[A-Za-z][a-z]{2,}(?:['’]s)?$/.test(w) || /^[A-Z]{4,}$/.test(w)).length;
const hms = s => s.replace(/^0(?=\d)/, '');
const FILE_LABEL = /\b(?:b-?roll|broll|largeform|cutdown|stringout|final|slate|copy|horiz|vert|sots?)\b/i;
// The words of a NASA photo ID without its codes: "iss074m262070629_NASA_Astronaut_…_260726" gives "NASA Astronaut …",
// "KSC-20251205-MH-FJM01-0001-Artemis II Stacking Timelapse-M18000" gives "Artemis II Stacking Timelapse".
const idWords = id => id.replace(/_/g, ' ').replace(/^(?:iss0\d\dm|jsc\d{4}m|art0\d\dm)\d+[a-z]?\s+/i, '')
  .replace(/^[A-Z]{2,5}-\d{8}-[A-Z]{2}-[A-Z]{2,4}\d{0,2}(?:-\d{3,4})?-/, '').replace(/^JPL-\d{8}-[A-Za-z0-9]+-\d{4}-/, '')
  .replace(/[-\s](?:WON[\s-]?)?M\d{4,}\b.*$/, '').replace(/[-\s]4k$/i, '').replace(/\s+(?:2[4-6])(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/, '').trim();
// A description's first sentence; a full stop after an abbreviation ("No. 10001", "Sept. 29", "U.S.") ends none.
const firstSentence = text => (text.split('\n')[0].replace(/^\S*\d\S*\s+\([^)]*\)\s+-\s+/, '')
  .split(/(?<!\b(?:No|Nos|St|Dr|Mr|Mrs|Ms|Mt|vs|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|U\.S|e\.g|i\.e)\.)(?<=[.!?])\s+(?=\S)/)[0] || '').replace(/[.]$/, '').trim();
// Cut to 100 characters at most: at the last comma or the last " on ", " at " or " for " between 60 and 98 characters, else
// at a word, with "…".
const titleLength = t => {
  if (t.length <= 100) return t;
  const cuts = [...t.slice(0, 99).matchAll(/,\s| (?=(?:on|at|for) )/g)].map(m => m.index).filter(i => i >= 60);
  const at = cuts.length ? cuts.at(-1) : t.lastIndexOf(' ', 98);
  return t.slice(0, at).replace(/[\s,;:–-]+$/, '') + '…';
};
// What a file name cannot hold, written back as the source writes it. A full stop is lost in a file name: "U S" is "U.S."
// (and "U S A" "U.S.A."), and "2 5 Billion" is "2.5 Billion". A colon and a question mark are written "- " and a final
// "-"; they are restored only where the file page's own description gives the title with them, never by guess. NASA's
// file names also join a mission's crew number ("Crew13", "Crew-13" in its descriptions), lower-case a Photojournal ID
// ("pia26551", JPL's PIA26551), write a date's slashes as "-" ("9-16-2025", September 16, 2025, as NASA's titles write
// dates), write a "#" as "-" ("Episode
// -63") and join words with hyphens ("FRR-News-Conference").
const norm = text => text.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ');
function fileText(t, description) {
  t = t.replace(/\bU S A\b/g, 'U.S.A.').replace(/\bU S\b/g, 'U.S.').replace(/\b(\d) (\d) (Billion|Million)\b/g, '$1.$2 $3')
    .replace(/\bCrew(\d{1,2})\b/g, 'Crew-$1').replace(/\bpia(\d{5})\b/g, 'PIA$1')
    .replace(/\b(1[0-2]|[1-9])-([12]\d|3[01]|[1-9])-(20\d\d)\b/g, (_, m, d, y) => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + d + ', ' + y).replace(/\(Episode -(\d+)\)/g, '(Episode $1)').replace(/-News-Conference\b/g, ' News Conference');
  const said = norm(description || '');
  // A web address whose dots the file name lost ("SpaceFlightNow com", "images NASA gov"), written as the file page's own
  // description writes it ("spaceflightnow.com", "images.NASA.gov"); only where the description has it.
  t = t.replace(/((?:[A-Za-z0-9-]+ ){1,3})(com|org|gov|net|edu)\b/g, (whole, words, tld) => {
    const w = words.trim().split(' ');
    for (let k = w.length; k >= 1; k--) { const dom = w.slice(-k).join('.') + '.' + tld; if (said.includes(dom.toLowerCase())) return [...w.slice(0, -k), dom].join(' '); }
    return whole;
  });
  const colon = t.replace(/(?<=\w)- /g, ': ');
  if (colon !== t && said.includes(norm(colon))) t = colon;
  const asked = t.replace(/-\s*$/, '?');
  if (asked !== t && said.includes(norm(asked))) t = asked;
  // A line of the description that is the title itself with its colon ("Artemis III: Our Next Step Back to the Moon").
  const bare = x => norm(x).replace(/(?<=\w)[:-](?=\s)/g, '').replace(/\s+/g, ' ').trim();
  const named = String(description || '').split('\n').find(l => /\w:\s/.test(l) && !/[_|]/.test(l) && l.length <= 200 && bare(l) === bare(t));
  return named ? named.trim() : t;
}
function displayTitle(fileTitle, pid, description) {
  let t = fileTitle.replace(/^File:/, '').replace(/\.(webm|ogv|mpg|mpeg)$/i, '').replace(/_/g, ' ');
  const removed = [];
  // A part number Commons put after the identifier ("… (tqejrlbfB84) (1)-002") is kept as the part.
  const part = /\s*\(1\)-0*(\d{1,2})$/.exec(t);
  let cutAt = null;
  if (part) t = t.slice(0, part.index);
  for (let i = 0; i < 3; i++) {
    const last = lastBracket(t); if (!last) break;
    const kind = identifierKind(last[1], pid); if (!kind) break;
    removed.push({kind, text: last[1]}); t = last[0];
  }
  // A title that is a whole KSC or JPL photo ID ("KSC-20251205-MH-FJM01-0001-Artemis II Stacking Timelapse-M18000") keeps its words.
  if (/^(?:[A-Z]{2,5}-\d{8}-[A-Z]{2}-[A-Z]{2,4}\d{0,2}(?:-\d{3,4})?|JPL-\d{8}-[A-Za-z0-9]+-\d{4})-/.test(t)) t = idWords(t);
  t = t.replace(/^\d{4}-\d{2}-\d{2}\s+/, '').replace(/^[A-Z]{2,5}-\d{4}-\d{4,5}(?:-\d{2})?\s+/, '').replace(/^(?:jsc\d{4}m|iss0\d\dm|art0\d\dm)\d+\s+/i, '')
    .replace(/^(?:MSFC|MAF|KSC|SSC|GSFC|AFRC|N?HQ|JSC|LRC|GRC)[\s_-]+(?:\d{6,8}|\d{4}[\s_-]\d{4})\s+/, '')
    // an encoding of the file at the end, before a closing bracket or alone ("… - 1080p (Part 2 of 2)", "… Helicopter 4K 120fps")
    .replace(/\s+-\s+(?:720p|1080p|4K|2160p|HD)(?=\s*(?:\([^()]*\))?\s*$)/i, '')
    .replace(/(?:\s+(?:\d{3,4}p|4K|8K|UHD|\d+ ?fps))+(?=\s*(?:\([^()]*\))?\s*$)/i, '')
    // a file label at the end: the social-media cut ("… SOCIAL", "…-SOCIAL"), "~orig", "NoTxt", the lens format "Anamorphic",
    // and a Wiki Minute's frame ("16-9", "4-5"); its cut without a voice-over ("– NO VO") is said in words, since that is the
    // only cut the catalogue keeps of it
    .replace(/(?:\s+|-)(?:SOCIAL|Social)$/, '').replace(/~orig$/i, '').replace(/\s+(?:NoTxt|Anamorphic)$/i, '')
    .replace(/\s+(?:16-9|9-16|4-5|1-1)(?=\s+[–-]\s+NO VO$|$)/, '').replace(/\s+[–-]\s+NO VO$/i, ' (no voice-over)')
    // a live stream's capture stamp ("… 2025-12-13 04-27", its time's colon written "-" and no zone given): its day, in words
    .replace(/\s+(\d{4})-(\d{2})-(\d{2}) \d{2}-\d{2}$/, (_, y, m, d) => ', ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + +d + ', ' + y)
    // B-roll as NASA writes it, for a file's "broll", "BRoll" or "Broll"
    .replace(/\b(?:broll|BRoll|Broll)\b/g, 'B-roll')
    // a trailing date code of NASA's file names, YYMMDD ("How To Eat In Space 251124")
    .replace(/\s+(?:2[4-6])(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/, '')
    // a trailing ESA video ID, written without a bracket ("Meet Smile ESA509439")
    .replace(/\s+ESA\d{6}$/, '')
    .replace(/-(\d\d)\.(\d\d)\.(\d\d)\.\d{3}-(\d\d)\.(\d\d)\.(\d\d)\.\d{3}$/, (_, a, b, c, d, e, f) => ` (${hms(a)}:${b}:${c} to ${hms(d)}:${e}:${f})`)
    .replace(/\s+/g, ' ').trim();
  t = fileText(t, description);
  // A title longer than YouTube allows (100 characters) is often the description's first sentence, cut by Commons' limit on
  // file names, with NASA's short title in the photo-ID bracket ("… (Orion's Preparations for Artemis II)"): that short
  // title is used, when it is words and no file label.
  // The photo ID the file page names can hold that title too, after its job code ("iss074m262070629_NASA_Astronaut_…"),
  // for a file name far past the limit (over 120 characters), which is often its title written twice.
  const short = removed.find(r => r.kind === 'photo ID')?.text.trim(), named = pid && idWords(pid);
  if (t.length > 100 && short && plainWords(short) >= 2 && !FILE_LABEL.test(short) && !/[A-Za-z]\d{3,}|\d{5,}/.test(short)) {removed.splice(removed.findIndex(r => r.kind === 'photo ID'), 1); t = short;}
  else if (t.length > 120 && named && named.length <= 100 && plainWords(named) >= 3 && !FILE_LABEL.test(named) && !/[A-Za-z]\d{3,}|\d{5,}/.test(named)) t = named;
  // A file name cut at an abbreviation's full stop ("… developmental engine No") takes its sentence from the description.
  if (/\b(?:No|Nos|St|Dr|Mr|Mrs|Ms|Mt|vs)$/.test(t)) {
    const sentence = firstSentence(description), lead = t.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (sentence.toLowerCase().replace(/[^a-z0-9]+/g, '').startsWith(lead)) {cutAt = t; t = titleLength(sentence);}
  }
  if (part) t += ` (part ${+part[1]})`;
  let replaced = null;
  if (plainWords(t) === 0) {
    // Only a file code: the photo ID's words (without its centre, date and job codes), else the description's first sentence.
    const fromId = pid && pid.replace(/_/g, ' ').replace(/^[A-Z]{2,5}-\d{8}-[A-Z]{2}-[A-Z]{2,4}\d{0,2}(?:-\d{4})?-/, '').replace(/-(?:WON[\s-]?)?M\d{4,}\b.*$/, '').trim();
    const first = firstSentence(description);
    replaced = {code: t, from: fromId && plainWords(fromId) >= 2 && !/\d{5,}/.test(fromId) ? 'photo ID' : 'description'};
    t = replaced.from === 'photo ID' ? fromId : titleLength(first);
  }
  return {title: t.length > 200 ? t.slice(0, t.lastIndexOf(' ', 197)) + '…' : t, removed, replaced, cutAt};
}
// The words of a removed bracket that tell a clip from the others of the same title: without the codes and without the
// words it repeats from the start of the title; null when that leaves no two plain words, or a code.
function clipLabel(inner, base) {
  let t = inner.replace(/_/g, ' ').replace(/\.(mp4|mov)$/i, '')
    .replace(/^[A-Z]{2,5}-\d{8}-[A-Z]{2}-[A-Z]{2,4}\d{0,2}(?:-\d{4})?-/, '').replace(/^JPL-\d{8}-[A-Za-z0-9]+-\d{4}-/, '')
    .replace(/[-\s](?:WON[\s-]?)?M\d{4,}\b.*$/, '').replace(/WON$/, '')
    .replace(/\bSVS\s?\d+\s*-?\s*(?:\d{5}\s*-\s*)?/gi, '').replace(/^(?:(?:MAF|MSFC|SSC|AFRC|GSFC|NHQ|SLS|KSC)\b[\s-]*(?:\d{4,}[\s-]*)*)+/i, '')
    .replace(/\b\d{6,8}\b/g, ' ').replace(/\b(?:4k|8k|YT|UHD|v\d)\b/gi, ' ')
    .replace(new RegExp(FILE_LABEL.source, 'gi'), ' ').replace(/\b(?:horizontal|vertical)(?: (?:video|mode|version))?\b/gi, ' ')
    // a file's footage tag and camera ("FOOTAGE …", "FootageRoman …", "… GoPro Timelapse", "GoProTL", "Nikon …") and a part number ("2 - …")
    .replace(/\bfootage(?=[A-Z\s]|$)/gi, ' ').replace(/\bGoPro(?:TL)?\b|\bNikon\b/g, ' ').replace(/^\s*\d{1,2}\s*-\s+/, '')
    .replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
  const words = t.split(' '), lead = base.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < lead.length && words.length && words[0].toLowerCase().replace(/[^a-z0-9]/g, '') === lead[i]; i++) words.shift();
  t = words.join(' ').replace(/^[\s-]+|[\s-]+$/g, '');
  const clean = t.split(/\s+/).filter(w => /^[A-Za-z][a-z]{2,}$/.test(w)).length >= 2 && !t.split(/[\s-]+/).some(w => /[A-Za-z]\d|\d[A-Za-z]/.test(w) && w.length >= 4 || /\d{5,}/.test(w));
  const inTitle = new Set(base.toLowerCase().split(/[^a-z0-9]+/));
  return clean && t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).some(w => !inTitle.has(w)) ? t : null;
}
const SILENT = /ISS0\d\d-E-\d+|\b(Day and Night|Night|Both)\s*$/;
const SEGMENT = /noDate|EQUIREC|final beauty|\b\d{3,4}p\d{2}\b|MapWithLabels|\b\d{4}x\d{4}\b|\blevel\d\b/i;
const FREE = /^(public domain|pd\b|pd-|cc0|cc[- ]zero|cc[- ]by(-sa)?(\s|-)?\d|cc by-sa 3\.0 igo|cc by 3\.0 igo)/i, NONFREE = /\b(nc|nd|non-?commercial|no derivatives|fair use)\b/i;

async function commonsVideos() {
  const pages = new Map();
  for (const query of COMMONS_QUERIES) {
    const ranges = query.monthly ? months().map(m => [m + '-01', m.endsWith('-12') ? (+m.slice(0, 4) + 1) + '-01-01' : m.slice(0, 5) + pad(+m.slice(5) + 1) + '-01'])
      : [['2025-01-01', '2026-12-15']];
    for (const [from, to] of ranges) for (const p of await commonsRange(query.q, from, to)) if (!pages.has(p.title)) pages.set(p.title, p);
  }
  const works = new Map(), stats = {files: pages.size, matched: 0, long: 0, dated: 0, asset_date: 0, silent: 0, free: 0};
  for (const p of [...pages.values()].sort((a, b) => a.title.localeCompare(b.title))) {
    const v = p.videoinfo?.[0], e = v?.extmetadata || {};
    if (!v) continue;
    const who = strip(e.Artist?.value), org = ORGS.find(o => o.match.test(who));
    if (!org) continue; stats.matched++;
    if (!(v.duration >= 60)) continue; stats.long++;
    // The day: the date in the NASA asset ID of the file name (KSC-20260830-..., JPL-20260930-...) where there is one, as
    // the file page's date field is sometimes the upload's or another file's; otherwise the file page's date field.
    const id = /\b[A-Z]{2,5}-(20\d\d)(\d\d)(\d\d)-/.exec(p.title), idDay = id && +id[2] >= 1 && +id[2] <= 12 && +id[3] >= 1 && +id[3] <= 31 ? `${id[1]}-${id[2]}-${id[3]}` : null;
    const day = idDay ?? ownDay(strip(e.DateTimeOriginal?.value));
    if (!day || !inWindow(day)) continue; stats.dated++;
    if (idDay && idDay !== ownDay(strip(e.DateTimeOriginal?.value))) stats.asset_date = (stats.asset_date || 0) + 1;
    const name = p.title.replace(/^File:/, '').replace(/\.(webm|ogv|mpg|mpeg)$/i, '');
    if (SILENT.test(name)) {stats.silent++; continue;}
    // Segment and render files of one Scientific Visualization Studio piece ("Perpetual ocean2 EQUIREC 071 final beauty
    // level2 E 2", "AirQuality MapWithLabels 5760x3240") are parts of a visualisation, not published videos.
    if (SEGMENT.test(name)) {stats.segments = (stats.segments || 0) + 1; continue;}
    const licence = strip(e.LicenseShortName?.value);
    if (!FREE.test(licence) || NONFREE.test(licence)) continue; stats.free++;
    const key = org.key + ':' + assetKey(p.title), en = (v.timedtext || []).filter(t => /^en\b/.test(t.srclang));
    const candidate = {org, page: p, v, e, day, licence, en};
    const have = works.get(key);
    // One file per work: the one with English timed text, then the landscape one, then the earliest upload.
    const rank = c => [c.en.length ? 0 : 1, c.v.width >= c.v.height ? 0 : 1, Date.parse(c.v.timestamp), c.page.pageid];
    const better = (x, y) => {const rx = rank(x), ry = rank(y); for (let i = 0; i < rx.length; i++) if (rx[i] !== ry[i]) return rx[i] < ry[i]; return false;};
    if (!have || better(candidate, have)) works.set(key, candidate);
  }
  return {works: [...works.values()], stats};
}

// Timed text of one file, from its TimedText page (SubRip or WebVTT), as cues in whole seconds.
function parseCues(text) {
  const cues = [], time = s => {const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(s); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000 : null;};
  for (const block of String(text).replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean), i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->').map(time), body = strip(lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, ' ').replace(/\{\\[^}]*\}/g, ''));
    if (a === null || b === null || !body || !/[A-Za-z]/.test(body)) continue;
    cues.push({a, b, text: body});
  }
  cues.sort((x, y) => x.a - y.a);
  // Whole seconds, in order, without overlap: start rounded down, end rounded up and held before the next start.
  const out = [];
  for (let i = 0; i < cues.length; i++) {
    const start = Math.floor(cues[i].a), next = i + 1 < cues.length ? Math.floor(cues[i + 1].a) : Infinity;
    if (out.length && start < out.at(-1).end_s) {out.at(-1).text += ' ' + cues[i].text; out.at(-1).end_s = Math.max(out.at(-1).end_s, Math.min(Math.ceil(cues[i].b), next)); continue;}
    out.push({start_s: start, end_s: Math.max(start + 1, Math.min(Math.ceil(cues[i].b), next)), text: cues[i].text});
  }
  return out.map(c => ({...c, text: c.text.length > 4900 ? c.text.slice(0, c.text.lastIndexOf(' ', 4890)) + '…' : c.text}));
}
async function timedText(works) {
  const out = new Map(), wanted = works.filter(w => w.en.length && w.v.duration <= 1200);
  // Fixed buckets by a hash of the file title, so a file joining or leaving the catalogue does not change the other
  // requests (and a rerun on the cache needs no network).
  const BUCKETS = 48, buckets = Array.from({length: BUCKETS}, () => []);
  for (const w of wanted) buckets[parseInt(crypto.createHash('sha1').update(w.page.title).digest('hex').slice(0, 8), 16) % BUCKETS].push(w);
  for (const bucket of buckets) for (let i = 0; i < bucket.length; i += 25) {
    const batch = bucket.slice(i, i + 25).sort((a, b) => a.page.title.localeCompare(b.page.title)), titles = batch.map(w => 'TimedText:' + w.page.title.replace(/^File:/, '') + '.' + w.en[0].srclang + '.srt');
    const r = await get(COMMONS + new URLSearchParams({action: 'query', format: 'json', formatversion: '2', prop: 'revisions', titles: titles.join('|'), rvprop: 'content|ids|user|timestamp', rvslots: 'main'}));
    const byTitle = new Map((r.body?.query?.pages || []).map(p => [p.title, p])), norm = new Map((r.body?.query?.normalized || []).map(n => [n.from, n.to]));
    for (const [j, w] of batch.entries()) {
      const p = byTitle.get(norm.get(titles[j]) || titles[j]);
      const rev = p?.revisions?.[0];
      let content = rev?.slots?.main?.content, page = p && !p.missing ? p.title : null;
      if (!content) { // a WebVTT page or another name: ask the timedtext API for the track
        const t = await get(w.en[0].src.replace(/&origin=[^&]*/, ''), {json: false});
        content = t.status === 200 ? t.body : null; page = page || 'TimedText:' + w.page.title.replace(/^File:/, '') + '.' + w.en[0].srclang;
      }
      if (!content || Buffer.byteLength(content) < 300) continue; // empty stub pages ("[music]", a single cue)
      const cues = parseCues(content).filter(c => c.end_s <= Math.ceil(w.v.duration) + 1).map(c => ({...c, end_s: Math.min(c.end_s, Math.round(w.v.duration))}))
        .filter(c => c.end_s > c.start_s);
      if (cues.length < 4) continue;
      out.set(w.page.title, {page, revision: rev?.revid ?? null, cues});
    }
  }
  return out;
}

// ---------- Wikidata ----------
async function wikidata() {
  const r = await get('https://www.wikidata.org/w/api.php?' + new URLSearchParams({action: 'wbgetentities', format: 'json', props: 'labels|descriptions|claims|info',
    languages: 'en|mul', ids: ORGS.map(o => o.qid).join('|')}));
  if (r.status !== 200) throw Error('Wikidata answered ' + r.status);
  return r.body.entities;
}
const claim = (e, p) => (e.claims?.[p] || []).filter(s => s.rank !== 'deprecated' && s.mainsnak?.datavalue).map(s => s.mainsnak.datavalue.value);

// ---------- PeerTube ----------
async function peertubeChannel(spec) {
  const [name, host] = spec.split('@'), base = 'https://' + host;
  const info = await get(`${base}/api/v1/video-channels/${name}`);
  if (info.status !== 200) return {spec, error: 'channel ' + info.status, videos: []};
  const about = await get(`${base}/api/v1/config/about`);
  const list = [];
  for (let start = 0; start < 3000; start += 100) {
    const r = await get(`${base}/api/v1/video-channels/${name}/videos?start=${start}&count=100&sort=-publishedAt`);
    const data = r.body?.data || [];
    list.push(...data);
    if (data.length < 100 || data.some(v => pacificDay(v.publishedAt) < WINDOW[0])) break;
  }
  const videos = [], cap = MAX_PER_MONTH[PEERTUBE[spec]];
  // English (or no spoken language) only: the App's pages are in English.
  let eligible = list.filter(v => inWindow(pacificDay(v.publishedAt)) && !v.isLive && !v.nsfw && v.duration >= 60 && PT_LICENCES[v.licence?.id]
    && [null, undefined, 'en', 'zxx'].includes(v.language?.id));
  if (cap) {
    const byMonth = new Map();
    for (const v of [...eligible].sort((a, b) => a.publishedAt.localeCompare(b.publishedAt) || a.uuid.localeCompare(b.uuid))) {
      const m = pacificDay(v.publishedAt).slice(0, 7); if (!byMonth.has(m)) byMonth.set(m, []); byMonth.get(m).push(v);
    }
    eligible = [...byMonth.values()].flatMap(l => l.length <= cap ? l : Array.from({length: cap}, (_, i) => l[Math.floor(i * l.length / cap)]));
  }
  for (const v of eligible) {
    const day = pacificDay(v.publishedAt);
    const d = (await get(`${base}/api/v1/videos/${v.uuid}`)).body || {};
    const desc = d.description || v.description || '';
    // Chapters: the instance's own chapter list (PeerTube 6+), or the timestamp lines of the description.
    let chapters = [];
    if (/^\s*\(?\d{1,2}:\d{2}/m.test(desc)) {
      const c = await get(`${base}/api/v1/videos/${v.uuid}/chapters`);
      chapters = (c.status === 200 ? c.body?.chapters || [] : []).map(x => ({start_s: Math.round(x.timecode), title: strip(x.title)})).filter(x => x.title);
      if (!chapters.length) for (const m of desc.matchAll(/^\s*\(?(?:(\d+):)?(\d{1,2}):(\d{2})\)?\s*[-–—:]?\s*(.+)$/gm)) chapters.push({start_s: (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]), title: strip(m[4])});
      chapters = chapters.filter(c => c.start_s < v.duration).sort((a, b) => a.start_s - b.start_s);
      if (!chapters.length || chapters[0].start_s !== 0) chapters = chapters.length >= 2 && chapters[0].start_s > 0 && chapters[0].start_s <= 30 ? chapters : [];
    }
    videos.push({list: v, detail: d, desc, chapters, day});
  }
  return {spec, name, host, info: info.body, about: about.body, videos};
}

// ---------- normalise and write ----------
const CC0_WIKIDATA = {licence: 'CC0 1.0', licence_url: 'https://creativecommons.org/publicdomain/zero/1.0/', terms: 'https://www.wikidata.org/wiki/Wikidata:Licensing'};
const COMMONS_TEXT = {licence: 'CC BY-SA 4.0', licence_url: 'https://creativecommons.org/licenses/by-sa/4.0/', terms: 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia'};
const slug = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Commons file time: the file's own day at the upload's time of day (Pacific), so files of one day keep their order; the
// time of day is the upload's, not the organisation's (the record names it in mixed_fields).
const at = (day, uploadIso) => {
  const t = new Intl.DateTimeFormat('en-GB', {timeZone: TZ, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit'}).format(new Date(uploadIso));
  const guess = Date.parse(`${day}T${t}Z`);
  // Offset of that wall time in Los Angeles.
  const offsetOf = ms => {const p = new Intl.DateTimeFormat('en-US', {timeZone: TZ, timeZoneName: 'longOffset'}).formatToParts(new Date(ms)).find(x => x.type === 'timeZoneName').value;
    const m = /GMT([+-]\d{2}):(\d{2})/.exec(p); return m ? m[1] + ':' + m[2] : '+00:00';};
  let off = offsetOf(guess + 8 * 3600000);
  return `${day}T${t}${off}`;
};

// PeerTube time: PeerTube gives UTC with milliseconds ("2026-01-07T17:32:13.783Z"); the catalogue gives every time as the
// wall time in Los Angeles with its offset, to the second ("2026-01-07T09:32:13-08:00"), as for a Commons file.
const zoned = iso => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
    minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset'}).formatToParts(new Date(Math.floor(Date.parse(iso) / 1000) * 1000)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${/GMT([+-]\d{2}:\d{2})/.exec(p.timeZoneName)?.[1] ?? '+00:00'}`;
};

async function main() {
  const entities = await wikidata();
  const {works, stats} = await commonsVideos();
  const tt = await timedText(works);
  const pt = [];
  // PeerTube instances in parallel, each at one request a second.
  const byHost = new Map();
  for (const spec of Object.keys(PEERTUBE)) {const host = spec.split('@')[1]; if (!byHost.has(host)) byHost.set(host, []); byHost.get(host).push(spec);}
  const results = await Promise.all([...byHost.values()].map(async specs => {const out = []; for (const s of specs) out.push(await peertubeChannel(s)); return out;}));
  for (const list of results) pt.push(...list);

  const channels = [], videos = [], titled = new Map();
  for (const o of ORGS) {
    const e = entities[o.qid], own = works.filter(w => w.org.key === o.key);
    if (!own.length) continue;
    channels.push({channel_id: 'ch-' + o.key, name: e.labels?.en?.value ?? e.labels?.mul?.value, handle: o.handle, wikidata_description: e.descriptions?.en?.value || null,
      website: claim(e, 'P856')[0] || null, youtube_channel_id: claim(e, 'P2397')[0] || null, commons_category: claim(e, 'P373')[0] || null,
      source: {kind: 'wikidata', id: o.qid, url: `https://www.wikidata.org/wiki/Special:EntityPage/${o.qid}`, revision: e.lastrevid, read: COLLECTED, ...CC0_WIKIDATA}});
    for (const w of own) {
      // Timed text is kept for videos up to 15 minutes (longer ones are long briefings and launch coverage).
      const t = w.v.duration <= 900 ? tt.get(w.page.title) : null, name = w.page.title.replace(/^File:/, '');
      const text = lines(w.e.ImageDescription?.value).replace(/^Description\s*/i, ''), shown = displayTitle(w.page.title, photoId(w.e.Credit?.value), text);
      titled.set('vid-c' + w.page.pageid, shown);
      videos.push({video_id: 'vid-c' + w.page.pageid, channel_id: 'ch-' + o.key, title: shown.title,
        description: shorten(abbrevDots(noFileName(text, name, shown.title)), 420), duration_s: Math.max(1, Math.round(w.v.duration)),
        published_at: at(w.day, w.v.timestamp), published_day: w.day, width: w.v.width, height: w.v.height, chapters: [],
        transcript: t ? t.cues : null,
        commons_categories: strip(w.e.Categories?.value).split('|').map(s => s.trim()).filter(Boolean).slice(0, 12),
        source: {kind: 'commons', file: name, url: `https://commons.wikimedia.org/w/index.php?curid=${w.page.pageid}&oldid=${w.page.lastrevid}`, page_id: w.page.pageid,
          revision: w.page.lastrevid, uploaded: w.v.timestamp, uploader: w.v.user, author: visualAuthor(w.e.Artist?.value), credit: strip(w.e.Credit?.value).slice(0, 300),
          licence: w.licence, licence_url: strip(w.e.LicenseUrl?.value) || null, description_licence: COMMONS_TEXT.licence, thumbnail: w.v.thumburl || null, read: COLLECTED,
          timed_text: t ? {page: t.page, revision: t.revision} : null}});
    }
  }
  // DISTINCT: groups that removing the identifiers made collide, whose files differ in real words: each takes those words
  // from its own file name or file page (the reviewer's rule of 2026-12-16); fileText() and displayTitle() also write a file
  // label in words ("(no voice-over)") and a lost character back, and the validation report lists every such title with its
  // source text. Groups whose files
  // differ only in NASA's asset ID or a file label ("TL", "BROLL", "v3") keep NASA's one title, as NASA published them.
  // A clip whose own bracket holds a file fragment takes the words its file page gives ("360 camera").
  const DISTINCT = {
    'vid-c187692997': ['HAATS 1', 'file name "… (HAATS 1)"'],
    'vid-c187689396': ['HAATS Overview', 'file name "… (MAF 20250910 HAATS Overview-notextmusic)"'],
    'vid-c187786898': ['Break-over', 'file name "… (MAF 20250822 CS3 LOX Break-over Cell A)"'],
    'vid-c187647867': ['110 to Final', 'file name "… (MAF 20250827 CS3 LOX 110 to Final)"'],
    'vid-c202811519': ['flight day 6', 'file page: "during flight day 6 of NASA’s Artemis II mission"'],
    'vid-c202814232': ['flight day 4', 'file page: "During flight day 4 of NASA’s Artemis II mission"'],
    'vid-c195708335': ['Area6 to VAB', 'file name "… (MAF 20260707 CS4 LOX Area6 to VAB)"'],
    'vid-c195708752': ['lift to CellF', 'file name "… (MAF 20260710 CS4 LOX lift to CellF)"'],
    'vid-c199821565': ['Drone', 'file name "… (MAF 20260715 CS4 LH2 451 to A6 Drone)"'],
    'vid-c158380175': ['360 camera', 'file page: "This clip was created with 360 camera mounted on the transfer tool"'],
  };
  // CLIP_LABEL: videos of one channel left with the same title get their clip's own words from a removed bracket (the
  // layout tag itself for a vertical cut), where those words are no code; a video DISTINCT names takes its label from there.
  const sameTitle = new Map();
  // (Only videos the catalogue keeps: a video left out below gives no other its label.)
  for (const v of videos) {if (EXCLUDED_VIDEOS[v.video_id]) continue; const k = v.channel_id + '\n' + v.title; if (!sameTitle.has(k)) sameTitle.set(k, []); sameTitle.get(k).push(v);}
  for (const group of sameTitle.values()) if (group.length > 1) for (const v of group) {
    const {removed, replaced} = titled.get(v.video_id), layout = removed.find(r => r.kind === 'layout');
    // A title that replaced a code takes the code's own name part, if it has one ("WP25Netha": "Netha").
    const named = replaced && /^[A-Za-z]{0,4}\d+([A-Z][a-z]{2,})$/.exec(replaced.code)?.[1];
    const label = layout ? layout.text : named || (removed.length ? clipLabel(removed[0].text, v.title) : null);
    if (label && !DISTINCT[v.video_id]) v.title = v.title + ' (' + label + ')';
  }
  for (const v of videos) if (DISTINCT[v.video_id]) {
    v.title = v.title + ' (' + DISTINCT[v.video_id][0] + ')';
    v.source.title_label_from = DISTINCT[v.video_id][1];
  }
  // A title that replaces a file code says where its words come from.
  for (const v of videos) {
    const {replaced: r, cutAt} = titled.get(v.video_id) || {};
    if (r) v.source.title_from = `the file name is a code ("${r.code}"); the title is the ${r.from === 'photo ID' ? 'NASA photo ID\'s words' : 'first sentence of the file page\'s description'}`;
    if (cutAt) v.source.title_from = `the file name stops at an abbreviation ("${cutAt}"); the title is the first sentence of the file page's description`;
  }
  const ptSkipped = [];
  for (const c of pt) {
    if (c.error) {ptSkipped.push({channel: c.spec, reason: c.error}); continue;}
    const id = PEERTUBE[c.spec];
    channels.push({channel_id: id, name: c.info.displayName, handle: '@' + c.name.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 29),
      // The owner's display name is the credit; the account's address is not kept.
      owner: c.info.ownerAccount?.displayName ?? null, created: c.info.createdAt,
      source: {kind: 'peertube', id: c.spec, url: c.info.url || `https://${c.host}/c/${c.name}`, read: COLLECTED, terms: `https://${c.host}/about/instance`,
        // The channel's own description is its owner's text, which carries no licence (only the videos do): it is not kept.
        licence: 'the channel description is the owner\'s text; only its facts are kept', licence_url: null}});
    for (const x of c.videos) {
      const [licence, licence_url] = PT_LICENCES[x.list.licence.id], d = x.detail;
      videos.push({video_id: 'vid-p-' + (x.list.shortUUID || x.list.uuid.slice(0, 12)), channel_id: id, title: strip(x.list.name).slice(0, 200),
        description: shorten(lines((x.desc.split(/\n\s*\n/)[0] || x.desc).trim()), 420), duration_s: Math.round(x.list.duration), published_at: zoned(x.list.publishedAt), published_day: x.day,
        width: null, height: null, chapters: x.chapters, transcript: null,
        peertube_category: d.category?.label ?? x.list.category?.label ?? null, peertube_tags: (d.tags || []).slice(0, 8), language: d.language?.id ?? x.list.language?.id ?? null,
        source: {kind: 'peertube', url: x.list.url || `https://${c.host}/w/${x.list.shortUUID || x.list.uuid}`, uuid: x.list.uuid, host: c.host, author: c.info.ownerAccount?.displayName || c.info.displayName,
          licence, licence_url, description_licence: licence + ' (the video\'s licence)', thumbnail: x.list.previewPath ? `https://${c.host}${x.list.previewPath}` : null, read: COLLECTED}});
    }
  }
  const excluded = videos.filter(v => EXCLUDED_VIDEOS[v.video_id]).map(v => ({video_id: v.video_id, ...(EXCLUDED_VIDEOS[v.video_id] === PERSONAL ? {} : {title: v.title}), reason: EXCLUDED_VIDEOS[v.video_id]}));
  const missing = Object.keys(EXCLUDED_VIDEOS).filter(id => !excluded.some(x => x.video_id === id));
  if (missing.length) throw Error('EXCLUDED_VIDEOS names videos that were not collected: ' + missing.join(' '));
  for (let i = videos.length - 1; i >= 0; i--) if (EXCLUDED_VIDEOS[videos[i].video_id]) videos.splice(i, 1);
  videos.sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || a.video_id.localeCompare(b.video_id));
  const ids = new Set(); for (const v of videos) {if (ids.has(v.video_id)) throw Error('duplicate ' + v.video_id); ids.add(v.video_id);}
  const header = {schema: 'kitewatch.real.v1', collected: COLLECTED, window: WINDOW, time_zone: TZ, user_agent: 'Kitewatch-import/1.0 (+<KITEWATCH_CONTACT>)'};
  fs.mkdirSync(path.join(pkg, 'data/real'), {recursive: true});
  const encode = (obj, key) => '{\n' + Object.entries(obj).map(([k, v]) => k === key ? `  ${JSON.stringify(k)}: [\n` + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]'
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
  fs.writeFileSync(path.join(pkg, 'data/real/channels.json'), encode({...header, channels}, 'channels'));
  fs.writeFileSync(path.join(pkg, 'data/real/videos.json'), encode({...header, commons_filter: stats, peertube_skipped: ptSkipped, excluded, videos}, 'videos'));
  const perChannel = {}; for (const v of videos) perChannel[v.channel_id] = (perChannel[v.channel_id] || 0) + 1;
  console.log(JSON.stringify({channels: channels.length, videos: videos.length, transcripts: videos.filter(v => v.transcript).length,
    chapters: videos.filter(v => v.chapters.length).length, commons: stats, perChannel, ptSkipped}));
}
main().catch(e => {console.error(e); process.exit(1);});
