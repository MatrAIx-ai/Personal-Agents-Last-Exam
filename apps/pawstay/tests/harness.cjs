"use strict";
// In-memory domain tests only. Real Core versions, policy and receipt tests are separate.
const plugin = require("../plugin.cjs"),
  D = require("../src/domain.cjs");
function fixture(
  seed = require("../fixtures/minimal.json"),
  now = "2026-01-01T00:00:00Z",
) {
  let data = D.copy(seed);
  const ctx = {
    app_id: "pawstay",
    virtual_now: now,
    binding: require("../fixtures/binding.json"),
  };
  plugin.validateSeed(ctx, data);
  return {
    ctx,
    get data() {
      return D.copy(data);
    },
    call(name, args = {}) {
      const out = plugin.handleTool(ctx, D.copy(data), name, args);
      plugin.validateSeed(ctx, out.data);
      data = out.data;
      return D.copy(out.result);
    },
    act(action, parameters) {
      const p = this.call("pawstay.preview", { action, parameters }).preview;
      return this.call("pawstay.commit", {
        action,
        parameters,
        preview_token: p.preview_token,
        confirmed: true,
      });
    },
    event(
      operation,
      payload,
      id = "unit-event-" + data.activity.length,
      at = ctx.virtual_now,
    ) {
      const nextCtx = { ...ctx, role: "infra", virtual_now: at },
        out = plugin.applyEvent(nextCtx, D.copy(data), {
          event_id: id,
          at,
          operation,
          payload,
        });
      plugin.validateSeed(nextCtx, out);
      data = out;
      ctx.virtual_now = at;
      return D.copy(data);
    },
  };
}
const interval = {
  start_at: "2026-01-10T12:00:00Z",
  end_at: "2026-01-12T12:00:00Z",
};
function request(f, provider_id = "provider-05", pet_ids = ["pet-01"]) {
  return f.act("booking_request", { provider_id, pet_ids, ...interval }).id;
}
function offer(
  f,
  request_id,
  provider_id = "provider-05",
  offer_id = "unit-offer",
) {
  f.event("pawstay.provider_decision", {
    request_id,
    provider_id,
    decision: "offered",
    offer_id,
    expires_at: "2026-01-02T00:00:00Z",
    reason: "Exact requested care accepted.",
  });
  return offer_id;
}
module.exports = { fixture, request, offer, interval };
