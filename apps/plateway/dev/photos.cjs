'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const APP_JS = 'gui/src/app.js';
const PHOTOS = 'gui/photos';
const OWN_FILES = ['PHOTOS.json', 'NOTICE.md'];
const START = 'const PHOTO_DATA=Object.freeze({';
const END = '});';
const DATA = '{"kind":"';
const CODES = ['missing-file', 'extra-file', 'hash', 'metadata', 'size', 'identity', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'block'];
const LICENCES = new Map([
  ['CC0-1.0', { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' }],
  ['author-public-domain-dedication', { label: 'Public-domain dedication by the author', url: 'https://commons.wikimedia.org/wiki/Template:PD-self' }],
]);
const SECTION = { restaurant: 'Restaurants', dish: 'Dishes', gap: 'Without a photo' };
const SENTENCES = [
  "The photos are illustrative. Plateway's restaurant names are invented. Their menus were observed on real store pages, but no photo shows the food of those stores, and no photo is presented as the food of any real restaurant.",
  "Authors' names are given as credits and do not mean that the authors endorse Plateway or this package.",
];
const TITLE = '# Photo credits';
const HEADING = /^\s*#{3,6}\s/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const GAP_LINE = /^- .* \(`[^`]*`\): /;
const PLAIN_TEXT = /^[A-Z][A-Za-z0-9 `.,:;'"()-]*$/;
const ID_OR_WEB_ADDRESS = /\b(?:(?:r|mi)-\d|www\.)/i;
const OPENVERSE_RECORD = /^https:\/\/api\.openverse\.org\/v1\/images\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/$/;
const OPENVERSE_FIELDS = ['openverse_id', 'openverse_record_url', 'openverse_title', 'provider', 'source', 'license_version', 'license_evidence'];
const WEB_PAGE = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s"'<>]*$/;
const PICTURE_SEGMENTS = new Set([0xc0, 0xc1, 0xc2, 0xc4, 0xda, 0xdb, 0xdd]);
const FRAMES = new Set([0xc0, 0xc1, 0xc2]);

const keyOf = entry => entry.kind + ':' + entry.id;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const fromOpenverse = photo => OPENVERSE_FIELDS.some(field => field in photo);
const totalBytes = files => [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);

function readAll(appDir) {
  const read = file => fs.readFileSync(path.join(appDir, file), 'utf8');
  const folder = path.join(appDir, PHOTOS);
  const { photos, gaps } = JSON.parse(read(PHOTOS + '/PHOTOS.json'));
  const files = new Map();
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isFile()) files.set(entry.name + '/', Buffer.alloc(0));
    else if (!OWN_FILES.includes(entry.name)) files.set(entry.name, fs.readFileSync(path.join(folder, entry.name)));
  }
  return { photos, gaps, files, appJs: read(APP_JS), fixture: JSON.parse(read('fixtures/minimal.json')), notice: read(PHOTOS + '/NOTICE.md') };
}

function renderLine(photo) {
  const { kind, id, name, restaurant_id, cuisines, not_with_options } = photo;
  const value = { kind, id, name, ...(kind === 'dish' ? { restaurant_id } : { cuisines }), ...(not_with_options ? { except: not_with_options } : {}) };
  return JSON.stringify(keyOf(photo)) + ':' + JSON.stringify(value) + ',';
}

function render(photos) {
  return [START, ...photos.map(renderLine), END].join('\n');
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
  if ('file' in entry && entry.file !== file) wrong.push('its file must be ' + file);
  if ('not_with_options' in entry) {
    const list = entry.not_with_options, own = new Set((record?.option_groups || []).flatMap(group => group.options.map(option => option.id)));
    if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length || !list.every(id => own.has(id))) wrong.push('not_with_options must list options of the dish, each once');
  }
  if (wrong.length) add('identity', key, wrong.join('; '));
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
  const key = keyOf(photo), licence = LICENCES.get(photo.license);
  if (!licence) add('licence', key, photo.license + " isn't accepted");
  else if (photo.license_url !== licence.url) add('licence', key, 'license_url must be ' + licence.url);
  const wrong = fromOpenverse(photo) ? openverseProblems(photo) : commonsProblems(photo);
  if (wrong.length) add('revision', key, wrong.join('; '));
}

function creditLines(photo) {
  const source = fromOpenverse(photo)
    ? ['- Source page: <' + photo.page_url + '>', '- Openverse record with the licence: <' + photo.openverse_record_url + '>']
    : ['- File page: <' + photo.page_url + '>', '- Page revision with the licence: <' + photo.revision_url + '>'];
  return [
    '### ' + photo.name + ' (`' + photo.file + '`)',
    '',
    '- Author: ' + photo.author,
    '- Licence: ' + (LICENCES.get(photo.license)?.label ?? photo.license) + ', <' + photo.license_url + '>',
    ...source,
    '- Original file: <' + photo.file_url + '>, downloaded on ' + photo.downloaded_on,
    '- Changes: ' + photo.edits,
  ];
}

function readNotice(notice) {
  const sections = [{ name: null, text: [] }], entries = [];
  let entry = null;
  for (const line of notice.split('\n')) {
    const section = sections[sections.length - 1];
    const inCredit = entry !== null && HEADING.test(entry.lines[0]);
    if (line.startsWith('## ')) {
      sections.push({ name: line.slice(3), text: [] });
      entry = null;
    } else if (HEADING.test(line) || GAP_LINE.test(line) || (section.name === SECTION.gap && LIST_ITEM.test(line) && !inCredit)) {
      entry = { section: section.name, lines: [line] };
      entries.push(entry);
    } else (entry ? entry.lines : section.text).push(line);
  }
  for (const { lines } of entries) while (lines[lines.length - 1] === '') lines.pop();
  return { sections, entries };
}

function checkNotice({ photos, gaps, notice }, records, add) {
  const { sections: [intro, ...sections], entries } = readNotice(notice);
  if (!same(sections.map(section => section.name), Object.values(SECTION))) {
    add('notice', null, 'the sections must be "Restaurants", "Dishes" and "Without a photo", not ' + JSON.stringify(sections.map(section => section.name)));
    return;
  }
  const start = '\n\n' + intro.text.join('\n') + '\n\n';
  const outside = SENTENCES.filter(sentence => !start.includes('\n\n' + sentence + '\n\n')).map(sentence => 'this sentence is missing as its own paragraph: ' + JSON.stringify(sentence));
  const free = [...intro.text.slice(intro.text[0] === TITLE ? 1 : 0), ...sections[2].text];
  const refused = free.filter(line => line !== '' && (!PLAIN_TEXT.test(line) || ID_OR_WEB_ADDRESS.test(line)));
  if (refused.length) {
    outside.push("NOTICE.md has lines that aren't allowed outside the photo credits and the list of dishes and restaurants without a photo: " + refused.map(line => JSON.stringify(line)).join('; ')
      + '. Except for the title "' + TITLE + '" on the first line, the section titles and empty lines, each line there must be plain text: it must start with a capital letter, must not have an ID such as mi-2 or a web address, and may have only English letters, digits, spaces, backticks and . , : ; \' " ( ) -');
  }
  if (outside.length) add('notice', null, outside.join('; '));
  for (const section of sections) {
    const text = section.name === SECTION.gap ? [] : section.text.filter(line => line !== '');
    if (text.length) add('notice', null, 'there is other text in "' + section.name + '": ' + text.map(line => JSON.stringify(line)).join('; '));
  }
  const wanted = [
    ...photos.map(photo => ({ key: keyOf(photo), section: SECTION[photo.kind], name: '### ' + photo.name + ' ', mark: '(`' + photo.file + '`)', lines: creditLines(photo) })),
    ...gaps.map(gap => ({ key: keyOf(gap), section: SECTION.gap, name: '- ' + gap.name + ' ', mark: '(`' + gap.id + '`)', lines: ['- ' + gap.name + ' (`' + gap.id + '`): ' + gap.reason] })),
  ];
  const rules = [
    (want, entry) => want.section === entry.section && same(want.lines, entry.lines),
    (want, entry) => entry.lines[0].includes(want.mark),
    (want, entry) => entry.lines[0].startsWith(want.name),
  ];
  const { pairs, left } = pair(wanted, entries, rules);
  for (const want of wanted) {
    const entry = pairs.get(want);
    if (!entry) { add('notice', want.key, 'NOTICE.md has no entry for it'); continue; }
    const wrong = [
      ...(entry.section === want.section ? [] : ['it must be in "' + want.section + '"']),
      ...want.lines.filter(line => !entry.lines.includes(line)).map(line => 'missing ' + JSON.stringify(line)),
      ...entry.lines.filter(line => !want.lines.includes(line) && line !== '').map(line => 'unexpected ' + JSON.stringify(line)),
    ];
    if (!wrong.length && !same(want.lines, entry.lines)) wrong.push('its lines are repeated or in another order');
    if (wrong.length) add('notice', want.key, wrong.join('; '));
  }
  for (const { lines: [line] } of left) {
    const id = (/\(`([^`]*)`\)/.exec(line)?.[1] ?? '').replace(/\.jpg$/, '');
    add('notice', ['restaurant:' + id, 'dish:' + id].find(key => records.has(key)) ?? null, 'NOTICE.md has an extra entry: ' + JSON.stringify(line));
  }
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
  if (!places.length) return appJs.includes(DATA) ? refuse(...outside) : { missing: true };
  if (places.length > 1) return refuse(null, APP_JS + ' sets PHOTO_DATA ' + places.length + ' times');
  const [start] = places, lines = [];
  if (!appJs.startsWith(START + '\n', start) || /[\w$]/.test(appJs.charAt(start - 1))) return refuse(null, 'PHOTO_DATA must start with the line ' + START);
  let at = start + START.length + 1;
  while (!appJs.startsWith(END, at)) {
    const next = appJs.indexOf('\n', at);
    if (next < 0) return refuse(null, 'it has no end');
    const line = appJs.slice(at, next), key = /^\s*"((?:restaurant|dish):[^"]*)":/.exec(line)?.[1];
    if (!key) return refuse(null, 'line ' + appJs.slice(0, at).split('\n').length + ' of ' + APP_JS + " doesn't belong in the block");
    if (property(line) !== key) return refuse(key, 'its line in the block is damaged');
    lines.push({ key, line, value: line.slice(line.indexOf('":') + 2) });
    at = next + 1;
  }
  const end = at + END.length;
  if (appJs.slice(0, start).includes(DATA) || appJs.slice(end).includes(DATA)) return refuse(...outside);
  return { start, end, lines };
}

