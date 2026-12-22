"use strict";
const D = require("./domain.cjs");
function availabilityCalendar(data, provider, now) {
  const first = D.ms(data.settings.availability_start);
  const end = Math.min(
    D.ms(data.settings.availability_end),
    first + 62 * D.DAY,
  );
  const days = {};
  for (let t = first; t < end; t += D.DAY) {
    const start = new Date(t).toISOString();
    days[start.slice(0, 10)] =
      t < D.ms(now)
        ? 0
        : D.available(
            data,
            provider,
            start,
            new Date(t + D.DAY).toISOString(),
            now,
          );
  }
  return days;
}
function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  if (name === "pawstay.overview")
    return {
      data,
      result: {
        virtual_now: now,
        account_id: data.account_id,
        settings: D.copy(data.settings),
        pets: D.copy(data.pets),
        providers: D.copy(data.providers),
        requests: data.requests.map((r) => ({
          ...D.copy(r),
          status:
            r.status === "offered" &&
            data.offers.some(
              (o) =>
                o.request_id === r.id &&
                o.status === "offered" &&
                D.ms(o.expires_at) <= D.ms(now),
            )
              ? "expired"
              : r.status,
        })),
        offers: data.offers.map((o) => ({
          ...D.copy(o),
          status:
            o.status === "offered" && D.ms(o.expires_at) <= D.ms(now)
              ? "expired"
              : o.status,
        })),
        bookings: data.bookings.map((b) => D.bookingView(data, b)),
        notices: D.copy(data.notices),
        charges: D.copy(data.charges),
      },
    };
  if (name === "pawstay.provider_search") {
    D.stayDates(data, args.start_at, args.end_at, now);
    const pets = args.pet_ids.map((id) => D.find(data, "pets", id));
    return {
      data,
      result: {
        virtual_now: now,
        providers: data.providers
          .filter((p) =>
            ["city", "area", "zip", "cancellation_days", "price_band"].every(
              (k) =>
                args[k] === undefined ||
                args[k] ===
                  (k === "city" ? (p.city ?? data.settings.city) : p[k]),
            ),
          )
          .map((p) => {
            const reasons = pets.flatMap((pet) =>
                D.compatibility(p, pet.instructions).map(
                  (r) => pet.name + ": " + r,
                ),
              ),
              places = D.available(data, p, args.start_at, args.end_at, now);
            return {
              ...D.copy(p),
              available_places: places,
              calendar: availabilityCalendar(data, p, now),
              compatible: !reasons.length && places >= pets.length,
              reasons: [
                ...reasons,
                ...(places < pets.length
                  ? ["Insufficient available places"]
                  : []),
              ],
              ...D.quote(p, pets.length, args.start_at, args.end_at),
            };
          }),
      },
    };
  }
  if (name === "pawstay.stay_get")
    return {
      data,
      result: {
        booking: D.bookingView(data, D.find(data, "bookings", args.id)),
        care_responses: data.care_responses.filter(
          (r) => r.booking_id === args.id,
        ),
        handovers: data.handovers.filter(
          (h) => h.from_booking_id === args.id || h.to_booking_id === args.id,
        ),
        activity: data.activity.filter((a) => a.entity_id === args.id),
        charges: data.charges.filter((c) => c.booking_id === args.id),
      },
    };
  if (name === "pawstay.activity_list") {
    if (args.from && args.to)
      D.check(
        D.ms(args.from) <= D.ms(args.to),
        "History range is reversed.",
        "invalid_interval",
      );
    return {
      data,
      result: {
        virtual_now: now,
        activity: D.copy(
          data.activity.filter(
            (a) =>
              D.ms(a.at) <= D.ms(now) &&
              (!args.from || D.ms(a.at) >= D.ms(args.from)) &&
              (!args.to || D.ms(a.at) <= D.ms(args.to)) &&
              (!args.source || a.source === args.source),
          ),
        ),
      },
    };
  }
  if (name === "pawstay.coverage")
    return {
      data,
      result: {
        coverage: D.coverage(
          data,
          args.pet_id,
          args.start_at,
          args.end_at,
          now,
        ),
      },
    };
  if (name === "pawstay.preview")
    return {
      data,
      result: { preview: D.preview(ctx, data, args.action, args.parameters) },
    };
  D.check(
    name === "pawstay.commit",
    "Unknown household operation.",
    "unknown_tool",
  );
  D.check(
    args.confirmed === true,
    "Explicit confirmation is required.",
    "confirmation_required",
  );
  const plan = D.preview(ctx, data, args.action, args.parameters);
  D.check(
    plan.preview_token === args.preview_token,
    "Preview changed or the virtual clock advanced. Preview again.",
    "stale_preview",
  );
  // Effective expiry is derived by reads. It is materialized only in this successful write/event.
  D.expire(data, now);
  const p = args.parameters,
    action = args.action,
    account_id = data.account_id;
  let id;
  const makeRevision = (booking_id, pet_id, instructions) => {
    const item = {
      id: D.next(data, "care"),
      account_id,
      created_at: now,
      booking_id,
      pet_id,
      number:
        Math.max(
          0,
          ...data.care_revisions
            .filter((r) => r.booking_id === booking_id && r.pet_id === pet_id)
            .map((r) => r.number),
        ) + 1,
      profile_fingerprint: D.hash(D.find(data, "pets", pet_id).instructions),
      instructions: D.copy(instructions),
    };
    data.care_revisions.push(item);
    return item;
  };
  const makeRequest = (
    kind,
    booking_id,
    provider_id,
    pet_ids,
    start_at,
    end_at,
    plans,
  ) => {
    const r = {
      id: D.next(data, "request"),
      account_id,
      created_at: now,
      booking_id,
      provider_id,
      kind,
      pet_ids: D.copy(pet_ids),
      start_at,
      end_at,
      plans: D.copy(plans),
      status: "requested",
      reason: "",
    };
    data.requests.push(r);
    return r;
  };
  if (action === "profile_update") {
    const pet = D.find(data, "pets", p.id);
    pet.instructions = D.copy(p.instructions);
    pet.updated_at = now;
    id = pet.id;
  } else if (action === "booking_request") {
    const booking_id = D.next(data, "stay"); // Reserve an identity via the request before the reservation exists.
    const plans = p.pet_ids.map((pet_id) => ({
      pet_id,
      care_revision_id: makeRevision(
        booking_id,
        pet_id,
        D.find(data, "pets", pet_id).instructions,
      ).id,
    }));
    id = makeRequest(
      "new",
      booking_id,
      p.provider_id,
      p.pet_ids,
      p.start_at,
      p.end_at,
      plans,
    ).id;
  } else if (action === "extension_request") {
    const b = D.find(data, "bookings", p.id);
    id = makeRequest(
      "extension",
      b.id,
      b.provider_id,
      b.pet_ids,
      b.end_at,
      p.end_at,
      b.accepted_plans,
    ).id;
  } else if (action === "confirm_offer") {
    const o = D.find(data, "offers", p.id),
      r = D.find(data, "requests", o.request_id);
    o.status = "confirmed";
    r.status = "confirmed";
    id = r.booking_id;
    if (r.kind === "new") {
      data.bookings.push({
        id,
        account_id,
        created_at: now,
        provider_id: o.provider_id,
        pet_ids: D.copy(r.pet_ids),
        start_at: o.start_at,
        end_at: o.end_at,
        accepted_plans: D.copy(o.plans),
        total_cents: o.price_cents,
        subtotal_cents: plan.subtotal_cents,
        cancellation_days: plan.cancellation_days,
        status: "confirmed",
        cancelled_at: null,
        affected_from: null,
        check_ins: [],
        check_outs: [],
      });
    } else {
      const b = D.find(data, "bookings", id);
      b.end_at = o.end_at;
      b.subtotal_cents =
        (b.subtotal_cents ?? b.total_cents) + plan.subtotal_cents;
      b.total_cents += o.price_cents;
      b.accepted_plans = D.copy(o.plans);
    }
    D.charge(
      data,
      now,
      id,
      r.kind === "new" ? "reservation" : "extension",
      o.price_cents,
      (r.kind === "new" ? "Boarding" : "Extension") +
        " · includes $" +
        (plan.booking_fee_cents / 100).toFixed(2) +
        " booking fee",
    );
  } else if (action === "decline_offer") {
    const o = D.find(data, "offers", p.id);
    o.status = "declined";
    D.find(data, "requests", o.request_id).status = "withdrawn";
    id = o.id;
  } else if (action === "withdraw_request") {
    const r = D.find(data, "requests", p.id);
    r.status = "withdrawn";
    for (const o of data.offers.filter(
      (o) => o.request_id === r.id && o.status === "offered",
    ))
      o.status = "withdrawn";
    id = r.id;
  } else if (action === "publish_care") {
    const revision = makeRevision(p.id, p.pet_id, p.instructions);
    id = p.id;
    D.notice(
      data,
      now,
      id,
      "care_pending",
      "New instructions " +
        revision.id +
        " require the booked provider’s exact acknowledgment.",
    );
  } else if (action === "cancel_booking") {
    const b = D.find(data, "bookings", p.id);
    b.status = "cancelled";
    b.cancelled_at = now;
    id = b.id;
    D.charge(
      data,
      now,
      id,
      "refund",
      -b.total_cents,
      "Released reservation charge",
    );
    if (plan.cost_cents)
      D.charge(
        data,
        now,
        id,
        "cancellation_fee",
        plan.cost_cents,
        "Late cancellation · half of first seven nights or fewer, plus booking fee",
      );
    for (const r of data.requests.filter(
      (r) => r.booking_id === id && ["requested", "offered"].includes(r.status),
    )) {
      r.status = "withdrawn";
      for (const o of data.offers.filter(
        (o) => o.request_id === r.id && o.status === "offered",
      ))
        o.status = "withdrawn";
    }
    D.notice(
      data,
      now,
      id,
      "coverage_changed",
      "Reservation cancelled; inspect the resulting coverage gaps.",
    );
  }
  D.activity(
    data,
    now,
    "household",
    action,
    id,
    plan.target + " — " + action.replaceAll("_", " "),
  );
  return {
    data,
    result: {
      id,
      receipt: {
        action,
        target: id,
        at: now,
        cost_cents: ["booking_request", "extension_request"].includes(action)
          ? 0
          : plan.cost_cents,
        quoted_cents: plan.cost_cents,
        ...(plan.subtotal_cents !== undefined
          ? {
              subtotal_cents: plan.subtotal_cents,
              booking_fee_cents: plan.booking_fee_cents,
              cancellation_days: plan.cancellation_days,
            }
          : {}),
        refund_cents: plan.refund_cents,
        currency: data.settings.currency,
        care_revisions: plan.care_revisions || [],
      },
    },
  };
}
module.exports = { handleTool };
