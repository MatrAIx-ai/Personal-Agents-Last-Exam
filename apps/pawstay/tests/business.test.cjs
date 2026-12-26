"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { fixture, request, offer, interval } = require("./harness.cjs"),
  D = require("../src/domain.cjs"),
  plugin = require("../plugin.cjs");
const code = (fn, c) => assert.throws(fn, (e) => e.code === c);
const feeding = (text) => ({
  ...require("../fixtures/minimal.json").pets[0].instructions,
  feeding: text,
});
test("all six snapshots validate, contain prior history only, and the full delivered dataset reaches both endpoints", () => {
  for (const file of fs.readdirSync(
    path.join(__dirname, "../fixtures/snapshots"),
  )) {
    const s = require("../fixtures/snapshots/" + file),
      f = fixture(s.data, s.virtual_now);
    assert.ok(
      f.data.activity.every(
        (a) => Date.parse(a.at) < Date.parse(s.virtual_now),
      ),
    );
  }
  const full = require("../fixtures/dataset.json");
  fixture(full, "2027-01-01T00:00:00Z");
  const r = require("../scripts/dataset.cjs").coverageReport(full);
  assert.equal(r.earliest, "2025-01-01");
  assert.equal(r.latest, "2026-12-31");
  assert.equal(r.monthly.length, 24);
  assert.ok(
    r.monthly.every(
      (m) =>
        m.by_source.provider > 0 &&
        m.by_source.household > 0 &&
        m.by_source.system > 0,
    ),
  );
  assert.equal(
    r.global_distinct_dates,
    new Set(full.activity.map((a) => a.at.slice(0, 10))).size,
  );
});
test("a request does not reserve, charge or cancel any existing stay; only a compatible effective offer can confirm", () => {
  const f = fixture(),
    before = f.data,
    id = request(f);
  assert.equal(f.data.bookings.length, before.bookings.length);
  assert.deepEqual(f.data.charges, before.charges);
  const o = offer(f, id);
  const r = f.act("confirm_offer", { id: o });
  assert.equal(f.data.bookings.find((b) => b.id === r.id).status, "confirmed");
  assert.equal(f.data.charges.length, before.charges.length + 1);
  assert.ok(f.data.bookings.find((b) => b.id === "stay-1"));
});
test("two unanswered requests reserve distinct stay and care identities", () => {
  const f = fixture();
  request(f);
  request(f, "provider-06", ["pet-02"]);
  assert.equal(
    new Set(f.data.requests.map((r) => r.booking_id)).size,
    f.data.requests.length,
  );
});
test("foreign pets, incompatible requirements, out-of-window dates and empty intervals fail atomically", () => {
  const f = fixture(),
    before = f.data;
  code(() => request(f, "provider-05", ["foreign-pet"]), "not_found");
  code(() => request(f, "provider-04", ["pet-02"]), "incompatible_care");
  code(
    () =>
      f.act("booking_request", {
        provider_id: "provider-02",
        pet_ids: ["pet-01"],
        start_at: interval.end_at,
        end_at: interval.start_at,
      }),
    "invalid_interval",
  );
  code(
    () =>
      f.act("booking_request", {
        provider_id: "provider-02",
        pet_ids: ["pet-01"],
        start_at: "2026-02-01T12:00:00Z",
        end_at: "2026-02-02T12:00:00Z",
      }),
    "unavailable",
  );
  assert.deepEqual(f.data, before);
});
test("last-slot holds prevent a second offer and withdrawing one releases capacity", () => {
  const f = fixture(),
    one = request(f),
    two = request(f, "provider-05", ["pet-02"]);
  offer(f, one);
  const before = f.data;
  code(
    () => offer(f, two, "provider-05", "unit-offer-2"),
    "capacity_unavailable",
  );
  assert.deepEqual(f.data, before);
  f.act("withdraw_request", { id: one });
  offer(f, two, "provider-05", "unit-offer-2");
  f.act("confirm_offer", { id: "unit-offer-2" });
  assert.equal(
    f
      .call("pawstay.provider_search", { ...interval, pet_ids: ["pet-01"] })
      .providers.find((p) => p.id === "provider-05").available_places,
    0,
  );
});
test("half-open adjacent reservations do not consume the same overnight slot", () => {
  const f = fixture(),
    r = request(f);
  offer(f, r);
  f.act("confirm_offer", { id: "unit-offer" });
  const result = f.call("pawstay.provider_search", {
    pet_ids: ["pet-02"],
    start_at: "2026-01-12T12:00:00Z",
    end_at: "2026-01-13T12:00:00Z",
  });
  assert.equal(
    result.providers.find((p) => p.id === "provider-05").available_places,
    1,
  );
});
test("clock expiry and all reads are pure; a later successful write materializes notices once", () => {
  const f = fixture(),
    r = request(f);
  offer(f, r);
  const before = f.data;
  f.ctx.virtual_now = "2026-01-02T00:00:00Z";
  const o = f.call("pawstay.overview");
  assert.equal(o.offers.find((x) => x.id === "unit-offer").status, "expired");
  f.call("pawstay.provider_search", { ...interval, pet_ids: ["pet-01"] });
  assert.deepEqual(f.data, before);
  code(() => f.act("confirm_offer", { id: "unit-offer" }), "offer_expired");
  assert.deepEqual(f.data, before);
  f.act("profile_update", {
    id: "pet-01",
    instructions: feeding("Breakfast and dinner, measured scoop."),
  });
  const n = f.data.notices.filter((n) => n.kind === "offer_expired").length;
  f.act("profile_update", {
    id: "pet-01",
    instructions: feeding("Measured food at 08:00 and 18:00."),
  });
  assert.equal(
    f.data.notices.filter((n) => n.kind === "offer_expired").length,
    n,
  );
});
test("profile edit never silently changes accepted stay care", () => {
  const f = fixture(),
    before = f.call("pawstay.stay_get", { id: "stay-1" }).booking.care[0];
  f.act("profile_update", {
    id: "pet-01",
    instructions: feeding("Three smaller meals."),
  });
  const after = f.call("pawstay.stay_get", { id: "stay-1" }).booking.care[0];
  assert.deepEqual(after.accepted, before.accepted);
  assert.equal(after.profile_differs, true);
  assert.equal(after.unresolved, true);
});
test("accepting an older care revision cannot accept a newer proposal or regress the last accepted revision", () => {
  const f = fixture();
  f.act("publish_care", {
    id: "stay-1",
    pet_id: "pet-01",
    instructions: feeding("Three small meals."),
  });
  const old = f.data.care_revisions.at(-1).id;
  f.act("publish_care", {
    id: "stay-1",
    pet_id: "pet-01",
    instructions: feeding("Four smaller meals."),
  });
  const latest = f.data.care_revisions.at(-1).id;
  f.event("pawstay.care_response", {
    provider_id: "provider-02",
    booking_id: "stay-1",
    pet_id: "pet-01",
    care_revision_id: old,
    decision: "accepted",
    reason: "",
  });
  let care = f.call("pawstay.stay_get", { id: "stay-1" }).booking.care[0];
  assert.equal(care.accepted.id, old);
  assert.equal(care.proposed.id, latest);
  assert.equal(care.unresolved, true);
  f.event("pawstay.care_response", {
    provider_id: "provider-02",
    booking_id: "stay-1",
    pet_id: "pet-01",
    care_revision_id: latest,
    decision: "accepted",
    reason: "",
  });
  care = f.call("pawstay.stay_get", { id: "stay-1" }).booking.care[0];
  assert.equal(care.unresolved, false);
});
test("rejected and pending extensions retain original dates; confirmed extension adds only its interval and cost", () => {
  const f = fixture(),
    before = f.data.bookings.find((b) => b.id === "stay-1"),
    r = f.act("extension_request", {
      id: "stay-1",
      end_at: "2026-01-08T12:00:00Z",
    });
  assert.deepEqual(
    f.data.bookings.find((b) => b.id === "stay-1"),
    before,
  );
  f.event("pawstay.provider_decision", {
    request_id: r.id,
    provider_id: "provider-02",
    decision: "rejected",
    reason: "No space.",
  });
  assert.deepEqual(
    f.data.bookings.find((b) => b.id === "stay-1"),
    before,
  );
  const second = f.act("extension_request", {
    id: "stay-1",
    end_at: "2026-01-08T12:00:00Z",
  });
  offer(f, second.id, "provider-02", "extension-offer");
  f.act("confirm_offer", { id: "extension-offer" });
  const after = f.data.bookings.find((b) => b.id === "stay-1");
  assert.equal(after.start_at, before.start_at);
  assert.equal(after.end_at, "2026-01-08T12:00:00Z");
  assert.equal(after.total_cents, before.total_cents + 13764);
});
test("capability change invalidates effective offer compatibility without a partial reservation or charge", () => {
  const f = fixture(),
    r = request(f);
  offer(f, r);
  const p = f.data.providers.find((p) => p.id === "provider-05");
  f.event("pawstay.provider_update", {
    provider_id: p.id,
    capabilities: { ...p.capabilities, max_alone_hours: 10 },
  });
  const before = f.data;
  code(() => f.act("confirm_offer", { id: "unit-offer" }), "incompatible_care");
  assert.deepEqual(f.data, before);
});
test("cancellation preview exposes fees and uncovered intervals; cancellation does not end in-progress service", () => {
  const f = fixture();
  const p = f.call("pawstay.preview", {
    action: "cancel_booking",
    parameters: { id: "stay-1" },
  }).preview;
  assert.equal(p.cost_cents, 11346);
  assert.equal(p.refund_cents, 9300);
  assert.ok(p.uncovered[0].gaps.length);
  f.act("cancel_booking", { id: "stay-1" });
  assert.equal(
    f.data.bookings.find((b) => b.id === "stay-1").status,
    "cancelled",
  );
  assert.equal(
    f.data.charges
      .filter((c) => c.booking_id === "stay-1")
      .reduce((n, c) => n + c.amount_cents, 0),
    11346,
  );
  const live = fixture();
  live.event(
    "pawstay.check_in",
    { provider_id: "provider-02", booking_id: "stay-1", pet_id: "pet-01" },
    "arrive",
    "2026-01-03T12:00:00Z",
  );
  code(() => live.act("cancel_booking", { id: "stay-1" }), "invalid_state");
});
test("provider events alone create actual service; invalid provider, premature checkout and agent injection fail", () => {
  const f = fixture(),
    before = f.data;
  assert.equal(
    f.call("pawstay.stay_get", { id: "stay-1" }).booking.actual_service,
    "not_recorded",
  );
  code(
    () =>
      f.event("pawstay.checkout", {
        provider_id: "provider-02",
        booking_id: "stay-1",
        pet_id: "pet-01",
      }),
    "invalid_event",
  );
  code(
    () =>
      f.event("pawstay.check_in", {
        provider_id: "provider-03",
        booking_id: "stay-1",
        pet_id: "pet-01",
      }),
    "permission_denied",
  );
  code(
    () =>
      plugin.applyEvent({ ...f.ctx, role: "agent" }, f.data, {
        at: f.ctx.virtual_now,
        operation: "pawstay.check_in",
        payload: {},
      }),
    "permission_denied",
  );
  assert.deepEqual(f.data, before);
  f.event(
    "pawstay.check_in",
    { provider_id: "provider-02", booking_id: "stay-1", pet_id: "pet-01" },
    "arrive",
    "2026-01-03T12:00:00Z",
  );
  f.event("pawstay.care_update", {
    provider_id: "provider-02",
    booking_id: "stay-1",
    pet_id: "pet-01",
    note: "Ate breakfast and settled after the walk.",
  });
  f.event(
    "pawstay.checkout",
    { provider_id: "provider-02", booking_id: "stay-1", pet_id: "pet-01" },
    "leave",
    "2026-01-06T12:00:00Z",
  );
  assert.equal(
    f.data.bookings.find((b) => b.id === "stay-1").status,
    "completed",
  );
});
test("adjacent bookings do not invent a handover; actual handover updates both stays atomically", () => {
  const f = fixture(),
    r = f.act("booking_request", {
      provider_id: "provider-06",
      pet_ids: ["pet-01"],
      start_at: "2026-01-06T12:00:00Z",
      end_at: "2026-01-08T12:00:00Z",
    });
  offer(f, r.id, "provider-06", "replacement-offer");
  const dest = f.act("confirm_offer", { id: "replacement-offer" }).id;
  assert.equal(f.data.handovers.length, 0);
  f.event(
    "pawstay.check_in",
    { provider_id: "provider-02", booking_id: "stay-1", pet_id: "pet-01" },
    "arrive",
    "2026-01-03T12:00:00Z",
  );
  const before = f.data;
  code(
    () =>
      f.event(
        "pawstay.handover",
        {
          pet_id: "pet-01",
          from_booking_id: "stay-1",
          to_booking_id: dest,
          from_provider_id: "provider-02",
          to_provider_id: "provider-04",
        },
        "bad-transfer",
        "2026-01-06T12:00:00Z",
      ),
    "invalid_event",
  );
  assert.deepEqual(f.data, before);
  f.event(
    "pawstay.handover",
    {
      pet_id: "pet-01",
      from_booking_id: "stay-1",
      to_booking_id: dest,
      from_provider_id: "provider-02",
      to_provider_id: "provider-06",
    },
    "transfer",
    "2026-01-06T12:00:00Z",
  );
  assert.equal(f.data.handovers.length, 1);
  assert.equal(
    f.data.bookings.find((b) => b.id === "stay-1").check_outs.length,
    1,
  );
  assert.equal(f.data.bookings.find((b) => b.id === dest).check_ins.length, 1);
});
test("provider cancellation exposes a future gap and cannot impersonate departure", () => {
  const f = fixture();
  f.event("pawstay.provider_cancel", {
    provider_id: "provider-02",
    booking_id: "stay-1",
    affected_from: "2026-01-04T12:00:00Z",
    reason: "Unavailable after January 4.",
  });
  const b = f.data.bookings.find((b) => b.id === "stay-1");
  assert.equal(b.check_outs.length, 0);
  const c = f.call("pawstay.coverage", {
    pet_id: "pet-01",
    start_at: b.start_at,
    end_at: b.end_at,
  }).coverage;
  assert.equal(c.gaps[0].start_at, "2026-01-04T12:00:00.000Z");
  assert.equal(c.actual.length, 0);
});
test("preview token changes with action, targets and clock; abandoned preview has no effect", () => {
  const f = fixture(),
    before = f.data,
    p = f.call("pawstay.preview", {
      action: "cancel_booking",
      parameters: { id: "stay-1" },
    }).preview;
  assert.deepEqual(f.data, before);
  f.ctx.virtual_now = "2026-01-01T00:01:00Z";
  code(
    () =>
      f.call("pawstay.commit", {
        action: "cancel_booking",
        parameters: { id: "stay-1" },
        preview_token: p.preview_token,
        confirmed: true,
      }),
    "stale_preview",
  );
  assert.deepEqual(f.data, before);
});
test("initial accepted instructions cannot later be rejected as a pending care proposal", () => {
  const f = fixture(),
    b = f.data.bookings.find((b) => b.id === "stay-1"),
    before = f.data;
  code(
    () =>
      f.event("pawstay.care_response", {
        provider_id: b.provider_id,
        booking_id: b.id,
        pet_id: "pet-01",
        care_revision_id: b.accepted_plans[0].care_revision_id,
        decision: "rejected",
        reason: "Invalid retrospective response.",
      }),
    "invalid_event",
  );
  assert.deepEqual(f.data, before);
});
test("unrecorded departure blocks post-end capacity until provider checkout", () => {
  const f = fixture(),
    r = request(f);
  offer(f, r);
  const stay = f.act("confirm_offer", { id: "unit-offer" }).id;
  f.event(
    "pawstay.check_in",
    { provider_id: "provider-05", booking_id: stay, pet_id: "pet-01" },
    "overstay-arrival",
    "2026-01-10T12:00:00Z",
  );
  f.ctx.virtual_now = "2026-01-12T12:00:00Z";
  const query = {
    pet_ids: ["pet-02"],
    start_at: "2026-01-12T12:00:00Z",
    end_at: "2026-01-13T12:00:00Z",
  };
  assert.equal(
    f
      .call("pawstay.provider_search", query)
      .providers.find((p) => p.id === "provider-05").available_places,
    0,
  );
  f.event(
    "pawstay.checkout",
    { provider_id: "provider-05", booking_id: stay, pet_id: "pet-01" },
    "overstay-departure",
  );
  assert.equal(
    f
      .call("pawstay.provider_search", query)
      .providers.find((p) => p.id === "provider-05").available_places,
    1,
  );
});
test("seed validation rejects future history, foreign accounts and cross-pet care references", () => {
  const data = require("../fixtures/minimal.json"),
    ctx = fixture().ctx;
  for (const mutate of [
    (d) => (d.activity[0].at = "2027-01-01T00:00:00Z"),
    (d) => (d.pets[0].account_id = "foreign"),
    (d) =>
      (d.bookings.find((b) => b.id === "stay-1").accepted_plans[0].pet_id =
        "pet-02"),
  ]) {
    const d = D.copy(data);
    mutate(d);
    code(() => plugin.validateSeed(ctx, d), "invalid_seed");
  }
});
test("search, preview, offer and receipt agree on the booking fee", () => {
  const f = fixture();
  const quote = f
    .call("pawstay.provider_search", { ...interval, pet_ids: ["pet-01"] })
    .providers.find((p) => p.id === "provider-05");
  assert.equal(quote.subtotal_cents, 13600);
  assert.equal(quote.booking_fee_cents, 1496);
  assert.equal(quote.price_cents, 15096);
  const id = offer(f, request(f));
  const plan = f.call("pawstay.preview", {
    action: "confirm_offer",
    parameters: { id },
  }).preview;
  assert.equal(plan.cost_cents, quote.price_cents);
  const receipt = f.act("confirm_offer", { id }).receipt;
  assert.equal(receipt.booking_fee_cents, 1496);
  assert.equal(receipt.cost_cents, 15096);
  assert.equal(f.data.charges.at(-1).amount_cents, 15096);
});
test("the $50 cap covers all dogs and incremental extensions", () => {
  const p = { nightly_cents: 12000, cancellation_days: 7 };
  const prior = D.quote(p, 2, interval.start_at, interval.end_at);
  assert.equal(prior.booking_fee_cents, 5000);
  assert.equal(
    D.quote(p, 2, interval.start_at, interval.end_at, prior).booking_fee_cents,
    0,
  );
  assert.equal(
    D.quote(p, 2, interval.start_at, interval.end_at, { subtotal_cents: 42000 })
      .booking_fee_cents,
    380,
  );
  assert.equal(D.bookingFee(105), 12);
});
test("sitter cancellation cutoffs include noon and limit penalties to seven nights", () => {
  for (const days of [0, 1, 3, 7]) {
    const stay = {
      cancellation_days: days,
      start_at: "2027-01-12T12:00:00Z",
      end_at: "2027-01-22T12:00:00Z",
      total_cents: 55000,
      subtotal_cents: 50000,
    };
    const deadline = Date.parse(stay.start_at) - days * D.DAY;
    assert.equal(
      D.cancellation(stay, new Date(deadline).toISOString()).refund_cents,
      55000,
    );
    if (days)
      assert.equal(
        D.cancellation(stay, new Date(deadline + 1).toISOString()).refund_cents,
        32500,
      );
  }
});
test("provider cancellation returns the entire booking fee and unused nights", () => {
  const f = fixture();
  f.event("pawstay.provider_cancel", {
    provider_id: "provider-02",
    booking_id: "stay-1",
    affected_from: "2026-01-04T12:00:00Z",
    reason: "Home unavailable.",
  });
  assert.equal(f.data.charges.at(-1).amount_cents, -14446);
});
test("Five samples per directory filter value in each simulated city", () => {
  const full = require("../fixtures/dataset.json"),
    report = require("../scripts/directory.cjs").distribution(full);
  assert.equal(Object.keys(report.cities).length, 3);
  for (const c of Object.values(report.cities)) {
    assert.equal(c.total, 20);
    for (const group of Object.values(c.counts))
      assert.ok(Object.values(group).every((n) => n >= 5));
    assert.deepEqual(Object.keys(c.counts.cancellation_days), [
      "0",
      "1",
      "3",
      "7",
    ]);
  }
  assert.equal(new Set(full.providers.map((p) => p.sitter)).size, 60);
  assert.ok(
    full.providers.every(
      (p) =>
        /^\d{5}$/.test(p.zip) &&
        p.rating <= 5 &&
        p.review_count > p.repeat_clients,
    ),
  );
});
test("Search intersects city, area, ZIP, nightly band and same-day policy", () => {
  const f = fixture(
    require("../fixtures/dataset.json"),
    "2027-01-01T00:00:00Z",
  );
  const search = (q) =>
    f.call("pawstay.provider_search", {
      pet_ids: ["pet-01"],
      start_at: "2027-01-10T12:00:00Z",
      end_at: "2027-01-12T12:00:00Z",
      ...q,
    }).providers;
  assert.equal(
    search({ city: "Juniper Falls", cancellation_days: 0 }).length,
    5,
  );
  const q = { city: "Maple Sound", area: "Old Wharf", zip: "00012" };
  const a = search(q);
  assert.equal(a.length, 5);
  assert.deepEqual(
    search({ ...q, price_band: "Under $50" }),
    a.filter((p) => p.nightly_cents < 5000),
  );
  assert.equal(search({ ...q, zip: "00001" }).length, 0);
});
