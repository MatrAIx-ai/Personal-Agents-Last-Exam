'use strict';
const c = require('./common.cjs');
function validateSeed(ctx, data) {
  if (!data.account_id || !data.owner_person_id) c.fail('invalid_seed', 'Missing account/owner.');
  if (!data.resort || !data.resort.id) c.fail('invalid_seed', 'Missing resort record.');
  if (ctx.binding) {
    const p = ctx.binding.people.some(x => x.person_id === data.owner_person_id);
    const a = ctx.binding.accounts.some(x => x.app_id === 'snowline' && x.account_id === data.account_id && x.owner_person_id === data.owner_person_id);
    if (!p || !a) c.fail('invalid_seed', 'Account and owner must exist in binding.');
  }
  const seen = new Set();
  for (const coll of c.COLLECTIONS) {
    if (!Array.isArray(data[coll])) c.fail('invalid_seed', 'Missing ' + coll);
    for (const item of data[coll]) {
      if (seen.has(item.id)) c.fail('invalid_seed', 'Duplicate ID ' + item.id);
      seen.add(item.id);
      if (!item.history || !item.history.length) c.fail('invalid_seed', 'Missing history ' + item.id);
    }
  }
  const guests = new Set(data.guests.map(g => g.id));
  const products = new Set(data.pass_products.map(p => p.id));
  const lessonOfferings = new Set(data.lesson_offerings.map(o => o.id));
  const rentalOfferings = new Set(data.rental_offerings.map(o => o.id));
  const lifts = new Set(data.lifts.map(l => l.id));
  const passes = new Set(data.passes.map(p => p.id));
  const lessons = new Set(data.lessons.map(l => l.id));
  for (const p of data.passes) {
    if (!guests.has(p.guest_id)) c.fail('invalid_seed', 'Pass guest missing ' + p.id);
    if (!products.has(p.product_id)) c.fail('invalid_seed', 'Pass product missing ' + p.id);
  }
  for (const l of data.lessons) {
    if (!guests.has(l.guest_id) || !lessonOfferings.has(l.offering_id)) c.fail('invalid_seed', 'Lesson reference missing ' + l.id);
    if (l.pass_id && !passes.has(l.pass_id)) c.fail('invalid_seed', 'Lesson pass missing ' + l.id);
    if (l.lift_id && !lifts.has(l.lift_id)) c.fail('invalid_seed', 'Lesson lift missing ' + l.id);
  }
  for (const r of data.rentals) {
    if (!guests.has(r.guest_id) || !rentalOfferings.has(r.offering_id)) c.fail('invalid_seed', 'Rental reference missing ' + r.id);
    if (r.linked_lesson_id && !lessons.has(r.linked_lesson_id)) c.fail('invalid_seed', 'Rental lesson missing ' + r.id);
  }
  for (const w of data.warnings) for (const id of w.affected_lift_ids || [])
    if (!lifts.has(id)) c.fail('invalid_seed', 'Warning lift missing ' + w.id);
}
function assetReferences(data) {
  const out = [];
  for (const p of data.passes) if (p.document_asset_id) out.push({ asset_id: p.document_asset_id, object_id: p.id, object_type: 'pass' });
  for (const l of data.lessons) if (l.confirmation_asset_id) out.push({ asset_id: l.confirmation_asset_id, object_id: l.id, object_type: 'lesson' });
  for (const r of data.rentals) if (r.receipt_asset_id) out.push({ asset_id: r.receipt_asset_id, object_id: r.id, object_type: 'rental' });
  return out;
}
module.exports = { validateSeed, records: d => c.COLLECTIONS.flatMap(k => d[k]),
  objects: d => c.COLLECTIONS.flatMap(k => d[k].map(r => r.id)), references: () => [], assetReferences };
