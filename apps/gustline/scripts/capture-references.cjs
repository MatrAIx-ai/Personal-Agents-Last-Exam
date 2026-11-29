'use strict';
// Captures the public reference pages (weather.gov, AirNow, EnviroFlash, USNO) that Gustline's pages are
// compared against, for the delivery evidence. Public U.S. government pages; no sign-in.
// From the repository root:
//   node apps/gustline/scripts/capture-references.cjs [out-dir]
// Writes JPEG screenshots and references.json (URL, capture time, viewport, workflow, what it shows).
// Live pages change every hour, so a rerun gives different weather, not a byte-identical set.
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime'))) root = path.dirname(root);
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/reference'));

// Davis, CA is the real town nearest the synthetic "Cedar Basin" (pl-home is at 38.544, -121.740).
const LAT = 38.544, LON = -121.740, POINT = `lat=${LAT}&lon=${LON}`;
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  const items = [];
  const shot = async (page, file, meta) => {
    await page.waitForTimeout(meta.wait ?? 1500);
    await page.screenshot({path: path.join(out, file), fullPage: meta.full !== false, type: 'jpeg', quality: 70});
    const vp = page.viewportSize();
    items.push({file, url: page.url(), captured_at: new Date().toISOString(), viewport: `${vp.width}x${vp.height}`,
      workflow: meta.workflow, step: meta.step, shows: meta.shows});
    console.log('captured', file);
  };
  const open = async (viewport, url) => {
    const ctx = await browser.newContext({viewport, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
    const page = await ctx.newPage(); page.setDefaultTimeout(45000);
    await page.goto(url, {waitUntil: 'domcontentloaded'}); await page.waitForLoadState('networkidle').catch(() => {});
    return page;
  };
  // ONLY=W4,W6 recaptures some workflows and keeps the other entries in references.json.
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const step = async (name, fn) => { if (only && !only.some(o => name.startsWith(o))) return; try { await fn(); } catch (e) { console.log('FAILED', name, e.message.split('\n')[0]); items.push({file: null, workflow: name, error: e.message.split('\n')[0]}); } };

  // W1 Find and save a place: weather.gov's "City, St or ZIP" search, its suggestions, the result page.
  await step('W1', async () => {
    const page = await open(DESKTOP, 'https://www.weather.gov/');
    await shot(page, 'r-w1-1-weathergov-home.jpg', {workflow: 'W1 find a place', step: 1, full: false,
      shows: 'Starting state: weather.gov home with the "Local forecast by City, St or ZIP code" search box and the national hazards map.'});
    const box = page.locator('#inputstring');
    await box.click(); await box.fill(''); await box.pressSequentially('Davis, CA', {delay: 80});
    await page.waitForTimeout(2500);
    await shot(page, 'r-w1-2-search-suggestions.jpg', {workflow: 'W1 find a place', step: 2, full: false,
      shows: 'Action: typing "Davis, CA" in the search box; the location suggestions list.'});
    await page.locator('#btnSearch').click(); await page.waitForLoadState('domcontentloaded'); await page.waitForLoadState('networkidle').catch(() => {});
    await shot(page, 'r-w1-3-search-result.jpg', {workflow: 'W1 find a place', step: 3,
      shows: 'Outcome: the forecast page for the chosen place; "Your recent locations" keeps it for next time (weather.gov has no account-saved places).'});
  });

  // W2 Forecast, observations and issuances.
  await step('W2 desktop', async () => {
    const page = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?${POINT}`);
    await shot(page, 'r-w2-1-point-forecast.jpg', {workflow: 'W2 forecast and observations', step: 1,
      shows: 'Point forecast page: hazards banner (if any), current conditions with station and observation time, 7-day forecast, detailed forecast, "Last update" issuance time.'});
  });
  await step('W2 phone', async () => {
    const page = await open(PHONE, `https://forecast.weather.gov/MapClick.php?${POINT}`);
    await shot(page, 'r-w2-2-point-forecast-phone.jpg', {workflow: 'W2 forecast and observations', step: 2,
      shows: 'The same point forecast at phone width.'});
  });
  await step('W2 graph', async () => {
    const page = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?${POINT}&unit=0&lg=english&FcstType=graphical`);
    await shot(page, 'r-w2-3-hourly-graph.jpg', {workflow: 'W2 forecast and observations', step: 3,
      shows: 'Hourly weather graph: temperature, dew point and wind chill curves; wind and gusts; chance of precipitation and sky cover below, by hour.'});
  });
  await step('W2 tabular', async () => {
    const page = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?${POINT}&unit=0&lg=english&FcstType=digital`);
    await shot(page, 'r-w2-4-hourly-table.jpg', {workflow: 'W2 forecast and observations', step: 4,
      shows: 'Tabular hourly forecast: one column per hour with every field.'});
  });
  await step('W2 discussion', async () => {
    const page = await open(DESKTOP, 'https://forecast.weather.gov/product.php?site=STO&issuedby=STO&product=AFD&format=txt&version=1&glossary=0');
    await shot(page, 'r-w2-5-issuance-versions.jpg', {workflow: 'W2 forecast and observations', step: 5,
      shows: 'Area Forecast Discussion from the Sacramento office: issue time, and "Versions" links 1-50 to every earlier issuance (superseded issuances stay readable).'});
  });
  await step('W2 obs', async () => {
    const page = await open(DESKTOP, 'https://forecast.weather.gov/data/obhistory/KSAC.html');
    await shot(page, 'r-w2-6-observation-history.jpg', {workflow: 'W2 forecast and observations', step: 6,
      shows: 'Three-day observation history for Sacramento Executive Airport (KSAC): one row per observation time.'});
  });

  // W3 Air quality now and its forecast.
  await step('W3 desktop', async () => {
    const page = await open(DESKTOP, 'https://www.airnow.gov/?city=Davis&state=CA&country=USA');
    await page.waitForTimeout(5000);
    await shot(page, 'r-w3-1-airnow-current.jpg', {workflow: 'W3 air quality', step: 1, wait: 1000,
      shows: 'AirNow for Davis, CA: current AQI with category and color, primary pollutant, observation time and reporting area; today/tomorrow forecast; health messages.'});
  });
  await step('W3 phone', async () => {
    const page = await open(PHONE, 'https://www.airnow.gov/?city=Davis&state=CA&country=USA');
    await page.waitForTimeout(5000);
    await shot(page, 'r-w3-2-airnow-current-phone.jpg', {workflow: 'W3 air quality', step: 2, wait: 1000, shows: 'The same AirNow page at phone width.'});
  });
  await step('W3 basics', async () => {
    const page = await open(DESKTOP, 'https://www.airnow.gov/aqi/aqi-basics/');
    await shot(page, 'r-w3-3-aqi-categories.jpg', {workflow: 'W3 air quality', step: 3,
      shows: 'AQI basics: the six categories, their index ranges and colors, which Gustline\'s category chips follow.'});
  });

  // W4 Official alerts: the national map, an active alert's page and its text.
  await step('W4', async () => {
    const res = await fetch('https://api.weather.gov/alerts/active?status=actual&message_type=alert,update&urgency=Immediate,Expected', {headers: {'User-Agent': 'pale-evidence-capture', Accept: 'application/geo+json'}});
    const features = (await res.json()).features || [];
    // An alert with a drawn area, so the forecast page and map have something to show.
    // A land alert (the marine point pages are laid out differently from the place pages compared here).
    const land = features.filter(f => !/marine|craft|gale|surf|rip current|beach|coastal|seas|lake/i.test(f.properties.event + ' ' + f.properties.areaDesc));
    const pick = land.find(f => f.geometry && f.geometry.type === 'Polygon') || land[0];
    if (!pick) throw Error('no active alerts right now');
    const ring = pick.geometry ? pick.geometry.coordinates[0] : null;
    let lat, lon;
    if (ring) { lat = ring.reduce((s, c) => s + c[1], 0) / ring.length; lon = ring.reduce((s, c) => s + c[0], 0) / ring.length; }
    else { const z = await (await fetch(pick.properties.affectedZones[0], {headers: {'User-Agent': 'pale-evidence-capture'}})).json();
      const r = z.geometry.coordinates.flat(2); lat = r[1]; lon = r[0]; }
    const home = await open(DESKTOP, 'https://www.weather.gov/');
    await shot(home, 'r-w4-1-national-hazards-map.jpg', {workflow: 'W4 official alerts', step: 1, full: false,
      shows: 'weather.gov home: national map coloured by active watches, warnings and advisories, with the legend.'});
    const page = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`);
    await shot(page, 'r-w4-2-forecast-with-hazard.jpg', {workflow: 'W4 official alerts', step: 2,
      shows: `Point forecast inside an active "${pick.properties.event}" (${pick.properties.areaDesc.slice(0, 80)}): red hazards banner above the forecast, and the hazard drawn on the page's map.`});
    const link = page.locator('a[href*="showsigwx"]').first();
    if (await link.count()) {
      await link.click(); await page.waitForLoadState('domcontentloaded');
      await shot(page, 'r-w4-3-hazard-text.jpg', {workflow: 'W4 official alerts', step: 3,
        shows: 'Action: following the banner link opens the full alert text: headline, issuing office and time, WHAT / WHERE / WHEN / IMPACTS, precautionary actions.'});
    }
    const list = await open(DESKTOP, 'https://www.weather.gov/alerts');
    await shot(list, 'r-w4-4-alerts-by-area.jpg', {workflow: 'W4 official alerts', step: 4, full: false,
      shows: 'Active alerts by state, county and zone, the area-based view an alert is listed under.'});
  });

  // W5 Personal alert rules: EnviroFlash, EPA's email/text air-quality notification service.
  await step('W5', async () => {
    const page = await open(DESKTOP, 'https://www.enviroflash.info/');
    await shot(page, 'r-w5-1-enviroflash-home.jpg', {workflow: 'W5 rules and notifications', step: 1,
      shows: 'EnviroFlash: sign up for air-quality forecast and action-day notifications for a chosen location, by email or text.'});
    const signup = page.locator('a', {hasText: /sign up|subscribe|register/i}).first();
    if (await signup.count()) {
      await signup.click(); await page.waitForLoadState('domcontentloaded'); await page.waitForLoadState('networkidle').catch(() => {});
      await shot(page, 'r-w5-2-enviroflash-signup.jpg', {workflow: 'W5 rules and notifications', step: 2,
        shows: 'The sign-up form: location, the AQI level at which to be notified, and delivery channel. This is the closest public counterpart to a Gustline threshold rule.'});
    }
  });

  // W6 Daylight: NOAA's Solar Calculator (the USNO one-day service refused connections on the capture date).
  await step('W6', async () => {
    const page = await open(DESKTOP, 'https://gml.noaa.gov/grad/solcalc/');
    for (const [sel, v] of [['#latbox', String(LAT)], ['#lngbox', String(LON)]]) { const f = page.locator(sel); if (await f.count()) { await f.fill(v); await f.press('Enter'); } }
    await page.waitForTimeout(3000);
    await shot(page, 'r-w6-1-noaa-solar-calculator.jpg', {workflow: 'W6 daylight', step: 1,
      shows: 'NOAA Solar Calculator for Davis, CA (38.544, -121.740): sunrise, solar noon and sunset for the date, from the same NOAA equations Gustline uses for its Daylight card.'});
  });

  const version = browser.version();
  await browser.close();
  const file = path.join(out, 'references.json');
  if (only && fs.existsSync(file)) items.unshift(...JSON.parse(fs.readFileSync(file, 'utf8')).items.filter(i => i.file && !items.some(n => n.file === i.file) && !only.some(o => i.workflow.startsWith(o))));
  items.sort((x, y) => String(x.file).localeCompare(String(y.file)));
  fs.writeFileSync(file, JSON.stringify({captured_with: 'Playwright Chromium ' + version,
    note: 'Public U.S. government pages (NWS, EPA AirNow/EnviroFlash, USNO). Live data: a rerun shows different weather.', items}, null, 2) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
