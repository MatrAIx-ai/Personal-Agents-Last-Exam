'use strict';

const c = require('./common.cjs');

function resolveActiveCard(data, cardId = null) {
  if (cardId) {
    const found = (data.cards || []).find((x) => x.id === cardId);
    if (!found || found.status !== 'active') return { card: null, resolution: null };
    return { card: found, resolution: 'explicit_card_id' };
  }
  const active = (data.cards || []).filter((x) => x.status === 'active');
  if (active.length === 0) return { card: null, resolution: null };
  if (active.length === 1) return { card: active[0], resolution: 'active_card' };
  active.sort((a, b) => {
    const cmp = c.parseMs(b.created_at) - c.parseMs(a.created_at);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });
  return { card: active[0], resolution: 'latest_active_card' };
}

function applyEvent(ctx, data, event) {
  const op = event.operation;
  const p = event.payload || {};
  const at = event.at;
  const atMs = c.parseMs(at);
  const atNy = c.nyParts(at);
  data.event_outcomes = data.event_outcomes || [];
  data.rejected_taps = data.rejected_taps || [];
  if (typeof data.pending_credit_cents !== 'number') data.pending_credit_cents = 0;

  // 1. bayride.alert.published
  if (op === 'bayride.alert.published') {
    const existing = (data.alerts || []).find((a) => a.id === p.alert_id);
    const isAcc = p.accessibility_related !== undefined
      ? Boolean(p.accessibility_related)
      : /ELEVATOR|ESCALATOR|ACCESS/i.test(`${p.effect} ${p.header}`);
    const routeIds = Array.isArray(p.route_ids) && p.route_ids.length > 0
      ? [...new Set(p.route_ids)]
      : [p.route_id];
    const rec = {
      id: p.alert_id,
      source_alert_id: p.alert_id,
      route_id: routeIds[0],
      route_ids: routeIds,
      stop_ids: c.copy(p.stop_ids || []),
      effect: p.effect,
      severity: p.severity,
      accessibility_related: isAcc,
      header: p.header,
      description: p.description || p.header,
      status: 'active',
      created_at: existing ? existing.created_at : at,
      active_from: p.active_from || at,
      active_until: p.active_until ?? null,
      cleared_at: null,
      data_source: 'event',
    };
    if (existing) Object.assign(existing, rec);
    else data.alerts.push(rec);
    return data;
  }

  // 2. bayride.alert.cleared
  if (op === 'bayride.alert.cleared') {
    const existing = (data.alerts || []).find((a) => a.id === p.alert_id);
    if (!existing) {
      data.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_alert',
        matched_claim_id: null,
        multiple_match_policy: null,
        detail: `No alert found with id ${p.alert_id}`,
      });
      return data;
    }
    existing.status = 'cleared';
    existing.cleared_at = at;
    return data;
  }

  // 3. bayride.trip.recorded (dynamic card_selector: "active_card" + accurate MBTA transfer & pass rules)
  if (op === 'bayride.trip.recorded') {
    const { card, resolution } = resolveActiveCard(data, p.card_id || null);
    if (!card) {
      data.rejected_taps.push({
        event_id: event.event_id,
        trip_id: p.trip_id,
        at,
        route_id: p.route_id,
        stop_id: p.stop_id,
        reason: 'NO_ACTIVE_CARD',
      });
      data.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_active_card',
        matched_claim_id: null,
        multiple_match_policy: null,
        detail: `Tap ${p.trip_id} recorded in rejected_taps with NO_ACTIVE_CARD`,
      });
      return data;
    }

    const route = (data.routes || []).find((r) => r.id === p.route_id);
    const stop = (data.stops || []).find((s) => s.id === p.stop_id);
    const mode = p.mode || (route ? route.mode : 'subway');
    const zone = (stop && stop.zone) || '1A';
    const fareError = Boolean(p.fare_error);

    let fareCents;
    let chargedFrom;
    if (fareError) {
      fareCents = p.fare_cents !== undefined ? p.fare_cents : c.computeOneWayFareCents(mode, zone, atNy.ymd, p.route_id, p.stop_id);
      chargedFrom = p.charged_from || 'stored_value';
      if (chargedFrom === 'stored_value') {
        card.balance_cents = Math.max(0, card.balance_cents - fareCents);
        card.updated_at = at;
      }
    } else {
      // Check active pass coverage (including clock-driven Auto-pay renewals!)
      const effectivePasses = c.getEffectivePasses(data, at).filter((ps) => ps.card_id === card.id);
      const coveredByPass = effectivePasses.some((ps) => c.passCoversRide(ps, mode, zone, at, p.route_id, p.stop_id));
      if (coveredByPass) {
        fareCents = 0;
        chargedFrom = 'monthly_pass';
      } else {
        const baseFare = p.fare_cents !== undefined ? p.fare_cents : c.computeOneWayFareCents(mode, zone, atNy.ymd, p.route_id, p.stop_id);
        // Official MBTA transfer rules: single-ride Commuter Rail tickets do NOT include free subway/bus transfers
        const isTransferEligibleMode = mode !== 'commuter_rail';
        const windowStartMs = atMs - 2 * 3600 * 1000;
        const priorTrips = isTransferEligibleMode
          ? (data.trips || []).filter(
              (t) =>
                t.card_id === card.id &&
                !t.fare_error &&
                t.mode !== 'commuter_rail' &&
                t.charged_from !== 'monthly_pass' &&
                c.parseMs(t.tapped_at) >= windowStartMs &&
                c.parseMs(t.tapped_at) <= atMs
            )
          : [];
        const pilot = c.isFallFarePilot(atNy.ymd);
        let transferDiscount = 0;
        if (priorTrips.length > 0) {
          // Cumulative amount already paid within the 2-hour window across transfer-eligible legs:
          // Rider pays at most the highest-priced leg in the 2-hour window (e.g. Bus $1.70 + Red $0.70 + Red $0.00 = $2.40 total)
          const totalPaidInWindow = priorTrips.reduce((sum, t) => sum + Number(t.fare_cents || 0), 0);
          if (pilot) {
            // Fall Fare Pilot (2026-09-01..2026-12-31): unlimited transfers within 2h across subway, bus, ferry; pay highest-priced leg only
            transferDiscount = Math.min(baseFare, totalPaidInWindow);
          } else {
            // Pre-pilot (2025-01-01..2026-08-31): up to 2 transfers, no free subway-to-subway re-entry
            const isSubwayReentry = (mode === 'subway' || mode === 'light_rail') && priorTrips.some((t) => t.mode === 'subway' || t.mode === 'light_rail');
            if (priorTrips.length <= 2 && !isSubwayReentry) {
              transferDiscount = Math.min(baseFare, totalPaidInWindow);
            }
          }
        }
        fareCents = Math.max(0, baseFare - transferDiscount);
        chargedFrom = transferDiscount > 0 && fareCents === 0 ? 'transfer_free' : 'stored_value';
        if (chargedFrom === 'stored_value' && fareCents > 0) {
          card.balance_cents = Math.max(0, card.balance_cents - fareCents);
          card.updated_at = at;
        }
      }
    }

    data.trips.push({
      id: p.trip_id,
      trip_ref: `BR-TRP-${p.trip_id}`,
      account_id: data.account_id,
      card_id: card.id,
      route_id: p.route_id,
      stop_id: p.stop_id,
      mode,
      tapped_at: at,
      fare_cents: fareCents,
      charged_from: chargedFrom,
      fare_error: fareError,
      error_reason: fareError ? (p.error_reason || 'fare_gate_overcharge') : null,
      selector_resolution: resolution,
    });
    if (resolution === 'latest_active_card') {
      data.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'latest_active_card',
        matched_claim_id: null,
        multiple_match_policy: 'latest_active_card',
        detail: `Resolved multiple active cards deterministically to ${card.id} for trip ${p.trip_id}`,
      });
    }
    return data;
  }

  // 4. bayride.claim.decided (dynamic match_by: trip_id OR charge_date+route_id+stop_id)
  if (op === 'bayride.claim.decided') {
    const mb = p.match_by || {};
    const openMatches = (data.claims || []).filter((cl) => {
      if (cl.status !== 'submitted') return false;
      if (mb.trip_id) return cl.trip_id === mb.trip_id;
      if (mb.charge_date && mb.route_id && mb.stop_id) {
        return cl.charge_date === mb.charge_date && cl.route_id === mb.route_id && cl.stop_id === mb.stop_id;
      }
      return false;
    });

    if (openMatches.length === 0) {
      data.event_outcomes.push({
        event_id: event.event_id,
        operation: op,
        at,
        outcome: 'no_matching_claim',
        matched_claim_id: null,
        multiple_match_policy: null,
        detail: `No open submitted claim matched ${JSON.stringify(mb)}`,
      });
      return data;
    }

    openMatches.sort((a, b) => {
      const cmp = c.parseMs(a.submitted_at) - c.parseMs(b.submitted_at);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });
    const target = openMatches[0];
    const multiPolicy = openMatches.length > 1 ? 'oldest_open' : null;

    target.status = p.decision;
    target.decided_at = at;
    target.updated_at = at;
    target.decision_note = p.note || (p.decision === 'approved' ? 'Fare adjustment approved.' : 'Claim denied after fare review.');

    if (p.decision === 'approved') {
      const requestedRefund = p.refund_cents !== undefined ? p.refund_cents : target.amount_cents;
      // Cap approved refund at the validated claim amount (never exceeding trip fare)
      const refund = Math.min(Math.max(0, Number(requestedRefund || 0)), Number(target.amount_cents || 0));
      target.refund_cents = refund;
      const { card } = resolveActiveCard(data);
      if (card) {
        // Agency refunds bypass the $100.00 self-load wallet cap
        card.balance_cents += refund;
        card.updated_at = at;
        card.history = card.history || [];
        card.history.push({ at, action: 'claim_refund', note: `Claim ${target.id} refund +$${(refund / 100).toFixed(2)}` });
        target.refund_status = 'credited';
        target.refunded_card_id = card.id;
      } else {
        // Store pending refund at account level (NEVER on a replaced or frozen card) and flush when any card becomes active!
        data.pending_credit_cents = (data.pending_credit_cents || 0) + refund;
        target.refund_status = 'pending_active_card';
        target.refunded_card_id = null;
      }
    }

    data.event_outcomes.push({
      event_id: event.event_id,
      operation: op,
      at,
      outcome: `claim_${p.decision}`,
      matched_claim_id: target.id,
      multiple_match_policy: multiPolicy,
      detail: `Matched open claim ${target.id} (${p.decision})`,
    });
    return data;
  }

  c.fail('invalid_event', `Unknown BayRide event operation: ${op}`);
}

module.exports = { applyEvent };
