"use strict";
// Public, anonymous access check only. Never supplies credentials or submits forms.
const fs = require("node:fs");
const { chromium } = require("playwright");
(async () => {
  const output = process.argv[2];
  if (!output) throw Error("Usage: node reference-access.cjs OUTPUT.json");
  const browser = await chromium.launch();
  const report = {
    captured_at: new Date().toISOString(),
    browser: browser.version(),
    viewport: { width: 1360, height: 900 },
    role: "anonymous public visitor; no employee account",
    pages: [],
  };
  try {
    const page = await browser.newPage({ viewport: report.viewport });
    for (const url of [
      "https://dashboard.envoy.com/login",
      "https://envoy.com/demo",
    ]) {
      const row = { requested_url: url };
      try {
        const response = await page.goto(url, {
          waitUntil: "domcontentloaded",
          timeout: 45000,
        });
        await page.waitForTimeout(url.includes("dashboard") ? 15000 : 2000);
        const text = await page.locator("body").innerText();
        const final = new URL(page.url());
        row.final_url = final.origin + final.pathname;
        row.http_status = response.status();
        row.title = await page.title();
        row.visible_text_excerpt = text.slice(0, 400);
        row.observation = !text.trim()
          ? "empty_application_shell"
          : url.includes("/demo") && /sales|schedule a demo/i.test(text)
            ? "sales_demo_page"
            : /password|sign in|log in/i.test(text)
              ? "sign_in_or_account_gate"
              : "requires_manual_review";
      } catch (e) {
        row.observation = "capture_failed";
        row.error = e.message.slice(0, 300);
      }
      report.pages.push(row);
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
