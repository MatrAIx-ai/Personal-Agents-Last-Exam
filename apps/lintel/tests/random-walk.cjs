'use strict';
// Seeded random walk over Lintel's tools and events, for the business tests. It looks for
// any sequence that leaves the data inconsistent or returns an unexpected status. The
// generator is a fixed-seed PRNG, so every run takes the same steps.
const { fixture } = require('./harness.cjs');
const scenario = require('../examples/scenario.json');

const EXPECTED = new Set(['ok', 'committed', 'not_found', 'invalid_state', 'slot_unavailable', 'quote_changed', 'listing_withdrawn',
  'missing_documents', 'already_submitted', 'no_lease', 'invalid_arguments', 'invalid_event']);
const DOCUMENTS = ['photo_id', 'pay_stub', 'bank_statement', 'employment_letter', 'reference_letter', 'credit_report', 'pet_record'];
const READS = [['lintel.listings.search', { max_rent: 2000 }], ['lintel.tours.list', {}], ['lintel.applications.list', {}],
  ['lintel.payments.schedule', {}], ['lintel.lease.get', {}], ['lintel.notifications.list', {}], ['lintel.policies.get', {}]];

function generator(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function walk(seed, steps) {
  const random = generator(seed), pick = list => list[Math.floor(random() * list.length)];
  const f = fixture({ logging: false });
  const iso = ms => new Date(ms).toISOString();
  const seen = new Set();
  let quote = { tour: null, application: null }, events = 0;
  for (let step = 0; step < steps; step++) {
    const data = f.data, now = Date.parse(f.now);
    const event = (operation, payload) => f.event({ event_id: 'walk-' + seed + '-' + (++events), at: iso(now + Math.floor(random() * 60000)), operation, payload });
    let result;
    switch (Math.floor(random() * 15)) {
      case 0: result = f.call('lintel.tours.book.preview', { id: pick(data.slots).id }); if (result.quote) quote.tour = result.quote; break;
      case 1: if (!quote.tour) continue; result = f.call('lintel.tours.book.confirm', { id: quote.tour.slot_id, quote: quote.tour }); break;
      case 2: if (!data.tours.length) continue; result = f.call('lintel.tours.reschedule', { id: pick(data.tours).id, slot_id: pick(data.slots).id }); break;
      case 3: if (!data.tours.length) continue; result = f.call('lintel.tours.cancel', { id: pick(data.tours).id }); break;
      case 4: result = f.call('lintel.applications.start', { id: pick(data.listings).id }); break;
      case 5: result = f.call('lintel.applications.update', { id: pick(data.applications).id, patch: { documents: DOCUMENTS.filter(() => random() < 0.5).map(kind => ({ kind, name: kind })) } }); break;
      case 6: result = f.call('lintel.applications.submit.preview', { id: pick(data.applications).id }); if (result.quote) quote.application = result.quote; break;
      case 7: if (!quote.application) continue; result = f.call('lintel.applications.submit.confirm', { id: quote.application.application_id, quote: quote.application }); break;
      case 8: result = f.call('lintel.applications.withdraw', { id: pick(data.applications).id }); break;
      case 9: result = event('lintel.tour.slot_take', { slot_id: pick(data.slots).id }); break;
      case 10: if (!data.tours.length) continue; result = event('lintel.tour.cancel_by_landlord', { tour_id: pick(data.tours).id, reason: 'agent unavailable', slot_reopens: random() < 0.5 }); break;
      case 11: result = event('lintel.application.set_status', { application_id: pick(data.applications).id, status: pick(['more_info_needed', 'approved', 'rejected']), note: '' }); break;
      case 12: if (random() < 0.7) continue; result = event('lintel.listing.withdraw', { listing_id: pick(data.listings).id, reason: 'leased' }); break;
      case 13: {
        const start = now + 3600000 * (1 + Math.floor(random() * 200));
        result = event('lintel.listing.upsert', { listing: { ...scenario.payload.listing, id: random() < 0.5 ? 'lst-9' + String(events).padStart(3, '0') : pick(data.listings).id, rent: 900 + Math.floor(random() * 2000) },
          slots: [{ id: 'slot-walk-' + seed + '-' + events, start: iso(start), end: iso(start + 1800000) }] });
        break;
      }
      default:
        f.advance(iso(now + Math.floor(random() * 86400000 * (random() < 0.1 ? 20 : 1))));
        for (const [name, args] of READS) seen.add(f.call(name, args).status);
        continue;
    }
    seen.add(result.status);
    if (!EXPECTED.has(result.status)) throw new Error('seed ' + seed + ', step ' + step + ': unexpected ' + result.status + ' (' + result.message + ')');
  }
  return { data: f.data, statuses: seen };
}
module.exports = { walk };
