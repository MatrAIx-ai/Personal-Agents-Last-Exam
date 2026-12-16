#!/usr/bin/env node
'use strict';
// Collects Kitewatch's pictures into gui/public/img/ and writes credits.json (source page, author, licence and collection
// date of every file) and index.json (which pictures exist). Maintainer script; tests and the verifier do not run it.
// - v/<video>.jpg: every video of the evaluation dataset (and the run's premiere) shows a picture of the video itself, under
//   the video's own licence and author: the Commons file's poster frame, or the creator's own thumbnail on PeerTube.
//   Where that picture is mostly text (a title, logo or warning card), dev/screen-frames.py picked one of the video's own
//   frames at 20%, 40% or 60% instead (dev/dataset/frame-picks.json; dev/grab-frames.cjs caches them), and the videos
//   whose every frame is a card are left out of the catalogue. The frame rule: a frame that is nearly black (mean
//   brightness under 12 of 255), nearly flat (pixel standard deviation under 6) or a plain card (95% or more of its pixels
//   in one colour) is skipped; for a Commons file the frames at one third, two thirds, one half, one sixth and five sixths
//   of the video are then tried in turn. Pictures are resized and cropped, so only sources that allow changes are used
//   (public domain, CC0, CC BY, CC BY-SA; never NC or ND).
// - c/<channel>.jpg: a channel with a named picture (roles.cjs, CHANNELS[...].picture) shows that free Commons photograph,
//   which fits the channel and was looked at: no face, logo, insignia, readable text, or game or animation graphics. That
//   is every PeerTube channel, the Wikimedia Foundation, and ESA and Kennedy Space Center, whose Wikidata photographs show
//   a logo and an insignia. Another organisation shows the photograph Wikidata gives for it (P18, a free file on Commons);
//   the pseudonymous channel of the run's events shows a free Commons photograph found by its phrase (PSEUDONYMS.picture);
//   a channel with none of these would show a frame of its own earliest video, under that video's licence.
// - p/<name>.jpg: commenters keep the photographs collected for them earlier (pets, landscapes and objects, never a face,
//   each from Commons with its own credit); people added with the real catalogue get one found by a phrase below.
// The smoke fixtures' fictional videos and channels have no pictures (the page shows placeholders for them).
// Downloads are cached outside the repository (PICTURE_CACHE, default <tmp>/kitewatch-pictures); only the resized JPEGs
// are committed. Wikimedia gets at most one request a second, each PeerTube instance at most one a
// second, with the User-Agent contact from KITEWATCH_CONTACT. A rerun on a filled cache needs no network.
// Usage: PICTURE_CACHE=<dir> KITEWATCH_CONTACT=<url> node dev/collect-pictures.cjs [--offline]
//        (from apps/kitewatch; macOS `sips` resizes and crops)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const CACHE = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'kitewatch-pictures');
const {PSEUDONYMS, CHANNELS: SETTINGS} = require('./dataset/roles.cjs');
const UA = 'Kitewatch-import/1.0 (+' + (process.env.KITEWATCH_CONTACT || 'offline') + ')';
const COLLECTED = '2026-12-14';
// A video picture read from the network after the collection date (a frame picked in a later round) carries the day it
// was read: the UTC date of its cached source file, when that is later than COLLECTED.
const readOn = file => { const day = fs.statSync(file).mtime.toISOString().slice(0, 10); return day > COLLECTED ? day : COLLECTED; };
const VW = Number(process.env.KW_VW || 480), VH = Math.round(VW * 9 / 16), VQ = Number(process.env.KW_VQ || 45), SQ = 192;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const slug = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
fs.mkdirSync(path.join(CACHE, 'raw'), {recursive: true});

// ---------- records ----------
const real = new Map(read('data/real/videos.json').videos.map(v => [v.video_id, v]));
const realChannels = new Map(read('data/real/channels.json').channels.map(c => [c.channel_id, c]));
const videos = new Map(), channels = new Map(), people = new Set();
for (const file of ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json']) {
  const seed = read(file);
  for (const c of seed.channels) channels.set(c.channel_id, c);
  for (const v of seed.videos) videos.set(v.video_id, v);
  for (const cm of seed.comments) if (!cm.author_is_creator && cm.author_name) people.add(cm.author_name);
}
for (const e of read('data/evaluation/events.json')) if (e.operation === 'video.publish') videos.set(e.payload.video_id, e.payload);
for (const file of ['data/evaluation/binding.json', 'data/evaluation/joss/binding.json']) for (const p of read(file).people) people.add(p.name);
const previous = fs.existsSync(path.join(out, 'credits.json')) ? read('gui/public/img/credits.json').pictures : {};
const FRAMES = read('dev/dataset/frame-picks.json');

