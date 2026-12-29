'use strict';
// What the page needs to show the trash as the reference products do (ordered by deletion, with the
// days left) and to count expiry presets from the library's own time: items.search rows carry
// trashed_at, purge_at and days_left, and storage.summary carries as_of.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

test('items.search rows carry trashed_at, purge_at and days_left by the environment clock', () => {
  const f = fixture();
  const active = f.call('fernshelf.items.search', {}).rows[0];
  assert.deepEqual([active.trashed_at, active.purge_at, active.days_left], [null, null, null]);
  f.call('fernshelf.items.trash', {ids: ['it-m03']});
  let row = f.call('fernshelf.items.search', {state: 'trashed'}).rows.find(r => r.id === 'it-m03');
  assert.equal(row.trashed_at, f.data.items.find(i => i.id === 'it-m03').trashed_at);
  assert.equal(row.purge_at, '2026-12-20T09:00:00-08:00');
  assert.equal(row.days_left, 30);
  f.advance('2026-12-18T10:00:00-08:00');
  row = f.call('fernshelf.items.search', {state: 'trashed'}).rows.find(r => r.id === 'it-m03');
  assert.equal(row.days_left, 2, 'a part of a day left counts as a day');
  f.advance('2026-12-20T08:59:00-08:00');
  assert.equal(f.call('fernshelf.items.search', {state: 'trashed'}).rows.find(r => r.id === 'it-m03').days_left, 1);
});

test('storage.summary says the environment time it was computed for', () => {
  const f = fixture();
  assert.equal(f.call('fernshelf.storage.summary').storage.as_of, '2026-11-20T09:00:00-08:00');
  f.advance('2026-11-25T12:00:00-08:00');
  assert.equal(f.call('fernshelf.storage.summary').storage.as_of, '2026-11-25T12:00:00-08:00');
});
