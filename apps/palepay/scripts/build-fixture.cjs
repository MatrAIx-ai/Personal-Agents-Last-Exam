#!/usr/bin/env node
'use strict';
// Deterministically builds fixtures/minimal.json by executing PalePay's own
// handlers and deriving opening ledger entries cleanly.
const fs = require('node:fs');
const path = require('node:path');
const { createDriver } = require('./driver.cjs');
const plugin = require('../plugin.cjs');
const { computeViewers } = require('../src/visibility.cjs');

const ROOT = path.resolve(__dirname, '..');
const CLOCK = require('../fixtures/clock.json').initial_time;
const OPENING_AT = '2026-07-01T00:00:00-07:00';

// Load optional avatar mapping if M4 profile pictures have been collected.
const AVATAR_FILE = path.join(ROOT, 'data/avatars-map.json');
const AVATARS = fs.existsSync(AVATAR_FILE) ? JSON.parse(fs.readFileSync(AVATAR_FILE, 'utf8')) : {};
const av = (id) => AVATARS[id] || null;

const PROFILES = [
  { profile_id: 'pr-ana', handle: 'ana-morales', display_name: 'Ana Morales', person_id: 'person-ana', joined_at: '2022-03-14T10:00:00-07:00', avatar: av('pr-ana'), bio: 'Seattle · coffee, trails & split dinners' },
  { profile_id: 'pr-mira', handle: 'mira-chen', display_name: 'Mira Chen', person_id: 'person-mira', joined_at: '2022-05-02T11:20:00-07:00', avatar: av('pr-mira'), bio: 'Architect & weekend ceramicist' },
  { profile_id: 'pr-theo', handle: 'theo-lund', display_name: 'Theo Lund', person_id: 'person-theo', joined_at: '2021-11-19T09:15:00-08:00', avatar: av('pr-theo'), bio: 'Skiing, cycling, bad puns' },
  { profile_id: 'pr-owen-1', handle: 'owen-park', display_name: 'Owen Park', person_id: 'person-owen-park', joined_at: '2022-01-08T14:00:00-08:00', avatar: av('pr-owen-1'), bio: 'UW alumni · Capitol Hill' },
  { profile_id: 'pr-owen-2', handle: 'owen.p.sea', display_name: 'Owen Park', person_id: null, joined_at: '2025-09-04T16:40:00-07:00', avatar: av('pr-owen-2'), bio: 'Product design · Ballard' },
  { profile_id: 'pr-priya', handle: 'priya-nair', display_name: 'Priya Nair', person_id: 'person-priya', joined_at: '2023-02-11T08:30:00-08:00', avatar: av('pr-priya'), bio: 'Runner & ramen enthusiast' },
  { profile_id: 'pr-devon', handle: 'devon-brooks', display_name: 'Devon Brooks', person_id: 'person-devon', joined_at: '2022-08-22T12:10:00-07:00', avatar: av('pr-devon'), bio: 'Sound engineer & cat dad' },
  { profile_id: 'pr-claire', handle: 'claire-wu', display_name: 'Claire Wu', person_id: null, joined_at: '2023-07-19T17:05:00-07:00', avatar: av('pr-claire'), bio: 'Backcountry & sourdough' },
  { profile_id: 'pr-mateo', handle: 'mateo-silva', display_name: 'Mateo Silva', person_id: 'person-mateo', joined_at: '2022-10-03T13:45:00-07:00', avatar: av('pr-mateo'), bio: 'Bookshops and espresso' },
  { profile_id: 'pr-hannah', handle: 'hannah-cho', display_name: 'Hannah Cho', person_id: null, joined_at: '2024-01-15T10:30:00-08:00', avatar: av('pr-hannah'), bio: 'Climbing gym regular' },
  { profile_id: 'pr-jun', handle: 'jun-takahashi', display_name: 'Jun Takahashi', person_id: 'person-jun', joined_at: '2024-04-28T15:00:00-07:00', avatar: av('pr-jun'), bio: 'Film photography & ramen' },
  { profile_id: 'pr-nadia', handle: 'nadia-patel', display_name: 'Nadia Patel', person_id: null, joined_at: '2024-09-12T11:50:00-07:00', avatar: av('pr-nadia'), bio: 'Fremont book club' },
  { profile_id: 'pr-sam', handle: 'sam-keller', display_name: 'Sam Keller', person_id: null, joined_at: '2023-05-27T09:00:00-07:00', avatar: av('pr-sam'), bio: 'Kayaking & trivia nights' },
  { profile_id: 'pr-rory', handle: 'rory-vance', display_name: 'Rory Vance', person_id: null, joined_at: '2025-01-20T18:00:00-08:00', avatar: av('pr-rory'), bio: 'Concert ticket resales' },
];

