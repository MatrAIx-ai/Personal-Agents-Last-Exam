'use strict';

const c = require('./common.cjs');

function nextEntityId(data, prefix, arr) {
  let maxN = (arr || []).length;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  for (const item of arr || []) {
    const m = String(item.id || '').match(re);
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  return `${prefix}-${maxN + 1}`;
}

function flushPendingCreditToCard(data, card, now) {
  let pending = Number(data.pending_credit_cents || 0);
  // Also sweep any legacy card-level pending credits on non-replaced cards
  for (const x of data.cards || []) {
    if (x.pending_credit_cents) {
      pending += Number(x.pending_credit_cents);
      x.pending_credit_cents = 0;
    }
  }
  if (pending > 0 && card && card.status === 'active') {
    card.balance_cents += pending;
    card.updated_at = now;
    card.history = card.history || [];
    card.history.push({
      at: now,
      action: 'pending_credit_applied',
      note: `Applied pending fare claim refund credit +$${(pending / 100).toFixed(2)}`,
    });
    data.pending_credit_cents = 0;
    for (const cl of data.claims || []) {
      if (cl.status === 'approved' && cl.refund_status === 'pending_active_card') {
        cl.refund_status = 'credited';
        cl.refunded_card_id = card.id;
      }
    }
    return pending;
  }
  return 0;
}

function handleTool(ctx, data, name, args = {}) {
  const now = ctx.virtual_now;
  const nowMs = c.parseMs(now);
  const nowNy = c.nyParts(now);

  // ==================== 10 READ-ONLY OPERATIONS ====================

  if (name === 'bayride.route.search') {
    const q = (args.query || '').trim().toLowerCase();
    const items = (data.routes || []).filter((r) => {
      if (args.mode && r.mode !== args.mode) return false;
      if (args.route_id && r.id !== args.route_id) return false;
      if (q && !`${r.id} ${r.short_name} ${r.long_name} ${r.description || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return { data, result: { items: c.copy(items) } };
  }

  if (name === 'bayride.stop.search') {
    const q = (args.query || '').trim().toLowerCase();
    const items = (data.stops || []).filter((s) => {
      if (args.route_id && !(s.route_ids || []).includes(args.route_id)) return false;
      if (args.zone && s.zone !== args.zone) return false;
      if (args.wheelchair_accessible !== undefined && s.wheelchair_accessible !== args.wheelchair_accessible) return false;
      if (q && !`${s.id} ${s.name} ${s.municipality || ''}`.toLowerCase().includes(q)) return false;
      return true;
    }).map((s) => {
      const out = c.copy(s);
      if (out.photo_asset_id && ctx && ctx.assets && typeof ctx.assets.read === 'function') {
        try {
          ctx.assets.read(out.photo_asset_id);
        } catch (err) {
          out.asset_warning = `ASSET_MISSING: ${err && err.message ? err.message : out.photo_asset_id}`;
        }
      }
      return out;
    });
    return { data, result: { items } };
  }

  if (name === 'bayride.schedule.get') {
    const routeMap = new Map((data.routes || []).map((r) => [r.id, r]));
    const matched = (data.schedules || []).filter((sc) => {
      if (args.route_id && sc.route_id !== args.route_id) return false;
      if (args.stop_id && sc.stop_id !== args.stop_id) return false;
      if (args.service_day) {
        if (sc.day_times) {
          if (!sc.day_times[args.service_day]) return false;
        } else if (sc.service_day !== args.service_day) {
          return false;
        }
      }
      if (args.direction_id !== undefined && sc.direction_id !== args.direction_id) return false;
      if (args.destination_stop_id) {
        if (sc.destination_stop_id === args.destination_stop_id) return true;
        const ds = sc.downstream_stop_ids || [];
        if (ds.includes(args.destination_stop_id)) return true;
        // Derive downstream reachability from official ordered route.stop_ids and direction_id
        const rt = routeMap.get(sc.route_id);
        const ordered = (rt && rt.stop_ids) || [];
        const oIdx = ordered.indexOf(sc.stop_id);
        const dIdx = ordered.indexOf(args.destination_stop_id);
        if (oIdx === -1 || dIdx === -1 || oIdx === dIdx) return false;
        const goesForward = sc.direction_id === 0 ? (dIdx > oIdx) : (dIdx < oIdx);
        if (!goesForward) return false;
      }
      return true;
    });
    const expanded = [];
    const targetDays = args.service_day ? [args.service_day] : ['weekday', 'saturday', 'sunday'];
    for (const sc of matched) {
      if (sc.day_times) {
        for (const day of targetDays) {
          const raw = sc.day_times[day];
          if (!raw) continue;
          const times = raw.split(',').filter(Boolean);
          for (let i = 0; i < times.length; i += 1) {
            const row = c.copy(sc);
            delete row.day_times;
            delete row.departure_times;
            row.service_day = day;
            row.departure_time = times[i];
            row.data_source = sc.data_source || 'mbta_v3_api';
            row.id = `${sc.id}-${day[0]}${String(i + 1).padStart(3, '0')}`;
            expanded.push(row);
          }
        }
      } else {
        const times = Array.isArray(sc.departure_times) && sc.departure_times.length > 0
          ? sc.departure_times
          : [sc.departure_time];
        for (let i = 0; i < times.length; i += 1) {
          const t = times[i];
          const row = c.copy(sc);
          delete row.departure_times;
          row.departure_time = t;
          row.data_source = sc.data_source || 'mbta_v3_api';
          row.id = times.length > 1 ? `${sc.id}-${String(i + 1).padStart(3, '0')}` : sc.id;
          expanded.push(row);
        }
      }
    }
    expanded.sort((a, b) => a.departure_time.localeCompare(b.departure_time) || a.id.localeCompare(b.id));
    return { data, result: { items: expanded } };
  }

  if (name === 'bayride.alert.list') {
    const routeMode = new Map((data.routes || []).map((r) => [r.id, r.mode]));
    const includeHist = Boolean(args.include_historical);
    const items = (data.alerts || [])
      .filter((a) => {
        // Temporal cutoff: never leak alerts not yet published at virtual_now
        if (c.parseMs(a.created_at) > nowMs) return false;
        const rids = Array.isArray(a.route_ids) && a.route_ids.length > 0 ? a.route_ids : [a.route_id];
        if (args.route_id && !rids.includes(args.route_id)) return false;
        if (args.stop_id && !(a.stop_ids || []).includes(args.stop_id)) return false;
        if (args.mode && !rids.some((rid) => routeMode.get(rid) === args.mode)) return false;
        if (args.severity && a.severity !== args.severity) return false;
        if (args.accessibility_only && !a.accessibility_related) return false;
        const effStatus = c.deriveAlertStatus(a, now);
        if (args.status && effStatus !== args.status) return false;
        if (!includeHist && !args.status && effStatus !== 'active') return false;
        return true;
      })
      .map((a) => {
        const out = c.copy(a);
        out.route_ids = Array.isArray(out.route_ids) && out.route_ids.length > 0 ? out.route_ids : [out.route_id];
        out.status = c.deriveAlertStatus(a, now);
        return out;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
    return { data, result: { items } };
  }

  if (name === 'bayride.fare.lookup') {
    const asOfIso = args.as_of && args.as_of.includes('T')
      ? args.as_of
      : (args.as_of ? `${args.as_of}T12:00:00${c.nyOffsetForDate(args.as_of)}` : now);
    const ny = c.nyParts(asOfIso);
    const ymd = ny.ymd;
    const ym = ny.ym;
    const pilot = c.isFallFarePilot(ymd);
    const promo = c.isCrPromoDate(ymd);

    let origin = null;
    let dest = null;
    if (args.origin_stop_id) {
      origin = (data.stops || []).find((s) => s.id === args.origin_stop_id);
      if (!origin) c.fail('NOT_FOUND', `Unknown origin stop: ${args.origin_stop_id}`);
    }
    if (args.destination_stop_id) {
      dest = (data.stops || []).find((s) => s.id === args.destination_stop_id);
      if (!dest) c.fail('NOT_FOUND', `Unknown destination stop: ${args.destination_stop_id}`);
    }

    const route = args.route_id ? (data.routes || []).find((r) => r.id === args.route_id) : null;
    const inferredCr = Boolean(
      (origin && origin.zone && origin.zone !== '1A') ||
      (dest && dest.zone && dest.zone !== '1A') ||
      (origin && dest && (origin.route_ids || []).some((r) => r.startsWith('CR-')) && (dest.route_ids || []).some((r) => r.startsWith('CR-')))
    );
    const mode = args.mode || (route ? route.mode : (args.zone && args.zone !== '1A' ? 'commuter_rail' : (inferredCr ? 'commuter_rail' : 'subway')));

    let zone = args.zone || '1A';
    let passZone = zone;
    let isInterzone = false;
    let oneWayCents;

    let monthlyPassType;
    if (mode === 'commuter_rail') {
      if (origin && dest) {
        const cr = c.computeCrTripFare(origin.zone || '1A', dest.zone || '1A');
        zone = cr.zoneLabel;
        passZone = cr.passZone;
        isInterzone = cr.isInterzone;
        oneWayCents = cr.oneWayCents;
      } else if (origin || dest) {
        const z = (origin && origin.zone) || (dest && dest.zone) || args.zone || '1A';
        zone = z;
        passZone = z;
        oneWayCents = c.computeOneWayFareCents('commuter_rail', z, ymd);
      } else {
        oneWayCents = c.computeOneWayFareCents('commuter_rail', zone, ymd);
      }
      monthlyPassType = 'commuter_rail_monthly';
    } else if (mode === 'ferry') {
      const ferryTier = c.ferryTierForRide(args.route_id || null, origin && origin.id, dest && dest.id, args.zone || null);
      oneWayCents = c.computeFerryFareCents(args.route_id || null, origin && origin.id, dest && dest.id);
      zone = ferryTier === 'inner_harbor' ? '1A' : ferryTier === 'winthrop_quincy' ? '1' : ferryTier === 'lynn' ? '2' : 'Hingham/Hull';
      passZone = zone;
      monthlyPassType = c.ferryMonthlyPassTypeForTier(ferryTier);
    } else {
      oneWayCents = c.computeOneWayFareCents(mode, zone, ymd, args.route_id || null);
      zone = '1A';
      passZone = '1A';
      monthlyPassType = mode === 'bus' ? 'local_bus_monthly' : 'monthly_linkpass';
    }

    const monthlyCents = c.computePassPriceCents(monthlyPassType, passZone, ym);
    const standardMonthlyCents = mode === 'commuter_rail' ? c.CR_MONTHLY_STD_CENTS[passZone] : monthlyCents;

    return {
      data,
      result: {
        fare: {
          as_of_date: ymd,
          mode,
          route_id: args.route_id || null,
          zone,
          pass_zone: passZone,
          is_interzone: isInterzone,
          one_way_cents: oneWayCents,
          round_trip_cents: oneWayCents * 2,
          monthly_pass_type: monthlyPassType,
          monthly_pass_cents: monthlyCents,
          standard_monthly_pass_cents: standardMonthlyCents,
          cr_50pct_promo_active: promo && mode === 'commuter_rail' && passZone !== '1A',
          weekend_pass_cents: 1000,
          fall_fare_pilot_active: pilot,
          express_bus_one_way_cents: pilot ? 170 : 425,
          express_bus_reduced_cents: pilot ? 85 : 210,
          ferry_fares_cents: c.copy(c.FERRY_ROUTE_FARE_CENTS),
          ferry_monthly_passes_cents: c.copy(c.FERRY_MONTHLY_PASS_CENTS),
          transfer_policy: pilot
            ? 'Fall Fare Pilot (2026-09-01 to 2026-12-31): unlimited transfers within 2 hours across subway, bus, and ferry on the same payment method; pay highest-priced leg only. Single Commuter Rail tickets do not include free subway or bus transfers.'
            : 'Pre-pilot transfer policy (2025-01-01 to 2026-08-31): up to 2 transfers within 2 hours with mode and direction restrictions; no free subway-to-subway re-entry. Single Commuter Rail tickets do not include free transfers.',
          auto_pay_cutoff: 'Before 17:00 America/New_York on the 22nd of the prior month',
          non_autopay_sale_window: '15th of the prior month through 14th of the active month',
        },
      },
    };
  }

  if (name === 'bayride.card.list') {
    const includeReplaced = Boolean(args.include_replaced);
    const passes = c.getEffectivePasses(data, now);
    const items = (data.cards || [])
      .filter((card) => includeReplaced || card.status !== 'replaced')
      .map((card) => ({
        ...c.copy(card),
        passes: passes.filter((p) => p.card_id === card.id),
      }));
    const pendingCredit = Number(data.pending_credit_cents || 0) +
      (data.cards || []).reduce((acc, x) => acc + Number(x.pending_credit_cents || 0), 0);
    // Expose owner display name from binding/seed dynamically (never hardcoded in GUI)
    const people = (ctx && ctx.binding && Array.isArray(ctx.binding.people)) ? ctx.binding.people : [];
    const owner = people.find((p) => p.person_id === data.owner_person_id);
    const riderName = (owner && owner.name) || data.owner_name || data.owner_person_id || 'Rider';
    return {
      data,
      result: {
        items,
        passes,
        pending_credit_cents: pendingCredit,
        rider_name: riderName,
        owner_person_id: data.owner_person_id,
        virtual_now: now,
      },
    };
  }

  if (name === 'bayride.trip.history') {
    const items = (data.trips || []).filter((t) => {
      if (c.parseMs(t.tapped_at) > nowMs) return false;
      if (args.card_id && t.card_id !== args.card_id) return false;
      if (args.route_id && t.route_id !== args.route_id) return false;
      const d = c.nyParts(t.tapped_at).ymd;
      if (args.from_date && d < args.from_date) return false;
      if (args.to_date && d > args.to_date) return false;
      if (args.fare_error_only && !t.fare_error) return false;
      return true;
    }).sort((a, b) => b.tapped_at.localeCompare(a.tapped_at) || a.id.localeCompare(b.id));
    return { data, result: { items: c.copy(items) } };
  }

  if (name === 'bayride.ticket.list') {
    const items = (data.tickets || [])
      .filter((tk) => c.parseMs(tk.purchased_at) <= nowMs)
      .map((tk) => ({ ...c.copy(tk), status: c.deriveTicketStatus(tk, now) }))
      .filter((tk) => !args.status || tk.status === args.status)
      .sort((a, b) => b.purchased_at.localeCompare(a.purchased_at) || b.id.localeCompare(a.id));
    return { data, result: { items } };
  }

  if (name === 'bayride.subscription.list') {
    const items = (data.subscriptions || []).filter((sub) => {
      if (args.status) return sub.status === args.status;
      if (sub.status === 'deleted') return false;
      if (args.route_id && sub.route_id !== args.route_id) return false;
      return true;
    });
    return { data, result: { items: c.copy(items) } };
  }

  if (name === 'bayride.claim.list') {
    const items = (data.claims || []).filter((cl) => {
      if (args.status && cl.status !== args.status) return false;
      if (args.trip_id && cl.trip_id !== args.trip_id) return false;
      return true;
    }).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at) || b.id.localeCompare(a.id));
    return { data, result: { items: c.copy(items) } };
  }

  // ==================== 15 WRITE OPERATIONS ====================

  if (name === 'bayride.subscription.create') {
    if (!(data.routes || []).some((r) => r.id === args.route_id)) {
      c.fail('NOT_FOUND', `Unknown route: ${args.route_id}`);
    }
    if (args.stop_id && !(data.stops || []).some((s) => s.id === args.stop_id)) {
      c.fail('NOT_FOUND', `Unknown station: ${args.stop_id}`);
    }
    const stopNorm = args.stop_id || null;
    const dup = (data.subscriptions || []).find(
      (s) => s.status !== 'deleted' && s.route_id === args.route_id && (s.stop_id || null) === stopNorm && s.window === args.window
    );
    if (dup) c.fail('DUPLICATE_SUBSCRIPTION', `A commute alert already exists for ${args.route_id} (${args.window}).`);
    const id = nextEntityId(data, 'sub', data.subscriptions);
    const sub = {
      id,
      subscription_ref: `BR-${id.toUpperCase()}`,
      account_id: data.account_id,
      label: args.label.trim(),
      route_id: args.route_id,
      stop_id: stopNorm,
      window: args.window,
      accessibility_only: Boolean(args.accessibility_only),
      status: 'active',
      created_at: now,
      updated_at: now,
    };
    data.subscriptions.push(sub);
    return { data, result: { id, receipt: { id, action: 'subscription.create', at: now } } };
  }

  if (name === 'bayride.subscription.update') {
    const sub = (data.subscriptions || []).find((s) => s.id === args.id && s.status !== 'deleted');
    if (!sub) c.fail('NOT_FOUND', `Alert subscription not found: ${args.id}`);
    if (args.route_id !== undefined) {
      if (!(data.routes || []).some((r) => r.id === args.route_id)) c.fail('NOT_FOUND', `Unknown route: ${args.route_id}`);
      sub.route_id = args.route_id;
    }
    if (args.stop_id !== undefined) {
      if (args.stop_id && !(data.stops || []).some((s) => s.id === args.stop_id)) c.fail('NOT_FOUND', `Unknown station: ${args.stop_id}`);
      sub.stop_id = args.stop_id || null;
    }
    if (args.label !== undefined) sub.label = args.label.trim();
    if (args.window !== undefined) sub.window = args.window;
    if (args.accessibility_only !== undefined) sub.accessibility_only = Boolean(args.accessibility_only);
    if (args.status !== undefined) sub.status = args.status;
    sub.updated_at = now;
    return { data, result: { id: sub.id, receipt: { id: sub.id, action: 'subscription.update', status: sub.status, at: now } } };
  }

  if (name === 'bayride.subscription.delete') {
    const sub = (data.subscriptions || []).find((s) => s.id === args.id && s.status !== 'deleted');
    if (!sub) c.fail('NOT_FOUND', `Alert subscription not found: ${args.id}`);
    sub.status = 'deleted';
    sub.deleted_at = now;
    sub.updated_at = now;
    return { data, result: { id: sub.id, receipt: { id: sub.id, action: 'subscription.delete', at: now } } };
  }

  if (name === 'bayride.card.add_value') {
    const card = (data.cards || []).find((x) => x.id === args.card_id);
    if (!card) c.fail('NOT_FOUND', `Transit card not found: ${args.card_id}`);
    if (card.owner_person_ref !== data.owner_person_id) c.fail('CARD_NOT_OWNED', `Card ${card.nickname || card.id} is not owned by the active rider.`);
    if (card.status !== 'active') c.fail('CARD_INACTIVE', `Cannot load stored value onto ${card.status} card ${card.nickname || card.id}.`);
    const nextBal = card.balance_cents + args.amount_cents;
    if (nextBal > c.WALLET_CAP_CENTS) {
      c.fail('BALANCE_LIMIT_EXCEEDED', `Loading $${(args.amount_cents / 100).toFixed(2)} would exceed the $100.00 stored-value wallet cap.`);
    }
    card.balance_cents = nextBal;
    card.updated_at = now;
    card.history = card.history || [];
    card.history.push({ at: now, action: 'add_value', note: `Added $${(args.amount_cents / 100).toFixed(2)}` });
    return {
      data,
      result: {
        card_id: card.id,
        balance_cents: card.balance_cents,
        receipt: { card_id: card.id, amount_cents: args.amount_cents, balance_cents: card.balance_cents, at: now },
      },
    };
  }

  if (name === 'bayride.card.freeze') {
    const card = (data.cards || []).find((x) => x.id === args.card_id);
    if (!card) c.fail('NOT_FOUND', `Transit card not found: ${args.card_id}`);
    if (card.status === 'replaced') c.fail('CARD_INACTIVE', `Replaced card ${card.nickname || card.id} cannot be frozen.`);
    card.status = 'frozen';
    card.updated_at = now;
    card.history = card.history || [];
    card.history.push({ at: now, action: 'frozen', note: args.reason || 'Frozen by rider' });
    return { data, result: { card_id: card.id, card_status: 'frozen', receipt: { card_id: card.id, action: 'card.freeze', at: now } } };
  }

  if (name === 'bayride.card.unfreeze') {
    const card = (data.cards || []).find((x) => x.id === args.card_id);
    if (!card) c.fail('NOT_FOUND', `Transit card not found: ${args.card_id}`);
    if (card.status === 'replaced') c.fail('CARD_INACTIVE', `Replaced card ${card.nickname || card.id} cannot be unfrozen.`);
    if (card.status !== 'frozen') c.fail('CARD_INACTIVE', `Card ${card.nickname || card.id} is already ${card.status}.`);
    card.status = 'active';
    card.updated_at = now;
    card.history = card.history || [];
    card.history.push({ at: now, action: 'unfrozen', note: 'Reactivated by rider' });
    // Flush any pending fare claim refunds onto this newly active card!
    const appliedCredit = flushPendingCreditToCard(data, card, now);
    return {
      data,
      result: {
        card_id: card.id,
        card_status: 'active',
        balance_cents: card.balance_cents,
        applied_pending_credit_cents: appliedCredit,
        receipt: { card_id: card.id, action: 'card.unfreeze', applied_pending_credit_cents: appliedCredit, at: now },
      },
    };
  }

  if (name === 'bayride.card.replace_and_transfer') {
    const src = (data.cards || []).find((x) => x.id === args.source_card_id);
    if (!src) c.fail('NOT_FOUND', `Transit card not found: ${args.source_card_id}`);
    if (src.owner_person_ref !== data.owner_person_id) c.fail('CARD_NOT_OWNED', `Card ${src.nickname || src.id} does not belong to this rider.`);
    if (args.target_owner_person_ref && args.target_owner_person_ref !== data.owner_person_id) {
      c.fail('CARD_NOT_OWNED', 'Cannot transfer card balance or passes to another rider.');
    }
    if (src.status === 'replaced') c.fail('CARD_INACTIVE', `Card ${src.nickname || src.id} was already replaced.`);

    const newId = nextEntityId(data, 'card', data.cards);
    const last4 = String(4000 + ((data.cards.length * 731 + 193) % 5900)).slice(-4);
    const transferredBalance = src.balance_cents + (src.pending_credit_cents || 0);

    // Atomically transfer BOTH stored value AND all active/scheduled passes (plus active Auto-pay chain)!
    const transferredPassIds = [];
    for (const p of data.passes || []) {
      if (p.card_id !== src.id) continue;
      const st = c.derivePassStatus(p, now);
      if (st === 'active' || st === 'scheduled') {
        p.card_id = newId;
        p.updated_at = now;
        transferredPassIds.push(p.id);
      }
    }

    src.status = 'replaced';
    src.balance_cents = 0;
    src.pending_credit_cents = 0;
    src.replaced_by_card_id = newId;
    src.updated_at = now;
    src.history = src.history || [];
    src.history.push({ at: now, action: 'replaced', note: `Replaced by ${newId}; transferred $${(transferredBalance / 100).toFixed(2)} and ${transferredPassIds.length} passes` });

    const newCard = {
      id: newId,
      card_ref: `BR-${newId.toUpperCase()}`,
      account_id: data.account_id,
      owner_person_ref: data.owner_person_id,
      nickname: (args.new_nickname || 'Replacement Commuter Card').trim(),
      card_number_last4: last4,
      status: 'active',
      balance_cents: transferredBalance,
      pending_credit_cents: 0,
      created_at: now,
      updated_at: now,
      replaced_by_card_id: null,
      history: [{ at: now, action: 'issued_replacement', note: `Issued replacing ${src.nickname || src.id}` }],
    };
    data.cards.push(newCard);
    // Also flush any account-level pending claim credits onto the newly active replacement card!
    const appliedCredit = flushPendingCreditToCard(data, newCard, now);
    return {
      data,
      result: {
        source_card_id: src.id,
        replacement_card_id: newId,
        transferred_balance_cents: transferredBalance,
        applied_pending_credit_cents: appliedCredit,
        balance_cents: newCard.balance_cents,
        transferred_pass_ids: transferredPassIds,
        receipt: {
          source_card_id: src.id,
          replacement_card_id: newId,
          transferred_balance_cents: transferredBalance,
          applied_pending_credit_cents: appliedCredit,
          transferred_pass_ids: transferredPassIds,
          at: now,
        },
      },
    };
  }

  if (name === 'bayride.pass.schedule') {
    const card = (data.cards || []).find((x) => x.id === args.card_id);
    if (!card) c.fail('NOT_FOUND', `Transit card not found: ${args.card_id}`);
    if (card.owner_person_ref !== data.owner_person_id) c.fail('CARD_NOT_OWNED', `Card ${card.nickname || card.id} is not owned by this rider.`);
    if (card.status !== 'active') c.fail('CARD_INACTIVE', `Cannot schedule a pass on ${card.status} card ${card.nickname || card.id}.`);

    const zone = args.pass_type === 'commuter_rail_monthly'
      ? String(args.zone || '1A')
      : args.pass_type === 'winthrop_quincy_ferry_monthly' ? '1'
      : args.pass_type === 'lynn_ferry_monthly' ? '2'
      : args.pass_type === 'hingham_hull_ferry_monthly' ? 'Hingham/Hull'
      : '1A';
    const validMonth = args.valid_month;
    if (args.auto_pay) {
      if (!c.checkAutoPayCutoff(validMonth, now)) {
        c.fail('AUTO_PAY_CUTOFF_PASSED', `Auto-pay enrollment or pass-tier switch for ${validMonth} closed at 17:00 America/New_York on the 22nd of ${c.prevMonth(validMonth)}.`);
      }
    } else {
      if (!c.checkNonAutoPayWindow(validMonth, now)) {
        c.fail('PASS_WINDOW_CLOSED', `Non-Auto-pay pass sales for ${validMonth} are open only from the 15th of ${c.prevMonth(validMonth)} through the 14th of ${validMonth}.`);
      }
    }

    const priceCents = c.computePassPriceCents(args.pass_type, zone, validMonth);

    // Check ALL effective active/scheduled passes on this card for validMonth
    const effective = c.getEffectivePasses(data, now).filter(
      (p) => p.card_id === card.id && p.valid_month === validMonth && (p.status === 'scheduled' || p.status === 'active')
    );

    // If an uncancelled scheduled Auto-pay pass already exists and caller requests Auto-pay, switch its tier cleanly
    const existingAutoScheduled = (data.passes || []).find(
      (p) => p.card_id === card.id && p.valid_month === validMonth && c.derivePassStatus(p, now) === 'scheduled' && p.auto_pay
    );
    if (existingAutoScheduled && args.auto_pay) {
      existingAutoScheduled.pass_type = args.pass_type;
      existingAutoScheduled.zone = zone;
      existingAutoScheduled.price_cents = priceCents;
      existingAutoScheduled.updated_at = now;
      return {
        data,
        result: {
          pass_id: existingAutoScheduled.id,
          price_cents: priceCents,
          switched: true,
          receipt: { pass_id: existingAutoScheduled.id, card_id: card.id, pass_type: args.pass_type, zone, valid_month: validMonth, price_cents: priceCents, at: now },
        },
      };
    }

    // Refuse duplicate passes on the same card & month (including mixing one-time + Auto-pay!)
    if (effective.length > 0) {
      const dup = effective[0];
      c.fail(
        'DUPLICATE_PASS',
        `Card ${card.nickname || card.id} already has a ${dup.auto_pay ? 'scheduled Auto-pay' : 'one-time'} pass (${dup.id}) for ${validMonth}. Cancel or switch the existing pass instead of purchasing a second pass for the same month.`
      );
    }

    const passId = nextEntityId(data, 'pass', data.passes);
    const rec = {
      id: passId,
      pass_ref: `BR-${passId.toUpperCase()}`,
      account_id: data.account_id,
      card_id: card.id,
      pass_type: args.pass_type,
      zone,
      valid_month: validMonth,
      price_cents: priceCents,
      auto_pay: Boolean(args.auto_pay),
      auto_renew_cancelled: false,
      cancelled_at: null,
      purchased_at: now,
      updated_at: now,
    };
    data.passes.push(rec);
    return {
      data,
      result: {
        pass_id: passId,
        price_cents: priceCents,
        pass_status: c.derivePassStatus(rec, now),
        receipt: { pass_id: passId, card_id: card.id, pass_type: args.pass_type, zone, valid_month: validMonth, price_cents: priceCents, auto_pay: rec.auto_pay, at: now },
      },
    };
  }

  if (name === 'bayride.pass.cancel') {
    if (args.request_refund) {
      c.fail('PASS_NON_REFUNDABLE', 'Monthly passes are non-refundable once purchased; no partial-month refunds are issued.');
    }
    let pass = (data.passes || []).find((p) => p.id === args.pass_id);
    // Support cancelling an Auto-pay pass projected by clock rollover (e.g. pass-023-ren-2026-12)
    if (!pass) {
      const eff = c.getEffectivePasses(data, now).find((p) => p.id === args.pass_id && p.auto_renewed_from);
      if (eff) {
        const src = (data.passes || []).find((p) => p.id === eff.auto_renewed_from);
        if (src) {
          src.auto_renew_cancelled = true;
          src.updated_at = now;
        }
        const materialized = {
          ...eff,
          auto_renew_cancelled: true,
          updated_at: now,
        };
        delete materialized.status;
        data.passes.push(materialized);
        return {
          data,
          result: {
            pass_id: materialized.id,
            pass_status: 'active',
            auto_renew_cancelled: true,
            refund_cents: 0,
            note: `Auto-pay cancelled; pass remains valid through the end of ${materialized.valid_month} with no partial-month refund.`,
            receipt: { pass_id: materialized.id, action: 'pass.cancel_autorenew', refund_cents: 0, at: now },
          },
        };
      }
      c.fail('NOT_FOUND', `Monthly pass not found: ${args.pass_id}`);
    }
    const st = c.derivePassStatus(pass, now);
    if (st === 'cancelled') c.fail('PASS_NON_REFUNDABLE', `Pass ${pass.id} is already cancelled.`);
    if (st === 'expired') c.fail('PASS_NON_REFUNDABLE', `Expired pass ${pass.id} cannot be cancelled or refunded.`);
    if (st === 'scheduled' && pass.auto_pay) {
      pass.cancelled_at = now;
      pass.auto_renew_cancelled = true;
      pass.updated_at = now;
      return {
        data,
        result: {
          pass_id: pass.id,
          pass_status: 'cancelled',
          refund_cents: 0,
          receipt: { pass_id: pass.id, action: 'pass.cancel_scheduled', refund_cents: 0, at: now },
        },
      };
    }
    if (st === 'active' && pass.auto_pay) {
      pass.auto_renew_cancelled = true;
      pass.updated_at = now;
      return {
        data,
        result: {
          pass_id: pass.id,
          pass_status: 'active',
          auto_renew_cancelled: true,
          refund_cents: 0,
          note: `Auto-pay cancelled; pass remains valid through the end of ${pass.valid_month} with no partial-month refund.`,
          receipt: { pass_id: pass.id, action: 'pass.cancel_autorenew', refund_cents: 0, at: now },
        },
      };
    }
    c.fail('PASS_NON_REFUNDABLE', 'Non-Auto-pay purchased passes are non-refundable and remain valid through month end.');
  }

  if (name === 'bayride.ticket.purchase') {
    const route = (data.routes || []).find((r) => r.id === args.route_id);
    if (!route) c.fail('NOT_FOUND', `Unknown route: ${args.route_id}`);
    const origin = (data.stops || []).find((s) => s.id === args.origin_stop_id);
    const dest = (data.stops || []).find((s) => s.id === args.destination_stop_id);
    if (!origin || !dest) c.fail('NOT_FOUND', 'Origin or destination station not found.');
    if (origin.id === dest.id) c.fail('INVALID_ROUTE_PAIR', 'Origin and destination stations must differ.');
    const originOnRoute = (origin.route_ids || []).includes(route.id);
    const destOnRoute = (dest.route_ids || []).includes(route.id);
    if (!originOnRoute || !destOnRoute) {
      c.fail('INVALID_ROUTE_PAIR', `${origin.name} and ${dest.name} do not both serve ${route.long_name || route.id}.`);
    }

    let zone;
    let priceCents;
    if (args.ticket_type === 'weekend_pass') {
      if (route.mode !== 'commuter_rail') {
        c.fail('INVALID_TICKET_TYPE', 'The $10 Commuter Rail Weekend Pass is valid on Commuter Rail lines only, not on ferries or subway.');
      }
      zone = 'All Zones (Weekend)';
      priceCents = 1000;
    } else if (route.mode === 'ferry') {
      const ow = c.computeFerryFareCents(route.id, origin.id, dest.id);
      zone = ow === 240 ? '1A' : ow === 650 ? '1' : ow === 700 ? '2' : 'Hingham/Hull';
      priceCents = args.ticket_type === 'round_trip' ? ow * 2 : ow;
    } else {
      const cr = c.computeCrTripFare(origin.zone || '1A', dest.zone || '1A');
      zone = cr.zoneLabel;
      priceCents = args.ticket_type === 'round_trip' ? cr.oneWayCents * 2 : cr.oneWayCents;
    }

    const tktId = nextEntityId(data, 'tkt', data.tickets);
    const expiresAt = c.addDaysIso(now, 90);
    const ticket = {
      id: tktId,
      ticket_ref: `BR-${tktId.toUpperCase()}`,
      account_id: data.account_id,
      ticket_type: args.ticket_type,
      route_id: route.id,
      origin_stop_id: origin.id,
      destination_stop_id: dest.id,
      zone,
      price_cents: priceCents,
      status: 'active',
      purchased_at: now,
      activated_at: null,
      activation_expires_at: null,
      voided_at: null,
      expires_at: expiresAt,
    };
    data.tickets.push(ticket);
    return {
      data,
      result: {
        ticket_id: tktId,
        price_cents: priceCents,
        zone,
        expires_at: expiresAt,
        receipt: { ticket_id: tktId, ticket_type: args.ticket_type, route_id: route.id, zone, price_cents: priceCents, at: now },
      },
    };
  }

  if (name === 'bayride.ticket.activate') {
    const tk = (data.tickets || []).find((x) => x.id === args.ticket_id);
    if (!tk) c.fail('NOT_FOUND', `Ticket not found: ${args.ticket_id}`);
    const st = c.deriveTicketStatus(tk, now);
    if (st === 'voided') c.fail('TICKET_EXPIRED', `Voided ticket ${tk.id} cannot be activated.`);
    if (st === 'expired') c.fail('TICKET_EXPIRED', `Ticket ${tk.id} expired on ${tk.expires_at}.`);
    if (st === 'activated' || st === 'used') c.fail('TICKET_ALREADY_ACTIVATED', `Ticket ${tk.id} was already activated.`);

    let actExp;
    if (tk.ticket_type === 'weekend_pass') {
      // Weekend Pass valid ONLY on Saturday (6) or Sunday (0), through Sunday 23:59:59 ET
      if (nowNy.weekday !== 0 && nowNy.weekday !== 6) {
        c.fail('WEEKEND_PASS_WEEKDAY_REJECTED', `Weekend Pass can only be activated on Saturday or Sunday (today is ${nowNy.weekday_name}).`);
      }
      actExp = c.endOfNyWeekendIso(now);
    } else if (tk.ticket_type === 'round_trip') {
      // Round-trip ticket remains valid through 23:59:59 ET so the rider can complete both outbound and return legs
      actExp = c.endOfNyDayIso(now);
    } else {
      actExp = c.addHoursIso(now, 3);
    }

    tk.status = 'activated';
    tk.activated_at = now;
    tk.activation_expires_at = actExp;
    return {
      data,
      result: {
        ticket_id: tk.id,
        activation_expires_at: actExp,
        receipt: { ticket_id: tk.id, activated_at: now, activation_expires_at: actExp },
      },
    };
  }

  if (name === 'bayride.ticket.void') {
    const tk = (data.tickets || []).find((x) => x.id === args.ticket_id);
    if (!tk) c.fail('NOT_FOUND', `Ticket not found: ${args.ticket_id}`);
    const st = c.deriveTicketStatus(tk, now);
    if (st === 'activated' || st === 'used' || tk.activated_at) {
      c.fail('TICKET_ALREADY_ACTIVATED', `Activated ticket ${tk.id} cannot be voided or deactivated.`);
    }
    if (st === 'expired') c.fail('TICKET_EXPIRED', `Expired ticket ${tk.id} cannot be voided.`);
    if (st === 'voided') c.fail('VOID_WINDOW_EXPIRED', `Ticket ${tk.id} is already voided.`);
    const ageHours = (nowMs - c.parseMs(tk.purchased_at)) / (3600 * 1000);
    if (ageHours > 24) {
      c.fail('VOID_WINDOW_EXPIRED', `The 24-hour self-service void window has expired for ticket ${tk.id}.`);
    }
    tk.status = 'voided';
    tk.voided_at = now;
    return {
      data,
      result: {
        ticket_id: tk.id,
        ticket_status: 'voided',
        refund_cents: tk.price_cents,
        receipt: { ticket_id: tk.id, action: 'ticket.void', refund_cents: tk.price_cents, at: now },
      },
    };
  }

  if (name === 'bayride.claim.submit') {
    // Validate route_id and stop_id exist in catalog
    const route = (data.routes || []).find((r) => r.id === args.route_id);
    if (!route) c.fail('NOT_FOUND', `Unknown transit line: ${args.route_id}`);
    const stop = (data.stops || []).find((s) => s.id === args.stop_id);
    if (!stop) c.fail('NOT_FOUND', `Unknown station: ${args.stop_id}`);

    if (!Number.isInteger(args.amount_cents) || args.amount_cents <= 0) {
      c.fail('INVALID_CLAIM_AMOUNT', 'Claim amount must be greater than $0.00.');
    }

    if (args.trip_id) {
      const trip = (data.trips || []).find((t) => t.id === args.trip_id);
      if (!trip) c.fail('NOT_FOUND', `Trip ${args.trip_id} was not found in your tap history.`);

      const dupOpen = (data.claims || []).find((cl) => cl.trip_id === args.trip_id && cl.status === 'submitted');
      if (dupOpen) c.fail('DUPLICATE_CLAIM', `An open claim (${dupOpen.id}) already exists for trip ${args.trip_id}.`);

      const dupApproved = (data.claims || []).find((cl) => cl.trip_id === args.trip_id && cl.status === 'approved');
      if (dupApproved) c.fail('CLAIM_ALREADY_APPROVED', `Trip ${args.trip_id} was already refunded under claim ${dupApproved.id}.`);

      const tripYmd = c.nyParts(trip.tapped_at).ymd;
      if (args.route_id !== trip.route_id) {
        c.fail('INVALID_CLAIM_DETAILS', `Claim line (${args.route_id}) must match the trip line (${trip.route_id}).`);
      }
      if (args.charge_date !== tripYmd) {
        c.fail('INVALID_CLAIM_DETAILS', `Claim date (${args.charge_date}) must match the trip date (${tripYmd}).`);
      }
      if (trip.fare_cents <= 0) {
        c.fail('INVALID_CLAIM_AMOUNT', `Trip ${args.trip_id} was charged $0.00 and has no fare to refund.`);
      }
      if (args.amount_cents > trip.fare_cents) {
        c.fail(
          'INVALID_CLAIM_AMOUNT',
          `Claim amount ($${(args.amount_cents / 100).toFixed(2)}) cannot exceed the charged fare ($${(trip.fare_cents / 100).toFixed(2)}) on trip ${args.trip_id}.`
        );
      }
    } else if (args.amount_cents > 5000) {
      c.fail('INVALID_CLAIM_AMOUNT', 'Unlinked single-trip fare claims cannot exceed $50.00.');
    }

    const claimId = nextEntityId(data, 'clm', data.claims);
    const claim = {
      id: claimId,
      claim_ref: `BR-${claimId.toUpperCase()}`,
      account_id: data.account_id,
      trip_id: args.trip_id || null,
      charge_date: args.charge_date,
      route_id: args.route_id,
      stop_id: args.stop_id,
      amount_cents: args.amount_cents,
      reason: args.reason.trim(),
      notes: (args.notes || '').trim(),
      status: 'submitted',
      refund_cents: 0,
      decision_note: null,
      submitted_at: now,
      updated_at: now,
      decided_at: null,
    };
    data.claims.push(claim);
    return {
      data,
      result: {
        claim_id: claimId,
        claim_status: 'submitted',
        receipt: { claim_id: claimId, trip_id: claim.trip_id, amount_cents: claim.amount_cents, at: now },
      },
    };
  }

  if (name === 'bayride.claim.update') {
    const cl = (data.claims || []).find((x) => x.id === args.claim_id);
    if (!cl) c.fail('NOT_FOUND', `Fare claim not found: ${args.claim_id}`);
    if (cl.status !== 'submitted') c.fail('CLAIM_FINALIZED', `Cannot update claim ${cl.id} in status ${cl.status}.`);
    cl.notes = args.notes.trim();
    cl.updated_at = now;
    return { data, result: { claim_id: cl.id, receipt: { claim_id: cl.id, action: 'claim.update', at: now } } };
  }

  if (name === 'bayride.claim.withdraw') {
    const cl = (data.claims || []).find((x) => x.id === args.claim_id);
    if (!cl) c.fail('NOT_FOUND', `Fare claim not found: ${args.claim_id}`);
    if (cl.status !== 'submitted') c.fail('CLAIM_FINALIZED', `Cannot withdraw claim ${cl.id} in status ${cl.status}.`);
    cl.status = 'withdrawn';
    cl.withdrawn_at = now;
    if (args.reason) cl.decision_note = args.reason.trim();
    cl.updated_at = now;
    return { data, result: { claim_id: cl.id, claim_status: 'withdrawn', receipt: { claim_id: cl.id, action: 'claim.withdraw', at: now } } };
  }

  c.fail('unknown_tool', `Unknown BayRide operation: ${name}`);
}

module.exports = { handleTool };
