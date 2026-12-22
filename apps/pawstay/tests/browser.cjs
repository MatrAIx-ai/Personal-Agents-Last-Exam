"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const { chromium } = require("playwright"),
  { prepare } = require("../../../runtime/prepare.cjs"),
  { Client } = require("../../../runtime/client.cjs"),
  { start } = require("../../../runtime/web/server.cjs");
const app = path.resolve(__dirname, ".."),
  repo = path.resolve(app, "../.."),
  artifact = path.join(repo, ".artifacts/pawstay"),
  screens = path.join(app, "evidence/screenshots");
async function run() {
  const prepared = prepare(app),
    hosts = [],
    clients = [],
    browser = await chromium.launch({ headless: true }),
    checks = [],
    steps = [],
    errors = [],
    viewport = { width: 1440, height: 1000 };
  fs.mkdirSync(screens, { recursive: true });
  const check = (name, actual, expected) => {
    assert.deepEqual(actual, expected, name);
    checks.push({ name, status: "passed" });
  };
  const shot = async (page, file, action, observed) => {
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await Promise.all(Array.from(document.images, (image) => image.decode()));
    });
    await page.screenshot({ path: path.join(screens, file + ".png") });
    steps.push({
      file: "screenshots/" + file + ".png",
      run: pageRuns.get(page),
      viewport: page.viewportSize(),
      action,
      observed,
    });
  };
  const pageRuns = new Map();
  async function setup(run, profile = "sandbox") {
    const host = await start({
      app: "pawstay",
      registry: prepared.registry,
      run,
      stateDir: path.join(prepared.root, "state"),
      profile,
    });
    hosts.push(host);
    const infra = new Client(
        "pawstay",
        "infra",
        run,
        host.stateDir,
        "pawstay-browser-evidence",
        { registry: prepared.registry },
      ),
      agent = new Client(
        "pawstay",
        "agent",
        run,
        host.stateDir,
        "pawstay-browser-peer",
        { registry: prepared.registry },
      );
    clients.push(infra, agent);
    await infra.initialize();
    await agent.initialize();
    const page = await browser.newPage({ viewport });
    pageRuns.set(page, run);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(host.accessUrl);
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    return { host, infra, agent, page };
  }
  const nav = async (page, label) => {
    await page
      .getByRole("navigation")
      .getByRole("button", { name: label, exact: true })
      .click();
  };
  const saved = async (page) => {
    await page.locator("dialog").waitFor({ state: "hidden" });
    await page.getByRole("status").filter({ hasText: "Saved" }).waitFor();
  };
  const confirm = async (page) => {
    await page.locator("dialog button[type=submit]").click();
    await saved(page);
  };
  const event = async (infra, operation, payload, id, at) => {
    const s = await infra.call("env.snapshot"),
      r = await infra.call("env.apply_event", {
        expected_version: s.version,
        event: {
          event_id: id,
          at: at || s.snapshot.virtual_now,
          operation,
          payload,
        },
      });
    assert.equal(r.status, "committed", JSON.stringify(r));
    return r;
  };
  const commit = async (agent, action, parameters, id) => {
    const p = await agent.call("pawstay.preview", { action, parameters });
    assert.equal(p.status, "ok");
    const r = await agent.call("pawstay.commit", {
      action,
      parameters,
      preview_token: p.preview.preview_token,
      expected_version: p.version,
      confirmed: true,
      request_id: id,
    });
    assert.equal(r.status, "committed", JSON.stringify(r));
    return r;
  };
  try {
    const { page, infra, agent } = await setup("browser-workflows");
    await nav(page, "My pets");
    await shot(
      page,
      "01-profile-start",
      "Open My pets",
      "Maple’s current non-clinical profile is visible.",
    );
    await page
      .getByRole("button", { name: "Edit care profile", exact: true })
      .click();
    await page
      .getByLabel("Feeding instructions", { exact: true })
      .fill("Breakfast 08:00 and dinner 18:00; use the labelled scoop.");
    await shot(
      page,
      "02-profile-edit",
      "Edit Feeding instructions",
      "Editable household profile; stay care remains separate.",
    );
    await page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await page.getByRole("button", { name: /Confirm edit/ }).waitFor();
    await shot(
      page,
      "03-profile-preview",
      "Review changes",
      "Target, instructions and no-effect-on-stays warning shown before confirmation.",
    );
    await confirm(page);
    await shot(
      page,
      "04-profile-saved",
      "Confirm profile edit",
      "Updated feeding instructions are visible.",
    );
    let snap = await infra.call("env.snapshot");
    check(
      "GUI profile write agrees with real MCP state",
      snap.snapshot.data.pets[0].instructions.feeding,
      "Breakfast 08:00 and dinner 18:00; use the labelled scoop.",
    );
    const accepted = snap.snapshot.data.bookings.find((b) => b.id === "stay-1")
      .accepted_plans[0].care_revision_id;
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    check(
      "Reload retains the GUI profile write",
      await page
        .locator(".detail")
        .innerText()
        .then((t) => t.includes("use the labelled scoop.")),
      true,
    );
    check(
      "Profile write preserves previously accepted care",
      snap.snapshot.data.care_revisions
        .find((r) => r.id === accepted)
        .instructions.feeding.includes("labelled scoop"),
      false,
    );
    await nav(page, "Find boarding");
    await page
      .getByRole("button", { name: "Search providers", exact: true })
      .click();
    await page.locator(".listing").first().waitFor();
    await shot(
      page,
      "05-search-results",
      "Search for boarding in Cedar Bay",
      "Twenty numbered results and the fee note appear.",
    );
    await page.locator('[data-record-id="provider-05"]').click();
    await page
      .locator(".detail")
      .getByText("Stay estimate", { exact: true })
      .waitFor();
    await page.reload();
    await page.locator(".months").waitFor();
    check(
      "Dedicated sitter URL restores both calendar months",
      [page.url().includes("#/sitter?"), await page.locator(".dates").count()],
      [true, 2],
    );
    check(
      "Sitter price card includes the fee and total",
      await page
        .locator(".detail")
        .innerText()
        .then((t) => t.includes("$14.96") && t.includes("$150.96")),
      true,
    );
    await shot(
      page,
      "05-search-provider",
      "Search dates and select Fern Cottage",
      "Availability, capabilities, per-night and stay prices are visible.",
    );
    await page
      .getByRole("button", { name: "Request this stay", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Confirm request overnight boarding/ })
      .waitFor();
    await shot(
      page,
      "06-request-preview",
      "Request this stay",
      "Request preview explicitly says it is not a reservation or charge.",
    );
    await confirm(page);
    snap = await infra.call("env.snapshot");
    const requested = snap.snapshot.data.requests.at(-1);
    check(
      "GUI request has no premature reservation",
      snap.snapshot.data.bookings.some((b) => b.id === requested.booking_id),
      false,
    );
    await shot(
      page,
      "07-request-pending",
      "Confirm the request",
      "Pending request shown; provider decision is still required.",
    );
    await event(
      infra,
      "pawstay.provider_decision",
      {
        request_id: requested.id,
        provider_id: "provider-05",
        decision: "offered",
        offer_id: "browser-offer",
        expires_at: "2027-01-02T00:00:00Z",
        reason: "The requested room and exact care plan are available.",
      },
      "browser-provider-offer",
    );
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page.locator('[data-record-id="browser-offer"]').click();
    await shot(
      page,
      "08-provider-offer",
      "Refresh after trusted provider offer",
      "Offer amount and expiry are visible; no booking yet.",
    );
    await page
      .getByRole("button", { name: "Confirm offer", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Confirm confirm provider offer/ })
      .waitFor();
    await shot(
      page,
      "09-confirm-offer-preview",
      "Confirm offer",
      "Exact instruction revision and full simulated charge reviewed.",
    );
    await confirm(page);
    await shot(
      page,
      "10-reservation-confirmed",
      "Confirm the provider offer",
      "Reservation is confirmed; actual arrival remains unrecorded.",
    );
    snap = await infra.call("env.snapshot");
    const newStay = snap.snapshot.data.bookings.find(
      (b) => b.id === requested.booking_id,
    );
    check(
      "GUI confirmation creates an authoritative reservation",
      newStay.status,
      "confirmed",
    );
    check(
      "Confirmation does not fake provider arrival",
      newStay.check_ins.length,
      0,
    );
    await page.locator('[data-record-id="stay-1"]').click();
    await shot(
      page,
      "11-care-start",
      "Select the original Maple reservation",
      "Accepted revision is distinct from the editable profile.",
    );
    await page
      .getByRole("button", { name: "Propose care for Maple", exact: true })
      .click();
    await page
      .getByLabel("Feeding instructions", { exact: true })
      .fill("Three smaller meals at 08:00, 13:00 and 18:00.");
    await page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await page.getByRole("button", { name: /Confirm propose/ }).waitFor();
    await shot(
      page,
      "12-care-preview",
      "Review revised stay instructions",
      "Publication warning preserves previous accepted instructions.",
    );
    await confirm(page);
    await shot(
      page,
      "13-care-unresolved",
      "Confirm publication",
      "Reservation still confirmed; latest care revision is pending and unresolved.",
    );
    snap = await infra.call("env.snapshot");
    const revision = snap.snapshot.data.care_revisions.at(-1).id;
    check(
      "GUI publication does not accept on behalf of provider",
      snap.snapshot.data.bookings.find((b) => b.id === "stay-1")
        .accepted_plans[0].care_revision_id,
      accepted,
    );
    await event(
      infra,
      "pawstay.care_response",
      {
        provider_id: "provider-02",
        booking_id: "stay-1",
        pet_id: "pet-01",
        care_revision_id: revision,
        decision: "accepted",
        reason: "This exact meal revision is accepted.",
      },
      "browser-care-accept",
    );
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page
      .locator(".detail")
      .locator(`[data-accepted-revision="${revision}"]`)
      .waitFor();
    await shot(
      page,
      "14-care-accepted",
      "Refresh after provider acknowledgment",
      "Exact new revision is accepted.",
    );
    await page
      .getByRole("button", { name: "Request extension", exact: true })
      .click();
    await page
      .getByLabel("New pick-up date", { exact: true })
      .fill("2027-01-08");
    await page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Confirm request extension/ })
      .waitFor();
    await shot(
      page,
      "15-extension-preview",
      "Request two additional nights",
      "Only the added interval and cost are shown; existing stay is preserved.",
    );
    await confirm(page);
    snap = await infra.call("env.snapshot");
    const extension = snap.snapshot.data.requests.at(-1);
    check(
      "Pending GUI extension preserves original end date",
      snap.snapshot.data.bookings.find((b) => b.id === "stay-1").end_at,
      "2027-01-06T12:00:00Z",
    );
    await shot(
      page,
      "16-extension-pending",
      "Confirm extension request",
      "Waiting for the provider; original checkout remains unchanged.",
    );
    await event(
      infra,
      "pawstay.provider_decision",
      {
        request_id: extension.id,
        provider_id: "provider-02",
        decision: "rejected",
        reason: "No available room for the extra nights.",
      },
      "browser-extension-rejected",
    );
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page.locator('[data-record-id="' + extension.id + '"]').click();
    await shot(
      page,
      "17-extension-rejected",
      "Refresh after provider rejection",
      "Rejection is visible without cancelling or extending the original stay.",
    );
    await page.locator('[data-record-id="stay-1"]').click();
    await page
      .getByRole("button", { name: "Cancel reservation", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Confirm cancel reservation/ })
      .waitFor();
    check(
      "Confirmation dialog never renders a missing value as literal null",
      /(^|\n)null(\n|$)/.test(await page.locator("dialog").innerText()),
      false,
    );
    await shot(
      page,
      "18-cancel-preview",
      "Cancel reservation",
      "Cancellation cutoff, retained amount, refund and uncovered interval are visible.",
    );
    await page.getByRole("button", { name: "Close", exact: true }).click();
    check(
      "Abandoning cancellation preview has no effect",
      (await infra.call("env.snapshot")).snapshot.data.bookings.find(
        (b) => b.id === "stay-1",
      ).status,
      "confirmed",
    );
    await page
      .getByRole("button", { name: "Cancel reservation", exact: true })
      .click();
    await page
      .getByRole("button", { name: /Confirm cancel reservation/ })
      .waitFor();
    await confirm(page);
    await shot(
      page,
      "19-cancelled",
      "Confirm cancellation",
      "Cancelled reservation with original and reversing charge entries.",
    );
    await nav(page, "My pets");
    await page
      .getByRole("button", { name: "Edit care profile", exact: true })
      .click();
    await page
      .getByLabel("Feeding instructions", { exact: true })
      .fill("This stale value must never win.");
    await page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await page.getByRole("button", { name: /Confirm edit/ }).waitFor();
    snap = await infra.call("env.snapshot");
    await commit(
      agent,
      "profile_update",
      {
        id: "pet-01",
        instructions: {
          ...snap.snapshot.data.pets[0].instructions,
          feeding: "Independent MCP update wins.",
        },
      },
      "browser-stale-peer",
    );
    await page.locator("dialog button[type=submit]").click();
    await page.locator(".form-error[data-code=stale_version]").waitFor();
    await shot(
      page,
      "20-stale-error",
      "Submit an already-previewed form after an independent MCP write",
      "Backend stale-version error is visible; newer state is retained.",
    );
    check(
      "GUI stale write cannot overwrite newer MCP state",
      (await infra.call("env.snapshot")).snapshot.data.pets[0].instructions
        .feeding,
      "Independent MCP update wins.",
    );
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page
      .getByRole("button", { name: "Edit care profile", exact: true })
      .click();
    await page
      .getByLabel("Daily exercise minutes", { exact: true })
      .fill("999");
    await page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await page.locator(".form-error[data-code=invalid_arguments]").waitFor();
    await shot(
      page,
      "21-invalid-error",
      "Try an out-of-contract exercise amount",
      "Validation error stays visible without false success.",
    );
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await event(
      infra,
      "pawstay.check_in",
      { provider_id: "provider-05", booking_id: newStay.id, pet_id: "pet-01" },
      "browser-check-in",
      "2027-01-10T12:00:00Z",
    );
    await event(
      infra,
      "pawstay.care_update",
      {
        provider_id: "provider-05",
        booking_id: newStay.id,
        pet_id: "pet-01",
        note: "Ate breakfast, walked in the courtyard and settled in the quiet room.",
      },
      "browser-care-note",
      "2027-01-10T13:00:00Z",
    );
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page
      .getByRole("status")
      .filter({ hasText: /Jan 10, 2027, 13:00/ })
      .waitFor();
    await nav(page, "Stays & care");
    await page.locator('[data-record-id="' + newStay.id + '"]').click();
    await shot(
      page,
      "22-provider-service",
      "Refresh after provider arrival and care events",
      "Actual service now comes from provider-recorded events.",
    );
    await nav(page, "Timeline");
    await page.locator("#records .record").first().waitFor();
    await page.locator("#records .record").first().click();
    await page
      .locator(".detail")
      .getByText(/Ate breakfast, walked in the courtyard/)
      .waitFor();
    await shot(
      page,
      "23-timeline",
      "Open the latest provider care update",
      "Provider assertion, occurrence time and care note are inspectable.",
    );
    await event(
      infra,
      "pawstay.checkout",
      { provider_id: "provider-05", booking_id: newStay.id, pet_id: "pet-01" },
      "browser-checkout",
      "2027-01-12T12:00:00Z",
    );
    await page.reload();
    await page.getByRole("status").filter({ hasText: "Updated" }).waitFor();
    await page
      .getByRole("status")
      .filter({ hasText: /Jan 12, 2027/ })
      .waitFor();
    await nav(page, "Stays & care");
    await page.locator("#records summary").click();
    await page.locator('[data-record-id="' + newStay.id + '"]').click();
    await shot(
      page,
      "26-provider-checkout",
      "Refresh after actual provider checkout",
      "Completed stay retains its provider-recorded arrival and departure.",
    );
    check(
      "GUI service completion agrees with provider MCP state",
      (await infra.call("env.snapshot")).snapshot.data.bookings.find(
        (b) => b.id === newStay.id,
      ).status,
      "completed",
    );
    const forbidden = await page.evaluate(async () => {
      const s = await fetch("/session").then((r) => r.json());
      const r = await fetch("/api/call", {
        method: "POST",
        headers: { "content-type": "application/json", "x-pale-csrf": s.csrf },
        body: JSON.stringify({ name: "env.snapshot", arguments: {} }),
      });
      return r.status;
    });
    check(
      "Browser backend denies a directly guessed management call",
      forbidden,
      403,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await nav(page, "My pets");
    await shot(
      page,
      "24-mobile-profile",
      "Open My pets at a narrow viewport",
      "Navigation and care details remain usable.",
    );
    check(
      "No horizontal overflow on mobile",
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    const { page: routes } = await setup("browser-routes");
    await routes.goto(routes.url().split("#")[0] + "#/my-pets");
    const petTitle = routes.locator(".detail h2");
    await petTitle.filter({ hasText: "Maple" }).waitFor();
    await routes.locator('[data-record-id="pet-02"]').click();
    await nav(routes, "Stays & care");
    const filter = routes.getByLabel("Filter visible records");
    await filter.fill("Otis");
    const mapleStay = routes.locator('[data-record-id="stay-1"]');
    const otisOffer = routes.locator('[data-record-id="offer-otis"]');
    check(
      "Stays search hides Maple and keeps the Otis offer",
      [await mapleStay.count(), await otisOffer.count()],
      [0, 1],
    );
    await routes.goBack();
    await petTitle.filter({ hasText: "Otis" }).waitFor();
    await routes.reload();
    await petTitle.filter({ hasText: "Otis" }).waitFor();
    check(
      "Deep link, Back and reload preserve the selected dog",
      await petTitle.innerText(),
      "Otis",
    );
    await routes.goForward();
    await otisOffer.waitFor();
    check(
      "Forward restores the Stays query",
      await filter.inputValue(),
      "Otis",
    );
    await filter.fill("unmatched-household");
    await routes.getByRole("button", { name: "Clear search" }).click();
    check(
      "Clearing an empty search restores active stays",
      await mapleStay.count(),
      1,
    );
    await nav(routes, "Timeline");
    await routes.getByRole("button", { name: "Older" }).click();
    await routes
      .locator(".pager span")
      .filter({ hasText: /^2 \/ / })
      .waitFor();
    await routes.reload();
    await routes
      .locator(".pager span")
      .filter({ hasText: /^2 \/ / })
      .waitFor();
    await routes.getByRole("button", { name: "Newer" }).click();
    await routes
      .locator(".pager span")
      .filter({ hasText: /^1 \/ / })
      .waitFor();
    check(
      "Timeline pagination survives reload and returns to the latest page",
      await routes.locator("#records .record").count(),
      12,
    );
    for (const width of [1280, 390]) {
      await routes.setViewportSize({
        width,
        height: width === 390 ? 844 : 900,
      });
      for (const [slug, label] of Object.entries({
        boarding: "Find boarding",
        pets: "My pets",
        stays: "Stays & care",
        timeline: "Timeline",
      })) {
        await nav(routes, label);
        await routes.locator(".detail h2").first().waitFor();
        if (slug === "boarding") {
          await shot(
            routes,
            "home-" + width,
            "Open the home search",
            "Service, city, dates and dog controls are available.",
          );
          await routes
            .getByRole("button", { name: "Search providers" })
            .click();
          await routes.locator(".listing").first().waitFor();
        }
        await shot(
          routes,
          slug + "-" + width,
          "Open " + label + " at " + width + "px",
          "Local images decoded and the page fits the viewport.",
        );
        check(
          label + " fits " + width + "px and loads local imagery",
          await routes.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              document.images.length > 0 &&
              Array.from(document.images).every(
                (i) =>
                  i.naturalWidth > 0 &&
                  new URL(i.src).origin === location.origin,
              ),
          ),
          true,
        );
      }
    }
    await nav(routes, "Find boarding");
    await routes.getByRole("button", { name: "Search providers" }).click();
    await routes.locator("summary[aria-label=Filters]").click();
    await routes.getByLabel("No resident dogs").check();
    check(
      "Resident-dog filter removes Willow House",
      await routes.locator('[data-record-id="provider-01"]').count(),
      0,
    );
    await routes.getByRole("button", { name: "Done", exact: true }).click();
    await routes.locator('[data-record-id="provider-02"]').click();
    await routes.locator(".months").waitFor();
    await routes.setViewportSize({ width: 1280, height: 900 });
    await shot(
      routes,
      "sitter-1280",
      "Inspect the sitter on desktop",
      "Calendar and price card fit at 1280px.",
    );
    await routes.setViewportSize({ width: 390, height: 844 });
    await shot(
      routes,
      "sitter-390",
      "Open a sitter from filtered results",
      "Standalone page includes calendar, terms and price.",
    );
    check(
      "Sitter page fits a phone",
      await routes.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await routes.goBack();
    await routes.locator(".listing").first().waitFor();
    check(
      "Back preserves the filter",
      await routes.getByLabel("No resident dogs").isChecked(),
      true,
    );
    await routes.setViewportSize({ width: 1280, height: 900 });
    const openFilters = () =>
      routes.locator("summary[aria-label=Filters]").click();
    const clearFilters = async () => {
      await openFilters();
      await routes
        .getByRole("button", { name: "Clear filters", exact: true })
        .click();
    };
    const searchIn = async (value, heading) => {
      await routes.getByLabel("City, neighborhood or ZIP").fill(value);
      await routes.getByRole("button", { name: "Search providers" }).click();
      await routes
        .getByRole("heading", { name: heading, exact: true })
        .waitFor({ timeout: 7000 });
    };
    await clearFilters();
    await searchIn("Juniper Falls", "20 boarding sitters in Juniper Falls");
    check(
      "City switches to a distinct set of sitters",
      await routes.locator(".listing").count(),
      20,
    );
    await openFilters();
    await routes
      .getByLabel("Cancellation policy", { exact: true })
      .selectOption("0");
    check(
      "Same-day policy returns five sitters in Juniper Falls",
      await routes.locator(".listing").count(),
      5,
    );
    await routes
      .getByLabel("Nightly price", { exact: true })
      .selectOption("Under $50");
    const under = await routes.locator(".listing").count();
    await routes.reload();
    await routes.locator(".listing").first().waitFor({ timeout: 7000 });
    check(
      "Policy and price filters survive reload",
      under > 0 &&
        under < 5 &&
        (await routes.locator(".listing").count()) === under,
      true,
    );
    await clearFilters();
    await searchIn("00012", "5 boarding sitters in Maple Sound");
    await routes.locator(".result-line .heart").first().click();
    await routes.locator(".listing").first().click();
    await routes.locator(".gallery").waitFor();
    check(
      "Saved heart and review summary follow the sitter",
      await routes
        .locator(
          ".profile-heading .heart[aria-pressed=true], .profile-heading .reputation",
        )
        .count(),
      2,
    );
    await routes
      .getByRole("button", { name: "View photo 3", exact: true })
      .click();
    await routes.getByRole("button", { name: "Next photo" }).click();
    check(
      "Full gallery advances",
      await routes
        .locator(".viewer")
        .innerText()
        .then((t) => t.includes("4 / 5")),
      true,
    );
    await routes.getByRole("button", { name: "Close gallery" }).click();
    for (const label of ["Pets this sitter can host", "All services (1)"])
      await routes.getByText(label, { exact: true }).click();
    check(
      "Service and pet details expand",
      await routes.locator("#records details[open]").count(),
      2,
    );
    check(
      "Gallery includes four scene tiles and a sitter portrait",
      await routes.locator(".gallery button [role=img]").count(),
      5,
    );
    await shot(
      routes,
      "27-zip-profile",
      "Select a sitter by ZIP",
      "Summary, gallery and both expanded sections are visible.",
    );
    await routes.getByRole("button", { name: "See more sitters" }).click();
    check(
      "Return to the original ZIP matches",
      await routes.locator(".listing").count(),
      5,
    );
    await routes.locator(".result-guide button").first().click();
    check(
      "Neighborhood buttons update the search location",
      await routes.getByLabel("City, neighborhood or ZIP").inputValue(),
      "West Bluff",
    );
    await routes.locator(".result-guide button").first().click();
    await routes
      .locator(".listing")
      .filter({ hasText: "✓ Available" })
      .first()
      .click();
    await routes.getByRole("button", { name: "Contact", exact: true }).click();
    check(
      "Contact opens the existing request workflow",
      await routes.locator("dialog[open]").count(),
      1,
    );
    await routes.keyboard.press("Escape");
    const restricted = await setup("browser-denied", "scenario");
    await nav(restricted.page, "My pets");
    await restricted.page
      .getByRole("button", { name: "Edit care profile", exact: true })
      .click();
    await restricted.page
      .getByLabel("Feeding instructions", { exact: true })
      .fill("This read-only write must be denied.");
    await restricted.page
      .getByRole("button", { name: "Review changes", exact: true })
      .click();
    await restricted.page
      .getByRole("button", { name: /Confirm edit/ })
      .waitFor();
    await restricted.page.locator("dialog button[type=submit]").click();
    await restricted.page
      .locator(".form-error[data-code=request_failed]")
      .waitFor();
    await shot(
      restricted.page,
      "25-denied-write",
      "Try profile confirmation in the scenario read-only policy",
      "Backend denial is visible; hidden management access is never granted.",
    );
    check(
      "Read-only GUI cannot change business records",
      (await restricted.infra.call("env.snapshot")).snapshot.data.pets[0]
        .instructions.feeding,
      require("../fixtures/dataset.json").pets[0].instructions.feeding,
    );
    check("Browser JavaScript errors", errors, []);
    const report = {
      passed: true,
      app_version: "1.0.0",
      host_revision: execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: repo,
        encoding: "utf8",
      }).trim(),
      source_state:
        "Exact implementation source identified by normalized source hash; see evidence/manifest.json for commit correlation.",
      app_source_sha256: require("../scripts/evidence.cjs").sourceManifest()
        .sha256,
      browser: browser.version(),
      playwright: require("playwright/package.json").version,
      node: process.version,
      viewport,
      run: "browser-workflows",
      account: "household-01",
      checks,
      steps,
      errors,
    };
    fs.mkdirSync(artifact, { recursive: true });
    fs.writeFileSync(
      path.join(artifact, "browser.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    fs.writeFileSync(
      path.join(app, "evidence/browser-report.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(
      JSON.stringify({
        passed: true,
        checks: checks.length,
        screenshots: steps.length,
        browser: report.browser,
      }),
    );
    return report;
  } finally {
    await browser.close();
    await Promise.allSettled(clients.map((c) => c.close()));
    await Promise.allSettled(hosts.map((h) => h.close()));
    prepared.cleanup();
  }
}
if (require.main === module)
  run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { run };
