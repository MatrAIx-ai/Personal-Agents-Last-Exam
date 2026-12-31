#!/usr/bin/env node
'use strict';
// Generates Cornerpost's tools.json, schemas, and contribution/contribution.json
// from one source of truth, and copies shared PALE schemas + Mail's router-message contract.
// Pass --check to verify generated files are up to date.
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const RUNTIME_DIR = process.env.PALE_RUNTIME_ROOT
  ? path.resolve(process.env.PALE_RUNTIME_ROOT)
  : path.resolve(APP, '../../runtime');
const REPO = path.resolve(RUNTIME_DIR, '..');
const checkOnly = process.argv.includes('--check');

const ISO_OFFSET = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$';
const ID_PAT = '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$';

const str = (extra = {}) => ({ type: 'string', ...extra });
const idStr = () => ({ type: 'string', pattern: ID_PAT });
const tsStr = () => ({ type: 'string', format: 'date-time', pattern: ISO_OFFSET });
const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
  ...extra,
});

const VERSION = obj({
  epoch: { type: 'integer', minimum: 1 },
  revision: { type: 'integer', minimum: 0 },
});

const CATEGORY_SLUG = { type: 'string', pattern: '^[a-z][a-z0-9_]{1,40}$' };
const PRICE_ENUM = ['$', '$$', '$$$', '$$$$'];
const PLACE_STATUS_ENUM = ['open', 'closed', 'temporarily_closed'];
const REVIEW_SECTION_ENUM = ['recommended', 'not_recommended'];
const REVIEW_SORT_ENUM = ['relevant', 'newest', 'highest', 'lowest'];
const REPORT_REASON_ENUM = ['spam', 'fake_or_paid', 'conflict_of_interest', 'harassment', 'wrong_business', 'other'];
const REPORT_STATUS_ENUM = ['open', 'resolved', 'withdrawn'];
const REPORT_OUTCOME_ENUM = ['removed', 'kept'];

const EXTERNAL_REF = obj({
  app_id: str({ minLength: 1, maxLength: 64 }),
  account_id: str({ minLength: 1, maxLength: 80 }),
  object_type: str({ minLength: 1, maxLength: 64 }),
  object_id: str({ minLength: 1, maxLength: 100 }),
});

const HOURS = obj({
  mon: str({ minLength: 1, maxLength: 40 }),
  tue: str({ minLength: 1, maxLength: 40 }),
  wed: str({ minLength: 1, maxLength: 40 }),
  thu: str({ minLength: 1, maxLength: 40 }),
  fri: str({ minLength: 1, maxLength: 40 }),
  sat: str({ minLength: 1, maxLength: 40 }),
  sun: str({ minLength: 1, maxLength: 40 }),
});

const PLACE_HISTORY_ENTRY = obj({
  change_id: idStr(),
  changed_at: tsStr(),
  fields: { type: 'array', items: str({ minLength: 1, maxLength: 40 }), minItems: 1 },
  summary: str({ minLength: 1, maxLength: 300 }),
  event_id: nullable(idStr()),
});

const PLACE_RECORD = obj({
  place_id: idStr(),
  name: str({ minLength: 1, maxLength: 140 }),
  category: CATEGORY_SLUG,
  subcategories: { type: 'array', items: str({ minLength: 1, maxLength: 60 }), minItems: 1, maxItems: 6 },
  area: str({ minLength: 1, maxLength: 80 }),
  address: str({ minLength: 1, maxLength: 200 }),
  phone: str({ minLength: 1, maxLength: 40 }),
  website: nullable(str({ minLength: 1, maxLength: 200 })),
  price_tier: { type: 'string', enum: PRICE_ENUM },
  hours: HOURS,
  status: { type: 'string', enum: PLACE_STATUS_ENUM },
  claimed: { type: 'boolean' },
  created_at: tsStr(),
  description: str({ minLength: 1, maxLength: 800 }),
  cover_photo: nullable(str({ minLength: 1, maxLength: 120 })),
  gallery_photos: { type: 'array', items: str({ minLength: 1, maxLength: 120 }), maxItems: 8 },
  external_ref: nullable(EXTERNAL_REF),
  history: { type: 'array', items: PLACE_HISTORY_ENTRY },
});

const REVIEWER_RECORD = obj({
  reviewer_id: idStr(),
  display_name: str({ minLength: 1, maxLength: 80 }),
  joined_at: tsStr(),
  area: str({ minLength: 1, maxLength: 80 }),
  person_id: nullable(idStr()),
});

const REVIEW_PHOTO_RECORD = obj({
  photo_id: idStr(),
  asset_id: idStr(),
  caption: str({ maxLength: 240 }),
  credit: nullable(str({ maxLength: 200 })),
});

