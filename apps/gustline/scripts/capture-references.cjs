'use strict';
// Captures the weather.gov pages that Gustline's pages are modelled on, for the delivery evidence. Gustline
// mirrors one product, weather.gov (the National Weather Service's public site); every reference here is one of
// its pages, captured whole (full page, not just the first screen). Public U.S. government pages; no sign-in.
// From the repository root:
//   node apps/gustline/scripts/capture-references.cjs [out-dir]
// Writes JPEG screenshots and references.json (URL, capture time, viewport, workflow, what it shows), and saves each
// page as MHTML (Chrome's single-file snapshot, CDP Page.captureSnapshot) in REFERENCE_MHTML_DIR, outside the
// repository: the layout run measures those files, so the measurement can be rerun on exactly these pages.
// Live pages change every hour, so a rerun gives different weather, not a byte-identical set. The hazard pages
// need a hazard in effect: HAZARD_POINT=lat,lon names one, or the script picks one from api.weather.gov.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const MHTML = path.resolve(process.env.REFERENCE_MHTML_DIR || path.join(process.env.HOME || '', 'PALE-raw/gustline-reference-mhtml'));
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime'))) root = path.dirname(root);
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/reference'));
const UA = 'PALE-evidence-capture/1.0 (https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam)';

// Sacramento, California: the commuter-week pack's home point ("Sacramento CA", NWS zone Sacramento Metro and Western
// El Dorado and Amador Counties); KSAC, Sacramento Executive Airport, is its station and NWS Sacramento (STO) its office.
const POINT = 'lat=38.5600&lon=-121.4700';
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};

