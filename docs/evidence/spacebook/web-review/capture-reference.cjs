"use strict";
// Run from the repository root. Uses only the officially published public demo account.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(process.argv[2]);
const facts = fs.readFileSync(process.argv[3], "utf8");
const mhtml = path.resolve(process.argv[4]); // Private, outside the repository.
const base = "https://librebooking-demo.fly.dev/Web/";
(async () => {
  fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(mhtml, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1360, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const report = {
    at: new Date().toISOString(),
    browser: browser.version(),
    role: "ordinary public demo user",
    states: [],
    checks: [],
    passed: false,
  };
  const save = () =>
    fs.writeFileSync(
      path.join(out, "workflow.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
  async function shot(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    await page.evaluate(() => scrollTo(0, 0));
    const f = await page.evaluate("(" + facts + ")()");
    f.shot = name + ".png";
    await page.screenshot({ path: path.join(out, f.shot), fullPage: true });
    report.states.push({
      name,
      at: new Date().toISOString(),
      url: page.url(),
      viewport: page.viewportSize(),
      facts: f,
      text: await page.locator("body").innerText(),
    });
    save();
    const cdp = await context.newCDPSession(page);
    fs.writeFileSync(
      path.join(mhtml, name + ".mhtml"),
      (await cdp.send("Page.captureSnapshot")).data,
    );
    await cdp.detach();
  }
  try {
    await page.goto(base, { waitUntil: "networkidle" });
    await page.locator("#email").fill("user");
    await page.locator("#password").fill("demouser");
    await page.locator("button[type=submit]").click();
    await page.waitForURL("**/dashboard.php");
    await page.waitForLoadState("networkidle");
    report.version = await page.locator("footer").innerText();
    assert.ok(
      (await page.locator("body").innerText()).includes(
        "You have no upcoming reservations",
      ),
      "Use a fresh demo cycle for the empty-list comparison",
    );
    await shot("00-bookings");
    await page.goto(base + "search-availability.php", {
      waitUntil: "networkidle",
    });
    await page.locator("#specificTime").check();
    await page.locator("#startTime").selectOption("10:00");
    await page.locator("#endTime").selectOption("11:00");
    await page.locator("label[for=tomorrow]").click();
    await page.locator("button[name=SUBMIT]").click();
    await page.locator(".opening").first().waitFor();
    await shot("01-search");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("01-search-mobile");
    await page.setViewportSize({ width: 1360, height: 900 });
    report.checks.push("Availability search returns bookable rooms");
    await page.locator("button.opening, .opening .dates").first().click();
    await page.locator("#reservationTitle").waitFor({ state: "visible" });
    await page
      .getByText("0 days 1 hours 0 minutes", { exact: true })
      .waitFor({ timeout: 120000 });
    await page
      .locator("#reservationTitle")
      .fill("SpaceBook reference comparison");
    await shot("02-create");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("02-create-mobile");
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.locator("button.btnCreate").first().click();
    await page
      .getByText("Your reservation was successfully created!", { exact: true })
      .waitFor();
    await shot("03-created");
    const text = await page.locator("body").innerText();
    const rn = text.match(/Your reference number is\s+([a-f0-9]+)/)[1];
    report.reference_number = rn;
    report.checks.push("Create returns a reservation reference");
    await page.goto(base + "dashboard.php", { waitUntil: "networkidle" });
    assert.ok(
      (await page.locator("body").innerText()).includes(
        "SpaceBook reference comparison",
      ),
    );
    await shot("04-persisted-list");
    const detail = base + "reservation.php?rn=" + rn;
    await page.goto(detail, { waitUntil: "networkidle" });
    assert.equal(
      await page.locator("#reservationTitle").inputValue(),
      "SpaceBook reference comparison",
    );
    report.checks.push("Booking persists in list and direct detail");
    await shot("05-edit");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("05-mobile-edit");
    await page.setViewportSize({ width: 1360, height: 900 });
    await page
      .locator("#reservationTitle")
      .fill("SpaceBook reference comparison updated");
    await page.locator("#EndPeriod").selectOption("11:30:00");
    await page.locator("button.btnEdit").first().click();
    await page
      .getByText("Your reservation was successfully updated!", { exact: true })
      .waitFor();
    await shot("06-updated");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(
      await page.locator("#reservationTitle").inputValue(),
      "SpaceBook reference comparison updated",
    );
    assert.equal(await page.locator("#EndPeriod").inputValue(), "11:30:00");
    report.checks.push("Changed title and end time persist after reload");
    await shot("07-update-reloaded");
    await page.locator("button").filter({ hasText: /More/ }).first().click();
    await page.locator("a.triggerDeletePrompt").first().click();
    await shot("08-cancel-confirmation");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("08-cancel-confirmation-mobile");
    await page.setViewportSize({ width: 1360, height: 900 });
    await page.locator("button.confirmDelete:visible").click();
    await page
      .getByText("Your reservation was removed", { exact: true })
      .waitFor();
    await shot("09-deleted");
    await page.goto(base + "dashboard.php", { waitUntil: "networkidle" });
    assert.ok(
      !(await page.locator("body").innerText()).includes(
        "SpaceBook reference comparison",
      ),
    );
    report.checks.push("Deleted booking absent after fresh list load");
    await shot("10-delete-reloaded");
    report.passed = true;
  } catch (e) {
    report.error = String(e);
    await shot("failed-state").catch(() => {});
    throw e;
  } finally {
    save();
    await browser.close();
  }
  console.log(JSON.stringify({ passed: report.passed, checks: report.checks }));
})();
