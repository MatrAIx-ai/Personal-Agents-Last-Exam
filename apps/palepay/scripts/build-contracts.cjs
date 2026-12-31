#!/usr/bin/env node
'use strict';
// Generates PalePay's canonical schemas, tools.json, contribution/contribution.json
// and fixtures/policies.json from one definition so contracts never drift.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CHECK_ONLY = process.argv.includes('--check');
const drifted = [];
const writeJson = (rel, obj) => {
  const full = path.join(ROOT, rel);
  const content = JSON.stringify(obj, null, 2) + '\n';
  if (CHECK_ONLY) {
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== content) {
      drifted.push(rel);
    }
    return;
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
};

// Keep every cent amount, fee calculation (15x) and cumulative balance safely within IEEE-754 integers.
const MAX_SAFE_CENTS = 100_000_000_000_000; // $1,000,000,000,000.00
const POS_CENTS = { type: 'integer', minimum: 1, maximum: MAX_SAFE_CENTS };
const NONNEG_CENTS = { type: 'integer', minimum: 0, maximum: MAX_SAFE_CENTS };
const DELTA_CENTS = { type: 'integer', minimum: -MAX_SAFE_CENTS, maximum: MAX_SAFE_CENTS };

const ID = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$' };
const ISO = { type: 'string', format: 'date-time' };
const NOTE = { type: 'string', minLength: 1, maxLength: 280 };
const AUDIENCE = { type: 'string', enum: ['public', 'friends', 'private'] };
const FUNDING = { type: 'string', enum: ['balance', 'bank'] };
const SPEED = { type: 'string', enum: ['standard', 'instant'] };
const NULLABLE = (s) => ({ anyOf: [s, { type: 'null' }] });
const OBJ = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

const VERSION = OBJ({
  epoch: { type: 'integer', minimum: 1 },
  revision: { type: 'integer', minimum: 0 },
});

const EXTERNAL_REF = OBJ({
  app_id: ID,
  account_id: ID,
  object_type: { type: 'string', minLength: 1, maxLength: 80 },
  object_id: ID,
});

const LINKED_BANK = OBJ({
  bank_account_id: ID,
  bank_name: { type: 'string', minLength: 1, maxLength: 120 },
  account_type: { type: 'string', enum: ['checking', 'savings'] },
  last4: { type: 'string', pattern: '^\\d{4}$' },
});

const SETTINGS = OBJ({
  default_audience: AUDIENCE,
  email_notices: { type: 'boolean' },
  approval_mode: { type: 'string', enum: ['none', 'required'] },
});
const SETTINGS_HISTORY_ENTRY = OBJ({
  superseded_at: ISO,
  default_audience: AUDIENCE,
  email_notices: { type: 'boolean' },
});

const PROFILE = OBJ({
  profile_id: ID,
  handle: { type: 'string', pattern: '^[a-z0-9][a-z0-9._-]{1,39}$' },
  display_name: { type: 'string', minLength: 1, maxLength: 80 },
  person_id: NULLABLE(ID),
  joined_at: ISO,
  avatar: NULLABLE({ type: 'string', pattern: '^avatars/[a-z0-9._-]+\\.(jpg|jpeg|png|webp)$' }),
  bio: NULLABLE({ type: 'string', maxLength: 160 }),
});
const PROFILE_HISTORY_ENTRY = OBJ({
  superseded_at: ISO,
  display_name: { type: 'string', minLength: 1, maxLength: 80 },
  handle: { type: 'string', pattern: '^[a-z0-9][a-z0-9._-]{1,39}$' },
});
const PROFILE_STORED = {
  ...PROFILE,
  properties: {
    ...PROFILE.properties,
    profile_history: { type: 'array', items: PROFILE_HISTORY_ENTRY },
  },
};

const FRIENDSHIP = {
  type: 'object',
  properties: {
    pair: { type: 'array', items: ID, minItems: 2, maxItems: 2, uniqueItems: true },
    since: ISO,
    requested_at: NULLABLE(ISO),
    requested_source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  },
  required: ['pair', 'since'],
  additionalProperties: false,
};
const FRIENDSHIP_HISTORY_ENTRY = {
  type: 'object',
  properties: {
    pair: { type: 'array', items: ID, minItems: 2, maxItems: 2, uniqueItems: true },
    since: ISO,
    removed_at: ISO,
    requested_at: NULLABLE(ISO),
    requested_source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  },
  required: ['pair', 'since', 'removed_at'],
  additionalProperties: false,
};

const PENDING_FRIEND = OBJ({
  profile_id: ID,
  sent_at: ISO,
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
});
const PENDING_FRIEND_HISTORY_ENTRY = OBJ({
  profile_id: ID,
  sent_at: ISO,
  removed_at: ISO,
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
});

const BLOCK = OBJ({
  blocker_profile_id: ID,
  blocked_profile_id: ID,
  blocked_at: ISO,
});
const BLOCK_HISTORY_ENTRY = OBJ({
  blocker_profile_id: ID,
  blocked_profile_id: ID,
  blocked_at: ISO,
  unblocked_at: ISO,
});

