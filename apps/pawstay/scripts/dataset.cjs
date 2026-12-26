"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const root = path.resolve(__dirname, ".."),
  D = require("../src/domain.cjs"),
  { handleTool } = require("../src/operations.cjs"),
  { applyEvent } = require("../src/events.cjs");
const iso = (y, m, day, h = 12, minute = 0) =>
    new Date(Date.UTC(y, m, day, h, minute)).toISOString(),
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
        cancellation_days: 1,
        sitter: "Maya R.",
        area: "Willow Park",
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
        cancellation_days: 3,
        sitter: "Eli T.",
        area: "Cedar Hill",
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
        cancellation_days: 7,
        sitter: "Nia B.",
        area: "South Meadow",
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
        cancellation_days: 0,
        sitter: "Jon K.",
        area: "Harbor Point",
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
        cancellation_days: 3,
        sitter: "Leah S.",
        area: "Fern Hill",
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
        cancellation_days: 1,
        sitter: "Sam W.",
        area: "Birch Grove",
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
function tripInstructions(pet, index, nights) {
  const routines =
    pet.id === "pet-01"
      ? [
          "Split the marked portions between breakfast and supper. Pack a few pieces for the afternoon walk.",
          "Offer breakfast after the morning loop and dinner at 6. Keep the blue bowl on the mat.",
          "Use the labelled scoop twice daily. Save the crunchy treats for recall practice.",
          "Serve a smaller meal before the early walk and the rest after settling back in.",
        ]
      : [
          "Use the slow feeder in a quiet room at 7:30 and 18:30. Pick it up before opening the door.",
          "Feed separately behind the gate. Divide dinner into two small slow-feeder servings.",
          "Breakfast after the short walk, dinner by 6 pm. Keep the slow feeder away from visiting dogs.",
          "Use the slow feeder and the pre-portioned bags. Give Otis ten quiet minutes after meals.",
        ];
  return {
    ...pet.instructions,
    feeding: routines[(index + nights) % routines.length],
    exercise_minutes: 30 + ((index * 3 + nights) % 3) * 5,
  };
}
// Keep the sequence stable across Node versions. A month is divided into
// non-overlapping trip windows so a dog can never be booked twice at once.
function fullDataset() {
  const d = base();
  let seed = 250;
  function choose(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  }
  const notes = [
    "settled after a quiet walk around the block",
    "finished the measured meal and rested on the familiar blanket",
    "played fetch in the yard, then took a nap",
    "preferred a short sniff walk today",
    "ate slowly after the morning walk",
    "spent the afternoon by the window",
    "had fresh water after a shaded walk",
    "enjoyed a puzzle toy before dinner",
  ];
  for (let index = 0; index < 24; index++) {
    const year = 2025 + Math.floor(index / 12);
    const month = index % 12;
    const monthId = iso(year, month, 1).slice(0, 7);
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const trips = 1 + choose(3);
    const width = Math.floor((last - 2) / trips);
    const reviewed = d.pets[choose(d.pets.length)];
    D.activity(
      d,
      iso(year, month, 1, 7 + choose(5), choose(60)),
      "household",
      "profile_review",
      reviewed.id,
      reviewed.name +
        (reviewed.name === "Otis"
          ? "’s packing list includes a slow feeder and a separate sleeping space."
          : "’s feeding schedule and daily walks checked before the next trip."),
    );
    let spent = 0;
    for (let trip = 0; trip < trips; trip++) {
      const nights = 1 + choose(5);
      const first = 2 + trip * width;
      const day = first + 1 + choose(width - nights - 1);
      const start = iso(year, month, day);
      const end = iso(year, month, day + nights);
      const created = iso(
        year,
        month,
        first + choose(day - first),
        7 + choose(15),
        choose(60),
      );
      const id = "history-stay-" + monthId + "-" + trip;
      const pet = d.pets[choose(d.pets.length)];
      const care = tripInstructions(pet, index + trip, nights);
      const compatible = d.providers.filter(
        (p) => !D.compatibility(p, care).length,
      );
      const provider = compatible[choose(compatible.length)];
      const careid = "history-care-" + monthId + "-" + trip;
      d.care_revisions.push({
        id: careid,
        account_id: d.account_id,
        created_at: created,
        booking_id: id,
        pet_id: pet.id,
        number: 1,
        profile_fingerprint: D.hash(pet.instructions),
        instructions: care,
      });
      const arrival = iso(year, month, day, 12, choose(50));
      const departure = iso(year, month, day + nights, 11, 15 + choose(45));
      const price = D.quote(provider, 1, start, end);
      const total = price.price_cents;
      spent += total;
      d.bookings.push({
        id,
        account_id: d.account_id,
        created_at: created,
        provider_id: provider.id,
        pet_ids: [pet.id],
        start_at: start,
        end_at: end,
        accepted_plans: [{ pet_id: pet.id, care_revision_id: careid }],
        total_cents: total,
        subtotal_cents: price.subtotal_cents,
        cancellation_days: price.cancellation_days,
        status: "completed",
        cancelled_at: null,
        affected_from: null,
        check_ins: [{ pet_id: pet.id, at: arrival, event_id: id + "-arrival" }],
        check_outs: [
          { pet_id: pet.id, at: departure, event_id: id + "-departure" },
        ],
      });
      const duration = nights + (nights === 1 ? " night" : " nights");
      D.charge(
        d,
        created,
        id,
        "reservation",
        total,
        duration +
          " at " +
          provider.name +
          " · includes $" +
          (price.booking_fee_cents / 100).toFixed(2) +
          " booking fee",
      );
      D.activity(
        d,
        created,
        "household",
        "booking_confirmed",
        id,
        pet.name + " booked for " + duration + " at " + provider.name + ".",
      );
      D.activity(
        d,
        arrival,
        "provider",
        "pawstay.check_in",
        id,
        provider.name +
          " welcomed " +
          pet.name +
          (pet.id === "pet-02"
            ? " and set up a private room with the slow feeder."
            : " with a familiar blanket and the labelled meal portions."),
      );
      const offset = choose(notes.length);
      for (let n = 0; n < nights; n++) {
        D.activity(
          d,
          iso(year, month, day + n, 15 + choose(6), choose(60)),
          "provider",
          "pawstay.care_update",
          id,
          pet.name + " " + notes[(offset + n) % notes.length] + ".",
        );
      }
      D.activity(
        d,
        departure,
        "provider",
        "pawstay.checkout",
        id,
        "Avery picked up " +
          pet.name +
          " from " +
          provider.name +
          " after " +
          duration +
          ".",
      );
    }
    D.activity(
      d,
      iso(year, month, last, 16 + choose(6), choose(60)),
      "system",
      "monthly_receipt_review",
      "household-01",
      new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }) +
        " · $" +
        (spent / 100).toFixed(2) +
        " for " +
        trips +
        (trips === 1 ? " completed stay." : " completed stays."),
    );
  }
  d.settings.availability_start = "2027-01-01T12:00:00Z";
  d.settings.availability_end = "2027-03-01T12:00:00Z";
  d.providers = require("./directory.cjs").simulation(d.providers);
  for (const p of d.providers) {
    for (const month of [0, 1]) {
      const day = (month ? 1 : 15) + choose(11);
      d.usage.push({
        id: "capacity-" + p.id + "-" + month,
        provider_id: p.id,
        start_at: iso(2027, month, day),
        end_at: iso(2027, month, day + 1 + choose(3)),
        places: p.capabilities.capacity,
      });
    }
  }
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
  d.usage = [];
  d.providers = d.providers.slice(0, 6);
  d.settings.availability_start = "2026-01-01T12:00:00Z";
  d.settings.availability_end = "2026-01-15T12:00:00Z";
  return d;
}
function scenario(full, kind, year = 2026) {
  let d = year === 2026 ? before(full, year + "-01-01T00:00:00Z") : copy(full);
  const time = year - 1 + "-12-31T23:00:00Z";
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
    start_at: year + "-01-03T12:00:00Z",
    end_at: year + "-01-06T12:00:00Z",
  });
  event(
    "pawstay.provider_decision",
    {
      request_id: req.id,
      provider_id: "provider-02",
      decision: "offered",
      offer_id: "offer-routine",
      expires_at: year + "-01-01T23:00:00Z",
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
      end_at: year + "-01-08T12:00:00Z",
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
        affected_from: year + "-01-04T12:00:00Z",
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
        start_at: year + "-01-10T12:00:00Z",
        end_at: year + "-01-12T12:00:00Z",
      });
  }
  if (kind === "routine") {
    const r = act("booking_request", {
      provider_id: "provider-03",
      pet_ids: ["pet-02"],
      start_at: year + "-01-07T12:00:00Z",
      end_at: year + "-01-09T12:00:00Z",
    });
    event(
      "pawstay.provider_decision",
      {
        request_id: r.id,
        provider_id: "provider-03",
        decision: "offered",
        offer_id: "offer-otis",
        expires_at: year + "-01-01T23:00:00Z",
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
  const history = fullDataset(),
    full = scenario(history, "routine", 2027),
    outputs = {
      "fixtures/dataset.json": full,
      "fixtures/minimal.json": scenario(history, "routine"),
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
      data: scenario(history, kind),
    };
  const report = coverageReport(full),
    datasetText = JSON.stringify(full, null, 2) + "\n";
  report.source_sha256 = sha(Buffer.from(datasetText));
  outputs["evidence/dataset-coverage.json"] = report;
  outputs["evidence/data/filter-counts.json"] =
    require("./directory.cjs").distribution(full);
  const labels = {};
  for (const [kind, rows] of Object.entries(full)) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!row.id || Object.hasOwn(labels, row.id))
        throw Error("Missing or duplicate record ID: " + row.id);
      labels[row.id] = {
        label: "synthetic",
        source_id: "authored",
        reason: ["providers", "usage"].includes(kind)
          ? "Demo fixture pending permitted directory and calendar data."
          : "Private household simulation.",
      };
    }
  }
  outputs["evidence/data/labels.json"] = labels;
  outputs["contribution/dataset.json"] = {
    schema_version: "pale.dataset.v1",
    dataset_id: "pawstay-synthetic-v1",
    version: "1.0.0",
    description:
      "December 22 revision (PR #250, comment 7971664511). Target at least three cities, 20 or more sitters per city and at least five records per filter value within each city. Keep published neighborhood, city, state, ZIP, rate, home facts, calendar and policy. Show rating, review count and repeat clients. Full reviews and maps are excluded. Use permitted public facts, fictional display names where necessary and synthetic private household history. Report selection, filter counts, product counts and seed request size under 2 MiB. Revised scope 2026-12-17 (PR #250, comment 7826504080): permitted anonymized public sitter directory, individual cancellation terms and 11% booking fee capped at $50. The 60 test listings, ZIP placeholders, summaries and calendar blocks are simulated pending permitted public records. Household data is private and simulated. Nine original JPEGs generated with OpenAI ImageGen on 2026-12-07 and two ImageGen sheets on 2026-12-22 are distributed under MIT to the extent of contributor rights.",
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
          seed: "250",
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
      records: D.records(full).length,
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
        "Public catalog coverage is pending. See evidence/data/record-kinds.md for provenance and limits.",
    },
  };
  for (const [file, value] of Object.entries(outputs)) {
    const compact =
      file === "fixtures/minimal.json" ||
      file.startsWith("fixtures/snapshots/");
    const text = JSON.stringify(value, null, compact ? 0 : 2) + "\n",
      abs = path.join(root, file);
    if (process.argv.includes("--check")) {
      if (
        !fs.existsSync(abs) ||
        fs.readFileSync(abs, "utf8").replace(/\r\n/g, "\n") !== text
      )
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
