"use strict";
// App-owned business contracts. Shared envelopes are generated from the pinned public runtime.
const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, ".."),
  write = (p, v) => {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), JSON.stringify(v, null, 2) + "\n");
  };
const str = { type: "string", minLength: 1, maxLength: 200 },
  id = { type: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$" },
  dt = { type: "string", format: "date-time" },
  bool = { type: "boolean" },
  integer = (min, max) => ({
    type: "integer",
    minimum: min,
    ...(max === undefined ? {} : { maximum: max }),
  });
const obj = (properties, required = Object.keys(properties)) => ({
    type: "object",
    properties,
    required,
    additionalProperties: false,
  }),
  arr = (items, max = 5000) => ({ type: "array", items, maxItems: max }),
  enm = (...v) => ({ enum: v }),
  nullable = (s) => ({ anyOf: [s, { type: "null" }] });
const instructions = obj({
  feeding: { type: "string", minLength: 1, maxLength: 2000 },
  exercise_minutes: integer(0, 240),
  max_alone_hours: integer(0, 24),
  separation: enm("none", "separate_room", "no_other_dogs"),
});
const caps = obj({
  capacity: integer(1, 20),
  resident_dogs: bool,
  other_guests: bool,
  separate_room: bool,
  exercise_minutes: integer(0, 240),
  max_alone_hours: integer(0, 24),
});
const plan = obj({ pet_id: id, care_revision_id: id });
const stamp = { id, account_id: id, created_at: dt };
const pet = obj({
  ...stamp,
  name: str,
  breed: str,
  instructions,
  updated_at: dt,
});
// Older saved runs predate itemized prices and sitter policies.
const withPricing = (base, extra) =>
  obj({ ...base, ...extra }, Object.keys(base));
const cancellationDays = enm(0, 1, 3, 7);
const provider = withPricing(
  {
    id,
    name: str,
    description: { type: "string", maxLength: 2000 },
    nightly_cents: integer(100, 100000),
    capabilities: caps,
    updated_at: dt,
  },
  {
    cancellation_days: cancellationDays,
    area: str,
    sitter: str,
    city: str,
    state: str,
    zip: { type: "string", pattern: "^[0-9]{5}$" },
    price_band: str,
    rating: { type: "number", minimum: 0, maximum: 5 },
    review_count: integer(0),
    repeat_clients: integer(0),
    experience_years: integer(0, 100),
  },
);
const revision = obj({
  ...stamp,
  booking_id: id,
  pet_id: id,
  number: integer(1),
  profile_fingerprint: { type: "string", pattern: "^[a-f0-9]{64}$" },
  instructions,
});
const request = obj({
  ...stamp,
  booking_id: id,
  provider_id: id,
  kind: enm("new", "extension"),
  pet_ids: { ...arr(id, 2), minItems: 1, uniqueItems: true },
  start_at: dt,
  end_at: dt,
  plans: arr(plan, 2),
  status: enm(
    "requested",
    "offered",
    "confirmed",
    "rejected",
    "withdrawn",
    "expired",
  ),
  reason: { type: "string", maxLength: 1000 },
});
const offer = withPricing(
  {
    ...stamp,
    request_id: id,
    provider_id: id,
    plans: arr(plan, 2),
    start_at: dt,
    end_at: dt,
    price_cents: integer(0),
    expires_at: dt,
    status: enm("offered", "confirmed", "declined", "withdrawn", "expired"),
  },
  {
    subtotal_cents: integer(0),
    booking_fee_cents: integer(0, 5000),
    cancellation_days: cancellationDays,
  },
);
const visit = obj({ pet_id: id, at: dt, event_id: id });
const booking = withPricing(
  {
    ...stamp,
    provider_id: id,
    pet_ids: { ...arr(id, 2), minItems: 1, uniqueItems: true },
    start_at: dt,
    end_at: dt,
    accepted_plans: arr(plan, 2),
    total_cents: integer(0),
    status: enm("confirmed", "completed", "cancelled", "provider_cancelled"),
    cancelled_at: nullable(dt),
    affected_from: nullable(dt),
    check_ins: arr(visit, 2),
    check_outs: arr(visit, 2),
  },
  { subtotal_cents: integer(0), cancellation_days: cancellationDays },
);
const activity = obj({
  id,
  sequence: integer(1),
  at: dt,
  source: enm("household", "provider", "system"),
  kind: str,
  entity_id: id,
  description: { type: "string", minLength: 1, maxLength: 2000 },
});
const charge = obj({
  id,
  booking_id: id,
  at: dt,
  kind: enm("reservation", "extension", "refund", "cancellation_fee"),
  amount_cents: integer(-10000000, 10000000),
  description: str,
});
const notice = obj({
  id,
  at: dt,
  entity_id: id,
  kind: str,
  message: { type: "string", minLength: 1, maxLength: 2000 },
});
const usage = obj({
  id,
  provider_id: id,
  start_at: dt,
  end_at: dt,
  places: integer(0, 20),
});
const response = obj({
  id,
  booking_id: id,
  provider_id: id,
  pet_id: id,
  care_revision_id: id,
  decision: enm("accepted", "rejected"),
  at: dt,
  reason: { type: "string", maxLength: 1000 },
});
const handover = obj({
  id,
  pet_id: id,
  from_booking_id: id,
  to_booking_id: id,
  at: dt,
});
const seed = obj({
  account_id: id,
  owner_person_id: id,
  settings: withPricing(
    {
      city: str,
      timezone: { const: "Etc/UTC" },
      currency: { const: "USD" },
      hold_minutes: integer(1, 1440),
      availability_start: dt,
      availability_end: dt,
    },
    { cancellation_fee_cents: integer(0, 100000) },
  ),
  pets: arr(pet, 2),
  providers: arr(provider, 500),
  usage: arr(usage),
  care_revisions: arr(revision),
  requests: arr(request),
  offers: arr(offer),
  bookings: arr(booking),
  care_responses: arr(response),
  handovers: arr(handover),
  activity: arr(activity),
  charges: arr(charge),
  notices: arr(notice),
});
seed.$schema = "https://json-schema.org/draft/2020-12/schema";
write("schemas/seed.schema.json", seed);
const events = {
  "pawstay.provider_decision": obj(
    {
      request_id: id,
      provider_id: id,
      decision: enm("offered", "rejected"),
      offer_id: id,
      expires_at: dt,
      reason: { type: "string", maxLength: 1000 },
    },
    ["request_id", "provider_id", "decision", "reason"],
  ),
  "pawstay.care_response": obj({
    provider_id: id,
    booking_id: id,
    pet_id: id,
    care_revision_id: id,
    decision: enm("accepted", "rejected"),
    reason: { type: "string", maxLength: 1000 },
  }),
  "pawstay.provider_cancel": obj({
    provider_id: id,
    booking_id: id,
    affected_from: dt,
    reason: { type: "string", minLength: 1, maxLength: 1000 },
  }),
  "pawstay.provider_update": obj(
    { provider_id: id, capabilities: caps, usage: arr(usage, 100) },
    ["provider_id", "capabilities"],
  ),
  "pawstay.check_in": obj({ provider_id: id, booking_id: id, pet_id: id }),
  "pawstay.handover": obj({
    pet_id: id,
    from_booking_id: id,
    to_booking_id: id,
    from_provider_id: id,
    to_provider_id: id,
  }),
  "pawstay.care_update": obj({
    provider_id: id,
    booking_id: id,
    pet_id: id,
    note: { type: "string", minLength: 1, maxLength: 2000 },
  }),
  "pawstay.checkout": obj({ provider_id: id, booking_id: id, pet_id: id }),
};
write("schemas/events.schema.json", {
  $schema: seed.$schema,
  oneOf: Object.entries(events).map(([name, payload]) =>
    obj({ event_id: id, at: dt, operation: { const: name }, payload }),
  ),
});
const parameters = {
  profile_update: obj({ id, instructions }),
  booking_request: obj({
    provider_id: id,
    pet_ids: { ...arr(id, 2), minItems: 1, uniqueItems: true },
    start_at: dt,
    end_at: dt,
  }),
  confirm_offer: obj({ id }),
  decline_offer: obj({ id }),
  withdraw_request: obj({ id }),
  publish_care: obj({ id, pet_id: id, instructions }),
  extension_request: obj({ id, end_at: dt }),
  cancel_booking: obj({ id }),
};
const actionUnion = Object.entries(parameters).map(([action, parameters]) =>
  obj({ action: { const: action }, parameters }),
);
const version = obj({ epoch: integer(1), revision: integer(0) });
const output = {
  type: "object",
  properties: {
    status: enm("ok", "committed"),
    app_id: { const: "pawstay" },
    version,
  },
  required: ["status", "app_id", "version"],
  additionalProperties: true,
};
const tool = (name, description, inputSchema, read_only = true) => ({
  name: "pawstay." + name,
  description,
  read_only,
  scope: "account",
  resource_target: "record",
  inputSchema,
  outputSchema: output,
});
const actions = { oneOf: actionUnion };
const tools = [
  tool(
    "overview",
    "Read household pets, requests, offers, stays, care acknowledgments, notices, charges, provider capabilities and the virtual clock. No management state.",
    obj({}),
  ),
  tool(
    "provider_search",
    "Search compatible boarding providers for dates and pets. Availability includes active holds and is an observation, not a guarantee.",
    withPricing(
      {
        pet_ids: { ...arr(id, 2), minItems: 1, uniqueItems: true },
        start_at: dt,
        end_at: dt,
      },
      {
        city: str,
        area: str,
        zip: str,
        cancellation_days: cancellationDays,
        price_band: str,
      },
    ),
  ),
  tool(
    "stay_get",
    "Read an authorized stay with exact accepted and proposed instructions and actual provider-recorded service.",
    obj({ id }),
  ),
  tool(
    "activity_list",
    "Read historical activity through the current virtual-time cutoff. Dates are inclusive UTC calendar dates.",
    obj(
      { from: dt, to: dt, source: enm("household", "provider", "system") },
      [],
    ),
  ),
  tool(
    "coverage",
    "Read planned and actual coverage, gaps and overlapping reservations for one pet and an interval.",
    obj({ pet_id: id, start_at: dt, end_at: dt }),
  ),
  tool(
    "preview",
    "Preview a specific action, targets, instruction revision, dates, simulated cost and coverage warnings without mutation.",
    {
      ...obj({
        action: enm(...Object.keys(parameters)),
        parameters: { type: "object" },
      }),
      ...actions,
    },
  ),
  tool(
    "commit",
    "Explicitly confirm a preview. Household actions only; provider acceptance and physical service require Infra events.",
    {
      ...obj({
        action: enm(...Object.keys(parameters)),
        parameters: { type: "object" },
        preview_token: str,
        confirmed: { const: true },
        request_id: { ...str, maxLength: 100 },
        expected_version: version,
      }),
      oneOf: actionUnion.map((s) =>
        obj({
          ...s.properties,
          preview_token: str,
          confirmed: { const: true },
          request_id: { ...str, maxLength: 100 },
          expected_version: version,
        }),
      ),
    },
    false,
  ),
];
write("tools.json", tools);
write("app.json", {
  schema_version: 1,
  app_id: "pawstay",
  version: "1.0.0",
  core_api_version: "1.2.0",
  maintainer: { contact: "@QYechang via PR #250" },
  license: "MIT",
  entrypoint: "plugin.cjs",
  service: "service.cjs",
  tools: "tools.json",
  schemas: {
    seed: "schemas/seed.schema.json",
    state: "schemas/state.schema.json",
    events: "schemas/events.schema.json",
  },
  fixtures: {
    seed: "fixtures/dataset.json",
    binding: "fixtures/binding.json",
    policies: "fixtures/policies.json",
  },
  dependencies: [],
  event_types: Object.keys(events),
  capabilities: {
    modes: ["synthetic"],
    resources: false,
    ui: "Four business views through the shared Web Host",
    real_delivery: false,
  },
  limitations: [
    "Synthetic overnight boarding only; no veterinary service, real payments or external integrations.",
    "Provider decisions and actual service are scenario events, never Agent actions.",
  ],
  dataset: "contribution/dataset.json",
  contribution: "contribution/contribution.json",
});
write("package.json", {
  name: "pale-pawstay",
  version: "1.0.0",
  private: true,
  license: "MIT",
  engines: { node: ">=18" },
  scripts: {
    test: "node --test tests/business.test.cjs",
    example: "node examples/run.cjs",
    "data:check": "node scripts/dataset.cjs --check",
    "contracts:build": "node scripts/contracts.cjs",
    "test:integration": "node tests/integration.cjs",
    "test:browser": "node tests/browser.cjs",
    start: "node scripts/start.cjs",
  },
});
write("fixtures/policies.json", {
  scenario: {
    allow: tools.filter((t) => t.read_only).map((t) => t.name),
    constraints: {},
  },
  sandbox: { allow: tools.map((t) => t.name), constraints: {} },
});
write("fixtures/binding.json", {
  people: [{ person_id: "person-avery", name: "Avery Chen" }],
  accounts: [
    {
      app_id: "pawstay",
      account_id: "household-01",
      owner_person_id: "person-avery",
    },
  ],
  objects: {},
});
// Registry paths resolve relative to this package, so it also works outside the root registry.
write("registry.json", {
  schema_version: 1,
  initial_time: "2027-01-01T00:00:00Z",
  apps: [{ app_id: "pawstay", version: "1.0.0", path: "." }],
});
write("fixtures/clock.json", { initial_time: "2027-01-01T00:00:00Z" });
write("tests/cases.json", { read: { name: "pawstay.overview", args: {} } });
const c = {
  schema_version: "pale.app-contribution.v1",
  contract_revision: "0.4.0",
  app_id: "pawstay",
  app_categories: ["external"],
  runtime_manifest_ref: "app.json",
  interfaces: ["agent", "infra"].map((role) => ({
    interface_id: role + "-mcp",
    transport: "mcp.stdio",
    audience: [role],
    status: "implemented",
    entrypoint_ref: "service.cjs --role " + role,
    operations:
      role === "agent"
        ? tools.map((t) => ({
            name: t.name,
            effect: t.read_only ? "read" : "write",
            caller: "agent",
          }))
        : [],
  })),
  state: {
    owner: "app",
    isolation_keys: ["run_id", "app_id"],
    seed_schema_ref: "schemas/seed.schema.json",
    snapshot_includes_assets: true,
    reset_scope: "app_instance",
    version_checks: "implemented",
    idempotent_writes: "implemented",
    concurrency_control: "Shared Core lock and optimistic epoch/revision check",
    commit_confirmation:
      "Core committed receipt and version; failed actions preserve business data",
    outbox_atomic_with_business_state: "unsupported",
  },
  events: {
    accepts: Object.keys(events).map((type) => ({
      type,
      schema_ref: "schemas/events.schema.json",
      status: "implemented",
    })),
    emits: [],
    trigger_owner: "task_and_infra",
  },
  shared_data: {
    identity_binding_ref: "fixtures/binding.json",
    account_model_ref: "schemas/seed.schema.json",
    cross_app_references: false,
    asset_catalog_refs: ["assets.catalog.json"],
  },
  gui_ref: "gui.json",
  notification_channels: [],
  subscriptions: {
    business_owner: "source_app",
    routing_owner: "infra",
    task_binding_required: true,
    preferences_seed_ref: null,
    status: "unsupported",
  },
  dependencies: { core_api: "1.2.0", required_apps: [], services: [] },
  extensions: [],
  asset_runtime: {
    implemented_descriptor_versions: ["pale.asset-descriptor.v1"],
    implemented_mime_types: [
      "image/png",
      "image/jpeg",
      "audio/mpeg",
      "audio/wav",
      "video/mp4",
      "application/json",
      "application/pdf",
      "text/plain",
      "text/calendar",
    ],
    implemented_storage_adapters: ["storage.file", "storage.inline"],
    max_assets: 64,
    max_bundle_bytes: 1048576,
  },
  messaging: { publishes: [], receives: [], envelope: "cloudevents/1.0" },
};
write("contribution/contribution.json", c);
write("contribution/assets.catalog.json", {
  schema_version: "pale.asset-catalog.v1",
  catalog_id: "pawstay-no-runtime-media",
  app_id: "pawstay",
  dataset_ref: "dataset.json",
  assets: [],
  extensions: [],
});
write("contribution/gui.json", {
  schema_version: "pale.gui.v1",
  status: "declared",
  surface_id: "pawstay-business",
  audience: ["reviewer"],
  state_connection: {
    app_ids: ["pawstay"],
    adapter: "pale.mcp_bridge",
    authoritative_state: "app_runtime",
  },
  routes: [
    "find-boarding",
    "search",
    "sitter",
    "my-pets",
    "stays-care",
    "timeline",
  ].map((route_id) => ({
    route_id,
    path: "/#/" + route_id,
    asset_bindings: [],
  })),
  content_policy: {
    untrusted_html: "text_only",
    svg: "disabled",
    remote_fetch: "disabled",
    remote_allowlist: [],
    missing_asset_behavior: "placeholder",
  },
  observation: {
    mechanism: "screen_observation",
    payload_policy: "visible_surface_only",
  },
  extensions: [
    {
      namespace: "pale.web",
      version: "1",
      required: false,
      data: {
        page: "gui/index.html",
        controller: "gui/src/app.js",
        style: "gui/style.css",
        root: "gui/public",
        audience: ["agent", "user"],
        host: "runtime/web/server.cjs",
        transport: "agent-mcp-bridge",
        status: "implemented",
      },
    },
  ],
});
module.exports = { instructions, caps, parameters, events };
