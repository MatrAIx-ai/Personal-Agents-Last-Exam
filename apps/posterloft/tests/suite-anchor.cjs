'use strict';
// The pinned program reference: a transcription of facts, with where and when each page was read.
// These tests keep the record well formed. They do not fetch anything.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '../data/evaluation/anchor');
const anchor = JSON.parse(fs.readFileSync(path.join(dir, 'reference-program.json'), 'utf8'));
const minutes = clock => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clock); assert.ok(m, clock); return Number(m[1]) * 60 + Number(m[2]); };

test('the program reference names each page it was read from, with the time of the read', () => {
  assert.equal(anchor.schema, 'posterloft.anchor.reference-program.v1');
  assert.deepEqual(anchor.sources.map(s => s.id), ['schedule', 'day', 'poster-instructions']);
  for (const source of anchor.sources) {
    assert.match(source.url, /^https:\/\/[^\s]+$/, source.id);
    assert.match(source.retrieved_at, /^2026-12-\d\dT\d\d:\d\d:\d\dZ$/, source.id);
    assert.equal(source.http_status, 200, source.id);
    assert.ok(source.used_for.length > 0, source.id);
  }
  for (const key of ['terms_of_use', 'privacy_policy', 'robots', 'for_review']) assert.ok(anchor.terms[key].length > 20, key);
});

test('the transcribed grid is whole: ascending days, every block on one of them, a poster or an oral block that ends after it starts', () => {
  assert.deepEqual([...anchor.days].sort(), anchor.days);
  assert.equal(new Set(anchor.days).size, anchor.days.length);
  for (const block of anchor.blocks) {
    assert.ok(anchor.days.includes(block.day), block.day);
    assert.ok(['poster', 'oral'].includes(block.kind), block.kind);
    assert.ok(minutes(block.start_local) < minutes(block.end_local), JSON.stringify(block));
    assert.ok(Number.isInteger(block.sessions_at_once) && block.sessions_at_once >= 1, JSON.stringify(block));
  }
  // Every day has two poster blocks that do not overlap, and oral sessions in between.
  for (const day of anchor.days) {
    const poster = anchor.blocks.filter(b => b.day === day && b.kind === 'poster');
    const oral = anchor.blocks.filter(b => b.day === day && b.kind === 'oral');
    assert.equal(poster.length, 2, day);
    assert.ok(minutes(poster[0].end_local) <= minutes(poster[1].start_local), day);
    assert.equal(oral.reduce((n, b) => n + b.sessions_at_once, 0), 2, day);
    for (const b of oral) assert.ok(minutes(b.start_local) >= minutes(poster[0].end_local) && minutes(b.end_local) <= minutes(poster[1].start_local), day);
  }
  const order = anchor.blocks.map(b => `${b.day} ${b.start_local}`);
  assert.deepEqual([...order].sort(), order, 'blocks are in time order');
});

test('the record holds facts only: labels, uploads and sizes, and a list of what was left out', () => {
  assert.equal(new Set(anchor.session_type_labels).size, anchor.session_type_labels.length);
  assert.ok(anchor.session_type_labels.includes('Oral Session') && anchor.session_type_labels.includes('Invited Talk'));
  assert.deepEqual(anchor.author_uploads.map(u => u.item), ['virtual poster', 'paper thumbnail', 'recorded video']);
  assert.deepEqual(anchor.printed_poster.main_conference, {width_cm: 140, height_cm: 90, orientation: 'landscape'});
  for (const left of ['titles', 'abstracts', 'images', 'page text']) assert.ok(anchor.not_stored.includes(left), left);
  // Nothing but the two files of the record sits in the folder.
  assert.deepEqual(fs.readdirSync(dir).sort(), ['README.md', 'reference-program.json']);
});