const EDIT_HISTORY_ENTRY = obj({
  rating: { type: 'integer', minimum: 1, maximum: 5 },
  text: str({ minLength: 1, maxLength: 5000 }),
  edited_at: tsStr(),
  request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  event_id: nullable(idStr()),
}, ['rating', 'text', 'edited_at']);

const OWNER_REPLY = obj({
  reply_id: idStr(),
  text: str({ minLength: 1, maxLength: 2500 }),
  replied_at: tsStr(),
  event_id: nullable(idStr()),
});

const REVIEW_RECORD = obj({
  review_id: idStr(),
  place_id: idStr(),
  reviewer_id: idStr(),
  rating: { type: 'integer', minimum: 1, maximum: 5 },
  text: str({ minLength: 1, maxLength: 5000 }),
  posted_at: tsStr(),
  edited_at: nullable(tsStr()),
  edit_history: { type: 'array', items: EDIT_HISTORY_ENTRY },
  recommended: { type: 'boolean' },
  status: { type: 'string', enum: ['active', 'removed'] },
  removed_at: nullable(tsStr()),
  removed_reason: nullable(str({ minLength: 1, maxLength: 120 })),
  photos: { type: 'array', items: REVIEW_PHOTO_RECORD, maxItems: 4 },
  owner_reply: nullable(OWNER_REPLY),
  created_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  created_by_event_id: nullable(idStr()),
  edited_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  edited_by_event_id: nullable(idStr()),
  removed_by_event_id: nullable(idStr()),
  recommendation_changed_by_event_id: nullable(idStr()),
}, [
  'review_id', 'place_id', 'reviewer_id', 'rating', 'text', 'posted_at', 'edited_at',
  'edit_history', 'recommended', 'status', 'removed_at', 'removed_reason', 'photos',
  'owner_reply', 'created_by_request_id', 'created_by_event_id',
]);

const QUESTION_AUTHOR = obj({
  kind: { type: 'string', enum: ['user', 'reviewer', 'owner'] },
  reviewer_id: nullable(idStr()),
  display_name: str({ minLength: 1, maxLength: 100 }),
});

const ANSWER_RECORD = obj({
  answer_id: idStr(),
  author: QUESTION_AUTHOR,
  text: str({ minLength: 1, maxLength: 2500 }),
  answered_at: tsStr(),
  event_id: nullable(idStr()),
});

const QUESTION_RECORD = obj({
  question_id: idStr(),
  place_id: idStr(),
  author: QUESTION_AUTHOR,
  text: str({ minLength: 1, maxLength: 1200 }),
  asked_at: tsStr(),
  answers: { type: 'array', items: ANSWER_RECORD },
  created_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
});

const REPORT_RECORD = obj({
  report_id: idStr(),
  review_id: idStr(),
  reason: { type: 'string', enum: REPORT_REASON_ENUM },
  detail: str({ maxLength: 1000 }),
  status: { type: 'string', enum: REPORT_STATUS_ENUM },
  outcome: nullable({ type: 'string', enum: REPORT_OUTCOME_ENUM }),
  resolution_note: nullable(str({ maxLength: 500 })),
  created_at: tsStr(),
  resolved_at: nullable(tsStr()),
  withdrawn_at: nullable(tsStr()),
  created_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  resolved_by_event_id: nullable(idStr()),
  withdrawn_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
}, [
  'report_id', 'review_id', 'reason', 'detail', 'status', 'outcome', 'resolution_note',
  'created_at', 'resolved_at', 'withdrawn_at', 'created_by_request_id', 'resolved_by_event_id',
]);

const LIST_ITEM_RECORD = obj({
  place_id: idStr(),
  added_at: tsStr(),
  note: str({ maxLength: 2000 }),
  note_updated_at: nullable(tsStr()),
  added_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  note_updated_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
}, ['place_id', 'added_at', 'note', 'note_updated_at', 'added_by_request_id']);

const LIST_RECORD = obj({
  list_id: idStr(),
  name: str({ minLength: 1, maxLength: 100 }),
  description: str({ maxLength: 400 }),
  created_at: tsStr(),
  updated_at: tsStr(),
  items: { type: 'array', items: LIST_ITEM_RECORD },
  created_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
  updated_by_request_id: nullable(str({ minLength: 1, maxLength: 120 })),
}, ['list_id', 'name', 'description', 'created_at', 'updated_at', 'items', 'created_by_request_id']);

const NOTIFICATION_RECORD = obj({
  notification_id: idStr(),
  kind: { type: 'string', enum: ['owner_reply', 'question_answered', 'report_resolved'] },
  object_type: { type: 'string', enum: ['review', 'question', 'report'] },
  object_id: idStr(),
  place_id: idStr(),
  title: str({ minLength: 1, maxLength: 200 }),
  text: str({ minLength: 1, maxLength: 2000 }),
  created_at: tsStr(),
  email_notices: { type: 'boolean' },
  event_id: idStr(),
});

