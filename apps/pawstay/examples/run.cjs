"use strict";
const assert = require("node:assert/strict"),
  { fixture, request, offer } = require("../tests/harness.cjs");
const f = fixture(),
  request_id = request(f);
assert.equal(
  f.data.requests.find((r) => r.id === request_id).status,
  "requested",
);
offer(f, request_id);
const receipt = f.act("confirm_offer", { id: "unit-offer" });
assert.ok(f.data.bookings.some((b) => b.id === receipt.id));
const care = f.call("pawstay.stay_get", { id: receipt.id }).booking.care;
console.log(
  JSON.stringify(
    {
      demonstration:
        "App-only domain functions; see tests/integration.cjs for actual MCP",
      request_id,
      receipt,
      accepted_care: care.map((c) => c.accepted.id),
    },
    null,
    2,
  ),
);
