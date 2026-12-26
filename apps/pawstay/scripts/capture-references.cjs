"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright");
const refs = [
  {
    id: "rover-pet-profiles",
    url: "https://support.rover.com/hc/en-us/articles/206195383-How-do-I-add-edit-or-delete-a-pet-profile",
    workflow: "My pets / care profile",
  },
  {
    id: "rover-search-booking",
    url: "https://support.rover.com/hc/en-us/articles/203062280-How-do-I-find-a-sitter-or-dog-walker-for-my-pet",
    workflow: "Provider search and booking request",
  },
];
async function main() {
  const out = path.resolve(__dirname, "../evidence/references");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const result = await Promise.allSettled(
      refs.map(async (ref) => {
        const page = await browser.newPage({
          viewport: { width: 1440, height: 1000 },
        });
        try {
          const response = await page.goto(ref.url, {
            waitUntil: "domcontentloaded",
            timeout: 30000,
          });
          await page.screenshot({ path: path.join(out, ref.id + ".png") });
          const text = await page.locator("body").innerText(),
            title = await page.title();
          return {
            ...ref,
            captured_at: new Date().toISOString(),
            final_url: page.url(),
            http_status: response.status(),
            title,
            screenshot: ref.id + ".png",
            status:
              response.ok() &&
              !/just a moment|access denied|verify you are human/i.test(title)
                ? "captured"
                : "unavailable",
            note: "Public documentation capture, not an authenticated product screen.",
            browser: browser.version(),
          };
        } catch (e) {
          return {
            ...ref,
            captured_at: new Date().toISOString(),
            status: "unavailable",
            error: e.message,
            browser: browser.version(),
          };
        } finally {
          await page.close();
        }
      }),
    );
    const report = result.map((r) =>
      r.status === "fulfilled"
        ? r.value
        : { status: "unavailable", error: String(r.reason) },
    );
    fs.writeFileSync(
      path.join(out, "sources.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
