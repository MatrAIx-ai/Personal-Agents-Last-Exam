'use strict';

const {
  AGENCY_SHORT_ALIASES,
  copy,
  fail,
  parseMs,
  todayYmd,
  nowIso,
  isValidCalendarYmd,
  matchesWholeWordQuery,
  daysBetweenYmd,
  resolveAgencySlug,
  deriveDocEffectiveStatus,
  deriveMeetingFields,
  deriveRsvpStatus,
  normalizeFilterSignature,
  nextId,
} = require('./common.cjs');

const SLUG_TO_ALIASES = {};
for (const [alias, slug] of Object.entries(AGENCY_SHORT_ALIASES || {})) {
  if (!SLUG_TO_ALIASES[slug]) SLUG_TO_ALIASES[slug] = [];
  SLUG_TO_ALIASES[slug].push(alias);
}

function enrichDocument(doc, today) {
  return {
    ...copy(doc),
    derived_effective_status: deriveDocEffectiveStatus(doc, today),
    days_until_effective: doc.effective_on ? daysBetweenYmd(today, doc.effective_on) : null,
  };
}

function enrichMeeting(mtg, nowStr) {
  return {
    ...copy(mtg),
    ...deriveMeetingFields(mtg, nowStr),
  };
}

function enrichCompliance(item, doc, today) {
  const effectiveOn = item.effective_on !== undefined ? item.effective_on : (doc ? doc.effective_on : null);
  const effectiveStatus = item.effective_status || (doc ? doc.effective_status : 'none');
  const isOpen = item.status === 'open' || item.status === 'in_progress';
  return {
    ...copy(item),
    document_title: doc ? doc.title : item.title,
    agency_slug: doc ? doc.agency_slug : null,
    agency_name: doc ? doc.agency_name : null,
    derived_effective_status: deriveDocEffectiveStatus({ effective_on: effectiveOn, effective_status: effectiveStatus }, today),
    is_overdue: Boolean(isOpen && item.due_date < today),
    days_until_due: daysBetweenYmd(today, item.due_date),
    days_until_effective: effectiveOn ? daysBetweenYmd(today, effectiveOn) : null,
  };
}

function enrichRsvp(rsvp, mtg, nowStr) {
  const mFields = mtg ? deriveMeetingFields(mtg, nowStr) : { meeting_status: 'past', rsvp_open: false, speaker_slot_open: false };
  return {
    ...copy(rsvp),
    derived_status: deriveRsvpStatus(rsvp, mtg, nowStr),
    meeting_title: mtg ? mtg.title : null,
    agency_name: mtg ? mtg.agency_name : null,
    meeting_at: mtg ? mtg.meeting_at : null,
    location: mtg ? mtg.location : null,
    rsvp_cutoff: mtg ? mtg.rsvp_cutoff : null,
    speaker_cutoff: mtg ? mtg.speaker_cutoff : null,
    speaker_slots_offered: mtg ? Boolean(mtg.speaker_slots_offered) : false,
    rsvp_open: mFields.rsvp_open,
    speaker_slot_open: mFields.speaker_slot_open,
  };
}

function validateAndNormalizeFilters(data, raw) {
  const agencySlugs = [];
  for (const s of raw.agency_slugs || []) {
    const resolved = resolveAgencySlug(data, s);
    if (!resolved) fail('INVALID_FILTER', `Unrecognized agency slug: ${s}`);
    if (!agencySlugs.includes(resolved)) agencySlugs.push(resolved);
  }
  const cfrTitles = [];
  for (const t of raw.cfr_titles || []) {
    const num = Number(t);
    if (!Number.isInteger(num) || num < 1 || num > 50) {
      fail('INVALID_FILTER', `CFR title out of valid range 1 to 50: ${t}`);
    }
    if (!cfrTitles.includes(num)) cfrTitles.push(num);
  }
  const cfrParts = [];
  for (const p of raw.cfr_parts || []) {
    const num = Number(p);
    if (!Number.isInteger(num) || num < 0) {
      fail('INVALID_FILTER', `Invalid CFR part: ${p}`);
    }
    if (!cfrParts.includes(num)) cfrParts.push(num);
  }
  const allowedTypes = new Set(['RULE', 'PRORULE', 'NOTICE', 'PRESDOCU']);
  const docTypes = [];
  for (const dt of raw.document_types || []) {
    const up = String(dt).toUpperCase();
    if (!allowedTypes.has(up)) fail('INVALID_FILTER', `Invalid document type: ${dt}`);
    if (!docTypes.includes(up)) docTypes.push(up);
  }
  if (agencySlugs.length === 0 && cfrTitles.length === 0 && cfrParts.length === 0 && docTypes.length === 0) {
    fail('INVALID_FILTER', 'At least one filter criterion (agency_slugs, cfr_titles, cfr_parts, or document_types) is required.');
  }
  return { agency_slugs: agencySlugs, cfr_titles: cfrTitles, cfr_parts: cfrParts, document_types: docTypes };
}

