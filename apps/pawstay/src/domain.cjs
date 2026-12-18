"use strict";
const crypto = require("node:crypto");
const copy = (v) => structuredClone(v),
  ms = (v) => Date.parse(v),
  DAY = 86400000;
const fail = (code, message) => {
  throw Object.assign(new Error(message), { code });
};
const check = (condition, message, code = "invalid_state") => {
  if (!condition) fail(code, message);
};
const find = (d, key, id) => {
  const r = d[key].find((r) => r.id === id);
  check(r, `The ${key} record is unavailable.`, "not_found");
  if (r.account_id)
    check(
      r.account_id === d.account_id,
      "Record is outside this household.",
      "permission_denied",
    );
  return r;
};
const next = (d, prefix) => {
  let n = 1;
  const ids = new Set([
    ...records(d).map((r) => r.id),
    ...d.requests.map((r) => r.booking_id),
  ]);
  while (ids.has(prefix + "-" + n)) n++;
  return prefix + "-" + n;
};
const collections = [
  "pets",
  "providers",
  "usage",
  "care_revisions",
  "requests",
  "offers",
  "bookings",
  "care_responses",
  "handovers",
  "activity",
  "charges",
  "notices",
];
const records = (d) => collections.flatMap((k) => d[k] || []);
function activity(d, at, source, kind, entity_id, description) {
  d.activity.push({
    id: next(d, "activity"),
    sequence: d.activity.length + 1,
    at,
    source,
    kind,
    entity_id,
    description,
  });
}
function notice(d, at, entity_id, kind, message) {
  d.notices.push({ id: next(d, "notice"), at, entity_id, kind, message });
}
function charge(d, at, booking_id, kind, amount_cents, description) {
  d.charges.push({
    id: next(d, "charge"),
    at,
    booking_id,
    kind,
    amount_cents,
    description,
  });
}
function interval(start, end) {
  check(
    Number.isFinite(ms(start)) &&
      Number.isFinite(ms(end)) &&
      ms(start) < ms(end),
    "A service interval must end after it starts.",
    "invalid_interval",
  );
}
function stayDates(d, start, end, now) {
  interval(start, end);
  check(
    ms(start) >= ms(now),
    "A new stay cannot begin in the past.",
    "invalid_interval",
  );
  check(
    ms(start) >= ms(d.settings.availability_start) &&
      ms(end) <= ms(d.settings.availability_end),
    "Dates are outside the published availability window.",
    "unavailable",
  );
  for (const t of [start, end])
    check(
      new Date(t).toISOString().slice(11) === "12:00:00.000Z",
      "Boarding starts and ends at noon in Etc/UTC.",
      "invalid_interval",
    );
  check(
    (ms(end) - ms(start)) % DAY === 0,
    "Only complete overnight intervals are offered.",
    "invalid_interval",
  );
}
const overlap = (a, b) =>
  ms(a.start_at) < ms(b.end_at) && ms(b.start_at) < ms(a.end_at);
