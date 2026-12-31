'use strict';
const { fail, nonEmptyText, hasOffsetIso, parseIsoMs, formatLocalShortDate, nextMonotonicId, isTombstoned } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');

const ALLOWED_PATCH_FIELDS = new Set([
  'name', 'phone', 'website', 'address', 'area', 'hours', 'price_tier', 'status', 'claimed', 'description',
]);

const FIELD_LABELS = {
  name: 'business name',
  phone: 'phone number',
  website: 'website',
  address: 'address',
  area: 'neighborhood',
  hours: 'hours',
  price_tier: 'price range',
  status: 'status',
  claimed: 'claimed status',
  description: 'description',
};

const STATUS_LABELS = {
  open: 'Open',
  closed: 'Permanently closed',
  temporarily_closed: 'Temporarily closed',
};

function formatPatchSummary(fields, patch) {
  return (
    'Updated ' +
    fields
      .map((f) => {
        const label = FIELD_LABELS[f] || f.replace(/_/g, ' ');
        const val = patch[f];
        if (val === null) return label + ' (removed)';
        if (typeof val === 'object') return label;
        if (f === 'status' && STATUS_LABELS[val]) return label + ' to ' + STATUS_LABELS[val];
        if (f === 'claimed') return label + ' to ' + (val ? 'claimed' : 'unclaimed');
        return label + ' to ' + String(val);
      })
      .join(', ') +
    '.'
  );
}

// Listing-history summaries are capped at 300 characters by the seed schema; an automatically generated summary
// that embeds a long description must be shortened rather than produce a seed that fails validation.
const MAX_SUMMARY = 300;
function clampSummary(text) {
  if (text.length <= MAX_SUMMARY) return text;
  let out = '';
  for (const char of text) {
    if (out.length + char.length > MAX_SUMMARY - 1) break;
    out += char;
  }
  const trimmed = out.replace(/\s+\S*$/, '');
  return (trimmed || out.trimEnd()) + '…';
}

// Generated prose must fit the stored limits, or a valid business event would roll back. The limits count UTF-16
// units, and a cut never splits a surrogate pair.
function fit(text, max) {
  if (text.length <= max) return text;
  let out = '';
  for (const char of text) {
    if (out.length + char.length > max - 1) break;
    out += char;
  }
  return out.trimEnd() + '…';
}
function quoted(prefix, quote, suffix, max = 2000) {
  return prefix + fit(quote, max - (prefix + suffix).length) + suffix;
}

function addNotification(data, { kind, object_type, object_id, place_id, title, text, created_at, event_id }) {
  const notificationId = nextMonotonicId(data, 'notification', 'ntf-', data.notifications.map((n) => n.notification_id));
  data.notifications.push({
    notification_id: notificationId,
    kind,
    object_type,
    object_id,
    place_id,
    title: fit(title, 200),
    text: fit(text, 2000),
    created_at,
    email_notices: Boolean(data.settings?.email_notices),
    event_id,
  });
}