const FRIENDSHIPS = [
  // Ana's friends (8)
  { pair: ['pr-ana', 'pr-mira'], since: '2022-05-10T10:00:00-07:00' },
  { pair: ['pr-ana', 'pr-theo'], since: '2022-06-14T14:20:00-07:00' },
  { pair: ['pr-ana', 'pr-owen-1'], since: '2022-04-01T09:00:00-07:00' },
  { pair: ['pr-ana', 'pr-priya'], since: '2023-03-08T18:10:00-08:00' },
  { pair: ['pr-ana', 'pr-devon'], since: '2022-09-01T11:30:00-07:00' },
  { pair: ['pr-ana', 'pr-claire'], since: '2023-08-05T16:45:00-07:00' },
  { pair: ['pr-ana', 'pr-mateo'], since: '2022-11-12T12:00:00-08:00' },
  { pair: ['pr-ana', 'pr-hannah'], since: '2024-02-18T19:00:00-08:00' },
  // Friendships among other profiles (creates realistic mutual-friend counts:
  // pr-owen-1 has 5 mutuals with Ana; pr-owen-2 has 1 mutual (pr-priya))
  { pair: ['pr-mira', 'pr-owen-1'], since: '2022-06-01T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-owen-1'], since: '2022-06-15T10:00:00-07:00' },
  { pair: ['pr-priya', 'pr-owen-1'], since: '2023-04-10T10:00:00-07:00' },
  { pair: ['pr-devon', 'pr-owen-1'], since: '2022-09-15T10:00:00-07:00' },
  { pair: ['pr-claire', 'pr-owen-1'], since: '2023-09-01T10:00:00-07:00' },
  { pair: ['pr-priya', 'pr-owen-2'], since: '2025-10-02T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-theo'], since: '2022-07-01T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-devon'], since: '2022-09-02T10:00:00-07:00' },
  { pair: ['pr-mira', 'pr-claire'], since: '2023-08-12T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-claire'], since: '2023-08-20T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-priya'], since: '2023-05-03T10:00:00-07:00' },
  { pair: ['pr-mateo', 'pr-hannah'], since: '2024-03-04T10:00:00-08:00' },
  { pair: ['pr-mira', 'pr-sam'], since: '2023-06-18T10:00:00-07:00' },
  { pair: ['pr-theo', 'pr-sam'], since: '2023-07-02T10:00:00-07:00' },
  { pair: ['pr-mateo', 'pr-nadia'], since: '2024-10-11T10:00:00-07:00' },
  { pair: ['pr-hannah', 'pr-jun'], since: '2024-06-22T10:00:00-07:00' },
];

