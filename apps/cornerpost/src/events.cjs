'use strict';
const { fail, nonEmptyText, hasOffsetIso, parseIsoMs, nextSeqId } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');

function formatShortDate(iso) {
  const d = new Date(Date.parse(iso));
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return months[d.getUTCMonth()] + ' ' + d.getUTCDate();
}

function addNotification(data, { kind, object_type, object_id, place_id, title, text, created_at, event_id }) {
  const notificationId = nextSeqId('ntf-', data.notifications.map((n) => n.notification_id));
  data.notifications.push({
    notification_id: notificationId,
    kind,
    object_type,
    object_id,
    place_id,
    title,
    text,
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
    if (data.reviews.some((r) => r.review_id === rv.review_id)) {
      fail('invalid_event', 'Duplicate review_id: ' + rv.review_id);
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
    if (!nonEmptyText(payload.text, 5000)) fail('invalid_event', 'Edited review text must be non-empty.');

    review.edit_history.push({
      rating: review.rating,
      text: review.text,
      edited_at: review.edited_at || review.posted_at,
    });
    review.rating = payload.rating;
    review.text = payload.text.trim();
    review.edited_at = editedAt;
  } else if (operation === 'cornerpost.review.removed') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status === 'removed') fail('invalid_event', 'Review is already removed: ' + payload.review_id);
    review.status = 'removed';
    review.removed_at = at;
    review.removed_reason = payload.reason;
  } else if (operation === 'cornerpost.review.recommendation_changed') {
    const review = data.reviews.find((r) => r.review_id === payload.review_id);
    if (!review) fail('invalid_event', 'Unknown review_id: ' + payload.review_id);
    if (review.status !== 'active') fail('invalid_event', 'Cannot change recommendation on a removed review.');
    review.recommended = Boolean(payload.recommended);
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
        text:
          placeName +
          ' replied to your ' +
          review.rating +
          '-star review of ' +
          formatShortDate(review.posted_at) +
          ': "' +
          replyText +
          '" Open Cornerpost to see the reply with your review.',
        created_at: at,
        event_id,
      });
    }
  } else if (operation === 'cornerpost.place.updated') {
    const place = data.places.find((p) => p.place_id === payload.place_id);
    if (!place) fail('invalid_event', 'Unknown place_id: ' + payload.place_id);
    const fields = Object.keys(payload.patch);
    if (!fields.length) fail('invalid_event', 'Patch must contain at least one field.');
    for (const k of fields) {
      place[k] = payload.patch[k];
    }
    const changeId = nextSeqId('chg-', data.places.flatMap((p) => p.history.map((h) => h.change_id)));
    const summary =
      payload.summary ||
      'Updated ' +
        fields
          .map((f) => (typeof payload.patch[f] === 'object' && payload.patch[f] !== null ? f : f + ' to ' + String(payload.patch[f])))
          .join(', ') +
        '.';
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
    if (data.questions.some((q) => q.answers.some((a) => a.answer_id === payload.answer_id))) {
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
    if (payload.author.kind === 'owner') {
      author = {
        kind: 'owner',
        reviewer_id: null,
        display_name: payload.author.display_name || placeName + ' (Business Owner)',
      };
    } else {
      const reviewerId = payload.author.reviewer_id || null;
      const rev = reviewerId ? data.reviewers.find((u) => u.reviewer_id === reviewerId) : null;
      if (reviewerId && !rev) fail('invalid_event', 'Unknown answer reviewer_id: ' + reviewerId);
      author = {
        kind: 'reviewer',
        reviewer_id: reviewerId,
        display_name: payload.author.display_name || (rev ? rev.display_name : 'Community Member'),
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
        text:
          author.display_name +
          ' answered your question about ' +
          placeName +
          ': "' +
          answerText +
          '" Open Cornerpost to view the full Q&A thread.',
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

    report.status = 'resolved';
    report.outcome = payload.outcome;
    report.resolution_note = payload.resolution_note || null;
    report.resolved_at = at;
    report.resolved_by_event_id = event_id;

    if (payload.outcome === 'removed' && review.status === 'active') {
      review.status = 'removed';
      review.removed_at = at;
      review.removed_reason = 'moderation_removed';
    }

    const place = data.places.find((p) => p.place_id === review.place_id);
    const placeName = place ? place.name : review.place_id;
    const outcomeLine =
      payload.outcome === 'removed'
        ? 'The reported review on ' + placeName + ' was removed.'
        : 'The reported review on ' + placeName + ' was kept after review.';
    addNotification(data, {
      kind: 'report_resolved',
      object_type: 'report',
      object_id: report.report_id,
      place_id: review.place_id,
      title: 'Update on your Cornerpost review report (' + payload.outcome + ')',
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
