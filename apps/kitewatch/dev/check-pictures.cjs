#!/usr/bin/env node
'use strict';
// Checks gui/public/img/ against the evaluation records and its credits. Exits 1 with the list of problems.
// - Every video of the evaluation seeds and the premiere has its own picture: credits.json's no_picture must be empty (a
//   video with no picture of its own is left out of the catalogue, dev/screen-frames.py DROP).
//   The picture is a frame of that video (Commons) or its creator's thumbnail (PeerTube), credited to that video's own page,
//   author and licence as data/real/videos.json records them; for a video dev/dataset/frame-picks.json picks a frame for, it
//   is that frame (20%, 40% or 60% of the video), and no video frame-picks.json leaves out is in a dataset.
// - Every channel has a picture: the named Commons photograph of roles.cjs (CHANNELS[...].picture, credited with what it
//   shows and what it replaces), a Wikidata organisation's P18 photograph on Commons, a frame of the channel's own video,
//   or, for the pseudonymous channel of the run's events, a photograph on Commons.
// - Every commenter and account person has a picture from Commons.
// - Every credit has a source page, an author, an allowed licence (no NC, ND or GFDL) and a collection date, and no credit
//   names a page as "invented" or "stand-in".
// - No two files are the same picture; nothing else is in the folder; each file is under 400 KB; the folder is at most
//   33 MB.
// The smoke fixtures and the task data are synthetic and have no pictures: the page shows a plain tile for them.
// Usage: node dev/check-pictures.cjs   (from apps/kitewatch)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const MAX_BYTES = 400 * 1024, MAX_FOLDER = 33 * 1000 * 1000;
const problems = [];
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const index = read('gui/public/img/index.json'), creditFile = read('gui/public/img/credits.json'), credits = creditFile.pictures;
const real = new Map(read('data/real/videos.json').videos.map(v => [v.video_id, v]));
const realChannels = new Map(read('data/real/channels.json').channels.map(c => [c.channel_id, c]));
const FRAMES = read('dev/dataset/frame-picks.json');
const videos = new Set(), channels = new Set(), people = new Set(), videoChannel = new Map();
for (const file of ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json']) {
  const seed = read(file);
  seed.channels.forEach(c => channels.add(c.channel_id)); seed.videos.forEach(v => { videos.add(v.video_id); videoChannel.set(v.video_id, v.channel_id); });
  for (const cm of seed.comments || []) if (!cm.author_is_creator && cm.author_name) people.add(cm.author_name);
}
for (const file of ['data/evaluation/binding.json', 'data/evaluation/joss/binding.json']) read(file).people.forEach(p => people.add(p.name));
for (const e of read('data/evaluation/events.json')) if (e.operation === 'video.publish') videos.add(e.payload.video_id);
const noPicture = new Set((creditFile.no_picture || []).map(x => x.video_id));
for (const x of creditFile.no_picture || []) if (!x.reason) problems.push('no_picture entry without a reason: ' + x.video_id);
const wanted = new Set();
for (const v of videos) if (!noPicture.has(v)) wanted.add('v/' + v + '.jpg');
for (const c of channels) wanted.add('c/' + c + '.jpg');
for (const p of people) wanted.add('p/' + slug(p) + '.jpg');
for (const v of noPicture) if (!videos.has(v)) problems.push('no_picture lists a video that is not in the evaluation seeds: ' + v);
for (const v of videos) if (FRAMES.dropped[v]) problems.push('A video frame-picks.json leaves out is in a dataset: ' + v);
if (noPicture.size) problems.push(noPicture.size + ' videos without a picture: ' + [...noPicture].join(' '));
if (!/black/.test(creditFile.frame_rule || '') || !/flat/.test(creditFile.frame_rule || '') || !/plain card/.test(creditFile.frame_rule || '')) problems.push('credits.json does not state the frame rule');
// The videos the scenario and the pages name always have their own picture.
const ROLES = require(path.join(pkg, 'dev/dataset/roles.cjs'));
for (const id of [...Object.values(ROLES.PIN), ...ROLES.RESERVED, ROLES.EVENTS.twinVideo, ROLES.EVENTS.premiere.video_id]) if (noPicture.has(id)) problems.push('A video the scenario names has no picture: ' + id);
if (/\binvented\b|\bstand-?ins?\b/i.test(creditFile.note || '') || /\binvented\b|\bstand-?ins?\b/i.test(creditFile.frame_rule || '')) problems.push('credits.json says "invented" or "stand-in"');