const INITIAL_BASE = {
  history_version: 2,
  account_id: 'palepay-ana',
  owner_person_id: 'person-ana',
  owner_profile_id: 'pr-ana',
  linked_bank: {
    bank_account_id: 'bank-1',
    bank_name: 'Pacific Ridge Bank',
    account_type: 'checking',
    last4: '4821',
  },
  settings: {
    default_audience: 'friends',
    email_notices: true,
    approval_mode: 'none',
  },
  profiles: PROFILES,
  friendships: FRIENDSHIPS,
  pending_friend_requests: [],
  blocks: [
    { blocker_profile_id: 'pr-ana', blocked_profile_id: 'pr-rory', blocked_at: '2026-06-20T11:20:00-07:00' },
  ],
  payments: [],
  requests: [],
  splits: [],
  transfers: [],
  previews: [],
  approvals: [],
  ledger: [
    { entry_id: 'le-0001', account: 'balance', delta_cents: 400000, kind: 'opening', at: OPENING_AT, object_type: null, object_id: null, source_request_id: null, source_event_id: null },
    { entry_id: 'le-0002', account: 'bank', delta_cents: 650000, kind: 'opening', at: OPENING_AT, object_type: null, object_id: null, source_request_id: null, source_event_id: null },
  ],
  notifications: [],
  applied_events: [],
  counters: { payment: 1, request: 1, split: 1, transfer: 1, preview: 1, ledger: 3, notification: 1 },
};

