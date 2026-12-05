#!/usr/bin/env node
'use strict';
// A smaller seed for a task's own dates (approval review R5): the evaluation dataset holding only the history from a
// given date onward, with every reference intact. Usage, from the package directory:
//   node dev/slice-seed.cjs --from 2026-01-01 [--account joss] [--out seed-2026.json]
// Without --out the seed is written to standard output. The result loads with env.load_seed like the full dataset, with
// the same binding and policies; give the bundle's expected_counts.records as the "records" figure this script prints.
//
// What a slice keeps:
// - the account's current state, carried in whatever its date: account settings, devices, channels, subscriptions,
//   feedback, playlists with all their items, and the supervised accounts' settings;
// - owner and child history rows and notices dated on or after the date;
// - comment threads with any comment on or after the date (the whole thread, so replies keep their parent);
// - videos published on or after the date, and older videos the kept records still name.
// Caveat: personalized notices in the first 30 days after the date were decided with rows from before it, which the slice
// leaves out; reads are unaffected.
const fs = require('node:fs'), path = require('node:path');

function slice(seed, from, timeZone = seed.account.time_zone) {
  const start = Date.parse(from + 'T00:00:00Z'), fmt = new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'});
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !Number.isFinite(start)) throw Error('--from needs a date like 2026-01-01');
  const kept = iso => fmt.format(new Date(Date.parse(iso))) >= from;
  const history = seed.history.filter(r => kept(r.watched_at)), notices = seed.notices.filter(n => kept(n.created_at));
  const supervised = seed.supervised.map(s => ({...s, rows: s.rows.filter(r => kept(r.watched_at))}));
  const threads = new Set(seed.comments.filter(c => kept(c.posted_at)).map(c => c.parent_id ?? c.comment_id));
  for (const n of notices) if (n.comment_id) {const c = seed.comments.find(x => x.comment_id === n.comment_id); threads.add(c.parent_id ?? c.comment_id);}
  const comments = seed.comments.filter(c => threads.has(c.parent_id ?? c.comment_id));
  const named = new Set([...history, ...supervised.flatMap(s => s.rows), ...notices, ...comments].map(x => x.video_id)
    .concat(seed.playlists.flatMap(p => p.items.map(i => i.video_id)), seed.feedback.map(f => f.video_id).filter(Boolean)));
  const videos = seed.videos.filter(v => kept(v.published_at) || named.has(v.video_id));
  return {...seed, videos, history, notices, supervised, comments, activity: []};
}

if (require.main === module) {
  const arg = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined;
  const pkg = path.resolve(__dirname, '..'), account = arg('--account') ?? 'ines', from = arg('--from');
  const file = path.join(pkg, 'data/evaluation', account === 'joss' ? 'joss' : '', 'seed.json');
  const out = slice(JSON.parse(fs.readFileSync(file, 'utf8')), from), text = JSON.stringify(out) + '\n';
  const records = require('../plugin.cjs').records(out).length;
  if (arg('--out')) {fs.writeFileSync(arg('--out'), text); process.stderr.write(`wrote ${arg('--out')}: ${Buffer.byteLength(text)} bytes, ${records} records\n`);}
  else process.stdout.write(text);
}

module.exports = {slice};
