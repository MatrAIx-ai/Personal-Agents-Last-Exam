#!/usr/bin/env node
'use strict';
// Builds data/catalog/catalog.json, the catalog Lanternbox carries, from what was collected:
//   data/sources/wikidata/titles.json     one SPARQL response (names, years, directors, cast, genres, running times, copyright status)
//   data/sources/wikipedia/extracts.json  the introductions of the English Wikipedia articles (the synopsis is their first sentences)
//   data/sources/archive/items.json       the Internet Archive item of every film and episode (running time of episodes, where a still was taken)
//   data/catalog/editorial.json           what this dataset decides for itself (selection, IDs, maturity ratings, grouping into series)
//   data/catalog/pictures.json            which frame of which video each picture in gui/public/pics/ is
// Nothing is fetched here. Run with --check to rebuild in memory, compare byte for byte and verify every picture's SHA-256.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const wikidata = read('data/sources/wikidata/titles.json'), wikipedia = read('data/sources/wikipedia/extracts.json'), archive = read('data/sources/archive/items.json'),
  editorial = read('data/catalog/editorial.json'), pictures = read('data/catalog/pictures.json');

const value = (row, key) => row[key] ? row[key].value : '';
const list = (row, key) => value(row, key).split('|').filter(Boolean);
const entity = new Map(wikidata.body.results.bindings.map(row => [value(row, 't'), row]));
const page = new Map(wikipedia.flatMap(r => r.body.query.pages).map(p => [p.title, p]));
const item = id => { const found = archive.items[id]; if (!found) throw Error('No Internet Archive record for ' + id); return found; };
const picture = new Map(pictures.pictures.map(p => [p.id, p]));

