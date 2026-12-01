#!/usr/bin/env node
// Captures the reference material for SIGNED-IN account screens. The author has
// no E-ZPass account, so these are official, public sources that show the
// account screens with the publisher's own sample data:
//   - the App Store listing of the Tolls NY app (the official E-ZPass New York
//     and Tolls by Mail app) and the account screenshots published on it;
//   - account screenshots published on the App Store listing of PA Toll Pay
//     (the Pennsylvania Turnpike Commission's E-ZPass and Toll By Plate app);
//   - pages of the Indiana Toll Road's "New E-ZPass Site Tutorial" guides and
//     of a WSDOT Good To Go! guide, which show signed-in web account pages.
// A guide page that shows a person's name is not captured (page 2 of the
// Indiana "View Account Balance" guide shows a login name; page 4 of "Manage
// Your Payments" shows the same account summary with the name replaced).
//
// Rules this script follows:
// - Playwright Chromium with its built-in PDF viewer (channel "chromium"),
//   default user agent, 1280px-wide viewport
// - public pages only: no sign-in, no account, no form input, no submission
// - a web page is captured whole (full page); a published screenshot is opened
//   at its own address and captured at its own size; a guide page is opened in
//   the PDF viewer at that page, fitted to the 1280px width
// - one attempt per URL; a blocked or failed URL is recorded under "blocked"
//
// Usage (from the repo root):
//   node apps/crossway/evidence/reference/capture-account-references.cjs [file ...]
// Writes the images next to this script and its entries into sources.json
// (entries carry "script": "capture-account-references.cjs"; the entries of
// capture-reference.cjs are left as they are).

'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../../../node_modules/playwright'));

const OUT = __dirname;
const SCRIPT = 'capture-account-references.cjs';
const WIDTH = 1280;
const MAX_BYTES = 250 * 1024;

const TOLLS_NY = 'https://apps.apple.com/us/app/tolls-ny/id1503631764';
const PA_TOLL_PAY = 'https://apps.apple.com/us/app/pa-toll-pay/id1448386870';
const mz = (p) => `https://is1-ssl.mzstatic.com/image/thumb/${p}/600x1300bb.png`;
const ITR = (f) => `https://www.indianatollroad.org/wp-content/uploads/2023/08/${f}`;