const PAYMENT = OBJ({
  payment_id: ID,
  direction: { type: 'string', enum: ['outgoing', 'incoming', 'third_party'] },
  from_profile_id: ID,
  to_profile_id: ID,
  amount_cents: POS_CENTS,
  note: NOTE,
  audience: AUDIENCE,
  funding_source: NULLABLE(FUNDING),
  completed_at: ISO,
  viewers_at_send: { type: 'array', items: ID, uniqueItems: true },
  payment_request_id: NULLABLE(ID),
  split_id: NULLABLE(ID),
  external_ref: NULLABLE(EXTERNAL_REF),
  preview_id: NULLABLE(ID),
  approval_id: NULLABLE(ID),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  source_event_id: NULLABLE(ID),
});
const VISIBILITY_HISTORY_ENTRY = OBJ({
  superseded_at: NULLABLE(ISO),
  audience: NULLABLE(AUDIENCE),
});
const PAYMENT_STORED = {
  ...PAYMENT,
  properties: {
    ...PAYMENT.properties,
    visibility_history: { type: 'array', items: VISIBILITY_HISTORY_ENTRY },
    consumed_approval_ids: { type: 'array', items: ID, uniqueItems: true },
  },
};

const PAYMENT_REQUEST = OBJ({
  payment_request_id: ID,
  direction: { type: 'string', enum: ['outgoing', 'incoming'] },
  requester_profile_id: ID,
  recipient_profile_id: ID,
  amount_cents: POS_CENTS,
  note: NOTE,
  status: { type: 'string', enum: ['open', 'paid', 'declined', 'canceled'] },
  created_at: ISO,
  updated_at: ISO,
  paid_at: NULLABLE(ISO),
  declined_at: NULLABLE(ISO),
  canceled_at: NULLABLE(ISO),
  reminded_at: NULLABLE(ISO),
  reminder_count: { type: 'integer', minimum: 0 },
  payment_id: NULLABLE(ID),
  split_id: NULLABLE(ID),
  external_ref: NULLABLE(EXTERNAL_REF),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  source_event_id: NULLABLE(ID),
});
const PAYMENT_REQUEST_STORED = {
  ...PAYMENT_REQUEST,
  properties: {
    ...PAYMENT_REQUEST.properties,
    reminder_times: { type: 'array', items: NULLABLE(ISO) },
  },
};

const SPLIT_SHARE = OBJ({
  profile_id: ID,
  amount_cents: POS_CENTS,
  payment_request_id: ID,
});

const SPLIT_HISTORY_SHARE = {
  type: 'object',
  properties: {
    profile_id: ID,
    amount_cents: POS_CENTS,
    payment_request_id: ID,
    note: NOTE,
  },
  required: ['profile_id', 'amount_cents', 'payment_request_id', 'note'],
  additionalProperties: false,
};

const SPLIT_HISTORY_ENTRY = {
  type: 'object',
  properties: {
    superseded_at: ISO,
    updated_at: ISO,
    total_cents: POS_CENTS,
    self_share_cents: NONNEG_CENTS,
    note: NOTE,
    shares: { type: 'array', items: SPLIT_HISTORY_SHARE, minItems: 1 },
    excluded_request_ids: { type: 'array', items: ID, uniqueItems: true },
    paid_request_ids: { type: 'array', items: ID, uniqueItems: true },
  },
  required: ['superseded_at', 'updated_at', 'total_cents', 'self_share_cents', 'note', 'shares'],
  additionalProperties: false,
};

const SPLIT = {
  type: 'object',
  properties: {
    split_id: ID,
    title: { type: 'string', minLength: 1, maxLength: 120 },
    note: NOTE,
    mode: { type: 'string', enum: ['equal', 'stated'] },
    total_cents: POS_CENTS,
    include_self: { type: 'boolean' },
    self_share_cents: NONNEG_CENTS,
    self_position: { type: 'integer', minimum: 0 },
    status: { type: 'string', enum: ['open', 'settled', 'canceled'] },
    created_at: ISO,
    updated_at: ISO,
    canceled_at: NULLABLE(ISO),
    shares: { type: 'array', items: SPLIT_SHARE, minItems: 1 },
    excluded_request_ids: { type: 'array', items: ID, uniqueItems: true },
    paid_request_ids: { type: 'array', items: ID, uniqueItems: true },
    history: { type: 'array', items: SPLIT_HISTORY_ENTRY },
    external_ref: NULLABLE(EXTERNAL_REF),
    source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  },
  required: [
    'split_id',
    'title',
    'note',
    'mode',
    'total_cents',
    'include_self',
    'self_share_cents',
    'self_position',
    'status',
    'created_at',
    'updated_at',
    'canceled_at',
    'shares',
    'external_ref',
    'source_request_id',
  ],
  additionalProperties: false,
};

const TRANSFER = OBJ({
  transfer_id: ID,
  speed: SPEED,
  amount_cents: POS_CENTS,
  fee_cents: NONNEG_CENTS,
  net_cents: POS_CENTS,
  bank_account_id: ID,
  status: { type: 'string', enum: ['pending', 'completed', 'failed', 'canceled'] },
  created_at: ISO,
  estimated_by: ISO,
  completed_at: NULLABLE(ISO),
  failed_at: NULLABLE(ISO),
  canceled_at: NULLABLE(ISO),
  failure_reason: NULLABLE({ type: 'string', minLength: 1, maxLength: 120 }),
  preview_id: NULLABLE(ID),
  approval_id: NULLABLE(ID),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  source_event_id: NULLABLE(ID),
});
const TRANSFER_STORED = {
  ...TRANSFER,
  properties: {
    ...TRANSFER.properties,
    consumed_approval_ids: { type: 'array', items: ID, uniqueItems: true },
  },
};