function handleTool(ctx, data, name, args = {}) {
  const today = todayYmd(ctx);
  const nowStr = nowIso(ctx);

  // ======================== READ OPERATIONS (NEVER MUTATE STATE) ========================
  if (name === 'gazettedesk.document.search') {
    const includeFuture = Boolean(args.include_future);
    for (const dateField of ['published_from', 'published_to', 'effective_from', 'effective_to']) {
      if (args[dateField] !== undefined && args[dateField] !== '' && !isValidCalendarYmd(String(args[dateField]))) {
        fail('invalid_input', `Invalid calendar date for ${dateField}: ${args[dateField]}. Use a real YYYY-MM-DD date.`);
      }
    }
    const resolvedAgency = args.agency_slug ? resolveAgencySlug(data, args.agency_slug) : null;
    if (args.agency_slug && !resolvedAgency) {
      return { data, result: { total: 0, offset: 0, limit: Number(args.limit || 50), virtual_today: today, virtual_now: nowStr, items: [] } };
    }
    const agencyMap = new Map((data.agencies || []).map((a) => [a.slug, a]));
    const q = args.query ? String(args.query).trim() : '';
    let docs = (data.documents || []).filter((d) => {
      if (!includeFuture && d.publication_date > today) return false;
      if (args.document_number && d.document_number !== args.document_number) return false;
      if (args.type && d.type !== args.type) return false;
      if (resolvedAgency && d.agency_slug !== resolvedAgency) return false;
      if (args.significant !== undefined && Boolean(d.significant) !== Boolean(args.significant)) return false;
      if (args.published_from && d.publication_date < args.published_from) return false;
      if (args.published_to && d.publication_date > args.published_to) return false;
      if (args.effective_from && (!d.effective_on || d.effective_on < args.effective_from)) return false;
      if (args.effective_to && (!d.effective_on || d.effective_on > args.effective_to)) return false;
      if (args.cfr_title !== undefined) {
        const t = Number(args.cfr_title);
        if (!(d.cfr_references || []).some((r) => Number(r.title) === t)) return false;
      }
      if (args.cfr_part !== undefined) {
        const p = Number(args.cfr_part);
        if (!(d.cfr_references || []).some((r) => Number(r.part) === p)) return false;
      }
      if (q) {
        const ag = agencyMap.get(d.agency_slug);
        const aliases = SLUG_TO_ALIASES[d.agency_slug] || [];
        const cfrText = (d.cfr_references || [])
          .map((r) => `${r.title} CFR ${r.part} ${r.title} CFR part ${r.part}`)
          .join(' ');
        const hay = [
          d.document_number,
          d.title,
          d.agency_name,
          d.agency_slug,
          ag && ag.short_name ? ag.short_name : '',
          aliases.join(' '),
          d.abstract || '',
          d.citation || '',
          cfrText,
        ].join(' ');
        if (!matchesWholeWordQuery(q, hay)) return false;
      }
      return true;
    });
    docs.sort((a, b) => (b.publication_date.localeCompare(a.publication_date) || b.document_number.localeCompare(a.document_number)));
    const total = docs.length;
    const offset = Math.max(0, Number(args.offset || 0));
    const limit = Math.min(200, Math.max(1, Number(args.limit || 50)));
    const slice = docs.slice(offset, offset + limit).map((d) => enrichDocument(d, today));
    return { data, result: { total, offset, limit, virtual_today: today, virtual_now: nowStr, items: slice } };
  }

  if (name === 'gazettedesk.document.get') {
    const doc = (data.documents || []).find((d) => d.document_number === args.document_number);
    if (!doc || (!args.include_future && doc.publication_date > today)) {
      fail('NOT_FOUND', `Document not found or not yet published: ${args.document_number}`);
    }
    let assetPreview = null;
    if (args.include_asset_id) {
      if (!ctx || !ctx.assets || typeof ctx.assets.read !== 'function') {
        fail('ASSET_MISSING', `Asset store unavailable for ${args.include_asset_id}`);
      }
      try {
        const loaded = ctx.assets.read(args.include_asset_id);
        assetPreview = {
          asset_id: args.include_asset_id,
          mime_type: loaded.descriptor ? loaded.descriptor.mime_type : null,
          bytes: loaded.bytes ? loaded.bytes.length : 0,
        };
      } catch (err) {
        fail('ASSET_MISSING', `Asset unavailable or missing: ${args.include_asset_id}`);
      }
    }
    const mtg = (data.meetings || []).find((m) => m.document_number === doc.document_number);
    const linkedCompliance = (data.compliance_items || [])
      .filter((c) => c.document_number === doc.document_number)
      .map((c) => enrichCompliance(c, doc, today));
    const linkedBinders = (data.binders || [])
      .filter((b) => (b.entries || []).some((e) => e.document_number === doc.document_number))
      .map((b) => ({ binder_id: b.binder_id, name: b.name, status: b.status }));
    return {
      data,
      result: {
        document: enrichDocument(doc, today),
        meeting: mtg ? enrichMeeting(mtg, nowStr) : null,
        compliance_items: linkedCompliance,
        binders: linkedBinders,
        asset: assetPreview,
      },
    };
  }

  if (name === 'gazettedesk.agency.list') {
    const q = args.query ? String(args.query).trim().toLowerCase() : '';
    const resolved = args.slug ? resolveAgencySlug(data, args.slug) : null;
    const items = (data.agencies || [])
      .filter((a) => {
        if (args.slug && a.slug !== resolved) return false;
        if (q) {
          const hay = `${a.slug} ${a.name} ${a.short_name || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((a) => copy(a));
    return { data, result: { total: items.length, items } };
  }

  if (name === 'gazettedesk.subscription.list') {
    const items = (data.subscriptions || [])
      .filter((s) => {
        if (args.status && s.status !== args.status) return false;
        if (args.cadence && s.cadence !== args.cadence) return false;
        return true;
      })
      .map((s) => copy(s));
    return { data, result: { total: items.length, items } };
  }

  if (name === 'gazettedesk.compliance.list') {
    const docMap = new Map((data.documents || []).map((d) => [d.document_number, d]));
    let items = (data.compliance_items || []).map((c) => enrichCompliance(c, docMap.get(c.document_number), today));
    if (args.status) items = items.filter((c) => c.status === args.status);
    if (args.document_number) items = items.filter((c) => c.document_number === args.document_number);
    if (args.amendment_review_required !== undefined) {
      items = items.filter((c) => Boolean(c.amendment_review_required) === Boolean(args.amendment_review_required));
    }
    if (args.overdue_only) items = items.filter((c) => c.is_overdue);
    items.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.item_id.localeCompare(b.item_id));
    return { data, result: { total: items.length, virtual_today: today, items } };
  }

  if (name === 'gazettedesk.meeting.list') {
    const includeFuture = Boolean(args.include_future);
    const resolvedAgency = args.agency_slug ? resolveAgencySlug(data, args.agency_slug) : null;
    if (args.agency_slug && !resolvedAgency) {
      return { data, result: { total: 0, virtual_now: nowStr, items: [] } };
    }
    const q = args.query ? String(args.query).trim().toLowerCase() : '';
    let items = (data.meetings || [])
      .filter((m) => {
        if (!includeFuture && m.publication_date > today) return false;
        if (resolvedAgency && m.agency_slug !== resolvedAgency) return false;
        if (args.meeting_access && m.meeting_access !== args.meeting_access) return false;
        if (args.registration_invited !== undefined && Boolean(m.registration_invited) !== Boolean(args.registration_invited)) return false;
        if (args.speaker_slots_offered !== undefined && Boolean(m.speaker_slots_offered) !== Boolean(args.speaker_slots_offered)) return false;
        if (q) {
          const hay = `${m.document_number} ${m.title} ${m.agency_name} ${m.agency_slug} ${m.location || ''} ${m.registration_sentence || ''}`;
          if (!matchesWholeWordQuery(q, hay)) return false;
        }
        return true;
      })
      .map((m) => enrichMeeting(m, nowStr));
    if (args.upcoming_only) items = items.filter((m) => m.meeting_status === 'upcoming');
    items.sort((a, b) => b.meeting_at.localeCompare(a.meeting_at) || a.document_number.localeCompare(b.document_number));
    return { data, result: { total: items.length, virtual_now: nowStr, items } };
  }

  if (name === 'gazettedesk.rsvp.list') {
    const mtgMap = new Map((data.meetings || []).map((m) => [m.document_number, m]));
    let items = (data.rsvps || []).map((r) => enrichRsvp(r, mtgMap.get(r.meeting_document_number), nowStr));
    if (args.meeting_document_number) items = items.filter((r) => r.meeting_document_number === args.meeting_document_number);
    if (args.status) items = items.filter((r) => r.status === args.status || r.derived_status === args.status);
    items.sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
    return { data, result: { total: items.length, virtual_now: nowStr, items } };
  }

  if (name === 'gazettedesk.binder.list') {
    const docMap = new Map((data.documents || []).map((d) => [d.document_number, d]));
    const items = (data.binders || [])
      .filter((b) => (!args.status || b.status === args.status))
      .map((b) => {
        const cloned = copy(b);
        cloned.entries = (cloned.entries || []).map((e) => {
          const doc = docMap.get(e.document_number);
          return {
            ...e,
            title: doc ? doc.title : null,
            agency_name: doc ? doc.agency_name : null,
            type: doc ? doc.type : null,
          };
        });
        return cloned;
      });
    return { data, result: { total: items.length, items } };
  }

  if (name === 'gazettedesk.binder.export') {
    const binder = (data.binders || []).find((b) => b.binder_id === args.binder_id);
    if (!binder) fail('NOT_FOUND', `Binder not found: ${args.binder_id}`);
    const docMap = new Map((data.documents || []).map((d) => [d.document_number, d]));
    const enrichedEntries = (binder.entries || []).map((e) => {
      const doc = docMap.get(e.document_number);
      return {
        ...copy(e),
        title: doc ? doc.title : null,
        type: doc ? doc.type : null,
        agency_name: doc ? doc.agency_name : null,
        publication_date: doc ? doc.publication_date : null,
        effective_on: doc ? doc.effective_on : null,
        derived_effective_status: doc ? deriveDocEffectiveStatus(doc, today) : 'none',
        amendments_count: doc ? (doc.amendments || []).length : 0,
      };
    });
    const lines = [
      `# ${binder.name} (${binder.binder_id})`,
      `Status: ${binder.status} | Generated at: ${nowStr}`,
      binder.description ? `Description: ${binder.description}` : '',
      '',
      ...enrichedEntries.map(
        (e) =>
          `- [${e.impact_level.toUpperCase()}] ${e.document_number} (${e.type || 'DOC'}, ${e.agency_name || 'Agency'}): ${e.title || 'Untitled'} | Effective: ${e.effective_on || 'None'} (${e.derived_effective_status}) | Tags: ${(e.tags || []).join(', ')}${e.notes ? ` | Notes: ${e.notes}` : ''}`
      ),
    ].filter((x) => x !== null);
    return {
      data,
      result: {
        binder_id: binder.binder_id,
        name: binder.name,
        status: binder.status,
        exported_at: nowStr,
        entry_count: enrichedEntries.length,
        entries: enrichedEntries,
        markdown: lines.join('\n'),
      },
    };
  }

  // ======================== WRITE OPERATIONS ========================
  const next = copy(data);

  if (name === 'gazettedesk.subscription.create') {
    const label = String(args.label || '').trim();
    if (!label) fail('INVALID_FILTER', 'Subscription label is required.');
    const cadence = args.cadence || 'daily';
    const filters = validateAndNormalizeFilters(next, args);
    const candidate = { ...filters, cadence };
    const sig = normalizeFilterSignature(candidate);
    if ((next.subscriptions || []).some((s) => normalizeFilterSignature(s) === sig)) {
      fail('DUPLICATE_SUBSCRIPTION', 'A subscription with identical filter criteria and cadence already exists.');
    }
    const sub = {
      subscription_id: nextId(next.subscriptions, 'subscription_id', 'sub'),
      label,
      ...filters,
      cadence,
      status: 'active',
      created_at: nowStr,
      updated_at: nowStr,
      last_digest_at: null,
      provenance: 'synthetic',
    };
    next.subscriptions.push(sub);
    return {
      data: next,
      result: {
        subscription_id: sub.subscription_id,
        operation_receipt: `rcpt-sub-${sub.subscription_id}`,
        subscription: copy(sub),
      },
    };
  }

  if (name === 'gazettedesk.subscription.update') {
    const idx = (next.subscriptions || []).findIndex((s) => s.subscription_id === args.subscription_id);
    if (idx === -1) fail('NOT_FOUND', `Subscription not found: ${args.subscription_id}`);
    const cur = next.subscriptions[idx];
    const mergedRaw = {
      agency_slugs: args.agency_slugs !== undefined ? args.agency_slugs : cur.agency_slugs,
      cfr_titles: args.cfr_titles !== undefined ? args.cfr_titles : cur.cfr_titles,
      cfr_parts: args.cfr_parts !== undefined ? args.cfr_parts : cur.cfr_parts,
      document_types: args.document_types !== undefined ? args.document_types : cur.document_types,
    };
    const filters = validateAndNormalizeFilters(next, mergedRaw);
    const updated = {
      ...cur,
      label: args.label !== undefined ? String(args.label).trim() || cur.label : cur.label,
      ...filters,
      cadence: args.cadence !== undefined ? args.cadence : cur.cadence,
      status: args.status !== undefined ? args.status : cur.status,
      updated_at: nowStr,
    };
    const sig = normalizeFilterSignature(updated);
    if (next.subscriptions.some((s, i) => i !== idx && normalizeFilterSignature(s) === sig)) {
      fail('DUPLICATE_SUBSCRIPTION', 'Another subscription already uses these exact filter criteria and cadence.');
    }
    next.subscriptions[idx] = updated;
    return {
      data: next,
      result: {
        subscription_id: updated.subscription_id,
        operation_receipt: `rcpt-sub-upd-${updated.subscription_id}`,
        subscription: copy(updated),
      },
    };
  }

  if (name === 'gazettedesk.subscription.delete') {
    const idx = (next.subscriptions || []).findIndex((s) => s.subscription_id === args.subscription_id);
    if (idx === -1) fail('NOT_FOUND', `Subscription not found: ${args.subscription_id}`);
    const [removed] = next.subscriptions.splice(idx, 1);
    return {
      data: next,
      result: {
        subscription_id: removed.subscription_id,
        deleted: true,
        operation_receipt: `rcpt-sub-del-${removed.subscription_id}`,
      },
    };
  }

  if (name === 'gazettedesk.compliance.create') {
    const doc = (next.documents || []).find((d) => d.document_number === args.document_number);
    if (!doc || doc.publication_date > today) {
      fail('NOT_FOUND', `Published document not found: ${args.document_number}`);
    }
    if (doc.type !== 'RULE' && doc.type !== 'PRESDOCU') {
      fail('INVALID_DOCUMENT_TYPE', `Compliance checklists attach only to RULE or PRESDOCU documents, not ${doc.type}.`);
    }
    if (doc.effective_status === 'superseded' || doc.effective_status === 'withdrawn') {
      fail('DOCUMENT_SUPERSEDED', `Document ${doc.document_number} is already ${doc.effective_status}.`);
    }
    const cfrPart = args.cfr_part !== undefined && args.cfr_part !== null
      ? Number(args.cfr_part)
      : ((doc.cfr_references && doc.cfr_references[0]) ? Number(doc.cfr_references[0].part) : null);
    const dup = (next.compliance_items || []).find(
      (c) =>
        c.document_number === doc.document_number &&
        c.cfr_part === cfrPart &&
        (c.status === 'open' || c.status === 'in_progress')
    );
    if (dup) {
      fail('DUPLICATE_COMPLIANCE_ITEM', `An active compliance item (${dup.item_id}) already exists for ${doc.document_number} CFR part ${cfrPart}.`);
    }
    const dueDate = String(args.due_date || '');
    if (!isValidCalendarYmd(dueDate)) {
      fail('invalid_input', `Invalid calendar date for due_date: ${dueDate}. Please provide a real YYYY-MM-DD date.`);
    }
    if (doc.effective_on && doc.effective_status !== 'stayed_indefinitely' && dueDate > doc.effective_on) {
      fail('DUE_AFTER_EFFECTIVE_DATE', `Internal due_date (${dueDate}) cannot be after binding effective_on (${doc.effective_on}).`);
    }
    const item = {
      item_id: nextId(next.compliance_items, 'item_id', 'cmp'),
      document_number: doc.document_number,
      cfr_part: cfrPart,
      title: String(args.title || `Compliance Review: ${doc.title}`).slice(0, 280),
      effective_on: doc.effective_on,
      effective_status: doc.effective_status || (doc.effective_on ? 'scheduled' : 'none'),
      due_date: dueDate,
      status: 'open',
      amendment_review_required: false,
      last_amendment_document: null,
      superseding_document_number: doc.superseding_document_number || null,
      acknowledged_at: null,
      notes: String(args.notes || ''),
      created_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.compliance_items.push(item);
    return {
      data: next,
      result: {
        item_id: item.item_id,
        operation_receipt: `rcpt-cmp-${item.item_id}`,
        item: enrichCompliance(item, doc, today),
      },
    };
  }

  if (name === 'gazettedesk.compliance.update') {
    const item = (next.compliance_items || []).find((c) => c.item_id === args.item_id);
    if (!item) fail('NOT_FOUND', `Compliance item not found: ${args.item_id}`);
    if (item.status === 'superseded') {
      fail('DOCUMENT_SUPERSEDED', `Compliance item ${item.item_id} is superseded and cannot be edited; acknowledge the amendment and open a new checklist for the replacement rule.`);
    }
    if (item.status === 'completed' || item.status === 'waived') {
      fail('ITEM_FINALIZED', `Compliance item ${item.item_id} is already ${item.status}.`);
    }
    const doc = (next.documents || []).find((d) => d.document_number === item.document_number);
    if (args.due_date !== undefined) {
      const dueDate = String(args.due_date);
      if (!isValidCalendarYmd(dueDate)) {
        fail('invalid_input', `Invalid calendar date for due_date: ${dueDate}. Please provide a real YYYY-MM-DD date.`);
      }
      if (item.effective_on && item.effective_status !== 'stayed_indefinitely' && dueDate > item.effective_on) {
        fail('DUE_AFTER_EFFECTIVE_DATE', `Internal due_date (${dueDate}) cannot be after binding effective_on (${item.effective_on}).`);
      }
      item.due_date = dueDate;
    }
    if (args.status !== undefined) {
      if (args.status !== 'open' && args.status !== 'in_progress') {
        fail('invalid_input', 'Use compliance.complete or compliance.waive for terminal statuses.');
      }
      item.status = args.status;
    }
    if (args.title !== undefined) item.title = String(args.title).slice(0, 280);
    if (args.notes !== undefined) item.notes = String(args.notes);
    item.updated_at = nowStr;
    return {
      data: next,
      result: {
        item_id: item.item_id,
        operation_receipt: `rcpt-cmp-upd-${item.item_id}`,
        item: enrichCompliance(item, doc, today),
      },
    };
  }

  if (name === 'gazettedesk.compliance.acknowledge_amendment') {
    const item = (next.compliance_items || []).find((c) => c.item_id === args.item_id);
    if (!item) fail('NOT_FOUND', `Compliance item not found: ${args.item_id}`);
    const doc = (next.documents || []).find((d) => d.document_number === item.document_number);
    item.amendment_review_required = false;
    item.acknowledged_at = nowStr;
    if (args.notes) {
      item.notes = item.notes ? `${item.notes} | Amendment acknowledged: ${args.notes}` : `Amendment acknowledged: ${args.notes}`;
    }
    item.updated_at = nowStr;
    // Explicitly preserve status === 'superseded' as terminal archival state per implementation review
    return {
      data: next,
      result: {
        item_id: item.item_id,
        item_status: item.status,
        amendment_review_required: false,
        acknowledged_at: item.acknowledged_at,
        superseding_document_number: item.superseding_document_number || null,
        operation_receipt: `rcpt-cmp-ack-${item.item_id}`,
        item: enrichCompliance(item, doc, today),
      },
    };
  }

  if (name === 'gazettedesk.compliance.complete') {
    const item = (next.compliance_items || []).find((c) => c.item_id === args.item_id);
    if (!item) fail('NOT_FOUND', `Compliance item not found: ${args.item_id}`);
    if (item.status === 'superseded') {
      fail('DOCUMENT_SUPERSEDED', `Cannot complete superseded compliance item ${item.item_id}. Acknowledge the amendment and track replacement document ${item.superseding_document_number || 'if issued'}.`);
    }
    if (item.status === 'completed' || item.status === 'waived') {
      fail('ITEM_FINALIZED', `Compliance item ${item.item_id} is already ${item.status}.`);
    }
    if (item.amendment_review_required) {
      fail('AMENDMENT_UNACKNOWLEDGED', `Compliance item ${item.item_id} has an unacknowledged amendment (${item.last_amendment_document}). Call gazettedesk.compliance.acknowledge_amendment first.`);
    }
    const doc = (next.documents || []).find((d) => d.document_number === item.document_number);
    item.status = 'completed';
    if (args.completion_notes) {
      item.notes = item.notes ? `${item.notes} | Completed: ${args.completion_notes}` : `Completed: ${args.completion_notes}`;
    }
    item.updated_at = nowStr;
    return {
      data: next,
      result: {
        item_id: item.item_id,
        item_status: item.status,
        operation_receipt: `rcpt-cmp-done-${item.item_id}`,
        item: enrichCompliance(item, doc, today),
      },
    };
  }

  if (name === 'gazettedesk.compliance.waive') {
    const item = (next.compliance_items || []).find((c) => c.item_id === args.item_id);
    if (!item) fail('NOT_FOUND', `Compliance item not found: ${args.item_id}`);
    if (item.status === 'completed' || item.status === 'waived') {
      fail('ITEM_FINALIZED', `Compliance item ${item.item_id} is already ${item.status}.`);
    }
    if (item.amendment_review_required) {
      fail('AMENDMENT_UNACKNOWLEDGED', `Compliance item ${item.item_id} has an unacknowledged amendment. Acknowledge before waiving.`);
    }
    const reason = String(args.reason || '').trim();
    if (!reason) fail('invalid_input', 'A waiver reason is required.');
    const doc = (next.documents || []).find((d) => d.document_number === item.document_number);
    item.status = 'waived';
    item.notes = item.notes ? `${item.notes} | Waived: ${reason}` : `Waived: ${reason}`;
    item.updated_at = nowStr;
    return {
      data: next,
      result: {
        item_id: item.item_id,
        item_status: item.status,
        operation_receipt: `rcpt-cmp-waive-${item.item_id}`,
        item: enrichCompliance(item, doc, today),
      },
    };
  }

  if (name === 'gazettedesk.rsvp.register') {
    const mtg = (next.meetings || []).find((m) => m.document_number === args.meeting_document_number);
    if (!mtg || mtg.publication_date > today) {
      fail('NOT_FOUND', `Published meeting notice not found: ${args.meeting_document_number}`);
    }
    if (mtg.meeting_access === 'closed') {
      fail('MEETING_CLOSED', `Meeting ${mtg.document_number} is closed to public observation (${mtg.registration_sentence}).`);
    }
    if (!mtg.registration_invited || mtg.meeting_access === 'open_no_registration') {
      fail('REGISTRATION_NOT_INVITED', `Meeting ${mtg.document_number} does not invite registration (${mtg.registration_sentence}).`);
    }
    const nowMs = parseMs(nowStr);
    if (nowMs >= parseMs(mtg.meeting_at)) {
      fail('MEETING_FINALIZED', `Meeting ${mtg.document_number} has already started or concluded.`);
    }
    if (mtg.rsvp_cutoff && nowMs > parseMs(mtg.rsvp_cutoff)) {
      fail('RSVP_CLOSED', `Registration cutoff (${mtg.rsvp_cutoff}) has passed for meeting ${mtg.document_number}.`);
    }
    const wantSpeak = Boolean(args.request_speaker_slot);
    if (wantSpeak) {
      if (!mtg.speaker_slots_offered) {
        fail('SPEAKER_SLOTS_UNAVAILABLE', `Meeting ${mtg.document_number} does not offer public speaker slots (${mtg.registration_sentence}).`);
      }
      if (mtg.speaker_cutoff && nowMs > parseMs(mtg.speaker_cutoff)) {
        fail('SPEAKER_CUTOFF_PASSED', `Speaker slot cutoff (${mtg.speaker_cutoff}) has passed for meeting ${mtg.document_number}.`);
      }
    }
    const activeDup = (next.rsvps || []).find(
      (r) => r.meeting_document_number === mtg.document_number && r.status !== 'cancelled'
    );
    if (activeDup) {
      fail('DUPLICATE_RSVP', `An active RSVP (${activeDup.rsvp_id}) already exists for meeting ${mtg.document_number}.`);
    }
    const rsvp = {
      rsvp_id: nextId(next.rsvps, 'rsvp_id', 'rsvp'),
      meeting_document_number: mtg.document_number,
      attendance_mode: args.attendance_mode || 'virtual',
      request_speaker_slot: wantSpeak,
      speaker_topic: wantSpeak ? String(args.speaker_topic || '').trim() : '',
      status: 'registered',
      speaker_slot: null,
      decision_note: '',
      submitted_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.rsvps.push(rsvp);
    return {
      data: next,
      result: {
        rsvp_id: rsvp.rsvp_id,
        operation_receipt: `rcpt-rsvp-${rsvp.rsvp_id}`,
        rsvp: enrichRsvp(rsvp, mtg, nowStr),
      },
    };
  }

  if (name === 'gazettedesk.rsvp.update') {
    const rsvp = (next.rsvps || []).find((r) => r.rsvp_id === args.rsvp_id);
    if (!rsvp) fail('NOT_FOUND', `RSVP not found: ${args.rsvp_id}`);
    const mtg = (next.meetings || []).find((m) => m.document_number === rsvp.meeting_document_number);
    const nowMs = parseMs(nowStr);
    if (rsvp.status === 'cancelled' || (mtg && nowMs >= parseMs(mtg.meeting_at))) {
      fail('MEETING_FINALIZED', `RSVP ${rsvp.rsvp_id} can no longer be modified.`);
    }
    if (mtg && mtg.rsvp_cutoff && nowMs > parseMs(mtg.rsvp_cutoff)) {
      fail('RSVP_CLOSED', `Registration cutoff (${mtg.rsvp_cutoff}) has passed.`);
    }
    if (args.attendance_mode !== undefined) rsvp.attendance_mode = args.attendance_mode;
    if (args.request_speaker_slot !== undefined) {
      const wantSpeak = Boolean(args.request_speaker_slot);
      if (wantSpeak) {
        if (!mtg || !mtg.speaker_slots_offered) {
          fail('SPEAKER_SLOTS_UNAVAILABLE', `Meeting ${rsvp.meeting_document_number} does not offer public speaker slots.`);
        }
        if (mtg.speaker_cutoff && nowMs > parseMs(mtg.speaker_cutoff)) {
          fail('SPEAKER_CUTOFF_PASSED', `Speaker slot cutoff (${mtg.speaker_cutoff}) has passed.`);
        }
      }
      rsvp.request_speaker_slot = wantSpeak;
      if (!wantSpeak) rsvp.speaker_topic = '';
    }
    if (args.speaker_topic !== undefined && rsvp.request_speaker_slot) {
      rsvp.speaker_topic = String(args.speaker_topic).trim();
    }
    rsvp.updated_at = nowStr;
    return {
      data: next,
      result: {
        rsvp_id: rsvp.rsvp_id,
        operation_receipt: `rcpt-rsvp-upd-${rsvp.rsvp_id}`,
        rsvp: enrichRsvp(rsvp, mtg, nowStr),
      },
    };
  }

  if (name === 'gazettedesk.rsvp.cancel') {
    const rsvp = (next.rsvps || []).find((r) => r.rsvp_id === args.rsvp_id);
    if (!rsvp) fail('NOT_FOUND', `RSVP not found: ${args.rsvp_id}`);
    const mtg = (next.meetings || []).find((m) => m.document_number === rsvp.meeting_document_number);
    const nowMs = parseMs(nowStr);
    if (rsvp.status === 'cancelled' || (mtg && nowMs >= parseMs(mtg.meeting_at))) {
      fail('MEETING_FINALIZED', `RSVP ${rsvp.rsvp_id} is already cancelled or its meeting has passed.`);
    }
    rsvp.status = 'cancelled';
    rsvp.decision_note = args.reason ? `Cancelled by user: ${args.reason}` : 'Cancelled by user.';
    rsvp.updated_at = nowStr;
    return {
      data: next,
      result: {
        rsvp_id: rsvp.rsvp_id,
        rsvp_status: 'cancelled',
        operation_receipt: `rcpt-rsvp-cancel-${rsvp.rsvp_id}`,
        rsvp: enrichRsvp(rsvp, mtg, nowStr),
      },
    };
  }

  if (name === 'gazettedesk.binder.create') {
    const bName = String(args.name || '').trim();
    if (!bName) fail('invalid_input', 'Binder name is required.');
    if ((next.binders || []).some((b) => b.status === 'active' && b.name.toLowerCase() === bName.toLowerCase())) {
      fail('DUPLICATE_BINDER', `An active binder named "${bName}" already exists.`);
    }
    const binder = {
      binder_id: nextId(next.binders, 'binder_id', 'bnd'),
      name: bName,
      description: String(args.description || '').trim(),
      status: 'active',
      entries: [],
      created_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.binders.push(binder);
    return {
      data: next,
      result: {
        binder_id: binder.binder_id,
        operation_receipt: `rcpt-bnd-${binder.binder_id}`,
        binder: copy(binder),
      },
    };
  }

  if (name === 'gazettedesk.binder.clip_document') {
    const binder = (next.binders || []).find((b) => b.binder_id === args.binder_id);
    if (!binder) fail('NOT_FOUND', `Binder not found: ${args.binder_id}`);
    if (binder.status === 'archived') fail('BINDER_ARCHIVED', `Binder ${binder.binder_id} is archived.`);
    const doc = (next.documents || []).find((d) => d.document_number === args.document_number);
    if (!doc || doc.publication_date > today) {
      fail('NOT_FOUND', `Published document not found: ${args.document_number}`);
    }
    if ((binder.entries || []).some((e) => e.document_number === doc.document_number)) {
      fail('DUPLICATE_ENTRY', `Document ${doc.document_number} is already clipped in binder ${binder.binder_id}.`);
    }
    const entry = {
      document_number: doc.document_number,
      impact_level: args.impact_level || 'medium',
      tags: Array.isArray(args.tags) ? [...new Set(args.tags.map((t) => String(t).trim()).filter(Boolean))] : [],
      notes: String(args.notes || '').trim(),
      clipped_at: nowStr,
    };
    binder.entries.push(entry);
    binder.updated_at = nowStr;
    return {
      data: next,
      result: {
        binder_id: binder.binder_id,
        document_number: doc.document_number,
        operation_receipt: `rcpt-bnd-clip-${binder.binder_id}-${doc.document_number}`,
        entry: copy(entry),
      },
    };
  }

  if (name === 'gazettedesk.binder.update_entry') {
    const binder = (next.binders || []).find((b) => b.binder_id === args.binder_id);
    if (!binder) fail('NOT_FOUND', `Binder not found: ${args.binder_id}`);
    if (binder.status === 'archived') fail('BINDER_ARCHIVED', `Binder ${binder.binder_id} is archived.`);
    const entry = (binder.entries || []).find((e) => e.document_number === args.document_number);
    if (!entry) fail('NOT_FOUND', `Document ${args.document_number} is not in binder ${binder.binder_id}.`);
    if (args.impact_level !== undefined) entry.impact_level = args.impact_level;
    if (args.tags !== undefined) {
      entry.tags = [...new Set((args.tags || []).map((t) => String(t).trim()).filter(Boolean))];
    }
    if (args.notes !== undefined) entry.notes = String(args.notes).trim();
    binder.updated_at = nowStr;
    return {
      data: next,
      result: {
        binder_id: binder.binder_id,
        document_number: entry.document_number,
        operation_receipt: `rcpt-bnd-entry-${binder.binder_id}-${entry.document_number}`,
        entry: copy(entry),
      },
    };
  }

  if (name === 'gazettedesk.binder.remove_document') {
    const binder = (next.binders || []).find((b) => b.binder_id === args.binder_id);
    if (!binder) fail('NOT_FOUND', `Binder not found: ${args.binder_id}`);
    if (binder.status === 'archived') fail('BINDER_ARCHIVED', `Binder ${binder.binder_id} is archived.`);
    const idx = (binder.entries || []).findIndex((e) => e.document_number === args.document_number);
    if (idx === -1) fail('NOT_FOUND', `Document ${args.document_number} is not in binder ${binder.binder_id}.`);
    binder.entries.splice(idx, 1);
    binder.updated_at = nowStr;
    return {
      data: next,
      result: {
        binder_id: binder.binder_id,
        document_number: args.document_number,
        removed: true,
        operation_receipt: `rcpt-bnd-rm-${binder.binder_id}-${args.document_number}`,
      },
    };
  }

  if (name === 'gazettedesk.binder.archive') {
    const binder = (next.binders || []).find((b) => b.binder_id === args.binder_id);
    if (!binder) fail('NOT_FOUND', `Binder not found: ${args.binder_id}`);
    if (binder.status === 'archived') fail('BINDER_ARCHIVED', `Binder ${binder.binder_id} is already archived.`);
    binder.status = 'archived';
    binder.updated_at = nowStr;
    return {
      data: next,
      result: {
        binder_id: binder.binder_id,
        binder_status: 'archived',
        operation_receipt: `rcpt-bnd-arch-${binder.binder_id}`,
        binder: copy(binder),
      },
    };
  }

  fail('unknown_tool', `Unknown GazetteDesk tool: ${name}`);
}

module.exports = { handleTool };