// Chronological history of realistic payments, requests, splits and transfers across Jul-Nov 2026.
const HISTORY = [
  { at: '2026-07-08T19:14:00-07:00', op: 'pay', to: 'pr-mira', amt: 1840, note: 'Tacos on Broadway', aud: 'public', src: 'balance' },
  { at: '2026-07-11T10:32:00-07:00', op: 'recv', from: 'pr-theo', amt: 3250, note: 'Ferry walk-on tickets & parking', aud: 'friends' },
  { at: '2026-07-14T20:05:00-07:00', op: 'pay', to: 'pr-devon', amt: 6420, note: 'July electric & water bill', aud: 'private', src: 'balance' },
  { at: '2026-07-18T13:45:00-07:00', op: 'recv', from: 'pr-priya', amt: 2475, note: 'Farmers market cherries and sourdough', aud: 'public' },
  { at: '2026-07-21T18:50:00-07:00', op: 'pay', to: 'pr-owen-1', amt: 4100, note: 'Mariners terrace seats', aud: 'public', src: 'balance' },
  { at: '2026-07-24T15:10:00-07:00', op: 'pay', to: 'pr-claire', amt: 2980, note: 'Gas split for Mount Rainier hike', aud: 'friends', src: 'balance' },
  { at: '2026-07-27T09:15:00-07:00', op: 'recv', from: 'pr-mateo', amt: 1650, note: 'Hardcover book order', aud: 'friends' },
  { at: '2026-07-30T17:22:00-07:00', op: 'xfer', speed: 'standard', amt: 25000, finish: '2026-08-02T08:00:00-07:00' },

  { at: '2026-08-03T12:18:00-07:00', op: 'pay', to: 'pr-mira', amt: 95000, note: 'August apartment rent share', aud: 'private', src: 'bank' },
  { at: '2026-08-05T21:08:00-07:00', op: 'recv', from: 'pr-hannah', amt: 2740, note: 'Climbing gym guest pass + chalk', aud: 'public' },
  { at: '2026-08-09T14:40:00-07:00', op: 'pay', to: 'pr-priya', amt: 3680, note: 'Thai takeout after 10K run', aud: 'friends', src: 'balance' },
  { at: '2026-08-12T19:33:00-07:00', op: 'req_paid', to: 'pr-devon', amt: 4390, note: 'Shared Costco paper goods', paidAt: '2026-08-13T08:40:00-07:00' },
  { at: '2026-08-15T16:12:00-07:00', op: 'pay', to: 'pr-theo', amt: 5800, note: 'Kayak rental at Lake Union', aud: 'public', src: 'balance' },
  { at: '2026-08-18T11:25:00-07:00', op: 'recv', from: 'pr-claire', amt: 4860, note: 'Camp stove fuel & dehydrated meals', aud: 'friends' },
  { at: '2026-08-21T20:44:00-07:00', op: 'pay', to: 'pr-mateo', amt: 2290, note: 'Vinyl record + espresso', aud: 'public', src: 'balance' },
  { at: '2026-08-24T18:02:00-07:00', op: 'recv', from: 'pr-owen-1', amt: 6200, note: 'Birthday cake & flowers for Mira', aud: 'friends' },
  { at: '2026-08-27T13:15:00-07:00', op: 'req_declined', to: 'pr-nadia', amt: 1950, note: 'Extra book club wine bottle', declinedAt: '2026-08-28T09:10:00-07:00' },
  { at: '2026-08-30T15:50:00-07:00', op: 'pay', to: 'pr-hannah', amt: 3125, note: 'Ramen in Belltown', aud: 'public', src: 'balance' },

  { at: '2026-09-02T09:05:00-07:00', op: 'pay', to: 'pr-mira', amt: 95000, note: 'September apartment rent share', aud: 'private', src: 'bank' },
  { at: '2026-09-04T19:45:00-07:00', op: 'recv', from: 'pr-devon', amt: 5410, note: 'Fiber internet + trash split', aud: 'private' },
  { at: '2026-09-07T16:30:00-07:00', op: 'pay', to: 'pr-claire', amt: 4450, note: 'Labor Day ferry + picnic cheese', aud: 'public', src: 'balance' },
  { at: '2026-09-10T12:40:00-07:00', op: 'req_paid', to: 'pr-theo', amt: 7150, note: 'Concert lawn tickets (2x)', paidAt: '2026-09-11T10:15:00-07:00' },
  { at: '2026-09-13T18:22:00-07:00', op: 'pay', to: 'pr-owen-2', amt: 1475, note: 'Team coffee & pastries', aud: 'friends', src: 'balance' },
  { at: '2026-09-16T20:10:00-07:00', op: 'recv', from: 'pr-priya', amt: 3890, note: 'Dumplings in International District', aud: 'public' },
  { at: '2026-09-19T11:05:00-07:00', op: 'xfer', speed: 'instant', amt: 15000 },
  { at: '2026-09-22T17:55:00-07:00', op: 'pay', to: 'pr-mateo', amt: 2840, note: 'Used paperback haul', aud: 'friends', src: 'balance' },
  { at: '2026-09-25T14:15:00-07:00', op: 'recv', from: 'pr-owen-1', amt: 4500, note: 'Airport Uber split from SeaTac', aud: 'friends' },
  { at: '2026-09-28T21:18:00-07:00', op: 'pay', to: 'pr-devon', amt: 6890, note: 'September utilities share', aud: 'private', src: 'balance' },

  { at: '2026-10-01T08:45:00-07:00', op: 'pay', to: 'pr-mira', amt: 95000, note: 'October apartment rent share', aud: 'private', src: 'bank' },
  { at: '2026-10-03T19:20:00-07:00', op: 'recv', from: 'pr-claire', amt: 3375, note: 'Apple orchard cider & donuts', aud: 'public' },
  { at: '2026-10-06T12:55:00-07:00', op: 'pay', to: 'pr-priya', amt: 2630, note: 'Pho lunch in South Lake Union', aud: 'public', src: 'balance' },
  { at: '2026-10-08T18:10:00-07:00', op: 'req_paid', to: 'pr-hannah', amt: 5200, note: 'Bouldering crash pad rental', paidAt: '2026-10-09T11:30:00-07:00' },
  { at: '2026-10-11T15:40:00-07:00', op: 'pay', to: 'pr-theo', amt: 4920, note: 'Ski wax & edge tuning shop', aud: 'friends', src: 'balance' },
  { at: '2026-10-14T20:05:00-07:00', op: 'recv', from: 'pr-mateo', amt: 2180, note: 'Trivia night pitcher & fries', aud: 'public' },
  { at: '2026-10-17T13:25:00-07:00', op: 'pay', to: 'pr-owen-1', amt: 3740, note: 'Pumpkin patch admission & snacks', aud: 'public', src: 'balance' },
  { at: '2026-10-19T09:50:00-07:00', op: 'xfer', speed: 'standard', amt: 20000, finish: '2026-10-22T07:30:00-07:00' },
  { at: '2026-10-23T19:40:00-07:00', op: 'recv', from: 'pr-mira', amt: 4160, note: 'Ceramic glaze supply order', aud: 'friends' },
  { at: '2026-10-25T16:15:00-07:00', op: 'pay', to: 'pr-nadia', amt: 1890, note: 'Book club host snacks', aud: 'friends', src: 'balance' },
  { at: '2026-10-28T21:00:00-07:00', op: 'pay', to: 'pr-devon', amt: 7210, note: 'October electric, water & gas', aud: 'private', src: 'balance' },
  { at: '2026-10-31T18:30:00-07:00', op: 'recv', from: 'pr-hannah', amt: 2950, note: 'Halloween potluck cider & cups', aud: 'public' },

  { at: '2026-11-01T09:12:00-08:00', op: 'pay', to: 'pr-mira', amt: 95000, note: 'November apartment rent share', aud: 'private', src: 'bank' },
  { at: '2026-11-03T12:45:00-08:00', op: 'pay', to: 'pr-owen-2', amt: 1620, note: 'Design critique bagels', aud: 'friends', src: 'balance' },
  { at: '2026-11-05T19:55:00-08:00', op: 'recv', from: 'pr-theo', amt: 6840, note: 'Sno-Park seasonal pass split', aud: 'friends' },
  { at: '2026-11-07T14:20:00-08:00', op: 'pay', to: 'pr-claire', amt: 3490, note: 'Rainier bakery pies', aud: 'public', src: 'balance' },
  { at: '2026-11-09T20:15:00-08:00', op: 'recv', from: 'pr-priya', amt: 4725, note: 'Indian dinner in Wallingford', aud: 'public' },
  { at: '2026-11-11T17:30:00-08:00', op: 'pay', to: 'pr-mateo', amt: 2350, note: 'Indie theater matinee tickets', aud: 'public', src: 'balance' },
  { at: '2026-11-13T11:10:00-08:00', op: 'req_paid', to: 'pr-owen-1', amt: 8400, note: 'Roof rack rental deposit', paidAt: '2026-11-13T18:45:00-08:00' },
  { at: '2026-11-14T15:20:00-08:00', op: 'recv', from: 'pr-devon', amt: 3150, note: 'Cat litter & groceries run', aud: 'private' },
  { at: '2026-11-15T10:05:00-08:00', op: 'pay', to: 'pr-hannah', amt: 2140, note: 'Matcha & pastries after climb', aud: 'public', src: 'balance' },
];

