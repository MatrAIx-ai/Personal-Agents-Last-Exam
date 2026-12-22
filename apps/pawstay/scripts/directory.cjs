"use strict";
// Test population only. Never derive identities or reputation from real people.
const markets = [
  ["Cedar Bay", "Willow Park", "Cedar Hill", "South Meadow", "Harbor Point"],
  ["Juniper Falls", "West Landing", "Elm Heights", "Creekside", "East Falls"],
  ["Maple Sound", "West Bluff", "Woodridge", "Pine Cove", "Old Wharf"],
];
const names =
  "Ada James Rose Stefan Min Jane Dev Sarah Lee Lou Mae Andre Tara Victor Kate Alex Naomi Grace Kai Omar Inez Theo Jo Mateo June Ash Dana Cameron Jules Mel Art Tessa Evan Isa Ken Liv Riley Ian Pari Cal Pia Frank Beth Ben Mara Hana Leo Maeve Ravi Zoe Lian Cole Nina Luca".split(
    " ",
  );
const titles = [
  "A morning walk by the water",
  "A sunny spot by the window",
  "Company through the workday",
  "Evening walks and early nights",
  "Space to settle in at your pace",
  "Room for a favorite blanket",
  "An extra walk before dinner",
  "Quiet afternoons after the park",
  "A slow start for shy dogs",
  "Playtime between short walks",
  "Dinner on your dog's schedule",
  "A cozy base for the weekend",
];
function simulation(original) {
  return markets.flatMap(([city, ...areas], m) =>
    Array.from({ length: 20 }, (_, i) => {
      const n = 20 * m + i,
        area = i % 4,
        prior = original[n];
      const days = [1, 3, 7, 0, 3, 1, 0, 7, 0, 7, 1, 3, 7, 0, 3, 1, 1, 0, 7, 3][
        i
      ];
      const capabilities = {
        capacity: 1 + ((n * 7) % 4),
        resident_dogs: n % 2 === 0,
        other_guests: n % 3 !== 0,
        separate_room: n % 5 < 3,
        exercise_minutes: 30 + 15 * ((n * 3) % 5),
        max_alone_hours: 1 + ((n * 7) % 5),
      };
      const nightly =
        prior?.nightly_cents ?? ([42, 53, 67][i % 3] + ((n * 7) % 8)) * 100;
      const review_count = 8 + ((n * 37) % 149);
      return {
        id: "provider-" + String(n + 1).padStart(2, "0"),
        name:
          areas[area] +
          " " +
          ["House", "Lodge", "Retreat", "Place", "Cottage"][Math.floor(i / 4)] +
          " " +
          (m + 1),
        sitter:
          names[n - 6] + " " + String.fromCharCode(65 + ((n * 11) % 26)) + ".",
        description: titles[n % titles.length],
        capabilities,
        nightly_cents: nightly,
        cancellation_days: days,
        updated_at: "2025-01-01T00:00:00Z",
        ...prior,
        city,
        state: "WA",
        zip: "000" + String(m * 4 + area + 1).padStart(2, "0"),
        area: areas[area],
        price_band:
          nightly < 5000 ? "Under $50" : nightly < 6500 ? "$50–64" : "$65+",
        rating: (46 + ((n * 3) % 5)) / 10,
        review_count,
        repeat_clients: 2 + ((n * 13) % Math.floor(review_count / 2)),
        experience_years: 2 + ((n * 7) % 14),
      };
    }),
  );
}
function distribution(data) {
  const fields = [
    "area",
    "zip",
    "price_band",
    "cancellation_days",
    "resident_dogs",
    "separate_room",
  ];
  const cities = {};
  for (const [city] of markets) {
    const rows = data.providers.filter((p) => p.city === city);
    const values = {};
    for (const key of fields) {
      const counts = {};
      for (const p of rows) {
        const v = p[key] ?? p.capabilities[key];
        counts[v] = (counts[v] || 0) + 1;
      }
      if (Object.values(counts).some((count) => count < 5))
        throw Error("Small group: " + city + " / " + key);
      values[key] = counts;
    }
    cities[city] = { total: rows.length, counts: values };
  }
  return {
    basis: "Simulated workflow fixtures only. Zero observed listings.",
    cities,
    seed_bytes: Buffer.byteLength(JSON.stringify(data)),
    request_limit: 2097152,
  };
}
module.exports = { simulation, distribution };