const onDisk = new Set();
for (const dir of fs.readdirSync(img, {withFileTypes: true})) {
  if (dir.isDirectory()) for (const f of fs.readdirSync(path.join(img, dir.name))) onDisk.add(dir.name + '/' + f);
  else if (!['index.json', 'credits.json', 'banners.json'].includes(dir.name)) problems.push('Unexpected file ' + dir.name);
}
for (const f of wanted) if (!onDisk.has(f)) problems.push('Missing picture ' + f);
let folder = 0;
for (const f of onDisk) {
  if (!wanted.has(f)) problems.push('Picture with no record: ' + f);
  if (!/\.jpg$/.test(f)) problems.push('Not a JPEG file name: ' + f);
  const buf = fs.readFileSync(path.join(img, f));
  folder += buf.length;
  if (buf[0] !== 0xff || buf[1] !== 0xd8) problems.push('Not a JPEG: ' + f);
  if (buf.length > MAX_BYTES) problems.push('Too large (' + buf.length + ' bytes): ' + f);
  const c = credits[f];
  if (!c) { problems.push('No credit for ' + f); continue; }
  if (!c.author || c.author === 'Unknown' && !/^(cc0|public domain|pd)/i.test(c.license)) problems.push('Credit without an author: ' + f);
  if (!ALLOWED.test(c.license || '') || FORBIDDEN.test(c.license || '')) problems.push('Disallowed licence "' + c.license + '": ' + f);
  if (!c.collected) problems.push('Credit without a collection date: ' + f);
  // Only the words Kitewatch writes (a source's own title may say anything).
  if (/\binvented\b|\bstand-?ins?\b/i.test([c.kind, c.from].join(' '))) problems.push('Credit says "invented" or "stand-in": ' + f);
  const id = f.slice(2, -4);
  if (f.startsWith('v/')) {
    // A video's picture is that video's own: same page, author and licence as its record.
    const r = real.get(id);
    if (!r) { problems.push('Video picture for a video outside data/real/: ' + f); continue; }
    if (c.source_url !== r.source.url || c.author !== r.source.author || c.license !== r.source.licence) problems.push('Video picture not credited to its own video: ' + f);
    if (!/^frame of the video|^the creator's thumbnail of the video$/.test(c.kind || '')) problems.push('Video picture is not a frame or the creator\'s thumbnail: ' + f);
    const pick = FRAMES.picks[id];
    if (pick ? !(c.kind || '').startsWith(`frame of the video at ${Math.round(pick.at * 100)}% `) : / in place of its /.test(c.kind || '')) problems.push('Video picture does not follow frame-picks.json: ' + f);
  } else if (f.startsWith('c/')) {
    const r = realChannels.get(id);
    const named = ROLES.CHANNELS[id]?.picture;
    if (named) { if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '') || c.title !== named.file || c.kind !== 'photograph of ' + named.what + ', in place of ' + named.instead) problems.push('Named channel picture not its Commons photograph: ' + f); }
    else if (ROLES.PSEUDONYMS[id]) { if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '') || !/pseudonymous channel/.test(c.kind || '')) problems.push('Pseudonymous channel picture not a Commons photograph: ' + f); }
    else if (!r) problems.push('Channel picture for a channel outside data/real/: ' + f);
    else if (!(/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '') && r.source.kind === 'wikidata' && /\(P18\)$/.test(c.kind || ''))
      && !(/^frame of the channel's own video/.test(c.kind || '') && [...real.values()].some(v => v.channel_id === id && v.source.url === c.source_url)))
      problems.push('Channel picture not from its organisation\'s Commons photograph or its own video: ' + f);
  } else if (!/^https:\/\/commons\.wikimedia\.org\//.test(c.source_url || '')) problems.push('Commenter picture without a Commons page: ' + f);
}
if (folder > MAX_FOLDER) problems.push('The folder holds ' + folder + ' bytes, over ' + MAX_FOLDER);
// The same picture twice (a re-upload, or two renditions of one frame) would show one picture for two records: compare bytes.
const byBytes = new Map();
for (const f of onDisk) { const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(img, f))).digest('hex'); if (byBytes.has(h)) problems.push(f + ' and ' + byBytes.get(h) + ' are the same picture'); byBytes.set(h, f); }
for (const f of Object.keys(credits)) if (!onDisk.has(f)) problems.push('Credit for a missing file: ' + f);
// Commenter pictures: one Commons page each (a video and its channel may share a page: the channel picture is its frame).
const seen = new Map();
for (const [f, c] of Object.entries(credits)) if (f.startsWith('p/')) { if (seen.has(c.source_url)) problems.push(f + ' and ' + seen.get(c.source_url) + ' are the same Commons picture'); seen.set(c.source_url, f); }
for (const v of index.videos) if (!onDisk.has('v/' + v + '.jpg')) problems.push('index.json lists a missing video picture ' + v);
if (index.videos.length !== videos.size - noPicture.size) problems.push('index.json lists ' + index.videos.length + ' video pictures for ' + (videos.size - noPicture.size) + ' videos with one');
if (index.channels.length !== channels.size) problems.push('index.json lists ' + index.channels.length + ' channel pictures for ' + channels.size + ' channels');
if (Object.keys(index.people).length !== people.size) problems.push('index.json lists ' + Object.keys(index.people).length + ' people pictures for ' + people.size + ' people');
// Channel banners (dev/pick-banners.cjs): every channel has one, a wide strip of a credited picture of one of its own videos,
// placed in steps of 5 from the top of the frame (0) to the bottom (100).
const banners = read('gui/public/img/banners.json').banners;
for (const ch of channels) {
  const b = banners[ch];
  if (!b) { problems.push('Channel without a banner: ' + ch); continue; }
  if (b.file !== 'v/' + b.video_id + '.jpg' || !onDisk.has(b.file) || !credits[b.file]) problems.push('The banner of ' + ch + ' is not a credited video picture: ' + b.file);
  if (videoChannel.get(b.video_id) !== ch) problems.push('The banner of ' + ch + ' is a picture of another channel\'s video: ' + b.video_id);
  if (!(Number.isInteger(b.position) && b.position >= 0 && b.position <= 100 && b.position % 5 === 0)) problems.push('The banner of ' + ch + ' has a position not in steps of 5: ' + b.position);
}
for (const ch of Object.keys(banners)) if (!channels.has(ch)) problems.push('A banner for a channel that is not in the evaluation seeds: ' + ch);

if (problems.length) { console.error(problems.length + ' problems:\n' + problems.slice(0, 60).join('\n')); process.exit(1); }
console.log('ok: ' + onDisk.size + ' pictures (' + (videos.size - noPicture.size) + ' of ' + videos.size + ' videos, each its own frame or thumbnail; ' + channels.size + ' channels, each with its banner; ' + people.size + ' people), '
  + folder + ' bytes, each credited with its source page, author and an allowed licence');