const APPLIED_EVENT_RECORD = obj({
  event_id: idStr(),
  operation: str({ minLength: 1, maxLength: 80 }),
  at: tsStr(),
});

const DELETED_RECORD = obj({
  kind: { type: 'string', enum: ['list', 'review', 'question', 'answer', 'photo'] },
  id: idStr(),
  deleted_at: tsStr(),
  request_id: nullable(str({ minLength: 1, maxLength: 120 })),
});

const ID_COUNTERS = obj({
  list: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  review: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  photo: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  question: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  report: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  notification: { type: 'integer', minimum: 0, maximum: 1000000000000 },
  change: { type: 'integer', minimum: 0, maximum: 1000000000000 },
}, []);

// ---- Seed Schema ----
const seedSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Cornerpost business seed and state data',
  ...obj({
    account_id: idStr(),
    owner_person_id: idStr(),
    user_reviewer_id: idStr(),
    settings: obj({
      email_notices: { type: 'boolean' },
    }),
    places: { type: 'array', items: PLACE_RECORD },
    reviewers: { type: 'array', items: REVIEWER_RECORD },
    reviews: { type: 'array', items: REVIEW_RECORD },
    questions: { type: 'array', items: QUESTION_RECORD },
    reports: { type: 'array', items: REPORT_RECORD },
    lists: { type: 'array', items: LIST_RECORD },
    notifications: { type: 'array', items: NOTIFICATION_RECORD },
    applied_event_ids: { type: 'array', items: APPLIED_EVENT_RECORD },
    deleted_records: { type: 'array', items: DELETED_RECORD },
    id_counters: ID_COUNTERS,
  }, [
    'account_id', 'owner_person_id', 'user_reviewer_id', 'settings', 'places',
    'reviewers', 'reviews', 'questions', 'reports', 'lists', 'notifications', 'applied_event_ids',
  ]),
};

// ---- Events Schema (8 incoming operations) ----
const eventEnvelope = (op, payloadSchema) => obj({
  event_id: idStr(),
  at: tsStr(),
  operation: { const: op },
  payload: payloadSchema,
});

const eventsSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Cornerpost scenario events',
  oneOf: [
    eventEnvelope('cornerpost.review.added', obj({
      place_id: idStr(),
      review: obj({
        review_id: idStr(),
        reviewer_id: idStr(),
        rating: { type: 'integer', minimum: 1, maximum: 5 },
        text: str({ minLength: 1, maxLength: 5000 }),
        posted_at: tsStr(),
        recommended: { type: 'boolean' },
        photos: { type: 'array', items: REVIEW_PHOTO_RECORD, maxItems: 4 },
      }, ['review_id', 'reviewer_id', 'rating', 'text', 'recommended']),
    })),
    eventEnvelope('cornerpost.review.edited', obj({
      review_id: idStr(),
      rating: { type: 'integer', minimum: 1, maximum: 5 },
      text: str({ minLength: 1, maxLength: 5000 }),
      edited_at: tsStr(),
    }, ['review_id', 'rating', 'text'])),
    eventEnvelope('cornerpost.review.removed', obj({
      review_id: idStr(),
      reason: str({ minLength: 1, maxLength: 120 }),
    })),
    eventEnvelope('cornerpost.review.recommendation_changed', obj({
      review_id: idStr(),
      recommended: { type: 'boolean' },
    })),
    eventEnvelope('cornerpost.owner.replied', obj({
      review_id: idStr(),
      reply_id: idStr(),
      text: str({ minLength: 1, maxLength: 2500 }),
      replied_at: tsStr(),
    }, ['review_id', 'reply_id', 'text'])),
    eventEnvelope('cornerpost.place.updated', obj({
      place_id: idStr(),
      patch: obj({
        name: str({ minLength: 1, maxLength: 140 }),
        phone: str({ minLength: 1, maxLength: 40 }),
        website: nullable(str({ minLength: 1, maxLength: 200 })),
        address: str({ minLength: 1, maxLength: 200 }),
        area: str({ minLength: 1, maxLength: 80 }),
        hours: HOURS,
        price_tier: { type: 'string', enum: PRICE_ENUM },
        status: { type: 'string', enum: PLACE_STATUS_ENUM },
        claimed: { type: 'boolean' },
        description: str({ minLength: 1, maxLength: 800 }),
      }, []),
      summary: str({ minLength: 1, maxLength: 300 }),
    }, ['place_id', 'patch'])),
    eventEnvelope('cornerpost.question.answered', obj({
      question_id: idStr(),
      answer_id: idStr(),
      author: obj({
        kind: { type: 'string', enum: ['owner', 'reviewer'] },
        reviewer_id: nullable(idStr()),
        display_name: str({ minLength: 1, maxLength: 100 }),
      }, ['kind']),
      text: str({ minLength: 1, maxLength: 2500 }),
      answered_at: tsStr(),
    }, ['question_id', 'answer_id', 'author', 'text'])),
    eventEnvelope('cornerpost.report.resolved', obj({
      report_id: idStr(),
      outcome: { type: 'string', enum: REPORT_OUTCOME_ENUM },
      resolution_note: str({ maxLength: 500 }),
    }, ['report_id', 'outcome'])),
  ],
};

