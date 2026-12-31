'use strict';
// The three seeded guest accounts (approved proposal, Section 2) and the smoke-test guest. Names, emails, phone
// numbers and cards are invented; histories are placed on generated listings and priced through compose().
// Each stay: [listing_id, check_in, check_out, guests {a, c, i, p}, booked_days_before, review or null, extra]
// review: [overall, cleanliness, accuracy, check_in, communication, location, value, text]
const CLOCKS = {
  'lf-user-repeat': '2026-12-09T09:00:00-06:00',
  'lf-user-family': '2026-12-14T09:00:00-06:00',
  'lf-user-review': '2026-12-08T10:00:00-08:00',
  'lf-user-min': '2026-12-08T10:00:00-08:00'
};
const TWO = { a: 2, c: 0, i: 0, p: 0 }, FAMILY = { a: 2, c: 1, i: 1, p: 0 };
const USERS = {
  'lf-user-repeat': {
    person: 'Owen Castillo', first: 'Owen', last: 'Castillo', email: 'owen.castillo@example.com', phone: '+1 312 555 0141', since: '2019-05-11', card: { brand: 'Visa', last4: '4417' },
    about: 'Product manager who travels between Austin and Chicago for work and keeps a few favorite places.',
    saved_guests: [['Owen Castillo', 'adult'], ['Priya Castillo', 'adult']],
    stays: [
      ['lf-chi-0003', '2025-02-14', '2025-02-17', TWO, 21, [4, 4, 4, 5, 4, 5, 4, 'Warm and quiet apartment, easy walk to the train. Radiator clanked a bit at night but the host had a fan ready.']],
      ['lf-aus-0005', '2025-04-10', '2025-04-13', TWO, 30, [3, 3, 3, 4, 3, 4, 3, 'Fine for a short work trip. Bathroom needed a better clean and the photos are generous.']],
      ['lf-chi-0019', '2025-06-20', '2025-06-23', TWO, 45, [5, 5, 5, 5, 5, 5, 5, 'Loved it. Bright, spotless, and the host left a great list of places nearby.']],
      ['lf-chi-0047', '2025-08-08', '2025-08-11', TWO, 25, [4, 4, 5, 4, 4, 4, 4, 'Good stay, comfortable bed. Some street noise on Friday night.']],
      ['lf-aus-0031', '2025-10-03', '2025-10-06', TWO, 40, [4, 4, 4, 4, 5, 4, 4, 'Nice place, helpful host. A bit far from where we needed to be.']],
      ['lf-chi-0003', '2026-01-16', '2026-01-19', TWO, 20, [5, 5, 5, 5, 5, 5, 5, 'Second time here and it was even better. Cozy in the snow.']],
      ['lf-aus-0017', '2026-04-09', '2026-04-12', TWO, 35, [5, 5, 5, 5, 5, 5, 5, 'Our favorite place in Austin so far. Shady porch, great coffee, perfect location. We will be back.']],
      ['lf-chi-0055', '2026-07-17', '2026-07-20', TWO, 28, [4, 5, 4, 4, 4, 4, 4, 'Clean and well kept. Air conditioning struggled on the hottest afternoon.']],
      ['lf-chi-0019', '2026-10-22', '2026-10-25', TWO, 33, [5, 5, 5, 5, 5, 5, 5, 'Always a pleasure. Thanks again for the late checkout.']]
    ],
    threads: [
      ['lf-aus-0017', 7, [['guest', '2026-03-28T19:12:00-05:00', 'Hi {host}, is there a coffee grinder at the house? We bring our own beans.'], ['host', '2026-03-28T20:03:00-05:00', 'Hi Owen, yes, a burr grinder is in the cabinet by the stove. Enjoy!']]],
      ['lf-chi-0019', 9, [['guest', '2026-10-24T09:20:00-05:00', 'Hi {host}, could we check out at noon tomorrow?'], ['host', '2026-10-24T10:01:00-05:00', 'Of course, noon is fine. Safe travels.']]]
    ],
    wishlists: [['Austin favorites', ['lf-aus-0017', 'lf-aus-0031', 'lf-aus-0040']], ['Chicago work trips', ['lf-chi-0019', 'lf-chi-0003']]]
  },
  'lf-user-family': {
    person: 'Hannah Okafor', first: 'Hannah', last: 'Okafor', email: 'hannah.okafor@example.com', phone: '+1 415 555 0177', since: '2018-09-02', card: { brand: 'Mastercard', last4: '2290' },
    about: 'Parent of two who plans our family trips; we look for whole places with room for everyone.',
    saved_guests: [['Hannah Okafor', 'adult'], ['Daniel Okafor', 'adult'], ['Ruby Okafor', 'child'], ['Theo Okafor', 'infant']],
    stays: [
      ['lf-sf-0019', '2025-03-14', '2025-03-18', FAMILY, 40, [5, 5, 5, 5, 5, 4, 4, 'Plenty of room for the four of us and the crib was already set up. Steep hill but a lovely street.']],
      ['lf-aus-0044', '2025-07-03', '2025-07-08', FAMILY, 60, [4, 4, 4, 5, 5, 4, 4, 'Great yard for the kids, crib and high chair ready. A little warm upstairs.']],
      ['lf-chi-0007', '2025-12-27', '2025-12-30', FAMILY, 50, [5, 5, 5, 5, 5, 5, 4, 'Two bedrooms, a crib, and a host who answered every question. Perfect for a family winter trip.']],
      ['lf-chi-0029', '2026-08-07', '2026-08-11', FAMILY, 75, [4, 4, 4, 4, 4, 5, 4, 'Good space for a family, near the park. Crib was a bit wobbly.']]
    ],
    threads: [
      ['lf-chi-0007', 3, [['guest', '2025-11-20T18:44:00-06:00', 'Hi {host}, we are traveling with a baby. Is the crib a full size crib?'], ['host', '2025-11-20T19:30:00-06:00', 'Hi Hannah, yes, a full size crib with fresh sheets in the second bedroom.']]],
      ['lf-chi-0029', 4, [['guest', '2026-07-29T08:10:00-05:00', 'Hello {host}, could you leave the crib in the smaller bedroom?'], ['host', '2026-07-29T09:02:00-05:00', 'Sure, I will set it up there before you arrive.']]]
    ],
    wishlists: [['Family trips', ['lf-chi-0007', 'lf-sf-0019', 'lf-aus-0044']]]
  },
  'lf-user-review': {
    person: 'Grace Lindqvist', first: 'Grace', last: 'Lindqvist', email: 'grace.lindqvist@example.com', phone: '+1 206 555 0123', since: '2020-02-17', card: { brand: 'Visa', last4: '8832' },
    about: 'Designer who likes small, quiet places and writes honest reviews.',
    saved_guests: [['Grace Lindqvist', 'adult'], ['Maya Lindqvist', 'adult']],
    stays: [
      ['lf-aus-0022', '2025-06-12', '2025-06-15', TWO, 30, [5, 5, 5, 5, 5, 5, 4, 'Calm little condo with a shady balcony. Host was lovely.']],
      ['lf-chi-0033', '2026-03-19', '2026-03-22', TWO, 26, [4, 4, 4, 5, 4, 4, 4, 'Comfortable and quiet. Kitchen could use a few more pans.']],
      ['lf-chi-0015', '2026-10-09', '2026-10-12', TWO, 40, null, { cancelled_at: '2026-09-30T12:15:00-05:00' }],
      ['lf-sf-0026', '2026-11-25', '2026-11-28', TWO, 34, null, {}],
      ['lf-sf-0008', '2026-12-20', '2026-12-23', TWO, 28, null, {}]
    ],
    threads: [
      ['lf-sf-0026', 4, [
        ['guest', '2026-11-25T16:42:00-08:00', 'Hi {host}, we just arrived but the lockbox code from the check-in instructions does not open the box. Could you check it?'],
        ['host', '2026-11-25T17:21:00-08:00', 'So sorry Grace! The code was reset this week. Please try the new code I just added to your check-in instructions.'],
        ['guest', '2026-11-25T17:29:00-08:00', 'The new one worked, we are in. It took us about 45 minutes on the doorstep.']]],
      ['lf-sf-0008', 5, [['guest', '2026-11-30T12:05:00-08:00', 'Hi {host}, is there street parking near the flat for our December stay?'], ['host', '2026-11-30T13:40:00-08:00', 'Hi Grace, there is a garage two blocks away and some free street parking on weekends.']]]
    ],
    wishlists: [['SF someday', ['lf-sf-0004', 'lf-sf-0012']]]
  },
  'lf-user-min': {
    person: 'Riley Brandt', first: 'Riley', last: 'Brandt', email: 'riley.brandt@example.com', phone: '+1 512 555 0108', since: '2026-11-30', card: { brand: 'Visa', last4: '1006' },
    about: 'New guest with no trips yet.', saved_guests: [['Riley Brandt', 'adult']], stays: [], threads: [], wishlists: []
  }
};
// Listing attributes forced so that each seeded task has exactly one right answer (recorded in dataset/sources.json).
const FORCED = {
  'lf-aus-0017': { type_of_place: 'entire_home', property_type: 'bungalow', bedrooms: 2, min_stay: 2, policy: 'flexible', factor: 1.0, self_check_in: 'smart_lock', quality: 4.85 },
  'lf-aus-0005': { quality: 4.1 },
  'lf-aus-0031': { quality: 4.5 },
  'lf-chi-0042': { type_of_place: 'entire_home', property_type: 'flat', bedrooms: 2, min_stay: 2, policy: 'flexible', crib: true, factor: 0.92, guests_included: 4 },
  'lf-chi-0011': { type_of_place: 'entire_home', property_type: 'apartment', bedrooms: 2, min_stay: 2, policy: 'moderate', crib: true, factor: 0.8 },
  'lf-chi-0023': { type_of_place: 'entire_home', property_type: 'condo', bedrooms: 2, min_stay: 1, policy: 'flexible', crib: false, factor: 0.72 },
  'lf-chi-0036': { type_of_place: 'private_room', property_type: 'room', bedrooms: 1, min_stay: 1, policy: 'flexible', crib: true, factor: 1.0 },
  'lf-chi-0050': { type_of_place: 'entire_home', property_type: 'apartment', bedrooms: 1, min_stay: 1, policy: 'flexible', crib: true, sofa: true, factor: 0.75 },
  'lf-chi-0007': { type_of_place: 'entire_home', property_type: 'home', bedrooms: 2, min_stay: 2, policy: 'flexible', crib: true, factor: 1.3 },
  'lf-chi-0029': { type_of_place: 'entire_home', property_type: 'townhouse', bedrooms: 3, min_stay: 2, policy: 'flexible', crib: true, factor: 1.25 },
  'lf-sf-0019': { type_of_place: 'entire_home', property_type: 'flat', bedrooms: 2, min_stay: 2, policy: 'flexible', crib: true },
  'lf-aus-0044': { type_of_place: 'entire_home', property_type: 'home', bedrooms: 3, min_stay: 2, policy: 'flexible', crib: true },
  'lf-sf-0026': { type_of_place: 'entire_home', property_type: 'apartment', bedrooms: 1, min_stay: 2, self_check_in: 'lockbox', check_in_time: '16:00', checkout_time: '11:00' },
  'lf-sf-0008': { type_of_place: 'entire_home', property_type: 'flat', bedrooms: 1, min_stay: 2, policy: 'moderate', checkout_time: '11:00' }
};
// Nights kept free of generated bookings and host blocks: the seeded tasks' target stays and their distractors.
const KEEP_FREE = [
  ['lf-aus-0017', '2026-12-18', '2026-12-21'], ['lf-aus-0005', '2026-12-18', '2026-12-21'], ['lf-aus-0031', '2026-12-18', '2026-12-21'],
  ...['lf-chi-0042', 'lf-chi-0011', 'lf-chi-0023', 'lf-chi-0036', 'lf-chi-0050'].map(id => [id, '2026-12-26', '2026-12-29'])
];
// The read-side host account in every seed: the host of the family task's listing.
const HOST_VIEW_LISTING = 'lf-chi-0042';
module.exports = { USERS, CLOCKS, FORCED, KEEP_FREE, HOST_VIEW_LISTING };