// ---------- cached downloads ----------
const lastAt = new Map();
const hostKey = host => /wiki(media|data)\.org$/.test(host) ? 'wikimedia' : host;
async function download(url) {
  const file = path.join(CACHE, 'raw', crypto.createHash('sha1').update(url).digest('hex').slice(0, 20) + '.img');
  if (fs.existsSync(file)) return fs.statSync(file).size ? file : null;
  if (process.argv.includes('--offline')) return null;
  const key = hostKey(new URL(url).host);
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = 1100 - (Date.now() - (lastAt.get(key) || 0)); if (wait > 0) await sleep(wait); lastAt.set(key, Date.now());
    try {
      const res = await fetch(url, {headers: {'User-Agent': UA}});
      if (res.status === 429 || res.status >= 500) {await sleep(4000 * (attempt + 1)); continue;}
      if (!res.ok) {fs.writeFileSync(file, ''); return null;}
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer())); return file;
    } catch {await sleep(3000 * (attempt + 1));}
  }
  return null;
}
async function api(host, params) {
  const url = `https://${host}/w/api.php?` + new URLSearchParams({format: 'json', formatversion: '2', ...params});
  const file = await download(url);
  return file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

// ---------- the frame rule ----------
function stats(file) {
  const tmp = path.join(os.tmpdir(), 'kw-frame-' + process.pid + '.bmp');
  execFileSync('sips', ['-s', 'format', 'bmp', '-Z', '48', file, '--out', tmp], {stdio: 'ignore'});
  const b = fs.readFileSync(tmp), off = b.readUInt32LE(10), w = b.readInt32LE(18), h = Math.abs(b.readInt32LE(22)), bytes = b.readUInt16LE(28) / 8, row = Math.ceil(w * bytes / 4) * 4;
  let n = 0, sum = 0, sum2 = 0;
  const bins = new Map();   // colours in 8 levels a channel: the share of the commonest is the plain background of a card
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = off + y * row + x * bytes, l = 0.0722 * b[i] + 0.7152 * b[i + 1] + 0.2126 * b[i + 2]; sum += l; sum2 += l * l; n++;
    const k = (b[i] >> 5) * 64 + (b[i + 1] >> 5) * 8 + (b[i + 2] >> 5); bins.set(k, (bins.get(k) || 0) + 1);
  }
  const mean = sum / n; return {mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)), plain: Math.max(...bins.values()) / n};
}
// The frame rule: skip a nearly black frame, a nearly flat one, and a plain card (a title, name or logo on one colour).
const usable = file => {try {const s = stats(file); return s.mean >= 12 && s.std >= 6 && s.plain < 0.95;} catch {return false;}};
// When no picture tried passes the frame rule, the video still shows its own picture, dark as it is, as YouTube shows a
// dark thumbnail: the first one tried that is not black (mean brightness 3 or more and pixel standard deviation 5 or more).
// Each picture this let in was looked at: none is a title card, logo or text slide. A video whose every picture is black
// is left out of the catalogue instead (dev/screen-frames.py, DROP).
const notBlack = file => {try {const s = stats(file); return s.mean >= 3 && s.std >= 5;} catch {return false;}};
const dims = file => {const o = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString(); return [+/pixelWidth: (\d+)/.exec(o)[1], +/pixelHeight: (\d+)/.exec(o)[1]];};
// Resize to cover w x h, then crop the middle.
function resize(src, dest, w, h, quality) {
  const [sw, sh] = dims(src), k = Math.max(w / sw, h / sh), rw = Math.ceil(sw * k), rh = Math.ceil(sh * k);
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), '-z', String(rh), String(rw), '-c', String(h), String(w), src, '--out', dest], {stdio: 'ignore'});
}