const VIEWER_SUMMARY = obj({
  reviewer_id: idStr(),
  display_name: str(),
  area: str(),
});

// ---- Shared View Output Shapes for Tools ----
const PLACE_SUMMARY = obj({
  place_id: idStr(),
  name: str(),
  category: CATEGORY_SLUG,
  subcategories: { type: 'array', items: str() },
  area: str(),
  address: str(),
  phone: str(),
  website: nullable(str()),
  price_tier: { type: 'string', enum: PRICE_ENUM },
  hours: HOURS,
  status: { type: 'string', enum: PLACE_STATUS_ENUM },
  claimed: { type: 'boolean' },
  created_at: tsStr(),
  description: str(),
  cover_photo: nullable(str()),
  external_ref: nullable(EXTERNAL_REF),
  rating_average: nullable({ type: 'number', minimum: 1, maximum: 5 }),
  review_count: { type: 'integer', minimum: 0 },
  not_recommended_count: { type: 'integer', minimum: 0 },
  question_count: { type: 'integer', minimum: 0 },
  saved_in_list_ids: { type: 'array', items: idStr() },
});

const SAVED_IN_LIST_ITEM = obj({
  list_id: idStr(),
  name: str(),
  note: str(),
  added_at: tsStr(),
});

const RATING_DIST = obj({
  '1': { type: 'integer', minimum: 0 },
  '2': { type: 'integer', minimum: 0 },
  '3': { type: 'integer', minimum: 0 },
  '4': { type: 'integer', minimum: 0 },
  '5': { type: 'integer', minimum: 0 },
});

const PLACE_DETAIL = obj({
  ...PLACE_SUMMARY.properties,
  gallery_photos: { type: 'array', items: str() },
  history: { type: 'array', items: PLACE_HISTORY_ENTRY },
  rating_distribution: RATING_DIST,
  my_review_id: nullable(idStr()),
  my_removed_review_id: nullable(idStr()),
  saved_in_lists: { type: 'array', items: SAVED_IN_LIST_ITEM },
});

const REVIEWER_SUMMARY = obj({
  reviewer_id: idStr(),
  display_name: str(),
  joined_at: tsStr(),
  area: str(),
  review_count: { type: 'integer', minimum: 0 },
  person_id: nullable(idStr()),
});

const REPORT_VIEW = obj({
  report_id: idStr(),
  review_id: idStr(),
  reason: { type: 'string', enum: REPORT_REASON_ENUM },
  detail: str(),
  status: { type: 'string', enum: REPORT_STATUS_ENUM },
  outcome: nullable({ type: 'string', enum: REPORT_OUTCOME_ENUM }),
  resolution_note: nullable(str()),
  created_at: tsStr(),
  resolved_at: nullable(tsStr()),
  withdrawn_at: nullable(tsStr()),
});

// Declared here because it embeds the report view above.
Object.assign(PLACE_DETAIL.properties, {
  my_removed_reports: { type: 'array', items: obj({ reviewer_name: str(), report: REPORT_VIEW }) },
});
PLACE_DETAIL.required.push('my_removed_reports');

const REVIEW_VIEW = obj({
  review_id: idStr(),
  place_id: idStr(),
  place_name: str(),
  place_category: CATEGORY_SLUG,
  place_area: str(),
  reviewer: REVIEWER_SUMMARY,
  rating: { type: 'integer', minimum: 1, maximum: 5 },
  text: str(),
  posted_at: tsStr(),
  edited_at: nullable(tsStr()),
  edit_history: { type: 'array', items: EDIT_HISTORY_ENTRY },
  recommended: { type: 'boolean' },
  status: { type: 'string', enum: ['active', 'removed'] },
  removed_at: nullable(tsStr()),
  removed_reason: nullable(str()),
  photos: { type: 'array', items: REVIEW_PHOTO_RECORD },
  owner_reply: nullable(OWNER_REPLY),
  is_mine: { type: 'boolean' },
  my_report: nullable(REPORT_VIEW),
  relevance_score: { type: 'integer', minimum: 0 },
});

const QUESTION_VIEW = obj({
  question_id: idStr(),
  place_id: idStr(),
  author: QUESTION_AUTHOR,
  text: str(),
  asked_at: tsStr(),
  is_mine: { type: 'boolean' },
  answers: { type: 'array', items: ANSWER_RECORD },
});

