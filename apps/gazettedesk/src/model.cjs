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
  const agencySlugs = checkUnique(data.agencies, 'slug', 'agency');
  const docNums = checkUnique(data.documents, 'document_number', 'document');
  checkUnique(data.meetings, 'meeting_id', 'meeting');
  checkUnique(data.subscriptions, 'subscription_id', 'subscription');
  checkUnique(data.compliance_items, 'item_id', 'compliance_item');
  checkUnique(data.rsvps, 'rsvp_id', 'rsvp');
  checkUnique(data.binders, 'binder_id', 'binder');

  for (const d of data.documents || []) {
    if (!agencySlugs.has(d.agency_slug)) {
      fail('invalid_seed', `Document ${d.document_number} references unknown agency ${d.agency_slug}`);
    }
    for (const ref of d.cfr_references || []) {
      if (ref.title < 1 || ref.title > 50) {
        fail('invalid_seed', `Document ${d.document_number} has invalid CFR title ${ref.title}`);
      }
    }
  }
  const mtgDocs = new Set();
  for (const m of data.meetings || []) {
    if (!docNums.has(m.document_number)) {
      fail('invalid_seed', `Meeting ${m.meeting_id} references unknown document ${m.document_number}`);
    }
    parseMs(m.meeting_at);
    if (m.rsvp_cutoff) parseMs(m.rsvp_cutoff);
    if (m.speaker_cutoff) parseMs(m.speaker_cutoff);
    mtgDocs.add(m.document_number);
  }
  for (const s of data.subscriptions || []) {
    parseMs(s.created_at);
    parseMs(s.updated_at);
    for (const t of s.cfr_titles || []) {
      if (t < 1 || t > 50) fail('invalid_seed', `Subscription ${s.subscription_id} has invalid CFR title ${t}`);
    }
  }
  for (const c of data.compliance_items || []) {
    if (!docNums.has(c.document_number)) {
      fail('invalid_seed', `Compliance item ${c.item_id} references unknown document ${c.document_number}`);
    }
    parseMs(c.created_at);
    parseMs(c.updated_at);
  }
  for (const r of data.rsvps || []) {
    if (!mtgDocs.has(r.meeting_document_number)) {
      fail('invalid_seed', `RSVP ${r.rsvp_id} references unknown meeting document ${r.meeting_document_number}`);
    }
    parseMs(r.submitted_at);
    parseMs(r.updated_at);
  }
  for (const b of data.binders || []) {
    parseMs(b.created_at);
    parseMs(b.updated_at);
    for (const e of b.entries || []) {
      if (!docNums.has(e.document_number)) {
        fail('invalid_seed', `Binder ${b.binder_id} references unknown document ${e.document_number}`);
      }
      parseMs(e.clipped_at);
    }
  }
  return true;
}

function records(data) {
  return [
    ...(data.agencies || []).map((a) => ({ id: a.slug, ...a })),
    ...(data.documents || []).map((d) => ({ id: d.document_number, ...d })),
    ...(data.meetings || []).map((m) => ({ id: m.meeting_id, ...m })),
    ...(data.subscriptions || []).map((s) => ({ id: s.subscription_id, ...s })),
    ...(data.compliance_items || []).map((c) => ({ id: c.item_id, ...c })),
    ...(data.rsvps || []).map((r) => ({ id: r.rsvp_id, ...r })),
    ...(data.binders || []).map((b) => ({ id: b.binder_id, ...b })),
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
    { asset_id: 'building-national-archives-north', object_id: '2026-23787', object_type: 'document' },
    { asset_id: 'building-national-archives-portico', object_id: '2026-24958', object_type: 'document' },
    { asset_id: 'ui-logo', object_id: 'bnd-101', object_type: 'binder' },
    { asset_id: 'notice-archive-missing-pdf', object_id: '2026-23787', object_type: 'document' },
  ];
}

function summarizeState(data) {
  return {
    account_id: data.account_id || (data.account && data.account.account_id) || 'acct-jordan',
    agency_count: (data.agencies || []).length,
    document_count: (data.documents || []).length,
    meeting_count: (data.meetings || []).length,
    subscription_count: (data.subscriptions || []).length,
    compliance_count: (data.compliance_items || []).length,
    rsvp_count: (data.rsvps || []).length,
    binder_count: (data.binders || []).length,
    digest_log_count: (data.digest_logs || []).length,
    event_outcome_count: (data.event_outcomes || []).length,
  };
}

module.exports = {
  validateSeed,
  records,
  objects,
  references,
  assetReferences,
  summarizeState,
};
