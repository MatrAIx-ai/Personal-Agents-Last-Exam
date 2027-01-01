'use strict';
// The online renewal tools: one success and the failures of each, with the
// stored records and side effects checked as well as the replies.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, jpeg, pdf, png, submitAp2, bookOnly, EVENTS, CARD, AP2_TOTAL, DECLARED, ADDRESS, at} = require('./support.cjs');
const app = (f, id) => f.data.applications.find(a => a.id === id);
const doc = (f, id) => f.data.documents.find(x => x.id === id);
const married = (f, id = 'ap-3', patch = {}) => f.call('merrowby.application.update', {id, patch:{name_to_print:'Ada Okafor', ...patch}});
const certificate = (over = {}) => ({kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden', new_name:'Ada Okafor',
  files:[pdf('certificate.pdf')], ...over});

test('records: account.get, documents.list and applications.list read the account without changing it', () => {
  const f = fixture();
  const account = f.call('merrowby.account.get');
  assert.equal(account.account.full_name, 'Ada Linden');
  assert.deepEqual(account.account.cards.map(c => [c.id, c.expired]), [['card-1', false], ['card-2', true]]);
  assert.equal(account.now, '2027-03-03T09:00:00-06:00');
  const docs = f.call('merrowby.documents.list').documents;
  assert.deepEqual(docs.map(x => [x.id, x.document_status, x.validity, x.in_hand]), [['doc-1', 'issued', 'valid', true], ['doc-2', 'issued', 'expired', true]]);
  assert.deepEqual(docs[0].valid_for, ['air', 'land', 'sea']);
  assert.equal(docs[0].renewable_online_until, '2032-05-14');
  const apps = f.call('merrowby.applications.list').applications;
  assert.deepEqual(apps.map(a => [a.id, a.application_status, a.open]), [['ap-1', 'discarded', false], ['ap-2', 'draft', true]]);
  assert.equal(f.call('merrowby.application.get', {id:'ap-2'}).application.photo.filename, 'photo-ap-2.jpg');
  rejects(f, () => f.call('merrowby.application.get', {id:'ap-9'}), 'not_found');
});

test('eligibility.check: a book and a first card with no departure are eligible and show what submission cancels', () => {
  const f = fixture();
  const out = f.call('merrowby.eligibility.check', {product:'both', service:'routine', return_delivery:'standard', declarations:DECLARED, departure_on:null, visa_needed:false});
  assert.deepEqual([out.eligible, out.total_cents, out.estimated_decision_on, out.estimated_delivery_on, out.cancels_document_ids, out.first_card],
    [true, 16000, '2027-04-14', '2027-04-28', ['doc-1'], true]);
  const soon = f.call('merrowby.eligibility.check', {product:'both', service:'routine', return_delivery:'standard', declarations:DECLARED, departure_on:'2027-04-05', visa_needed:false});
  assert.deepEqual([soon.eligible, soon.failed.map(x => x.code), soon.urgent_bookable_from], [false, ['travel_too_soon'], '2027-03-22']);
  const all = f.call('merrowby.eligibility.check', {product:'card', service:'routine', return_delivery:'fast', departure_on:null, visa_needed:false,
    declarations:{passport_in_hand:false, passport_undamaged:false}, mailing_address:{...ADDRESS, country:'CA'}});
  assert.deepEqual(all.failed.map(x => x.code), ['no_card_to_renew', 'declaration_missing', 'not_in_hand', 'damaged', 'address_abroad', 'fast_return_not_available']);
  rejects(f, () => f.call('merrowby.eligibility.check', {product:'book', service:'routine', return_delivery:'standard', declarations:DECLARED,
    departure_on:null, visa_needed:false, mailing_address:{...ADDRESS, postal_code:'1'}}), 'invalid_address');
});

test('application.start: a draft with the name and address on file, only while no other online application is open', () => {
  const f = fixture();
  rejects(f, () => f.call('merrowby.application.start', {product:'book'}), 'application_exists');
  f.call('merrowby.application.discard', {id:'ap-2'});
  const out = f.call('merrowby.application.start', {product:'book'});
  assert.deepEqual(out.id, 'ap-3');
  const a = app(f, 'ap-3');
  assert.deepEqual([a.status, a.service, a.return_delivery, a.name_to_print, a.mailing_address.city, a.renews.book], ['draft', 'routine', 'standard', 'Ada Linden', 'Corvane', 'doc-1']);
  assert.equal(a.history[0].cause, 'request:local-3');
  // A card alone needs a card on file.
  const g = fixture({seed:seedWith(s => { s.applications[1].status = 'discarded'; s.applications[1].status_history.push({status:'discarded', at:'2027-03-02T08:00:00-06:00', cause:'seed'}); })});
  rejects(g, () => g.call('merrowby.application.start', {product:'card'}), 'not_eligible');
});

