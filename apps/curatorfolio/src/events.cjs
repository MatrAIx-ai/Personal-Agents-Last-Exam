'use strict';

const { copy, fail, parseMs, addOneYearYmd, tierInfo } = require('./common.cjs');

function applyEvent(ctx, data, event) {
  const next = copy(data);
  if (!Array.isArray(next.event_outcomes)) next.event_outcomes = [];

  const op = event && event.operation;
  const payload = (event && event.payload) || {};
  const at = (event && event.at) || (ctx && ctx.virtual_now) || '2026-11-08T10:00:00-05:00';
  parseMs(at);

  if (op === 'curatorfolio.gallery.status_changed') {
    const affectedObjectIds = [];
    let matched = false;
    if (payload.gallery_number) {
      const g = (next.galleries || []).find((x) => String(x.gallery_number) === String(payload.gallery_number));
      if (!g) {
        next.event_outcomes.push({
          event_id: event.event_id,
          operation: op,
          at,
          outcome: 'no_matching_gallery',
          gallery_number: payload.gallery_number,
        });
        return next;
      }
      matched = true;
      g.status = payload.status === 'open' ? 'open' : 'closed';
      g.reason = payload.status === 'open' ? null : (payload.reason || 'Temporary gallery closure');
      g.reopen_date = payload.status === 'open' ? null : (payload.reopen_date || null);
      for (const a of next.artworks || []) {
        if (String(a.gallery_number || '') === String(g.gallery_number)) {
          if (payload.status === 'closed') a.view_status = 'off_view';
          else if (payload.status === 'open' && a.view_status === 'off_view') a.view_status = 'on_view';
          affectedObjectIds.push(a.object_id);
        }
      }
    }
    if (payload.object_id) {
      const art = (next.artworks || []).find((a) => a.object_id === Number(payload.object_id));
      if (art) {
        matched = true;
        if (payload.status === 'on_loan') art.view_status = 'on_loan';
        else if (payload.status === 'closed') art.view_status = 'off_view';
        else if (payload.status === 'open') art.view_status = 'on_view';
        if (!affectedObjectIds.includes(art.object_id)) affectedObjectIds.push(art.object_id);
      }
    }
    if (!matched) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_gallery',
        gallery_number: payload.gallery_number || null,
        object_id: payload.object_id || null,
      });
      return next;
    }

    const impactedItineraryIds = [];
    if (payload.status === 'closed' || payload.status === 'on_loan') {
      for (const it of next.itineraries || []) {
        if (it.status === 'archived') continue;
        const hits = (it.object_ids || []).filter((oid) => affectedObjectIds.includes(oid));
        if (hits.length > 0) {
          if (!Array.isArray(it.flagged_closures)) it.flagged_closures = [];
          for (const oid of hits) {
            it.flagged_closures.push({
              event_id: event.event_id,
              object_id: oid,
              gallery_number: payload.gallery_number || null,
              status: payload.status,
              reason: payload.reason || 'Unavailable',
              reopen_date: payload.reopen_date || null,
              at,
            });
          }
          it.updated_at = at;
          impactedItineraryIds.push(it.itinerary_id);
        }
      }
    }
    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: 'gallery_status_updated',
      gallery_number: payload.gallery_number || null,
      status: payload.status,
      affected_object_ids: affectedObjectIds,
      impacted_itinerary_ids: impactedItineraryIds,
    });
    return next;
  }

  if (op === 'curatorfolio.exhibition.capacity_updated') {
    const exh = (next.exhibitions || []).find((e) => e.exhibition_id === payload.exhibition_id);
    if (!exh) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_exhibition',
        exhibition_id: payload.exhibition_id,
      });
      return next;
    }
    if (!Array.isArray(exh.member_preview_slots)) exh.member_preview_slots = [];
    let slot = exh.member_preview_slots.find((s) => s.slot_id === payload.slot_id);
    if (slot) {
      slot.remaining_spots = payload.remaining_spots;
      if (payload.capacity !== undefined) slot.capacity = payload.capacity;
    } else {
      slot = {
        slot_id: payload.slot_id,
        date: payload.date || exh.start_date,
        start_time: payload.start_time || '09:00',
        end_time: payload.end_time || '10:00',
        capacity: payload.capacity !== undefined ? payload.capacity : payload.remaining_spots,
        remaining_spots: payload.remaining_spots,
        provenance: 'synthetic',
      };
      exh.member_preview_slots.push(slot);
    }
    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: 'capacity_updated',
      exhibition_id: exh.exhibition_id,
      slot_id: slot.slot_id,
      remaining_spots: slot.remaining_spots,
    });
    return next;
  }

  if (op === 'curatorfolio.membership.renewal_processed') {
    const cur = (next.memberships || []).find((m) => m.status === 'active');
    if (!cur || payload.account_id !== next.account_id) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_membership',
        account_id: payload.account_id,
      });
      return next;
    }
    if (!cur.auto_renew) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'autorenew_disabled',
        membership_id: cur.membership_id,
        billing_date: payload.billing_date,
      });
      return next;
    }
    const info = tierInfo(cur.tier, payload.billing_date);
    cur.expires_on = addOneYearYmd(cur.expires_on);
    cur.annual_fee_cents = info.fee_cents;
    if (!Array.isArray(cur.invoices)) cur.invoices = [];
    cur.invoices.push({
      invoice_id: `inv-ren-${event.event_id}`,
      billed_on: payload.billing_date,
      amount_cents: info.fee_cents,
      description: `Annual auto-renewal for ${cur.tier} membership`,
    });
    next.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: 'renewed',
      membership_id: cur.membership_id,
      new_expires_on: cur.expires_on,
      charged_cents: info.fee_cents,
    });
    return next;
  }

  if (op === 'curatorfolio.study.decided') {
    let candidates = [];
    if (payload.appointment_id) {
      candidates = (next.study_appointments || []).filter(
        (a) => a.appointment_id === payload.appointment_id && a.status === 'requested'
      );
    } else if (payload.match_by && typeof payload.match_by === 'object') {
      const mb = payload.match_by;
      candidates = (next.study_appointments || []).filter((a) => {
        if (a.status !== 'requested') return false;
        if (mb.visit_date && a.visit_date !== mb.visit_date) return false;
        if (mb.object_id !== undefined && !(a.object_ids || []).includes(Number(mb.object_id))) return false;
        return true;
      });
    }
    if (candidates.length === 0) {
      next.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_appointment',
        match_by: payload.match_by || null,
        appointment_id: payload.appointment_id || null,
      });
      return next;
    }
    candidates.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at) || a.appointment_id.localeCompare(b.appointment_id));
    const chosen = candidates[0];
    chosen.status = payload.decision;
    if (payload.room_assignment !== undefined) chosen.room_assignment = payload.room_assignment;
    if (payload.note !== undefined) chosen.decision_note = payload.note;
    chosen.updated_at = at;

    const out = {
      event_id: event.event_id,
      operation: op,
      at,
      outcome: `study_${chosen.status}`,
      appointment_id: chosen.appointment_id,
      visit_date: chosen.visit_date,
      decision: chosen.status,
    };
    if (candidates.length > 1) {
      out.multiple_match_policy = 'oldest_open';
      out.matched_candidate_count = candidates.length;
    }
    next.event_outcomes.push(out);
    return next;
  }

  fail('unknown_event', `Unsupported CuratorFolio event operation: ${op}`);
}

module.exports = { applyEvent };