async function main() {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true}); fs.mkdirSync(MHTML, {recursive: true});
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  const items = [];
  const shot = async (page, file, meta) => {
    await page.waitForTimeout(meta.wait ?? 2000);
    await page.screenshot({path: path.join(out, file), fullPage: true, type: 'jpeg', quality: 72});
    const vp = page.viewportSize(), height = await page.evaluate(() => document.documentElement.scrollHeight);
    const cdp = await page.context().newCDPSession(page), {data} = await cdp.send('Page.captureSnapshot', {format: 'mhtml'});
    const mhtml = file.replace(/\.jpg$/, '.mhtml');
    fs.writeFileSync(path.join(MHTML, mhtml), data);
    items.push({file, url: page.url(), captured_at: new Date().toISOString(), viewport: `${vp.width}x${vp.height}`, full_page_height_px: height,
      mhtml: {file: mhtml, sha256: crypto.createHash('sha256').update(data).digest('hex')}, workflow: meta.workflow, step: meta.step, shows: meta.shows});
    console.log('captured', file);
  };
  const open = async (viewport, url) => {
    const ctx = await browser.newContext({viewport, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
    const page = await ctx.newPage(); page.setDefaultTimeout(45000);
    await page.goto(url, {waitUntil: 'domcontentloaded'}); await page.waitForLoadState('networkidle').catch(() => {});
    return page;
  };

  // W1 Find a place: weather.gov's place search, its suggestions, and the forecast page it opens.
  const home = await open(DESKTOP, 'https://www.weather.gov/');
  await shot(home, 'r-w1-1-home.jpg', {workflow: 'W1 find a place', step: 1,
    shows: 'Starting state: weather.gov home with the "Local forecast by City, St or ZIP code" box, the "Customize Your Weather.gov" box and the national hazards map with its legend.'});
  const box = home.locator('#inputstring');
  await box.click(); await box.fill(''); await box.pressSequentially('Sacramento, CA', {delay: 80});
  await home.waitForTimeout(2500);
  await shot(home, 'r-w1-2-search-suggestions.jpg', {workflow: 'W1 find a place', step: 2, wait: 300,
    shows: 'Action: typing "Sacramento, CA"; the suggestions list under the box.'});
  await home.close();
  const point = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?${POINT}`);
  await shot(point, 'r-w1-3-point-forecast.jpg', {workflow: 'W1 find a place; W2 forecast', step: 3,
    shows: 'Outcome: the point forecast for Sacramento: current conditions at Sacramento Executive Airport (KSAC), the extended forecast with a picture per period, the detailed forecast, the map and "About this forecast".'});

  // W2 Forecast, observations and issuances.
  const phone = await open(PHONE, `https://forecast.weather.gov/MapClick.php?${POINT}`);
  await shot(phone, 'r-w2-1-point-forecast-phone.jpg', {workflow: 'W2 forecast', step: 1, shows: 'The same point forecast at 390 px.'});
  let step = 2;
  for (const [file, url, shows] of [
    ['r-w2-2-hourly-graph.jpg', `https://forecast.weather.gov/MapClick.php?${POINT}&unit=0&lg=english&FcstType=graphical`,
      'Hourly weather forecast graph: the element form, the 48-hour period menu, Back/Forward 2 Days, and stacked charts (temperature, dew point, wind chill; wind and gusts; humidity, precipitation potential, sky cover; precipitation types).'],
    ['r-w2-3-tabular.jpg', `https://forecast.weather.gov/MapClick.php?${POINT}&unit=0&lg=english&FcstType=digital`, 'Tabular forecast: the same form, then two 24-hour tables of hourly values.'],
    ['r-w2-4-forecast-discussion.jpg', 'https://forecast.weather.gov/product.php?site=STO&issuedby=STO&product=AFD',
      'Area forecast discussion from NWS Sacramento: issuing office, Current/Previous Version links, the numbered versions, and the text (key messages, discussion, aviation).'],
    ['r-w2-5-observation-history.jpg', 'https://forecast.weather.gov/data/obhistory/KSAC.html',
      'Three-day observation history at Sacramento Executive Airport (KSAC): one row per observation with wind, visibility, temperature, dew point, humidity and precipitation.']]) {
    const page = await open(DESKTOP, url);
    await shot(page, file, {workflow: 'W2 forecast, observations and issuances', step: step++, shows});
  }

  // The weather.gov reference pages Gustline also mirrors (review of 2026-12-21, item 2).
  step = 1;
  for (const [file, url, shows] of [
    ['r-w5-1-glossary.jpg', 'https://forecast.weather.gov/glossary.php?letter=f', 'NWS Glossary: the letter index, the search box and the terms with their definitions (letter F).'],
    ['r-w5-2-fire-weather.jpg', 'https://forecast.weather.gov/product.php?site=STO&issuedby=STO&product=FWF', 'Fire Weather Planning Forecast from NWS Sacramento: the product page with its versions and the text.'],
    ['r-w5-3-marine-nearshore.jpg', 'https://forecast.weather.gov/product.php?site=LOT&issuedby=LOT&product=NSH', 'Nearshore Marine Forecast for Lake Michigan from NWS Chicago.'],
    ['r-w5-4-noaa-weather-radio.jpg', 'https://www.weather.gov/nwr/station_listing', 'NOAA Weather Radio station listing: the state menu and the transmitters (site, call sign, frequency, office, power, status).'],
    ['r-w5-5-office-page.jpg', 'https://www.weather.gov/sto/', 'The NWS Sacramento office page: its banner, menus, the office\'s hazards and products.'],
    ['r-w5-6-hazards-text-office.jpg', 'https://forecast.weather.gov/wwamap/wwatxtget.php?cwa=STO&wwa=all', 'Watches, warnings and advisories in text for the NWS Sacramento area: each product under its heading, printed as issued.']]) {
    const page = await open(DESKTOP, url);
    await shot(page, file, {workflow: 'W5 weather.gov reference pages', step: step++, shows});
  }

  // W4 Official alerts: a point forecast inside a hazard in effect now, and that hazard's text.
  let lat, lon, what;
  if (process.env.HAZARD_POINT) {
    [lat, lon] = process.env.HAZARD_POINT.split(',').map(Number);
    const r = await fetch(`https://api.weather.gov/alerts/active?point=${lat},${lon}`, {headers: {'User-Agent': UA, Accept: 'application/geo+json'}});
    const f = (await r.json()).features[0];
    what = f ? `"${f.properties.event}" (${f.properties.areaDesc.slice(0, 80)})` : 'no hazard (none in effect at capture time)';
  } else {
    const res = await fetch('https://api.weather.gov/alerts/active?status=actual&message_type=alert', {headers: {'User-Agent': UA, Accept: 'application/geo+json'}});
    const features = (await res.json()).features.filter(f => /Warning|Advisory|Watch/.test(f.properties.event) && f.geometry);
    const pick = features.find(f => /Winter|Wind|Fog|Freeze|Frost|Heat|Flood|Air Quality|Red Flag/.test(f.properties.event)) || features[0];
    if (pick) {
      const ring = pick.geometry.coordinates.flat(2), xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2 === 1);
      lon = xs.reduce((a, b) => a + b, 0) / xs.length; lat = ys.reduce((a, b) => a + b, 0) / ys.length;
      what = `"${pick.properties.event}" (${pick.properties.areaDesc.slice(0, 80)})`;
    }
  }
  if (lat !== undefined) {
    const page = await open(DESKTOP, `https://forecast.weather.gov/MapClick.php?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`);
    await shot(page, 'r-w4-1-forecast-with-hazard.jpg', {workflow: 'W4 official alerts', step: 1,
      shows: `Point forecast inside an active ${what}: the hazards box above the forecast and the hazard on the page's map.`});
    const link = page.locator('a[href*="showsigwx"]').first();
    if (await link.count()) {
      await link.click(); await page.waitForLoadState('domcontentloaded');
      await shot(page, 'r-w4-2-hazard-text.jpg', {workflow: 'W4 official alerts', step: 2,
        shows: 'Following the hazard link opens the hazards page for the point: every product in effect there, one after another, each with its headline, issuing office and time, WHAT / WHERE / WHEN / IMPACTS and precautionary actions. Gustline\'s watches-and-warnings list for a place pairs with it.'});
    }
  } else items.push({file: null, workflow: 'W4 official alerts', error: 'No hazard with an area was in effect at capture time.'});

  const version = browser.version();
  await browser.close();
  fs.writeFileSync(path.join(out, 'references.json'), JSON.stringify({product: 'weather.gov (U.S. National Weather Service public website)', captured_with: 'Playwright Chromium ' + version,
    note: 'Every reference is a weather.gov page, captured full page. Live data: a rerun shows different weather. Alert rules, notifications and settings are Agent tools with no page (revised scope); see evidence/README.md.',
    mhtml_kept_at: 'Outside the repository, on the contributor\'s machine (REFERENCE_MHTML_DIR); each item gives its file name and SHA-256. The layout run measured these files.',
    items}, null, 2) + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
