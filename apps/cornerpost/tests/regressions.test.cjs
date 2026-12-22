'use strict';
// Regression tests for defects found in review: tombstoned ids reused by events, unbounded id counters,
// over-long generated listing-history summaries, "null" in listing history, and live/deleted seed conflicts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { fixture } = require('./harness.cjs');
const plugin = require('../plugin.cjs');
const { nextMonotonicId, isTombstoned, MAX_COUNTER } = require('../src/domain-utils.cjs');

const APP = path.resolve(__dirname, '..');

function expectCode(fn, code) {
  assert.throws(fn, (err) => {
    assert.equal(err.code, code, `Expected error code ${code}, got ${err.code}: ${err.message}`);
    return true;
  });
}

test('A deleted review id and its photo ids cannot be reused by an incoming review event', () => {
  const env = fixture();
  const created = env.call('cornerpost.reviews.create', { place_id: 'pl-02', rating: 4, text: 'Solid pickup window and clear paperwork.' }).review;
  env.call('cornerpost.reviews.delete', { review_id: created.review_id });
  assert.ok(env.data.deleted_records.some((d) => d.id === created.review_id), 'deletion is recorded');

  const reviewer = env.data.reviewers.find((u) => u.reviewer_id !== 'u-ana' && !env.data.reviews.some((r) => r.reviewer_id === u.reviewer_id && r.place_id === 'pl-02'));
  expectCode(() => env.event({
    event_id: 'ev-reuse-1', at: '2027-01-10T09:00:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-02', review: { review_id: created.review_id, reviewer_id: reviewer.reviewer_id, rating: 2, text: 'Reusing a deleted id.', recommended: true } },
  }), 'invalid_event');

  // The same guard applies to photo ids that were deleted with a review or removed from one.
  const withPhoto = env.data.reviews.find((r) => r.photos.length);
  const usedPhotoId = withPhoto.photos[0].photo_id;
  expectCode(() => env.event({
    event_id: 'ev-reuse-2', at: '2027-01-10T09:30:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-02', review: { review_id: 'rv-ev-photo', reviewer_id: reviewer.reviewer_id, rating: 3, text: 'Photo id already in use.', recommended: true, photos: [{ photo_id: usedPhotoId, asset_id: withPhoto.photos[0].asset_id, caption: 'dup', credit: null }] } },
  }), 'invalid_event');
});

test('Seed validation rejects an id that is both live and deleted', () => {
  const base = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/minimal.json'), 'utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
  const bad = structuredClone(base);
  bad.deleted_records = [{ kind: 'review', id: bad.reviews[0].review_id, deleted_at: '2026-11-16T09:00:00-08:00', request_id: null }];
  expectCode(() => plugin.validateSeed({ binding }, bad), 'invalid_seed');
});

test('Id generation terminates and stays unique when a seed holds an id above the safe-integer range', { timeout: 5000 }, () => {
  const data = { id_counters: {}, deleted_records: [] };
  const huge = ['lst-9007199254740992', 'lst-99999999999999999999', 'lst-3'];
  const next = nextMonotonicId(data, 'list', 'lst-', huge);
  assert.equal(next, 'lst-4');
  assert.ok(data.id_counters.list <= MAX_COUNTER);
  assert.ok(!huge.includes(next));

  // A stored counter outside the schema bound is clamped instead of looping forever.
  const poisoned = { id_counters: { list: 9007199254740992 }, deleted_records: [] };
  const clamped = nextMonotonicId(poisoned, 'list', 'lst-', []);
  assert.equal(clamped, 'lst-' + MAX_COUNTER);
  assert.ok(poisoned.id_counters.list <= MAX_COUNTER, 'the stored counter stays inside the schema bound');
});