// ---------- video frames ----------
const seekUrl = (thumb, t) => thumb.replace(/^https:\/\/thumb\.wikimedia\.org/, 'https://upload.wikimedia.org').replace(/\?.*$/, '').replace(/\/960px-/, `/960px-seek%3D${t}-`);
async function frameFor(id) {
  const r = real.get(id);
  if (!r?.source.thumbnail) return {none: 'no picture recorded for the video'};
  if (FRAMES.dropped[id]) throw Error(id + ' is left out of the catalogue (frame-picks.json) but is in a dataset');
  const pick = FRAMES.picks[id];
  if (pick) {
    // The frame dev/screen-frames.py picked, in place of an own picture that is mostly text.
    const file = path.join(CACHE, 'frames', `${id}-${Math.round(pick.at * 100)}.jpg`);
    return fs.existsSync(file) && usable(file) ? {file, pick: pick.at, at: Math.max(1, Math.floor(r.duration_s * pick.at))} : {none: 'the picked frame is missing from the cache (dev/grab-frames.cjs) or fails the frame rule'};
  }
  const tries = r.source.kind === 'commons' ? [[r.source.thumbnail.replace(/\?.*$/, ''), null], ...[1 / 3, 2 / 3, 1 / 2, 1 / 6, 5 / 6].map(f => Math.max(1, Math.floor(r.duration_s * f))).map(t => [seekUrl(r.source.thumbnail, t), t])]
    : [[r.source.thumbnail, null]];
  const got = [];
  for (const [url, at] of tries) {const f = await download(url); if (f) got.push({file: f, url, at}); if (f && usable(f)) return {file: f, url, at};}
  const dark = got.find(g => notBlack(g.file));
  if (dark) return {...dark, dark: true};
  return {none: got.length ? 'every frame tried is black' : 'no frame could be downloaded'};
}

