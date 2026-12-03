"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const root = path.resolve(__dirname, ".."),
  D = require("../src/domain.cjs"),
  { handleTool } = require("../src/operations.cjs"),
  { applyEvent } = require("../src/events.cjs");
const iso = (y, m, day, h = 12) =>
    new Date(Date.UTC(y, m, day, h)).toISOString(),
  copy = D.copy;
const instructions = (
  feeding = "Two measured meals at 08:00 and 18:00.",
  separation = "none",
) => ({ feeding, exercise_minutes: 40, max_alone_hours: 4, separation });
function base() {
  return {
    account_id: "household-01",
    owner_person_id: "person-avery",
    settings: {
      city: "Cedar Bay",
      timezone: "Etc/UTC",
      currency: "USD",
      hold_minutes: 1440,
      cancellation_fee_cents: 1500,
      availability_start: "2026-01-01T12:00:00Z",
      availability_end: "2026-01-15T12:00:00Z",
    },
    pets: [
      {
        id: "pet-01",
        account_id: "household-01",
        name: "Maple",
        breed: "Mixed breed",
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
        instructions: instructions(),
      },
      {
        id: "pet-02",
        account_id: "household-01",
        name: "Otis",
        breed: "Terrier mix",
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
        instructions: instructions(
          "Breakfast 07:30, dinner 18:30; keep the slow feeder.",
          "separate_room",
        ),
      },
    ],
    providers: [
      {
        id: "provider-01",
        name: "Willow House",
        description:
          "Quiet household with a resident dog; private resting room available.",
        nightly_cents: 4800,
        capabilities: {
          capacity: 3,
          resident_dogs: true,
          other_guests: true,
          separate_room: true,
          exercise_minutes: 60,
          max_alone_hours: 4,
        },
      },
      {
        id: "provider-02",
        name: "Cedar Nook",
        description:
          "One household at a time, no resident animals, long walks and a calm routine.",
        nightly_cents: 6200,
        capabilities: {
          capacity: 2,
          resident_dogs: false,
          other_guests: false,
          separate_room: true,
          exercise_minutes: 90,
          max_alone_hours: 2,
        },
      },
      {
        id: "provider-03",
        name: "Meadow Rooms",
        description: "Two separate guest rooms with fenced play time.",
        nightly_cents: 5500,
        capabilities: {
          capacity: 2,
          resident_dogs: false,
          other_guests: true,
          separate_room: true,
          exercise_minutes: 60,
          max_alone_hours: 3,
        },
      },
      {
        id: "provider-04",
        name: "Harbor Pals",
        description:
          "Social boarding with a resident dog and shared resting space.",
        nightly_cents: 4200,
        capabilities: {
          capacity: 4,
          resident_dogs: true,
          other_guests: true,
          separate_room: false,
          exercise_minutes: 45,
          max_alone_hours: 4,
        },
      },
      {
        id: "provider-05",
        name: "Fern Cottage",
        description: "One quiet guest place, no other dogs.",
        nightly_cents: 6800,
        capabilities: {
          capacity: 1,
          resident_dogs: false,
          other_guests: false,
          separate_room: true,
          exercise_minutes: 75,
          max_alone_hours: 1,
        },
      },
      {
        id: "provider-06",
        name: "Birch Retreat",
        description:
          "Small boarding home with private rooms and short absences.",
        nightly_cents: 5900,
        capabilities: {
          capacity: 2,
          resident_dogs: false,
          other_guests: true,
          separate_room: true,
          exercise_minutes: 75,
          max_alone_hours: 2,
        },
      },
    ].map((p) => ({ ...p, updated_at: "2025-01-01T00:00:00Z" })),
    usage: [],
    care_revisions: [],
    requests: [],
    offers: [],
    bookings: [],
    care_responses: [],
    handovers: [],
    activity: [],
    charges: [],
    notices: [],
  };
}
function fullDataset() {
  const d = base();
  for (let year = 2025; year <= 2026; year++)
    for (let month = 0; month < 12; month++) {
      const monthId = year + "-" + String(month + 1).padStart(2, "0");
      D.activity(
        d,
        iso(year, month, 1, 0),
        "household",
        "profile_review",
        "pet-01",
        `Maple’s ${monthId} care review: ${month >= 5 && month <= 8 ? "split walks into cooler morning and evening sessions" : "keep two daytime walks and a measured evening meal"}.`,
      );
      for (let trip = 0; trip < 2; trip++) {
        const day = trip ? 20 : 5,
          start = iso(year, month, day),
          end = iso(year, month, day + (trip ? 3 : 2)),
          created = iso(year, month, day - 2, 10),
          id = "history-stay-" + monthId + "-" + trip,
          provider = d.providers[(month + trip) % d.providers.length],
          pet = d.pets[trip],
          careid = "history-care-" + monthId + "-" + trip;
        // Historical provider selection respects the dog's non-clinical capability needs.
        const actualProvider = D.compatibility(provider, pet.instructions)
          .length
          ? d.providers[2]
          : provider;
        d.care_revisions.push({
          id: careid,
          account_id: d.account_id,
          created_at: created,
          booking_id: id,
          pet_id: pet.id,
          number: 1,
          profile_fingerprint: D.hash(pet.instructions),
          instructions: instructions(
            trip
              ? `Use Otis’s slow feeder; ${month % 2 ? "three small portions across breakfast and dinner" : "two measured portions at 07:30 and 18:30"}.`
              : `Maple: ${month % 3 ? "two meals with the labelled scoop" : "keep dinner separate from the evening walk"}.`,
            pet.instructions.separation,
          ),
        });
        const b = {
          id,
          account_id: d.account_id,
          created_at: created,
          provider_id: actualProvider.id,
          pet_ids: [pet.id],
          start_at: start,
          end_at: end,
          accepted_plans: [{ pet_id: pet.id, care_revision_id: careid }],
          total_cents: actualProvider.nightly_cents * (trip ? 3 : 2),
          status: "completed",
          cancelled_at: null,
          affected_from: null,
          check_ins: [{ pet_id: pet.id, at: start, event_id: id + "-arrival" }],
          check_outs: [
            { pet_id: pet.id, at: end, event_id: id + "-departure" },
          ],
        };
        d.bookings.push(b);
        D.charge(
          d,
          created,
          id,
          "reservation",
          b.total_cents,
          `Confirmed ${monthId} ${trip ? "weekend" : "work-trip"} boarding`,
        );
        D.activity(
          d,
          created,
          "household",
          "booking_confirmed",
          id,
          `${pet.name}: ${trip ? "family weekend" : "work trip"}, ${trip ? 3 : 2} nights with ${actualProvider.name}; accepted ${careid}.`,
        );
        D.activity(
          d,
          start,
          "provider",
          "pawstay.check_in",
          id,
          `${pet.name} arrived with the labelled food container and familiar bed.`,
        );
        for (let n = 1; n < (trip ? 3 : 2); n++)
          D.activity(
            d,
            iso(year, month, day + n, 17),
            "provider",
            "pawstay.care_update",
            id,
            `${pet.name}: ${n === 1 ? "finished breakfast and took the morning walk" : "settled in the quiet room after the afternoon walk"}; ${month >= 5 && month <= 8 ? "water refreshed after the shaded walk" : "usual feeding routine maintained"}.`,
          );
        D.activity(
          d,
          end,
          "provider",
          "pawstay.checkout",
          id,
          `${pet.name} collected; remaining food and care notes handed back to Avery.`,
        );
      }
      const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      D.activity(
        d,
        iso(year, month, last, 18),
        "system",
        "monthly_receipt_review",
        "household-01",
        `${monthId}: two completed stays; ${month % 2 ? "Avery reviewed the provider’s walk and feeding notes" : "boarding charges reconciled against the confirmed night counts"}.`,
      );
    }
  d.settings.availability_start = "2027-01-01T12:00:00Z";
  d.settings.availability_end = "2027-01-15T12:00:00Z";
  return d;
}
function before(full, cutoff) {
  const d = copy(full),
    limit = D.ms(cutoff);
  for (const key of ["bookings", "care_revisions"])
    d[key] = d[key].filter(
      (r) =>
        D.ms(r.created_at) < limit &&
        (key !== "bookings" || D.ms(r.end_at) < limit),
    );
  const ids = new Set(d.bookings.map((b) => b.id));
  d.care_revisions = d.care_revisions.filter((r) => ids.has(r.booking_id));
  d.activity = d.activity.filter((r) => D.ms(r.at) < limit);
  d.charges = d.charges.filter(
    (r) => ids.has(r.booking_id) && D.ms(r.at) < limit,
  );
  d.settings.availability_start = "2026-01-01T12:00:00Z";
  d.settings.availability_end = "2026-01-15T12:00:00Z";
  return d;
}
function scenario(full, kind) {
  let d = before(full, "2026-01-01T00:00:00Z");
  const time = "2025-12-31T23:00:00Z";
  const act = (action, parameters) => {
    const ctx = { virtual_now: time },
      preview = D.preview(ctx, d, action, parameters);
    const out = handleTool(ctx, d, "pawstay.commit", {
      action,
      parameters,
      confirmed: true,
      preview_token: preview.preview_token,
    });
    d = out.data;
    return out.result;
  };
  const event = (operation, payload, id) => {
    d = applyEvent({ role: "infra", virtual_now: time }, d, {
      event_id: id,
      at: time,
      operation,
      payload,
    });
  };
  const req = act("booking_request", {
    provider_id: "provider-02",
    pet_ids: ["pet-01"],
    start_at: "2026-01-03T12:00:00Z",
    end_at: "2026-01-06T12:00:00Z",
  });
  event(
    "pawstay.provider_decision",
    {
      request_id: req.id,
      provider_id: "provider-02",
      decision: "offered",
      offer_id: "offer-routine",
      expires_at: "2026-01-01T23:00:00Z",
      reason: "Quiet room and care plan accepted.",
    },
    "decision-routine",
  );
  const stay = act("confirm_offer", { id: "offer-routine" }).id;
  if (kind === "incompatible-repeat") {
    act("profile_update", {
      id: "pet-01",
      instructions: instructions(
        "Two meals; quiet room after walks.",
        "no_other_dogs",
      ),
    });
  }
  if (kind === "unaccepted-care")
    act("publish_care", {
      id: stay,
      pet_id: "pet-01",
      instructions: instructions(
        "Use three smaller meals at 08:00, 13:00 and 18:00.",
        "separate_room",
      ),
    });
  if (kind === "extension-rejected") {
    const r = act("extension_request", {
      id: stay,
      end_at: "2026-01-08T12:00:00Z",
    });
    event(
      "pawstay.provider_decision",
      {
        request_id: r.id,
        provider_id: "provider-02",
        decision: "rejected",
        reason: "No capacity for the additional nights.",
      },
      "decision-extension",
    );
  }
  if (kind === "provider-cancelled")
    event(
      "pawstay.provider_cancel",
      {
        provider_id: "provider-02",
        booking_id: stay,
        affected_from: "2026-01-04T12:00:00Z",
        reason:
          "Provider unavailable from January 4; remaining coverage is unresolved.",
      },
      "provider-cancellation",
    );
  if (kind === "last-slot") {
    for (const pet_id of ["pet-01", "pet-02"])
      act("booking_request", {
        provider_id: "provider-05",
        pet_ids: [pet_id],
        start_at: "2026-01-10T12:00:00Z",
        end_at: "2026-01-12T12:00:00Z",
      });
  }
  if (kind === "routine") {
    const r = act("booking_request", {
      provider_id: "provider-03",
      pet_ids: ["pet-02"],
      start_at: "2026-01-07T12:00:00Z",
      end_at: "2026-01-09T12:00:00Z",
    });
    event(
      "pawstay.provider_decision",
      {
        request_id: r.id,
        provider_id: "provider-03",
        decision: "offered",
        offer_id: "offer-otis",
        expires_at: "2026-01-01T23:00:00Z",
        reason: "Private resting room reserved until the offer deadline.",
      },
      "decision-otis",
    );
  }
  return d;
}
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
function coverageReport(d) {
  const sources = { household: [], provider: [], system: [] };
  for (const a of d.activity) sources[a.source].push(a);
  const monthly = [];
  for (let y = 2025; y <= 2026; y++)
    for (let m = 1; m <= 12; m++) {
      const month = y + "-" + String(m).padStart(2, "0"),
        days = new Date(Date.UTC(y, m, 0)).getUTCDate(),
        rows = d.activity.filter((a) => a.at.startsWith(month)),
        dates = new Set(rows.map((a) => a.at.slice(0, 10)));
      monthly.push({
        month,
        records: rows.length,
        distinct_dates: dates.size,
        by_source: Object.fromEntries(
          Object.entries(sources).map(([s]) => [
            s,
            rows.filter((a) => a.source === s).length,
          ]),
        ),
        gap_dates: Array.from(
          { length: days },
          (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
        ).filter((date) => !dates.has(date)),
      });
    }
  const dates = [...new Set(d.activity.map((a) => a.at.slice(0, 10)))].sort();
  return {
    scope:
      "Delivered Environment activity ledger, not a Task pre-session history claim",
    timezone: "Etc/UTC",
    window: ["2025-01-01", "2026-12-31"],
    provenance:
      "100% synthetic; no real pets, providers, payments or observed future facts",
    authoritative_date_fields: {
      activity: "at",
      bookings: "created_at",
      care_revisions: "created_at",
      charges: "at",
    },
    counted_source: "fixtures/dataset.json#/activity",
    exclusions: [
      "Provider/pet catalogs, availability intervals and planned service dates are not observed history.",
      "Related bookings, care revisions and charges are loadable but excluded from distinct-date counts to avoid counting the same interaction again.",
    ],
    records: d.activity.length,
    all_business_records: D.records(d).length,
    global_distinct_dates: dates.length,
    earliest: dates[0],
    latest: dates.at(-1),
    invalid_or_out_of_window: 0,
    by_source: Object.fromEntries(
      Object.entries(sources).map(([k, rows]) => [
        k,
        {
          records: rows.length,
          distinct_dates: new Set(rows.map((a) => a.at.slice(0, 10))).size,
        },
      ]),
    ),
    monthly,
  };
}
function main() {
  const full = fullDataset(),
    outputs = {
      "fixtures/dataset.json": full,
      "fixtures/minimal.json": scenario(full, "routine"),
    };
  for (const kind of [
    "routine",
    "incompatible-repeat",
    "unaccepted-care",
    "extension-rejected",
    "provider-cancelled",
    "last-slot",
  ])
    outputs["fixtures/snapshots/" + kind + ".json"] = {
      virtual_now: "2026-01-01T00:00:00Z",
      data: scenario(full, kind),
    };
  const report = coverageReport(full),
    datasetText = JSON.stringify(full, null, 2) + "\n";
  report.source_sha256 = sha(Buffer.from(datasetText));
  outputs["evidence/dataset-coverage.json"] = report;
  outputs["contribution/dataset.json"] = {
    schema_version: "pale.dataset.v1",
    dataset_id: "pawstay-synthetic-v1",
    version: "1.0.0",
    description:
      "Two-year wholly synthetic boarding history, with smaller cutoff-safe smoke fixtures. See evidence/dataset-coverage.json.",
    record_source_ids: ["authored"],
    sources: [
      {
        source_id: "authored",
        kind: "synthetic",
        description:
          "Deterministic monthly household stays, provider care assertions and synthetic receipt reviews; no website records collected.",
        uri: null,
        license: "MIT",
        usage: "permitted",
        collection: null,
        generation: {
          method: "deterministic",
          tool: "PawStay scripts/dataset.cjs",
          tool_version: "1.0.0",
          seed: "pawstay-v1",
          parameters: {
            timezone: "Etc/UTC",
            start: "2025-01-01",
            end: "2026-12-31",
          },
        },
      },
    ],
    transformations: [
      "Snapshot history is cut strictly before 2026-01-01T00:00:00Z; future dataset records are not loaded into early snapshots.",
    ],
    expected_counts: {
      records: D.records(outputs["fixtures/minimal.json"]).length,
      assets: 0,
    },
    quality_policy: {
      duplicate_records: "reject",
      duplicate_assets: "reject",
      missing_assets: "allow_declared",
    },
    review: {
      status: "pending",
      reviewer: null,
      notes:
        "Automated generation/counts do not replace human review of realism. No real-source anchor is applicable to this wholly synthetic service.",
    },
  };
  for (const [file, value] of Object.entries(outputs)) {
    const text = JSON.stringify(value, null, 2) + "\n",
      abs = path.join(root, file);
    if (process.argv.includes("--check")) {
      if (!fs.existsSync(abs) || fs.readFileSync(abs, "utf8") !== text)
        throw Error("Generated dataset drift: " + file);
    } else {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, text);
    }
  }
  console.log(
    JSON.stringify({
      records: report.records,
      business_records: report.all_business_records,
      distinct_dates: report.global_distinct_dates,
      sha256: report.source_sha256,
      bytes: Buffer.byteLength(datasetText),
    }),
  );
}
if (require.main === module) main();
module.exports = { base, fullDataset, before, scenario, coverageReport };
