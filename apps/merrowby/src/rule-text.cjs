'use strict';
// Every rule in words, built from the seed's values, so the text a reader sees
// always matches the values the functions apply.
const {dollars} = require('./rules.cjs');

function statements(r, zone) {
  const o = r.online_renewal, e = r.estimates, f = r.fees_cents, u = r.urgent;
  return [
    ['time', `Windows in days count local dates in ${zone}. "Within N days after a date" runs to the end of the Nth local day after it. Amounts are whole US cents. No fee is refunded.`],
    ['eligibility', `A book or card can be renewed online when it was issued at age ${o.min_age_at_issue} or older, no more than ${o.max_years_since_issue} years before the submission date, is in the applicant's hands, undamaged and not reported lost or stolen, the applicant lives in ${r.home_country} and the mailing address is there.`],
    ['travel', `Either no international departure is planned, or the next international departure is at least ${o.min_days_to_departure} days after the submission date.`],
    ['books_and_cards', 'A renewal covers a book, a card or both. A card alone can be renewed only when a card is on file. A first card can be added only together with a book.'],
    ['card_use', `A passport card is valid for land and sea crossings from ${r.card_regions.join(', ')}. It is never valid for international flights.`],
    ['validity', `A new book or card is valid for ${r.validity_years} years less one day.`],
    ['fees', `A book costs ${dollars(f.book)} and a card ${dollars(f.card)}. Expedited service adds ${dollars(f.expedite)} per application. Fast return delivery adds ${dollars(f.fast_return)} and applies to the book only; a card always travels by standard post.`],
    ['estimates', `The estimated decision date is the submission date plus ${e.routine_days} days for routine service or ${e.expedited_days} days for expedited service. After an upgrade it is the earlier of the routine estimate and the upgrade date plus ${e.expedited_days} days. Days while a correction is open are added. Delivery is estimated at ${e.standard_delivery_days} days after mailing by standard post or ${e.fast_delivery_days} days by fast delivery.`],
    ['cancellation', 'Submitting an online renewal cancels each replaced document for travel at that moment, whatever happens to the application later. Submission requires acknowledge_cancellation true.'],
    ['photo', `The photo is one ${r.photo.mime_types.join(' or ')} file between ${r.photo.min_bytes / 1024} and ${r.photo.max_bytes / 1024} KiB. Merrowby checks only the file type and size.`],
    ['name_change', `A name change needs a ${r.name_document.kinds.map(k => k.replace(/_/g, ' ')).join(', a ')}, with 1 to ${r.name_document.max_files} ${r.name_document.mime_types.join(' or ')} files. Its former name must match the name on the document being renewed and its new name the name to print, ignoring case and repeated spaces. Its issue date must not be after today.`],
    ['corrections', `The agency may ask for a new photo or name document with a response deadline, usually ${r.correction_response_days} days. A response at or before the deadline returns the application to in_process. After the deadline it reads closed_incomplete, which is final.`],
    ['drafts', `An account has at most one open online application. A draft not saved for ${r.draft_expiry_days} days reads draft_expired and can only be discarded.`],
    ['address', `Changing the address on file does not change an open application. An application's address can be changed until approval. A document returned to the agency is held for ${r.return_hold_days} days after its return scan; an address change during the hold records a request to mail it again. After the hold the document reads cancelled_unclaimed.`],
    ['urgent', `An urgent travel appointment can be booked when the departure is within ${u.days} days, or ${u.visa_days} days when a visa must be obtained first. The slot must start before the departure date. There is at most one open appointment, none while an office application is in process, and it can be changed or cancelled up to ${u.change_cutoff_hours} hours before it starts. At an attended visit the office takes an application for a new book with expedited service and cancels the current book if still valid.`],
    ['lost_or_stolen', 'A lost or stolen report is final. The document is invalid for travel from that moment, even if it is found later. A document that is not in the applicant\'s hands cannot be reported.']
  ].map(([rule, text]) => ({rule, text}));
}
module.exports = {statements};