function compatibility(provider, instructions) {
  const c = provider.capabilities,
    reasons = [];
  if (instructions.exercise_minutes > c.exercise_minutes)
    reasons.push("Exercise requirement exceeds the provider capability");
  if (instructions.max_alone_hours < c.max_alone_hours)
    reasons.push("Provider leaves dogs alone longer than permitted");
  if (instructions.separation === "separate_room" && !c.separate_room)
    reasons.push("A separate room is required");
  if (
    instructions.separation === "no_other_dogs" &&
    (c.resident_dogs || c.other_guests)
  )
    reasons.push("Resident or other guest dogs are present");
  return reasons;
}
function plansCompatible(d, provider, plans) {
  return plans.flatMap((p) => {
    const r = find(d, "care_revisions", p.care_revision_id);
    return compatibility(provider, r.instructions).map((reason) => ({
      pet_id: p.pet_id,
      reason,
    }));
  });
}
function occupancy(d, provider_id, now, { exclude_offer } = {}) {
  const rows = d.usage
    .filter((u) => u.provider_id === provider_id)
    .map((u) => ({ ...u, places: u.places }));
  for (const b of d.bookings.filter((b) => b.provider_id === provider_id))
    for (const pet of b.pet_ids) {
      const entered = b.check_ins.find((x) => x.pet_id === pet),
        left = b.check_outs.find((x) => x.pet_id === pet);
      let end = b.end_at;
      if (b.status === "cancelled") continue;
      if (b.status === "provider_cancelled") end = b.affected_from;
      if (entered && !left && ms(now) >= ms(end)) end = "9999-12-31T00:00:00Z";
      if (left && ms(left.at) < ms(end)) end = left.at;
      if (ms(end) > ms(b.start_at))
        rows.push({ start_at: b.start_at, end_at: end, places: 1 });
    }
  for (const o of d.offers.filter(
    (o) =>
      o.provider_id === provider_id &&
      o.id !== exclude_offer &&
      o.status === "offered" &&
      ms(o.expires_at) > ms(now),
  )) {
    const r = find(d, "requests", o.request_id);
    rows.push({
      start_at: o.start_at,
      end_at: o.end_at,
      places: r.pet_ids.length,
    });
  }
  return rows;
}
function available(d, provider, start, end, now, options) {
  const range = { start_at: start, end_at: end },
    rows = occupancy(d, provider.id, now, options).filter((r) =>
      overlap(range, r),
    );
  const points = [
    ms(start),
    ...rows
      .map((r) => ms(r.start_at))
      .filter((t) => t > ms(start) && t < ms(end)),
  ];
  let peak = 0;
  for (const p of points)
    peak = Math.max(
      peak,
      rows
        .filter((r) => ms(r.start_at) <= p && ms(r.end_at) > p)
        .reduce((n, r) => n + r.places, 0),
    );
  return Math.max(0, provider.capabilities.capacity - peak);
}
function expire(d, now) {
  for (const o of d.offers.filter(
    (o) => o.status === "offered" && ms(o.expires_at) <= ms(now),
  )) {
    o.status = "expired";
    const r = find(d, "requests", o.request_id);
    if (r.status === "offered") r.status = "expired";
    notice(
      d,
      now,
      o.id,
      "offer_expired",
      "The offer expired; its inventory hold was released.",
    );
    activity(
      d,
      now,
      "system",
      "offer_expired",
      o.id,
      "Offer deadline passed without household confirmation.",
    );
  }
}
function latestRevision(d, b, pet_id) {
  return d.care_revisions
    .filter((r) => r.booking_id === b.id && r.pet_id === pet_id)
    .sort((a, b) => b.number - a.number)[0];
}
function careStatus(d, b) {
  const provider = find(d, "providers", b.provider_id);
  return b.pet_ids.map((pet_id) => {
    const proposed = latestRevision(d, b, pet_id),
      acceptedRef = b.accepted_plans.find((p) => p.pet_id === pet_id),
      accepted = acceptedRef
        ? find(d, "care_revisions", acceptedRef.care_revision_id)
        : null;
    const response = proposed
      ? d.care_responses
          .filter((r) => r.care_revision_id === proposed.id)
          .at(-1)
      : null;
    const profile = find(d, "pets", pet_id),
      profile_changed =
        proposed?.profile_fingerprint !== hash(profile.instructions),
      reasons = proposed
        ? compatibility(provider, proposed.instructions)
        : ["Missing instructions"];
    if (profile_changed && b.status === "confirmed")
      reasons.push(
        "Profile requirements changed after this care revision was proposed. Publish updated stay instructions for provider acknowledgment.",
      );
    return {
      pet_id,
      accepted: copy(accepted),
      proposed: copy(proposed),
      decision:
        response?.decision ||
        (accepted?.id === proposed?.id ? "accepted" : "pending"),
      unresolved:
        b.status === "confirmed" &&
        (!accepted || accepted.id !== proposed?.id || reasons.length > 0),
      reasons,
      profile_differs:
        JSON.stringify(profile.instructions) !==
        JSON.stringify(accepted?.instructions),
    };
  });
}
function coverage(d, pet_id, start_at, end_at, now) {
  find(d, "pets", pet_id);
  interval(start_at, end_at);
  const range = { start_at, end_at };
  const stays = d.bookings.filter((b) => b.pet_ids.includes(pet_id));
  const reserved = stays
    .filter((b) => !["cancelled", "completed"].includes(b.status))
    .map((b) => ({
      booking_id: b.id,
      provider_id: b.provider_id,
      start_at: b.start_at,
      end_at: b.status === "provider_cancelled" ? b.affected_from : b.end_at,
    }))
    .filter((b) => ms(b.start_at) < ms(b.end_at) && overlap(range, b));
  const actual = stays
    .flatMap((b) => {
      const a = b.check_ins.find((x) => x.pet_id === pet_id),
        z = b.check_outs.find((x) => x.pet_id === pet_id);
      return a
        ? [
            {
              booking_id: b.id,
              provider_id: b.provider_id,
              start_at: a.at,
              end_at: z?.at || now,
              open: !z,
              assertion: "provider event",
            },
          ]
        : [];
    })
    .filter((b) => ms(b.start_at) < ms(b.end_at) && overlap(range, b));
  const points = [
      ...new Set([
        ms(start_at),
        ms(end_at),
        ...reserved.flatMap((r) => [
          Math.max(ms(start_at), ms(r.start_at)),
          Math.min(ms(end_at), ms(r.end_at)),
        ]),
      ]),
    ].sort((a, b) => a - b),
    gaps = [],
    overlaps = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1],
      active = reserved.filter((r) => ms(r.start_at) <= a && ms(r.end_at) > a);
    const span = {
      start_at: new Date(a).toISOString(),
      end_at: new Date(b).toISOString(),
    };
    if (!active.length) gaps.push(span);
    if (active.length > 1)
      overlaps.push({ ...span, booking_ids: active.map((r) => r.booking_id) });
  }
  return {
    pet_id,
    start_at,
    end_at,
    reserved,
    actual,
    gaps,
    overlaps,
    handovers: d.handovers.filter(
      (h) =>
        h.pet_id === pet_id &&
        ms(h.at) >= ms(start_at) &&
        ms(h.at) < ms(end_at),
    ),
  };
}
function bookingView(d, b) {
  return {
    ...copy(b),
    provider_name: find(d, "providers", b.provider_id).name,
    care: careStatus(d, b),
    actual_service:
      b.check_ins.length > 0 ? "provider_recorded" : "not_recorded",
  };
}
const canonical = (v) =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(v[k])]),
        )
      : v;