const LIST_SUMMARY = obj({
  list_id: idStr(),
  name: str(),
  description: str(),
  created_at: tsStr(),
  updated_at: tsStr(),
  item_count: { type: 'integer', minimum: 0 },
  place_ids: { type: 'array', items: idStr() },
});

const LIST_DETAIL_ITEM = obj({
  place_id: idStr(),
  added_at: tsStr(),
  note: str(),
  note_updated_at: nullable(tsStr()),
  place: PLACE_SUMMARY,
});

const LIST_DETAIL = obj({
  list_id: idStr(),
  name: str(),
  description: str(),
  created_at: tsStr(),
  updated_at: tsStr(),
  items: { type: 'array', items: LIST_DETAIL_ITEM },
});

const PHOTO_UPLOAD_INPUT = obj({
  filename: str({ minLength: 1, maxLength: 160 }),
  mime_type: { type: 'string', enum: ['image/png', 'image/jpeg'] },
  base64: str({ minLength: 16, maxLength: 1398104 }),
  sha256: str({ pattern: '^[a-f0-9]{64}$' }),
  caption: str({ maxLength: 240 }),
}, ['filename', 'mime_type', 'base64', 'sha256']);

const readOut = (props) => obj({
  status: { const: 'ok' },
  app_id: { const: 'cornerpost' },
  version: VERSION,
  as_of: tsStr(),
  ...props,
});

const writeOut = (props) => ({
  type: 'object',
  properties: {
    status: { const: 'committed' },
    app_id: { const: 'cornerpost' },
    version: VERSION,
    duplicate: { type: 'boolean' },
    ...props,
  },
  required: ['status', 'app_id', 'version', ...Object.keys(props)],
  additionalProperties: false,
});

const writeIn = (props, required = []) => obj({
  ...props,
  request_id: str({ minLength: 1, maxLength: 120 }),
  expected_version: VERSION,
}, [...required, 'request_id', 'expected_version']);

