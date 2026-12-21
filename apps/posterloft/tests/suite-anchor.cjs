'use strict';
// The two anchors: the pinned program reference, a transcription of facts with where and when each
// page was read, and the offset tables of the six zones from the IANA Time Zone Database.
// These tests keep the records well formed. They do not fetch anything. How the evaluation data
// uses them is checked in suite-evaluation.cjs.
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
  // Nothing but the two records and their description sits in the folder.
  assert.deepEqual(fs.readdirSync(dir).sort(), ['README.md', 'reference-program.json', 'time-zones.json']);
});

test('the time-zone record names its release and holds, for six zones, a whole table of offsets in order', () => {
  const zones = JSON.parse(fs.readFileSync(path.join(dir, 'time-zones.json'), 'utf8'));
  assert.equal(zones.schema, 'posterloft.anchor.time-zones.v1');
  assert.deepEqual([zones.source.id, zones.source.license], ['iana-tzdb', 'Public domain']);
  assert.match(zones.source.release, /^20\d\d[a-z]$/);
  assert.match(zones.source.uri, /^https:\/\/www\.iana\.org\//);
  assert.match(zones.source.retrieved_at, /^2026-12-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.ok(zones.source.read_with.length > 20);
  // The period reaches past both ends of the evaluation window.
  assert.ok(Date.parse(zones.period.from) < Date.parse('2024-11-01T00:00:00Z') && Date.parse(zones.period.to) > Date.parse('2027-02-01T00:00:00Z'));
  assert.equal(zones.zones.length, 6);
  assert.equal(new Set(zones.zones.map(z => z.iana)).size, 6);
  assert.equal(new Set(zones.zones.map(z => z.edition_id)).size, 6);
  for (const zone of zones.zones) {
    assert.match(zone.iana, /^[A-Z][A-Za-z_]+\/[A-Z][A-Za-z_]+$/);
    assert.equal(zone.offsets[0].from, zones.period.from, zone.iana);
    const starts = zone.offsets.map(o => Date.parse(o.from));
    assert.ok(starts.every((t, i) => !Number.isNaN(t) && (i === 0 || t > starts[i - 1])), zone.iana);
    assert.ok(starts.at(-1) < Date.parse(zones.period.to), zone.iana);
    for (const [i, row] of zone.offsets.entries()) {
      assert.match(row.offset, /^[+-](0\d|1[0-4]):(00|30|45)$/, zone.iana);
      assert.ok(row.abbreviation.length > 0, zone.iana);
      // A new row is a new offset: two rows in a row never carry the same one.
      if (i > 0) assert.notEqual(row.offset, zone.offsets[i - 1].offset, zone.iana);
    }
  }
});