// Lanternbox's own genre words, and the Wikidata genres each one is read from.
const GENRES = [['comedy', /comedy|screwball/], ['drama', /drama/], ['romance', /romance|romantic|remarriage/], ['science fiction', /science fiction|dystopian|post-apocalyptic|speculative fiction/],
  ['horror', /horror|zombie|vampire|monster film|ghost film|gothic/], ['crime', /crime|film noir/], ['thriller', /thriller|suspense/], ['mystery', /mystery/], ['documentary', /documentary/], ['animation', /animated/],
  ['fantasy', /fantasy|fairy tale/], ['family', /children's film/], ['adventure', /adventure|pirate film|treasure hunt/], ['war', /war film/], ['silent', /silent film/]];
const genres = (row, added, year = 0) => { const from = list(row, 'genres').join(' | '), mapped = GENRES.filter(([, test]) => test.test(from)).map(([name]) => name).filter(name => name !== 'silent' || year < 1932);
  // Editorial additions come first; at most six words in all.
  return [...new Set([...added, ...mapped])].slice(0, 6); };

// The synopsis is the opening of the article's introduction: whole sentences, at most 300 characters.
function synopsis(title) {
  const p = page.get(title); if (!p || !p.extract) throw Error('No Wikipedia introduction for ' + title);
  const text = p.extract.replace(/\s*\((?:[^()]|\([^()]*\))*(?:pronunciation|pronounced|code-named|German:|Swedish:|Italian:|French:|also known as)(?:[^()]|\([^()]*\))*\)/g, '').replace(/\s+/g, ' ').trim();
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z"“])/), sentences = [];
  for (const part of parts) { const last = sentences.at(-1);
    // An initial or an abbreviation does not end a sentence.
    if (last !== undefined && /(?:\b[A-Z]|\b(?:Jr|Sr|Dr|Mr|Mrs|St|vs|No|U\.S))\.$/.test(last)) sentences[sentences.length - 1] = last + ' ' + part; else sentences.push(part); }
  let out = sentences[0];
  for (const next of sentences.slice(1)) { if ((out + ' ' + next).length > 300) break; out += ' ' + next; }
  if (out.length > 400) out = out.slice(0, out.lastIndexOf(',', 380)) + '.';
  return {text: out, url: p.fullurl};
}
// People: Wikidata lists everyone credited, down to walk-on parts. A catalog names the leads, so the names kept are those the article's introduction also names,
// in the order it names them after "starring"; when it names none, the first three by name.
const intro = title => (page.get(title) || {}).extract || '';
function cast(row, title) {
  const names = list(row, 'cast').filter(n => !/^Q\d+$/.test(n)), text = intro(title), from = Math.max(0, text.search(/\b(?:starring|stars|starred|featuring|features)\b/));
  const named = names.filter(n => text.indexOf(n, from) >= 0).sort((a, b) => text.indexOf(a, from) - text.indexOf(b, from));
  return (named.length ? named : names.sort((a, b) => a.localeCompare(b)).slice(0, 3)).slice(0, 6);
}
function directors(row, title) {
  const names = list(row, 'dirs').filter(n => !/^Q\d+$/.test(n)).sort((a, b) => a.localeCompare(b)), text = intro(title), named = names.filter(n => text.includes(n));
  return (named.length ? named : names).slice(0, 4);
}
// The name is the article's title without its disambiguation.
const nameOf = title => page.get(title).title.replace(/ \((?:\d{4} )?(?:film|serial|film serial)\)$/, '');
function runtime(row) {
  const all = list(row, 'durs').map(d => d.split(' ')), seconds = all.find(([, unit]) => unit === 'Q11574'), minutes = all.find(([, unit]) => unit === 'Q7727');
  if (seconds) return Math.round(Number(seconds[0])); if (minutes) return Math.round(Number(minutes[0]) * 60); return null;
}
// Why each picture may be shipped: the film is under a free licence, is a work of the United States government, or is in the public domain in the United States.
function rights(row, year, entry) {
  if (entry.license) return {status: entry.license.name, url: entry.license.url, credit: entry.license.credit, basis: 'Released by its makers under ' + entry.license.name + '.'};
  if (entry.rights_basis === 'us_government') return {status: 'public domain', url: null, credit: null, basis: 'Produced for the United States Army during the Second World War; a work of the United States government.'};
  if (year < 1931) return {status: 'public domain (United States)', url: null, credit: null, basis: 'First published in ' + year + '; works published before 1931 are in the public domain in the United States.'};
  if (list(row, 'cs').includes('public domain')) return {status: 'public domain (United States)', url: null, credit: null, basis: 'Wikidata records its copyright status as public domain (' + value(row, 'f').replace('http://www.wikidata.org/entity/', 'https://www.wikidata.org/wiki/') + ', P6216).'};
  throw Error('No rights basis for ' + entry.title_id);
}
const still = id => { const p = picture.get(id); if (!p) throw Error('No picture for ' + id); return '/pics/' + p.file; };
const wikidataUrl = row => value(row, 'f').replace('http://www.wikidata.org/entity/', 'https://www.wikidata.org/wiki/');

const titles = [];
for (const f of editorial.films) {
  const row = entity.get(f.enwiki); if (!row) throw Error('No Wikidata row for ' + f.enwiki);
  const year = Number(value(row, 'first').slice(0, 4)), text = synopsis(f.enwiki), source = item(f.archive_item), seconds = runtime(row);
  if (!seconds) throw Error('No running time for ' + f.enwiki);
  titles.push({title_id: f.title_id, kind: 'film', name: nameOf(f.enwiki), year, maturity: f.maturity, genres: genres(row, f.genres_added, year), synopsis: text.text, directors: directors(row, f.enwiki),
    cast: cast(row, f.enwiki), runtime_seconds: seconds, seasons: [], picture: still(f.title_id),
    source: {origin: 'mixed', wikidata: wikidataUrl(row), wikipedia: text.url, archive: source.details_url},
    rights: rights(row, year, f),
    origin: {name: 'Wikipedia article title', year: 'Wikidata P577', directors: 'Wikidata P57, those the Wikipedia introduction names', cast: 'Wikidata P161, those the Wikipedia introduction names, in its order', runtime_seconds: 'Wikidata P2047',
      genres: f.genres_added.length ? 'Wikidata P136 mapped to Lanternbox genres, plus editorial: ' + f.genres_added.join(', ') : 'Wikidata P136 mapped to Lanternbox genres', synopsis: 'Wikipedia introduction, first sentences (CC BY-SA 4.0)',
      maturity: 'editorial', title_id: 'editorial', picture: 'frame of the Internet Archive video'}});
}
for (const s of editorial.series) {
  const row = s.enwiki ? entity.get(s.enwiki) : null; if (s.enwiki && !row) throw Error('No Wikidata row for ' + s.enwiki);
  const text = s.synopsis_editorial ? {text: s.synopsis_editorial, url: null} : synopsis(s.enwiki);
  const seasons = s.seasons.map((season, n) => ({number: n + 1, label: season.label, episodes: season.episodes.map((e, k) => {
    const parts = [e.archive_item, ...(e.more_items || [])].map(item), id = 'ep-' + s.short + '-s' + (n + 1) + 'e' + String(k + 1).padStart(2, '0');
    return {playable_id: id, number: k + 1, name: e.name, year: e.year ?? Number(season.label), runtime_seconds: parts.reduce((sum, p) => sum + p.video_length_seconds, 0), picture: still(id), archive: parts.map(p => p.details_url)}; })}));
  const years = seasons.flatMap(x => x.episodes.map(e => e.year));
  if (years.some(y => !Number.isInteger(y))) throw Error('An episode of ' + s.key + ' has no year.');
  const year = Math.min(...years);
  titles.push({title_id: s.title_id, kind: 'series', name: s.name, year, maturity: s.maturity, genres: [...new Set([...s.genres, ...(row ? genres(row, [], year) : [])])].slice(0, 6), synopsis: text.text,
    directors: row ? directors(row, s.enwiki) : (s.directors || []), cast: row ? cast(row, s.enwiki) : (s.cast || []), runtime_seconds: null, seasons, picture: still(s.title_id),
    source: {origin: 'mixed', wikidata: row ? wikidataUrl(row) : null, wikipedia: text.url || s.page || null, archive: seasons[0].episodes[0].archive[0]},
    rights: rights(row || {}, Math.max(...years), s),
    origin: {name: s.name_editorial ? 'editorial name for the collection' : 'Wikipedia article title', directors: row ? 'Wikidata P57' : 'editorial, from the films\' own credits', cast: row ? 'Wikidata P161' : 'editorial, from the films\' own credits',
      genres: 'editorial' + (row ? ', plus Wikidata P136 mapped to Lanternbox genres' : ''), synopsis: s.synopsis_editorial ? 'editorial' : 'Wikipedia introduction, first sentences (CC BY-SA 4.0)', seasons: 'editorial grouping by year of release',
      episode_name: 'the film\'s title', episode_year: 'year of first release', episode_runtime_seconds: 'length of the Internet Archive video', maturity: 'editorial', title_id: 'editorial', picture: 'frame of the Internet Archive video'}});
}
const ids = titles.flatMap(t => [t.title_id, ...t.seasons.flatMap(s => s.episodes.map(e => e.playable_id))]);
if (new Set(ids).size !== ids.length) throw Error('Duplicate ID in the catalog.');
for (const id of picture.keys()) if (!ids.includes(id)) throw Error('A picture nothing uses: ' + id);

const retrieved = [wikidata.retrieved_at, ...wikipedia.map(r => r.retrieved_at), ...Object.values(archive.items).map(i => i.retrieved_at)].sort();
const catalog = {
  note: 'Written by scripts/build-catalog.cjs from data/sources/ and data/catalog/editorial.json. Do not edit by hand.',
  retrieved: {from: retrieved[0].slice(0, 10), to: retrieved.at(-1).slice(0, 10)},
  sources: [
    {id: 'wikidata', name: 'Wikidata', url: wikidata.url.split('?')[0], license: 'CC0 1.0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', retrieved_at: wikidata.retrieved_at},
    {id: 'wikipedia', name: 'English Wikipedia', url: 'https://en.wikipedia.org/', license: 'CC BY-SA 4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/', retrieved_at: wikipedia[0].retrieved_at},
    {id: 'archive', name: 'Internet Archive', url: 'https://archive.org/', license: 'per film: see each title\'s rights', license_url: null, retrieved_at: retrieved.at(-1)}],
  counts: {films: titles.filter(t => t.kind === 'film').length, series: titles.filter(t => t.kind === 'series').length, episodes: titles.reduce((n, t) => n + t.seasons.reduce((m, s) => m + s.episodes.length, 0), 0), pictures: picture.size},
  titles};
const body = JSON.stringify(catalog, null, 1) + '\n', file = path.join(root, 'data/catalog/catalog.json');

// What the page reads: which picture files exist, and for the credits page where each one comes from and why it may be shown.
const where = new Map(titles.flatMap(t => [[t.title_id, {title: t.name, part: null, rights: t.rights}], ...t.seasons.flatMap(x => x.episodes.map(e => [e.playable_id, {title: t.name, part: e.name, rights: t.rights}]))]));
const pageFiles = {
  'gui/public/pics/index.json': JSON.stringify(pictures.pictures.map(p => p.file).sort()) + '\n',
  'gui/public/credits.json': JSON.stringify({retrieved: catalog.retrieved, sources: catalog.sources.map(x => ({name: x.name, url: x.url, license: x.license, license_url: x.license_url})),
    pictures: pictures.pictures.map(p => ({file: p.file, ...where.get(p.id), source: p.details_url, seconds: p.seconds}))}, null, 1) + '\n'};
let wrong = false;
for (const [name, text] of Object.entries(pageFiles)) { const f = path.join(root, name);
  if (process.argv.includes('--check')) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) { wrong = true; console.error(name + ' does not match the catalog.'); } } else fs.writeFileSync(f, text); }
for (const p of pictures.pictures) {
  const where = path.join(root, 'gui/public/pics', p.file);
  if (!fs.existsSync(where)) { wrong = true; console.error('Missing picture: ' + p.file); continue; }
  if (crypto.createHash('sha256').update(fs.readFileSync(where)).digest('hex') !== p.sha256) { wrong = true; console.error('Picture differs from its record: ' + p.file); }
}
const present = fs.existsSync(path.join(root, 'gui/public/pics')) ? fs.readdirSync(path.join(root, 'gui/public/pics')).filter(f => f.endsWith('.jpg')) : [];
for (const f of present) if (!pictures.pictures.some(p => p.file === f)) { wrong = true; console.error('A picture file with no record: ' + f); }
if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { wrong = true; console.error('data/catalog/catalog.json does not match its sources.'); } }
else fs.writeFileSync(file, body);
if (wrong) process.exitCode = 1;
else console.log(JSON.stringify({...catalog.counts, retrieved: catalog.retrieved, check: process.argv.includes('--check')}));
