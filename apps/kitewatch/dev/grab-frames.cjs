#!/usr/bin/env node
'use strict';
// Maintainer script (not run by tests or the verifier). Grabs the frames at 20%, 40% and 60% of a video, for the videos
// whose own picture is a title, logo or warning card (dev/screen-frames.py measures the text on every picture and
// dev/dataset/frame-picks.json records which frame each such video shows). The frames go to the picture cache
// (PICTURE_CACHE/frames/<video>-<20|40|60>.jpg), never into the repository; dev/collect-pictures.cjs resizes the picked one.
// - A Wikimedia Commons file: Commons' own frame at that second (the same thumbnail service as the poster frame).
// - A PeerTube video: one frame read by ffmpeg from the instance's smallest rendition of at least 360 lines (or its largest
//   below that), through a relay on 127.0.0.1 that sends each request on with the Kitewatch User-Agent, at most one request
//   a second to each host, after reading that host's robots.txt (the groups for our agent, for AI crawlers and for *).
//   ffmpeg asks only for the byte ranges it needs, so a frame costs a few requests and a few megabytes, not the video.
// The PeerTube video details come from the importer's cache (KITEWATCH_RAW); the network is needed only for new frames.
// Usage, from apps/kitewatch (FFMPEG names an ffmpeg binary; the relay listens on RELAY_PORT, default 8897):
//   KITEWATCH_RAW=<dir> PICTURE_CACHE=<dir> KITEWATCH_CONTACT=<url> FFMPEG=<path> node dev/grab-frames.cjs [--ids <file.json>]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const {Readable} = require('node:stream'), {spawn} = require('node:child_process');

const pkg = path.resolve(__dirname, '..');
const RAW = process.env.KITEWATCH_RAW || path.join(os.tmpdir(), 'kitewatch-raw');
const CACHE = process.env.PICTURE_CACHE || path.join(os.tmpdir(), 'kitewatch-pictures');
const CONTACT = process.env.KITEWATCH_CONTACT;
if (!CONTACT) throw Error('Set KITEWATCH_CONTACT (a URL, never an email address).');
const UA = 'Kitewatch-import/1.0 (+' + CONTACT + ')';
const FFMPEG = process.env.FFMPEG || 'ffmpeg', PORT = Number(process.env.RELAY_PORT || 8897);
const FRACTIONS = [0.2, 0.4, 0.6];
const EXCLUDED_HOSTS = new Set(['makertube.net']);
// robots.txt groups that apply: our own agent, AI crawlers and *.
const AGENTS = /kitewatch|gptbot|chatgpt|ccbot|claude|anthropic|google-extended|perplexity|bytespider|cohere|meta-externalagent|applebot-extended|amazonbot/;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = path.join(CACHE, 'frames');
fs.mkdirSync(out, {recursive: true});
const log = fs.createWriteStream(path.join(out, 'requests.log'), {flags: 'a'});

// ---------- one request a second to each host ----------
const next = new Map();
const hostKey = host => /(^|\.)wiki(media|data|pedia)\.org$/.test(host) ? 'wikimedia' : host;
async function slot(host) {
  const key = hostKey(host), at = Math.max(Date.now(), next.get(key) || 0);
  next.set(key, at + 1100);
  if (at > Date.now()) await sleep(at - Date.now());
}
const robots = new Map();
async function allowed(url) {
  const u = new URL(url);
  if (EXCLUDED_HOSTS.has(u.host)) return false;
  if (hostKey(u.host) === 'wikimedia') return true;      // Commons' thumbnail service, under the API etiquette
  if (!robots.has(u.host)) robots.set(u.host, (async () => {
    // The importer's cached robots.txt when there is one; otherwise read it now.
    const cached = path.join(RAW, u.host, crypto.createHash('sha1').update(u.origin + '/robots.txt').digest('hex').slice(0, 20) + '.json');
    let status, body;
    if (fs.existsSync(cached)) ({status, body} = JSON.parse(fs.readFileSync(cached, 'utf8')));
    else {await slot(u.host); const r = await fetch(u.origin + '/robots.txt', {headers: {'User-Agent': UA}}); status = r.status; body = await r.text(); log.write(JSON.stringify({at: new Date().toISOString(), url: u.origin + '/robots.txt', status}) + '\n');}
    const rules = []; let agents = [], fresh = false;
    for (const raw of String(status === 200 ? body : '').split('\n')) {
      const line = raw.replace(/#.*/, '').trim(), m = /^(user-agent|disallow|allow)\s*:\s*(.*)$/i.exec(line);
      if (!m) continue;
      if (/user-agent/i.test(m[1])) {if (fresh) {agents = []; fresh = false;} agents.push(m[2].toLowerCase());}
      else {fresh = true; if (agents.some(a => a === '*' || AGENTS.test(a))) rules.push([m[1].toLowerCase(), m[2]]);}
    }
    return rules;
  })());
  const rules = await robots.get(u.host), p = u.pathname + u.search;
  const hit = rules.filter(([, prefix]) => prefix && p.startsWith(prefix)).sort((a, b) => b[1].length - a[1].length)[0];
  return !hit || hit[0] === 'allow';
}

// ---------- the relay ffmpeg reads through: http://127.0.0.1:8897/<host>/<path> ----------
const relay = http.createServer(async (req, res) => {
  const url = 'https://' + req.url.slice(1);
  const ctrl = new AbortController(); res.on('close', () => ctrl.abort());
  try {
    if (!(await allowed(url))) {res.writeHead(403).end(); log.write(JSON.stringify({at: new Date().toISOString(), url, status: 'robots'}) + '\n'); return;}
    await slot(new URL(url).host);
    const headers = {'User-Agent': UA}; if (req.headers.range) headers.Range = req.headers.range;
    const up = await fetch(url, {headers, signal: ctrl.signal});
    log.write(JSON.stringify({at: new Date().toISOString(), url, range: req.headers.range || null, status: up.status}) + '\n');
    const pass = {}; for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) if (up.headers.get(h)) pass[h] = up.headers.get(h);
    res.writeHead(up.status, pass);
    if (req.method === 'HEAD' || !up.body) {res.end(); return;}
    Readable.fromWeb(up.body).on('error', () => res.destroy()).pipe(res);
  } catch {res.destroy();}
});

