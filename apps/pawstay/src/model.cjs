"use strict";
const D = require("./domain.cjs");
function validateSeed(ctx, d) {
  const invalid = (ok, message) => D.check(ok, message, "invalid_seed"),
    past = (at) =>
      invalid(
        Number.isFinite(D.ms(at)) && D.ms(at) <= D.ms(ctx.virtual_now),
        "Historical records must not exceed the seed/current time.",
      );
  invalid(
    ctx.binding.people.some((p) => p.person_id === d.owner_person_id) &&
      ctx.binding.accounts.some(
        (a) =>
          a.app_id === "pawstay" &&
          a.account_id === d.account_id &&
          a.owner_person_id === d.owner_person_id,
      ),
    "Account and owner must exist in the trusted binding.",
  );
  const records = D.records(d);
  invalid(
    records.every((r) => r.id) &&
      new Set(records.map((r) => r.id)).size === records.length,
    "Business record identities must be globally unique.",
  );
  for (const r of records) {
    if (r.account_id)
      invalid(r.account_id === d.account_id, "Foreign-account record.");
    if (r.created_at) past(r.created_at);
    if (r.updated_at) past(r.updated_at);
  }
  invalid(
    d.settings.timezone === "Etc/UTC",
    "Use the documented city/counting timezone.",
  );
  D.interval(d.settings.availability_start, d.settings.availability_end);
  const pets = new Set(d.pets.map((x) => x.id)),
    providers = new Set(d.providers.map((x) => x.id)),
    bookings = new Map(d.bookings.map((x) => [x.id, x])),
    revisions = new Map(d.care_revisions.map((x) => [x.id, x]));
  const validPlans = (plans, pet_ids, bid) => {
    invalid(
      plans.length === pet_ids.length &&
        new Set(plans.map((x) => x.pet_id)).size === pet_ids.length,
      "Care plans must name each booked pet exactly once.",
    );
    for (const p of plans) {
      const r = revisions.get(p.care_revision_id);
      invalid(
        pet_ids.includes(p.pet_id) &&
          r &&
          r.pet_id === p.pet_id &&
          r.booking_id === bid,
        "Care-plan reference belongs to another pet or stay.",
      );
    }
  };
  const identities = new Set([
      ...bookings.keys(),
      ...d.requests.map((r) => r.booking_id),
    ]),
    numbers = new Set();
  for (const r of d.care_revisions) {
    invalid(
      pets.has(r.pet_id) && identities.has(r.booking_id),
      "Dangling care revision.",
    );
    const key = r.booking_id + ":" + r.pet_id + ":" + r.number;
    invalid(!numbers.has(key), "Duplicate care revision number.");
    numbers.add(key);
  }
  for (const r of d.requests) {
    invalid(
      providers.has(r.provider_id) && r.pet_ids.every((p) => pets.has(p)),
      "Request provider/pet does not exist.",
    );
    D.interval(r.start_at, r.end_at);
    validPlans(r.plans, r.pet_ids, r.booking_id);
    if (r.kind === "extension")
      invalid(bookings.has(r.booking_id), "Extension stay does not exist.");
  }
  for (const o of d.offers) {
    if (o.subtotal_cents !== undefined || o.booking_fee_cents !== undefined)
      invalid(
        o.price_cents === o.subtotal_cents + o.booking_fee_cents &&
          // A marginal fee may round one cent above the standalone fee.
          o.booking_fee_cents <=
            Math.min(5000, D.bookingFee(o.subtotal_cents) + 1),
        "Inconsistent offer price.",
      );
    const r = d.requests.find((r) => r.id === o.request_id);
    invalid(
      r &&
        o.provider_id === r.provider_id &&
        o.start_at === r.start_at &&
        o.end_at === r.end_at &&
        JSON.stringify(o.plans) === JSON.stringify(r.plans),
      "Offer differs from its requested interval or care revisions.",
    );
    invalid(
      D.ms(o.expires_at) > D.ms(o.created_at) &&
        D.ms(o.expires_at) <= D.ms(o.start_at),
      "Offer deadline is invalid.",
    );
    validPlans(o.plans, r.pet_ids, r.booking_id);
  }
  for (const b of d.bookings) {
    if (b.subtotal_cents !== undefined)
      invalid(
        b.total_cents >= b.subtotal_cents &&
          b.total_cents - b.subtotal_cents <= D.bookingFee(b.subtotal_cents),
        "Inconsistent reservation price.",
      );
    invalid(
      providers.has(b.provider_id) && b.pet_ids.every((p) => pets.has(p)),
      "Stay provider/pet does not exist.",
    );
    D.interval(b.start_at, b.end_at);
    validPlans(b.accepted_plans, b.pet_ids, b.id);
    for (const key of ["check_ins", "check_outs"]) {
      invalid(
        new Set(b[key].map((x) => x.pet_id)).size === b[key].length,
        "Duplicate arrival/departure.",
      );
      for (const v of b[key]) {
        invalid(
          b.pet_ids.includes(v.pet_id),
          "Arrival/departure pet mismatch.",
        );
        past(v.at);
      }
    }
    for (const out of b.check_outs) {
      const input = b.check_ins.find((v) => v.pet_id === out.pet_id);
      invalid(
        input && D.ms(out.at) >= D.ms(input.at),
        "Departure precedes arrival.",
      );
    }
    for (const input of b.check_ins)
      invalid(
        D.ms(input.at) >= D.ms(b.start_at) && D.ms(input.at) < D.ms(b.end_at),
        "Arrival lies outside the booked interval.",
      );
    if (b.cancelled_at) past(b.cancelled_at);
    if (b.status === "cancelled")
      invalid(
        !b.check_ins.length &&
          b.cancelled_at &&
          D.ms(b.cancelled_at) < D.ms(b.start_at),
        "Invalid owner cancellation.",
      );
    if (b.status === "provider_cancelled")
      invalid(
        b.affected_from &&
          b.cancelled_at &&
          D.ms(b.affected_from) >= D.ms(b.cancelled_at) &&
          D.ms(b.affected_from) >= D.ms(b.start_at) &&
          D.ms(b.affected_from) < D.ms(b.end_at),
        "Invalid provider cancellation interval.",
      );
    if (b.status === "completed")
      invalid(
        b.check_outs.length === b.pet_ids.length,
        "Completion requires departure of all pets.",
      );
  }
  for (const u of d.usage) {
    invalid(
      providers.has(u.provider_id),
      "Aggregate capacity references a missing provider.",
    );
    D.interval(u.start_at, u.end_at);
  }
  for (const key of [
    "care_responses",
    "handovers",
    "activity",
    "charges",
    "notices",
  ])
    for (const row of d[key]) past(row.at);
  invalid(
    d.activity.every((a, i) => a.sequence === i + 1),
    "Activity sequence must preserve same-time operation ordering.",
  );
  for (const c of d.charges)
    invalid(bookings.has(c.booking_id), "Charge references a missing stay.");
  for (const r of d.care_responses) {
    const b = bookings.get(r.booking_id),
      care = revisions.get(r.care_revision_id);
    invalid(
      b &&
        care &&
        b.provider_id === r.provider_id &&
        care.booking_id === b.id &&
        care.pet_id === r.pet_id,
      "Care response has foreign references.",
    );
  }
  for (const h of d.handovers) {
    const from = bookings.get(h.from_booking_id),
      to = bookings.get(h.to_booking_id);
    invalid(
      from &&
        to &&
        from.provider_id !== to.provider_id &&
        from.pet_ids.includes(h.pet_id) &&
        to.pet_ids.includes(h.pet_id) &&
        from.check_outs.some((x) => x.pet_id === h.pet_id && x.at === h.at) &&
        to.check_ins.some((x) => x.pet_id === h.pet_id && x.at === h.at),
      "Handover must match both providers’ actual service records.",
    );
  }
}
module.exports = {
  validateSeed,
  records: D.records,
  objects: (d) => D.records(d).map((r) => r.id),
  references: () => [],
};
