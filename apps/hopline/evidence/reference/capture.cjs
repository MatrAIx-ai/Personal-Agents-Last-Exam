'use strict';
// Captures the public MBTA reference pages that Hopline's GUI workflows follow (docs/submission-evidence.md §1).
// Review evidence only: not part of the App, never run by tests, needs network access and Playwright at the
// repository root. From the repository root:
//   node apps/hopline/evidence/reference/capture.cjs
// It writes evidence/reference/<id>.png and evidence/reference/manifest.json (URL, capture time, browser, viewport).
// Only public pages are opened; no account is used and no personal data is entered.
// R8b and R8c (MyCharlie signed in) are manual captures and are kept in manifest.json when this script reruns.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../../..'), out = __dirname;
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const VIEWPORT = {width: 1280, height: 900};

// Scroll so that the first heading or element containing `text` is near the top of the viewport.
const scrollTo = text => async p => {
  const h = p.locator('h1, h2, h3, h4, strong, summary, button', {hasText: text}).first();
  await h.scrollIntoViewIfNeeded({timeout: 15000});
  await p.evaluate(y => window.scrollBy(0, y), -80);
};
// Expand accordion questions by their text.
const expand = labels => async p => {
  for (const text of labels) { await p.locator('button', {hasText: text}).first().click({timeout: 15000}); await p.waitForTimeout(400); }
};
// Pick a suggestion, then check that the planner resolved it to a place (its hidden latitude is set).
const autocomplete = async (p, side, placeholder, text, option) => {
  const box = p.getByPlaceholder(placeholder); await box.click(); await box.fill(text);
  const item = p.locator('li.aa-Item', {hasText: option}).first(); await item.waitFor({timeout: 20000}); await p.waitForTimeout(1500);
  await item.click();
  await p.waitForFunction(id => document.getElementById(id)?.value, `trip-planner-input-form_${side}_0_latitude`, {timeout: 15000});
  await p.keyboard.press('Escape');
};
// Choose "Leave at" a weekday morning time (08:00), so results show peak service rather than overnight.
const leaveAt = async (p, hour, minute) => {
  await p.locator('label[for="trip-planner-input-form_datetime_type_leave_at"]').click();
  await p.selectOption('#timepicker_hour', String(hour)); await p.selectOption('#timepicker_minute', minute);
  await p.selectOption('#timepicker_ampm', 'AM');
};

