'use strict';

const { assertAccountBinding, fail, parseMs } = require('./common.cjs');

function checkUnique(arr, key, label) {
  const seen = new Set();
  for (const row of arr || []) {
    const id = row[key];
    if (!id || seen.has(id)) fail('invalid_seed', `Duplicate or missing ${label} ${key}: ${id}`);
    seen.add(id);
  }
  return seen;
}

function validateSeed(ctx, data) {
  assertAccountBinding(ctx, data);
  checkUnique(data.artworks, 'id', 'artwork');
  const objIds = new Set((data.artworks || []).map((a) => a.object_id));
  if (objIds.size !== (data.artworks || []).length) {
    fail('invalid_seed', 'Duplicate artwork object_id');
  }
  checkUnique(data.galleries, 'id', 'gallery');
  const exhIds = checkUnique(data.exhibitions, 'exhibition_id', 'exhibition');
  checkUnique(data.memberships, 'membership_id', 'membership');
  checkUnique(data.tickets, 'ticket_id', 'ticket');
  checkUnique(data.preview_reservations, 'reservation_id', 'preview_reservation');
  checkUnique(data.itineraries, 'itinerary_id', 'itinerary');
  checkUnique(data.study_appointments, 'appointment_id', 'study_appointment');

  for (const e of data.exhibitions || []) {
    if (!objIds.has(e.featured_object_id)) {
      fail('invalid_seed', `Exhibition ${e.exhibition_id} references unknown object_id ${e.featured_object_id}`);
    }
  }
  for (const t of data.tickets || []) {
    parseMs(t.booked_at);
  }
  for (const p of data.preview_reservations || []) {
    if (!exhIds.has(p.exhibition_id)) {
      fail('invalid_seed', `Preview reservation ${p.reservation_id} references unknown exhibition ${p.exhibition_id}`);
    }
    parseMs(p.reserved_at);
    parseMs(p.updated_at);
  }
  for (const it of data.itineraries || []) {
    for (const oid of it.object_ids || []) {
      if (!objIds.has(oid)) fail('invalid_seed', `Itinerary ${it.itinerary_id} references unknown object_id ${oid}`);
    }
    parseMs(it.created_at);
    parseMs(it.updated_at);
  }
  for (const st of data.study_appointments || []) {
    for (const oid of st.object_ids || []) {
      if (!objIds.has(oid)) fail('invalid_seed', `Study appointment ${st.appointment_id} references unknown object_id ${oid}`);
    }
    parseMs(st.submitted_at);
    parseMs(st.updated_at);
  }
  return true;
}

function records(data) {
  return [
    ...(data.artworks || []).map((a) => ({ id: a.id, ...a })),
    ...(data.galleries || []).map((g) => ({ id: g.id, ...g })),
    ...(data.exhibitions || []).map((e) => ({ id: e.exhibition_id, ...e })),
    ...(data.memberships || []).map((m) => ({ id: m.membership_id, ...m })),
    ...(data.tickets || []).map((t) => ({ id: t.ticket_id, ...t })),
    ...(data.preview_reservations || []).map((p) => ({ id: p.reservation_id, ...p })),
    ...(data.itineraries || []).map((i) => ({ id: i.itinerary_id, ...i })),
    ...(data.study_appointments || []).map((s) => ({ id: s.appointment_id, ...s })),
  ];
}

function objects(data) {
  return records(data).map((r) => r.id);
}

function references() {
  return [];
}

function assetReferences() {
  return [
    { asset_id: 'venue-met-central-park', object_id: 'obj-436535', object_type: 'artwork' },
    { asset_id: 'ui-logo', object_id: 'itn-101', object_type: 'itinerary' },
    { asset_id: 'study-catalogue-missing-pdf', object_id: 'obj-335537', object_type: 'artwork' },
  ];
}

module.exports = {
  validateSeed,
  records,
  objects,
  references,
  assetReferences,
};
