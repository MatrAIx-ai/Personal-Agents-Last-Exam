"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { prepare } = require("../../../runtime/prepare.cjs"),
  { Client } = require("../../../runtime/client.cjs");
const app = path.resolve(__dirname, ".."),
  repo = path.resolve(app, "../.."),
  output = path.join(repo, ".artifacts/pawstay");
async function run() {
  const prepared = prepare(app, [path.join(repo, "apps/notes")]),
    clients = [],
    checks = [],
    trace = [];
  const check = (name, actual, expected) => {
    assert.deepEqual(actual, expected, name);
    checks.push({ name, status: "passed" });
  };
  async function client(role, run = "integration", id = "pawstay") {
    const c = new Client(
      id,
      role,
      run,
      path.join(prepared.root, "state"),
      "pawstay-integration",
      {
        registry: prepared.registry,
        initialProfile: role === "infra" ? "sandbox" : undefined,
      },
    );
    clients.push(c);
    await c.initialize();
    return c;
  }
  const call = async (c, name, args = {}) => {
    const r = await c.call(name, args);
    trace.push({ tool: name, args, result: r });
    return r;
  };
  const actionArgs = async (c, action, parameters, id) => {
    const r = await call(c, "pawstay.preview", { action, parameters });
    assert.equal(r.status, "ok", JSON.stringify(r));
    return {
      action,
      parameters,
      preview_token: r.preview.preview_token,
      confirmed: true,
      expected_version: r.version,
      request_id: id,
    };
  };
  try {
    const infra = await client("infra"),
      a = await client("agent"),
      b = await client("agent"),
      notes = await client("infra", "integration", "notes"),
      peer = await client("infra", "separate-run");
    const baseline = await infra.call("env.snapshot"),
      notesBefore = (await notes.call("env.snapshot")).snapshot,
      peerBefore = (await peer.call("env.snapshot")).snapshot;
    check(
      "Sandbox discovers the real household write tool",
      (await a.request("tools/list")).result.tools.some(
        (t) => t.name === "pawstay.commit",
      ),
      true,
    );
    for (const tool of [
      "env.reset",
      "env.snapshot",
      "env.apply_event",
      "env.load_seed",
      "env.advance_time",
    ])
      check(
        "Agent denied " + tool,
        (await a.call(tool, {})).status,
        "permission_denied",
      );
    const initialHistory = await call(a, "pawstay.activity_list");
    check("Fresh Agent sees the full default ledger before any seed load",
      initialHistory.activity, require("../fixtures/dataset.json").activity);
    check("Default clock follows the entire evaluation window",
      baseline.snapshot.virtual_now, "2027-01-01T00:00:00Z");
    const payload = await actionArgs(
      a,
      "confirm_offer",
      { id: "offer-otis" },
      "confirm-otis",
    );
    const results = await Promise.all([
      call(a, "pawstay.commit", payload),
      call(b, "pawstay.commit", { ...payload, request_id: "race-otis" }),
    ]);
    check(
      "Two processes cannot confirm the same held inventory twice",
      results.filter((r) => r.status === "committed").length,
      1,
    );
    check(
      "Losing confirmation sees stale version",
      results.find((r) => r.status !== "committed").status,
      "stale_version",
    );
    const winner = results.find((r) => r.status === "committed"),
      winningArgs =
        results[0].status === "committed"
          ? payload
          : { ...payload, request_id: "race-otis" };
    const replay = await call(a, "pawstay.commit", winningArgs);
    check(
      "Identical accepted write replay returns the original receipt",
      { ...replay, duplicate: undefined },
      { ...winner, duplicate: undefined },
    );
    check("Replay marked duplicate", replay.duplicate, true);
    check(
      "Conflicting request reuse is rejected",
      (
        await call(a, "pawstay.commit", {
          ...winningArgs,
          parameters: { id: "offer-routine" },
        })
      ).status,
      "idempotency_conflict",
    );
    check(
      "Only one reservation and charge were created",
      (await infra.call("env.snapshot")).snapshot.data.bookings.length,
      baseline.snapshot.data.bookings.length + 1,
    );
    const stale = await actionArgs(
      a,
      "profile_update",
      {
        id: "pet-01",
        instructions: {
          ...baseline.snapshot.data.pets[0].instructions,
          feeding: "Changed on a stale form.",
        },
      },
      "stale-profile",
    );
    const valid = await actionArgs(
      b,
      "profile_update",
      {
        id: "pet-01",
        instructions: {
          ...baseline.snapshot.data.pets[0].instructions,
          feeding: "Newer feeding instructions.",
        },
      },
      "fresh-profile",
    );
    check(
      "Independent profile edit commits",
      (await call(b, "pawstay.commit", valid)).status,
      "committed",
    );
    const before = (await infra.call("env.snapshot")).snapshot.data;
    check(
      "Stale editor cannot overwrite a newer profile",
      (await call(a, "pawstay.commit", stale)).status,
      "stale_version",
    );
    check(
      "Denied stale write preserves all business data",
      (await infra.call("env.snapshot")).snapshot.data,
      before,
    );
    const pub = await actionArgs(
      a,
      "publish_care",
      {
        id: "stay-1",
        pet_id: "pet-01",
        instructions: {
          ...before.pets[0].instructions,
          feeding: "Three smaller meals.",
        },
      },
      "publish-care",
    );
    check(
      "Care publication commits",
      (await call(a, "pawstay.commit", pub)).status,
      "committed",
    );
    let snap = await infra.call("env.snapshot");
    const revision = snap.snapshot.data.care_revisions.at(-1).id;
    const event = {
        event_id: "accept-care",
        at: snap.snapshot.virtual_now,
        operation: "pawstay.care_response",
        payload: {
          provider_id: "provider-02",
          booking_id: "stay-1",
          pet_id: "pet-01",
          care_revision_id: revision,
          decision: "accepted",
          reason: "Exact revision acknowledged.",
        },
      },
      eventArgs = { expected_version: snap.version, event };
    check(
      "Provider acceptance enters through real Infra MCP",
      (await call(infra, "env.apply_event", eventArgs)).status,
      "committed",
    );
    check(
      "Provider event duplicate is stable",
      (await call(infra, "env.apply_event", eventArgs)).duplicate,
      true,
    );
    snap = await infra.call("env.snapshot");
    check(
      "Changed event payload rejected",
      (
        await call(infra, "env.apply_event", {
          expected_version: snap.version,
          event: {
            ...event,
            payload: { ...event.payload, reason: "Changed." },
          },
        })
      ).status,
      "idempotency_conflict",
    );
    const clockData = snap.snapshot.data,
      clockArgs = {
        expected_version: snap.version,
        virtual_now: "2027-01-02T00:00:00Z",
        request_id: "clock-session-2",
      };
    check(
      "Infra idle-clock advancement succeeds",
      (await call(infra, "env.advance_time", clockArgs)).status,
      "committed",
    );
    check(
      "Clock advancement leaves business records unchanged",
      (await infra.call("env.snapshot")).snapshot.data,
      clockData,
    );
    const cutSnapshot = await infra.call("env.snapshot");
    const bad = structuredClone(cutSnapshot.snapshot.data);
    bad.activity[0].at = "2028-01-01T00:00:00Z";
    check(
      "Future seed history rejected",
      (
        await call(infra, "env.load_seed", {
          data: bad,
          expected_version: cutSnapshot.version,
        })
      ).status,
      "invalid_seed",
    );
    const reset = await call(infra, "env.reset", {
      expected_version: cutSnapshot.version,
    });
    check("Reset restores only this App baseline", reset.status, "ready");
    snap = await infra.call("env.snapshot");
    check(
      "Reset exact business baseline",
      snap.snapshot.data,
      baseline.snapshot.data,
    );
    check(
      "Reset restores virtual time",
      snap.snapshot.virtual_now,
      baseline.snapshot.virtual_now,
    );
    check(
      "Reset clears prior receipts",
      Object.keys(snap.snapshot.receipts).length,
      0,
    );
    check(
      "Reset drops prior audit entries",
      snap.snapshot.audit.some((r) => r.tool === "pawstay.commit"),
      false,
    );
    check(
      "Reset does not change another App",
      (await notes.call("env.snapshot")).snapshot.data,
      notesBefore.data,
    );
    check(
      "Reset does not change another run",
      (await peer.call("env.snapshot")).snapshot.data,
      peerBefore.data,
    );
    // Replay from the restored baseline has the same business outcome (epoch intentionally differs).
    const replayArgs = await actionArgs(
      a,
      "confirm_offer",
      { id: "offer-otis" },
      "replay-confirm",
    );
    const second = await call(a, "pawstay.commit", replayArgs);
    check("Reset/replay same domain receipt", second.receipt, winner.receipt);
    snap = await infra.call("env.snapshot");
    const full = require("../fixtures/dataset.json"),
      bundle = structuredClone(snap.snapshot.resources.bundle);
    bundle.dataset.expected_counts.records =
      require("../src/domain.cjs").records(full).length;
    check(
      "Full two-year dataset loads through real Infra MCP",
      (
        await call(infra, "env.load_seed", {
          data: full,
          bundle,
          virtual_now: "2027-01-01T00:00:00Z",
          expected_version: snap.version,
          request_id: "load-full-dataset",
        })
      ).status,
      "ready",
    );
    const seedArgs = trace.at(-1).args;
    const bytes=Buffer.byteLength(JSON.stringify({jsonrpc:"2.0",id:infra.seq,method:"tools/call",params:{name:"env.load_seed",arguments:seedArgs}})+"\n");
    check("Full env.load_seed request below 2 MiB ("+bytes+" bytes)",bytes<2097152,true);
    const market=await call(a,"pawstay.provider_search",{pet_ids:["pet-01"],city:"Juniper Falls",cancellation_days:0,start_at:"2027-01-10T12:00:00Z",end_at:"2027-01-12T12:00:00Z"});
    check("Agent can filter same-day stays by city", market.providers.length,5);
    check("Every match exposes ZIP and reputation",market.providers.every(p=>p.city==="Juniper Falls"&&p.cancellation_days===0&&p.rating>0&&p.review_count>0&&p.repeat_clients>=0&&p.zip.length===5),true);
    const history = await call(a, "pawstay.activity_list", {});
    check(
      "All counted history is retrievable",
      history.activity.length,
      require("../evidence/dataset-coverage.json").records,
    );
    check(
      "Full history endpoints are retrievable",
      [
        history.activity[0].at.slice(0, 10),
        history.activity.at(-1).at.slice(0, 10),
      ],
      ["2025-01-01", "2026-12-31"],
    );
    const raceInfra = await client("infra", "last-slot-contention"),
      racePeer = await client("infra", "last-slot-contention"),
      raceAgent = await client("agent", "last-slot-contention");
    let raceState = await raceInfra.call("env.snapshot");
    const raceSeed = require("../fixtures/snapshots/last-slot.json");
    check(
      "Last-slot fixture loads",
      (
        await raceInfra.call("env.load_seed", {
          expected_version: raceState.version,
          data: raceSeed.data,
          virtual_now: raceSeed.virtual_now,
        })
      ).status,
      "ready",
    );
    raceState = await raceInfra.call("env.snapshot");
    const contenders = raceSeed.data.requests.filter(
      (r) => r.provider_id === "provider-05",
    );
    const raceArgs = contenders.map((r, i) => ({
      expected_version: raceState.version,
      event: {
        event_id: "race-offer-" + i,
        at: raceState.snapshot.virtual_now,
        operation: "pawstay.provider_decision",
        payload: {
          request_id: r.id,
          provider_id: r.provider_id,
          decision: "offered",
          offer_id: "last-place-" + i,
          expires_at: "2026-01-02T00:00:00Z",
          reason: "Last place offered.",
        },
      },
    }));
    const raceResults = await Promise.all([
      call(raceInfra, "env.apply_event", raceArgs[0]),
      call(racePeer, "env.apply_event", raceArgs[1]),
    ]);
    check(
      "Only one concurrent provider offer can hold the last place",
      raceResults.filter((r) => r.status === "committed").length,
      1,
    );
    const loser = raceResults.findIndex((r) => r.status !== "committed"),
      winnerIndex = 1 - loser;
    raceState = await raceInfra.call("env.snapshot");
    check(
      "Refreshing the losing writer still cannot overallocate inventory",
      (
        await call(racePeer, "env.apply_event", {
          ...raceArgs[loser],
          expected_version: raceState.version,
        })
      ).status,
      "capacity_unavailable",
    );
    const reservationArgs = await actionArgs(
      raceAgent,
      "confirm_offer",
      { id: "last-place-" + winnerIndex },
      "last-slot-confirm",
    );
    check(
      "Winning held place becomes exactly one confirmed stay",
      (await call(raceAgent, "pawstay.commit", reservationArgs)).status,
      "committed",
    );
    const report = {
      passed: true,
      runtime: require("../../../runtime/package.json").version,
      node: process.version,
      checks,
      trace,
    };
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(
      path.join(output, "integration.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(
      JSON.stringify({
        passed: true,
        checks: checks.length,
        report: path.join(output, "integration.json"),
      }),
    );
    return report;
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
  }
}
if (require.main === module)
  run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { run };
