'use strict';

const {
  TIERS_2026,
  TIERS_2025,
  FIXED_ADMISSION_CENTS,
  copy,
  fail,
  todayYmd,
  nowIso,
  isValidCalendarYmd,
  matchesAllTokens,
  isStudyRoomEligible,
  daysBetweenYmd,
  addOneYearYmd,
  tierInfo,
  checkMuseumClosure,
  checkStudyRoomClosure,
  getCurrentMembership,
  deriveTicketStatus,
  derivePreviewStatus,
  deriveStudyStatus,
  nextId,
} = require('./common.cjs');

function enrichArtwork(art, galleryMap) {
  const gal = art.gallery_number ? galleryMap.get(String(art.gallery_number)) : null;
  const effectiveStatus = art.view_status === 'on_loan'
    ? 'on_loan'
    : (gal && gal.status === 'closed' ? 'off_view' : art.view_status);
  return {
    ...copy(art),
    effective_view_status: effectiveStatus,
    gallery_status: gal ? gal.status : (art.gallery_number ? 'open' : null),
    gallery_closure_reason: gal && gal.status === 'closed' ? gal.reason : null,
  };
}

function enrichTicket(t, today) {
  return {
    ...copy(t),
    derived_status: deriveTicketStatus(t, today),
    refund_allowed: false,
    refund_policy_note: 'Admission tickets are non-refundable, non-transferable, and non-exchangeable per published museum policy.',
  };
}

function enrichPreview(p, exhMap, nowStr) {
  const exh = exhMap.get(p.exhibition_id);
  return {
    ...copy(p),
    derived_status: derivePreviewStatus(p, nowStr),
    exhibition_title: exh ? exh.title : null,
    venue: exh ? exh.venue : null,
  };
}

function enrichStudy(a, artMap, today) {
  return {
    ...copy(a),
    derived_status: deriveStudyStatus(a, today),
    artworks: (a.object_ids || []).map((oid) => {
      const art = artMap.get(oid);
      return art ? { object_id: art.object_id, title: art.title, artist: art.artist, department: art.department } : { object_id: oid };
    }),
  };
}

