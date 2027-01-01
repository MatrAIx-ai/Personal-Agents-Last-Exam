'use strict';

const {
  copy,
  fail,
  parseMs,
  nyParts,
  resolveAgencySlug,
  documentMatchesSubscription,
} = require('./common.cjs');

function applyEvent(ctx, data, event) {
  const next = copy(data);
  if (!Array.isArray(next.event_outcomes)) next.event_outcomes = [];
  if (!Array.isArray(next.digest_logs)) next.digest_logs = [];

  const op = event && event.operation;
  const payload = (event && event.payload) || {};
  const at = (event && event.at) || (ctx && ctx.virtual_now) || '2026-11-24T09:00:00-05:00';
  parseMs(at);

  if (op === 'gazettedesk.document.published') {
    const resolvedSlug = resolveAgencySlug(next, payload.agency_slug) || payload.agency_slug;
    let agency = (next.agencies || []).find((a) => a.slug === resolvedSlug);
    if (!agency) {
      agency = {
        slug: resolvedSlug,
        name: payload.agency_name || resolvedSlug,
        short_name: null,
        url: `https://gazettedesk.example.test/agencies/${resolvedSlug}`,
        provenance: 'synthetic',
      };
      next.agencies.push(agency);
    }
    const existingIdx = (next.documents || []).findIndex((d) => d.document_number === payload.document_number);
    const doc = {
      document_number: payload.document_number,
      type: payload.type,
      title: payload.title,
      agency_slug: agency.slug,
      agency_name: payload.agency_name || agency.name,
      publication_date: payload.publication_date,
      effective_on: payload.effective_on !== undefined ? payload.effective_on : null,
      effective_status: payload.effective_on ? 'scheduled' : 'none',
      comments_close_on: payload.comments_close_on !== undefined ? payload.comments_close_on : null,
      significant: Boolean(payload.significant),
      citation: payload.citation || null,
      cfr_references: Array.isArray(payload.cfr_references) ? copy(payload.cfr_references) : [],
      abstract: payload.abstract || '',
      dates_text: payload.dates_text || '',
      html_url: `https://gazettedesk.example.test/documents/${payload.document_number}`,
      amendments: [],
      superseding_document_number: null,
      provenance: 'synthetic',
    };
    if (existingIdx >= 0) next.documents[existingIdx] = doc;
    else next.documents.push(doc);

    const matchedSubs = (next.subscriptions || []).filter(
      (s) => s.status === 'active' && s.cadence === 'immediate' && documentMatchesSubscription(doc, s)
    );
    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: matchedSubs.length > 0 ? 'published_and_matched' : 'published',
      document_number: doc.document_number,
      matched_subscription_ids: matchedSubs.map((s) => s.subscription_id),
    });
    return next;
  }

  if (op === 'gazettedesk.subscription.digest_due') {
    const cadence = payload.cadence;
    const startYmd = nyParts(payload.window_start).ymd;
    const endYmd = nyParts(payload.window_end).ymd;
    const subs = (next.subscriptions || []).filter((s) => s.status === 'active' && s.cadence === cadence);
    const windowDocs = (next.documents || []).filter(
      (d) => d.publication_date >= startYmd && d.publication_date <= endYmd
    );
    let totalMatched = 0;
    const deliveries = [];
    for (const sub of subs) {
      const matched = windowDocs.filter((d) => documentMatchesSubscription(d, sub));
      if (matched.length > 0) {
        totalMatched += matched.length;
        sub.last_digest_at = at;
        sub.updated_at = at;
        const logEntry = {
          digest_id: `dig-${event.event_id}-${sub.subscription_id}`,
          event_id: event.event_id,
          subscription_id: sub.subscription_id,
          cadence,
          sent_at: at,
          window_start: payload.window_start,
          window_end: payload.window_end,
          document_numbers: matched.map((d) => d.document_number),
        };
        next.digest_logs.push(logEntry);
        deliveries.push({
          subscription_id: sub.subscription_id,
          document_numbers: logEntry.document_numbers,
        });
      }
    }
    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      cadence,
      outcome: totalMatched > 0 ? 'digest_sent' : 'no_matching_documents',
      deliveries,
    });
    return next;
  }

  if (op === 'gazettedesk.document.amended') {
    const doc = (next.documents || []).find((d) => d.document_number === payload.target_document_number);
    if (!doc) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_document',
        target_document_number: payload.target_document_number,
      });
      return next;
    }
    if (!Array.isArray(doc.amendments)) doc.amendments = [];
    doc.amendments.push({
      amendment_document_number: payload.amendment_document_number,
      action: payload.action,
      new_effective_on: payload.new_effective_on !== undefined ? payload.new_effective_on : null,
      superseding_document_number: payload.superseding_document_number || null,
      summary: payload.summary,
      at,
    });

    if (payload.action === 'delay_effective_date') {
      if (payload.new_effective_on) {
        doc.effective_on = payload.new_effective_on;
        doc.effective_status = 'amended';
      }
    } else if (payload.action === 'stay') {
      if (payload.new_effective_on) {
        doc.effective_on = payload.new_effective_on;
        doc.effective_status = 'amended';
      } else {
        doc.effective_on = null;
        doc.effective_status = 'stayed_indefinitely';
      }
    } else if (payload.action === 'withdrawn') {
      doc.effective_on = null;
      doc.effective_status = 'withdrawn';
    } else if (payload.action === 'superseded') {
      doc.effective_status = 'superseded';
      doc.superseding_document_number = payload.superseding_document_number || payload.amendment_document_number;
    } else if (payload.action === 'correction') {
      if (payload.new_effective_on !== undefined && payload.new_effective_on !== null) {
        doc.effective_on = payload.new_effective_on;
      }
      if (doc.effective_status === 'scheduled') doc.effective_status = 'amended';
    }

    const impactedItemIds = [];
    for (const item of next.compliance_items || []) {
      if (item.document_number !== doc.document_number) continue;
      if (item.status === 'completed' || item.status === 'waived') continue;
      item.effective_on = doc.effective_on;
      item.effective_status = doc.effective_status;
      item.amendment_review_required = true;
      item.last_amendment_document = payload.amendment_document_number;
      if (payload.action === 'superseded' || payload.action === 'withdrawn') {
        item.status = 'superseded';
        item.superseding_document_number =
          payload.action === 'superseded'
            ? (payload.superseding_document_number || payload.amendment_document_number)
            : null;
      }
      item.updated_at = at;
      impactedItemIds.push(item.item_id);
    }

    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: 'document_amended',
      target_document_number: doc.document_number,
      amendment_document_number: payload.amendment_document_number,
      action: payload.action,
      new_effective_on: doc.effective_on,
      effective_status: doc.effective_status,
      impacted_compliance_item_ids: impactedItemIds,
    });
    return next;
  }

  if (op === 'gazettedesk.meeting.rsvp_decided') {
    let candidates = [];
    if (payload.rsvp_id) {
      candidates = (next.rsvps || []).filter((r) => r.rsvp_id === payload.rsvp_id && r.status !== 'cancelled');
    } else if (payload.match_by && typeof payload.match_by === 'object') {
      const mb = payload.match_by;
      candidates = (next.rsvps || []).filter((r) => {
        if (r.status === 'cancelled') return false;
        if (mb.meeting_document_number && r.meeting_document_number !== mb.meeting_document_number) return false;
        if (mb.attendance_mode && r.attendance_mode !== mb.attendance_mode) return false;
        if (mb.request_speaker_slot !== undefined && Boolean(r.request_speaker_slot) !== Boolean(mb.request_speaker_slot)) return false;
        return true;
      });
    }
    if (candidates.length === 0) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_rsvp',
        match_by: payload.match_by || null,
        rsvp_id: payload.rsvp_id || null,
      });
      return next;
    }
    // Prefer open (registered/waitlisted) over already confirmed; sort by submitted_at ascending, tie-break rsvp_id ascending
    const openCandidates = candidates.filter((r) => r.status === 'registered' || r.status === 'waitlisted');
    const pool = openCandidates.length > 0 ? openCandidates : candidates;
    pool.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at) || a.rsvp_id.localeCompare(b.rsvp_id));
    const chosen = pool[0];
    chosen.status = payload.decision;
    if (payload.speaker_slot !== undefined) chosen.speaker_slot = payload.speaker_slot;
    if (payload.note !== undefined) chosen.decision_note = payload.note;
    chosen.updated_at = at;

    const outcomeEntry = {
      event_id: event.event_id,
      operation: op,
      at,
      outcome: 'rsvp_decided',
      rsvp_id: chosen.rsvp_id,
      meeting_document_number: chosen.meeting_document_number,
      decision: chosen.status,
      speaker_slot: chosen.speaker_slot || null,
    };
    if (pool.length > 1) {
      outcomeEntry.multiple_match_policy = 'oldest_open';
      outcomeEntry.matched_candidate_count = pool.length;
    }
    next.event_outcomes.push(outcomeEntry);
    return next;
  }

  fail('unknown_event', `Unsupported GazetteDesk event operation: ${op}`);
}

module.exports = { applyEvent };