const PAGES = [
  {id: 'R1-trip-planner-empty', url: 'https://www.mbta.com/trip-planner', workflow: 'G1 plan a trip',
    state: 'Starting state: empty From/To, When, Modes and "Prefer accessible routes".'},
  {id: 'R2a-trip-planner-unresolved', url: 'https://www.mbta.com/trip-planner', workflow: 'G1 plan a trip (refused)',
    state: 'Refused: the origin text is not resolved to a place, so the planner shows "Please select an origin location" and plans nothing.',
    act: async p => {
      // The first suggestion for "Maverick" is a place name without coordinates; choosing it leaves the origin unresolved.
      const from = p.getByPlaceholder('Enter an origin location'); await from.click(); await from.fill('Maverick');
      await p.locator('li.aa-Item', {hasText: 'Maverick'}).first().click({timeout: 20000});
      await autocomplete(p, 'to', 'Enter a destination location', 'Government Center', 'Government Center');
      await p.getByText('Please select an origin location').waitFor({timeout: 20000});
    }},
  {id: 'R2-trip-planner-results', url: 'https://www.mbta.com/trip-planner', workflow: 'G1 plan a trip',
    state: 'Outcome: itineraries from Wood Island to Government Center, leaving at 8:00 AM, with "Prefer accessible routes" checked.',
    act: async p => {
      await autocomplete(p, 'from', 'Enter an origin location', 'Wood Island', 'Wood Island');
      await autocomplete(p, 'to', 'Enter a destination location', 'Government Center', 'Government Center');
      await leaveAt(p, 8, '00');
      await p.getByText('Prefer accessible routes').click();
      await p.waitForTimeout(9000);
    }, fullPage: true},
  {id: 'R3-station-page', url: 'https://www.mbta.com/stops/place-gover', workflow: 'G2 elevator outage',
    state: 'A station page (Government Center): lines served, accessibility and current alerts.', fullPage: true},
  {id: 'R4-access-alerts', url: 'https://www.mbta.com/alerts/access', workflow: 'G2 elevator outage',
    state: 'Elevator and escalator outages by station, each with its status label.'},
  {id: 'R5-line-alerts', url: 'https://www.mbta.com/schedules/Blue/alerts', workflow: 'G2 elevator outage / G8 subscriptions',
    state: 'Blue Line alerts: delays, station and facility alerts for one route.'},
  {id: 'R6-t-alerts', url: 'https://alerts.mbta.com/', workflow: 'G8 subscriptions',
    state: 'T-Alerts landing page: subscribing to trips and routes, with quiet times. Managing subscriptions needs an account.', fullPage: true},
  {id: 'R7-charliecard', url: 'https://www.mbta.com/fares/charliecard', workflow: 'G3 add value / G5 lost card',
    state: 'CharlieCard page: adding value and stored value.', fullPage: true},
  {id: 'R8-mycharlie', url: 'https://mycharlie.mbta.com/', workflow: 'G3 add value / G4 pass / G5 lost card / G6 autoreload',
    state: 'MyCharlie account portal, signed out. The card pages (add value, autoload, passes, report lost) need an account.'},
  {id: 'R9-subway-fares', url: 'https://www.mbta.com/fares/subway-fares', workflow: 'G4 monthly pass',
    state: 'Subway fares: single ride, transfers and the Monthly LinkPass.', fullPage: true},
  {id: 'R10-reduced-fares', url: 'https://www.mbta.com/fares/reduced', workflow: 'Reduced fare (card view)',
    state: 'Reduced fare programs, including the disability (Transportation Access Pass) program.'},
  {id: 'R11-t-alerts-faq', url: 'https://www.mbta.com/about-t-alerts', workflow: 'G8 subscriptions',
    state: 'T-Alerts FAQ, "How do I pause alerts?" expanded: click "Pause" on a subscription, and "Resume" to receive alerts again. The page opens one answer at a time.',
    act: expand(['How do I pause alerts?']), scroll: scrollTo('How to manage your account')},
  {id: 'R12-online-services', url: 'https://www.mbta.com/fares/charliecard-and-charlieticket-online-services', workflow: 'G3 add value / G5 lost card / G6 autoreload',
    state: 'CharlieCard and CharlieTicket Online Services: MyCharlie manages cards, protects the balance and signs up for Auto-pay; "Protect your card balance" expanded (the page opens one answer at a time).',
    act: expand(['Protect your card balance']), scroll: scrollTo('MyCharlie for CharlieCards'), fullPage: true},
  {id: 'R13-mycharlie-2023-news', url: 'https://www.mbta.com/news/2023-11-07/mbta-launch-improved-web-interface-mycharlie-users', workflow: 'G3 add value / G4 pass',
    state: 'MBTA news, posted November 7, 2023: the new MyCharlie registers cards, protects the balance against loss, theft or damage, requests replacement cards and signs up for Auto-pay; it no longer adds value to CharlieCards online.', fullPage: true}
];

async function main() {
  const only = process.argv.slice(2);
  const browser = await chromium.launch({headless: true});
  const manifestFile = path.join(out, 'manifest.json');
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {captures: []};
  manifest.note = 'Public MBTA pages captured headless with no account; used as workflow references, not as designs to copy.';
  manifest.browser = 'Chromium ' + browser.version() + ' (Playwright, headless)';
  manifest.viewport = VIEWPORT;
  try {
    for (const page of PAGES.filter(x => !only.length || only.includes(x.id))) {
      const p = await (await browser.newContext({viewport: VIEWPORT, timezoneId: 'America/New_York', locale: 'en-US'})).newPage();
      await p.goto(page.url, {waitUntil: 'networkidle', timeout: 90000}).catch(() => {});
      await p.waitForTimeout(1500);
      if (page.act) await page.act(p);
      if (page.scroll) await page.scroll(p);
      const file = page.id + '.png';
      await p.screenshot({path: path.join(out, file), fullPage: !!page.fullPage});
      const entry = {id: page.id, file, url: page.url, final_url: p.url(), title: await p.title(), workflow: page.workflow, state: page.state,
        captured_at: new Date().toISOString(), full_page: !!page.fullPage};
      // Manual captures (not in PAGES, such as R8b and R8c) stay right after R8.
      const order = id => { const i = PAGES.findIndex(x => x.id === id); return i >= 0 ? i : PAGES.findIndex(x => x.id === 'R8-mycharlie') + 0.5; };
      manifest.captures = manifest.captures.filter(x => x.id !== page.id).concat(entry).sort((a, b) => order(a.id) - order(b.id) || a.id.localeCompare(b.id));
      console.log(entry.id, entry.final_url, entry.title);
      await p.context().close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