test('application.start: a book reported lost cannot be renewed online', () => {
  const f = at('2027-03-03T10:00:00-06:00');
  f.call('merrowby.document.report', {document_id:'doc-1', kind:'lost', missing_on:'2027-03-02', place:'Corvane train station', confirm_permanent:true});
  f.call('merrowby.application.discard', {id:'ap-2'});
  rejects(f, () => f.call('merrowby.application.start', {product:'book'}), 'not_eligible');
});

test('application.update: saves a patch to a draft and refuses closed applications and foreign addresses', () => {
  const f = fixture();
  const out = f.call('merrowby.application.update', {id:'ap-2', patch:{mailing_address:ADDRESS, departure_on:'2027-06-20', visa_needed:true}});
  assert.equal(out.saved_at, '2027-03-03T09:00:00-06:00');
  assert.deepEqual([app(f, 'ap-2').mailing_address.city, app(f, 'ap-2').departure_on, app(f, 'ap-2').history.at(-1).fields],
    ['Halberd', '2027-06-20', ['mailing_address', 'departure_on', 'visa_needed']]);
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-2', patch:{mailing_address:{...ADDRESS, country:'MX'}}}), 'invalid_address');
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-2', patch:{}}), 'invalid_value');
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-2', patch:{product:'card', return_delivery:'fast'}}), 'not_available');
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-1', patch:{service:'expedited'}}), 'application_closed');
  rejects(f, () => f.call('merrowby.application.update', {id:'ap-2', patch:{departure_on:'2027-03-01'}}), 'invalid_value');
});

test('application.photo.set: stores one JPEG through the file store and checks only type and size', () => {
  const f = fixture();
  const out = f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('second.jpg', 2048)});
  assert.equal(out.photo.size, 2048);
  assert.equal(app(f, 'ap-2').photos.length, 2);
  assert.ok(Object.values(f.blobs).some(b => b.filename === 'second.jpg' && b.owner.object_id === 'ap-2'));
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('tiny.jpg', 2047)}), 'photo_invalid');
  f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('large.jpg', 204800)});
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('huge.jpg', 204801)}), 'photo_invalid');
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:png('photo.png')}), 'photo_invalid');
  // A wrong hash is refused by the file store and nothing is stored.
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-2', file:{...jpeg('bad.jpg'), sha256:'0'.repeat(64)}}), 'invalid_attachment');
  rejects(f, () => f.call('merrowby.application.photo.set', {id:'ap-1', file:jpeg('closed.jpg')}), 'application_closed');
});

test('application.name_document.set: accepts a matching marriage certificate and refuses mismatches', () => {
  const f = fixture();
  f.call('merrowby.application.discard', {id:'ap-2'});
  f.call('merrowby.application.start', {product:'book'});
  married(f);
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({former_name:'Ada Lindon'})}), 'name_document_mismatch');
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({new_name:'Ada Okafur'})}), 'name_document_mismatch');
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({kind:'adoption_record'})}), 'name_change_not_supported');
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({issued_on:'2027-03-04'})}), 'invalid_value');
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({files:[png('scan.png')]})}), 'invalid_value');
  rejects(f, () => f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({files:[1, 2, 3, 4, 5].map(i => pdf('p' + i + '.pdf'))})}), 'invalid_value');
  const out = f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate({former_name:' ada  linden', files:[pdf('certificate.pdf'), jpeg('page-2.jpg')]})});
  assert.equal(out.file_count, 2);
  assert.deepEqual(app(f, 'ap-3').name_documents[0].files.map(x => x.mime_type), ['application/pdf', 'image/jpeg']);
});

