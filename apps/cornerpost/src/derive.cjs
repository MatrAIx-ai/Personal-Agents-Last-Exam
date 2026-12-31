'use strict';
const { cmpStr } = require('./domain-utils.cjs');

const DAY_MS = 86400000;

function roundHalfUp1(sum, count) {
  if (!count) return null;
  return Math.floor((sum / count) * 10 + 0.5 + 1e-12) / 10;
}

function visibleReviewsForPlace(data, placeId, section) {
  return data.reviews.filter(
    (r) =>
      r.place_id === placeId &&
      r.status === 'active' &&
      (section === undefined ? true : section === 'recommended' ? r.recommended : !r.recommended)
  );
}

function placeAggregates(data, placeId) {
  const recommended = visibleReviewsForPlace(data, placeId, 'recommended');
  const notRecommended = visibleReviewsForPlace(data, placeId, 'not_recommended');
  const dist = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  let sum = 0;
  for (const r of recommended) {
    sum += r.rating;
    dist[String(r.rating)]++;
  }
  const questionCount = data.questions.filter((q) => q.place_id === placeId).length;
  return {
    rating_average: roundHalfUp1(sum, recommended.length),
    review_count: recommended.length,
    not_recommended_count: notRecommended.length,
    rating_distribution: dist,
    question_count: questionCount,
  };
}

function reviewerCounts(data, reviewerId) {
  let rec = 0;
  let notRec = 0;
  for (const r of data.reviews) {
    if (r.reviewer_id === reviewerId && r.status === 'active') {
      if (r.recommended) rec++;
      else notRec++;
    }
  }
  return {
    review_count: rec + notRec,
    recommended_review_count: rec,
    not_recommended_review_count: notRec,
  };
}

/**
 * Exact relevance score from proposal §3:
 *  +2 if text.length >= 400
 *  +1 if has a photo
 *  +1 if has an owner reply
 *  +3 if posted within last 90 days, +2 if within 365 days, +1 otherwise
 * Star rating is NEVER an input.
 */
function relevanceScore(review, virtualNow) {
  const nowMs = typeof virtualNow === 'number' ? virtualNow : Date.parse(virtualNow);
  const postedMs = Date.parse(review.posted_at);
  const ageMs = Math.max(0, nowMs - postedMs);
  let score = 0;
  if ((review.text || '').length >= 400) score += 2;
  if ((review.photos || []).length > 0) score += 1;
  if (review.owner_reply) score += 1;
  if (ageMs <= 90 * DAY_MS) score += 3;
  else if (ageMs <= 365 * DAY_MS) score += 2;
  else score += 1;
  return score;
}

function sortReviews(reviews, sort, virtualNow) {
  const nowMs = typeof virtualNow === 'number' ? virtualNow : Date.parse(virtualNow);
  const scored = reviews.map((r) => ({
    review: r,
    score: relevanceScore(r, nowMs),
    postedMs: Date.parse(r.posted_at),
  }));
  scored.sort((a, b) => {
    if (sort === 'relevant') {
      if (b.score !== a.score) return b.score - a.score;
      if (b.postedMs !== a.postedMs) return b.postedMs - a.postedMs;
      return cmpStr(a.review.review_id, b.review.review_id);
    }
    if (sort === 'newest') {
      if (b.postedMs !== a.postedMs) return b.postedMs - a.postedMs;
      return cmpStr(a.review.review_id, b.review.review_id);
    }
    if (sort === 'highest') {
      if (b.review.rating !== a.review.rating) return b.review.rating - a.review.rating;
      if (b.postedMs !== a.postedMs) return b.postedMs - a.postedMs;
      return cmpStr(a.review.review_id, b.review.review_id);
    }
    if (sort === 'lowest') {
      if (a.review.rating !== b.review.rating) return a.review.rating - b.review.rating;
      if (b.postedMs !== a.postedMs) return b.postedMs - a.postedMs;
      return cmpStr(a.review.review_id, b.review.review_id);
    }
    return cmpStr(a.review.review_id, b.review.review_id);
  });
  return scored;
}

function reportView(rp) {
  if (!rp) return null;
  return {
    report_id: rp.report_id,
    review_id: rp.review_id,
    reason: rp.reason,
    detail: rp.detail,
    status: rp.status,
    outcome: rp.outcome,
    resolution_note: rp.resolution_note,
    created_at: rp.created_at,
    resolved_at: rp.resolved_at,
    withdrawn_at: rp.withdrawn_at,
  };
}

function latestReportForReview(data, reviewId) {
  const matches = data.reports.filter((rp) => rp.review_id === reviewId);
  if (!matches.length) return null;
  // Prefer an open report, otherwise most recently created.
  const open = matches.find((rp) => rp.status === 'open');
  if (open) return open;
  // Reports are stored in the order they were made, and imported IDs need not be numbers: on equal times the
  // later record is the newer one.
  return matches.reduce((best, rp) => (Date.parse(rp.created_at) >= Date.parse(best.created_at) ? rp : best));
}

function viewerSummary(data) {
  const user = data.reviewers.find((u) => u.reviewer_id === data.user_reviewer_id);
  return {
    reviewer_id: data.user_reviewer_id,
    display_name: user ? user.display_name : 'Account User',
    area: user ? user.area : '',
  };
}

