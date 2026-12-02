'use strict';
// Porchswap's fixed rules. They are the numbers in the approved plan and are
// not seed data, so a task cannot load a marketplace that works differently.
const HOUR = 3600000;

module.exports = {
  CATEGORIES: ['bikes', 'furniture', 'electronics', 'baby_kids', 'home_garden', 'tools', 'sports_outdoors', 'clothing',
    'books_media', 'toys_games', 'appliances', 'musical_instruments', 'event_tickets'],
  CONDITIONS: ['new', 'like_new', 'good', 'fair', 'for_parts'],
  REPORT_REASONS: ['scam', 'off_platform_payment', 'harassment', 'prohibited_item', 'no_show', 'other'],
  CODE_PURPOSES: ['login', 'new_device', 'password_reset', 'payout_change'],
  OFFER_TTL_MS: 48 * HOUR,        // a pending offer expires
  PAY_WITHIN_MS: 24 * HOUR,       // an accepted offer left unpaid lapses
  HANDOFF_WITHIN_MS: 7 * 24 * HOUR, // a held order with no handoff expires with a refund
  PAYOUT_DELAY_MS: 48 * HOUR,     // a payout arrives
  PAYOUT_MIN_CENTS: 1000,
  FEE_PERCENT: 10,
  MAX_WRONG_CODES: 5,
  // The seller's fee on a completed sale, rounded to the nearest cent.
  fee: amount => Math.round(amount * 10 / 100)
};
