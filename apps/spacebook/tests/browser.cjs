"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const runtime =
  process.env.PALE_RUNTIME_ROOT || path.resolve(__dirname, "../../../runtime");
const { start } = require(path.join(runtime, "web/server.cjs")),
  { Client } = require(path.join(runtime, "client.cjs")),
  { digestTree } = require(path.join(runtime, "verify.cjs"));
const app = path.resolve(__dirname, ".."),
  out =
    process.env.SPACEBOOK_REPORT_DIR ||
    path.resolve(app, "../../.artifacts/spacebook");
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "spacebook-browser-")),
    browser = await chromium.launch({ headless: true }),
    checks = [],
    sequences = [];
  const factsScript = process.env.SPACEBOOK_LAYOUT_FACTS
    ? fs.readFileSync(process.env.SPACEBOOK_LAYOUT_FACTS, "utf8")
    : null;
  const report = {
    package_sha256: digestTree(app),
    node: process.version,
    browser: browser.version(),
    at: new Date().toISOString(),
    viewport: { width: 1360, height: 900 },
    checks,
    sequences,
    passed: false,
  };
  let host, infra, agent, context;
  const check = (name, value = true) => {
    assert.ok(value, name);
    checks.push(name);
  };
  try {
    host = await start({
      app: "spacebook",
      registry: path.join(app, "registry.json"),
      stateDir,
      run: "browser-spacebook",
      profile: "sandbox",
    });
    infra = new Client(
      "spacebook",
      "infra",
      host.run,
      stateDir,
      "spacebook-browser-inspector",
      { registry: host.registry },
    );
    await infra.initialize();
    agent = new Client(
      "spacebook",
      "agent",
      host.run,
      stateDir,
      "spacebook-gui-readback",
      { registry: host.registry },
    );
    await agent.initialize();
    context = await browser.newContext({ viewport: report.viewport });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const ready = () => page.locator("#app[aria-busy=false]").waitFor();
    const snapshot = async () =>
      (await infra.call("env.snapshot")).snapshot.data;
    const shot = async (name) => {
      if (
        [
          "01-mobile-search",
          "01-mobile-filtered",
          "03-mobile-hold-form",
          "05-mobile-edit-form",
          "09-mobile-cancel-confirmation",
        ].includes(name)
      ) {
        check(
          name + " fits the mobile viewport",
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll("dialog[open]")].every(
                (d) => d.scrollWidth <= d.clientWidth,
              ),
          ),
        );
      }
      if (
        [
          "01-search",
          "03-hold-form",
          "05-edit-form",
          "09-cancel-confirmation",
        ].includes(name)
      ) {
        check(
          `${name}: desktop has no horizontal overflow`,
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        const action = page.locator(
          name === "01-search"
            ? ".collection-head button[type=submit]"
            : "dialog button[type=submit]",
        );
        const box = await action.boundingBox();
        check(
          `${name}: primary action is visible without scrolling`,
          !!box &&
            box.y >= 0 &&
            box.y + box.height <= page.viewportSize().height,
        );
      }
      await page.screenshot({
        path: path.join(out, name + ".png"),
        fullPage: true,
      });
      const s = await infra.call("env.snapshot");
      const readbacks = [];
      for (const booking of s.snapshot.data.bookings) {
        const result = await agent.call("spacebook.bookings.get", {
          id: booking.id,
        });
        assert.equal(result.status, "ok");
        for (const key of [
          "id",
          "status",
          "room_id",
          "equipment_ids",
          "previous_id",
          "replacement_id",
        ])
          assert.deepEqual(
            result.item[key],
            booking[key],
            "GUI snapshot and independent Agent MCP agree: " + key,
          );
        assert.deepEqual(result.version, s.version);
        readbacks.push({
          tool: "spacebook.bookings.get",
          arguments: { id: booking.id },
          result,
        });
      }
      const facts = factsScript
        ? await page.evaluate("(" + factsScript + ")()")
        : null;
      sequences.push({
        ...(facts ? { layout_facts: facts } : {}),
        route: new URL(page.url()).hash,
        mcp_readbacks: readbacks,
        name,
        file: name + ".png",
        viewport: page.viewportSize(),
        version: s.version,
        bookings: s.snapshot.data.bookings,
        holds: s.snapshot.data.holds,
      });
    };
    const mobileState = async (name, expected) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const summary = page.locator(".detail .state-summary");
      assert.ok((await summary.innerText()).includes(expected));
      const bounds = await summary.boundingBox();
      check(
        name + " status visible without scrolling",
        bounds && bounds.y >= 0 && bounds.y + bounds.height <= 844,
      );
      check(
        name + " has no horizontal overflow",
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await shot(name);
      await page.setViewportSize(report.viewport);
    };
    const click = async (name) => {
      await page.getByRole("button", { name, exact: true }).click();
      await ready();
    };
    const openRecord = async (id) => {
      const record = page.locator(`[data-record-id="${id}"]`);
      if (!(await record.isVisible())) await click("Back to list");
      await record.click();
      await ready();
    };
    const submit = async (name) => {
      await page
        .locator("dialog")
        .getByRole("button", { name, exact: true })
        .click();
      await page.locator("dialog").waitFor({ state: "hidden" });
      await ready();
    };
    await page.goto(host.accessUrl);
    await ready();
    check(
      "GUI loads via public Host",
      (await page.getByRole("heading", { name: "SpaceBook" }).count()) === 1,
    );
    await click("My bookings");
    check(
      "Empty bookings gives a useful next step",
      await page.getByText("No bookings yet", { exact: true }).isVisible(),
    );
    await shot("00-empty-bookings");
    await click("Find a room");
    await page
      .getByRole("button", { name: "Search availability", exact: true })
      .click();
    await ready();
    await shot("01-search");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("01-mobile-search");
    const search = async () => click("Search availability");
    const roomIds = () =>
      page
        .locator(".room-name")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.recordId));
    const beforeSearch = JSON.stringify(await snapshot());
    await page.getByLabel("Search end").fill("2026-12-08T13:00");
    await search();
    check(
      "Reversed times cannot expose an outdated booking slot",
      (await page.locator("#status").innerText()).includes("after the start") &&
        !(await roomIds()).length,
    );
    await page.getByLabel("Search end").fill("2026-12-08T15:00");
    await click("Tomorrow");
    check(
      "Quick date uses the office clock and hides obsolete slots",
      (await page.getByLabel("Search start").inputValue()) ===
        "2026-12-09T14:00" && !(await roomIds()).length,
    );
    await page.locator(".room-filters summary").click();
    await page.getByLabel("Minimum seats").fill("8");
    await page.getByLabel("Built-in video", { exact: true }).check();
    await page.getByLabel("Step-free access", { exact: true }).check();
    await search();
    check(
      "Combined filters require known amenities",
      (await roomIds()).join(",") === "room-cedar",
    );
    await shot("01-mobile-filtered");
    await page.reload();
    await ready();
    check(
      "Filter choices survive a reload",
      (await roomIds()).join(",") === "room-cedar" &&
        (await page.getByLabel("Built-in video", { exact: true }).isChecked()),
    );
    await page.getByLabel("Minimum seats").fill("20");
    await search();
    check(
      "Zero results have a recovery message",
      await page.getByText("No matching rooms").isVisible(),
    );
    await click("Clear filters");
    check(
      "Clearing filters restores all rooms",
      (await roomIds()).length === 6,
    );
    await click("Today");
    await search();
    await page.getByRole("button", { name: /^Book Cedar at/ }).click();
    check(
      "Mobile time slot opens the selected room and interval",
      (await page.getByLabel("Room", { exact: true }).inputValue()) ===
        "room-cedar" &&
        (await page.getByLabel("Booking start").inputValue()) ===
          "2026-12-08T14:00",
    );
    await page.getByLabel("Booking end").fill("2026-12-08T15:30");
    await page.getByLabel("Booking end").blur();
    check(
      "Duration follows an edited end time",
      (await page.locator(".booking-summary").innerText()).includes("90 min"),
    );
    await click("Cancel changes");
    check(
      "Searching and dismissing a slot creates no allocation",
      JSON.stringify(await snapshot()) === beforeSearch,
    );

    await page.setViewportSize({ width: 1360, height: 900 });
    await openRecord("room-cedar");
    await ready();
    await shot("02-resource");
    await click("Hold this room");
    await page.getByLabel("Meeting title").fill("Team planning");
    await page.getByLabel("Camera One", { exact: true }).check();
    check(
      "Summary follows selected equipment",
      (
        await page
          .getByRole("region", { name: "Reservation summary" })
          .innerText()
      ).includes("Camera One"),
    );
    await shot("03-hold-form");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("03-mobile-hold-form");
    await page.setViewportSize({ width: 1360, height: 900 });
    await submit("Create hold");
    let h = (await snapshot()).holds[0];
    check(
      "Browser creates actual bundle hold",
      h.room_id === "room-cedar" && h.equipment_ids[0] === "equipment-1",
    );
    await openRecord(h.id);
    await page.reload();
    await ready();
    check(
      "Hold detail survives reload",
      (await page.locator(".detail .state-summary").innerText()).includes(
        "Awaiting confirmation",
      ),
    );
    await shot("04-hold-review");
    await click("Confirm booking");
    await submit("Confirm booking");
    let b = (await snapshot()).bookings[0];
    check(
      "Browser confirmation persists one booking",
      b.status === "confirmed",
    );
    await openRecord(b.id);
    await ready();
    await shot("05-confirmed");
    await mobileState("05-mobile-confirmed", "Booking confirmed");
    const confirmedUrl = page.url();
    await page.reload();
    await ready();
    check(
      "Reload preserves the exact booking route and detail",
      page.url() === confirmedUrl &&
        (await page.locator(".detail .state-summary").innerText()).includes(
          "Booking confirmed",
        ),
    );
    await click("Find a room");
    await page.goBack();
    await ready();
    check(
      "Browser Back restores booking detail",
      page.url() === confirmedUrl &&
        (await page.locator(".detail .state-summary").innerText()).includes(
          "Booking confirmed",
        ),
    );
    await page.goForward();
    await ready();
    check(
      "Browser Forward restores room search",
      new URL(page.url()).hash.startsWith("#/search") &&
        (await page
          .getByRole("button", { name: "Search availability", exact: true })
          .isVisible()),
    );
    await page.goto(confirmedUrl);
    await ready();
    check(
      "Direct booking URL restores saved booking",
      (await page.locator(".detail .state-summary").innerText()).includes(
        "Booking confirmed",
      ),
    );
    await shot("05-route-reloaded");
    // Form captures an observed version; concurrent MCP update must not be overwritten.
    await click("Change booking");
    const beforeDismiss = JSON.stringify(await snapshot());
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "hidden" });
    check(
      "Escape dismisses desktop editor without changing the booking",
      JSON.stringify(await snapshot()) === beforeDismiss,
    );
    await click("Change booking");
    await shot("05-edit-form");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("05-mobile-edit-form");
    await page.setViewportSize(report.viewport);
    let s = await infra.call("env.snapshot");
    await infra.call("env.apply_event", {
      expected_version: s.version,
      event: require("../examples/scenario.json"),
    });
    await page
      .locator("dialog")
      .getByRole("button", { name: "Save replacement", exact: true })
      .click();
    await page.locator('dialog [data-code="stale_version"]').waitFor();
    check(
      "Stale GUI form preserves independent outage",
      (await snapshot()).bookings[0].status === "disrupted",
    );
    await shot("06-stale");
    await page.locator("dialog").locator("[data-close]").click();
    await click("Refresh");
    await click("My bookings");
    await openRecord(b.id);
    await ready();
    await shot("07-disrupted");
    await mobileState("07-mobile-disrupted", "Booking unavailable");
    await click("Change booking");
    const beforeUnavailable = await snapshot();
    await page
      .locator("dialog")
      .getByRole("button", { name: "Save replacement", exact: true })
      .click();
    await page.locator('dialog [data-code="resource_unavailable"]').waitFor();
    check(
      "Unavailable GUI replacement preserves disruption",
      JSON.stringify(await snapshot()) === JSON.stringify(beforeUnavailable),
    );
    await shot("08-unavailable");
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .locator('dialog [data-code="resource_unavailable"]')
      .scrollIntoViewIfNeeded();
    check(
      "Mobile replacement error remains readable",
      await page
        .locator('dialog [data-code="resource_unavailable"]')
        .isVisible(),
    );
    await page.locator("dialog").evaluate((d) => {
      d.scrollTop = d.scrollHeight;
    });
    const errorBox = await page
      .locator('dialog [data-code="resource_unavailable"]')
      .boundingBox();
    const actionBox = await page
      .locator("dialog")
      .getByRole("button", { name: "Save replacement", exact: true })
      .boundingBox();
    check(
      "Mobile replacement error and recovery action fit together",
      errorBox.y >= 0 && actionBox.y + actionBox.height <= 844,
    );
    await shot("08-mobile-unavailable");
    await page.setViewportSize(report.viewport);
    await page.getByLabel("Room", { exact: true }).selectOption("room-willow");
    await submit("Save replacement");
    let replacement = (await snapshot()).bookings.find(
      (x) => x.status === "confirmed",
    );
    check(
      "Browser replacement is atomic",
      replacement.previous_id === b.id &&
        (await snapshot()).bookings.filter((x) => x.status === "confirmed")
          .length === 1,
    );
    await openRecord(replacement.id);
    await ready();
    await shot("09-replaced");
    await page.reload();
    await ready();
    await click("My bookings");
    await openRecord(replacement.id);
    await ready();
    check(
      "Reload displays saved replacement",
      (await page.locator(".detail").innerText()).includes("Willow"),
    );
    await shot("09-reloaded");
    await mobileState("09-mobile-reloaded", "Booking confirmed");
    await click("View previous booking");
    await shot("09-previous-replaced");
    await mobileState("09-mobile-superseded", "Booking replaced");
    await click("View replacement booking");
    check(
      "Linked booking navigation returns current reservation",
      (await page.locator(".detail").innerText()).includes("Willow"),
    );
    await click("Cancel booking");
    const beforeKeep = JSON.stringify(await snapshot());
    check(
      "Cancellation identifies booked room",
      (
        await page
          .getByRole("region", { name: "Reservation summary" })
          .innerText()
      ).includes("Willow"),
    );
    await page
      .getByRole("button", { name: "Keep booking", exact: true })
      .click();
    check(
      "Keep booking leaves state unchanged",
      JSON.stringify(await snapshot()) === beforeKeep,
    );
    await click("Cancel booking");
    await shot("09-cancel-confirmation");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("09-mobile-cancel-confirmation");
    await page.setViewportSize({ width: 1360, height: 900 });
    await submit("Cancel booking");
    check(
      "Browser cancellation releases reservation",
      (await snapshot()).bookings.find((x) => x.id === replacement.id)
        .status === "cancelled",
    );
    await page.reload();
    await ready();
    await click("My bookings");
    await openRecord(replacement.id);
    await ready();
    check(
      "Cancellation remains visible after reload",
      (await page.locator(".detail .state-summary").innerText()).includes(
        "Booking cancelled",
      ),
    );
    await shot("10-cancelled");
    await mobileState("10-mobile-cancelled", "Booking cancelled");
    await click("Activity & notices");
    const notice = (await snapshot()).notifications.at(-1);
    await openRecord(notice.id);
    await click("Mark read");
    await submit("Mark read");
    check(
      "Read flag explicit and persisted",
      (await snapshot()).notifications.find((n) => n.id === notice.id).read,
    );
    await page.reload();
    await ready();
    check(
      "Notice detail survives reload",
      await page
        .getByRole("button", { name: "View booking", exact: true })
        .isVisible(),
    );
    await shot("11-notices");
    await click("View booking");
    check(
      "Notice link opens the related persisted booking",
      (await page.locator(".detail .state-summary").innerText()).includes(
        "Booking cancelled",
      ),
    );
    await page.goBack();
    await ready();
    check(
      "Back from a notice link restores the notice",
      await page
        .getByRole("button", { name: "View booking", exact: true })
        .isVisible(),
    );
    // Lost acknowledgement retries must preserve request identity.
    await click("Find a room");
    await openRecord("room-willow");
    await ready();
    await click("Hold this room");
    await page.getByLabel("Meeting title").fill("Retry hold");
    let dropped = false;
    await page.route("**/api/call", async (route) => {
      const p = route.request().postDataJSON();
      if (!dropped && p.name === "spacebook.holds.create") {
        dropped = true;
        await route.fetch();
        await route.abort("failed");
      } else await route.continue();
    });
    await page
      .locator("dialog")
      .getByRole("button", { name: "Create hold", exact: true })
      .click();
    await page.locator('dialog [data-code="request_failed"]').waitFor();
    await submit("Create hold");
    await page.unroute("**/api/call");
    check(
      "Lost-response retry has one hold",
      (await snapshot()).holds.filter((x) => x.title === "Retry hold")
        .length === 1,
    );
    h = (await snapshot()).holds.find((x) => x.title === "Retry hold");
    await openRecord(h.id);
    await click("Confirm booking");
    s = await infra.call("env.snapshot");
    await infra.call("env.advance_time", {
      expected_version: s.version,
      virtual_now: h.expires_at,
      request_id: "browser-expiry",
    });
    await page
      .locator("dialog")
      .getByRole("button", { name: "Confirm booking", exact: true })
      .click();
    await page.locator('dialog [data-code="stale_version"]').waitFor();
    await page.locator("dialog").locator("[data-close]").click();
    await click("Refresh");
    await click("My holds");
    await openRecord(h.id);
    check(
      "Expired hold shown and confirmation unavailable",
      (await page.locator(".detail").innerText()).includes("expired") &&
        (await page
          .getByRole("button", { name: "Confirm booking", exact: true })
          .count()) === 0,
    );
    await shot("12-expired");
    await click("Find a room");
    await openRecord("room-willow");
    await ready();
    await click("Hold this room");
    await page
      .getByLabel("Meeting title")
      .fill('<img src=x onerror="window.injected=true">');
    await submit("Create hold");
    h = (await snapshot()).holds.at(-1);
    await openRecord(h.id);
    check(
      "Untrusted title rendered as text",
      !(await page.evaluate(() => window.injected)),
    );
    await click("Release hold");
    await submit("Release hold");
    check(
      "Browser release commits",
      (await snapshot()).holds.find((x) => x.id === h.id).status === "released",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Find a room");
    await page.locator(".room-filters summary").click();
    await page.getByLabel("Available only").check();
    await search();
    check(
      "Available-only excludes disrupted Cedar and retains Willow",
      !(await roomIds()).includes("room-cedar") &&
        (await roomIds()).includes("room-willow"),
    );
    await click("Clear filters");
    await shot("13-mobile");
    check(
      "Mobile page has no horizontal overflow",
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await openRecord("room-cedar");
    await ready();
    check(
      "Mobile unavailable room prevents a misleading hold action",
      (await page
        .getByRole("button", { name: "Choose another room", exact: true })
        .isVisible()) &&
        (await page
          .getByRole("button", { name: "Hold this room", exact: true })
          .count()) === 0,
    );
    await shot("14-mobile-room-unavailable");
    await click("Choose another room");
    await openRecord("room-willow");
    await ready();
    await click("Hold this room");
    await page.getByLabel("Meeting title").fill("Mobile team catch-up");
    await submit("Create hold");
    await mobileState("15-mobile-hold", "Awaiting confirmation");
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Confirm booking");
    await submit("Confirm booking");
    const mobileBooking = (await snapshot()).bookings.find(
      (x) => x.title === "Mobile team catch-up",
    );
    check(
      "Complete mobile booking controls persist a confirmation",
      mobileBooking?.status === "confirmed",
    );
    await page.reload();
    await ready();
    await click("My bookings");
    await openRecord(mobileBooking.id);
    await ready();
    await mobileState("16-mobile-booking-reloaded", "Booking confirmed");
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Back to list");
    check(
      "Mobile Back to list exposes saved bookings",
      await page
        .locator('[data-record-id="' + mobileBooking.id + '"]')
        .isVisible(),
    );
    await click("Find a room");
    await page.getByLabel("Search start").fill("2026-12-09T10:00");
    await page.getByLabel("Search end").fill("2026-12-09T11:00");
    await page
      .getByRole("button", { name: "Search availability", exact: true })
      .click();
    await ready();
    await page.reload();
    await ready();
    check(
      "Search interval survives reload",
      (await page.getByLabel("Search start").inputValue()) ===
        "2026-12-09T10:00",
    );
    await page.goto(host.url + "/#/invalid");
    await ready();
    check(
      "Unknown route has visible recovery navigation",
      (await page.locator("#status").innerText()).includes("unavailable"),
    );
    await click("Find a room");
    check(
      "Invalid route can recover to search",
      await page
        .getByRole("button", { name: "Search availability", exact: true })
        .isVisible(),
    );
    check("No browser JavaScript errors", errors.length === 0);
    report.passed = true;
  } catch (e) {
    report.error = e.stack;
    process.exitCode = 1;
  } finally {
    await context?.close();
    await agent?.close();
    await infra?.close();
    await host?.close();
    await browser.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
    fs.writeFileSync(
      path.join(out, "browser.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(
      JSON.stringify({
        passed: report.passed,
        checks: checks.length,
        error: report.error,
      }),
    );
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