function ffmpeg(args) {
  return new Promise(resolve => {
    const p = spawn(FFMPEG, ['-nostdin', '-loglevel', 'error', ...args], {stdio: ['ignore', 'ignore', 'pipe']});
    let err = ''; p.stderr.on('data', d => {err += d;});
    const t = setTimeout(() => p.kill('SIGKILL'), 180000);
    p.on('close', code => {clearTimeout(t); resolve({code, err: err.slice(-300)});});
  });
}
const viaRelay = url => `http://127.0.0.1:${PORT}/` + url.replace(/^https:\/\//, '');
// The rendition a frame is read from: the smallest of at least 360 lines, else the largest; HLS through its own playlist.
function rendition(detail) {
  const web = (detail.files || []).filter(f => f.resolution?.id > 0).map(f => ({lines: f.resolution.id, url: f.fileUrl}));
  const hls = (detail.streamingPlaylists || []).flatMap(p => (p.files || []).filter(f => f.resolution?.id > 0)
    .map(f => ({lines: f.resolution.id, url: f.fileUrl.replace(/-fragmented\.mp4$/, '.m3u8')})));
  const all = [...web, ...hls].sort((a, b) => a.lines - b.lines);
  return all.find(r => r.lines >= 360) || all[all.length - 1];
}
const seekUrl = (thumb, t) => thumb.replace(/^https:\/\/thumb\.wikimedia\.org/, 'https://upload.wikimedia.org').replace(/\?.*$/, '').replace(/\/960px-/, `/960px-seek%3D${t}-`);

async function grab(r) {
  const results = [];
  for (const f of FRACTIONS) {
    const file = path.join(out, `${r.video_id}-${Math.round(f * 100)}.jpg`);
    if (fs.existsSync(file)) {results.push(fs.statSync(file).size ? 'cached' : 'none'); continue;}
    const t = Math.max(1, Math.floor(r.duration_s * f));
    if (r.source.kind === 'commons') {
      const url = seekUrl(r.source.thumbnail, t);
      await slot('upload.wikimedia.org');
      let res; try {res = await fetch(url, {headers: {'User-Agent': UA}});} catch {res = null;}
      log.write(JSON.stringify({at: new Date().toISOString(), url, status: res?.status ?? 0}) + '\n');
      if (res?.ok) {fs.writeFileSync(file, Buffer.from(await res.arrayBuffer())); results.push('ok');}
      else if (res && res.status < 500 && res.status !== 429) {fs.writeFileSync(file, ''); results.push('none');}
      else results.push('retry later');
    } else {
      const raw = path.join(RAW, r.source.host, crypto.createHash('sha1').update(`https://${r.source.host}/api/v1/videos/${r.source.uuid}`).digest('hex').slice(0, 20) + '.json');
      const detail = fs.existsSync(raw) && JSON.parse(fs.readFileSync(raw, 'utf8')).body;
      const rend = detail && rendition(detail);
      if (!rend) {fs.writeFileSync(file, ''); results.push('none'); continue;}
      const tmp = file + '.part.jpg';
      const run = await ffmpeg(['-ss', String(t), '-i', viaRelay(rend.url), '-frames:v', '1', '-q:v', '2', '-y', tmp]);
      if (run.code === 0 && fs.existsSync(tmp) && fs.statSync(tmp).size) {fs.renameSync(tmp, file); results.push('ok');}
      else {fs.rmSync(tmp, {force: true}); results.push('failed: ' + run.err.trim().split('\n').pop());}
    }
  }
  return results;
}

async function main() {
  const real = new Map(read('data/real/videos.json').videos.map(v => [v.video_id, v]));
  let ids;
  const at = process.argv.indexOf('--ids');
  if (at > 0) ids = JSON.parse(fs.readFileSync(process.argv[at + 1], 'utf8'));
  else {
    const set = new Set();
    for (const file of ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json']) for (const v of read(file).videos) set.add(v.video_id);
    for (const e of read('data/evaluation/events.json')) if (e.operation === 'video.publish') set.add(e.payload.video_id);
    ids = [...set];
  }
  ids = ids.filter(id => real.has(id)).sort();
  await new Promise(r => relay.listen(PORT, '127.0.0.1', r));
  // One worker per host, so each keeps its own pace.
  const byHost = new Map();
  for (const id of ids) {const r = real.get(id), h = r.source.kind === 'commons' ? 'commons' : r.source.host; if (!byHost.has(h)) byHost.set(h, []); byHost.get(h).push(r);}
  const report = {}; let done = 0;
  await Promise.all([...byHost.values()].map(async list => {
    for (const r of list) {report[r.video_id] = await grab(r); if (++done % 25 === 0) console.log(done + '/' + ids.length);}
  }));
  relay.close();
  const bad = Object.entries(report).filter(([, x]) => x.some(s => !/^(ok|cached)$/.test(s)));
  console.log(JSON.stringify({videos: ids.length, with_a_missing_frame: bad.length}));
  for (const [id, x] of bad) console.log(id, x.join(' | '));
}
main().catch(e => {console.error(e); process.exit(1);});
