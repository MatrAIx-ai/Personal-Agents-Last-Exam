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

test('Half-up rating rounding, search filters/sorts/pagination, and aggregate reconciliation across mutations', () => {
  const derive = require('../src/derive.cjs');
  // Independent rounding boundary checks
  assert.equal(derive.roundHalfUp1(0, 0), null);
  assert.equal(derive.roundHalfUp1(7, 2), 3.5);
  assert.equal(derive.roundHalfUp1(27, 8), 3.4); // 3.375 -> 3.4
  assert.equal(derive.roundHalfUp1(13, 4), 3.3); // 3.25 -> 3.3 (half-up)
  assert.equal(derive.roundHalfUp1(31, 10), 3.1);
  assert.equal(derive.roundHalfUp1(49, 10), 4.9);

  // Search filters, sorts, and exhaustive pagination without gaps or duplicates
  const env = fixture();
  const seen = [];
  for (let offset = 0; offset < 24; offset += 8) {
    const page = env.call('cornerpost.places.search', { sort: 'name', limit: 8, offset });
    assert.equal(page.total, 24);
    seen.push(...page.places.map((p) => p.place_id));
  }
  assert.equal(seen.length, 24);
  assert.equal(new Set(seen).size, 24);
  const filtered = env.call('cornerpost.places.search', { category: 'clinics', price_tier: '$$$', open_only: true, sort: 'reviews' });
  assert.ok(filtered.places.length > 0 && filtered.places.every((p) => p.category === 'clinics' && p.price_tier === '$$$' && p.status === 'open'));

  // Independent average helper
  const calcAvg = (reviews, pid) => {
    const rec = reviews.filter((r) => r.place_id === pid && r.status === 'active' && r.recommended);
    if (!rec.length) return { avg: null, count: 0 };
    const sum = rec.reduce((s, r) => s + r.rating, 0);
    return { avg: Math.floor((sum / rec.length) * 10 + 0.5 + 1e-12) / 10, count: rec.length };
  };

  // Create review -> edit rating -> flip recommended=false -> flip back=true -> verify aggregates at every step
  const created = env.call('cornerpost.reviews.create', { place_id: 'pl-02', rating: 1, text: 'Initial review for aggregate verification.' }).review;
  const checkAgg = () => {
    const p = env.call('cornerpost.places.get', { place_id: 'pl-02' }).place;
    const exp = calcAvg(env.data.reviews, 'pl-02');
    assert.equal(p.rating_average, exp.avg);
    assert.equal(p.review_count, exp.count);
  };
  checkAgg();
  env.call('cornerpost.reviews.update', { review_id: created.review_id, rating: 5 });
  checkAgg();
  env.event({
    event_id: 'ev-agg-nr', at: '2027-01-13T09:00:00-08:00', operation: 'cornerpost.review.recommendation_changed',
    payload: { review_id: created.review_id, recommended: false },
  });
  checkAgg();
  env.event({
    event_id: 'ev-agg-rec', at: '2027-01-13T09:30:00-08:00', operation: 'cornerpost.review.recommendation_changed',
    payload: { review_id: created.review_id, recommended: true },
  });
  checkAgg();
});