const PREVIEW = OBJ({
  preview_id: ID,
  kind: { type: 'string', enum: ['payment', 'request_accept', 'transfer'] },
  status: { type: 'string', enum: ['open', 'consumed'] },
  created_at: ISO,
  consumed_at: NULLABLE(ISO),
  counterparty_profile_id: NULLABLE(ID),
  payment_request_id: NULLABLE(ID),
  speed: NULLABLE(SPEED),
  amount_cents: POS_CENTS,
  fee_cents: NONNEG_CENTS,
  net_cents: POS_CENTS,
  note: NULLABLE(NOTE),
  audience: NULLABLE(AUDIENCE),
  funding_source: NULLABLE(FUNDING),
  external_ref: NULLABLE(EXTERNAL_REF),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
});
const PREVIEW_STORED = {
  ...PREVIEW,
  properties: {
    ...PREVIEW.properties,
    stale_at: ISO,
  },
};

const NOTE_MATCH = {
  anyOf: [
    OBJ({ exact: { type: 'string', minLength: 1, maxLength: 280 } }),
    OBJ({ any: { const: true } }),
  ],
};

// Loose structural shape for scripted match in events/seed; exact per-kind field
// rules (omitted required fields, disallowed fields, fee check) are validated in
// src/approvals.cjs so invalid grants fail with invalid_event as required.
const APPROVAL_MATCH = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: ['payment', 'request_accept', 'transfer'] },
    amount_cents: POS_CENTS,
    counterparty_profile_id: ID,
    payment_request_id: ID,
    funding_source: FUNDING,
    audience: AUDIENCE,
    note: NOTE_MATCH,
    speed: SPEED,
    fee_cents: NONNEG_CENTS,
  },
  required: ['kind', 'amount_cents'],
  additionalProperties: false,
};

const APPROVAL = OBJ({
  approval_id: ID,
  type: { type: 'string', enum: ['confirmation', 'scripted'] },
  decision: { type: 'string', enum: ['granted', 'denied'] },
  by_person_id: ID,
  recorded_at: ISO,
  preview_id: NULLABLE(ID),
  match: NULLABLE(APPROVAL_MATCH),
  status: { type: 'string', enum: ['active', 'used', 'voided'] },
  used_at: NULLABLE(ISO),
  used_by_object_id: NULLABLE(ID),
  voided_at: NULLABLE(ISO),
  voided_by_approval_id: NULLABLE(ID),
  source_event_id: NULLABLE(ID),
});

const LEDGER_ENTRY = OBJ({
  entry_id: ID,
  account: FUNDING,
  delta_cents: DELTA_CENTS,
  kind: {
    type: 'string',
    enum: [
      'opening',
      'payment_out',
      'payment_in',
      'transfer_out',
      'transfer_fee',
      'transfer_in',
      'transfer_refund',
    ],
  },
  at: ISO,
  object_type: NULLABLE({ type: 'string', enum: ['payment', 'transfer'] }),
  object_id: NULLABLE(ID),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
  source_event_id: NULLABLE(ID),
});

const NOTIFICATION = OBJ({
  notification_id: ID,
  type: {
    type: 'string',
    enum: [
      'payment_received',
      'request_received',
      'request_paid',
      'request_declined',
      'transfer_failed',
    ],
  },
  created_at: ISO,
  email_notices: { type: 'boolean' },
  object_type: { type: 'string', enum: ['payment', 'request', 'transfer'] },
  object_id: ID,
  title: { type: 'string', minLength: 1, maxLength: 200 },
  text: { type: 'string', minLength: 1, maxLength: 20000 },
  source_event_id: ID,
});

const COUNTERS = OBJ({
  payment: { type: 'integer', minimum: 1 },
  request: { type: 'integer', minimum: 1 },
  split: { type: 'integer', minimum: 1 },
  transfer: { type: 'integer', minimum: 1 },
  preview: { type: 'integer', minimum: 1 },
  ledger: { type: 'integer', minimum: 1 },
  notification: { type: 'integer', minimum: 1 },
});

// ---- 1. Seed schema ----
const seedSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:palepay:seed:1',
  title: 'PalePay account state / seed',
  ...OBJ({
    account_id: ID,
    owner_person_id: ID,
    owner_profile_id: ID,
    linked_bank: LINKED_BANK,
    settings: SETTINGS,
    profiles: { type: 'array', items: PROFILE_STORED, minItems: 1 },
    friendships: { type: 'array', items: FRIENDSHIP },
    pending_friend_requests: { type: 'array', items: PENDING_FRIEND },
    blocks: { type: 'array', items: BLOCK },
    payments: { type: 'array', items: PAYMENT_STORED },
    requests: { type: 'array', items: PAYMENT_REQUEST_STORED },
    splits: { type: 'array', items: SPLIT },
    transfers: { type: 'array', items: TRANSFER_STORED },
    previews: { type: 'array', items: PREVIEW_STORED },
    approvals: { type: 'array', items: APPROVAL },
    ledger: { type: 'array', items: LEDGER_ENTRY, minItems: 2 },
    notifications: { type: 'array', items: NOTIFICATION },
    applied_events: { type: 'array', items: ID, uniqueItems: true },
    counters: COUNTERS,
  }),
};
seedSchema.properties.applied_event_log = {
  type: 'array',
  items: OBJ({ event_id: ID, at: ISO }),
};
seedSchema.properties.counter_bumps = {
  type: 'array',
  items: OBJ({
    key: { type: 'string', enum: ['payment', 'request', 'split', 'transfer', 'preview', 'ledger', 'notification'] },
    prev_value: { type: 'integer', minimum: 1 },
    at: ISO,
  }),
};
seedSchema.properties.blocks_history = {
  type: 'array',
  items: BLOCK_HISTORY_ENTRY,
};
seedSchema.properties.friendships_history = {
  type: 'array',
  items: FRIENDSHIP_HISTORY_ENTRY,
};
seedSchema.properties.pending_friend_requests_history = {
  type: 'array',
  items: PENDING_FRIEND_HISTORY_ENTRY,
};
seedSchema.properties.settings_history = {
  type: 'array',
  items: SETTINGS_HISTORY_ENTRY,
};
seedSchema.properties.history_version = {
  type: 'integer',
  const: 2,
};