function build() {
  const d = createDriver({ data: INITIAL_BASE, now: OPENING_AT });
  let evSeq = 1;

  for (const item of HISTORY) {
    d.advance(item.at);
    if (item.op === 'pay') {
      const pv = d.call('palepay.payments.preview', {
        to_profile_id: item.to,
        amount_cents: item.amt,
        note: item.note,
        audience: item.aud,
        funding_source: item.src || 'balance',
      }).preview;
      d.call('palepay.payments.send', { preview_id: pv.preview_id });
    } else if (item.op === 'recv') {
      const pid = 'pm-ev-' + String(evSeq).padStart(3, '0');
      d.event({
        event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
        at: item.at,
        operation: 'palepay.payment.received',
        payload: {
          payment_id: pid,
          from_profile_id: item.from,
          amount_cents: item.amt,
          note: item.note,
          audience: item.aud,
        },
      });
    } else if (item.op === 'req_paid') {
      const rq = d.call('palepay.requests.create', {
        to_profile_id: item.to,
        amount_cents: item.amt,
        note: item.note,
      }).request;
      const pid = 'pm-ev-' + String(evSeq).padStart(3, '0');
      d.event({
        event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
        at: item.paidAt,
        operation: 'palepay.request.paid',
        payload: {
          payment_request_id: rq.payment_request_id,
          payer_profile_id: item.to,
          amount_cents: item.amt,
          payment_id: pid,
        },
      });
    } else if (item.op === 'req_declined') {
      const rq = d.call('palepay.requests.create', {
        to_profile_id: item.to,
        amount_cents: item.amt,
        note: item.note,
      }).request;
      d.event({
        event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
        at: item.declinedAt,
        operation: 'palepay.request.declined',
        payload: { payment_request_id: rq.payment_request_id },
      });
    } else if (item.op === 'xfer') {
      const pv = d.call('palepay.transfers.preview', {
        amount_cents: item.amt,
        speed: item.speed,
      }).preview;
      const tr = d.call('palepay.transfers.create', { preview_id: pv.preview_id }).transfer;
      if (item.speed === 'standard' && item.finish) {
        d.event({
          event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
          at: item.finish,
          operation: 'palepay.transfer.completed',
          payload: { transfer_id: tr.transfer_id },
        });
      }
    }
  }

  // Open split 1: Tahoe ski cabin deposit ($1,950.00 among 5 friends = $390.00 each, 1 paid)
  d.advance('2026-11-15T18:00:00-08:00');
  const cabin = d.call('palepay.splits.create', {
    title: 'Tahoe ski cabin deposit',
    note: 'Tahoe ski cabin weekend deposit',
    mode: 'equal',
    total_cents: 195000,
    include_self: false,
    participants: ['pr-mira', 'pr-theo', 'pr-owen-1', 'pr-priya', 'pr-claire'],
  });
  d.event({
    event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
    at: '2026-11-16T09:20:00-08:00',
    operation: 'palepay.request.paid',
    payload: {
      payment_request_id: cabin.requests[0].payment_request_id,
      payer_profile_id: 'pr-mira',
      amount_cents: 39000,
      payment_id: 'pm-ev-cabin-mira',
      audience: 'friends',
    },
  });

  // Open split 2: November apartment utilities ($246.00 stated among Mira, Devon and Ana's own share)
  d.advance('2026-11-16T14:15:00-08:00');
  d.call('palepay.splits.create', {
    title: 'November utilities & fiber',
    note: 'November electric, water & fiber',
    mode: 'stated',
    total_cents: 24600,
    include_self: true,
    self_share_cents: 8200,
    shares: [
      { profile_id: 'pr-mira', amount_cents: 8200 },
      { profile_id: 'pr-devon', amount_cents: 8200 },
    ],
  });

  // Standalone open outgoing request (for remind / cancel tests)
  d.advance('2026-11-16T19:00:00-08:00');
  d.call('palepay.requests.create', {
    to_profile_id: 'pr-mateo',
    amount_cents: 3450,
    note: 'Board game cafe snacks',
  });

  // Two open incoming requests (for accept via preview & decline tests)
  d.event({
    event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
    at: '2026-11-17T10:15:00-08:00',
    operation: 'palepay.request.received',
    payload: {
      payment_request_id: 'rq-in-001',
      from_profile_id: 'pr-priya',
      amount_cents: 4200,
      note: 'Half-marathon team shirts',
    },
  });
  d.event({
    event_id: 'ev-seed-' + String(evSeq++).padStart(3, '0'),
    at: '2026-11-17T12:40:00-08:00',
    operation: 'palepay.request.received',
    payload: {
      payment_request_id: 'rq-in-002',
      from_profile_id: 'pr-owen-2',
      amount_cents: 2800,
      note: 'Office holiday gift pool',
    },
  });

  // Pending outgoing friend request to Jun (ready for palepay.friend.added)
  d.advance('2026-11-17T14:30:00-08:00');
  d.call('palepay.friends.add', { profile_id: 'pr-jun' });

  // Pending standard bank transfer (ready for cancel / complete / fail)
  d.advance('2026-11-17T16:10:00-08:00');
  const tPv = d.call('palepay.transfers.preview', { amount_cents: 30000, speed: 'standard' }).preview;
  d.call('palepay.transfers.create', { preview_id: tPv.preview_id });

  // Take final state, add 3 third-party public/friends payments visible in the feed
  // (no ledger entries for Ana; demonstrates Core Example 5 not_party rejection).
  const seed = d.data;
  const thirdParty = [
    { payment_id: 'pm-tp-001', from: 'pr-mira', to: 'pr-theo', amt: 2850, note: 'Post-hike burgers in North Bend', aud: 'public', at: '2026-11-12T19:40:00-08:00' },
    { payment_id: 'pm-tp-002', from: 'pr-priya', to: 'pr-claire', amt: 1920, note: 'Trail map & coffee beans', aud: 'friends', at: '2026-11-15T11:20:00-08:00' },
    { payment_id: 'pm-tp-003', from: 'pr-mateo', to: 'pr-hannah', amt: 3600, note: 'Climbing shoes resole drop-off', aud: 'public', at: '2026-11-17T18:05:00-08:00' },
  ];
  for (const tp of thirdParty) {
    seed.payments.push({
      payment_id: tp.payment_id,
      direction: 'third_party',
      from_profile_id: tp.from,
      to_profile_id: tp.to,
      amount_cents: tp.amt,
      note: tp.note,
      audience: tp.aud,
      funding_source: null,
      completed_at: tp.at,
      viewers_at_send: computeViewers(seed, tp.from, tp.to, tp.aud),
      payment_request_id: null,
      split_id: null,
      external_ref: null,
      preview_id: null,
      approval_id: null,
      source_request_id: null,
      source_event_id: null,
    });
  }

  // Clear transient previews, notifications and applied_events before writing seed.
  seed.previews = [];
  seed.notifications = [];
  seed.applied_events = [];
  delete seed.applied_event_log;
  delete seed.counter_bumps;
  for (const pm of seed.payments) pm.preview_id = null;
  for (const tr of seed.transfers) tr.preview_id = null;

  // Validate against load-time clock.
  createDriver({ data: seed, now: CLOCK });

  const outPath = path.join(ROOT, 'fixtures/minimal.json');
  const json = JSON.stringify(seed, null, 2) + '\n';
  const checkOnly = process.argv.includes('--check');
  if (checkOnly) {
    if (!fs.existsSync(outPath) || fs.readFileSync(outPath, 'utf8') !== json) {
      throw new Error('fixtures/minimal.json is out of date; run node apps/palepay/scripts/build-fixture.cjs');
    }
    console.log('fixtures/minimal.json matches generator (--check passed).');
    return;
  }
  fs.writeFileSync(outPath, json);

  // Sync expected_counts in contribution/dataset.json.
  const dsPath = path.join(ROOT, 'contribution/dataset.json');
  const ds = JSON.parse(fs.readFileSync(dsPath, 'utf8'));
  ds.expected_counts.records = plugin.records(seed).length;
  fs.writeFileSync(dsPath, JSON.stringify(ds, null, 2) + '\n');

  const b = plugin.ledger.balances(seed);
  console.log(
    `Built fixtures/minimal.json (${Buffer.byteLength(json)} bytes): ` +
    `${seed.profiles.length} profiles, ${seed.payments.length} payments, ${seed.requests.length} requests, ` +
    `${seed.splits.length} splits, ${seed.transfers.length} transfers, ${seed.ledger.length} ledger entries. ` +
    `Balance=$${(b.balance_cents / 100).toFixed(2)}, Bank=$${(b.bank_balance_cents / 100).toFixed(2)}, Pending=$${(b.pending_transfer_cents / 100).toFixed(2)}.`
  );
}

build();
