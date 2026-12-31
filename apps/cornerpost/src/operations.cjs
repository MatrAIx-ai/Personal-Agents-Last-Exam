'use strict';
const { fail, nonEmptyText, canSeeReview, nextMonotonicId, recordDeletion, cmpStr } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');
const { imageDimensions } = require('./image-dims.cjs');
const derive = require('./derive.cjs');

function attachReviewPhoto(ctx, data, reviewId, photoInput) {
  if (!ctx.assets?.add) fail('unsupported_capability', 'Photo attachment runtime is required to attach review photos.');
  const buf = Buffer.from(photoInput.base64, 'base64');
  const dims = imageDimensions(buf, photoInput.mime_type);
  if (!dims) fail('invalid_attachment', 'Photo bytes are not a valid PNG or JPEG image.');
  const ids = ctx.assets.add({
    object_type: 'review',
    object_id: reviewId,
    files: [
      {
        filename: photoInput.filename,
        mime_type: photoInput.mime_type,
        base64: photoInput.base64,
        sha256: photoInput.sha256,
        media: { image: { width: dims.width, height: dims.height } },
      },
    ],
  });
  const allPhotoIds = data.reviews.flatMap((r) => r.photos.map((p) => p.photo_id));
  const photoId = nextMonotonicId(data, 'photo', 'ph-', allPhotoIds);
  return {
    photo_id: photoId,
    asset_id: ids[0],
    caption: typeof photoInput.caption === 'string' ? photoInput.caption.trim() : '',
    credit: null,
  };
}