function checkBlock({ photos, appJs }, order, add) {
  const block = findBlock(appJs), wrong = [];
  if (block.missing) { add('block', null, APP_JS + ' has no PHOTO_DATA'); return; }
  if (block.refused) { add('block', block.refused.key, block.refused.text); return; }
  const wanted = photos.map(photo => {
    const line = renderLine(photo);
    return { key: keyOf(photo), line, value: line.slice(line.indexOf('":') + 2) };
  });
  const { pairs, left } = pair(wanted, block.lines, ['line', 'key', 'value'].map(part => (want, item) => want[part] === item[part]));
  for (const want of wanted) {
    if (!pairs.has(want)) wrong.push([want.key, 'it has no line in the block']);
    else if (pairs.get(want).line !== want.line) wrong.push([want.key, 'its line in the block is different']);
  }
  for (const { key } of left) wrong.push([key, 'it has an extra line in the block']);
  const positions = photos.map(photo => order.get(keyOf(photo))).filter(position => position !== undefined);
  const inOrder = positions.every((position, n) => n === 0 || position >= positions[n - 1]);
  if (!wrong.length && !(inOrder && appJs.slice(block.start, block.end) === render(photos))) wrong.push([null, "the photos aren't in fixture order, with the restaurants first"]);
  for (const [key, text] of wrong) add('block', key, text);
}