test('Photo removal, 4-photo cap, no-op update rejection, moderation-removal protection, reply replacement, and Pacific notice dates', () => {
  const crypto = require('node:crypto');
  const env = fixture();
  const sampleBytes = fs.readFileSync(path.join(APP, 'assets/review-mov-02.jpg'));
  const sampleSha = crypto.createHash('sha256').update(sampleBytes).digest('hex');
  const mkPhoto = (idx) => ({
    filename: `p${idx}.jpg`, mime_type: 'image/jpeg', base64: sampleBytes.toString('base64'), sha256: sampleSha, caption: `Photo ${idx}`,
  });

  // Create at Pacific evening time (20:30-08:00 -> next day in UTC!) to verify notice uses local date, not UTC date
  env.ctx.virtual_now = '2027-01-01T20:30:00-08:00';
  const created = env.call('cornerpost.reviews.create', {
    place_id: 'pl-02', rating: 5, text: 'Evening review with photo.', photo: mkPhoto(1),
  }).review;

  // No-op edit rejected without mutating state
  expectCode(() => env.call('cornerpost.reviews.update', {
    review_id: created.review_id, rating: 5, text: 'Evening review with photo.',
  }), 'invalid_arguments');

  // Add up to 4 photos, 5th rejected cleanly
  for (let i = 2; i <= 4; i++) {
    env.call('cornerpost.reviews.update', { review_id: created.review_id, photo: mkPhoto(i) });
  }
  expectCode(() => env.call('cornerpost.reviews.update', { review_id: created.review_id, photo: mkPhoto(5) }), 'invalid_arguments');

  // Remove 2 photos via remove_photo_ids and confirm tombstones recorded
  const phIds = env.call('cornerpost.reviews.get', { review_id: created.review_id }).review.photos.map((p) => p.photo_id);
  const afterRem = env.call('cornerpost.reviews.update', {
    review_id: created.review_id, remove_photo_ids: [phIds[0], phIds[1]],
  }).review;
  assert.equal(afterRem.photos.length, 2);
  assert.ok(env.data.deleted_records.some((d) => d.kind === 'photo' && d.id === phIds[0]));

  // Owner reply + reply replacement; notice uses local Pacific date ("January 1"), never UTC ("January 2")
  env.event({
    event_id: 'ev-rep-1', at: '2027-01-02T10:00:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: created.review_id, reply_id: 'or-ev-first', text: 'First owner response.' },
  });
  assert.ok(env.data.notifications.at(-1).text.includes('January 1'), 'Notice must use Pacific date January 1');
  assert.ok(!env.data.notifications.at(-1).text.includes('January 2'), 'Notice must not shift to UTC January 2');
  env.event({
    event_id: 'ev-rep-2', at: '2027-01-02T12:00:00-08:00', operation: 'cornerpost.owner.replied',
    payload: { review_id: created.review_id, reply_id: 'or-ev-second', text: 'Updated owner response.' },
  });
  assert.equal(env.call('cornerpost.reviews.get', { review_id: created.review_id }).review.owner_reply.text, 'Updated owner response.');

  // Moderation-removed own review remains readable to author, but cannot be edited, deleted, or re-posted
  env.event({
    event_id: 'ev-mod-rm', at: '2027-01-03T09:00:00-08:00', operation: 'cornerpost.review.removed',
    payload: { review_id: created.review_id, reason: 'moderation_removed' },
  });
  assert.equal(env.call('cornerpost.reviews.get', { review_id: created.review_id }).review.status, 'removed');
  expectCode(() => env.call('cornerpost.reviews.update', { review_id: created.review_id, rating: 4 }), 'invalid_state');
  expectCode(() => env.call('cornerpost.reviews.delete', { review_id: created.review_id }), 'invalid_state');
  expectCode(() => env.call('cornerpost.reviews.create', { place_id: 'pl-02', rating: 4, text: 'Bypass attempt' }), 'already_reviewed');

  // Resolving a withdrawn report is rejected
  const otherRev = env.data.reviews.find((r) => r.reviewer_id !== 'u-ana' && r.status === 'active' && !env.data.reports.some((rp) => rp.review_id === r.review_id));
  const rp = env.call('cornerpost.reviews.report', { review_id: otherRev.review_id, reason: 'spam' }).report;
  env.call('cornerpost.reviews.report.withdraw', { report_id: rp.report_id });
  expectCode(() => env.event({
    event_id: 'ev-res-withdrawn', at: '2027-01-04T09:00:00-08:00', operation: 'cornerpost.report.resolved',
    payload: { report_id: rp.report_id, outcome: 'kept' },
  }), 'invalid_event');

  // Private saved list names and notes never leak into public reviewer profiles or search results
  const profileJson = JSON.stringify(env.call('cornerpost.reviewers.get', { reviewer_id: 'u-ana' }));
  assert.ok(!profileJson.includes('Car shipping shortlist') && !profileJson.includes('Lowest initial phone quote'));
});