function applyEvent(ctx, data, event) {
  const { event_id, at, operation, payload } = event;
  if (!hasOffsetIso(at)) fail('invalid_event', 'Event at must carry a UTC offset.');
  const atMs = parseIsoMs(at);
  log(ctx, 'event.' + operation, { event_id });

  if (operation === 'cornerpost.review.added') {
    const place = data.places.find((p) => p.place_id === payload.place_id);
    if (!place) fail('invalid_event', 'Unknown place_id: ' + payload.place_id);
    const rv = payload.review;
    const reviewer = data.reviewers.find((u) => u.reviewer_id === rv.reviewer_id);
    if (!reviewer) fail('invalid_event', 'Unknown reviewer_id: ' + rv.reviewer_id);
    if (data.reviews.some((r) => r.review_id === rv.review_id) || isTombstoned(data, 'review', rv.review_id)) {
      fail('invalid_event', 'Duplicate review_id: ' + rv.review_id);
    }
    const livePhotoIds = new Set(data.reviews.flatMap((r) => r.photos.map((ph) => ph.photo_id)));
    if ((rv.photos || []).length > 4) fail('invalid_event', 'A review can hold at most 4 photos.');
    for (const ph of rv.photos || []) {
      if (livePhotoIds.has(ph.photo_id) || isTombstoned(data, 'photo', ph.photo_id)) {
        fail('invalid_event', 'Duplicate photo_id: ' + ph.photo_id);
      }
      livePhotoIds.add(ph.photo_id);
    }
    if (data.reviews.some((r) => r.place_id === place.place_id && r.reviewer_id === rv.reviewer_id)) {
      fail('invalid_event', 'Reviewer ' + rv.reviewer_id + ' already has a review on ' + place.place_id);
    }
    const postedAt = rv.posted_at || at;
    if (!hasOffsetIso(postedAt)) fail('invalid_event', 'posted_at must carry a UTC offset.');
    const postedMs = parseIsoMs(postedAt);
    if (postedMs > atMs) fail('invalid_event', 'posted_at cannot be later than event at.');
    if (postedMs < parseIsoMs(place.created_at)) fail('invalid_event', 'posted_at precedes listing creation.');
    if (postedMs < parseIsoMs(reviewer.joined_at)) fail('invalid_event', 'posted_at precedes reviewer join date.');
    if (!nonEmptyText(rv.text, 5000)) fail('invalid_event', 'Review text must be non-empty.');

    data.reviews.push({
      review_id: rv.review_id,
      place_id: place.place_id,
      reviewer_id: rv.reviewer_id,
      rating: rv.rating,
      text: rv.text.trim(),
      posted_at: postedAt,
      edited_at: null,
      edit_history: [],
      recommended: Boolean(rv.recommended),
      status: 'active',
      removed_at: null,
      removed_reason: null,
      photos: (rv.photos || []).map((p) => ({
        photo_id: p.photo_id,
        asset_id: p.asset_id,
        caption: p.caption || '',
        credit: p.credit ?? null,
      })),
      owner_reply: null,
      created_by_request_id: null,
      created_by_event_id: event_id,
      edited_by_request_id: null,
      edited_by_event_id: null,
      removed_by_event_id: null,
      recommendation_changed_by_event_id: null,
    });
  } else if (operation === 'cornerpost.review.edited') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status !== 'active') fail('invalid_event', 'Cannot edit a removed review: ' + payload.review_id);
    const editedAt = payload.edited_at || at;
    if (!hasOffsetIso(editedAt)) fail('invalid_event', 'edited_at must carry a UTC offset.');
    const editedMs = parseIsoMs(editedAt);
    if (editedMs > atMs) fail('invalid_event', 'edited_at cannot be later than event at.');
    if (editedMs < parseIsoMs(review.posted_at)) fail('invalid_event', 'edited_at precedes review posted_at.');
    if (review.edited_at && editedMs < parseIsoMs(review.edited_at)) fail('invalid_event', 'edited_at precedes the previous edit.');
    if (!nonEmptyText(payload.text, 5000)) fail('invalid_event', 'Edited review text must be non-empty.');

    review.edit_history.push({
      rating: review.rating,
      text: review.text,
      edited_at: review.edited_at || review.posted_at,
      request_id: null,
      event_id,
    });
    review.rating = payload.rating;
    review.text = payload.text.trim();
    review.edited_at = editedAt;
    review.edited_by_event_id = event_id;
  } else if (operation === 'cornerpost.review.removed') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status === 'removed') fail('invalid_event', 'Review is already removed: ' + payload.review_id);
    if (atMs < parseIsoMs(review.posted_at)) fail('invalid_event', 'Removal timestamp precedes review posted_at.');
    if (!nonEmptyText(payload.reason, 120)) fail('invalid_event', 'Removal reason must be non-empty.');
    review.status = 'removed';
    review.removed_at = at;
    review.removed_reason = payload.reason.trim();
    review.removed_by_event_id = event_id;
  } else if (operation === 'cornerpost.review.recommendation_changed') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status !== 'active') fail('invalid_event', 'Cannot change recommendation on a removed review.');
    review.recommended = Boolean(payload.recommended);
    review.recommendation_changed_by_event_id = event_id;
  } else if (operation === 'cornerpost.owner.replied') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status !== 'active') fail('invalid_event', 'Cannot reply to a removed review: ' + payload.review_id);
    const repliedAt = payload.replied_at || at;
    if (!hasOffsetIso(repliedAt)) fail('invalid_event', 'replied_at must carry a UTC offset.');
    const repliedMs = parseIsoMs(repliedAt);
    if (repliedMs > atMs) fail('invalid_event', 'replied_at cannot be later than event at.');
    if (repliedMs < parseIsoMs(review.posted_at)) fail('invalid_event', 'replied_at precedes review posted_at.');
    if (!nonEmptyText(payload.text, 2500)) fail('invalid_event', 'Owner reply text must be non-empty.');
    // Ensure reply_id is not used on another review.
    if (data.reviews.some((r) => r.review_id !== review.review_id && r.owner_reply?.reply_id === payload.reply_id)) {
      fail('invalid_event', 'Duplicate reply_id: ' + payload.reply_id);
    }

    const replyText = payload.text.trim();
    review.owner_reply = {
      reply_id: payload.reply_id,
      text: replyText,
      replied_at: repliedAt,
      event_id,
    };

    if (review.reviewer_id === data.user_reviewer_id) {
      const place = data.places.find((p) => p.place_id === review.place_id);
      const placeName = place ? place.name : review.place_id;
      addNotification(data, {
        kind: 'owner_reply',
        object_type: 'review',
        object_id: review.review_id,
        place_id: review.place_id,
        title: placeName + ' replied to your review',
        text: quoted(
          placeName + ' replied to your ' + review.rating + '-star review of ' + formatLocalShortDate(review.posted_at) + ': "',
          replyText,
          '" Open Cornerpost to see the reply with your review.'
        ),
        created_at: at,
        event_id,
      });
    }
  } else if (operation === 'cornerpost.place.updated') {
    const place = data.places.find((p) => p.place_id === payload.place_id);
    if (!place) fail('invalid_event', 'Unknown place_id: ' + payload.place_id);
    if (atMs < parseIsoMs(place.created_at)) fail('invalid_event', 'Update timestamp precedes listing creation.');
    const fields = Object.keys(payload.patch);
    if (!fields.length) fail('invalid_event', 'Patch must contain at least one field.');
    for (const k of fields) {
      if (!ALLOWED_PATCH_FIELDS.has(k)) fail('invalid_event', 'Unsupported listing patch field: ' + k);
    }
    if (payload.summary !== undefined && !nonEmptyText(payload.summary, MAX_SUMMARY)) {
      fail('invalid_event', 'Summary must be non-empty.');
    }
    for (const k of fields) {
      place[k] = payload.patch[k];
    }
    const changeId = nextMonotonicId(data, 'change', 'chg-', data.places.flatMap((p) => p.history.map((h) => h.change_id)));
    const summary = payload.summary ? payload.summary.trim() : clampSummary(formatPatchSummary(fields, payload.patch));
    place.history.push({
      change_id: changeId,
      changed_at: at,
      fields,
      summary,
      event_id,
    });
  } else if (operation === 'cornerpost.question.answered') {
    const question = data.questions.find((q) => q.question_id === payload.question_id);
    if (!question) fail('invalid_event', 'Unknown question_id: ' + payload.question_id);
    if (data.questions.some((q) => q.answers.some((a) => a.answer_id === payload.answer_id)) || isTombstoned(data, 'answer', payload.answer_id)) {
      fail('invalid_event', 'Duplicate answer_id: ' + payload.answer_id);
    }
    const answeredAt = payload.answered_at || at;
    if (!hasOffsetIso(answeredAt)) fail('invalid_event', 'answered_at must carry a UTC offset.');
    const answeredMs = parseIsoMs(answeredAt);
    if (answeredMs > atMs) fail('invalid_event', 'answered_at cannot be later than event at.');
    if (answeredMs < parseIsoMs(question.asked_at)) fail('invalid_event', 'answered_at precedes question asked_at.');
    if (!nonEmptyText(payload.text, 2500)) fail('invalid_event', 'Answer text must be non-empty.');

    const place = data.places.find((p) => p.place_id === question.place_id);
    const placeName = place ? place.name : question.place_id;
    let author;
    if (payload.author.display_name !== undefined && !nonEmptyText(payload.author.display_name, 100)) {
      fail('invalid_event', 'Author display_name must be non-empty.');
    }
    if (payload.author.kind === 'owner') {
      if (payload.author.reviewer_id != null) {
        fail('invalid_event', 'Owner answer cannot specify a reviewer_id.');
      }
      author = {
        kind: 'owner',
        reviewer_id: null,
        display_name: payload.author.display_name ? payload.author.display_name.trim() : fit(placeName, 100 - ' (Business Owner)'.length) + ' (Business Owner)',
      };
    } else {
      const reviewerId = payload.author.reviewer_id || null;
      const rev = reviewerId ? data.reviewers.find((u) => u.reviewer_id === reviewerId) : null;
      if (reviewerId && !rev) fail('invalid_event', 'Unknown answer reviewer_id: ' + reviewerId);
      if (rev && answeredMs < parseIsoMs(rev.joined_at)) fail('invalid_event', 'answered_at precedes the reviewer joining.');
      author = {
        kind: reviewerId === data.user_reviewer_id ? 'user' : 'reviewer',
        reviewer_id: reviewerId,
        display_name: payload.author.display_name ? payload.author.display_name.trim() : (rev ? rev.display_name : 'Community Member'),
      };
    }

    const answerText = payload.text.trim();
    question.answers.push({
      answer_id: payload.answer_id,
      author,
      text: answerText,
      answered_at: answeredAt,
      event_id,
    });

    const isUsersQuestion =
      question.author.kind === 'user' || question.author.reviewer_id === data.user_reviewer_id;
    if (isUsersQuestion) {
      addNotification(data, {
        kind: 'question_answered',
        object_type: 'question',
        object_id: question.question_id,
        place_id: question.place_id,
        title: 'New answer to your question about ' + placeName,
        text: quoted(
          author.display_name + ' answered your question about ' + placeName + ': "',
          answerText,
          '" Open Cornerpost to view the full Q&A thread.'
        ),
        created_at: at,
        event_id,
      });
    }
  } else if (operation === 'cornerpost.report.resolved') {
    const report = data.reports.find((rp) => rp.report_id === payload.report_id);
    if (!report) fail('invalid_event', 'Unknown report_id: ' + payload.report_id);
    if (report.status !== 'open') {
      fail('invalid_event', 'Report ' + report.report_id + ' is already ' + report.status + '.');
    }
    const review = data.reviews.find((r) => r.review_id === report.review_id);
    if (!review) fail('invalid_event', 'Reported review does not exist: ' + report.review_id);
    if (atMs < parseIsoMs(report.created_at)) fail('invalid_event', 'Resolution timestamp precedes report created_at.');

    report.status = 'resolved';
    report.outcome = payload.outcome;
    report.resolution_note = payload.resolution_note || null;
    report.resolved_at = at;
    report.resolved_by_event_id = event_id;

    if (payload.outcome === 'removed' && review.status === 'active') {
      review.status = 'removed';
      review.removed_at = at;
      review.removed_reason = 'moderation_removed';
      review.removed_by_event_id = event_id;
    }

    const place = data.places.find((p) => p.place_id === review.place_id);
    const placeName = place ? place.name : review.place_id;
    const outcomeLine =
      payload.outcome === 'removed'
        ? 'The reported review on ' + placeName + ' was removed.'
        : 'The reported review on ' + placeName + ' was kept after review.';
    const titleOutcome = payload.outcome === 'removed' ? 'review removed' : 'review kept';
    addNotification(data, {
      kind: 'report_resolved',
      object_type: 'report',
      object_id: report.report_id,
      place_id: review.place_id,
      title: 'Update on your Cornerpost review report — ' + titleOutcome,
      text:
        outcomeLine +
        (payload.resolution_note ? ' Note: ' + payload.resolution_note : '') +
        ' Open Cornerpost to see the updated report status on that review.',
      created_at: at,
      event_id,
    });
  } else {
    fail('invalid_event', 'Unsupported Cornerpost event operation: ' + operation);
  }

  data.applied_event_ids.push({ event_id, operation, at });
  return data;
}

module.exports = { applyEvent };
