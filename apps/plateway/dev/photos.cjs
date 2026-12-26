'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { allDishes } = require('../src/catalog.cjs');

const ROOT = path.join(__dirname, '..');
const APP_JS = 'gui/src/app.js';
const PHOTOS = 'gui/photos';
const CREDITS = PHOTOS + '/CREDITS.json';
const NOTICE = PHOTOS + '/NOTICE.md';
const OWN_FILES = ['PHOTOS.json', 'NOTICE.md', 'CREDITS.json'];
const START = 'const PHOTO_DATA=Object.freeze({';
const END = '});';
const LIST = 'list';
const DATA = /"(?:r-\d+":"[0-9a-z]+[*" ]|list":"[0-9])/;
const CODES = ['missing-file', 'extra-file', 'hash', 'metadata', 'size', 'identity', 'strip', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'credits', 'block'];
const LICENCES = new Map([
  ['CC0-1.0', { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' }],
  ['author-public-domain-dedication', { label: 'Public-domain dedication by the author', url: 'https://commons.wikimedia.org/wiki/Template:PD-self' }],
  ['public-domain', { label: 'Public domain', url: null }],
]);
const ATTRIBUTION = /^CC-BY(-SA)?-(1\.0|2\.0|2\.5|3\.0|4\.0)(?:-([A-Z]{2}))?$/;
const SIZES = { wide: '1260 x 840', menu: '480 x 320', card: '420 x 280', strip: '420 x 1440' };
const CELLS = 5;
const FIRST = 101;
const LIMITS = { maxTotalBytes: 90 * 1024 * 1024, maxFiles: 1300 };
const TITLE = '# Photo credits';
const SENTENCES = [
  'The photos are illustrative. Each shows food or drink of the kind that its dish names; only a few, mostly of chains, show the food of the restaurant beside them. They come from Wikimedia Commons and Openverse, not from DoorDash.',
  "Authors' names are given as credits and do not mean that the authors endorse Plateway or this package.",
  'Every photo was scaled and saved again as a JPEG without metadata, and most were cropped first. A changed photo whose original is under a CC BY-SA licence is offered under the same licence.',
  '`PHOTOS.json` has for every photo the exact changes, the page that shows its licence, the original file, the date and the hashes, and for every dish or restaurant without a photo the reason.',
];
const OPENVERSE_RECORD = /^https:\/\/api\.openverse\.org\/v1\/images\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/$/;
const OPENVERSE_FIELDS = ['openverse_id', 'openverse_record_url', 'openverse_title', 'provider', 'source', 'license_version', 'license_evidence'];
const WEB_ADDRESS = /^https?:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][!#-;=?-~]*)?$/i;
const WEB_PAGE = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s"'<>]*$/;
const PICTURE_SEGMENTS = new Set([0xc0, 0xc1, 0xc2, 0xc4, 0xda, 0xdb, 0xdd]);
const FRAMES = new Set([0xc0, 0xc1, 0xc2]);

const keyOf = entry => entry.kind ? entry.kind + ':' + entry.id : entry.file;
const licenceOf = id => {
  const [, alike, version, land] = ATTRIBUTION.exec(id) ?? [];
  if (!version) return LICENCES.get(id) ?? null;
  return { label: 'CC BY' + (alike ?? '') + ' ' + version + (land ? ' ' + land : ''), url: 'https://creativecommons.org/licenses/by' + (alike ?? '').toLowerCase() + '/' + version + '/' + (land ? land.toLowerCase() + '/' : '') };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const fromOpenverse = photo => OPENVERSE_FIELDS.some(field => field in photo);
const ofCards = gap => gap.kind === 'card_dishes';
function withoutPhotoOnCards(photos, fixture) {
  const shown = new Set(photos.filter(photo => photo.kind === 'dish').map(photo => photo.id)), cards = new Set(fixture.restaurants.filter(r => r.popular).map(r => r.id));
  return allDishes(fixture).filter(dish => cards.has(dish.restaurant_id) && !shown.has(dish.id)).length;
}
const totalBytes = files => [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);

function readAll(appDir) {
  const read = file => fs.readFileSync(path.join(appDir, file), 'utf8');
  const folder = path.join(appDir, PHOTOS);
  const { strips = [], photos, gaps } = JSON.parse(read(PHOTOS + '/PHOTOS.json'));
  const files = new Map();
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isFile()) files.set(entry.name + '/', Buffer.alloc(0));
    else if (!OWN_FILES.includes(entry.name)) files.set(entry.name, fs.readFileSync(path.join(folder, entry.name)));
  }
  const [notice, credits] = [NOTICE, CREDITS].map(file => fs.existsSync(path.join(appDir, file)) ? read(file) : null);
  return { strips, photos, gaps, files, appJs: read(APP_JS), fixture: JSON.parse(read('fixtures/minimal.json')), notice, credits };
}

function checkValue(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

function byRestaurant(photos, { restaurants }) {
  const lists = new Map();
  for (const photo of photos) {
    const id = photo.kind === 'dish' ? photo.restaurant_id : photo.id;
    if (!lists.has(id)) lists.set(id, []);
    lists.get(id).push(photo);
  }
  return restaurants.filter(r => lists.has(r.id)).map(r => [r, lists.get(r.id)]);
}

function renderLine([restaurant, photos]) {
  const dishes = photos.filter(photo => photo.kind === 'dish'), wide = dishes.length < photos.length;
  const own = checkValue([restaurant.name, ...restaurant.cuisines].join('\n')) + (wide ? '*' : '');
  const parts = dishes.map(({ id, name, not_with_options }) => id + ':' + checkValue(name) + [not_with_options ?? []].flat().map(option => '!' + option).join(''));
  return JSON.stringify(restaurant.id) + ':' + JSON.stringify([own, ...parts].join(' ')) + ',';
}

const numberOf = id => +id.slice(2);
const stripName = n => 'list-' + String(n).padStart(3, '0') + '.jpg';
const onStrip = photo => 'cell' in photo;

function listEntries(photos, fixture) {
  return new Map(byRestaurant(photos, fixture).flatMap(([r, list]) => {
    const photo = list.find(onStrip);
    return photo ? [[numberOf(r.id), photo.id.split('-')[2] + checkValue([r.name, ...r.cuisines].join('\n')).slice(-2) + checkValue(photo.name).slice(-2)]] : [];
  }));
}

function renderList(photos, fixture) {
  const entries = listEntries(photos, fixture), last = Math.max(FIRST - 1, ...entries.keys());
  return Array.from({ length: last - FIRST + 1 }, (_, i) => entries.get(FIRST + i) ?? '0').join('');
}

function renderLines(photos, fixture) {
  const list = renderList(photos, fixture);
  const lines = byRestaurant(photos.filter(photo => !onStrip(photo)), fixture).map(entry => ({ key: 'restaurant:' + entry[0].id, line: renderLine(entry) }));
  return list ? [...lines, { key: LIST, line: JSON.stringify(LIST) + ':' + JSON.stringify(list) + ',' }] : lines;
}

function render(photos, fixture) {
  return [START, ...renderLines(photos, fixture).map(({ line }) => line), END].join('\n');
}

const labelOf = photo => licenceOf(photo.license)?.label ?? photo.license;
const creditOf = photo => photo.author + (photo.credit ? ' (' + photo.credit + ')' : '');

function renderCredits(photos, fixture) {
  const licences = Object.fromEntries(photos.map(photo => [labelOf(photo), photo.license_url]));
  const rows = byRestaurant(photos, fixture).map(([{ id, name }, list]) => JSON.stringify({ id, name, photos: list.map(photo => ({ id: photo.id, name: photo.name, author: creditOf(photo), ...(photo.author_url ? { author_url: photo.author_url } : {}), licence: labelOf(photo), page_url: photo.page_url })) }));
  return '{"licences":' + JSON.stringify(licences) + ',"restaurants":[\n' + rows.join(',\n') + '\n]}\n';
}

const plain = text => text.replace(/[\\`*_[\]<>|]/g, '\\$&').replace(/\s+/g, ' ');
const times = (n, one, more) => n + ' ' + (n === 1 ? one : more);

function renderNotice({ photos, gaps }, fixture) {
  const groups = byRestaurant(photos, fixture), lines = [TITLE, ''], used = new Map(), reasons = new Map();
  const add = (...more) => lines.push(...more, '');
  const nameOf = photo => {
    const name = (photo.openverse_title || title(/\/(?:File:)?([^/?#]+)\/?$/, photo.page_url) || '').replace(/_/g, ' ');
    return /^[\u0020-\u024f\u2010-\u201f]+$/.test(name) ? name : 'its page';
  };
  const credit = photo => (photo.kind === 'dish' ? plain(photo.name) : 'Top of the page') + ': [' + plain(nameOf(photo)) + '](<' + photo.page_url + '>)' + (photo.openverse_record_url ? ' ([licence](<' + photo.openverse_record_url + '>))' : '') + ' by ' + (photo.author_url ? '[' + plain(creditOf(photo)) + '](<' + photo.author_url + '>)' : plain(creditOf(photo))) + ', ' + labelOf(photo);
  for (const sentence of SENTENCES) add(sentence);
  for (const photo of photos) used.set(labelOf(photo), [(used.get(labelOf(photo)) ?? [0])[0] + 1, photo.license_url]);
  add('## Licences');
  add('| Licence | Photos | Address |', '| --- | ---: | --- |', ...[...used].sort(([a], [b]) => a < b ? -1 : 1).map(([label, [count, url]]) => '| ' + label + ' | ' + count + ' | ' + (url ? '<' + url + '>' : 'none: see the page of each photo') + ' |'));
  add('## Whole menus');
  for (const [r, list] of groups) if (!r.popular) add('### ' + plain(r.name) + ' (`' + r.id + '`)', '', ...list.map(photo => '- `' + photo.file + '` ' + credit(photo)));
  add('## Restaurants without a whole menu');
  add('Each file `list-001.jpg` and so on is a collection of up to five separate photos, one above the other. Every photo stays under the licence named for it.');
  const cards = new Map();
  for (const [r, list] of groups) for (const photo of list) if (onStrip(photo)) cards.set(photo.file, [...(cards.get(photo.file) ?? []), (photo.cell + 1) + '. ' + plain(r.name) + ', ' + credit(photo)]);
  for (const [file, list] of cards) add('### `' + file + '`', '', ...list);
  for (const gap of gaps) if (!ofCards(gap)) reasons.set(gap.reason, [...(reasons.get(gap.reason) ?? []), gap]);
  add('## Without a photo');
  const shared = [...reasons].filter(([, list]) => list.length > 1), own = [...reasons].filter(([, list]) => list.length === 1);
  const counted = list => [['dish', 'dish', 'dishes'], ['restaurant', 'restaurant', 'restaurants']].map(([kind, one, more]) => [list.filter(gap => gap.kind === kind).length, one, more]).filter(([n]) => n).map(parts => times(...parts)).join(' and ');
  add(...gaps.filter(ofCards).map(gap => '- ' + Number(gap.count).toLocaleString('en-US') + ' dishes of the restaurants without a whole menu: ' + plain(gap.reason)), ...shared.map(([reason, list]) => '- ' + counted(list) + ': ' + plain(reason)), ...own.map(([reason, [gap]]) => '- `' + gap.id + '` ' + plain(gap.name) + ': ' + plain(reason)));
  return lines.join('\n').trimEnd() + '\n';
}

function isMetadata(marker) {
  return (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
}

function jpegSegments(bytes) {
  const refuse = reason => { throw new Error(reason); };
  if (bytes.length < 2 || bytes.readUInt16BE(0) !== 0xffd8) refuse("it isn't a JPEG");
  const segments = [];
  let at = 2;
  for (;;) {
    if (at >= bytes.length) refuse('it ends too early');
    if (bytes[at] !== 0xff) refuse('it has no marker at byte ' + at);
    while (bytes[at] === 0xff) at += 1;
    const marker = bytes[at];
    at += 1;
    if (marker === 0xd9) {
      if (at < bytes.length) refuse('there is data after the image');
      return segments;
    }
    if (at + 2 > bytes.length) refuse('it ends too early');
    const length = bytes.readUInt16BE(at), data = bytes.subarray(at + 2, at + length);
    const plainJfif = marker === 0xe0 && length === 16 && data.toString('latin1', 0, 5) === 'JFIF\0';
    if (!plainJfif && !PICTURE_SEGMENTS.has(marker) && !isMetadata(marker)) refuse('it has an unexpected segment (0x' + marker.toString(16).toUpperCase() + ')');
    if (length < 2 || at + length > bytes.length) refuse('it ends too early');
    segments.push({ marker, data });
    at += length;
    while (marker === 0xda) {
      at = bytes.indexOf(0xff, at);
      if (at < 0) refuse('it ends too early');
      let next = at;
      while (bytes[next] === 0xff) next += 1;
      if (bytes[next] !== 0 && !(bytes[next] >= 0xd0 && bytes[next] <= 0xd7)) break;
      at = next + 1;
    }
  }
}

function metadataNames(segments) {
  return segments.filter(s => isMetadata(s.marker)).map(s => s.marker === 0xfe ? 'COM' : 'APP' + (s.marker - 0xe0));
}

function jpegMetadata(bytes) {
  return metadataNames(jpegSegments(bytes));
}

function pair(wanted, items, rules) {
  const left = new Set(items), pairs = new Map();
  for (const rule of rules) {
    for (const want of wanted) {
      const item = pairs.has(want) ? undefined : [...left].find(candidate => rule(want, candidate));
      if (item) { pairs.set(want, item); left.delete(item); }
    }
  }
  return { pairs, left };
}

function checkFile(photo, bytes, add) {
  const key = keyOf(photo), wrong = sha256(bytes) === photo.sha256 ? [] : ['sha256'];
  try {
    const segments = jpegSegments(bytes), metadata = metadataNames(segments);
    if (metadata.length) add('metadata', key, photo.file + ' has ' + metadata.join(', '));
    const frame = segments.find(s => FRAMES.has(s.marker))?.data ?? [];
    if (frame[3] * 256 + frame[4] !== photo.width) wrong.push('width');
    if (frame[1] * 256 + frame[2] !== photo.height) wrong.push('height');
  } catch (error) {
    add('metadata', key, photo.file + " can't be checked, because " + error.message);
  }
  if (wrong.length) add('hash', key, photo.file + " doesn't match the recorded " + wrong.join(', '));
}

const firstOf = entries => { const first = new Map(); for (const entry of entries) if (!first.has(keyOf(entry))) first.set(keyOf(entry), entry); return first; };

function checkIdentity(entry, first, fields, record, add) {
  const key = keyOf(entry), wrong = [], file = entry.id + '.jpg';
  const different = fields.filter(field => record && !same(entry[field], record[field]));
  if (!record) wrong.push('the fixture has no such record');
  if (different.length) wrong.push('it differs from the fixture in ' + different.join(', '));
  if (first.get(key) !== entry) wrong.push('it is listed more than once');
  if ('file' in entry && !onStrip(entry) && entry.file !== file) wrong.push('its file must be ' + file);
  if ('not_with_options' in entry) {
    const list = entry.not_with_options, own = new Set((record?.option_groups || []).flatMap(group => group.options.map(option => option.id)));
    if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length || !list.every(id => own.has(id))) wrong.push('not_with_options must list options of the dish, each once');
  }
  if (wrong.length) add('identity', key, wrong.join('; '));
}

function checkStrips({ strips, photos, files, fixture }, listed, add) {
  strips.forEach((strip, i) => {
    const key = strip.file, bytes = files.get(strip.file), size = strip.width + ' x ' + strip.height;
    if (strip.file !== stripName(i + 1)) add('strip', key, 'strip ' + (i + 1) + ' must be ' + stripName(i + 1));
    if (size !== SIZES.strip) add('size', key, 'it has ' + size + ' pixels, not ' + SIZES.strip);
    if (bytes) checkFile(strip, bytes, add);
    else add('missing-file', key, strip.file + " isn't in " + PHOTOS);
  });
  const named = new Set(strips.map(strip => strip.file)), taken = new Map(), shown = new Set();
  for (const photo of photos) {
    const key = keyOf(photo), wrong = [];
    if (listed.has(photo.restaurant_id) !== onStrip(photo)) wrong.push(onStrip(photo) ? 'only a restaurant without a whole menu has its photo in a strip' : 'the photo of a restaurant without a whole menu must be in a strip');
    if (onStrip(photo)) {
      const place = photo.file + ', cell ' + photo.cell;
      if (!named.has(photo.file)) wrong.push('there is no strip ' + photo.file);
      if (taken.has(place)) wrong.push(place + ' is already the one of ' + taken.get(place));
      else taken.set(place, key);
      if (shown.has(photo.restaurant_id)) wrong.push('its restaurant has more than one photo');
      shown.add(photo.restaurant_id);
    }
    if (wrong.length) add('strip', key, wrong.join('; '));
  }
  const order = byRestaurant(photos.filter(onStrip), fixture);
  if (order.some(([r], i) => i && numberOf(r.id) <= numberOf(order[i - 1][0].id))) add('strip', null, 'the seed has the restaurants of the strips in another order than their numbers');
  const moved = order.flatMap(([, list]) => list).findIndex((photo, i) => photo.file !== stripName(Math.floor(i / CELLS) + 1) || photo.cell !== i % CELLS);
  if (moved >= 0) add('strip', keyOf(order.flatMap(([, list]) => list)[moved]), 'its place must be ' + stripName(Math.floor(moved / CELLS) + 1) + ', cell ' + moved % CELLS + ', the next one in the order of the seed');
  const wanted = Math.ceil(order.length / CELLS);
  if (strips.length !== wanted) add('strip', null, order.length + ' photos need ' + wanted + ' strips, but there are ' + strips.length);
}

function title(pattern, url) {
  const match = pattern.exec(url);
  try { return match && decodeURIComponent(match[1]); } catch { return null; }
}

function commonsProblems(photo) {
  const page = title(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:([^/?#]+)$/, photo.page_url);
  if (!page) return ["page_url isn't a file page on Wikimedia Commons"];
  const wrong = [];
  if (title(/^https:\/\/commons\.wikimedia\.org\/w\/index\.php\?title=File:([^&#]+)&oldid=[1-9]\d*$/, photo.revision_url) !== page) wrong.push("revision_url isn't a fixed revision of that page");
  if (title(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)$/, photo.file_url) !== page) wrong.push("file_url isn't that page's file");
  return wrong;
}

function openverseProblems(photo) {
  const record = OPENVERSE_RECORD.exec(photo.openverse_record_url), wrong = [];
  if (!record) wrong.push("openverse_record_url isn't the record of one image at api.openverse.org");
  else if (photo.openverse_id !== record[1]) wrong.push("openverse_id isn't the identifier in openverse_record_url");
  if ('revision_url' in photo) wrong.push('revision_url belongs to a file page on Wikimedia Commons');
  if (!WEB_PAGE.test(photo.page_url)) wrong.push("page_url isn't the provider's own page for the photo");
  if (!WEB_PAGE.test(photo.file_url)) wrong.push("file_url isn't the file the provider served");
  for (const field of OPENVERSE_FIELDS) {
    if (typeof photo[field] !== 'string') wrong.push(field + ' is missing');
    else if (field !== 'openverse_title' && photo[field].trim() === '') wrong.push(field + ' is empty');
  }
  return wrong;
}

function checkSource(photo, add) {
  const key = keyOf(photo), licence = licenceOf(photo.license);
  if (!licence) add('licence', key, photo.license + " isn't accepted");
  else if (photo.license_url !== licence.url) add('licence', key, 'license_url must be ' + licence.url);
  if (!photo.author?.trim()) add('licence', key, 'it has no author to credit');
  if ('author_url' in photo && !WEB_ADDRESS.test(photo.author_url)) add('licence', key, "author_url isn't a web address");
  const wrong = fromOpenverse(photo) ? openverseProblems(photo) : commonsProblems(photo);
  if (wrong.length) add('revision', key, wrong.join('; '));
}

function property(line) {
  try {
    const keys = Object.keys(JSON.parse('{' + line.replace(/,$/, '') + '}'));
    return keys.length === 1 ? keys[0] : null;
  } catch { return null; }
}

function findBlock(appJs) {
  const refuse = (key, text) => ({ refused: { key, text } });
  const places = [...appJs.matchAll(/\bPHOTO_DATA\s*=(?![=>])/g)].map(match => match.index - 'const '.length);
  const outside = [null, APP_JS + ' has photo data outside the block'];
  if (!places.length) return DATA.test(appJs) ? refuse(...outside) : { missing: true };
  if (places.length > 1) return refuse(null, APP_JS + ' sets PHOTO_DATA ' + places.length + ' times');
  const [start] = places, lines = [];
  if (!appJs.startsWith(START + '\n', start) || /[\w$]/.test(appJs.charAt(start - 1))) return refuse(null, 'PHOTO_DATA must start with the line ' + START);
  let at = start + START.length + 1;
  while (!appJs.startsWith(END, at)) {
    const next = appJs.indexOf('\n', at);
    if (next < 0) return refuse(null, 'it has no end');
    const line = appJs.slice(at, next), id = /^\s*"(r-[^"]*|list)":/.exec(line)?.[1], key = id === LIST ? LIST : 'restaurant:' + id;
    if (!id) return refuse(null, 'line ' + appJs.slice(0, at).split('\n').length + ' of ' + APP_JS + " doesn't belong in the block");
    if (property(line) !== id) return refuse(key, 'its line in the block is damaged');
    lines.push({ key, line, value: line.slice(line.indexOf('":') + 2) });
    at = next + 1;
  }
  const end = at + END.length;
  if (DATA.test(appJs.slice(0, start)) || DATA.test(appJs.slice(end))) return refuse(...outside);
  return { start, end, lines };
}

function checkWritten(code, file, text, wanted, add) {
  if (text === null) add(code, null, file + " isn't there");
  else if (text !== wanted) {
    const lines = wanted.split('\n'), n = text.split('\n').findIndex((line, i) => line !== lines[i]);
    add(code, null, file + ' differs from what PHOTOS.json gives, first in line ' + ((n < 0 ? text.split('\n').length : n) + 1));
  }
}

function listDifference(value, photos, fixture) {
  const found = [...value.matchAll(/0|[1-9][0-9a-z]{4}/g)].map(match => match[0]), entries = listEntries(photos, fixture);
  for (let i = 0; i < Math.max(found.length, ...[...entries.keys()].map(n => n - FIRST + 1)); i += 1) {
    const want = entries.get(FIRST + i) ?? '0', have = found[i] ?? '0';
    if (have !== want) return 'first difference at r-' + (FIRST + i) + ', which has ' + (want === '0' ? 'an entry but no photo' : have === '0' ? 'a photo but no entry' : 'another entry than its photo');
  }
  return 'its line in the block is different';
}

function checkBlock({ photos, appJs, fixture }, order, add) {
  const block = findBlock(appJs), wrong = [];
  if (block.missing) { add('block', null, APP_JS + ' has no PHOTO_DATA'); return; }
  if (block.refused) { add('block', block.refused.key, block.refused.text); return; }
  const wanted = renderLines(photos, fixture).map(({ key, line }) => ({ key, line, value: line.slice(line.indexOf('":') + 2) }));
  const { pairs, left } = pair(wanted, block.lines, ['line', 'key', 'value'].map(part => (want, item) => want[part] === item[part]));
  for (const want of wanted) {
    if (!pairs.has(want)) wrong.push([want.key, 'it has no line in the block']);
    else if (pairs.get(want).line !== want.line) wrong.push([want.key, want.key === LIST ? listDifference(pairs.get(want).value, photos, fixture) : 'its line in the block is different']);
  }
  for (const { key } of left) wrong.push([key, 'it has an extra line in the block']);
  const positions = photos.map(photo => order.get(keyOf(photo))).filter(position => position !== undefined);
  const inOrder = positions.every((position, n) => n === 0 || position >= positions[n - 1]);
  if (!wrong.length && !(inOrder && appJs.slice(block.start, block.end) === render(photos, fixture))) wrong.push([null, "the photos aren't in fixture order, with the restaurants first"]);
  for (const [key, text] of wrong) add('block', key, text);
}

function problems(input, limits = {}) {
  const { photos, gaps, files, fixture } = input, { maxTotalBytes, maxFiles } = { ...LIMITS, ...limits }, found = [];
  const add = (code, key, text) => found.push({ code, key, line: code + (key === null ? '' : ' ' + key) + ': ' + text });
  const records = new Map([...fixture.restaurants.map(r => ['restaurant:' + r.id, r]), ...allDishes(fixture).map(d => ['dish:' + d.id, d])]);
  const order = new Map([...records.keys()].map((key, n) => [key, n]));

  const fromCard = new Set(fixture.restaurants.filter(r => r.popular).map(r => r.id));
  const firstPhotos = firstOf(photos), firstGaps = firstOf(gaps), taken = new Map();
  checkStrips(input, fromCard, add);
  for (const photo of photos) {
    const record = records.get(keyOf(photo));
    if (!onStrip(photo)) {
      if (files.has(photo.file)) checkFile(photo, files.get(photo.file), add);
      else add('missing-file', keyOf(photo), photo.file + " isn't in " + PHOTOS);
    }
    checkIdentity(photo, firstPhotos, ['name', photo.kind === 'dish' ? 'restaurant_id' : 'cuisines'], record, add);
    checkSource(photo, add);
    const size = SIZES[photo.kind === 'restaurant' ? 'wide' : fromCard.has(photo.restaurant_id) ? 'card' : 'menu'];
    if (photo.width + ' x ' + photo.height !== size) add('size', keyOf(photo), photo.file + ' has ' + photo.width + ' x ' + photo.height + ' pixels, not ' + size);
    for (const mark of [photo.page_url, photo.sha256].filter(Boolean)) {
      if (taken.has(mark) && taken.get(mark) !== keyOf(photo)) add('identity', keyOf(photo), 'its picture is already the one of ' + taken.get(mark));
      else taken.set(mark, keyOf(photo));
    }
  }
  const named = gaps.filter(gap => !ofCards(gap)), others = withoutPhotoOnCards(photos, fixture), entries = gaps.filter(ofCards);
  for (const gap of named) checkIdentity(gap, firstGaps, ['name'], records.get(keyOf(gap)), add);
  if (entries.length !== (others ? 1 : 0) || entries.some(gap => gap.count !== others || typeof gap.reason !== 'string' || !gap.reason.trim())) add('uncovered', null, others + ' dishes of the restaurants without a whole menu have no photo, and the gaps need one entry with this number and its reason');
  const known = new Set([...input.strips, ...photos].map(entry => entry.file));
  for (const name of files.keys()) if (!known.has(name)) add('extra-file', null, name + " isn't the file of a photo in PHOTOS.json");
  const bytes = totalBytes(files);
  if (bytes > maxTotalBytes) add('size', null, 'the photo files have ' + bytes + ' bytes in total, but the limit is ' + maxTotalBytes);
  if (files.size > maxFiles) add('size', null, 'there are ' + files.size + ' photo files, but the limit is ' + maxFiles);

  const withPhoto = new Set([...photos.map(keyOf), ...photos.filter(photo => photo.kind === 'dish' && fromCard.has(photo.restaurant_id)).map(photo => 'restaurant:' + photo.restaurant_id)]), withGap = new Set(named.map(keyOf));
  const explained = new Set(named.filter(gap => typeof gap.reason === 'string' && gap.reason.trim()).map(keyOf));
  for (const [key, record] of records) {
    if (!withPhoto.has(key) && !explained.has(key) && !fromCard.has(record.restaurant_id)) add('uncovered', key, 'it has no photo, and no gap with a reason');
    if (withPhoto.has(key) && withGap.has(key)) add('photo-and-gap', key, 'it has a photo and a gap');
  }
  checkWritten('notice', NOTICE, input.notice, renderNotice(input, fixture), add);
  checkWritten('credits', CREDITS, input.credits, renderCredits(photos, fixture), add);
  checkBlock(input, order, add);

  const position = key => order.get(key) ?? order.size;
  found.sort((a, b) => CODES.indexOf(a.code) - CODES.indexOf(b.code) || position(a.key) - position(b.key) || (a.line < b.line ? -1 : a.line > b.line ? 1 : 0));
  return found.map(problem => problem.line);
}

function place(appJs, block) {
  const old = findBlock(appJs);
  if (old.refused) return appJs;
  if (old.missing) return appJs + (appJs === '' || appJs.endsWith('\n') ? '' : '\n') + block + '\n';
  return appJs.slice(0, old.start) + block + appJs.slice(old.end);
}

function replaceFile(file, text) {
  const next = file + '.new', failed = error => APP_JS + " wasn't changed, because its new version couldn't be saved: " + error.message;
  let handle;
  try { handle = fs.openSync(next, 'wx'); } catch (error) {
    if (error.code !== 'EEXIST') throw new Error(failed(error));
    throw new Error(APP_JS + '.new already exists, so nothing was written. It may be left from a stopped run. Check it, remove it and run this command again.');
  }
  try {
    try {
      fs.fchmodSync(handle, fs.statSync(file).mode & 0o7777);
      fs.writeFileSync(handle, text);
      fs.fsyncSync(handle);
    } finally { fs.closeSync(handle); }
    fs.renameSync(next, file);
  } catch (error) {
    let message = failed(error);
    try { fs.rmSync(next, { force: true }); } catch (cleanup) { message += '. ' + APP_JS + ".new may still be there, because removing it failed: " + cleanup.message; }
    throw new Error(message);
  }
}

function main(args) {
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) throw new Error('Usage: node dev/photos.cjs [--check]');
  const file = path.join(ROOT, APP_JS), input = readAll(ROOT), write = args.length === 0;
  let found = problems(input);
  if (write && found.every(line => /^(?:notice|credits|block)\b/.test(line))) {
    const appJs = place(input.appJs, render(input.photos, input.fixture)), notice = renderNotice(input, input.fixture), credits = renderCredits(input.photos, input.fixture);
    found = problems({ ...input, appJs, notice, credits });
    if (!found.length && appJs !== input.appJs) {
      if (!fs.readFileSync(file).equals(Buffer.from(input.appJs))) throw new Error(APP_JS + " isn't valid UTF-8, so nothing was written");
      replaceFile(file, appJs);
    }
    if (!found.length) for (const [rel, text, old] of [[NOTICE, notice, input.notice], [CREDITS, credits, input.credits]]) if (text !== old) fs.writeFileSync(path.join(ROOT, rel), text);
  }
  if (found.length) {
    console.error(found.join('\n') + (write ? '\nNothing was written.' : ''));
    process.exitCode = 1;
  } else console.log('ok: ' + input.photos.length + ' photos, ' + input.gaps.length + ' reasons for dishes without one, ' + totalBytes(input.files) + ' bytes');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { withoutPhotoOnCards, readAll, render, renderCredits, renderNotice, jpegMetadata, problems, place };