// kind: 'page' (a web page, full page), 'image' (a screenshot the publisher put
// on its listing), 'pdf' (one page of a published guide).
const TARGETS = [
  {
    file: 'tollsny-appstore-listing', kind: 'page', pages: ['account', 'topup', 'tolls', 'pay'], url: TOLLS_NY,
    publisher: 'Conduent Inc. for E-ZPass New York (App Store listing "Tolls NY: Official E-ZPass New York App")',
    shows: 'The public App Store listing of the official E-ZPass New York app: name, publisher, description and the gallery of account screenshots captured one by one below.',
  },
  {
    file: 'tollsny-app-bills', kind: 'image', pages: ['notices', 'pay'], listing: TOLLS_NY,
    url: mz('PurpleSource211/v4/46/db/af/46dbaf60-076d-b740-2f78-2ef9c8ce7268/Untitled-4-02.png'),
    publisher: 'Conduent Inc. for E-ZPass New York / Tolls by Mail New York (App Store listing screenshot 2)',
    shows: 'Tolls by Mail account, bills: "(2 Items)", a row per item with a checkbox (Unbilled $24.85; Toll Bill, Bill #, Due By, $21.35), then the button "PAY SELECTED $46.20". Sample data from the publisher.',
  },
  {
    file: 'tollsny-app-dashboard', kind: 'image', pages: ['account'], listing: TOLLS_NY,
    url: mz('PurpleSource221/v4/54/1f/61/541f61f9-71e4-f5f3-2eaa-3106cd7e0f36/Untitled-4-03.png'),
    publisher: 'Conduent Inc. for E-ZPass New York (App Store listing screenshot 3)',
    shows: 'E-ZPass account home: the balance ($20.72, "Account Balance", account number) with "+ ADD FUNDS"; then Replenishment Amount and Replenishment Threshold, the primary payment method and the Replenishment Method (Auto-Replenishment); then "Recent Transactions" with "View All" (plaza, date, amount, balance). Sample data from the publisher.',
  },
  {
    file: 'tollsny-app-add-funds', kind: 'image', pages: ['topup'], listing: TOLLS_NY,
    url: mz('PurpleSource221/v4/89/f3/b8/89f3b87d-c943-c880-0fe5-bf1b5f973139/Untitled-4-04.png'),
    publisher: 'Conduent Inc. for E-ZPass New York (App Store listing screenshot 4)',
    shows: 'Add Funds: the amount first ($25.00, with minus and plus and a keypad), then "Payment Method" (card brand, last four digits, expiry). Sample data from the publisher.',
  },
  {
    file: 'tollsny-app-transactions', kind: 'image', pages: ['tolls', 'statements'], listing: TOLLS_NY,
    url: mz('PurpleSource211/v4/86/19/c3/8619c36a-e4bb-c13a-953f-2575b5318916/Untitled-4-05.png'),
    publisher: 'Conduent Inc. for E-ZPass New York (App Store listing screenshot 5)',
    shows: 'Transactions: newest first, a switch between Transaction Date and Posted Date; each row is the plaza (code and name), the date, the signed amount and the balance after it; a payment (+$25.00) sits among the tolls. Sample data from the publisher.',
  },
  {
    file: 'tollsny-app-account-menu', kind: 'image', pages: ['account', 'vehicles', 'statements'], listing: TOLLS_NY,
    url: mz('PurpleSource221/v4/a1/f8/9c/a1f89c51-823d-edd2-ec94-c7d2ed028c14/Untitled-4-06.png'),
    publisher: 'Conduent Inc. for E-ZPass New York (App Store listing screenshot 6)',
    shows: 'Account menu: holder, account number, replenishment method, then Edit Profile, Banks & Cards, Replenishment Methods, Vehicles, My Plans, Tags & Supplies, Statements, Account Settings, Support Center, Correspondence. It names the Vehicles, Tags and Statements screens but does not show them.',
  },
  {
    file: 'patollpay-app-home', kind: 'image', pages: ['account'], listing: PA_TOLL_PAY,
    url: mz('PurpleSource124/v4/30/58/3e/30583e4d-0084-9a42-3ad8-949a15c46ebb/6dc33bdb-71c8-4966-8082-80f111f3c2d0_Simulator_Screen_Shot_-_iPhone_12_Pro_Max_-_2021-01-03_at_12.36.21.png'),
    publisher: 'Pennsylvania Turnpike Commission (App Store listing "PA Toll Pay", screenshot 2; account number masked by the publisher)',
    shows: 'E-ZPass Home: "Account Summary" with the Current Prepaid Balance, a PAY button and the account status in words ("Your account is in Active status."); then "Recent Transactions" with MORE; then a monthly "Toll Usage Summary".',
  },
  {
    file: 'patollpay-app-activity', kind: 'image', pages: ['tolls', 'statements'], listing: PA_TOLL_PAY,
    url: mz('PurpleSource114/v4/8a/5f/4e/8a5f4e90-453d-db83-d1d5-bf51c69a17bb/24722336-6c12-4dcc-94e6-92a8b97433b0_Simulator_Screen_Shot_-_iPhone_12_Pro_Max_-_2021-01-17_at_20.11.10.png'),
    publisher: 'Pennsylvania Turnpike Commission (App Store listing "PA Toll Pay", screenshot 4; transponder numbers masked by the publisher)',
    shows: 'Recent Account Activity: the From and To dates and "10 transactions found" first; then a row per transaction with the date, the kind (TOLL CHARGE, CC REPLENISHMENT), the plaza and time, "Transponder #", the amount and the balance after it.',
  },
  {
    file: 'patollpay-app-invoices', kind: 'image', pages: ['notices', 'pay'], listing: PA_TOLL_PAY,
    url: mz('PurpleSource124/v4/be/fb/9b/befb9b60-c1d4-19db-9b9c-d2c51a7f48a7/69421810-a804-4b94-85e5-d7e89b51cbbc_Simulator_Screen_Shot_-_iPhone_12_Pro_Max_-_2021-01-03_at_12.44.03.png'),
    publisher: 'Pennsylvania Turnpike Commission (App Store listing "PA Toll Pay", screenshot 6; invoice numbers and plates masked by the publisher)',
    shows: 'Toll By Plate Invoices: "Pending Payment Total" first; then a card per invoice with the month, the invoice number, the due date, the plate, the amount and either "PAID!" or a PAY button; "PAY SELECTED INVOICES" at the bottom.',
  },
  {
    file: 'itr-guide-my-vehicles', kind: 'pdf', page: 3, pages: ['vehicles'], url: ITR('Manage-Your-Vehicles-3.pdf'),
    publisher: 'Indiana Toll Road Concession Company (E-ZPass agency), "New E-ZPass Site Tutorial: Manage Your Vehicles", page 3',
    shows: 'Signed-in "My Vehicles" page: a filter (Active Vehicles, Inactive Vehicles) and an ADD VEHICLE button above a table with License plate, Primary Transponder, Year, Make, Model and Status; selecting a plate opens "Edit Vehicle" (plate, state, year, make, model, axles, Primary Tag) with UPDATE and MAKE INACTIVE.',
  },
  {
    file: 'itr-guide-make-a-payment', kind: 'pdf', page: 4, pages: ['account', 'topup', 'disputes'], url: ITR('Manage-Your-Payments-3.pdf'),
    publisher: 'Indiana Toll Road Concession Company (E-ZPass agency), "New E-ZPass Site Tutorial: Manage Your Payments", page 4',
    shows: 'Signed-in web home, with the navigation (My E-ZPass, Make a Payment, My Account, Reports) and directly under it the "Account Summary" strip: Current Balance, Low Balance, Replenishment, Account Number. Below, the "Make a Payment" page: Step 1 choose the payment method (card type, last four digits, expiry), Step 2 enter the amount, then MAKE PAYMENT and a confirmation dialog. Its side menu lists "Dispute Toll Charges". The login name is shown as "LOGIN NAME" by the publisher.',
  },
  {
    file: 'itr-guide-unpaid-toll', kind: 'pdf', page: 3, pages: ['notices', 'pay'], url: ITR('Pay-Unpaid-Toll-3.pdf'),
    publisher: 'Indiana Toll Road Concession Company (E-ZPass agency), "New E-ZPass Site Tutorial: Pay Unpaid Toll", page 3',
    shows: '"Verify Unpaid Toll Information": one unpaid toll with its ticket number, issue date, license plate, toll plaza and lane, then Amount Due, Amount Paid and Amount Owed, followed by the payment form.',
  },
  {
    file: 'wsdot-guide-toll-bill-summary', kind: 'pdf', page: 2, pages: ['notices', 'pay', 'disputes'], url: 'https://wsdot.wa.gov/sites/default/files/2024-03/Toll-Guide-CreateAccountFromBill.pdf',
    publisher: 'Washington State Department of Transportation, Good To Go! guide "How to open a Good To Go! account from a Toll Bill", page 2',
    shows: '"Toll Bill Summary": tolls, fees and civil penalties, and the current balance due; "How would you like to pay?" with the choices; then NEXT and, beside it, DISPUTE CHARGES.',
  },
];

