#!/usr/bin/env node
'use strict';
// Writes Kitewatch's pictures into gui/public/img/ (the page's public folder, served at /img/): a thumbnail for every video (v/<video>.svg), a frame for every chapter
// (k/<video>-<n>.svg, n from 1), a picture for every channel (c/<channel>.svg) and for every person who comments or
// owns an account (p/<name>.svg), and index.json, which tells the page which pictures exist so that a record without
// one (a video added by a task's own seed) shows a placeholder instead of a failed request. The records come from
// every delivered seed (the evaluation datasets, the smoke fixture and the task data) and the example events.
// The pictures are original artwork made for Kitewatch (dev/pictures/), not copied from anywhere, under the App's
// MIT licence. They are SVG text from a seeded generator, so a re-run writes byte-identical files.
// Usage: node dev/build-pictures.cjs   (from apps/kitewatch)
const fs = require('node:fs'), path = require('node:path');
const C = require('./pictures/compose.cjs');

const pkg = path.resolve(__dirname, '..'), out = path.join(pkg, 'gui/public/img');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SEEDS = ['data/evaluation/seed.json', 'data/evaluation/joss/seed.json', 'fixtures/minimal.json', 'examples/task-data/seed.json'];
const BINDINGS = ['data/evaluation/binding.json', 'data/evaluation/joss/binding.json', 'fixtures/binding.json', 'examples/task-data/binding.json'];

const videos = new Map(), channels = new Map(), people = new Set();
for (const file of SEEDS) {
  const seed = read(file);
  for (const ch of seed.channels) if (!channels.has(ch.channel_id)) channels.set(ch.channel_id, ch);
  for (const v of seed.videos) if (!videos.has(v.video_id)) videos.set(v.video_id, v);
  for (const cm of seed.comments || []) if (!cm.author_is_creator && cm.author_name) people.add(cm.author_name);
}
for (const file of BINDINGS) for (const p of read(file).people) people.add(p.name);
// The example events publish a premiere and retitle a video with new chapters; a creator's reply uses the channel's picture.
const events = (x => x.events || x)(read('examples/events.json'));
for (const e of events) {
  const p = e.payload || {};
  if (p.video_id && p.channel_id && p.title && !videos.has(p.video_id)) videos.set(p.video_id, {chapters: [], ...p});
  if (p.patch?.chapters && videos.has(p.video_id)) {
    const v = videos.get(p.video_id), more = p.patch.chapters.slice(v.chapters?.length || 0);
    if (more.length) videos.set(p.video_id, {...v, chapters: [...(v.chapters || []), ...more]});
  }
  if (p.reply && !p.reply.author_is_creator && p.reply.author_name) people.add(p.reply.author_name);
}

// A person's file name: their name in lower case, letters and digits joined by hyphens.
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const files = new Map();
const add = (rel, text) => files.set(rel, text);
const byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const index = {schema: 'kitewatch.pictures.v1', videos: [], chapters: {}, channels: [], people: {}};
// Every video's (object, word) pair, so that no two thumbnails show the same object and word.
const shared = C.pairs([...videos.values()], channels);
for (const id of [...videos.keys()].sort(byId)) {
  const v = videos.get(id), ch = channels.get(v.channel_id);
  if (!ch) throw Error('Video ' + id + ' names an unknown channel ' + v.channel_id);
  add('v/' + id + '.svg', C.thumbnail(v, ch, shared));
  index.videos.push(id);
  if (v.chapters?.length) {
    v.chapters.forEach((_, i) => add('k/' + id + '-' + (i + 1) + '.svg', C.chapterFrame(v, ch, i)));
    index.chapters[id] = v.chapters.length;
  }
}
for (const id of [...channels.keys()].sort(byId)) { add('c/' + id + '.svg', C.channelPicture(channels.get(id))); index.channels.push(id); }
for (const name of [...people].sort(byId)) {
  const s = slug(name);
  if (Object.values(index.people).includes(s)) throw Error('Two people share the picture name ' + s);
  add('p/' + s + '.svg', C.personPicture(name));
  index.people[name] = s;
}

// Replace the folders' contents, so nothing stale is left.
for (const dir of ['v', 'k', 'c', 'p']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
for (const [rel, text] of files) { fs.mkdirSync(path.dirname(path.join(out, rel)), {recursive: true}); fs.writeFileSync(path.join(out, rel), text); }
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
const bytes = [...files.values()].reduce((s, t) => s + Buffer.byteLength(t), 0);
console.log('wrote ' + files.size + ' pictures (' + index.videos.length + ' thumbnails, ' + Object.values(index.chapters).reduce((a, b) => a + b, 0) + ' chapter frames, ' +
  index.channels.length + ' channels, ' + Object.keys(index.people).length + ' people), ' + bytes + ' bytes, and index.json');
