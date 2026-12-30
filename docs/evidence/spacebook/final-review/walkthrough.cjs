"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { chromium } = require("playwright");
const { start } = require("../../../../runtime/web/server.cjs");
const { Client } = require("../../../../runtime/client.cjs");
const { digestTree } = require("../../../../runtime/verify.cjs");
const app = path.resolve(__dirname, "../../../../apps/spacebook");
const out = path.resolve(process.argv[2]);
const facts = fs.readFileSync(process.argv[3], "utf8");
const span = {
  start_at: "2026-12-09T18:00:00.000Z",
  end_at: "2026-12-09T19:00:00.000Z",
};
async function run(browser, name, viewport) {
  const dir = path.join(out, name);
  fs.mkdirSync(dir, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "sb-flow-"));
  const trace = {
    viewport,
    package_sha256: digestTree(app),
    at: new Date().toISOString(),
    browser: browser.version(),
    steps: [],
    passed: false,
  };
  const errors = [];
  let host, agent, page;
  try {
    host = await start({
      app: "spacebook",
      registry: path.join(app, "registry.json"),
      stateDir,
      run: "review-" + name,
      profile: "sandbox",
    });
    agent = new Client(
      "spacebook",
      "agent",
      host.run,
      stateDir,
      "review-reader",
      { registry: host.registry },
    );
    await agent.initialize();
    page = await browser.newPage({ viewport });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    const ready = () => page.locator("#app[aria-busy=false]").waitFor();
    const click = async (label) => {
      await page.getByRole("button", { name: label, exact: true }).click();
      await ready();
    };
    const reload = async () => {
      await page.reload();
      await ready();
    };
    const read = async (tool, args = {}) => {
      const r = await agent.call("spacebook." + tool, args);
      assert.equal(r.status, "ok");
      return r;
    };
    const shot = async (stage, action, state = {}) => {
      await page.evaluate(() => document.fonts.ready);
      if (stage === "03-create" || stage === "06-edit") {
        const note = await page
          .locator("dialog form > p:not([role])")
          .boundingBox();
        const actions = await page.locator("dialog .actions").boundingBox();
        assert.ok(
          (note.y + note.height <= actions.y ||
            actions.y + actions.height <= note.y) &&
            note.y >= 0 &&
            note.y + note.height <= viewport.height &&
            actions.y >= 0 &&
            actions.y + actions.height <= viewport.height,
          stage + " instructions or actions obscured",
        );
      }
      const layout = await page.evaluate("(" + facts + ")()");
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll("dialog[open]")].every(
              (x) => x.scrollWidth <= x.clientWidth,
            ),
        ),
        stage + " overflow",
      );
      await page.screenshot({
        path: path.join(dir, stage + ".png"),
        fullPage: true,
      });
      trace.steps.push({
        stage,
        action,
        route: new URL(page.url()).hash,
        state,
        layout,
      });
    };
    const submit = async (label) => {
      await page
        .locator("dialog")
        .getByRole("button", { name: label, exact: true })
        .click();
      await page.locator("dialog").waitFor({ state: "hidden" });
      await ready();
    };
    const availability = async () => {
      const r = await read("resources.search", span);
      return Object.fromEntries(r.items.map((x) => [x.id, x.available]));
    };
    const detail = async (title, room, status) => {
      const text = await page.locator(".detail article").innerText();
      for (const word of [title, room, status, "Camera One", "10:00 AM"])
        assert.ok(text.includes(word), word + " missing from " + text);
    };
    const verifyBooking = async (title, room, status, end) => {
      const id = new URL(page.url()).hash.split("?")[0].split("/").pop();
      const r = await read("bookings.get", { id });
      assert.equal(r.item.status, status);
      assert.equal(r.item.title, title);
      assert.equal(r.item.room_id, "room-" + room.toLowerCase());
      assert.deepEqual(r.item.equipment_ids, ["equipment-1"]);
      assert.equal(r.item.start_at, span.start_at);
      assert.equal(r.item.end_at, end);
      await detail(
        title,
        room,
        status === "cancelled" ? "Booking cancelled" : "Booking confirmed",
      );
      assert.ok(
        (await page.locator(".reservation-facts").innerText()).includes(
          end === span.end_at ? "11:00 AM" : "11:30 AM",
        ),
      );
      return { version: r.version, item: r.item };
    };
    await page.goto(host.accessUrl);
    await ready();
    await click("Tomorrow");
    await page.getByLabel("Search start").fill("2026-12-09T10:00");
    await page.getByLabel("Search end").fill("2026-12-09T11:00");
    await click("Search availability");
    await reload();
    const rooms = page.locator(".room-result");
    assert.equal(await rooms.count(), 6);
    const all = await availability();
    const boxes = await rooms.evaluateAll((rows) =>
      rows.map((r) => {
        const b = r.getBoundingClientRect();
        const targets = [...r.querySelectorAll("button")].map((x) =>
          x.getBoundingClientRect(),
        );
        return {
          id: r.querySelector(".room-name").dataset.recordId,
          top: b.top,
          bottom: b.bottom,
          fit:
            targets.every(
              (t) =>
                t.width > 0 &&
                t.height > 0 &&
                t.left >= 0 &&
                t.right <= innerWidth,
            ) &&
            (targets[0].right <= targets[1].left ||
              targets[0].bottom <= targets[1].top),
        };
      }),
    );
    assert.ok(
      boxes.every(
        (b, i) => all[b.id] && b.fit && (!i || b.top >= boxes[i - 1].bottom),
      ),
    );
    await shot(
      "01-search",
      "Search tomorrow 10–11, reload and inspect six room rows",
      { boxes, all },
    );
    await page.locator(".room-filters summary").click();
    await page.getByLabel("Minimum seats").fill("8");
    for (const label of [
      "Step-free access",
      "Built-in video",
      "Available only",
    ])
      await page.getByLabel(label, { exact: true }).check();
    await click("Search availability");
    await reload();
    const matches = (
      await read("resources.search", {
        ...span,
        min_capacity: 8,
        step_free: true,
        video: true,
      })
    ).items
      .filter((x) => x.kind === "room" && x.available)
      .map((x) => x.id);
    assert.deepEqual(matches, ["room-cedar"]);
    assert.deepEqual(
      await page
        .locator(".room-name")
        .evaluateAll((xs) => xs.map((x) => x.dataset.recordId)),
      matches,
    );
    assert.equal(await page.getByLabel("Minimum seats").inputValue(), "8");
    for (const label of [
      "Step-free access",
      "Built-in video",
      "Available only",
    ])
      assert.ok(await page.getByLabel(label, { exact: true }).isChecked());
    await shot(
      "02-filter",
      "Apply capacity, access, video and available-only, reload",
      { matches },
    );
    await page.getByRole("button", { name: /^Book Cedar at/ }).click();
    const title = "Design review",
      updated = "Design review follow-up";
    await page.getByLabel("Meeting title").fill(title);
    await page.getByLabel("Camera One", { exact: true }).check();
    await shot("03-create", "Select the available slot and add Camera One");
    await submit("Create hold");
    await reload();
    const hold = (await read("context")).holds.find(
      (x) => x.status === "active",
    );
    assert.equal(hold.room_id, "room-cedar");
    assert.deepEqual(hold.equipment_ids, ["equipment-1"]);
    await detail(title, "Cedar", "Awaiting confirmation");
    await shot("04-hold", "Create hold and reload", { hold });
    await click("Confirm booking");
    await submit("Confirm booking");
    await reload();
    const original = await verifyBooking(
      title,
      "Cedar",
      "confirmed",
      span.end_at,
    );
    await shot("05-confirmed", "Confirm and reload", original);
    await click("Change booking");
    await shot("06-edit", "Open confirmed booking for editing");
    await page.getByLabel("Meeting title").fill(updated);
    await page.getByLabel("Room", { exact: true }).selectOption("room-willow");
    await page.getByLabel("Booking end").fill("2026-12-09T11:30");
    await page.getByLabel("Booking end").blur();
    assert.match(await page.locator(".booking-summary").innerText(), /90 min/);
    await submit("Save replacement");
    await reload();
    const end = "2026-12-09T19:30:00.000Z";
    const replacement = await verifyBooking(
      updated,
      "Willow",
      "confirmed",
      end,
    );
    const prior = (await read("bookings.get", { id: original.item.id })).item;
    assert.equal(prior.status, "superseded");
    assert.equal(prior.replacement_id, replacement.item.id);
    assert.equal(replacement.item.previous_id, prior.id);
    const taken = await availability();
    assert.ok(
      taken["room-cedar"] && !taken["room-willow"] && !taken["equipment-1"],
    );
    await shot(
      "07-replaced",
      "Save changed title, room and duration, reload and check both links",
      { replacement, prior, taken },
    );
    await click("Cancel booking");
    await page.locator("dialog").getByText(updated, { exact: true }).waitFor();
    await shot("08-cancel", "Open cancellation for the replacement");
    await click("Keep booking");
    await reload();
    assert.deepEqual(
      await verifyBooking(updated, "Willow", "confirmed", end),
      replacement,
    );
    await click("Cancel booking");
    await submit("Cancel booking");
    await reload();
    const cancelled = await verifyBooking(updated, "Willow", "cancelled", end);
    assert.equal(cancelled.item.previous_id, prior.id);
    const free = await availability();
    assert.ok(free["room-willow"] && free["equipment-1"]);
    await shot(
      "09-cancelled",
      "Keep first, reload, then cancel and reload retained history",
      { cancelled, free },
    );
    await click("Find a room");
    await click("Clear filters");
    await reload();
    assert.equal(await rooms.count(), 6);
    await page.getByRole("button", { name: /^Book Willow at/ }).waitFor();
    await shot(
      "10-released",
      "Clear filters and reload to see Willow available again",
      { free },
    );
    assert.deepEqual(errors, []);
    trace.passed = true;
  } catch (e) {
    trace.error = String(e);
    await page?.screenshot({
      path: path.join(dir, "failed.png"),
      fullPage: true,
    });
    throw e;
  } finally {
    fs.writeFileSync(
      path.join(dir, "trace.json"),
      JSON.stringify(trace, null, 2) + "\n",
    );
    await page?.close();
    await agent?.close();
    await host?.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, viewport] of Object.entries({
      desktop: { width: 1360, height: 900 },
      mobile: { width: 390, height: 844 },
    })) {
      await run(browser, name, viewport);
      console.log(name, "passed");
    }
  } finally {
    await browser.close();
  }
})();
