"use strict";
// Generate only public platform contracts, never another App's implementation.
const fs = require("node:fs"),
  path = require("node:path"),
  app = path.resolve(__dirname, ".."),
  repo = path.resolve(app, "../..");
const put = (p, v) =>
  fs.writeFileSync(path.join(app, p), JSON.stringify(v, null, 2) + "\n");
const copyText = (src, dest) =>
  fs.writeFileSync(dest, fs.readFileSync(src, "utf8").replace(/\r\n/g, "\n"));
for (const name of [
  "asset-catalog",
  "asset-descriptor",
  "attachment-transfer",
  "bundle",
  "dataset",
  "quality",
  "resources",
  "binding",
  "policies",
])
  copyText(
    path.join(repo, "runtime/contracts/schemas", name + ".schema.json"),
    path.join(app, "schemas", name + ".schema.json"),
  );
const state = {
  type: "object",
  properties: {
    schema: { const: "pale.app-state.v1" },
    schema_version: { const: 1 },
    package_version: { const: "1.0.0" },
    core_api_version: { const: "1.2.0" },
    app_id: { const: "pawstay" },
    run_id: { type: "string", pattern: "^[-a-zA-Z0-9_]{1,80}$" },
    epoch: { type: "integer", minimum: 1 },
    revision: { type: "integer", minimum: 0 },
    profile: { type: "string" },
    next_id: { type: "integer", minimum: 1 },
    virtual_now: { type: "string", format: "date-time" },
    initial_virtual_now: { type: "string", format: "date-time" },
    binding: { $ref: "binding.schema.json" },
    policies: { $ref: "policies.schema.json" },
    initial_data: { $ref: "seed.schema.json" },
    data: { $ref: "seed.schema.json" },
    receipts: { type: "object" },
    audit: { type: "array", items: { type: "object" } },
    resources: { $ref: "resources.schema.json" },
    initial_resources: { $ref: "resources.schema.json" },
  },
  additionalProperties: false,
};
state.required = Object.keys(state.properties).filter(
  (k) => k !== "initial_virtual_now",
);
put("schemas/state.schema.json", state);
const c = require(path.join(app, "contribution/contribution.json"));
c.interfaces.find((i) => i.audience[0] === "infra").operations = require(
  path.join(repo, "runtime/core/admin-tools.cjs"),
).baseline.map((name) => ({ name, effect: "admin", caller: "infra" }));
put("contribution/contribution.json", c);
copyText(path.join(repo, "LICENSE"), path.join(app, "LICENSE"));
