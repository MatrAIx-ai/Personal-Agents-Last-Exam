"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const data = require("../datasets/evaluation.json");
const records = require("../src/model.cjs").records(data);
const out = path.resolve(__dirname, "../evidence/data");
const seed = "datasets/evaluation.json";
const kinds = [
  [
    "resources",
    null,
    "Rooms and portable equipment belong to the fictional office's internal inventory.",
    {
      filters: ["kind", "capacity", "step_free", "video"],
      text_fields: ["name"],
    },
  ],
  [
    "holds",
    "created_at",
    "Temporary allocations are private employee actions.",
    { people_fields: ["owner_person_id"], text_fields: ["title"] },
  ],
  [
    "bookings",
    "created_at",
    "Reservations and their replacement links belong to individual employees.",
    { people_fields: ["owner_person_id"], text_fields: ["title"] },
  ],
  [
    "blocks",
    "created_at",
    "Internal maintenance removes availability from the fictional office.",
    { text_fields: ["reason"] },
  ],
  [
    "notifications",
    "at",
    "Activity notices are visible only to their intended recipient.",
    { people_fields: ["recipient_person_id"], text_fields: ["reason"] },
  ],
].map(([kind, date_field, reason, fields]) => ({
  kind,
  path: kind,
  id_field: "id",
  date_field,
  public: false,
  time_sensitive: false,
  reason,
  ...fields,
  ...(fields.people_fields ? { people: "invented" } : {}),
}));
const manifest = {
  schema: "pale.real-data.v1",
  app: "spacebook",
  product: "SpaceBook",
  timezone: data.office.timezone,
  seed_files: [seed],
  labels: "evidence/data/labels.json",
  kinds,
  clocks: { [seed]: "2027-01-01T08:00:00Z" },
  local_collection: [],
  product_counts: [],
  local_distributions: {},
  selection:
    "All records from the deterministic evaluation generator. No public catalogue or private employee data was collected.",
  pictures: { policy: "No pictures in the evaluation dataset." },
};
const labels = {};
let table = `# SpaceBook record kinds

[Reviewer scope](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-8170155281) permits an entirely synthetic fictional office. The full evaluation seed [evaluation.json](../../datasets/evaluation.json) spans 2025-01-01 through 2026-12-31 in ${manifest.timezone}. The clock is the end-of-window load in [the MCP replay](../../tests/dataset.cjs).

| Kind | Public | Time-sensitive public data | Source | Collected | Seed | Real / mixed / filled / synthetic | Reason |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
`;
for (const k of kinds) {
  const rows = data[k.path];
  for (const { id } of rows) {
    assert.ok(
      id && !Object.hasOwn(labels, id),
      "Every record needs a unique ID",
    );
    labels[id] = { label: "synthetic" };
  }
  table += `| ${k.kind} | No | No | ${k.kind === "resources" ? "Authored inventory" : "Deterministic simulation"} | 0 | ${rows.length} | 0 / 0 / 0 / ${rows.length} | ${k.reason} |\n`;
}
assert.deepEqual(Object.keys(labels).sort(), records.map((r) => r.id).sort());
table += `
The [generator](../../scripts/dataset.cjs) takes the authored inventory from [the minimal seed](../../fixtures/minimal.json) and simulates private activity. The [source declaration](../../contribution/dataset.json) describes the authored smoke fixture. The evaluation seed contains all ${records.length} generated and authored records. The office and account are configuration, employee IDs refer to invented [bindings](../../fixtures/binding.json), and nested history belongs to its parent record. None are additional record arrays. Availability is computed at query time.

No public records, source dates, collection files, product counts or sampled real-record images apply. LibreBooking screenshots illustrate interactions only. The [coverage report](../../datasets/coverage.json) counts history events, maintenance creation and notices, including subsequent changes beyond the creation dates used for provenance. Regenerate with \`node apps/spacebook/scripts/data-evidence.cjs\` and run the official checker to refresh the [Markdown](real-data-report.md) and [HTML](real-data-report.html) reports.
`;
fs.mkdirSync(out, { recursive: true });
for (const [file, content] of Object.entries({
  "real-data.json": manifest,
  "labels.json": labels,
  "record-kinds.md": table,
})) {
  const value =
    typeof content === "string"
      ? content
      : JSON.stringify(content, null, 2) + "\n";
  const target = path.join(out, file);
  if (process.argv.includes("--check"))
    assert.equal(fs.readFileSync(target, "utf8"), value, file);
  else fs.writeFileSync(target, value);
}