async function main() {
  for (const dir of ['v', 'c', 'p']) fs.mkdirSync(path.join(out, dir), {recursive: true});
  const credits = {}, index = {schema: 'kitewatch.pictures.v2', videos: [], chapters: {}, channels: [], people: {}}, noFrame = [];
  // Video frames, by host so each instance keeps its own pace (Commons first, in one stream).
  const ids = [...videos.keys()].sort();
  const byHost = new Map();
  for (const id of ids) {const h = real.get(id)?.source.kind === 'commons' ? 'commons' : real.get(id)?.source.host ?? 'none'; if (!byHost.has(h)) byHost.set(h, []); byHost.get(h).push(id);}
  const frames = new Map();
  let done = 0;
  await Promise.all([...byHost.values()].map(async list => {for (const id of list) {frames.set(id, await frameFor(id)); if (++done % 100 === 0) console.log(done + '/' + ids.length + ' frames');}}));
  const keep = new Set();
  for (const id of ids) {
    const f = frames.get(id), r = real.get(id), v = videos.get(id);
    if (f.none) {noFrame.push({video_id: id, reason: f.none}); continue;}
    const key = 'v/' + id + '.jpg';
    resize(f.file, path.join(out, key), VW, VH, VQ); keep.add(key);
    credits[key] = {title: r.title, source_url: r.source.url, author: r.source.author || 'Unknown', license: r.source.licence, license_url: r.source.licence_url,
      collected: readOn(f.file), from: r.source.kind === 'commons' ? 'Wikimedia Commons' : 'PeerTube (' + r.source.host + ')',
      kind: (f.pick ? `frame of the video at ${Math.round(f.pick * 100)}% (${f.at} s), in place of its ${r.source.kind === 'commons' ? 'poster frame' : 'creator\'s thumbnail'}, which is mostly text`
        : r.source.kind === 'commons' ? (f.at ? `frame of the video at ${f.at} s` : 'frame of the video (poster frame)') : 'the creator\'s thumbnail of the video')
        + (PSEUDONYMS[v.channel_id] ? `; the video is shown on the pseudonymous channel ${PSEUDONYMS[v.channel_id].name}` : '')};
    index.videos.push(id); if (v.chapters?.length) index.chapters[id] = v.chapters.length;
  }
  // Channel pictures.
  const orgs = [...channels.keys()].filter(id => realChannels.get(id)?.source.kind === 'wikidata');
  const wd = await api('www.wikidata.org', {action: 'wbgetentities', props: 'claims', ids: orgs.map(id => realChannels.get(id).source.id).join('|')});
  const p18 = new Map(orgs.map(id => [id, wd?.entities?.[realChannels.get(id).source.id]?.claims?.P18?.find(s => s.rank !== 'deprecated')?.mainsnak?.datavalue?.value]).filter(([, f]) => f));
  const info = p18.size ? await api('commons.wikimedia.org', {action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '512',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', titles: [...p18.values()].map(f => 'File:' + f).join('|')}) : null;
  const pages = new Map((info?.query?.pages || []).map(p => [p.title.replace(/^File:/, '').replace(/_/g, ' '), p]));
  const strip = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const missing = [];
  // A free Commons photograph for a phrase: the first search hit that is a JPEG under CC0, public domain, CC BY or CC BY-SA
  // (never NC or ND), with an author, whose title names no person, face or logo, and not used already.
  async function byPhrase(key, phrase, kind) {
    const s = await api('commons.wikimedia.org', {action: 'query', generator: 'search', gsrnamespace: '6', gsrsearch: 'filetype:bitmap ' + phrase, gsrlimit: '20', prop: 'imageinfo',
      iiprop: 'url|extmetadata', iiurlwidth: '512', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl'});
    const used = new Set(Object.values(credits).map(c => c.source_url));
    const pick = (s?.query?.pages || []).sort((a, b) => a.index - b.index).find(p => {
      const ii = p.imageinfo?.[0], m = ii?.extmetadata || {}, lic = strip(m.LicenseShortName?.value), who = strip(m.Artist?.value);
      return ii?.thumburl && /^(cc0|public domain|cc by(-sa)? \d)/i.test(lic) && !/\b(nc|nd)\b/i.test(lic) && who && !/unknown/i.test(who)
        && !/\b(person|people|man|woman|boy|girl|portrait|face|logo)\b/i.test(p.title) && /\.jpe?g$/i.test(p.title) && !used.has(ii.descriptionshorturl);
    });
    const ii = pick?.imageinfo?.[0], f = ii && await download(ii.thumburl);
    if (!f) return false;
    resize(f, path.join(out, key), SQ, SQ, 60);
    const m = ii.extmetadata;
    credits[key] = {title: pick.title.replace(/^File:/, ''), source_url: ii.descriptionshorturl, author: strip(m.Artist?.value), license: strip(m.LicenseShortName?.value),
      license_url: strip(m.LicenseUrl?.value) || null, collected: COLLECTED, from: 'Wikimedia Commons', kind};
    return true;
  }
  for (const id of [...channels.keys()].sort()) {
    const key = 'c/' + id + '.jpg', c = realChannels.get(id);
    if (SETTINGS[id]?.picture) {
      // A named Commons photograph (its licence checked like any other), in place of a frame or a Wikidata photograph that
      // shows a face, a logo or readable text (CHANNELS[...].picture.instead says which).
      const pic = SETTINGS[id].picture;
      const q = await api('commons.wikimedia.org', {action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '512', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
        titles: 'File:' + pic.file});
      const pg = q?.query?.pages?.[0], ii = pg?.imageinfo?.[0], m = ii?.extmetadata || {}, lic = strip(m.LicenseShortName?.value);
      const f = ii?.thumburl && /^(cc0|public domain|cc by(-sa)? \d)/i.test(lic) && !/\b(nc|nd)\b/i.test(lic) && await download(ii.thumburl);
      if (!f) {missing.push(key + ' (named picture)'); continue;}
      resize(f, path.join(out, key), SQ, SQ, 60);
      credits[key] = {title: pic.file, source_url: ii.descriptionshorturl || ii.descriptionurl, author: strip(m.Artist?.value) || 'Unknown', license: lic,
        license_url: strip(m.LicenseUrl?.value) || null, collected: COLLECTED, from: 'Wikimedia Commons',
        kind: 'photograph of ' + pic.what + ', in place of ' + pic.instead};
    } else if (c?.source.kind === 'wikidata' && p18.has(id)) {
      const p = pages.get((p18.get(id) || '').replace(/_/g, ' ')), ii = p?.imageinfo?.[0], m = ii?.extmetadata || {};
      const f = ii?.thumburl && await download(ii.thumburl);
      if (!f) {missing.push(key); continue;}
      resize(f, path.join(out, key), SQ, SQ, 60);
      credits[key] = {title: p.title.replace(/^File:/, ''), source_url: ii.descriptionshorturl || ii.descriptionurl, author: strip(m.Artist?.value) || 'Unknown',
        license: strip(m.LicenseShortName?.value), license_url: strip(m.LicenseUrl?.value) || null, collected: COLLECTED, from: 'Wikimedia Commons',
        kind: 'photograph Wikidata gives for ' + c.name + ' (P18)'};
    } else if (PSEUDONYMS[id]) {
      // The pseudonymous channel: a free photograph found by its phrase.
      if (!await byPhrase(key, PSEUDONYMS[id].picture, 'photograph (' + PSEUDONYMS[id].picture + ') for the pseudonymous channel ' + PSEUDONYMS[id].name)) {missing.push(key); continue;}
    } else {
      // A creator's channel, or an organisation whose Wikidata item names no photograph: a frame of its earliest video.
      const first = ids.filter(v => videos.get(v).channel_id === id && !frames.get(v).none).sort((a, b) => Date.parse(videos.get(a).published_at) - Date.parse(videos.get(b).published_at))[0];
      if (!first) {missing.push(key); continue;}
      resize(frames.get(first).file, path.join(out, key), SQ, SQ, 60);
      const r = real.get(first);
      credits[key] = {title: r.title, source_url: r.source.url, author: r.source.author || 'Unknown', license: r.source.licence, license_url: r.source.licence_url,
        collected: COLLECTED, from: r.source.kind === 'commons' ? 'Wikimedia Commons' : 'PeerTube (' + r.source.host + ')',
        kind: 'frame of the channel\'s own video' + (c?.source.kind === 'wikidata' ? ' (Wikidata names no photograph of the organisation)' : '')};
    }
    keep.add(key); index.channels.push(id);
  }
  // Commenter pictures: kept from the earlier collection, and found by phrase for the people added since.
  for (const name of [...people].sort()) {
    const key = 'p/' + slug(name) + '.jpg';
    if (previous[key] && fs.existsSync(path.join(out, key))) {credits[key] = previous[key]; keep.add(key); index.people[name] = slug(name); continue;}
    const phrase = PEOPLE_PHRASES[name];
    if (!phrase) {missing.push(key + ' (no phrase)'); continue;}
    if (await byPhrase(key, phrase, 'photograph (' + phrase + ')')) {keep.add(key); index.people[name] = slug(name);} else missing.push(key);
  }
  // Remove what is no longer used.
  for (const dir of ['v', 'c', 'p']) for (const f of fs.readdirSync(path.join(out, dir))) if (!keep.has(dir + '/' + f)) fs.rmSync(path.join(out, dir, f));
  fs.writeFileSync(path.join(out, 'credits.json'), JSON.stringify({schema: 'kitewatch.credits.v2',
    note: 'Each video picture is a picture of that video (a Wikimedia Commons file\'s own frame, the creator\'s own thumbnail on PeerTube, or, where that is mostly text, a frame of the video at 20%, 40% or 60%), under the video\'s licence, resized and cropped to 16:9; each channel picture is the photograph Wikidata gives for the organisation or a named photograph from Wikimedia Commons that shows no face, logo or readable text (for the pseudonymous channel Fennel Ridge Skywatch, and for each channel whose own frame or Wikidata photograph shows a face, a logo, text or game or animation graphics); each commenter picture is a photograph from Wikimedia Commons. Every file names its source, author and licence; no source is under a non-commercial (NC) or no-derivatives (ND) licence.',
    frame_rule: FRAMES.rule + ' Then: a frame that is nearly black (mean brightness under 12 of 255), nearly flat (pixel standard deviation under 6) or a plain card (95% or more of its pixels in one colour) is skipped; for a Commons file the frames at one third, two thirds, one half, one sixth and five sixths of the video are tried in turn. When none passes, the video shows the first picture tried that is dark but not black (mean brightness 3 or more, standard deviation 5 or more), as YouTube shows a dark thumbnail; each such picture was looked at, and none is a title card, logo or text slide. A video whose every picture is black is left out of the catalogue.',
    no_picture: noFrame, pictures: credits}, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  const bytes = [...keep].reduce((n, k) => n + fs.statSync(path.join(out, k)).size, 0);
  console.log(JSON.stringify({pictures: keep.size, videos: index.videos.length, channels: index.channels.length, people: Object.keys(index.people).length, no_picture: noFrame.length, bytes,
    no_picture_reasons: noFrame.reduce((m, x) => ({...m, [x.reason]: (m[x.reason] || 0) + 1}), {})}));
  if (missing.length) {console.error('No picture for: ' + missing.join(', ')); process.exitCode = 1;}
}
// Phrases for the commenters added with the real catalogue (an object or place that fits each, never a face).
const PEOPLE_PHRASES = {
  'Desmond Ogilvie': 'planetarium projector', 'Petra Novotná': 'antique abacus', 'Mina Castellanos': 'museum fossil skeleton hall',
  'Tomás Ibarra': 'model rocket launch pad', 'Freya Lindqvist': 'amateur radio antenna tower', 'Ben Okafor': 'refracting telescope on a tripod',
  'Henrik Solberg': 'fjord ferry harbour',
};
main().catch(e => {console.error(e); process.exit(1);});