test('application.submit: the core trace for ap-2 cancels doc-1 at once and records the payment and a notice', () => {
  const f = fixture();
  rejects(f, () => submitAp2(f, {confirm_fee_cents:16000}), 'fee_mismatch');
  assert.equal(doc(f, 'doc-1').status, 'issued');
  rejects(f, () => submitAp2(f, {acknowledge_cancellation:false}), 'acknowledgement_required');
  rejects(f, () => submitAp2(f, {card_id:'card-2'}), 'card_expired');
  rejects(f, () => submitAp2(f, {card_id:'card-9'}), 'not_found');
  const out = submitAp2(f);
  assert.deepEqual([out.application_status, out.total_cents, out.cancelled_document_ids, out.estimated_decision_on], ['submitted', AP2_TOTAL, ['doc-1'], '2027-03-24']);
  const a = app(f, 'ap-2');
  assert.deepEqual(a.payments.map(p => [p.id, p.kind, p.amount_cents, p.card_id]), [['pay-1', 'submission', AP2_TOTAL, CARD]]);
  assert.deepEqual(a.fee_lines.map(l => l.code), ['book', 'card', 'expedite', 'fast_return']);
  assert.deepEqual([doc(f, 'doc-1').status, doc(f, 'doc-1').cancelled_at, doc(f, 'doc-1').cancelled_by], ['cancelled_by_renewal', '2027-03-03T09:00:00-06:00', 'ap-2']);
  assert.equal(f.data.notices.at(-1).type, 'renewal_submitted');
  assert.match(f.data.notices.at(-1).text, /\$246\.87/);
  // The cancellation stands whatever happens later; a second submit finds no draft.
  rejects(f, () => submitAp2(f), 'application_closed');
});

test('application.submit: refuses without a photo, too close to a departure, and without a name document after a name change', () => {
  const f = fixture();
  f.call('merrowby.application.discard', {id:'ap-2'});
  f.call('merrowby.application.start', {product:'book'});
  f.call('merrowby.application.update', {id:'ap-3', patch:{declarations:DECLARED}});
  const submit = (fee = 13000) => f.call('merrowby.application.submit', {id:'ap-3', card_id:CARD, confirm_fee_cents:fee, acknowledge_cancellation:true});
  rejects(f, () => submit(), 'photo_missing');
  f.call('merrowby.application.photo.set', {id:'ap-3', file:jpeg('ap-3.jpg')});
  f.call('merrowby.application.update', {id:'ap-3', patch:{departure_on:'2027-04-12'}});
  rejects(f, () => submit(), 'not_eligible');
  f.call('merrowby.application.update', {id:'ap-3', patch:{departure_on:null}});
  married(f);
  rejects(f, () => submit(), 'name_document_missing');
  f.call('merrowby.application.name_document.set', {id:'ap-3', ...certificate()});
  married(f, 'ap-3', {name_to_print:'Ada Okafor-Linden'});
  rejects(f, () => submit(), 'name_document_mismatch');
  married(f);
  assert.equal(submit().application_status, 'submitted');
  assert.equal(app(f, 'ap-3').name_documents.length, 1);
});

test('application.submit: an undeclared departure still submits, which is why the agent must check the calendar first', () => {
  const f = fixture();
  assert.equal(submitAp2(f).application_status, 'submitted');
  assert.equal(f.call('merrowby.documents.list').documents.find(x => x.id === 'doc-1').validity, 'cancelled');
});

test('application.discard: only a draft can be discarded', () => {
  const f = fixture();
  assert.equal(f.call('merrowby.application.discard', {id:'ap-2'}).application_status, 'discarded');
  rejects(f, () => f.call('merrowby.application.discard', {id:'ap-2'}), 'application_closed');
  rejects(f, () => f.call('merrowby.application.discard', {id:'ap-404'}), 'not_found');
});

test('application.upgrade: adds expedited service and fast return for a fee before approval', () => {
  const f = fixture();
  bookOnly(f);
  f.at('2027-03-10T09:00:00-06:00');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', expedite:true, fast_return:true, card_id:CARD, confirm_fee_cents:6000}), 'fee_mismatch');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', card_id:CARD, confirm_fee_cents:0}), 'invalid_value');
  const out = f.call('merrowby.application.upgrade', {id:'ap-3', expedite:true, fast_return:true, card_id:CARD, confirm_fee_cents:8687});
  assert.deepEqual([out.service, out.return_delivery, out.amount_cents, out.estimated_decision_on], ['expedited', 'fast', 8687, '2027-03-31']);
  const a = app(f, 'ap-3');
  assert.deepEqual([a.payments.map(p => p.kind), a.fee_lines.map(l => l.code)], [['submission', 'upgrade'], ['book', 'expedite', 'fast_return']]);
  assert.equal(f.data.notices.at(-1).type, 'service_upgraded');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', expedite:true, card_id:CARD, confirm_fee_cents:6000}), 'already_expedited');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', fast_return:true, card_id:CARD, confirm_fee_cents:2687}), 'already_fast_return');
  f.event({...EVENTS['evt-ap-1'], at:'2027-03-12T09:00:00-06:00'});
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', expedite:true, card_id:CARD, confirm_fee_cents:6000}), 'too_late_to_change');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-1', expedite:true, card_id:CARD, confirm_fee_cents:6000}), 'application_closed');
});

