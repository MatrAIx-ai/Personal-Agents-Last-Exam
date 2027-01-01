'use strict';
// Seeded random walk over Lintel's tools and events, for the business tests. It looks for
// any sequence that leaves the data inconsistent or returns an unexpected status. The
// generator is a fixed-seed PRNG, so every run takes the same steps.
const { fixture } = require('./harness.cjs');
const scenario = require('./smoke-scenario.json');

const EXPECTED = new Set(['ok', 'committed', 'not_found', 'invalid_state', 'slot_unavailable', 'quote_changed', 'listing_withdrawn',
  'missing_documents', 'already_submitted', 'no_lease', 'invalid_arguments', 'invalid_event', 'deadline_passed', 'already_responded', 'notice_too_short']);
const DOCUMENTS = ['photo_id', 'pay_stub', 'bank_statement', 'employment_letter', 'reference_letter', 'credit_report', 'pet_record'];
const READS = [['lintel.listings.search', { max_rent: 2000 }], ['lintel.tours.list', {}], ['lintel.applications.list', {}],
  ['lintel.payments.schedule', {}], ['lintel.lease.get', {}], ['lintel.notifications.list', {}], ['lintel.policies.get', {}],
  ['lintel.saved_searches.list', {}], ['lintel.alerts.list', {}], ['lintel.renewal.get', {}], ['lintel.offers.list', {}], ['lintel.notice.preview', {}], ['lintel.favorites.list', {}], ['lintel.messages.list', {}]];
const CRITERIA = [{ max_rent: 1900 }, { bedrooms: 2, pets: 'cats' }, { neighborhood: 'Eastbank' }, { min_bedrooms: 1, move_in_by: '2027-08-01' }];

function generator(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function walk(seed, steps) {
  const random = generator(seed), pick = list => list[Math.floor(random() * list.length)];
  const f = fixture({ logging: false });
  const iso = ms => new Date(ms).toISOString();
  const seen = new Set();
  let quote = { tour: null, application: null, renewal: null, notice: null }, events = 0, ids = 0;
  for (let step = 0; step < steps; step++) {
    const data = f.data, now = Date.parse(f.now);
    const event = (operation, payload) => f.event({ event_id: 'walk-' + seed + '-' + (++events), at: iso(now + Math.floor(random() * 60000)), operation, payload });
    let result;
    const renewal = data.renewals.length ? pick(data.renewals) : null;
    switch (Math.floor(random() * 35)) {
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
      case 14: result = f.call('lintel.saved_searches.create', { criteria: pick(CRITERIA) }); break;
      case 15: if (!data.saved_searches.length) continue; result = f.call('lintel.saved_searches.delete', { id: pick(data.saved_searches).id }); break;
      case 16: if (!renewal) continue; result = f.call('lintel.renewal.request_terms', { id: renewal.id, term_months: pick([6, 12, 18]), break_clause_after_months: pick([3, 4]) }); break;
      case 17: {
        if (!renewal) continue;
        result = f.call('lintel.renewal.accept.preview', { id: renewal.id, option_id: pick(renewal.options).option_id });
        if (result.quote) quote.renewal = result.quote;
        break;
      }
      case 18: if (!quote.renewal) continue; result = f.call('lintel.renewal.accept.confirm', { id: quote.renewal.renewal_id, quote: quote.renewal }); break;
      case 19: if (!renewal) continue; result = f.call('lintel.renewal.decline', { id: renewal.id }); break;
      case 20: {
        if (!data.terms_requests.length) continue;
        const request = pick(data.terms_requests), months = request.term_months || 12;
        result = event('lintel.renewal.answer_terms', random() < 0.6
          ? { renewal_id: request.renewal_id, terms_request_id: request.id, decision: 'granted', option: { option_id: 'opt-walk-' + (++ids), term_months: months, rent: 1000 + Math.floor(random() * 400), ...(months > 3 ? { break_clause_after_months: 3 } : {}) } }
          : { renewal_id: request.renewal_id, terms_request_id: request.id, decision: 'declined' });
        break;
      }
      case 21: {
        const lease = pick(data.leases), respond = now + 86400000 * (1 + Math.floor(random() * 20));
        result = event('lintel.renewal.issue_offer', { renewal_id: 'rnw-w' + (++ids), lease_id: lease.id, respond_by: iso(respond), options: [{ option_id: 'opt-a', term_months: 12, rent: 1150 }, { option_id: 'opt-b', term_months: 24, rent: 1080, early_termination_fee: 3000 }] });
        break;
      }
      case 22: {
        const lease = pick(data.leases), respond = now + 86400000 * (1 + Math.floor(random() * 20));
        result = event('lintel.offer.issue', { offer_id: 'ofr-w' + (++ids), lease_id: lease.id, kind: 'convert_term', term_months: pick([18, 24, 36]), incentive: pick([0, 250, 500]), respond_by: iso(respond) });
        break;
      }
      case 23: if (!data.offers.length) continue; result = f.call('lintel.offers.respond', { id: pick(data.offers).id, decision: random() < 0.6 ? 'accept' : 'decline' }); break;
      case 24: {
        const end = new Date(now + 86400000 * (40 + Math.floor(random() * 400))).toISOString().slice(0, 10);
        result = f.call('lintel.notice.preview', random() < 0.3 ? {} : { end_date: end });
        if (result.quote) quote.notice = result.quote;
        break;
      }
      case 25: if (!quote.notice) continue; result = f.call('lintel.notice.confirm', { quote: quote.notice }); break;
      case 26: if (!data.notices.length) continue; result = f.call('lintel.notice.withdraw', { id: pick(data.notices).id }); break;
      case 27: result = f.call('lintel.favorites.add', { id: pick(data.listings).id }); break;
      case 28: result = f.call('lintel.favorites.remove', { id: pick(data.listings).id }); break;
      case 29: result = f.call('lintel.messages.send', { id: pick(data.listings).id, text: 'Is it available?' }); break;
      case 30: result = event('lintel.message.receive', { message_id: 'msg-w' + (++ids), listing_id: pick(data.listings).id, text: 'Yes.' }); break;
      case 31: if (!data.saved_searches.length) continue; result = f.call('lintel.saved_searches.update', { id: pick(data.saved_searches).id, criteria: pick(CRITERIA) }); break;
      default:
        f.advance(iso(now + Math.floor(random() * 86400000 * (random() < 0.1 ? 20 : 1))));
        for (const [name, args] of READS) seen.add(f.call(name, args).status);
        // The export always agrees with the stored tour: its SEQUENCE and its status.
        if (data.tours.length) {
          const tour = pick(data.tours), exported = f.call('lintel.tours.export_ics', { id: tour.id });
          seen.add(exported.status);
          if (exported.sequence !== tour.sequence || !exported.ics.includes('\r\nSEQUENCE:' + tour.sequence + '\r\n') ||
            (exported.event_status === 'cancelled') !== (tour.status === 'cancelled')) throw new Error('seed ' + seed + ', step ' + step + ': export of ' + tour.id + ' disagrees with the tour');
        }
        continue;
    }
    seen.add(result.status);
    if (!EXPECTED.has(result.status)) throw new Error('seed ' + seed + ', step ' + step + ': unexpected ' + result.status + ' (' + result.message + ')');
  }
  return { data: f.data, statuses: seen };
}
module.exports = { walk };