test('Duplicate photo_id within a single review.added event and malformed sibling events return invalid_event, not invalid_seed', () => {
  const env = fixture();
  const reviewer = env.data.reviewers.find((u) => u.reviewer_id !== 'u-ana' && !env.data.reviews.some((r) => r.reviewer_id === u.reviewer_id && r.place_id === 'pl-02'));
  const sampleAssetId = env.data.reviews.find((r) => r.photos.length).photos[0].asset_id;
  const before = JSON.stringify(env.data);

  // Two photos in one event sharing the same photo_id must fail with invalid_event (not slip into validateSeed as invalid_seed).
  expectCode(() => env.event({
    event_id: 'ev-dup-photo-same',
    at: '2027-01-10T09:00:00-08:00',
    operation: 'cornerpost.review.added',
    payload: {
      place_id: 'pl-02',
      review: {
        review_id: 'rv-ev-same-ph',
        reviewer_id: reviewer.reviewer_id,
        rating: 4,
        text: 'Event carrying duplicate photo IDs.',
        recommended: true,
        photos: [
          { photo_id: 'ph-same-1', asset_id: sampleAssetId, caption: 'First', credit: null },
          { photo_id: 'ph-same-1', asset_id: sampleAssetId, caption: 'Second', credit: null },
        ],
      },
    },
  }), 'invalid_event');
  assert.equal(JSON.stringify(env.data), before, 'Rejected event must not mutate state');

  // Sibling event hygiene checks
  expectCode(() => env.event({
    event_id: 'ev-owner-revid',
    at: '2027-01-10T09:10:00-08:00',
    operation: 'cornerpost.question.answered',
    payload: {
      question_id: 'qn-01',
      answer_id: 'an-owner-bad',
      author: { kind: 'owner', reviewer_id: reviewer.reviewer_id },
      text: 'Owner answers cannot carry a reviewer_id.',
    },
  }), 'invalid_event');

  expectCode(() => env.event({
    event_id: 'ev-blank-reason',
    at: '2027-01-10T09:15:00-08:00',
    operation: 'cornerpost.review.removed',
    payload: { review_id: 'rv-ana-01', reason: '   ' },
  }), 'invalid_event');

  // 4-byte emoji listing description summary truncation must keep valid UTF-8 and <= 300 UTF-16 units
  env.event({
    event_id: 'ev-emoji-desc',
    at: '2027-01-10T09:20:00-08:00',
    operation: 'cornerpost.place.updated',
    payload: { place_id: 'pl-01', patch: { description: '🚚'.repeat(200) } },
  });
  const summary = env.data.places.find((p) => p.place_id === 'pl-01').history.at(-1).summary;
  assert.ok(summary.length <= 300);
  assert.equal(Buffer.from(summary, 'utf8').toString('utf8'), summary, 'Summary must contain no lone surrogates');
});

