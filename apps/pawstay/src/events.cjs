"use strict";
const D = require("./domain.cjs");
function applyEvent(ctx, data, event) {
  const p = event.payload,
    at = event.at;
  D.check(
    ctx.role === "infra",
    "Provider events require Infra.",
    "permission_denied",
  );
  D.expire(data, at);
  let target = p.booking_id || p.request_id || p.provider_id;
  const booking = () => {
    const b = D.find(data, "bookings", p.booking_id);
    D.check(
      b.provider_id === p.provider_id,
      "Event provider does not own this reservation.",
      "permission_denied",
    );
    return b;
  };
  const petIn = (b, pet_id) =>
    D.check(
      b.pet_ids.includes(pet_id),
      "Pet does not belong to the reservation.",
      "invalid_event",
    );
  const enter = (b, pet_id) => {
    petIn(b, pet_id);
    D.check(
      b.status === "confirmed" &&
        D.ms(at) >= D.ms(b.start_at) &&
        D.ms(at) < D.ms(b.end_at),
      "Check-in must fall inside an active arrival interval.",
      "invalid_event",
    );
    D.check(
      !b.check_ins.some((x) => x.pet_id === pet_id),
      "Pet already checked in.",
      "invalid_event",
    );
    D.check(
      !data.bookings.some(
        (other) =>
          other.id !== b.id &&
          other.check_ins.some((x) => x.pet_id === pet_id) &&
          !other.check_outs.some((x) => x.pet_id === pet_id),
      ),
      "Pet is still checked in with another provider; supply an actual handover.",
      "invalid_event",
    );
    b.check_ins.push({ pet_id, at, event_id: event.event_id });
  };
  const leave = (b, pet_id) => {
    petIn(b, pet_id);
    const input = b.check_ins.find((x) => x.pet_id === pet_id);
    D.check(
      input &&
        D.ms(at) >= D.ms(input.at) &&
        !b.check_outs.some((x) => x.pet_id === pet_id),
      "Checkout requires a prior arrival without a previous departure.",
      "invalid_event",
    );
    b.check_outs.push({ pet_id, at, event_id: event.event_id });
    if (b.check_outs.length === b.pet_ids.length && b.status === "confirmed")
      b.status = "completed";
  };
  if (event.operation === "pawstay.provider_decision") {
    const r = D.find(data, "requests", p.request_id);
    D.check(
      r.provider_id === p.provider_id,
      "Wrong provider for request.",
      "permission_denied",
    );
    D.check(
      r.status === "requested",
      "Only an unanswered request may receive a decision.",
      "invalid_event",
    );
    if (p.decision === "rejected") {
      r.status = "rejected";
      r.reason = p.reason;
    } else {
      D.check(
        p.offer_id && p.expires_at,
        "Offered decision requires offer_id and expires_at.",
        "invalid_event",
      );
      D.check(
        !D.records(data).some((o) => o.id === p.offer_id),
        "Offer identity already exists.",
        "invalid_event",
      );
      const provider = D.find(data, "providers", p.provider_id);
      D.stayDates(data, r.start_at, r.end_at, at);
      D.check(
        D.ms(p.expires_at) > D.ms(at) &&
          D.ms(p.expires_at) <= D.ms(at) + data.settings.hold_minutes * 60000 &&
          D.ms(p.expires_at) <= D.ms(r.start_at),
        "Offer deadline must fall within the hold limit and before arrival.",
        "invalid_event",
      );
      D.check(
        !D.plansCompatible(data, provider, r.plans).length,
        "Provider cannot accept these instructions.",
        "incompatible_care",
      );
      D.check(
        D.available(data, provider, r.start_at, r.end_at, at) >=
          r.pet_ids.length,
        "Offer cannot hold more places than are available.",
        "capacity_unavailable",
      );
      if (r.kind === "extension") {
        const b = D.find(data, "bookings", r.booking_id);
        D.check(
          b.status === "confirmed" &&
            b.end_at === r.start_at &&
            !D.careStatus(data, b).some((c) => c.unresolved),
          "Extension requires the unchanged active stay and accepted care.",
          "invalid_event",
        );
      }
      data.offers.push({
        id: p.offer_id,
        account_id: data.account_id,
        created_at: at,
        request_id: r.id,
        provider_id: p.provider_id,
        plans: D.copy(r.plans),
        start_at: r.start_at,
        end_at: r.end_at,
        ...D.quote(
          provider,
          r.pet_ids.length,
          r.start_at,
          r.end_at,
          r.kind === "extension"
            ? D.find(data, "bookings", r.booking_id)
            : null,
        ),
        expires_at: p.expires_at,
        status: "offered",
      });
      r.status = "offered";
    }
  } else if (event.operation === "pawstay.care_response") {
    const b = booking();
    petIn(b, p.pet_id);
    D.check(
      b.status === "confirmed",
      "Care response needs an active stay.",
      "invalid_event",
    );
    const r = D.find(data, "care_revisions", p.care_revision_id);
    D.check(
      r.booking_id === b.id && r.pet_id === p.pet_id,
      "Care revision belongs to another booking or dog.",
      "invalid_event",
    );
    D.check(
      !data.care_responses.some((x) => x.care_revision_id === r.id),
      "Revision already received a decision.",
      "invalid_event",
    );
    D.check(
      r.number > 1,
      "Initial instructions were already accepted by the confirmed offer; respond to a published revision.",
      "invalid_event",
    );
    if (p.decision === "accepted") {
      D.check(
        !D.compatibility(
          D.find(data, "providers", p.provider_id),
          r.instructions,
        ).length,
        "Provider cannot accept this revision.",
        "incompatible_care",
      );
      const ref = b.accepted_plans.find((x) => x.pet_id === p.pet_id),
        old = D.find(data, "care_revisions", ref.care_revision_id);
      if (r.number > old.number) ref.care_revision_id = r.id;
    }
    data.care_responses.push({
      id: D.next(data, "response"),
      booking_id: b.id,
      provider_id: p.provider_id,
      pet_id: p.pet_id,
      care_revision_id: r.id,
      decision: p.decision,
      at,
      reason: p.reason,
    });
  } else if (event.operation === "pawstay.provider_cancel") {
    const b = booking();
    D.check(
      b.status === "confirmed" &&
        D.ms(p.affected_from) >= D.ms(at) &&
        D.ms(p.affected_from) >= D.ms(b.start_at) &&
        D.ms(p.affected_from) < D.ms(b.end_at),
      "Cancellation must identify an unserved interval of an active reservation.",
      "invalid_event",
    );
    b.status = "provider_cancelled";
    b.cancelled_at = at;
    b.affected_from = p.affected_from;
    const nights = (D.ms(b.end_at) - D.ms(b.start_at)) / D.DAY,
      unserved = (D.ms(b.end_at) - D.ms(p.affected_from)) / D.DAY,
      subtotal = b.subtotal_cents ?? b.total_cents,
      refund =
        b.total_cents - subtotal + Math.floor((subtotal * unserved) / nights);
    D.charge(
      data,
      at,
      b.id,
      "refund",
      -refund,
      "Provider cancellation · unserved care and booking fee refunded",
    );
    for (const r of data.requests.filter(
      (r) =>
        r.booking_id === b.id && ["requested", "offered"].includes(r.status),
    )) {
      r.status = "withdrawn";
      for (const o of data.offers.filter(
        (o) => o.request_id === r.id && o.status === "offered",
      ))
        o.status = "withdrawn";
    }
  } else if (event.operation === "pawstay.provider_update") {
    const provider = D.find(data, "providers", p.provider_id);
    provider.capabilities = D.copy(p.capabilities);
    provider.updated_at = at;
    if (p.usage) {
      D.check(
        p.usage.every((u) => u.provider_id === provider.id),
        "Aggregate inventory belongs to another provider.",
        "invalid_event",
      );
      data.usage = data.usage
        .filter((u) => u.provider_id !== provider.id)
        .concat(D.copy(p.usage));
    }
  } else if (event.operation === "pawstay.check_in") enter(booking(), p.pet_id);
  else if (event.operation === "pawstay.checkout") leave(booking(), p.pet_id);
  else if (event.operation === "pawstay.care_update") {
    const b = booking();
    petIn(b, p.pet_id);
    D.check(
      b.check_ins.some((x) => x.pet_id === p.pet_id) &&
        !b.check_outs.some((x) => x.pet_id === p.pet_id),
      "Care notes require actual check-in without checkout.",
      "invalid_event",
    );
  } else if (event.operation === "pawstay.handover") {
    const from = D.find(data, "bookings", p.from_booking_id),
      to = D.find(data, "bookings", p.to_booking_id);
    D.check(
      from.id !== to.id &&
        from.provider_id === p.from_provider_id &&
        to.provider_id === p.to_provider_id &&
        from.provider_id !== to.provider_id,
      "Handover must name the actual source and destination providers.",
      "invalid_event",
    );
    leave(from, p.pet_id);
    enter(to, p.pet_id);
    target = to.id;
    data.handovers.push({
      id: event.event_id,
      pet_id: p.pet_id,
      from_booking_id: from.id,
      to_booking_id: to.id,
      at,
    });
  } else D.fail("invalid_event", "Undeclared provider event.");
  const description =
    p.note ||
    p.reason ||
    event.operation.replace("pawstay.", "").replaceAll("_", " ");
  D.activity(data, at, "provider", event.operation, target, description);
  D.notice(data, at, target, event.operation, description);
  return data;
}
module.exports = { applyEvent };