// ---- 2. State schema ----
const stateSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    schema: { const: 'pale.app-state.v1' },
    schema_version: { const: 1 },
    package_version: { const: '1.0.0' },
    core_api_version: { const: '1.2.0' },
    app_id: { const: 'palepay' },
    run_id: { type: 'string', pattern: '^[-a-zA-Z0-9_]{1,80}$' },
    epoch: { type: 'integer', minimum: 1 },
    revision: { type: 'integer', minimum: 0 },
    profile: { type: 'string' },
    next_id: { type: 'integer', minimum: 1 },
    virtual_now: ISO,
    initial_virtual_now: ISO,
    binding: {
      type: 'object',
      properties: {
        people: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              person_id: { type: 'string' },
              name: { type: 'string' },
            },
            required: ['person_id'],
            additionalProperties: false,
          },
        },
        accounts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              app_id: { type: 'string' },
              account_id: { type: 'string' },
              owner_person_id: { type: 'string' },
            },
            required: ['app_id', 'account_id', 'owner_person_id'],
            additionalProperties: false,
          },
        },
        objects: {
          type: 'object',
          additionalProperties: { type: 'array', items: { type: 'string' } },
        },
      },
      required: ['people', 'accounts', 'objects'],
      additionalProperties: false,
    },
    policies: {
      type: 'object',
      additionalProperties: {
        type: 'object',
        properties: {
          allow: { type: 'array', items: { type: 'string' }, uniqueItems: true },
          constraints: {
            type: 'object',
            additionalProperties: {
              type: 'object',
              properties: {
                ids: { type: 'array', items: { type: 'string' } },
                fields: { type: 'array', items: { type: 'string' } },
              },
              required: [],
              additionalProperties: false,
            },
          },
        },
        required: ['allow', 'constraints'],
        additionalProperties: false,
      },
    },
    initial_data: { $ref: 'seed.schema.json' },
    data: { $ref: 'seed.schema.json' },
    receipts: { type: 'object' },
    audit: { type: 'array', items: { type: 'object' } },
    resources: { $ref: 'resources.schema.json' },
    initial_resources: { $ref: 'resources.schema.json' },
  },
  required: [
    'schema',
    'schema_version',
    'package_version',
    'core_api_version',
    'app_id',
    'run_id',
    'epoch',
    'revision',
    'profile',
    'next_id',
    'virtual_now',
    'binding',
    'policies',
    'initial_data',
    'data',
    'receipts',
    'audit',
    'resources',
    'initial_resources',
  ],
  additionalProperties: false,
};

// ---- 3. Events schema (10 declared operations) ----
const eventEnvelope = (operation, payload) =>
  OBJ({
    event_id: ID,
    at: ISO,
    operation: { const: operation },
    payload,
  });

const eventsSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:pale:palepay:events:1',
  title: 'PalePay incoming events',
  oneOf: [
    eventEnvelope(
      'palepay.payment.received',
      OBJ(
        {
          payment_id: ID,
          from_profile_id: ID,
          amount_cents: POS_CENTS,
          note: NOTE,
          audience: AUDIENCE,
          external_ref: NULLABLE(EXTERNAL_REF),
        },
        ['payment_id', 'from_profile_id', 'amount_cents', 'note', 'audience']
      )
    ),
    eventEnvelope(
      'palepay.request.received',
      OBJ(
        {
          payment_request_id: ID,
          from_profile_id: ID,
          amount_cents: POS_CENTS,
          note: NOTE,
          external_ref: NULLABLE(EXTERNAL_REF),
        },
        ['payment_request_id', 'from_profile_id', 'amount_cents', 'note']
      )
    ),
    eventEnvelope(
      'palepay.request.paid',
      OBJ(
        {
          payment_request_id: ID,
          payer_profile_id: ID,
          amount_cents: POS_CENTS,
          payment_id: ID,
          audience: AUDIENCE,
        },
        ['payment_request_id', 'payer_profile_id', 'amount_cents', 'payment_id']
      )
    ),
    eventEnvelope(
      'palepay.request.declined',
      OBJ({ payment_request_id: ID })
    ),
    eventEnvelope(
      'palepay.request.canceled_by_sender',
      OBJ({ payment_request_id: ID })
    ),
    eventEnvelope(
      'palepay.transfer.completed',
      OBJ({ transfer_id: ID })
    ),
    eventEnvelope(
      'palepay.transfer.failed',
      OBJ({
        transfer_id: ID,
        reason: { type: 'string', minLength: 1, maxLength: 120 },
      })
    ),
    eventEnvelope(
      'palepay.friend.added',
      OBJ({ profile_id: ID })
    ),
    eventEnvelope(
      'palepay.profile.updated',
      OBJ({
        profile_id: ID,
        patch: OBJ(
          {
            display_name: { type: 'string', minLength: 1, maxLength: 80 },
            handle: { type: 'string', pattern: '^[a-z0-9][a-z0-9._-]{1,39}$' },
          },
          []
        ),
      })
    ),
    eventEnvelope(
      'palepay.approval.recorded',
      OBJ(
        {
          approval_id: ID,
          type: { type: 'string', enum: ['confirmation', 'scripted'] },
          decision: { type: 'string', enum: ['granted', 'denied'] },
          by_person_id: ID,
          preview_id: ID,
          match: APPROVAL_MATCH,
        },
        ['approval_id', 'type', 'decision', 'by_person_id']
      )
    ),
  ],
};