test('Seed validation rejects inconsistent reports, reviews, notifications, history IDs, and lists', () => {
  const reject = (mutate, pattern) => {
    const env = fixture();
    const data = env.data;
    mutate(data);
    assert.throws(() => plugin.validateSeed(env.ctx, data), (err) => {
      assert.equal(err.code, 'invalid_seed', `Expected invalid_seed, got ${err.code}: ${err.message}`);
      assert.match(err.message, pattern);
      return true;
    });
  };

  // Resolved report with outcome=removed on an active review
  reject((d) => {
    Object.assign(d.reports[0], { status: 'resolved', outcome: 'removed', resolved_at: '2026-12-16T10:00:00-08:00' });
  }, /resolved as removed but review .* is still active/);

  // Two open reports on the same review
  reject((d) => {
    d.reports.push({ ...structuredClone(d.reports[0]), report_id: 'rp-dup-open' });
  }, /Multiple open reports/);

  // Non-resolved report carrying a resolution_note
  reject((d) => {
    d.reports[0].resolution_note = 'Leftover moderator note';
  }, /resolution_note while not resolved/);

  // Notification pointing to another reviewer's question
  reject((d) => {
    const otherQ = d.questions.find((q) => q.question_id === 'qn-02');
    d.notifications.push({
      notification_id: 'ntf-other-q',
      kind: 'question_answered',
      object_type: 'question',
      object_id: otherQ.question_id,
      place_id: otherQ.place_id,
      title: 'Answer',
      text: 'Answer text',
      created_at: '2026-12-16T10:00:00-08:00',
      email_notices: true,
      event_id: 'ev-ntf-1',
    });
  }, /another reviewer's question/);

  // Notification pointing to another reviewer's review
  reject((d) => {
    const otherR = d.reviews.find((r) => r.review_id === 'rv-tie-a');
    d.notifications.push({
      notification_id: 'ntf-other-r',
      kind: 'owner_reply',
      object_type: 'review',
      object_id: otherR.review_id,
      place_id: otherR.place_id,
      title: 'Reply',
      text: 'Reply text',
      created_at: '2026-12-16T10:00:00-08:00',
      email_notices: true,
      event_id: 'ev-ntf-2',
    });
  }, /another reviewer's review/);

  // report_resolved notification pointing to an open report
  reject((d) => {
    const rp = d.reports[0];
    const rev = d.reviews.find((r) => r.review_id === rp.review_id);
    d.notifications.push({
      notification_id: 'ntf-open-rp',
      kind: 'report_resolved',
      object_type: 'report',
      object_id: rp.report_id,
      place_id: rev.place_id,
      title: 'Report update',
      text: 'Resolved',
      created_at: '2026-12-16T10:00:00-08:00',
      email_notices: true,
      event_id: 'ev-ntf-3',
    });
  }, /unresolved report/);

  // Notification kind / object_type mismatch
  reject((d) => {
    const rev = d.reviews.find((r) => r.review_id === 'rv-ana-01');
    d.notifications.push({
      notification_id: 'ntf-kind-mismatch',
      kind: 'question_answered',
      object_type: 'review',
      object_id: rev.review_id,
      place_id: rev.place_id,
      title: 'Mismatch',
      text: 'Mismatch text',
      created_at: '2026-12-16T10:00:00-08:00',
      email_notices: true,
      event_id: 'ev-ntf-4',
    });
  }, /does not match object_type/);

  // Duplicate change_id across two different places
  reject((d) => {
    d.places[0].history[0].change_id = 'chg-999';
    d.places[1].history[0].change_id = 'chg-999';
  }, /Duplicate place history change_id/);

  // Active review with non-null removed_at; removed review with null removed_at; edit_history without edited_at
  reject((d) => {
    d.reviews[0].removed_at = '2026-12-16T10:00:00-08:00';
  }, /status does not match its removed_at/);
  reject((d) => {
    d.reviews[0].status = 'removed';
    d.reviews[0].removed_reason = 'moderation_removed';
  }, /status does not match its removed_at/);
  reject((d) => {
    d.reviews[0].edit_history.push({ rating: 4, text: 'Earlier', edited_at: d.reviews[0].posted_at });
    d.reviews[0].edited_at = null;
  }, /edit_history without edited_at/);

  // Case-insensitive duplicate list names
  reject((d) => {
    d.lists[1].name = d.lists[0].name.toUpperCase();
  }, /Duplicate list name/);

  // List item note_updated_at earlier than added_at, and list updated_at earlier than created_at
  reject((d) => {
    d.lists[0].items[0].note_updated_at = '2026-12-05T09:19:00-08:00';
  }, /note_updated_at precedes added_at/);
  reject((d) => {
    d.lists[0].updated_at = '2026-12-05T09:00:00-08:00';
  }, /updated_at precedes created_at/);
});

test('assets/README.md decoded total KiB matches the committed review JPEG files', () => {
  const assetDir = path.join(APP, 'assets');
  const jpgs = fs.readdirSync(assetDir).filter((f) => f.endsWith('.jpg'));
  const totalBytes = jpgs.reduce((sum, f) => sum + fs.statSync(path.join(assetDir, f)).size, 0);
  const expectedKib = (totalBytes / 1024).toFixed(1);
  const readme = fs.readFileSync(path.join(assetDir, 'README.md'), 'utf8');
  assert.ok(readme.includes(`${expectedKib} KiB total decoded`), `Expected ${expectedKib} KiB total decoded in assets/README.md`);
});