function handleTool(ctx, data, name, args = {}) {
  const today = todayYmd(ctx);
  const nowStr = nowIso(ctx);
  const galleryMap = new Map((data.galleries || []).map((g) => [String(g.gallery_number), g]));
  const artMap = new Map((data.artworks || []).map((a) => [a.object_id, a]));
  const exhMap = new Map((data.exhibitions || []).map((e) => [e.exhibition_id, e]));

  // ======================== 9 READ OPERATIONS (NEVER MUTATE) ========================
  if (name === 'curatorfolio.artwork.search') {
    const q = args.query ? String(args.query).trim().toLowerCase() : '';
    let items = (data.artworks || []).map((a) => enrichArtwork(a, galleryMap));
    if (args.department) {
      const dep = String(args.department).toLowerCase();
      items = items.filter((a) => a.department.toLowerCase() === dep);
    }
    if (args.venue) items = items.filter((a) => a.venue === args.venue);
    if (args.gallery_number) items = items.filter((a) => String(a.gallery_number || '') === String(args.gallery_number));
    if (args.view_status) items = items.filter((a) => a.effective_view_status === args.view_status);
    if (args.culture) {
      const c = String(args.culture).toLowerCase();
      items = items.filter((a) => (a.culture || '').toLowerCase().includes(c));
    }
    if (q) {
      items = items.filter((a) => {
        const galLabel = a.gallery_number ? `Gallery ${a.gallery_number} Gal ${a.gallery_number}` : 'Off View';
        const hay = `${a.object_id} ${a.title} ${a.artist} ${a.department} ${a.medium} ${a.culture} ${a.period} ${galLabel} ${a.venue}`;
        return matchesAllTokens(q, hay);
      });
    }
    const total = items.length;
    const limit = Math.min(100, Math.max(1, Number(args.limit || 60)));
    return { data, result: { total, items: items.slice(0, limit) } };
  }

  if (name === 'curatorfolio.artwork.get') {
    const art = artMap.get(Number(args.object_id));
    if (!art) fail('NOT_FOUND', `Artwork object_id ${args.object_id} not found.`);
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
    return {
      data,
      result: {
        artwork: enrichArtwork(art, galleryMap),
        asset: assetPreview,
      },
    };
  }

  if (name === 'curatorfolio.exhibition.list') {
    let items = (data.exhibitions || []).map((e) => {
      let status = 'upcoming';
      if (e.end_date < today) status = 'past';
      else if (e.start_date <= today && e.end_date >= today) status = 'current';
      return { ...copy(e), derived_status: status };
    });
    if (args.venue) items = items.filter((e) => e.venue === args.venue);
    if (args.status) items = items.filter((e) => e.derived_status === args.status);
    items.sort((a, b) => a.start_date.localeCompare(b.start_date));
    return { data, result: { total: items.length, virtual_today: today, items } };
  }

  if (name === 'curatorfolio.gallery.status') {
    let items = (data.galleries || []).map((g) => copy(g));
    if (args.venue) items = items.filter((g) => g.venue === args.venue);
    if (args.gallery_number) items = items.filter((g) => String(g.gallery_number) === String(args.gallery_number));
    if (args.status) items = items.filter((g) => g.status === args.status);
    const checkDate = args.visit_date || today;
    if (!isValidCalendarYmd(checkDate)) {
      fail('invalid_input', `Invalid calendar date for visit_date: ${checkDate}. Please provide a real YYYY-MM-DD date.`);
    }
    const fifthClosure = checkMuseumClosure('fifth_avenue', checkDate);
    const cloistersClosure = checkMuseumClosure('cloisters', checkDate);
    const studyClosure = checkStudyRoomClosure(checkDate);
    return {
      data,
      result: {
        checked_date: checkDate,
        site_status: {
          fifth_avenue: { open: !fifthClosure, closure_reason: fifthClosure },
          cloisters: { open: !cloistersClosure, closure_reason: cloistersClosure },
          study_room: { open: !studyClosure, closure_reason: studyClosure },
        },
        total: items.length,
        items,
      },
    };
  }

  if (name === 'curatorfolio.membership.get') {
    const current = getCurrentMembership(data, today);
    const tiers = today < '2026-01-01' ? TIERS_2025 : TIERS_2026;
    return {
      data,
      result: {
        virtual_today: today,
        current_membership: current,
        tier_schedule: copy(tiers),
        account_distance_miles: Number((data.account && data.account.distance_miles) || 0),
        account_billing_state: (data.account && data.account.billing_state) || '',
        history: (data.memberships || []).map((m) => copy(m)),
        pricing_boundary_note: '2026-01-01 pricing transition from archived 2025 rates ($110 Individual / $210 Dual) to verified 2026 rates ($90 Global, $120 Individual, $220 Dual, $230 Family, $600 Enthusiast) is a CuratorFolio App rule.',
      },
    };
  }

  if (name === 'curatorfolio.ticket.list') {
    let items = (data.tickets || []).map((t) => enrichTicket(t, today));
    if (args.venue) items = items.filter((t) => t.venue === args.venue);
    if (args.status) items = items.filter((t) => t.derived_status === args.status);
    items.sort((a, b) => b.visit_date.localeCompare(a.visit_date));
    return { data, result: { total: items.length, virtual_today: today, items } };
  }

  if (name === 'curatorfolio.preview.list') {
    let items = (data.preview_reservations || []).map((p) => enrichPreview(p, exhMap, nowStr));
    if (args.exhibition_id) items = items.filter((p) => p.exhibition_id === args.exhibition_id);
    if (args.status) items = items.filter((p) => p.status === args.status || p.derived_status === args.status);
    return { data, result: { total: items.length, virtual_now: nowStr, items } };
  }

  if (name === 'curatorfolio.itinerary.list') {
    let items = (data.itineraries || []).map((it) => {
      const stops = (it.object_ids || []).map((oid) => {
        const art = artMap.get(oid);
        return art ? enrichArtwork(art, galleryMap) : { object_id: oid, effective_view_status: 'unknown' };
      });
      return {
        ...copy(it),
        stops,
        has_closed_or_loaned_stops: stops.some((s) => s.effective_view_status !== 'on_view'),
      };
    });
    if (args.status) items = items.filter((it) => it.status === args.status);
    return { data, result: { total: items.length, items } };
  }

  if (name === 'curatorfolio.study.list') {
    let items = (data.study_appointments || []).map((a) => enrichStudy(a, artMap, today));
    if (args.status) items = items.filter((a) => a.status === args.status || a.derived_status === args.status);
    items.sort((a, b) => b.visit_date.localeCompare(a.visit_date));
    return { data, result: { total: items.length, virtual_today: today, items } };
  }

  // ======================== 11 WRITE OPERATIONS ========================
  const next = copy(data);

  if (name === 'curatorfolio.ticket.book') {
    const venue = args.venue;
    const visitDate = String(args.visit_date || '');
    if (!isValidCalendarYmd(visitDate)) {
      fail('invalid_input', `Invalid calendar date for visit_date: ${visitDate}. Please provide a real YYYY-MM-DD date.`);
    }
    if (visitDate < today) fail('invalid_input', `Cannot book admission for past date ${visitDate}.`);
    const closedReason = checkMuseumClosure(venue, visitDate);
    if (closedReason) fail('MUSEUM_CLOSED', closedReason);

    const visitors = Array.isArray(args.visitors) ? args.visitors : [];
    if (visitors.length === 0) fail('invalid_input', 'At least one visitor line item is required.');
    const totalVisitors = visitors.reduce((acc, v) => acc + Number(v.quantity || 0), 0);
    if (totalVisitors < 1) fail('invalid_input', 'Total visitor quantity must be at least 1.');
    if (totalVisitors > 14) {
      fail('GROUP_LIMIT_EXCEEDED', 'Orders of 15 or more visitors require a separate group tour permit.');
    }

    const curMem = getCurrentMembership(next, today);
    const hasActiveMem = curMem && curMem.derived_status === 'active';
    const accState = (next.account && next.account.billing_state) || '';

    const memberQty = visitors
      .filter((v) => v.category === 'member')
      .reduce((acc, v) => acc + Number(v.quantity || 0), 0);
    if (memberQty > 0) {
      if (!hasActiveMem) {
        fail('MEMBERSHIP_EXPIRED', 'Active membership is required for complimentary member admission.');
      }
      if (curMem.expires_on < visitDate) {
        fail('MEMBERSHIP_EXPIRED', `Active ${curMem.tier} membership expires on ${curMem.expires_on}, before visit date ${visitDate}. Renew membership first.`);
      }
      const maxMemberAdmissions = 1 + Number(curMem.guest_allowance || 0);
      if (memberQty > maxMemberAdmissions) {
        fail('MEMBER_QUOTA_EXCEEDED', `Active ${curMem.tier} membership covers at most ${maxMemberAdmissions} complimentary admission(s) per visit (member plus ${curMem.guest_allowance} guest(s)), requested ${memberQty}.`);
      }
    }

    let totalCents = 0;
    const priced = [];
    for (const v of visitors) {
      const cat = v.category;
      const qty = Number(v.quantity);
      let unitCents = 0;
      if (cat === 'ny_resident_pwyw') {
        if (accState !== 'NY') {
          fail('RESIDENCY_NOT_ELIGIBLE', 'Online Pay-What-You-Wish requires a verified New York State billing address.');
        }
        const pwyw = Number(v.pwyw_cents);
        if (!Number.isInteger(pwyw) || pwyw < 1) {
          fail('invalid_input', 'Pay-What-You-Wish amount must be at least 1 cent ($0.01).');
        }
        unitCents = pwyw;
      } else if (cat === 'student_ny_nj_ct') {
        const stState = String(v.student_state || accState).toUpperCase();
        if (stState === 'NJ' || stState === 'CT') {
          fail('IN_PERSON_ONLY_PWYW', 'New Jersey and Connecticut students are eligible for Pay-What-You-Wish in person only, not online. Book student_out_of_state ($17) online or pay in person with student ID.');
        }
        if (stState !== 'NY') {
          fail('RESIDENCY_NOT_ELIGIBLE', `Online NY student PWYW is not available for state ${stState}.`);
        }
        const pwyw = Number(v.pwyw_cents);
        if (!Number.isInteger(pwyw) || pwyw < 1) {
          fail('invalid_input', 'NY student Pay-What-You-Wish amount must be at least 1 cent ($0.01).');
        }
        unitCents = pwyw;
      } else if (cat === 'member') {
        if (!hasActiveMem) fail('MEMBERSHIP_EXPIRED', 'Active membership is required for complimentary member admission.');
        unitCents = 0;
      } else if (Object.hasOwn(FIXED_ADMISSION_CENTS, cat)) {
        unitCents = FIXED_ADMISSION_CENTS[cat];
      } else {
        fail('invalid_input', `Unknown visitor category: ${cat}`);
      }
      totalCents += unitCents * qty;
      priced.push({
        category: cat,
        quantity: qty,
        unit_price_cents: unitCents,
        line_total_cents: unitCents * qty,
        student_state: v.student_state || null,
      });
    }

    const order = {
      ticket_id: nextId(next.tickets, 'ticket_id', 'tkt'),
      venue,
      visit_date: visitDate,
      arrival_window: args.arrival_window || '10:00-11:00',
      visitors: priced,
      total_cents: totalCents,
      non_refundable: true,
      status: 'confirmed',
      booked_at: nowStr,
      provenance: 'synthetic',
    };
    next.tickets.push(order);
    return {
      data: next,
      result: {
        ticket_id: order.ticket_id,
        total_cents: order.total_cents,
        non_refundable: true,
        operation_receipt: `rcpt-tkt-${order.ticket_id}`,
        ticket: enrichTicket(order, today),
      },
    };
  }

  if (name === 'curatorfolio.membership.enroll_or_upgrade') {
    const targetTier = args.tier;
    const info = tierInfo(targetTier, today);
    if (!info) fail('invalid_input', `Unknown membership tier: ${targetTier}`);
    const dist = Number((next.account && next.account.distance_miles) || 0);
    if (targetTier === 'global' && dist <= 200) {
      fail('DISTANCE_INELIGIBLE', `Global membership requires living more than 200 miles from New York City (account distance: ${dist} miles).`);
    }
    const cur = (next.memberships || []).find((m) => m.status === 'active');
    let chargedCents = info.fee_cents;
    let action = 'enrolled';
    if (cur && cur.expires_on >= today) {
      const curInfo = tierInfo(cur.tier, today);
      if (info.rank <= curInfo.rank) {
        fail('INVALID_UPGRADE', `Cannot downgrade or re-enroll in same tier ${targetTier} while ${cur.tier} is active.`);
      }
      cur.status = 'upgraded';
      chargedCents = Math.max(0, info.fee_cents - cur.annual_fee_cents);
      action = 'upgraded';
    }
    const newMem = {
      membership_id: nextId(next.memberships, 'membership_id', 'mem'),
      tier: targetTier,
      status: 'active',
      annual_fee_cents: info.fee_cents,
      rate_schedule: today < '2026-01-01' ? '2025_archived' : '2026_current_app_rule',
      started_on: today,
      expires_on: addOneYearYmd(today),
      auto_renew: args.auto_renew !== undefined ? Boolean(args.auto_renew) : true,
      guest_allowance: info.guest_allowance,
      invoices: [
        {
          invoice_id: `inv-${today.replace(/-/g, '')}-${targetTier}`,
          billed_on: today,
          amount_cents: chargedCents,
          description: action === 'upgraded' ? `Prorated upgrade to ${targetTier} tier` : `Annual ${targetTier} membership enrollment`,
        },
      ],
      provenance: 'synthetic',
    };
    next.memberships.push(newMem);
    return {
      data: next,
      result: {
        membership_id: newMem.membership_id,
        action,
        tier: newMem.tier,
        charged_cents: chargedCents,
        guest_allowance: newMem.guest_allowance,
        operation_receipt: `rcpt-mem-${newMem.membership_id}`,
        membership: copy(newMem),
      },
    };
  }

  if (name === 'curatorfolio.membership.set_autorenew') {
    const cur = (next.memberships || []).find((m) => m.status === 'active');
    if (!cur || cur.expires_on < today) {
      fail('MEMBERSHIP_EXPIRED', 'No active membership found to update auto-renew settings.');
    }
    cur.auto_renew = Boolean(args.auto_renew);
    return {
      data: next,
      result: {
        membership_id: cur.membership_id,
        auto_renew: cur.auto_renew,
        operation_receipt: `rcpt-mem-ar-${cur.membership_id}`,
        membership: copy(cur),
      },
    };
  }

  if (name === 'curatorfolio.preview.reserve') {
    const curMem = getCurrentMembership(next, today);
    if (!curMem || curMem.derived_status !== 'active') {
      fail('MEMBERSHIP_EXPIRED', 'An active membership is required to reserve Member Preview slots.');
    }
    const guests = Number(args.guest_count || 0);
    if (guests < 0 || guests > curMem.guest_allowance) {
      fail('GUEST_QUOTA_EXCEEDED', `Active ${curMem.tier} tier allows up to ${curMem.guest_allowance} guest(s), requested ${guests}.`);
    }
    const exh = (next.exhibitions || []).find((e) => e.exhibition_id === args.exhibition_id);
    if (!exh) fail('NOT_FOUND', `Exhibition not found: ${args.exhibition_id}`);
    const slot = (exh.member_preview_slots || []).find((s) => s.slot_id === args.slot_id);
    if (!slot) fail('NOT_FOUND', `Preview slot ${args.slot_id} not found on exhibition ${args.exhibition_id}.`);
    if (slot.date < today) fail('SLOT_EXPIRED', `Preview slot ${slot.slot_id} is in the past.`);
    const partySize = 1 + guests;
    if (slot.remaining_spots < partySize) {
      fail('SLOT_FULL', `Only ${slot.remaining_spots} spots remain in preview slot ${slot.slot_id}; need ${partySize}.`);
    }
    const conflict = (next.preview_reservations || []).find(
      (p) => p.status === 'confirmed' && p.date === slot.date && p.start_time === slot.start_time
    );
    if (conflict) {
      fail('SLOT_CONFLICT', `Existing confirmed preview reservation ${conflict.reservation_id} overlaps ${slot.date} ${slot.start_time}.`);
    }
    slot.remaining_spots -= partySize;
    const resv = {
      reservation_id: nextId(next.preview_reservations, 'reservation_id', 'prv'),
      exhibition_id: exh.exhibition_id,
      slot_id: slot.slot_id,
      date: slot.date,
      start_time: slot.start_time,
      end_time: slot.end_time,
      guest_count: guests,
      status: 'confirmed',
      reserved_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.preview_reservations.push(resv);
    return {
      data: next,
      result: {
        reservation_id: resv.reservation_id,
        remaining_spots: slot.remaining_spots,
        operation_receipt: `rcpt-prv-${resv.reservation_id}`,
        reservation: enrichPreview(resv, exhMap, nowStr),
      },
    };
  }

  if (name === 'curatorfolio.preview.cancel') {
    const resv = (next.preview_reservations || []).find((p) => p.reservation_id === args.reservation_id);
    if (!resv) fail('NOT_FOUND', `Preview reservation not found: ${args.reservation_id}`);
    if (resv.status === 'cancelled' || resv.date < today) {
      fail('RESERVATION_FINALIZED', `Preview reservation ${resv.reservation_id} is already cancelled or past.`);
    }
    resv.status = 'cancelled';
    resv.updated_at = nowStr;
    const exh = (next.exhibitions || []).find((e) => e.exhibition_id === resv.exhibition_id);
    if (exh) {
      const slot = (exh.member_preview_slots || []).find((s) => s.slot_id === resv.slot_id);
      if (slot) slot.remaining_spots += 1 + resv.guest_count;
    }
    return {
      data: next,
      result: {
        reservation_id: resv.reservation_id,
        reservation_status: 'cancelled',
        operation_receipt: `rcpt-prv-cancel-${resv.reservation_id}`,
        reservation: enrichPreview(resv, exhMap, nowStr),
      },
    };
  }

  if (name === 'curatorfolio.itinerary.create') {
    const title = String(args.name || '').trim();
    if (!title) fail('invalid_input', 'Itinerary name is required.');
    const oids = [...new Set((args.object_ids || []).map(Number))];
    if (oids.length === 0) fail('invalid_input', 'At least one artwork object_id is required.');
    for (const oid of oids) {
      if (!artMap.has(oid)) fail('NOT_FOUND', `Artwork object_id ${oid} not found.`);
    }
    const it = {
      itinerary_id: nextId(next.itineraries, 'itinerary_id', 'itn'),
      name: title,
      venue: args.venue || 'fifth_avenue',
      status: args.status || 'saved',
      object_ids: oids,
      notes: String(args.notes || '').trim(),
      flagged_closures: [],
      created_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.itineraries.push(it);
    return {
      data: next,
      result: {
        itinerary_id: it.itinerary_id,
        operation_receipt: `rcpt-itn-${it.itinerary_id}`,
        itinerary: copy(it),
      },
    };
  }

  if (name === 'curatorfolio.itinerary.update') {
    const it = (next.itineraries || []).find((x) => x.itinerary_id === args.itinerary_id);
    if (!it) fail('NOT_FOUND', `Itinerary not found: ${args.itinerary_id}`);
    if (it.status === 'archived') fail('ITINERARY_ARCHIVED', `Itinerary ${it.itinerary_id} is archived and read-only.`);
    if (args.name !== undefined) it.name = String(args.name).trim() || it.name;
    if (args.venue !== undefined) it.venue = args.venue;
    if (args.status !== undefined) {
      if (args.status !== 'draft' && args.status !== 'saved') fail('invalid_input', 'Use itinerary.archive to archive an itinerary.');
      it.status = args.status;
    }
    if (args.object_ids !== undefined) {
      const oids = [...new Set(args.object_ids.map(Number))];
      if (oids.length === 0) fail('invalid_input', 'Itinerary must keep at least one object_id.');
      for (const oid of oids) {
        if (!artMap.has(oid)) fail('NOT_FOUND', `Artwork object_id ${oid} not found.`);
      }
      it.object_ids = oids;
      it.flagged_closures = (it.flagged_closures || []).filter((f) => oids.includes(f.object_id));
    }
    if (args.notes !== undefined) it.notes = String(args.notes).trim();
    it.updated_at = nowStr;
    return {
      data: next,
      result: {
        itinerary_id: it.itinerary_id,
        operation_receipt: `rcpt-itn-upd-${it.itinerary_id}`,
        itinerary: copy(it),
      },
    };
  }

  if (name === 'curatorfolio.itinerary.archive') {
    const it = (next.itineraries || []).find((x) => x.itinerary_id === args.itinerary_id);
    if (!it) fail('NOT_FOUND', `Itinerary not found: ${args.itinerary_id}`);
    if (it.status === 'archived') fail('ITINERARY_ARCHIVED', `Itinerary ${it.itinerary_id} is already archived.`);
    it.status = 'archived';
    it.updated_at = nowStr;
    return {
      data: next,
      result: {
        itinerary_id: it.itinerary_id,
        itinerary_status: 'archived',
        operation_receipt: `rcpt-itn-arch-${it.itinerary_id}`,
        itinerary: copy(it),
      },
    };
  }

  if (name === 'curatorfolio.itinerary.delete') {
    const idx = (next.itineraries || []).findIndex((x) => x.itinerary_id === args.itinerary_id);
    if (idx === -1) fail('NOT_FOUND', `Itinerary not found: ${args.itinerary_id}`);
    const [removed] = next.itineraries.splice(idx, 1);
    return {
      data: next,
      result: {
        itinerary_id: removed.itinerary_id,
        deleted: true,
        operation_receipt: `rcpt-itn-del-${removed.itinerary_id}`,
      },
    };
  }

  if (name === 'curatorfolio.study.request') {
    const visitDate = String(args.visit_date || '');
    if (!isValidCalendarYmd(visitDate)) {
      fail('invalid_input', `Invalid calendar date for visit_date: ${visitDate}. Please provide a real YYYY-MM-DD date.`);
    }
    const leadDays = daysBetweenYmd(today, visitDate);
    if (leadDays < 14) {
      fail('LEAD_TIME_TOO_SHORT', `Study Room requests require at least 14 calendar days advance notice (requested ${leadDays} days ahead).`);
    }
    const closedMsg = checkStudyRoomClosure(visitDate);
    if (closedMsg) fail('STUDY_ROOM_CLOSED', closedMsg);

    const oids = [...new Set((args.object_ids || []).map(Number))];
    if (oids.length < 1 || oids.length > 5) {
      fail('OBJECT_LIMIT_EXCEEDED', 'Study Room appointments support between 1 and 5 collection objects per request.');
    }
    for (const oid of oids) {
      const art = artMap.get(oid);
      if (!art) fail('NOT_FOUND', `Artwork object_id ${oid} not found.`);
      if (art.view_status === 'on_loan') {
        fail('OBJECT_ON_LOAN', `Artwork ${oid} (${art.title}) is currently on external loan and unavailable for Study Room viewing.`);
      }
      if (!isStudyRoomEligible(art, galleryMap)) {
        fail('OBJECT_NOT_ELIGIBLE', `Artwork ${oid} (${art.title}, ${art.department}, ${art.view_status}) is not eligible for the Drawings and Prints Study Room. Only off-view Drawings and Prints works on paper may be requested.`);
      }
    }
    const appt = {
      appointment_id: nextId(next.study_appointments, 'appointment_id', 'sty'),
      visit_date: visitDate,
      time_slot: args.time_slot || '14:00-15:30',
      object_ids: oids,
      research_purpose: String(args.research_purpose || '').trim(),
      status: 'requested',
      room_assignment: null,
      decision_note: '',
      submitted_at: nowStr,
      updated_at: nowStr,
      provenance: 'synthetic',
    };
    next.study_appointments.push(appt);
    return {
      data: next,
      result: {
        appointment_id: appt.appointment_id,
        operation_receipt: `rcpt-sty-${appt.appointment_id}`,
        appointment: enrichStudy(appt, artMap, today),
      },
    };
  }

  if (name === 'curatorfolio.study.cancel') {
    const appt = (next.study_appointments || []).find((a) => a.appointment_id === args.appointment_id);
    if (!appt) fail('NOT_FOUND', `Study Room appointment not found: ${args.appointment_id}`);
    const derived = deriveStudyStatus(appt, today);
    if (derived === 'completed' || appt.status === 'cancelled' || appt.status === 'declined') {
      fail('APPOINTMENT_FINALIZED', `Study Room appointment ${appt.appointment_id} is already ${derived} and cannot be cancelled.`);
    }
    appt.status = 'cancelled';
    appt.decision_note = args.reason ? `Cancelled by researcher: ${args.reason}` : 'Cancelled by researcher.';
    appt.updated_at = nowStr;
    return {
      data: next,
      result: {
        appointment_id: appt.appointment_id,
        appointment_status: 'cancelled',
        operation_receipt: `rcpt-sty-cancel-${appt.appointment_id}`,
        appointment: enrichStudy(appt, artMap, today),
      },
    };
  }

  fail('unknown_tool', `Unknown CuratorFolio tool: ${name}`);
}

module.exports = { handleTool };