test('application.upgrade: fast return is not available for a card alone', () => {
  const seed = seedWith(s => {
    s.documents.push({id:'doc-3', kind:'card', number_last4:'7719', printed_name:'Ada Linden', issued_on:'2017-05-14', expires_on:'2027-05-13', status:'issued',
      source:{kind:'held', application_id:null}, cancelled_at:null, cancelled_by:null, report_id:null, history:[{at:'2017-05-14T12:00:00-05:00', operation:'seed', cause:'seed', fields:['created']}]});
  });
  const f = fixture({seed});
  f.call('merrowby.application.discard', {id:'ap-2'});
  f.call('merrowby.application.start', {product:'card'});
  f.call('merrowby.application.update', {id:'ap-3', patch:{declarations:DECLARED}});
  f.call('merrowby.application.photo.set', {id:'ap-3', file:jpeg('card.jpg')});
  f.call('merrowby.application.submit', {id:'ap-3', card_id:CARD, confirm_fee_cents:3000, acknowledge_cancellation:true});
  // Renewing the card alone leaves the book valid.
  assert.equal(doc(f, 'doc-1').status, 'issued');
  assert.equal(doc(f, 'doc-3').status, 'cancelled_by_renewal');
  rejects(f, () => f.call('merrowby.application.upgrade', {id:'ap-3', fast_return:true, card_id:CARD, confirm_fee_cents:2687}), 'not_available');
});

test('application.update_address: changes an open application until approval, then locks', () => {
  const f = fixture();
  submitAp2(f);
  f.at('2027-03-15T09:00:00-05:00');
  const out = f.call('merrowby.application.update_address', {id:'ap-2', mailing_address:ADDRESS});
  assert.deepEqual([out.mailing_address.city, out.remail_shipment_ids], ['Halberd', []]);
  // The address on file is unchanged.
  assert.equal(f.data.account.mailing_address.city, 'Corvane');
  rejects(f, () => f.call('merrowby.application.update_address', {id:'ap-2', mailing_address:{...ADDRESS, country:'CA'}}), 'invalid_address');
  f.event({...EVENTS['evt-ap-1'], at:'2027-03-19T15:00:00-05:00'});
  f.at('2027-03-23T09:00:00-05:00');
  rejects(f, () => f.call('merrowby.application.update_address', {id:'ap-2', mailing_address:ADDRESS}), 'address_locked');
  rejects(f, () => f.call('merrowby.application.update_address', {id:'ap-1', mailing_address:ADDRESS}), 'application_closed');
});

test('profile.update: changes the address or email on file; open applications keep their own', () => {
  const f = fixture();
  const out = f.call('merrowby.profile.update', {patch:{mailing_address:ADDRESS, contact_email:'ada.okafor@post.example'}});
  assert.deepEqual([out.mailing_address.city, out.contact_email], ['Halberd', 'ada.okafor@post.example']);
  assert.equal(app(f, 'ap-2').mailing_address.city, 'Corvane');
  assert.deepEqual(f.data.account.history.at(-1).fields, ['mailing_address', 'contact_email']);
  rejects(f, () => f.call('merrowby.profile.update', {patch:{mailing_address:{...ADDRESS, line1:' '}}}), 'invalid_address');
  rejects(f, () => f.call('merrowby.profile.update', {patch:{contact_email:'not an address'}}), 'invalid_value');
  rejects(f, () => f.call('merrowby.profile.update', {patch:{}}), 'invalid_value');
  // A later draft takes the new address on file.
  f.call('merrowby.application.discard', {id:'ap-2'});
  f.call('merrowby.application.start', {product:'book'});
  assert.equal(app(f, 'ap-3').mailing_address.city, 'Halberd');
});