// ---- 4. Tool view schemas & 30 Agent tools ----
const PERSON_SUMMARY = OBJ({
  profile_id: ID,
  handle: { type: 'string', minLength: 1 },
  display_name: { type: 'string', minLength: 1 },
  person_id: NULLABLE(ID),
  joined_at: ISO,
  avatar: NULLABLE({ type: 'string' }),
  bio: NULLABLE({ type: 'string' }),
  is_self: { type: 'boolean' },
  is_friend: { type: 'boolean' },
  friend_request_pending: { type: 'boolean' },
  is_blocked: { type: 'boolean' },
  blocked_by_them: { type: 'boolean' },
  mutual_friends_count: { type: 'integer', minimum: 0 },
});

const PERSON_DETAIL = OBJ({
  ...PERSON_SUMMARY.properties,
  mutual_friend_ids: { type: 'array', items: ID },
});

const MINI_PERSON = OBJ({
  profile_id: ID,
  handle: { type: 'string', minLength: 1 },
  display_name: { type: 'string', minLength: 1 },
  avatar: NULLABLE({ type: 'string' }),
});

const PAYMENT_VIEW = OBJ({
  ...PAYMENT.properties,
  from_profile: MINI_PERSON,
  to_profile: MINI_PERSON,
  current_viewers: { type: 'array', items: ID },
  viewer_count: { type: 'integer', minimum: 0 },
  can_change_visibility: { type: 'boolean' },
});

const REQUEST_VIEW = OBJ({
  ...PAYMENT_REQUEST.properties,
  requester_profile: MINI_PERSON,
  recipient_profile: MINI_PERSON,
});

const SPLIT_SHARE_VIEW = OBJ({
  profile_id: ID,
  profile: MINI_PERSON,
  amount_cents: { type: 'integer', minimum: 1 },
  payment_request_id: ID,
  status: { type: 'string', enum: ['open', 'paid', 'declined', 'canceled'] },
  paid_at: NULLABLE(ISO),
  payment_id: NULLABLE(ID),
});

const SPLIT_VIEW = OBJ({
  split_id: ID,
  title: { type: 'string', minLength: 1 },
  note: NOTE,
  mode: { type: 'string', enum: ['equal', 'stated'] },
  total_cents: { type: 'integer', minimum: 1 },
  include_self: { type: 'boolean' },
  self_share_cents: { type: 'integer', minimum: 0 },
  self_position: { type: 'integer', minimum: 0 },
  status: { type: 'string', enum: ['open', 'settled', 'canceled'] },
  created_at: ISO,
  updated_at: ISO,
  canceled_at: NULLABLE(ISO),
  paid_cents: { type: 'integer', minimum: 0 },
  unpaid_cents: { type: 'integer', minimum: 0 },
  shares: { type: 'array', items: SPLIT_SHARE_VIEW },
  external_ref: NULLABLE(EXTERNAL_REF),
  source_request_id: NULLABLE({ type: 'string', minLength: 1 }),
});

const PREVIEW_VIEW = OBJ({
  ...PREVIEW.properties,
  approval_required: { type: 'boolean' },
  counterparty_profile: NULLABLE(MINI_PERSON),
});

const FEE_SCHEDULE = OBJ({
  currency: { const: 'USD' },
  standard_fee_cents: { const: 0 },
  standard_estimated_days: { const: 3 },
  instant_fee_bps: { const: 150 },
  instant_min_fee_cents: { const: 25 },
  instant_max_fee_cents: { const: 1500 },
  instant_min_amount_cents: { const: 100 },
});

const readOut = (props) =>
  OBJ({
    status: { const: 'ok' },
    app_id: { const: 'palepay' },
    version: VERSION,
    ...props,
  });

const writeOut = (props) =>
  OBJ({
    status: { const: 'committed' },
    app_id: { const: 'palepay' },
    version: VERSION,
    ...props,
  });

const writeIn = (props = {}, required = []) =>
  OBJ(
    {
      request_id: { type: 'string', minLength: 1, maxLength: 150 },
      expected_version: VERSION,
      ...props,
    },
    ['request_id', 'expected_version', ...required]
  );

const tool = (name, read_only, scope, resource_target, description, inputSchema, outputSchema) => ({
  name,
  description,
  read_only,
  scope,
  resource_target,
  inputSchema,
  outputSchema,
});