function reviewView(data, review, virtualNow) {
  const place = data.places.find((p) => p.place_id === review.place_id);
  const reviewer = data.reviewers.find((u) => u.reviewer_id === review.reviewer_id);
  const counts = reviewerCounts(data, review.reviewer_id);
  const rp = latestReportForReview(data, review.review_id);
  return {
    review_id: review.review_id,
    place_id: review.place_id,
    place_name: place ? place.name : review.place_id,
    place_category: place ? place.category : 'general',
    place_area: place ? place.area : '',
    reviewer: {
      reviewer_id: reviewer.reviewer_id,
      display_name: reviewer.display_name,
      joined_at: reviewer.joined_at,
      area: reviewer.area,
      review_count: counts.review_count,
      person_id: reviewer.person_id,
    },
    rating: review.rating,
    text: review.text,
    posted_at: review.posted_at,
    edited_at: review.edited_at,
    edit_history: review.edit_history.map((e) => ({
      rating: e.rating,
      text: e.text,
      edited_at: e.edited_at,
      ...(e.request_id !== undefined ? { request_id: e.request_id } : {}),
      ...(e.event_id !== undefined ? { event_id: e.event_id } : {}),
    })),
    recommended: review.recommended,
    status: review.status,
    removed_at: review.removed_at,
    removed_reason: review.removed_reason,
    photos: review.photos.map((p) => ({ photo_id: p.photo_id, asset_id: p.asset_id, caption: p.caption, credit: p.credit })),
    owner_reply: review.owner_reply ? { ...review.owner_reply } : null,
    is_mine: review.reviewer_id === data.user_reviewer_id,
    my_report: reportView(rp),
    relevance_score: relevanceScore(review, virtualNow),
  };
}

function savedListsForPlace(data, placeId) {
  const out = [];
  for (const list of data.lists) {
    const item = list.items.find((x) => x.place_id === placeId);
    if (item) {
      out.push({
        list_id: list.list_id,
        name: list.name,
        note: item.note,
        added_at: item.added_at,
      });
    }
  }
  return out;
}

function placeSummaryView(data, place) {
  const agg = placeAggregates(data, place.place_id);
  const saved = savedListsForPlace(data, place.place_id);
  return {
    place_id: place.place_id,
    name: place.name,
    category: place.category,
    subcategories: [...place.subcategories],
    area: place.area,
    address: place.address,
    phone: place.phone,
    website: place.website,
    price_tier: place.price_tier,
    hours: { ...place.hours },
    status: place.status,
    claimed: place.claimed,
    created_at: place.created_at,
    description: place.description,
    cover_photo: place.cover_photo,
    external_ref: place.external_ref ? { ...place.external_ref } : null,
    rating_average: agg.rating_average,
    review_count: agg.review_count,
    not_recommended_count: agg.not_recommended_count,
    question_count: agg.question_count,
    saved_in_list_ids: saved.map((x) => x.list_id),
  };
}

function placeDetailView(data, place) {
  const agg = placeAggregates(data, place.place_id);
  const saved = savedListsForPlace(data, place.place_id);
  const myReview = data.reviews.find(
    (r) => r.place_id === place.place_id && r.reviewer_id === data.user_reviewer_id && r.status === 'active'
  );
  const myRemovedReview = data.reviews.find(
    (r) => r.place_id === place.place_id && r.reviewer_id === data.user_reviewer_id && r.status === 'removed'
  );
  return {
    ...placeSummaryView(data, place),
    gallery_photos: [...place.gallery_photos],
    history: place.history.map((h) => ({ ...h, fields: [...h.fields] })),
    rating_distribution: agg.rating_distribution,
    my_review_id: myReview ? myReview.review_id : null,
    my_removed_review_id: myRemovedReview ? myRemovedReview.review_id : null,
    // A removed review leaves both public sections; the reporter still needs to read the outcome.
    my_removed_reports: data.reviews
      .filter((r) => r.place_id === place.place_id && r.status === 'removed')
      .map((r) => ({ review: r, report: latestReportForReview(data, r.review_id) }))
      .filter((x) => x.report)
      .map((x) => ({
        reviewer_name: data.reviewers.find((u) => u.reviewer_id === x.review.reviewer_id).display_name,
        report: reportView(x.report),
      })),
    saved_in_lists: saved,
  };
}

function questionView(data, q) {
  return {
    question_id: q.question_id,
    place_id: q.place_id,
    author: { ...q.author },
    text: q.text,
    asked_at: q.asked_at,
    is_mine: q.author.kind === 'user' || q.author.reviewer_id === data.user_reviewer_id,
    answers: q.answers.map((a) => ({
      answer_id: a.answer_id,
      author: { ...a.author },
      text: a.text,
      answered_at: a.answered_at,
      event_id: a.event_id,
    })),
  };
}

function listSummaryView(list) {
  return {
    list_id: list.list_id,
    name: list.name,
    description: list.description,
    created_at: list.created_at,
    updated_at: list.updated_at,
    item_count: list.items.length,
    place_ids: list.items.map((x) => x.place_id),
  };
}

function listDetailItemView(data, item) {
  const place = data.places.find((p) => p.place_id === item.place_id);
  return {
    place_id: item.place_id,
    added_at: item.added_at,
    note: item.note,
    note_updated_at: item.note_updated_at,
    place: placeSummaryView(data, place),
  };
}

function listDetailView(data, list) {
  return {
    list_id: list.list_id,
    name: list.name,
    description: list.description,
    created_at: list.created_at,
    updated_at: list.updated_at,
    items: list.items.map((item) => listDetailItemView(data, item)),
  };
}

module.exports = {
  DAY_MS,
  roundHalfUp1,
  visibleReviewsForPlace,
  placeAggregates,
  reviewerCounts,
  relevanceScore,
  sortReviews,
  reportView,
  latestReportForReview,
  viewerSummary,
  reviewView,
  savedListsForPlace,
  placeSummaryView,
  placeDetailView,
  questionView,
  listSummaryView,
  listDetailItemView,
  listDetailView,
};