// ---- All 22 Agent-Facing MCP Business Tools ----
const tools = [
  // Reads (9)
  {
    name: 'cornerpost.places.search',
    read_only: true,
    scope: 'places:read',
    resource_target: 'place',
    description: 'Search local business listings by category, free-text query, area label, price tier, or open status. Returns computed rating averages and review counts from visible recommended reviews.',
    inputSchema: obj({
      category: CATEGORY_SLUG,
      query: str({ maxLength: 200 }),
      area: str({ maxLength: 80 }),
      price_tier: { type: 'string', enum: PRICE_ENUM },
      open_only: { type: 'boolean' },
      sort: { type: 'string', enum: ['rating', 'reviews', 'name'] },
      limit: { type: 'integer', minimum: 1, maximum: 100 },
      offset: { type: 'integer', minimum: 0 },
    }, []),
    outputSchema: readOut({
      viewer: VIEWER_SUMMARY,
      places: { type: 'array', items: PLACE_SUMMARY },
      total: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', minimum: 1 },
      offset: { type: 'integer', minimum: 0 },
      facets: obj({
        categories: { type: 'array', items: obj({ category: CATEGORY_SLUG, count: { type: 'integer', minimum: 0 } }) },
        areas: { type: 'array', items: obj({ area: str(), count: { type: 'integer', minimum: 0 } }) },
      }),
    }),
  },
  {
    name: 'cornerpost.places.get',
    read_only: true,
    scope: 'places:read',
    resource_target: 'place',
    description: 'Get full business listing details including hours, contact info, open/closed and claimed status, creation date, dated change history, external reference, computed rating average/distribution, and saved-list notes.',
    inputSchema: obj({ place_id: idStr() }),
    outputSchema: readOut({ place: PLACE_DETAIL }),
  },
  {
    name: 'cornerpost.reviews.list',
    read_only: true,
    scope: 'reviews:read',
    resource_target: 'review',
    description: 'List visible reviews for a business listing in either the recommended (default) or not_recommended section, sorted by relevant (default), newest, highest, or lowest, with optional keyword and star filters.',
    inputSchema: obj({
      place_id: idStr(),
      section: { type: 'string', enum: REVIEW_SECTION_ENUM },
      sort: { type: 'string', enum: REVIEW_SORT_ENUM },
      query: str({ maxLength: 200 }),
      stars: { type: 'integer', minimum: 1, maximum: 5 },
      limit: { type: 'integer', minimum: 1, maximum: 100 },
      offset: { type: 'integer', minimum: 0 },
    }, ['place_id']),
    outputSchema: readOut({
      place_id: idStr(),
      section: { type: 'string', enum: REVIEW_SECTION_ENUM },
      sort: { type: 'string', enum: REVIEW_SORT_ENUM },
      reviews: { type: 'array', items: REVIEW_VIEW },
      total: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', minimum: 1 },
      offset: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'cornerpost.reviews.get',
    read_only: true,
    scope: 'reviews:read',
    resource_target: 'review',
    description: 'Get a single review with its edit history, photos, owner reply, reviewer profile summary, and the signed-in user report status if reported. Removed reviews remain visible here only to their author or reporter.',
    inputSchema: obj({ review_id: idStr() }),
    outputSchema: readOut({ review: REVIEW_VIEW }),
  },
  {
    name: 'cornerpost.reviews.photo.get',
    read_only: true,
    scope: 'reviews:read',
    resource_target: 'review',
    description: 'Retrieve verified image bytes, MIME type, SHA-256 hash, caption, and attribution for a review photo through Core resource access.',
    inputSchema: obj({
      review_id: idStr(),
      photo_id: idStr(),
    }),
    outputSchema: readOut({
      photo: obj({
        photo_id: idStr(),
        asset_id: idStr(),
        review_id: idStr(),
        caption: str(),
        credit: nullable(str()),
        filename: str(),
        mime_type: str(),
        base64: str(),
        sha256: str(),
        media: { type: 'object' },
      }),
    }),
  },
  {
    name: 'cornerpost.reviewers.get',
    read_only: true,
    scope: 'reviewers:read',
    resource_target: 'reviewer',
    description: 'Get a reviewer profile with join date, area, total visible review count, and chronological review history across listings.',
    inputSchema: obj({
      reviewer_id: idStr(),
      limit: { type: 'integer', minimum: 1, maximum: 100 },
      offset: { type: 'integer', minimum: 0 },
    }, ['reviewer_id']),
    outputSchema: readOut({
      reviewer: obj({
        reviewer_id: idStr(),
        display_name: str(),
        joined_at: tsStr(),
        area: str(),
        person_id: nullable(idStr()),
        review_count: { type: 'integer', minimum: 0 },
        recommended_review_count: { type: 'integer', minimum: 0 },
        not_recommended_review_count: { type: 'integer', minimum: 0 },
        reviews: { type: 'array', items: REVIEW_VIEW },
        total_reviews: { type: 'integer', minimum: 0 },
      }),
    }),
  },
  {
    name: 'cornerpost.questions.list',
    read_only: true,
    scope: 'questions:read',
    resource_target: 'question',
    description: 'List public questions and dated answers for a business listing.',
    inputSchema: obj({
      place_id: idStr(),
      limit: { type: 'integer', minimum: 1, maximum: 100 },
      offset: { type: 'integer', minimum: 0 },
    }, ['place_id']),
    outputSchema: readOut({
      place_id: idStr(),
      questions: { type: 'array', items: QUESTION_VIEW },
      total: { type: 'integer', minimum: 0 },
      limit: { type: 'integer', minimum: 1 },
      offset: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'cornerpost.lists.list',
    read_only: true,
    scope: 'lists:read',
    resource_target: 'list',
    description: 'List all saved lists owned by the account, including item counts and saved listing IDs.',
    inputSchema: obj({}, []),
    outputSchema: readOut({
      viewer: VIEWER_SUMMARY,
      lists: { type: 'array', items: LIST_SUMMARY },
    }),
  },
  {
    name: 'cornerpost.lists.get',
    read_only: true,
    scope: 'lists:read',
    resource_target: 'list',
    description: 'Get a saved list with its saved listings, private notes, and current listing summaries.',
    inputSchema: obj({ list_id: idStr() }),
    outputSchema: readOut({ list: LIST_DETAIL }),
  },

  // Writes (13)
  {
    name: 'cornerpost.lists.create',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Create a new saved list for bookmarking business listings with private notes.',
    inputSchema: writeIn({
      name: str({ minLength: 1, maxLength: 100 }),
      description: str({ maxLength: 400 }),
    }, ['name']),
    outputSchema: writeOut({ list: LIST_SUMMARY }),
  },
  {
    name: 'cornerpost.lists.update',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Rename a saved list or update its description.',
    inputSchema: writeIn({
      list_id: idStr(),
      name: str({ minLength: 1, maxLength: 100 }),
      description: str({ maxLength: 400 }),
    }, ['list_id']),
    outputSchema: writeOut({ list: LIST_SUMMARY }),
  },
  {
    name: 'cornerpost.lists.delete',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Delete a saved list and its saved items.',
    inputSchema: writeIn({ list_id: idStr() }, ['list_id']),
    outputSchema: writeOut({ deleted_list_id: idStr() }),
  },
  {
    name: 'cornerpost.lists.item.add',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Add a business listing to a saved list with an optional private note.',
    inputSchema: writeIn({
      list_id: idStr(),
      place_id: idStr(),
      note: str({ maxLength: 2000 }),
    }, ['list_id', 'place_id']),
    outputSchema: writeOut({
      list_id: idStr(),
      item: LIST_DETAIL_ITEM,
    }),
  },
  {
    name: 'cornerpost.lists.item.remove',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Remove a business listing from a saved list.',
    inputSchema: writeIn({
      list_id: idStr(),
      place_id: idStr(),
    }, ['list_id', 'place_id']),
    outputSchema: writeOut({
      list_id: idStr(),
      removed_place_id: idStr(),
    }),
  },
  {
    name: 'cornerpost.lists.item.note',
    read_only: false,
    scope: 'lists:write',
    resource_target: 'list',
    description: 'Set or update the private note on a listing saved in a list.',
    inputSchema: writeIn({
      list_id: idStr(),
      place_id: idStr(),
      note: str({ maxLength: 2000 }),
    }, ['list_id', 'place_id', 'note']),
    outputSchema: writeOut({
      list_id: idStr(),
      item: LIST_DETAIL_ITEM,
    }),
  },
  {
    name: 'cornerpost.reviews.create',
    read_only: false,
    scope: 'reviews:write',
    resource_target: 'review',
    description: 'Post the user account review on a business listing with optional photo. One review per account per listing; rejects a second review with already_reviewed pointing to cornerpost.reviews.update.',
    inputSchema: writeIn({
      place_id: idStr(),
      rating: { type: 'integer', minimum: 1, maximum: 5 },
      text: str({ minLength: 1, maxLength: 5000 }),
      photo: PHOTO_UPLOAD_INPUT,
    }, ['place_id', 'rating', 'text']),
    outputSchema: writeOut({
      review: REVIEW_VIEW,
      place_rating_average: nullable({ type: 'number', minimum: 1, maximum: 5 }),
      place_review_count: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'cornerpost.reviews.update',
    read_only: false,
    scope: 'reviews:write',
    resource_target: 'review',
    description: 'Edit the user account own active review, preserving prior text and rating in edit_history.',
    inputSchema: writeIn({
      review_id: idStr(),
      rating: { type: 'integer', minimum: 1, maximum: 5 },
      text: str({ minLength: 1, maxLength: 5000 }),
      photo: PHOTO_UPLOAD_INPUT,
      remove_photo_ids: { type: 'array', items: idStr(), maxItems: 4 },
    }, ['review_id']),
    outputSchema: writeOut({
      review: REVIEW_VIEW,
      place_rating_average: nullable({ type: 'number', minimum: 1, maximum: 5 }),
      place_review_count: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'cornerpost.reviews.delete',
    read_only: false,
    scope: 'reviews:write',
    resource_target: 'review',
    description: 'Delete the user account own review and recompute the listing average and review count.',
    inputSchema: writeIn({ review_id: idStr() }, ['review_id']),
    outputSchema: writeOut({
      deleted_review_id: idStr(),
      place_id: idStr(),
      place_rating_average: nullable({ type: 'number', minimum: 1, maximum: 5 }),
      place_review_count: { type: 'integer', minimum: 0 },
    }),
  },
  {
    name: 'cornerpost.reviews.report',
    read_only: false,
    scope: 'reviews:write',
    resource_target: 'report',
    description: 'Report another reviewer active review with a reason and optional detail.',
    inputSchema: writeIn({
      review_id: idStr(),
      reason: { type: 'string', enum: REPORT_REASON_ENUM },
      detail: str({ maxLength: 1000 }),
    }, ['review_id', 'reason']),
    outputSchema: writeOut({ report: REPORT_VIEW }),
  },
  {
    name: 'cornerpost.reviews.report.withdraw',
    read_only: false,
    scope: 'reviews:write',
    resource_target: 'report',
    description: 'Withdraw an open review report created by the user account. Rejects already resolved or withdrawn reports with report_closed.',
    inputSchema: writeIn({ report_id: idStr() }, ['report_id']),
    outputSchema: writeOut({ report: REPORT_VIEW }),
  },
  {
    name: 'cornerpost.questions.ask',
    read_only: false,
    scope: 'questions:write',
    resource_target: 'question',
    description: 'Post a public question on a business listing.',
    inputSchema: writeIn({
      place_id: idStr(),
      text: str({ minLength: 1, maxLength: 1200 }),
    }, ['place_id', 'text']),
    outputSchema: writeOut({ question: QUESTION_VIEW }),
  },
  {
    name: 'cornerpost.questions.delete',
    read_only: false,
    scope: 'questions:write',
    resource_target: 'question',
    description: 'Delete a public question posted by the user account.',
    inputSchema: writeIn({ question_id: idStr() }, ['question_id']),
    outputSchema: writeOut({
      deleted_question_id: idStr(),
      place_id: idStr(),
    }),
  },
];

// ---- State Schema (matches Core state envelope) ----
const stateSchema = JSON.parse(fs.readFileSync(path.join(REPO, 'apps/contacts/schemas/state.schema.json'), 'utf8'));
stateSchema.properties.app_id = { const: 'cornerpost' };

// ---- Contribution Declaration ----
const adminOps = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];
const eventTypes = [
  'cornerpost.review.added',
  'cornerpost.review.edited',
  'cornerpost.review.removed',
  'cornerpost.review.recommendation_changed',
  'cornerpost.owner.replied',
  'cornerpost.place.updated',
  'cornerpost.question.answered',
  'cornerpost.report.resolved',
];

const contribution = {
  schema_version: 'pale.app-contribution.v1',
  contract_revision: '0.4.0',
  app_id: 'cornerpost',
  app_categories: ['external'],
  runtime_manifest_ref: 'app.json',
  interfaces: [
    {
      interface_id: 'agent-mcp',
      transport: 'mcp.stdio',
      audience: ['agent'],
      status: 'implemented',
      entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map((t) => ({ name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent' })),
    },
    {
      interface_id: 'infra-mcp',
      transport: 'mcp.stdio',
      audience: ['infra'],
      status: 'implemented',
      entrypoint_ref: 'service.cjs --role infra',
      operations: adminOps.map((name) => ({ name, effect: 'admin', caller: 'infra' })),
    },
  ],
  state: {
    owner: 'app',
    isolation_keys: ['run_id', 'app_id'],
    seed_schema_ref: 'schemas/seed.schema.json',
    snapshot_includes_assets: true,
    reset_scope: 'app_instance',
    version_checks: 'implemented',
    idempotent_writes: 'implemented',
    concurrency_control: 'Per-App lock and optimistic epoch/revision check',
    commit_confirmation: 'committed + epoch/revision; failures preserve business state',
    outbox_atomic_with_business_state: 'unsupported',
  },
  events: {
    accepts: eventTypes.map((type) => ({ type, schema_ref: 'schemas/events.schema.json', status: 'implemented' })),
    emits: [],
    trigger_owner: 'task_and_infra',
  },
  shared_data: {
    identity_binding_ref: 'fixtures/binding.json',
    account_model_ref: 'schemas/seed.schema.json',
    cross_app_references: true,
    asset_catalog_refs: ['assets.catalog.json'],
  },
  gui_ref: 'gui.json',
  notification_channels: ['channel.email'],
  subscriptions: {
    business_owner: 'source_app',
    routing_owner: 'infra',
    task_binding_required: true,
    preferences_seed_ref: null,
    status: 'unsupported',
  },
  dependencies: {
    core_api: '1.2.0',
    required_apps: [],
    services: [],
  },
  extensions: [],
  asset_runtime: {
    implemented_descriptor_versions: ['pale.asset-descriptor.v1'],
    implemented_mime_types: [
      'image/png',
      'image/jpeg',
    ],
    implemented_storage_adapters: [
      'storage.file',
      'storage.inline',
    ],
    max_assets: 64,
    max_bundle_bytes: 1048576,
  },
  messaging: {
    publishes: [
      {
        channel: 'channel.email',
        schema_id: 'urn:pale:email-message:2',
        schema_ref: 'schemas/router-message.schema.json',
        status: 'implemented',
        event_type: 'org.pale.mail.notification.v1',
        payload_schema_id: 'urn:pale:email-payload:1',
      },
    ],
    receives: [],
    envelope: 'cloudevents/1.0',
  },
};

function writeOrCheck(filePath, content) {
  const text = typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n';
  if (checkOnly) {
    if (!fs.existsSync(filePath) || fs.readFileSync(filePath, 'utf8') !== text) {
      throw new Error('Generated contract out of date: ' + path.relative(APP, filePath));
    }
  } else {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, text);
  }
}

writeOrCheck(path.join(APP, 'tools.json'), tools);
writeOrCheck(path.join(APP, 'schemas/seed.schema.json'), seedSchema);
writeOrCheck(path.join(APP, 'schemas/events.schema.json'), eventsSchema);
writeOrCheck(path.join(APP, 'schemas/state.schema.json'), stateSchema);
writeOrCheck(path.join(APP, 'contribution/contribution.json'), contribution);

// Copy unmodified Mail router-message.schema.json
const mailWire = fs.readFileSync(path.join(REPO, 'examples/apps/mail/schemas/router-message.schema.json'), 'utf8');
writeOrCheck(path.join(APP, 'schemas/router-message.schema.json'), mailWire);

// Copy shared Core contract schemas
for (const name of ['asset-catalog', 'asset-descriptor', 'attachment-transfer', 'bundle', 'dataset', 'quality', 'resources']) {
  const src = fs.readFileSync(path.join(REPO, 'runtime/contracts/schemas', name + '.schema.json'), 'utf8');
  writeOrCheck(path.join(APP, 'schemas', name + '.schema.json'), src);
}

console.log((checkOnly ? 'CHECKED' : 'BUILT') + ': ' + tools.length + ' tools, schemas, and contribution.json.');