function problems(input, { maxTotalBytes = 2 * 1024 * 1024 } = {}) {
  const { photos, gaps, files, fixture } = input, found = [];
  const add = (code, key, text) => found.push({ code, key, line: code + (key === null ? '' : ' ' + key) + ': ' + text });
  const records = new Map([...fixture.restaurants.map(r => ['restaurant:' + r.id, r]), ...fixture.dishes.map(d => ['dish:' + d.id, d])]);
  const order = new Map([...records.keys()].map((key, n) => [key, n]));

  const firstPhotos = firstOf(photos), firstGaps = firstOf(gaps);
  for (const photo of photos) {
    const record = records.get(keyOf(photo));
    if (files.has(photo.file)) checkFile(photo, files.get(photo.file), add);
    else add('missing-file', keyOf(photo), photo.file + " isn't in " + PHOTOS);
    checkIdentity(photo, firstPhotos, ['name', photo.kind === 'dish' ? 'restaurant_id' : 'cuisines'], record, add);
    checkSource(photo, add);
  }
  for (const gap of gaps) checkIdentity(gap, firstGaps, ['name'], records.get(keyOf(gap)), add);
  for (const name of files.keys()) if (!photos.some(photo => photo.file === name)) add('extra-file', null, name + " isn't the file of a photo in PHOTOS.json");
  const bytes = totalBytes(files);
  if (bytes > maxTotalBytes) add('size', null, 'the photo files have ' + bytes + ' bytes in total, but the limit is ' + maxTotalBytes);

  const withPhoto = new Set(photos.map(keyOf)), withGap = new Set(gaps.map(keyOf));
  const explained = new Set(gaps.filter(gap => typeof gap.reason === 'string' && gap.reason.trim()).map(keyOf));
  for (const key of records.keys()) {
    if (!withPhoto.has(key) && !explained.has(key)) add('uncovered', key, 'it has no photo, and no gap with a reason');
    if (withPhoto.has(key) && withGap.has(key)) add('photo-and-gap', key, 'it has a photo and a gap');
  }
  checkNotice(input, records, add);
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
  if (write && found.every(line => /^block\b/.test(line))) {
    const appJs = place(input.appJs, render(input.photos));
    found = problems({ ...input, appJs });
    if (!found.length && appJs !== input.appJs) {
      if (!fs.readFileSync(file).equals(Buffer.from(input.appJs))) throw new Error(APP_JS + " isn't valid UTF-8, so nothing was written");
      replaceFile(file, appJs);
    }
  }
  if (found.length) {
    console.error(found.join('\n') + (write ? '\nNothing was written.' : ''));
    process.exitCode = 1;
  } else console.log('ok: ' + input.photos.length + ' photos, ' + input.gaps.length + ' gaps, ' + totalBytes(input.files) + ' bytes');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { readAll, render, jpegMetadata, problems, place };