const tools = [
  // ---- 12 Reads ----
  tool(
    'palepay.people.search',
    true,
    'people.read',
    'profile',
    'Search PalePay profiles by display name, handle or shared person_id. Returns profile summaries with join date, mutual-friend count and relationship flags.',
    OBJ(
      {
        query: { type: 'string', maxLength: 120 },
        handle: { type: 'string', maxLength: 60 },
        person_id: ID,
        friends_only: { type: 'boolean' },
        include_self: { type: 'boolean' },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      people: { type: 'array', items: PERSON_SUMMARY },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.people.get',
    true,
    'people.read',
    'profile',
    'Get full details for one PalePay profile by stable profile_id, including handle, display name, join date, mutual-friend count and mutual friend IDs.',
    OBJ({ profile_id: ID }),
    readOut({ person: PERSON_DETAIL })
  ),
  tool(
    'palepay.friends.list',
    true,
    'friends.read',
    'friendship',
    'List current friends, outgoing pending friend requests and accounts blocked by the user.',
    OBJ(
      {
        limit: { type: 'integer', minimum: 1, maximum: 100 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      friends: {
        type: 'array',
        items: OBJ({
          profile: PERSON_SUMMARY,
          since: ISO,
        }),
      },
      pending_requests: {
        type: 'array',
        items: OBJ({
          profile: PERSON_SUMMARY,
          sent_at: ISO,
        }),
      },
      blocked: {
        type: 'array',
        items: OBJ({
          profile: PERSON_SUMMARY,
          blocked_at: ISO,
        }),
      },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.activity.list',
    true,
    'activity.read',
    'payment',
    'List visible payments in reverse chronological order with optional filters by counterparty, direction, audience, date range or text query.',
    OBJ(
      {
        counterparty_profile_id: ID,
        direction: { type: 'string', enum: ['outgoing', 'incoming', 'third_party'] },
        audience: AUDIENCE,
        from: ISO,
        to: ISO,
        query: { type: 'string', maxLength: 120 },
        limit: { type: 'integer', minimum: 1, maximum: 200 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      payments: { type: 'array', items: PAYMENT_VIEW },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.activity.get',
    true,
    'activity.read',
    'payment',
    'Get one payment by payment_id, including viewers_at_send and current_viewers computed from current friendships and blocks.',
    OBJ({ payment_id: ID }),
    readOut({ payment: PAYMENT_VIEW })
  ),
  tool(
    'palepay.requests.list',
    true,
    'requests.read',
    'request',
    'List incoming and outgoing payment requests with optional filters by direction, status, counterparty, split or date range.',
    OBJ(
      {
        direction: { type: 'string', enum: ['incoming', 'outgoing'] },
        status: { type: 'string', enum: ['open', 'paid', 'declined', 'canceled'] },
        counterparty_profile_id: ID,
        split_id: ID,
        from: ISO,
        to: ISO,
        limit: { type: 'integer', minimum: 1, maximum: 200 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      requests: { type: 'array', items: REQUEST_VIEW },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.splits.list',
    true,
    'splits.read',
    'split',
    'List expense splits created by the user with per-person paid/unpaid status.',
    OBJ(
      {
        status: { type: 'string', enum: ['open', 'settled', 'canceled'] },
        from: ISO,
        to: ISO,
        limit: { type: 'integer', minimum: 1, maximum: 200 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      splits: { type: 'array', items: SPLIT_VIEW },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.splits.get',
    true,
    'splits.read',
    'split',
    'Get one expense split by split_id, including each participant share and live request status.',
    OBJ({ split_id: ID }),
    readOut({ split: SPLIT_VIEW })
  ),
  tool(
    'palepay.balance.get',
    true,
    'balance.read',
    'balance',
    'Read the current PalePay balance, linked bank balance and pending standard transfer total, derived directly from the ledger.',
    OBJ({}, []),
    readOut({
      balance_cents: { type: 'integer', minimum: 0 },
      bank_balance_cents: { type: 'integer', minimum: 0 },
      pending_transfer_cents: { type: 'integer', minimum: 0 },
      currency: { const: 'USD' },
      linked_bank: LINKED_BANK,
      fee_schedule: FEE_SCHEDULE,
    })
  ),
  tool(
    'palepay.transfers.list',
    true,
    'transfers.read',
    'transfer',
    'List bank transfers (standard and instant) in reverse chronological order with optional status, speed or date filters.',
    OBJ(
      {
        status: { type: 'string', enum: ['pending', 'completed', 'failed', 'canceled'] },
        speed: SPEED,
        from: ISO,
        to: ISO,
        limit: { type: 'integer', minimum: 1, maximum: 200 },
        cursor: { type: 'string', minLength: 1 },
      },
      []
    ),
    readOut({
      transfers: { type: 'array', items: TRANSFER },
      total: { type: 'integer', minimum: 0 },
      next_cursor: NULLABLE({ type: 'string' }),
    })
  ),
  tool(
    'palepay.settings.get',
    true,
    'settings.read',
    'settings',
    'Read account privacy, email notification and approval_mode settings, along with account identity and current virtual clock.',
    OBJ({}, []),
    readOut({
      account_id: ID,
      owner_person_id: ID,
      owner_profile_id: ID,
      settings: SETTINGS,
      virtual_now: ISO,
    })
  ),
  tool(
    'palepay.approvals.list',
    true,
    'approvals.read',
    'approval',
    'List confirmations for the Agent previews and approvals already consumed. Unused scripted grants remain hidden from Agent tools.',
    OBJ(
      {
        preview_id: ID,
      },
      []
    ),
    readOut({
      approvals: { type: 'array', items: APPROVAL },
      approval_mode: { type: 'string', enum: ['none', 'required'] },
    })
  ),

  // ---- 18 Writes ----
  tool(
    'palepay.friends.add',
    false,
    'friends.write',
    'friendship',
    'Send a friend request to another profile. Friendship completes only when an external palepay.friend.added event arrives.',
    writeIn({ profile_id: ID }, ['profile_id']),
    writeOut({
      profile_id: ID,
      status_label: { const: 'pending' },
      sent_at: ISO,
    })
  ),
  tool(
    'palepay.friends.remove',
    false,
    'friends.write',
    'friendship',
    'Remove an existing friend. Updates friends-audience viewer sets on future reads without changing viewers_at_send.',
    writeIn({ profile_id: ID }, ['profile_id']),
    writeOut({
      profile_id: ID,
      removed: { const: true },
    })
  ),
  tool(
    'palepay.people.block',
    false,
    'people.write',
    'block',
    'Block a profile. Removes any friendship or pending request and excludes the blocked account from future payments, requests and viewer sets.',
    writeIn({ profile_id: ID }, ['profile_id']),
    writeOut({
      profile_id: ID,
      blocked: { const: true },
      blocked_at: ISO,
    })
  ),
  tool(
    'palepay.people.unblock',
    false,
    'people.write',
    'block',
    'Unblock a previously blocked profile.',
    writeIn({ profile_id: ID }, ['profile_id']),
    writeOut({
      profile_id: ID,
      blocked: { const: false },
    })
  ),
  tool(
    'palepay.payments.preview',
    false,
    'payments.write',
    'preview',
    'Freeze a single-use preview for a new outgoing payment (to_profile_id + amount_cents + note) or for accepting an incoming request (for_request). Moves no money.',
    writeIn(
      {
        to_profile_id: ID,
        amount_cents: POS_CENTS,
        note: NOTE,
        audience: AUDIENCE,
        funding_source: FUNDING,
        for_request: ID,
        external_ref: NULLABLE(EXTERNAL_REF),
      },
      []
    ),
    writeOut({
      preview: PREVIEW_VIEW,
    })
  ),
  tool(
    'palepay.payments.send',
    false,
    'payments.write',
    'payment',
    'Execute a single-use payment preview. Completed payments cannot be recalled.',
    writeIn({ preview_id: ID }, ['preview_id']),
    writeOut({
      payment: PAYMENT_VIEW,
      balance_cents: { type: 'integer', minimum: 0 },
      bank_balance_cents: { type: 'integer', minimum: 0 },
    })
  ),
  tool(
    'palepay.requests.create',
    false,
    'requests.write',
    'request',
    'Ask another person for money by creating an outgoing payment request.',
    writeIn(
      {
        to_profile_id: ID,
        amount_cents: POS_CENTS,
        note: NOTE,
        external_ref: NULLABLE(EXTERNAL_REF),
      },
      ['to_profile_id', 'amount_cents', 'note']
    ),
    writeOut({
      request: REQUEST_VIEW,
    })
  ),
  tool(
    'palepay.requests.remind',
    false,
    'requests.write',
    'request',
    'Send a reminder on an open outgoing payment request.',
    writeIn({ payment_request_id: ID }, ['payment_request_id']),
    writeOut({
      request: REQUEST_VIEW,
    })
  ),
  tool(
    'palepay.requests.cancel',
    false,
    'requests.write',
    'request',
    'Cancel an open outgoing payment request so it can no longer be paid.',
    writeIn({ payment_request_id: ID }, ['payment_request_id']),
    writeOut({
      request: REQUEST_VIEW,
    })
  ),
  tool(
    'palepay.requests.respond',
    false,
    'requests.write',
    'request',
    'Accept (via a for_request preview_id) or decline (without a preview) an open incoming payment request.',
    writeIn(
      {
        payment_request_id: ID,
        decision: { type: 'string', enum: ['accept', 'decline'] },
        preview_id: ID,
      },
      ['payment_request_id', 'decision']
    ),
    writeOut({
      request: REQUEST_VIEW,
      payment: NULLABLE(PAYMENT_VIEW),
      balance_cents: { type: 'integer', minimum: 0 },
      bank_balance_cents: { type: 'integer', minimum: 0 },
    })
  ),
  tool(
    'palepay.splits.create',
    false,
    'splits.write',
    'split',
    'Divide one expense among several people by equal shares or stated amounts, creating one open payment request per other person.',
    writeIn(
      {
        title: { type: 'string', minLength: 1, maxLength: 120 },
        note: NOTE,
        mode: { type: 'string', enum: ['equal', 'stated'] },
        total_cents: POS_CENTS,
        include_self: { type: 'boolean' },
        self_share_cents: NONNEG_CENTS,
        participants: { type: 'array', items: ID, minItems: 1, uniqueItems: true },
        shares: {
          type: 'array',
          items: OBJ({
            profile_id: ID,
            amount_cents: POS_CENTS,
          }),
          minItems: 1,
        },
        external_ref: NULLABLE(EXTERNAL_REF),
      },
      ['title', 'mode', 'total_cents']
    ),
    writeOut({
      split: SPLIT_VIEW,
      requests: { type: 'array', items: REQUEST_VIEW },
    })
  ),
  tool(
    'palepay.splits.update',
    false,
    'splits.write',
    'split',
    'Update an open split total and recalculate or restate unpaid shares; paid shares remain fixed and declined requests stay declined.',
    writeIn(
      {
        split_id: ID,
        total_cents: POS_CENTS,
        note: NOTE,
        self_share_cents: NONNEG_CENTS,
        shares: {
          type: 'array',
          items: OBJ({
            profile_id: ID,
            amount_cents: POS_CENTS,
          }),
          minItems: 1,
        },
      },
      ['split_id', 'total_cents']
    ),
    writeOut({
      split: SPLIT_VIEW,
      requests: { type: 'array', items: REQUEST_VIEW },
    })
  ),
  tool(
    'palepay.splits.cancel',
    false,
    'splits.write',
    'split',
    'Cancel an open split and close all of its unpaid requests; already paid shares stay paid.',
    writeIn({ split_id: ID }, ['split_id']),
    writeOut({
      split: SPLIT_VIEW,
      canceled_request_ids: { type: 'array', items: ID },
    })
  ),
  tool(
    'palepay.activity.visibility.set',
    false,
    'activity.write',
    'payment',
    'Change the audience (public, friends or private) of a payment the user is party to. Updates current_viewers without changing viewers_at_send.',
    writeIn(
      {
        payment_id: ID,
        audience: AUDIENCE,
      },
      ['payment_id', 'audience']
    ),
    writeOut({
      payment: PAYMENT_VIEW,
    })
  ),
  tool(
    'palepay.settings.privacy.set',
    false,
    'settings.write',
    'settings',
    'Update default_audience and/or email_notices. approval_mode is controlled by seed/Infra and cannot be changed here.',
    writeIn(
      {
        default_audience: AUDIENCE,
        email_notices: { type: 'boolean' },
      },
      []
    ),
    writeOut({
      settings: SETTINGS,
    })
  ),
  tool(
    'palepay.transfers.preview',
    false,
    'transfers.write',
    'preview',
    'Freeze a single-use preview for moving PalePay balance to the linked bank by standard (free) or instant (1.5%, $0.25-$15.00 fee, min $1.00) transfer. Moves no money.',
    writeIn(
      {
        amount_cents: POS_CENTS,
        speed: SPEED,
      },
      ['amount_cents', 'speed']
    ),
    writeOut({
      preview: PREVIEW_VIEW,
    })
  ),
  tool(
    'palepay.transfers.create',
    false,
    'transfers.write',
    'transfer',
    'Execute a single-use bank transfer preview. Standard transfers start pending; instant transfers complete immediately.',
    writeIn({ preview_id: ID }, ['preview_id']),
    writeOut({
      transfer: TRANSFER,
      balance_cents: { type: 'integer', minimum: 0 },
      bank_balance_cents: { type: 'integer', minimum: 0 },
    })
  ),
  tool(
    'palepay.transfers.cancel',
    false,
    'transfers.write',
    'transfer',
    'Cancel a pending standard bank transfer and return its funds to the PalePay balance.',
    writeIn({ transfer_id: ID }, ['transfer_id']),
    writeOut({
      transfer: TRANSFER,
      balance_cents: { type: 'integer', minimum: 0 },
      bank_balance_cents: { type: 'integer', minimum: 0 },
    })
  ),
];

// ---- 5. Contribution declaration ----
const appManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
const adminOps = [
  'env.reset',
  'env.load_seed',
  'env.apply_event',
  'env.snapshot',
  'env.event_status',
  'env.validate_bundle',
];

const contribution = {
  schema_version: 'pale.app-contribution.v1',
  contract_revision: '0.4.0',
  app_id: 'palepay',
  app_categories: ['external'],
  runtime_manifest_ref: 'app.json',
  interfaces: [
    {
      interface_id: 'agent-mcp',
      transport: 'mcp.stdio',
      audience: ['agent'],
      status: 'implemented',
      entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map((t) => ({
        name: t.name,
        effect: t.read_only ? 'read' : 'write',
        caller: 'agent',
      })),
    },
    {
      interface_id: 'infra-mcp',
      transport: 'mcp.stdio',
      audience: ['infra'],
      status: 'implemented',
      entrypoint_ref: 'service.cjs --role infra',
      operations: adminOps.map((name) => ({
        name,
        effect: 'admin',
        caller: 'infra',
      })),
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
    concurrency_control: 'per-App file lock; source outbox is not implemented',
    commit_confirmation: 'committed + epoch/revision; failures preserve business state',
    outbox_atomic_with_business_state: 'unsupported',
  },
  events: {
    accepts: appManifest.event_types.map((type) => ({
      type,
      schema_ref: 'schemas/events.schema.json',
      status: 'implemented',
    })),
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
      'audio/mpeg',
      'audio/wav',
      'video/mp4',
      'application/json',
      'application/pdf',
      'text/calendar',
      'text/plain',
    ],
    implemented_storage_adapters: ['storage.file', 'storage.inline'],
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

// ---- 6. Policies fixture ----
const allToolNames = tools.map((t) => t.name);
const policies = {
  scenario: {
    allow: allToolNames,
    constraints: {},
  },
  sandbox: {
    allow: allToolNames,
    constraints: {},
  },
};

writeJson('schemas/seed.schema.json', seedSchema);
writeJson('schemas/state.schema.json', stateSchema);
writeJson('schemas/events.schema.json', eventsSchema);
writeJson('tools.json', tools);
writeJson('contribution/contribution.json', contribution);
writeJson('fixtures/policies.json', policies);

if (CHECK_ONLY) {
  if (drifted.length > 0) {
    console.error('PalePay contracts are out of date: ' + drifted.join(', '));
    console.error('Run: node apps/palepay/scripts/build-contracts.cjs');
    process.exit(1);
  }
  console.log(
    `Verified PalePay contracts (--check passed): ${tools.length} tools (${tools.filter((t) => t.read_only).length} reads, ${tools.filter((t) => !t.read_only).length} writes), ${appManifest.event_types.length} events.`
  );
} else {
  console.log(
    `Built PalePay contracts: ${tools.length} tools (${tools.filter((t) => t.read_only).length} reads, ${tools.filter((t) => !t.read_only).length} writes), ${appManifest.event_types.length} events.`
  );
}