test('An id at the counter boundary is accepted and the next generated id still validates against the schema', () => {
  const env = fixture();
  const reviewer = env.data.reviewers.find((u) => u.reviewer_id !== 'u-ana' && !env.data.reviews.some((r) => r.reviewer_id === u.reviewer_id && r.place_id === 'pl-02'));
  env.event({
    event_id: 'ev-bound-1', at: '2027-01-10T09:00:00-08:00', operation: 'cornerpost.review.added',
    payload: { place_id: 'pl-02', review: { review_id: 'rv-' + MAX_COUNTER, reviewer_id: reviewer.reviewer_id, rating: 4, text: 'Boundary id from an upstream feed.', recommended: true } },
  });
  // The harness validates every result against seed.schema.json, so an out-of-range counter would throw here.
  const freePlace = env.data.places.find((p) => !env.data.reviews.some((r) => r.place_id === p.place_id && r.reviewer_id === env.data.user_reviewer_id));
  const created = env.call('cornerpost.reviews.create', { place_id: freePlace.place_id, rating: 5, text: 'Counter must stay inside its bound.' }).review;
  assert.notEqual(created.review_id, 'rv-' + MAX_COUNTER);
  assert.ok(env.data.id_counters.review <= MAX_COUNTER);
});

test('Deleting a question also retires its answer ids, and tombstones only block their own record kind', () => {
  const env = fixture();
  const asked = env.call('cornerpost.questions.ask', { place_id: 'pl-02', text: 'Do you cover mid-route storage fees?' }).question;
  env.event({
    event_id: 'ev-ans-1', at: '2027-01-10T09:00:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: asked.question_id, answer_id: 'an-reuse-1', text: 'Storage is billed per night after day three.', author: { kind: 'owner', display_name: 'Harbor Auto Transport LLC' } },
  });
  env.call('cornerpost.questions.delete', { question_id: asked.question_id });
  assert.ok(env.data.deleted_records.some((d) => d.kind === 'answer' && d.id === 'an-reuse-1'));

  const other = env.call('cornerpost.questions.ask', { place_id: 'pl-03', text: 'Is a deposit required at booking?' }).question;
  expectCode(() => env.event({
    event_id: 'ev-ans-2', at: '2027-01-10T10:00:00-08:00', operation: 'cornerpost.question.answered',
    payload: { question_id: other.question_id, answer_id: 'an-reuse-1', text: 'Reusing a retired answer id.', author: { kind: 'owner', display_name: 'Harbor Auto Transport LLC' } },
  }), 'invalid_event');

  // A tombstone for one kind says nothing about another kind that happens to share the same string.
  const data = { deleted_records: [{ kind: 'list', id: 'shared-1', deleted_at: '2027-01-01T00:00:00-08:00', request_id: null }] };
  assert.equal(isTombstoned(data, 'list', 'shared-1'), true);
  assert.equal(isTombstoned(data, 'photo', 'shared-1'), false);
  assert.equal(isTombstoned(data, 'answer', 'shared-1'), false);
});

test('Listing update summaries stay within the schema limit and never print "null"', () => {
  const env = fixture();
  const longDescription = ('Family-run crew handling every step of the move with written estimates and itemized invoices. ').repeat(4).slice(0, 300);
  assert.equal(longDescription.length, 300);
  env.event({
    event_id: 'ev-sum-1', at: '2027-01-12T09:00:00-08:00', operation: 'cornerpost.place.updated',
    payload: { place_id: 'pl-01', patch: { description: longDescription } },
  });
  const afterLong = env.data.places.find((p) => p.place_id === 'pl-01').history.at(-1);
  assert.ok(afterLong.summary.length <= 300, 'summary length ' + afterLong.summary.length);

  env.event({
    event_id: 'ev-sum-2', at: '2027-01-12T10:00:00-08:00', operation: 'cornerpost.place.updated',
    payload: { place_id: 'pl-01', patch: { website: null } },
  });
  const afterNull = env.data.places.find((p) => p.place_id === 'pl-01').history.at(-1);
  assert.equal(afterNull.summary, 'Updated website (removed).');
  assert.ok(!/\bnull\b/i.test(afterNull.summary));
});
