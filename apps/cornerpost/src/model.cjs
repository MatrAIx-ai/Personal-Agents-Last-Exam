'use strict';
const { fail, hasOffsetIso, parseIsoMs, canSeeReview } = require('./domain-utils.cjs');

function assertUnique(items, getId, label) {
  const seen = new Set();
  for (const item of items) {
    const id = getId(item);
    if (seen.has(id)) fail('invalid_seed', 'Duplicate ' + label + ' ID: ' + id);
    seen.add(id);
  }
  return seen;
}

function validateSeed(ctx, data) {
  if (!data || typeof data !== 'object') fail('invalid_seed', 'Seed data must be an object.');

  // Binding check: account must be declared in trusted binding for app_id cornerpost.
  if (ctx?.binding?.accounts) {
    const acct = ctx.binding.accounts.find(
      (a) => a.app_id === 'cornerpost' && a.account_id === data.account_id
    );
    if (!acct) fail('invalid_seed', 'Account ' + data.account_id + ' is not declared in binding.');
    if (acct.owner_person_id !== data.owner_person_id) {
      fail('invalid_seed', 'owner_person_id does not match binding for account ' + data.account_id);
    }
  }

  const placeMap = new Map();
  const extRefKeys = new Set();
  const chIds = new Set();
  for (const p of data.places) {
    if (placeMap.has(p.place_id)) fail('invalid_seed', 'Duplicate place_id: ' + p.place_id);
    if (!hasOffsetIso(p.created_at)) fail('invalid_seed', 'Listing created_at missing UTC offset: ' + p.place_id);
    if (p.external_ref) {
      const k = [p.external_ref.app_id, p.external_ref.account_id, p.external_ref.object_type, p.external_ref.object_id].join(':');
      if (extRefKeys.has(k)) fail('invalid_seed', 'Two listings share external_ref: ' + k);
      extRefKeys.add(k);
    }
    for (const h of p.history) {
      if (chIds.has(h.change_id)) fail('invalid_seed', 'Duplicate place history change_id: ' + h.change_id);
      chIds.add(h.change_id);
      if (!hasOffsetIso(h.changed_at)) fail('invalid_seed', 'Place history changed_at missing UTC offset: ' + h.change_id);
      if (parseIsoMs(h.changed_at) < parseIsoMs(p.created_at)) {
        fail('invalid_seed', 'Place history precedes listing creation: ' + h.change_id);
      }
    }
    placeMap.set(p.place_id, p);
  }

  // Saved history never lies ahead of the App clock: an event advances the clock before the state is validated.
  const nowMs = ctx?.virtual_now ? parseIsoMs(ctx.virtual_now) : null;
  const notFuture = (node, label) => {
    if (Array.isArray(node)) {
      for (const item of node) notFuture(item, label);
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (typeof value !== 'string') notFuture(value, key);
        else if ((key === 'at' || key.endsWith('_at')) && parseIsoMs(value) > nowMs) {
          fail('invalid_seed', label + ' ' + key + ' is later than the App clock.');
        }
      }
    }
  };
  if (nowMs !== null) notFuture(data, 'Record');

  // Delete and edit permissions rest on authorship, so the author kind and the reviewer ID must agree.
  const checkAuthor = (author, label) => {
    const isUser = author.reviewer_id === data.user_reviewer_id;
    if (author.kind === 'user' && !isUser) fail('invalid_seed', label + ' is marked as the user\'s but names another reviewer.');
    if (author.kind !== 'user' && isUser) fail('invalid_seed', label + ' names the user but is not marked as the user\'s.');
    if (author.kind === 'owner' && author.reviewer_id !== null) fail('invalid_seed', label + ' is an owner post with a reviewer ID.');
  };

  const reviewerMap = new Map();
  for (const u of data.reviewers) {
    if (reviewerMap.has(u.reviewer_id)) fail('invalid_seed', 'Duplicate reviewer_id: ' + u.reviewer_id);
    if (!hasOffsetIso(u.joined_at)) fail('invalid_seed', 'Reviewer joined_at missing UTC offset: ' + u.reviewer_id);
    reviewerMap.set(u.reviewer_id, u);
  }

  if (!reviewerMap.has(data.user_reviewer_id)) {
    fail('invalid_seed', 'user_reviewer_id does not exist in reviewers: ' + data.user_reviewer_id);
  }

  const reviewMap = new Map();
  const pairSet = new Set();
  const photoIds = new Set();
  const replyIds = new Set();

  for (const r of data.reviews) {
    if (reviewMap.has(r.review_id)) fail('invalid_seed', 'Duplicate review_id: ' + r.review_id);
    const place = placeMap.get(r.place_id);
    if (!place) fail('invalid_seed', 'Review references unknown place_id: ' + r.place_id);
    const reviewer = reviewerMap.get(r.reviewer_id);
    if (!reviewer) fail('invalid_seed', 'Review references unknown reviewer_id: ' + r.reviewer_id);

    const pairKey = r.reviewer_id + '::' + r.place_id;
    if (pairSet.has(pairKey)) {
      fail('invalid_seed', 'Duplicate review by reviewer ' + r.reviewer_id + ' on place ' + r.place_id);
    }
    pairSet.add(pairKey);

    if (!hasOffsetIso(r.posted_at)) fail('invalid_seed', 'Review posted_at missing UTC offset: ' + r.review_id);
    const postedMs = parseIsoMs(r.posted_at);
    if (postedMs < parseIsoMs(place.created_at)) {
      fail('invalid_seed', 'Review ' + r.review_id + ' dated before listing creation.');
    }
    if (postedMs < parseIsoMs(reviewer.joined_at)) {
      fail('invalid_seed', 'Review ' + r.review_id + ' dated before reviewer joined_at.');
    }
    if (r.edited_at !== null) {
      if (!hasOffsetIso(r.edited_at) || parseIsoMs(r.edited_at) < postedMs) {
        fail('invalid_seed', 'Review ' + r.review_id + ' edited_at is invalid or before posted_at.');
      }
    }
    let previousMs = postedMs;
    for (const eh of r.edit_history) {
      if (!hasOffsetIso(eh.edited_at) || parseIsoMs(eh.edited_at) < postedMs) {
        fail('invalid_seed', 'Review ' + r.review_id + ' edit_history timestamp precedes posted_at.');
      }
      if (parseIsoMs(eh.edited_at) < previousMs) fail('invalid_seed', 'Review ' + r.review_id + ' edit history runs backwards.');
      previousMs = parseIsoMs(eh.edited_at);
    }
    if (r.edit_history.length > 0 && r.edited_at === null) {
      fail('invalid_seed', 'Review ' + r.review_id + ' has edit_history without edited_at.');
    }
    if (r.edited_at !== null && parseIsoMs(r.edited_at) < previousMs) {
      fail('invalid_seed', 'Review ' + r.review_id + ' edit history runs backwards.');
    }
    const isRemoved = r.status === 'removed';
    if (isRemoved !== (r.removed_at !== null) || isRemoved !== (r.removed_reason !== null)) {
      fail('invalid_seed', 'Review ' + r.review_id + ' status does not match its removed_at and removed_reason.');
    }
    if (r.removed_at !== null) {
      if (!hasOffsetIso(r.removed_at) || parseIsoMs(r.removed_at) < postedMs) {
        fail('invalid_seed', 'Review ' + r.review_id + ' removed_at precedes posted_at.');
      }
    }
    for (const ph of r.photos) {
      if (photoIds.has(ph.photo_id)) fail('invalid_seed', 'Duplicate photo_id: ' + ph.photo_id);
      photoIds.add(ph.photo_id);
    }
    if (r.owner_reply) {
      if (replyIds.has(r.owner_reply.reply_id)) fail('invalid_seed', 'Duplicate reply_id: ' + r.owner_reply.reply_id);
      replyIds.add(r.owner_reply.reply_id);
      if (!hasOffsetIso(r.owner_reply.replied_at) || parseIsoMs(r.owner_reply.replied_at) < postedMs) {
        fail('invalid_seed', 'Owner reply ' + r.owner_reply.reply_id + ' precedes review posted_at.');
      }
    }
    reviewMap.set(r.review_id, r);
  }

  const questionMap = new Map();
  const answerIds = new Set();
  for (const q of data.questions) {
    if (questionMap.has(q.question_id)) fail('invalid_seed', 'Duplicate question_id: ' + q.question_id);
    questionMap.set(q.question_id, q);
    const place = placeMap.get(q.place_id);
    if (!place) fail('invalid_seed', 'Question references unknown place_id: ' + q.place_id);
    if (q.author.reviewer_id && !reviewerMap.has(q.author.reviewer_id)) {
      fail('invalid_seed', 'Question references unknown reviewer_id: ' + q.author.reviewer_id);
    }
    if (!hasOffsetIso(q.asked_at) || parseIsoMs(q.asked_at) < parseIsoMs(place.created_at)) {
      fail('invalid_seed', 'Question ' + q.question_id + ' asked_at is invalid or precedes listing creation.');
    }
    const askedMs = parseIsoMs(q.asked_at);
    checkAuthor(q.author, 'Question ' + q.question_id);
    const asker = q.author.reviewer_id && reviewerMap.get(q.author.reviewer_id);
    if (asker && askedMs < parseIsoMs(asker.joined_at)) fail('invalid_seed', 'Question ' + q.question_id + ' dated before its author joined.');
    for (const a of q.answers) {
      if (answerIds.has(a.answer_id)) fail('invalid_seed', 'Duplicate answer_id: ' + a.answer_id);
      answerIds.add(a.answer_id);
      if (a.author.reviewer_id && !reviewerMap.has(a.author.reviewer_id)) {
        fail('invalid_seed', 'Answer references unknown reviewer_id: ' + a.author.reviewer_id);
      }
      checkAuthor(a.author, 'Answer ' + a.answer_id);
      const answerer = a.author.reviewer_id && reviewerMap.get(a.author.reviewer_id);
      if (answerer && hasOffsetIso(a.answered_at) && parseIsoMs(a.answered_at) < parseIsoMs(answerer.joined_at)) {
        fail('invalid_seed', 'Answer ' + a.answer_id + ' dated before its author joined.');
      }
      if (!hasOffsetIso(a.answered_at) || parseIsoMs(a.answered_at) < askedMs) {
        fail('invalid_seed', 'Answer ' + a.answer_id + ' precedes question asked_at.');
      }
    }
  }

  assertUnique(data.reports, (rp) => rp.report_id, 'report');
  const openReportReviews = new Set();
  const reportMap = new Map();
  for (const rp of data.reports) {
    const rev = reviewMap.get(rp.review_id);
    if (!rev) fail('invalid_seed', 'Report references unknown review_id: ' + rp.review_id);
    if (rev.reviewer_id === data.user_reviewer_id) fail('invalid_seed', 'Report ' + rp.report_id + ' is against the user\'s own review.');
    const resolved = rp.status === 'resolved';
    if (resolved !== (rp.outcome !== null) || resolved !== (rp.resolved_at !== null) || (rp.status === 'withdrawn') !== (rp.withdrawn_at !== null)) {
      fail('invalid_seed', 'Report ' + rp.report_id + ' status does not match its outcome and timestamps.');
    }
    if (!resolved && rp.resolution_note !== null) {
      fail('invalid_seed', 'Report ' + rp.report_id + ' has a resolution_note while not resolved.');
    }
    if (rp.status === 'open') {
      if (openReportReviews.has(rp.review_id)) {
        fail('invalid_seed', 'Multiple open reports exist for review ' + rp.review_id + '.');
      }
      openReportReviews.add(rp.review_id);
    }
    if (resolved && rp.outcome === 'removed' && rev.status !== 'removed') {
      fail('invalid_seed', 'Report ' + rp.report_id + ' resolved as removed but review ' + rp.review_id + ' is still ' + rev.status + '.');
    }
    if (!hasOffsetIso(rp.created_at) || parseIsoMs(rp.created_at) < parseIsoMs(rev.posted_at)) {
      fail('invalid_seed', 'Report ' + rp.report_id + ' created_at precedes review posted_at.');
    }
    if (rp.resolved_at !== null && (!hasOffsetIso(rp.resolved_at) || parseIsoMs(rp.resolved_at) < parseIsoMs(rp.created_at))) {
      fail('invalid_seed', 'Report ' + rp.report_id + ' resolved_at precedes created_at.');
    }
    if (rp.withdrawn_at !== null && (!hasOffsetIso(rp.withdrawn_at) || parseIsoMs(rp.withdrawn_at) < parseIsoMs(rp.created_at))) {
      fail('invalid_seed', 'Report ' + rp.report_id + ' withdrawn_at precedes created_at.');
    }
    reportMap.set(rp.report_id, rp);
  }

  assertUnique(data.lists, (l) => l.list_id, 'list');
  const listNames = new Set();
  for (const l of data.lists) {
    const normName = l.name.trim().toLowerCase();
    if (!normName) fail('invalid_seed', 'List ' + l.list_id + ' has an empty name.');
    if (listNames.has(normName)) fail('invalid_seed', 'Duplicate list name: ' + l.name);
    listNames.add(normName);
    if (!hasOffsetIso(l.created_at) || !hasOffsetIso(l.updated_at)) {
      fail('invalid_seed', 'List timestamps missing UTC offset: ' + l.list_id);
    }
    const listCreatedMs = parseIsoMs(l.created_at);
    const listUpdatedMs = parseIsoMs(l.updated_at);
    if (listUpdatedMs < listCreatedMs) {
      fail('invalid_seed', 'List ' + l.list_id + ' updated_at precedes created_at.');
    }
    const seenPlaces = new Set();
    for (const it of l.items) {
      if (!placeMap.has(it.place_id)) fail('invalid_seed', 'List item references unknown place_id: ' + it.place_id);
      if (seenPlaces.has(it.place_id)) fail('invalid_seed', 'Duplicate place in list ' + l.list_id + ': ' + it.place_id);
      seenPlaces.add(it.place_id);
      if (!hasOffsetIso(it.added_at)) fail('invalid_seed', 'List item added_at missing UTC offset');
      const addedMs = parseIsoMs(it.added_at);
      if (addedMs < listCreatedMs) {
        fail('invalid_seed', 'List item ' + it.place_id + ' added_at precedes list created_at.');
      }
      if (addedMs > listUpdatedMs) {
        fail('invalid_seed', 'List item ' + it.place_id + ' added_at is later than list updated_at.');
      }
      if (it.note_updated_at !== null) {
        if (!hasOffsetIso(it.note_updated_at)) {
          fail('invalid_seed', 'List item note_updated_at missing UTC offset: ' + it.place_id);
        }
        const noteMs = parseIsoMs(it.note_updated_at);
        if (noteMs < addedMs) {
          fail('invalid_seed', 'List item ' + it.place_id + ' note_updated_at precedes added_at.');
        }
        if (noteMs > listUpdatedMs) {
          fail('invalid_seed', 'List item ' + it.place_id + ' note_updated_at is later than list updated_at.');
        }
      }
    }
  }

  assertUnique(data.notifications, (n) => n.notification_id, 'notification');
  const NOTIF_OBJECT_TYPES = {
    owner_reply: 'review',
    question_answered: 'question',
    report_resolved: 'report',
  };
  const known = {
    review: new Set(data.reviews.map((r) => r.review_id)),
    question: new Set(data.questions.map((q) => q.question_id)),
    report: new Set(data.reports.map((rp) => rp.report_id)),
  };
  for (const d of data.deleted_records || []) known[d.kind]?.add(d.id);
  for (const n of data.notifications) {
    if (NOTIF_OBJECT_TYPES[n.kind] !== n.object_type) {
      fail('invalid_seed', 'Notification ' + n.notification_id + ' kind ' + n.kind + ' does not match object_type ' + n.object_type + '.');
    }
    if (!known[n.object_type]?.has(n.object_id)) {
      fail('invalid_seed', 'Notification ' + n.notification_id + ' points at an unknown ' + n.object_type + '.');
    }
    if (!placeMap.has(n.place_id)) fail('invalid_seed', 'Notification references unknown place_id: ' + n.place_id);
    if (!hasOffsetIso(n.created_at)) fail('invalid_seed', 'Notification created_at missing UTC offset: ' + n.notification_id);
    const notifMs = parseIsoMs(n.created_at);
    if (n.kind === 'owner_reply') {
      const rev = reviewMap.get(n.object_id);
      if (rev) {
        if (rev.reviewer_id !== data.user_reviewer_id) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' points to another reviewer\'s review: ' + n.object_id);
        }
        if (rev.place_id !== n.place_id) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' place_id does not match review ' + n.object_id + '.');
        }
        if (notifMs < parseIsoMs(rev.posted_at)) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes review posted_at.');
        }
      }
    } else if (n.kind === 'question_answered') {
      const q = questionMap.get(n.object_id);
      if (q) {
        if (q.author.kind !== 'user' && q.author.reviewer_id !== data.user_reviewer_id) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' points to another reviewer\'s question: ' + n.object_id);
        }
        if (q.place_id !== n.place_id) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' place_id does not match question ' + n.object_id + '.');
        }
        if (notifMs < parseIsoMs(q.asked_at)) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes question asked_at.');
        }
      }
    } else if (n.kind === 'report_resolved') {
      const rp = reportMap.get(n.object_id);
      if (rp) {
        if (rp.status !== 'resolved') {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' points to an unresolved report: ' + n.object_id);
        }
        const rev = reviewMap.get(rp.review_id);
        if (rev && rev.place_id !== n.place_id) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' place_id does not match report ' + n.object_id + '.');
        }
        if (notifMs < parseIsoMs(rp.created_at)) {
          fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes report created_at.');
        }
      }
    }
  }

  assertUnique(data.applied_event_ids, (e) => e.event_id, 'applied_event_id');
  for (const e of data.applied_event_ids) {
    if (!hasOffsetIso(e.at)) fail('invalid_seed', 'Applied event timestamp missing UTC offset: ' + e.event_id);
  }

  if (Array.isArray(data.deleted_records)) {
    const liveIds = {
      review: new Set(data.reviews.map((r) => r.review_id)),
      photo: new Set(data.reviews.flatMap((r) => r.photos.map((p) => p.photo_id))),
      question: new Set(data.questions.map((q) => q.question_id)),
      answer: new Set(data.questions.flatMap((q) => q.answers.map((a) => a.answer_id))),
      list: new Set(data.lists.map((l) => l.list_id)),
    };
    const tombstoned = new Set();
    for (const d of data.deleted_records) {
      if (!hasOffsetIso(d.deleted_at)) fail('invalid_seed', 'Deleted record timestamp missing UTC offset: ' + d.id);
      if (liveIds[d.kind] && liveIds[d.kind].has(d.id)) fail('invalid_seed', 'Record is both live and deleted: ' + d.kind + ' ' + d.id);
      const key = d.kind + ':' + d.id;
      if (tombstoned.has(key)) fail('invalid_seed', 'Duplicate deleted record: ' + key);
      tombstoned.add(key);
    }
  }
}

function records(data) {
  return [
    ...data.places,
    ...data.reviewers,
    ...data.reviews,
    ...data.questions,
    ...data.reports,
    ...data.lists,
    ...data.notifications,
  ];
}

function objects(data) {
  return [
    ...data.places.map((x) => x.place_id),
    ...data.reviewers.map((x) => x.reviewer_id),
    ...data.reviews.map((x) => x.review_id),
    ...data.questions.map((x) => x.question_id),
    ...data.reports.map((x) => x.report_id),
    ...data.lists.map((x) => x.list_id),
    ...data.notifications.map((x) => x.notification_id),
  ];
}

function references(data) {
  return data.places.filter((p) => p.external_ref).map((p) => ({ ...p.external_ref }));
}

function assetReferences(data) {
  const out = [];
  for (const r of data.reviews) {
    if (!canSeeReview(data, r)) continue;
    for (const ph of r.photos) {
      out.push({
        object_type: 'review',
        object_id: r.review_id,
        asset_id: ph.asset_id,
      });
    }
  }
  return out;
}

module.exports = { validateSeed, records, objects, references, assetReferences };