function handleTool(ctx, data, name, args = {}) {
  const now = ctx.virtual_now;
  log(ctx, name + '.started', { place_id: args.place_id || null, review_id: args.review_id || null });

  // ==================== READS (9) ====================
  if (name === 'cornerpost.places.search') {
    const q = (args.query || '').trim().toLowerCase();
    const areaQ = (args.area || '').trim().toLowerCase();
    let matches = data.places.filter((p) => {
      if (args.category && p.category !== args.category) return false;
      if (args.price_tier && p.price_tier !== args.price_tier) return false;
      if (args.open_only && p.status !== 'open') return false;
      if (areaQ && !p.area.toLowerCase().includes(areaQ)) return false;
      if (q) {
        const hay = [p.name, p.category, ...p.subcategories, p.area, p.address, p.description].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const summaries = matches.map((p) => derive.placeSummaryView(data, p));
    const sortBy = args.sort || 'rating';
    summaries.sort((a, b) => {
      if (sortBy === 'name') return cmpStr(a.name.toLowerCase(), b.name.toLowerCase()) || cmpStr(a.place_id, b.place_id);
      if (sortBy === 'reviews') {
        if (b.review_count !== a.review_count) return b.review_count - a.review_count;
        return (b.rating_average || 0) - (a.rating_average || 0) || cmpStr(a.place_id, b.place_id);
      }
      // Default: rating descending, then review count descending, then place_id
      const ra = a.rating_average === null ? -1 : a.rating_average;
      const rb = b.rating_average === null ? -1 : b.rating_average;
      if (rb !== ra) return rb - ra;
      if (b.review_count !== a.review_count) return b.review_count - a.review_count;
      return cmpStr(a.place_id, b.place_id);
    });

    // Facets over all matched listings
    const catCounts = new Map();
    const areaCounts = new Map();
    for (const s of summaries) {
      catCounts.set(s.category, (catCounts.get(s.category) || 0) + 1);
      areaCounts.set(s.area, (areaCounts.get(s.area) || 0) + 1);
    }

    const limit = args.limit ?? 20;
    const offset = args.offset ?? 0;
    const page = summaries.slice(offset, offset + limit);
    log(ctx, 'cornerpost.places.search.matched', { total: summaries.length, returned: page.length });
    return {
      data,
      result: {
        as_of: now,
        viewer: derive.viewerSummary(data),
        places: page,
        total: summaries.length,
        limit,
        offset,
        facets: {
          categories: [...catCounts.entries()].sort((a, b) => cmpStr(a[0], b[0])).map(([category, count]) => ({ category, count })),
          areas: [...areaCounts.entries()].sort((a, b) => cmpStr(a[0], b[0])).map(([area, count]) => ({ area, count })),
        },
      },
    };
  }

  if (name === 'cornerpost.places.get') {
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    return {
      data,
      result: { as_of: now, place: derive.placeDetailView(data, place) },
    };
  }

  if (name === 'cornerpost.reviews.list') {
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    const section = args.section || 'recommended';
    const sort = args.sort || 'relevant';
    const q = (args.query || '').trim().toLowerCase();
    let list = derive.visibleReviewsForPlace(data, place.place_id, section);
    if (args.stars !== undefined) list = list.filter((r) => r.rating === args.stars);
    if (q) {
      list = list.filter((r) => {
        const hay = [r.text, r.owner_reply?.text || '', ...r.photos.map((p) => p.caption)].join(' ').toLowerCase();
        return hay.includes(q);
      });
    }
    const sorted = derive.sortReviews(list, sort, now);
    const limit = args.limit ?? 10;
    const offset = args.offset ?? 0;
    const page = sorted.slice(offset, offset + limit).map((x) => derive.reviewView(data, x.review, now));
    return {
      data,
      result: {
        as_of: now,
        place_id: place.place_id,
        section,
        sort,
        reviews: page,
        total: sorted.length,
        limit,
        offset,
      },
    };
  }

  if (name === 'cornerpost.reviews.get') {
    const review = data.reviews.find((r) => r.review_id === args.review_id);
    if (!review || !canSeeReview(data, review)) fail('not_found', 'Review not found: ' + args.review_id);
    return {
      data,
      result: { as_of: now, review: derive.reviewView(data, review, now) },
    };
  }

  if (name === 'cornerpost.reviews.photo.get') {
    const review = data.reviews.find((r) => r.review_id === args.review_id);
    if (!review || !canSeeReview(data, review)) fail('not_found', 'Review not found: ' + args.review_id);
    const photo = review.photos.find((p) => p.photo_id === args.photo_id);
    if (!photo) fail('not_found', 'Photo not found on review ' + args.review_id + ': ' + args.photo_id);
    if (!ctx.assets?.read) fail('unsupported_capability', 'Attachment runtime required to read review photos.');
    const file = ctx.assets.read(photo.asset_id);
    return {
      data,
      result: {
        as_of: now,
        photo: {
          photo_id: photo.photo_id,
          asset_id: photo.asset_id,
          review_id: review.review_id,
          caption: photo.caption,
          credit: photo.credit,
          filename: file.filename,
          mime_type: file.mime_type,
          base64: file.base64,
          sha256: file.sha256,
          media: file.media || {},
        },
      },
    };
  }

  if (name === 'cornerpost.reviewers.get') {
    const reviewer = data.reviewers.find((u) => u.reviewer_id === args.reviewer_id);
    if (!reviewer) fail('not_found', 'Reviewer not found: ' + args.reviewer_id);
    const activeReviews = data.reviews.filter((r) => r.reviewer_id === reviewer.reviewer_id && r.status === 'active');
    const sorted = derive.sortReviews(activeReviews, 'newest', now);
    const counts = derive.reviewerCounts(data, reviewer.reviewer_id);
    const limit = args.limit ?? 20;
    const offset = args.offset ?? 0;
    const page = sorted.slice(offset, offset + limit).map((x) => derive.reviewView(data, x.review, now));
    return {
      data,
      result: {
        as_of: now,
        reviewer: {
          reviewer_id: reviewer.reviewer_id,
          display_name: reviewer.display_name,
          joined_at: reviewer.joined_at,
          area: reviewer.area,
          person_id: reviewer.person_id,
          review_count: counts.review_count,
          recommended_review_count: counts.recommended_review_count,
          not_recommended_review_count: counts.not_recommended_review_count,
          reviews: page,
          total_reviews: sorted.length,
        },
      },
    };
  }

  if (name === 'cornerpost.questions.list') {
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    const all = data.questions
      .filter((q) => q.place_id === place.place_id)
      .slice()
      .sort((a, b) => Date.parse(b.asked_at) - Date.parse(a.asked_at) || cmpStr(a.question_id, b.question_id));
    const limit = args.limit ?? 20;
    const offset = args.offset ?? 0;
    const page = all.slice(offset, offset + limit).map((q) => derive.questionView(data, q));
    return {
      data,
      result: {
        as_of: now,
        place_id: place.place_id,
        questions: page,
        total: all.length,
        limit,
        offset,
      },
    };
  }

  if (name === 'cornerpost.lists.list') {
    const sorted = data.lists
      .slice()
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at) || cmpStr(a.list_id, b.list_id));
    return {
      data,
      result: {
        as_of: now,
        viewer: derive.viewerSummary(data),
        lists: sorted.map(derive.listSummaryView),
      },
    };
  }

  if (name === 'cornerpost.lists.get') {
    const list = data.lists.find((l) => l.list_id === args.list_id);
    if (!list) fail('not_found', 'Saved list not found: ' + args.list_id);
    return {
      data,
      result: { as_of: now, list: derive.listDetailView(data, list) },
    };
  }

  // ==================== WRITES (13) ====================
  if (name === 'cornerpost.lists.create') {
    const listName = (args.name || '').trim();
    if (!nonEmptyText(listName, 100)) fail('invalid_arguments', 'List name must be 1 to 100 non-whitespace characters.');
    if (data.lists.some((l) => l.name.toLowerCase() === listName.toLowerCase())) {
      fail('already_exists', 'A saved list with that name already exists.');
    }
    const listId = nextMonotonicId(data, 'list', 'lst-', data.lists.map((l) => l.list_id));
    const record = {
      list_id: listId,
      name: listName,
      description: typeof args.description === 'string' ? args.description.trim() : '',
      created_at: now,
      updated_at: now,
      items: [],
      created_by_request_id: args.request_id,
      updated_by_request_id: args.request_id,
    };
    data.lists.push(record);
    log(ctx, 'cornerpost.lists.create.prepared', { list_id: listId });
    return { data, result: { list: derive.listSummaryView(record) } };
  }

  if (name === 'cornerpost.lists.update') {
    const list = data.lists.find((l) => l.list_id === args.list_id);
    if (!list) fail('not_found', 'Saved list not found: ' + args.list_id);
    if (args.name === undefined && args.description === undefined) {
      fail('invalid_arguments', 'Provide name or description to update.');
    }
    if (args.name !== undefined) {
      const nextName = args.name.trim();
      if (!nonEmptyText(nextName, 100)) fail('invalid_arguments', 'List name must be 1 to 100 non-whitespace characters.');
      if (data.lists.some((l) => l.list_id !== list.list_id && l.name.toLowerCase() === nextName.toLowerCase())) {
        fail('already_exists', 'Another saved list already uses that name.');
      }
      list.name = nextName;
    }
    if (args.description !== undefined) {
      list.description = args.description.trim();
    }
    list.updated_at = now;
    list.updated_by_request_id = args.request_id;
    return { data, result: { list: derive.listSummaryView(list) } };
  }

  if (name === 'cornerpost.lists.delete') {
    const idx = data.lists.findIndex((l) => l.list_id === args.list_id);
    if (idx === -1) fail('not_found', 'Saved list not found: ' + args.list_id);
    data.lists.splice(idx, 1);
    recordDeletion(data, { kind: 'list', id: args.list_id, deleted_at: now, request_id: args.request_id });
    return { data, result: { deleted_list_id: args.list_id } };
  }

  if (name === 'cornerpost.lists.item.add') {
    const list = data.lists.find((l) => l.list_id === args.list_id);
    if (!list) fail('not_found', 'Saved list not found: ' + args.list_id);
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    if (list.items.some((it) => it.place_id === args.place_id)) {
      fail('already_in_list', 'Listing ' + args.place_id + ' is already saved in list ' + args.list_id + '.');
    }
    const note = typeof args.note === 'string' ? args.note.trim() : '';
    const item = {
      place_id: place.place_id,
      added_at: now,
      note,
      note_updated_at: note ? now : null,
      added_by_request_id: args.request_id,
      note_updated_by_request_id: note ? args.request_id : null,
    };
    list.items.push(item);
    list.updated_at = now;
    list.updated_by_request_id = args.request_id;
    return {
      data,
      result: { list_id: list.list_id, item: derive.listDetailItemView(data, item) },
    };
  }

  if (name === 'cornerpost.lists.item.remove') {
    const list = data.lists.find((l) => l.list_id === args.list_id);
    if (!list) fail('not_found', 'Saved list not found: ' + args.list_id);
    const idx = list.items.findIndex((it) => it.place_id === args.place_id);
    if (idx === -1) fail('not_found', 'Listing ' + args.place_id + ' is not in list ' + args.list_id + '.');
    list.items.splice(idx, 1);
    list.updated_at = now;
    list.updated_by_request_id = args.request_id;
    return {
      data,
      result: { list_id: list.list_id, removed_place_id: args.place_id },
    };
  }

  if (name === 'cornerpost.lists.item.note') {
    const list = data.lists.find((l) => l.list_id === args.list_id);
    if (!list) fail('not_found', 'Saved list not found: ' + args.list_id);
    const item = list.items.find((it) => it.place_id === args.place_id);
    if (!item) fail('not_found', 'Listing ' + args.place_id + ' is not in list ' + args.list_id + '.');
    item.note = args.note.trim();
    item.note_updated_at = now;
    item.note_updated_by_request_id = args.request_id;
    list.updated_at = now;
    list.updated_by_request_id = args.request_id;
    return {
      data,
      result: { list_id: list.list_id, item: derive.listDetailItemView(data, item) },
    };
  }

  if (name === 'cornerpost.reviews.create') {
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    const body = (args.text || '').trim();
    if (!nonEmptyText(body, 5000)) fail('invalid_arguments', 'Review text must be non-empty.');
    const existing = data.reviews.find((r) => r.place_id === place.place_id && r.reviewer_id === data.user_reviewer_id);
    if (existing) {
      fail(
        'already_reviewed',
        'Account already has a review (' + existing.review_id + ') on this listing; use cornerpost.reviews.update to edit it.'
      );
    }
    const reviewId = nextMonotonicId(data, 'review', 'rv-', data.reviews.map((r) => r.review_id));
    const photos = [];
    if (args.photo) {
      photos.push(attachReviewPhoto(ctx, data, reviewId, args.photo));
    }
    const record = {
      review_id: reviewId,
      place_id: place.place_id,
      reviewer_id: data.user_reviewer_id,
      rating: args.rating,
      text: body,
      posted_at: now,
      edited_at: null,
      edit_history: [],
      recommended: true,
      status: 'active',
      removed_at: null,
      removed_reason: null,
      photos,
      owner_reply: null,
      created_by_request_id: args.request_id,
      created_by_event_id: null,
      edited_by_request_id: null,
      edited_by_event_id: null,
      removed_by_event_id: null,
      recommendation_changed_by_event_id: null,
    };
    data.reviews.push(record);
    const agg = derive.placeAggregates(data, place.place_id);
    log(ctx, 'cornerpost.reviews.create.prepared', { review_id: reviewId, place_id: place.place_id });
    return {
      data,
      result: {
        review: derive.reviewView(data, record, now),
        place_rating_average: agg.rating_average,
        place_review_count: agg.review_count,
      },
    };
  }

  if (name === 'cornerpost.reviews.update') {
    const review = data.reviews.find((r) => r.review_id === args.review_id);
    if (!review) fail('not_found', 'Review not found: ' + args.review_id);
    if (review.reviewer_id !== data.user_reviewer_id) {
      fail('not_author', 'Only the author of this review can edit it.');
    }
    if (review.status !== 'active') {
      fail('invalid_state', 'Removed reviews cannot be edited.');
    }
    const removeIds = Array.isArray(args.remove_photo_ids) ? [...new Set(args.remove_photo_ids)] : [];
    if (args.rating === undefined && args.text === undefined && args.photo === undefined && !removeIds.length) {
      fail('invalid_arguments', 'Provide at least one field to update.');
    }
    const nextRating = args.rating !== undefined ? args.rating : review.rating;
    const nextText = args.text !== undefined ? args.text.trim() : review.text;
    if (!nonEmptyText(nextText, 5000)) fail('invalid_arguments', 'Review text must be non-empty.');

    const textOrRatingChanged = nextRating !== review.rating || nextText !== review.text;
    if (!textOrRatingChanged && !removeIds.length && !args.photo) {
      fail('invalid_arguments', 'No changes detected; update rating, text, or photos.');
    }

    // Validate photo removals and photo count limit BEFORE mutating review state.
    for (const pid of removeIds) {
      if (!review.photos.some((p) => p.photo_id === pid)) {
        fail('not_found', 'Photo ' + pid + ' is not attached to review ' + review.review_id + '.');
      }
    }
    const remainingPhotoCount = review.photos.length - removeIds.length;
    if (args.photo && remainingPhotoCount >= 4) {
      fail('invalid_arguments', 'A review can hold at most 4 photos.');
    }

    const addedPhoto = args.photo ? attachReviewPhoto(ctx, data, review.review_id, args.photo) : null;

    if (textOrRatingChanged) {
      review.edit_history.push({
        rating: review.rating,
        text: review.text,
        edited_at: review.edited_at || review.posted_at,
        request_id: args.request_id,
        event_id: null,
      });
      review.rating = nextRating;
      review.text = nextText;
    }
    if (removeIds.length) {
      review.photos = review.photos.filter((p) => !removeIds.includes(p.photo_id));
      for (const pid of removeIds) {
        recordDeletion(data, { kind: 'photo', id: pid, deleted_at: now, request_id: args.request_id });
      }
    }
    if (addedPhoto) {
      review.photos.push(addedPhoto);
    }
    review.edited_at = now;
    review.edited_by_request_id = args.request_id;
    const agg = derive.placeAggregates(data, review.place_id);
    return {
      data,
      result: {
        review: derive.reviewView(data, review, now),
        place_rating_average: agg.rating_average,
        place_review_count: agg.review_count,
      },
    };
  }

  if (name === 'cornerpost.reviews.delete') {
    const idx = data.reviews.findIndex((r) => r.review_id === args.review_id);
    if (idx === -1) fail('not_found', 'Review not found: ' + args.review_id);
    const review = data.reviews[idx];
    if (review.reviewer_id !== data.user_reviewer_id) {
      fail('not_author', 'Only the author of this review can delete it.');
    }
    if (review.status !== 'active') {
      fail('invalid_state', 'Removed reviews cannot be deleted.');
    }
    const placeId = review.place_id;
    data.reviews.splice(idx, 1);
    recordDeletion(data, { kind: 'review', id: review.review_id, deleted_at: now, request_id: args.request_id });
    for (const ph of review.photos) {
      recordDeletion(data, { kind: 'photo', id: ph.photo_id, deleted_at: now, request_id: args.request_id });
    }
    // Also clean any reports referencing this deleted user review.
    data.reports = data.reports.filter((rp) => rp.review_id !== review.review_id);
    const agg = derive.placeAggregates(data, placeId);
    return {
      data,
      result: {
        deleted_review_id: review.review_id,
        place_id: placeId,
        place_rating_average: agg.rating_average,
        place_review_count: agg.review_count,
      },
    };
  }

  if (name === 'cornerpost.reviews.report') {
    const review = data.reviews.find((r) => r.review_id === args.review_id && r.status === 'active');
    if (!review) fail('not_found', 'Review not found: ' + args.review_id);
    if (review.reviewer_id === data.user_reviewer_id) {
      fail('invalid_arguments', 'You cannot report your own review.');
    }
    if (data.reports.some((rp) => rp.review_id === review.review_id && rp.status === 'open')) {
      fail('already_reported', 'An open report already exists for review ' + review.review_id + '.');
    }
    const reportId = nextMonotonicId(data, 'report', 'rp-', data.reports.map((rp) => rp.report_id));
    const record = {
      report_id: reportId,
      review_id: review.review_id,
      reason: args.reason,
      detail: typeof args.detail === 'string' ? args.detail.trim() : '',
      status: 'open',
      outcome: null,
      resolution_note: null,
      created_at: now,
      resolved_at: null,
      withdrawn_at: null,
      created_by_request_id: args.request_id,
      resolved_by_event_id: null,
      withdrawn_by_request_id: null,
    };
    data.reports.push(record);
    return { data, result: { report: derive.reportView(record) } };
  }

  if (name === 'cornerpost.reviews.report.withdraw') {
    const report = data.reports.find((rp) => rp.report_id === args.report_id);
    if (!report) fail('not_found', 'Report not found: ' + args.report_id);
    if (report.status !== 'open') {
      fail('report_closed', 'Report ' + report.report_id + ' is already ' + report.status + ' and cannot be withdrawn.');
    }
    report.status = 'withdrawn';
    report.withdrawn_at = now;
    report.withdrawn_by_request_id = args.request_id;
    return { data, result: { report: derive.reportView(report) } };
  }

  if (name === 'cornerpost.questions.ask') {
    const place = data.places.find((p) => p.place_id === args.place_id);
    if (!place) fail('not_found', 'Listing not found: ' + args.place_id);
    const body = (args.text || '').trim();
    if (!nonEmptyText(body, 1200)) fail('invalid_arguments', 'Question text must be non-empty.');
    const userReviewer = data.reviewers.find((u) => u.reviewer_id === data.user_reviewer_id);
    const questionId = nextMonotonicId(data, 'question', 'qn-', data.questions.map((q) => q.question_id));
    const record = {
      question_id: questionId,
      place_id: place.place_id,
      author: {
        kind: 'user',
        reviewer_id: data.user_reviewer_id,
        display_name: userReviewer ? userReviewer.display_name : 'Account User',
      },
      text: body,
      asked_at: now,
      answers: [],
      created_by_request_id: args.request_id,
    };
    data.questions.push(record);
    return { data, result: { question: derive.questionView(data, record) } };
  }

  if (name === 'cornerpost.questions.delete') {
    const idx = data.questions.findIndex((q) => q.question_id === args.question_id);
    if (idx === -1) fail('not_found', 'Question not found: ' + args.question_id);
    const q = data.questions[idx];
    const isMine = q.author.kind === 'user' || q.author.reviewer_id === data.user_reviewer_id;
    if (!isMine) fail('not_author', 'Only the author of this question can delete it.');
    data.questions.splice(idx, 1);
    recordDeletion(data, { kind: 'question', id: q.question_id, deleted_at: now, request_id: args.request_id });
    for (const a of q.answers) {
      recordDeletion(data, { kind: 'answer', id: a.answer_id, deleted_at: now, request_id: args.request_id });
    }
    return {
      data,
      result: { deleted_question_id: q.question_id, place_id: q.place_id },
    };
  }

  fail('not_found', 'Unknown Cornerpost operation: ' + name);
}

module.exports = { handleTool };