const hash = (v) =>
  crypto
    .createHash("sha256")
    .update(JSON.stringify(canonical(v)))
    .digest("hex");
function bookingFee(subtotal) {
  return Math.min(5000, Math.round((subtotal * 11) / 100));
}

// Extensions share the original reservation's cap and rounding boundary.
function quote(provider, dogs, start, end, booking) {
  const subtotal =
    provider.nightly_cents * dogs * ((ms(end) - ms(start)) / DAY);
  const prior = booking?.subtotal_cents ?? booking?.total_cents ?? 0;
  const fee = bookingFee(prior + subtotal) - bookingFee(prior);
  return {
    subtotal_cents: subtotal,
    booking_fee_cents: fee,
    price_cents: subtotal + fee,
    cancellation_days:
      booking?.cancellation_days ?? provider.cancellation_days ?? 0,
  };
}
function cancellation(booking, now) {
  const days = booking.cancellation_days ?? 0;
  const deadline = ms(booking.start_at) - days * DAY;
  const late = ms(now) > deadline;
  const nights = (ms(booking.end_at) - ms(booking.start_at)) / DAY;
  const subtotal = booking.subtotal_cents ?? booking.total_cents;
  const fee = booking.total_cents - subtotal;
  const penalty = late
    ? Math.round((subtotal * Math.min(7, nights)) / (2 * nights))
    : 0;
  const retained = late ? fee + penalty : 0;
  return {
    cancellation_days: days,
    cancellation_deadline: new Date(deadline).toISOString(),
    late,
    subtotal_cents: subtotal,
    booking_fee_cents: fee,
    penalty_cents: penalty,
    cost_cents: retained,
    refund_cents: booking.total_cents - retained,
  };
}
function preview(ctx, d, action, p) {
  const now = ctx.virtual_now,
    plan = {
      action,
      parameters: copy(p),
      currency: d.settings.currency,
      cost_cents: 0,
      refund_cents: 0,
      warnings: [],
    };
  let b, r, o, provider;
  if (action === "profile_update") {
    const pet = find(d, "pets", p.id);
    plan.target = pet.name;
    plan.instructions = copy(p.instructions);
    plan.warnings.push(
      "Profile changes do not replace instructions accepted for an existing stay.",
    );
  } else if (action === "booking_request") {
    provider = find(d, "providers", p.provider_id);
    stayDates(d, p.start_at, p.end_at, now);
    check(
      p.pet_ids.length && new Set(p.pet_ids).size === p.pet_ids.length,
      "Select distinct household pets.",
      "invalid_arguments",
    );
    for (const id of p.pet_ids) {
      const pet = find(d, "pets", id),
        reasons = compatibility(provider, pet.instructions);
      check(
        !reasons.length,
        pet.name + ": " + reasons.join("; "),
        "incompatible_care",
      );
    }
    check(
      available(d, provider, p.start_at, p.end_at, now) >= p.pet_ids.length,
      "Provider does not have enough available places.",
      "capacity_unavailable",
    );
    plan.target = provider.name;
    plan.start_at = p.start_at;
    plan.end_at = p.end_at;
    Object.assign(
      plan,
      quote(provider, p.pet_ids.length, p.start_at, p.end_at),
    );
    plan.cost_cents = plan.price_cents;
    plan.warnings.push(
      "A request is not a reservation or a charge. Wait for a provider offer, then confirm it.",
    );
    for (const pet of p.pet_ids) {
      const c = coverage(d, pet, p.start_at, p.end_at, now);
      if (c.reserved.length)
        plan.warnings.push(
          "An existing reservation overlaps for " +
            find(d, "pets", pet).name +
            "; a new request will not cancel it.",
        );
    }
  } else if (action === "confirm_offer" || action === "decline_offer") {
    o = find(d, "offers", p.id);
    r = find(d, "requests", o.request_id);
    check(
      o.status === "offered" && ms(o.expires_at) > ms(now),
      "Offer is no longer effective.",
      "offer_expired",
    );
    check(r.status === "offered", "Request is not awaiting confirmation.");
    provider = find(d, "providers", o.provider_id);
    plan.target = provider.name;
    plan.start_at = o.start_at;
    plan.end_at = o.end_at;
    plan.care_revisions = copy(o.plans);
    plan.deadline = o.expires_at;
    if (action === "confirm_offer") {
      check(
        ms(o.start_at) >= ms(now),
        "The service interval has already started.",
        "offer_expired",
      );
      check(
        !plansCompatible(d, provider, o.plans).length,
        "Provider no longer supports the offered care revisions.",
        "incompatible_care",
      );
      for (const ref of o.plans) {
        const rev = find(d, "care_revisions", ref.care_revision_id);
        check(
          !compatibility(provider, find(d, "pets", ref.pet_id).instructions)
            .length,
          "Current pet requirements are incompatible.",
          "incompatible_care",
        );
        if (r.kind === "extension") {
          b = find(d, "bookings", r.booking_id);
          check(
            b.status === "confirmed" && b.end_at === o.start_at,
            "Original stay changed; request a new extension.",
            "stale_offer",
          );
          check(
            latestRevision(d, b, ref.pet_id).id === rev.id,
            "A newer care revision needs provider acknowledgment.",
            "stale_offer",
          );
        }
      }
      check(
        available(d, provider, o.start_at, o.end_at, now, {
          exclude_offer: o.id,
        }) >= r.pet_ids.length,
        "No longer enough places to confirm this offer.",
        "capacity_unavailable",
      );
      plan.cost_cents = o.price_cents;
      plan.subtotal_cents = o.subtotal_cents ?? o.price_cents;
      plan.booking_fee_cents = o.booking_fee_cents ?? 0;
      plan.cancellation_days = o.cancellation_days ?? 0;
    }
  } else if (action === "withdraw_request") {
    r = find(d, "requests", p.id);
    check(
      r.status === "requested" ||
        (r.status === "offered" &&
          d.offers.some(
            (o) =>
              o.request_id === r.id &&
              o.status === "offered" &&
              ms(o.expires_at) > ms(now),
          )),
      "Only an unanswered request or effective offer can be withdrawn.",
    );
    plan.target = r.id;
    plan.warnings.push("Existing reservations remain effective.");
  } else if (action === "publish_care") {
    b = find(d, "bookings", p.id);
    check(
      b.status === "confirmed",
      "Only an active reservation can receive revised instructions.",
    );
    check(
      b.pet_ids.includes(p.pet_id),
      "Pet does not belong to this reservation.",
      "not_found",
    );
    find(d, "pets", p.pet_id);
    plan.target = b.id;
    plan.pet_id = p.pet_id;
    plan.instructions = copy(p.instructions);
    plan.revision = latestRevision(d, b, p.pet_id).number + 1;
    plan.warnings.push(
      "Publication proposes a new revision. Previous accepted instructions remain until the provider accepts this exact revision.",
    );
    plan.warnings.push(
      ...compatibility(find(d, "providers", b.provider_id), p.instructions),
    );
  } else if (action === "extension_request") {
    b = find(d, "bookings", p.id);
    check(
      b.status === "confirmed" && !b.check_outs.length,
      "Only an active stay without checkout can be extended.",
    );
    stayDates(d, b.end_at, p.end_at, now);
    check(
      !careStatus(d, b).some((c) => c.unresolved),
      "Resolve care requirements before requesting an extension.",
      "unresolved_care",
    );
    provider = find(d, "providers", b.provider_id);
    check(
      available(d, provider, b.end_at, p.end_at, now) >= b.pet_ids.length,
      "No places are available for the extension.",
      "capacity_unavailable",
    );
    plan.target = b.id;
    plan.start_at = b.end_at;
    plan.end_at = p.end_at;
    Object.assign(
      plan,
      quote(provider, b.pet_ids.length, b.end_at, p.end_at, b),
    );
    plan.cost_cents = plan.price_cents;
    plan.warnings.push(
      "Pending or rejected extension leaves the original stay and its checkout date unchanged.",
    );
  } else if (action === "cancel_booking") {
    b = find(d, "bookings", p.id);
    check(
      b.status === "confirmed" &&
        ms(now) < ms(b.start_at) &&
        !b.check_ins.length,
      "Owner cancellation is allowed only before check-in and the service start.",
    );
    plan.target = b.id;
    plan.start_at = b.start_at;
    plan.end_at = b.end_at;
    Object.assign(plan, cancellation(b, now));
    plan.uncovered = b.pet_ids.map((id) => {
      const future = copy(d);
      find(future, "bookings", b.id).status = "cancelled";
      return coverage(future, id, b.start_at, b.end_at, now);
    });
    plan.warnings.push(
      "Cancellation releases this reservation. Review uncovered intervals and overlapping replacement costs.",
    );
  } else fail("unknown_action", "Unknown household action.");
  plan.preview_token = hash({ now, plan });
  return plan;
}
module.exports = {
  copy,
  ms,
  DAY,
  fail,
  check,
  find,
  next,
  records,
  collections,
  activity,
  notice,
  charge,
  interval,
  stayDates,
  overlap,
  compatibility,
  plansCompatible,
  available,
  expire,
  latestRevision,
  careStatus,
  coverage,
  bookingView,
  hash,
  bookingFee,
  quote,
  cancellation,
  preview,
};