const BLOCK_PATTERNS = /(access denied|just a moment|attention required|verify you are human|are you a robot|request unsuccessful|captcha|pardon our interruption|403 forbidden)/i;

async function capture(context, t) {
  const page = await context.newPage();
  try {
    if (t.kind === 'pdf') {
      // One page of the guide, fitted to the viewport width, with the viewer's own bars hidden.
      await page.setViewportSize({ width: WIDTH, height: 1656 });
      const resp = await page.goto(`${t.url}#page=${t.page}&toolbar=0&navpanes=0&view=FitH`, { timeout: 60000 });
      const status = resp ? resp.status() : 0;
      if (status >= 400 || !/pdf/.test((resp && resp.headers()['content-type']) || '')) return { blocked: `HTTP ${status}; content type ${(resp && resp.headers()['content-type']) || 'none'}` };
      await page.waitForTimeout(7000);
      return { title: path.basename(t.url), url: t.url, capture: `page ${t.page} of the PDF in Chromium's PDF viewer, fitted to ${WIDTH}px`, shoot: (o) => page.screenshot(o) };
    }
    if (t.kind === 'image') {
      await page.setViewportSize({ width: WIDTH, height: 1400 });
      const resp = await page.goto(t.url, { timeout: 60000 });
      const status = resp ? resp.status() : 0;
      if (status >= 400 || !/^image\//.test((resp && resp.headers()['content-type']) || '')) return { blocked: `HTTP ${status}; content type ${(resp && resp.headers()['content-type']) || 'none'}` };
      const size = await page.locator('img').evaluate((i) => `${i.naturalWidth}x${i.naturalHeight}`);
      return { title: 'listing screenshot', url: t.url, capture: `the published screenshot at its own size (${size})`, shoot: (o) => page.locator('img').screenshot(o) };
    }
    await page.setViewportSize({ width: WIDTH, height: 800 });
    const resp = await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    const status = resp ? resp.status() : 0, title = await page.title();
    const text = await page.evaluate(() => (document.body ? document.body.innerText : ''));
    if (status >= 400 || BLOCK_PATTERNS.test(title) || BLOCK_PATTERNS.test(text.slice(0, 2000)) || text.trim().length < 200) return { blocked: `HTTP ${status}; title "${title}"; body length ${text.trim().length}` };
    return { title, url: page.url(), capture: `full page at ${WIDTH}px`, shoot: (o) => page.screenshot({ ...o, fullPage: true }) };
  } catch (e) {
    return { blocked: 'capture error: ' + e.message.split('\n')[0] };
  }
}

(async () => {
  // The full Chromium build: its PDF viewer is what renders the guide pages.
  const browser = await chromium.launch({ channel: 'chromium', headless: true });
  const context = await browser.newContext({ viewport: { width: WIDTH, height: 800 } });
  const only = process.argv.slice(2), sources = [], blocked = [];
  for (const t of TARGETS) {
    if (only.length && !only.includes(t.file)) continue;
    const got = await capture(context, t), at = new Date().toISOString();
    if (got.blocked) {
      blocked.push({ url: t.url, tried_at: at, reason: got.blocked, script: SCRIPT, alternative: 'Cited by its address in evidence/README.md without an image.' });
      console.log('BLOCKED', t.file, got.blocked);
    } else {
      let buf = await got.shoot({ type: 'png' }), ext = 'png';
      if (buf.length > MAX_BYTES) { buf = await got.shoot({ type: 'jpeg', quality: 72 }); ext = 'jpg'; }
      for (const e of ['png', 'jpg']) if (e !== ext && fs.existsSync(path.join(OUT, `${t.file}.${e}`))) fs.unlinkSync(path.join(OUT, `${t.file}.${e}`));
      fs.writeFileSync(path.join(OUT, `${t.file}.${ext}`), buf);
      sources.push({
        file: `${t.file}.${ext}`, script: SCRIPT, kind: t.kind === 'page' ? 'official app listing page' : t.kind === 'image' ? 'screenshot published on an official app listing' : 'page of an official user guide (PDF)',
        crossway_pages: t.pages, publisher: t.publisher, title: got.title, url: got.url, ...(t.listing ? { listing_url: t.listing } : {}), ...(t.page ? { pdf_page: t.page } : {}),
        captured_at: at, viewport_width: WIDTH, capture: got.capture + (ext === 'jpg' ? '; saved as JPEG quality 72 because the PNG exceeded 250 KB' : ''), bytes: buf.length,
        signed_in_account_screen: t.kind !== 'page', personal_data: 'none: sample or masked data as published',
        shows: t.shows,
      });
      console.log('OK', `${t.file}.${ext}`, buf.length);
    }
    for (const p of context.pages()) await p.close();
  }
  await browser.close();

  const outPath = path.join(OUT, 'sources.json');
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  const base = (s) => s.file.replace(/\.(png|jpg)$/, '');
  const redone = new Set((only.length ? TARGETS.filter((t) => only.includes(t.file)) : TARGETS).map((t) => t.file));
  const mine = [...prev.sources.filter((s) => s.script === SCRIPT && !redone.has(base(s))), ...sources];
  mine.sort((a, b) => TARGETS.findIndex((t) => t.file === base(a)) - TARGETS.findIndex((t) => t.file === base(b)));
  const urls = new Set(TARGETS.filter((t) => redone.has(t.file)).map((t) => t.url));
  const merged = { ...prev, generated_by: 'capture-reference.cjs and capture-account-references.cjs',
    sources: [...prev.sources.filter((s) => s.script !== SCRIPT), ...mine],
    blocked: [...(prev.blocked || []).filter((b) => !(b.script === SCRIPT && urls.has(b.url))), ...blocked] };
  fs.writeFileSync(outPath, JSON.stringify(merged, null, 2) + '\n');
  console.log('account references', mine.length, 'bytes', mine.reduce((n, s) => n + s.bytes, 0), 'blocked', blocked.length);
})().catch((e) => { console.error(e.stack || e.message); process.exitCode = 1; });
