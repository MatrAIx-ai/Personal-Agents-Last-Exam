'use strict';
// Browser acceptance for Lintel's App-owned pages on the public Web Host.
// Drives the pages in headless Chromium and confirms every effect through MCP,
// on the same run the Host serves: node apps/lintel/tests/gui.browser.cjs
// First the scripted workflows on the smoke fixture, then the pages and the ordered workflow on the App's own default seed.
// LINTEL_BROWSER_CHANNEL=chrome uses an installed Chrome instead of Playwright's own Chromium.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..');
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { prepare } = require(path.join(root, 'runtime/prepare.cjs'));
const { prepareSmoke } = require('./smoke-package.cjs');
const catalog = require('../data/catalog.json'), shipped = require('../gui/web/photos.json');
// Photographs loaded on this machine only (scripts/local-photos.py) are checked when they are there.
const localIndex = path.join(__dirname, '../gui/web/photos-local/index.json'), local = fs.existsSync(localIndex) ? JSON.parse(fs.readFileSync(localIndex, 'utf8')) : {};
const photos = { ...shipped }; for (const [k, list] of Object.entries(local)) photos[k] = [...list, ...(shipped[k] || [])];
const out = path.resolve(process.env.LINTEL_GUI_REPORT_DIR || path.join(root, '.artifacts/web/lintel'));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lintel-gui-'));
  const smoke = prepareSmoke(prepare, path.join(root, 'apps/lintel')), registry = smoke.registry;
  const browser = await chromium.launch({ headless: true, channel: process.env.LINTEL_BROWSER_CHANNEL || undefined });
  const checks = [];
  const record = (name, condition = true, detail = '') => { assert.ok(condition, name + (detail ? ': ' + detail : '')); checks.push(name); console.log('ok - ' + name); };
  // The pages group homes at one address and building name.
  const building = l => (l.building || '') + '|' + l.address.replace(/,? (?:Unit |Apt |#)[^,]+/, ''), buildings = items => new Set(items.map(building)).size;
  let host, infra, context, real, ordered, inspector, traveller, loader;
  try {
    host = await start({ app: 'lintel', registry, stateDir, run: 'gui-browser', profile: 'sandbox' });
    infra = new Client('lintel', 'infra', host.run, stateDir, 'lintel-gui-inspector', { registry }); await infra.initialize();
    const mcp = (name, args = {}) => host.client.call(name, args);
    const version = async () => (await mcp('lintel.policies.get')).version;
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await context.newPage(); page.setDefaultTimeout(8000);
    const problems = [];
    // The App as a plain start shows it: a real city's listings and a renter with history.
    // One renter in each city collected on 31 December 2026: the search, the map, a listing and the account pages.
    async function cities() {
      const dir = path.join(__dirname, '../fixtures/evaluation'), load = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const clocks = load('clocks.json'), binding = load('binding.json'), { renters } = load('renters.json');
      const registryFile = path.join(root, 'apps/lintel.registry.json');
      traveller = await start({ app: 'lintel', registry: registryFile, stateDir, run: 'gui-cities', profile: 'sandbox' });
      loader = new Client('lintel', 'infra', traveller.run, stateDir, 'lintel-gui-cities', { registry: registryFile }); await loader.initialize();
      const call = (name, args = {}) => traveller.client.call(name, args);
      await page.goto(traveller.accessUrl); await page.locator('.home-page').waitFor();
      const only = (process.env.LINTEL_GUI_CITIES || '').split(',').filter(Boolean);
      const added = [...new Set(renters.map(r => r.city))].filter(c => !['chicago', 'austin', 'philadelphia'].includes(c));
      for (const [i, city] of added.entries()) {
        if (only.length && !only.includes(city)) continue;
        // A different renter story in each city, so the eight between them open eight of the ten.
        const renter = renters.filter(r => r.city === city)[i], data = load(renter.seed), name = city.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
        const { version } = await loader.call('env.snapshot', {});
        assert.equal((await loader.call('env.load_seed', { expected_version: version, data, binding, virtual_now: clocks[renter.seed].initial_time })).status, 'ready');
        await page.goto(traveller.url + '/rentals'); await page.locator('.card').first().waitFor(); await page.locator('.map .cluster, .map .pin').first().waitFor();
        const title = await page.getByRole('heading', { level: 1 }).first().innerText();
        const listed = data.listings.filter(l => l.status === 'listed'), hood = Object.entries(listed.reduce((n, l) => ({ ...n, [l.neighborhood]: (n[l.neighborhood] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0][0];
        record(name + ': the search page names the city and shows its homes', title.startsWith(name + ' Rental Listings'), title);
        await shot('city-' + city);
        await page.goto(traveller.url + '/rentals?neighborhood=' + encodeURIComponent(hood)); await page.locator('.card').first().waitFor();
        const shown = await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing)), byId = Object.fromEntries(data.listings.map(l => [l.id, l]));
        record(name + ': a neighborhood filter leaves only homes there', shown.length > 0 && shown.every(id => byId[id].neighborhood === hood), hood);
        await page.goto(traveller.url + '/listing/' + shown[0]); await page.locator('.save-home').waitFor(); await page.locator('canvas').first().waitFor();
        await shot('city-' + city + '-listing');
        const applications = (await call('lintel.applications.list', {})).applications;
        await page.goto(traveller.url + '/plan/applications'); await page.locator('main [data-application]').first().waitFor();
        record(name + ': the account shows this renter\'s applications', await page.locator('main [data-application]').count() === applications.length && applications.length === data.applications.length, renter.seed);
      }
    }
    // Saved homes, messages, editing a search, the sign-in and the entries that are not available.
    async function newPages() {
      await real?.close();
      real = await start({ app: 'lintel', registry: path.join(root, 'apps/lintel.registry.json'), stateDir, run: 'gui-pages', profile: 'sandbox' });
      const call = (name, args = {}) => real.client.call(name, args), found = { items: catalog.cities.chicago.listings.map(l => ({ ...l, listed_date_published: !l.provenance.filled.includes('listed_at') })) };
      await page.goto(real.accessUrl); await page.locator('.home-page').waitFor();
      const listed = (await call('lintel.favorites.list')).favorites.map(f => f.listing.id);
      await page.goto(real.url + '/favorites'); await page.locator('.card').first().waitFor();
      record('Favorites: the page lists the saved homes, latest first', listed.length > 0 && (await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing))).join() === listed.join());
      await page.goto(real.url + '/rentals'); await page.locator('.card').first().waitFor();
      const id = (await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing))).find(x => !listed.includes(x)), mark = page.locator('.card[data-listing="' + id + '"] .heart');
      await mark.click(); await toast(/Saved to Favorites/);
      const added = (await call('lintel.favorites.list')).favorites.some(f => f.listing.id === id);
      await mark.click(); await toast(/Removed from Favorites/);
      record('Favorites: the heart saves a home and removes it', added && !(await call('lintel.favorites.list')).favorites.some(f => f.listing.id === id));
      await page.goto(real.url + '/listing/' + id); await page.locator('.save-home').click(); await toast(/Saved to Favorites/);
      record('Favorites: Save on a listing saves it', (await call('lintel.favorites.list')).favorites[0].listing.id === id);
      await page.getByLabel('Message', { exact: true }).fill('Is parking included?'); await page.getByRole('button', { name: 'Check availability' }).click();
      await page.waitForURL(new RegExp('/messages/' + id)); await page.locator('.bubble').waitFor();
      record('Messages: the contact form writes to the landlord', (await call('lintel.messages.list', { id })).conversations[0].messages[0].text === 'Is parking included?');
      await page.getByLabel('Reply').fill('Thank you.'); await page.getByRole('button', { name: 'Send' }).click(); await page.locator('.bubble').nth(1).waitFor();
      record('Messages: a reply joins the conversation', (await call('lintel.messages.list', { id })).conversations[0].messages.length === 2);
      await page.goto(real.url + '/messages'); await page.locator('.conversation').first().waitFor();
      record('Messages: one entry per conversation', await page.locator('.conversation').count() === (await call('lintel.messages.list')).conversations.length);
      const search = (await call('lintel.saved_searches.list')).saved_searches.find(x => x.status === 'active');
      await page.goto(real.url + '/updates'); await page.locator('.saved[data-search="' + search.id + '"]').getByRole('link', { name: 'Edit' }).click();
      await page.locator('.filter-bar .pill').nth(2).click();
      await page.getByRole('group', { name: 'Bathrooms' }).getByRole('button', { name: '1+', exact: true }).click(); await page.locator('.dropdown-panel:not([hidden]) .see').click();
      await page.waitForURL(/min_bathrooms=1/); await page.getByRole('button', { name: 'Update saved search' }).click(); await toast(/Saved search updated/);
      const edited = (await call('lintel.saved_searches.list')).saved_searches.find(x => x.id === search.id);
      record('Saved searches: Edit changes the search in place', edited.criteria.min_bathrooms === 1 && edited.criteria.max_rent === search.criteria.max_rent && edited.edited_at !== null);
      const undated = found.items.find(l => !l.listed_date_published); await page.goto(real.url + '/listing/' + undated.id); await page.locator('.fact-listing').waitFor();
      record('Default seed: a listing date the page did not show reads as not published', /not published/.test(await page.locator('.fact-listing').innerText()));
      const gaps = await page.locator('.detail-main button.absent').all(); for (const button of gaps) { await button.click(); await toast(/not available: /); }
      record('Default seed: a listing without building facts keeps the entry for each and says why', gaps.length === 6, String(gaps.length));
      await page.goto(real.url + '/rentals'); await page.locator('.map-extra').waitFor(); for (const button of await page.locator('.map-extra button').all()) { await button.click(); await toast(/not available: /); }
      for (const name of ['Buy', 'Sell', 'Get a mortgage', 'Find an agent']) { await page.getByLabel('Primary').getByRole('link', { name, exact: true }).click(); await page.waitForURL(/not-available/); await page.getByText('This is not available on Lintel.').waitFor(); }
      record('Entries for what Lintel does not offer can be opened and say why');
      await page.getByRole('link', { name: 'Sign out' }).click(); await page.locator('.home-page').waitFor(); await page.goto(real.url + '/plan/lease'); await page.locator('.sign-in').waitFor();
      const hidden = await page.locator('.plan-body').count() === 0; await page.locator('.sign-in').getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL(/plan\/lease$/);
      record('Sign out hides the account pages, and signing in returns to the page asked for', hidden);
    }
    async function defaultSeed() {
      real = await start({ app: 'lintel', registry: path.join(root, 'apps/lintel.registry.json'), stateDir, run: 'gui-default', profile: 'sandbox' });
      const call = (name, args = {}) => real.client.call(name, args);
      await page.goto(real.accessUrl); await page.locator('.home-page').waitFor(); await page.goto(real.url + '/rentals');
      await page.locator('.card').first().waitFor();
      const everything = async criteria => { const items = []; for (;;) { const p = await call('lintel.listings.search', { ...criteria, limit: 100, offset: items.length }); items.push(...p.items); if (items.length >= p.total) return { items, total: p.total }; } };
      const found = await everything({});
      record('Default seed: every home in the city is counted, one card per building', (await page.locator('.count').innerText()).startsWith(found.total + ' ') && found.total === catalog.cities.chicago.listings.length && await page.locator('.card').count() === buildings(found.items));
      const map = page.locator('.map.real'), tags = () => page.locator('.map .pin, .map .cluster').evaluateAll(nodes => nodes.map(n => ({ text: n.textContent, id: n.dataset.listing, x: parseFloat(n.style.left), y: parseFloat(n.style.top) })));
      await page.locator('.map .cluster').first().waitFor();
      const located = found.items.filter(l => l.latitude !== null), first = await tags();
      const onMap = first.reduce((n, t) => n + (t.id ? located.filter(l => building(l) === building(found.items.find(f => f.id === t.id))).length : Number(/^(\d+) homes?$/.exec(t.text)[1])), 0);
      record('Default seed: pins and clusters hold every home with a published location', onMap === located.length && (await page.locator('.map-badge').innerText()).startsWith(located.length === found.total ? found.total + ' homes' : located.length + ' of ' + found.total));
      const priced = first.filter(t => t.id).map(t => ({ ...t, lat: found.items.find(l => l.id === t.id).latitude })).sort((a, b) => b.lat - a.lat);
      record('Default seed: price pins run north to south by their published latitude', priced.length > 5 && priced.every((t, i) => i === 0 || t.y >= priced[i - 1].y - 0.01));
      record('Default seed: no two map tags overlap', first.every((a, i) => first.every((b, j) => i === j || Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 22)));
      const painted = await page.locator('.map-canvas').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 404) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return [seen.has('165,216,236'), seen.size, seen.has('207,229,195')]; });
      record('Default seed: the map draws water, parks and roads', painted[0] && painted[2] && painted[1] > 5);
      const settle = async before => { await page.waitForFunction(old => [...document.querySelectorAll('.map .pin, .map .cluster')].map(n => n.textContent + n.style.left).join() !== old, before.map(t => t.text + t.x + 'px').join()); return tags(); };
      await page.locator('.map .cluster').first().click();
      const inside = await settle(first);
      record('Default seed: a cluster opens into its buildings', inside.length > 1);
      await page.getByRole('button', { name: 'Zoom out', exact: true }).click(); const outside = await settle(inside);
      await page.getByRole('button', { name: 'Zoom in', exact: true }).click(); await settle(outside);
      await page.getByRole('button', { name: 'Show all' }).click(); await page.waitForFunction(n => document.querySelectorAll('.map .pin, .map .cluster').length === n, first.length);
      const beforeDrag = await tags(), box = await map.boundingBox();
      await page.mouse.move(box.x + 90, box.y + 400); await page.mouse.down(); await page.mouse.move(box.x + 190, box.y + 440, { steps: 4 }); await page.mouse.up();
      const moved = await settle(beforeDrag), same = moved.find(t => t.id === priced[3].id);
      record('Default seed: zoom buttons, Show all and dragging move the map', Math.abs(same.x - priced[3].x - 100) < 1 && Math.abs(same.y - priced[3].y - 40) < 1);
      await page.getByRole('button', { name: 'Show all' }).click();
      const names = new Set(found.items.filter(l => l.building).map(building)).size;
      record('Default seed: cards name the building', await page.locator('.card-building').count() === names && names > 80);
      const several = page.locator('.card', { has: page.locator('a.chip') }).first(), chip = several.locator('a.chip').last();
      const chipId = (await chip.getAttribute('href')).split('/').pop(), chipHome = found.items.find(l => l.id === chipId), alike = found.items.filter(l => building(l) === building(chipHome) && l.bedrooms === chipHome.bedrooms);
      record('Default seed: a card\'s size tag shows and opens the lowest rent of that size', chipHome.rent === Math.min(...alike.map(l => l.rent)) && (await chip.innerText()).startsWith('$' + chipHome.rent.toLocaleString('en-US')));
      const cardIds = await page.locator('.card').evaluateAll(nodes => nodes.map(n => n.dataset.listing)), starting = found.items.find(l => l.rent_from && cardIds.includes(l.id));
      record('Default seed: a starting rent is marked as one', (await page.locator('.card[data-listing="' + starting.id + '"] .price').innerText()).endsWith('+/mo'));
      const labelled = found.items.find(l => l.badges && cardIds.includes(l.id) && l.days_listed === null), shownLabels = await page.locator('.card[data-listing="' + labelled.id + '"] .badge').allInnerTexts();
      record('Default seed: a card shows the labels its listing publishes', shownLabels.length > 0 && shownLabels.every((t, i) => i > 1 || t === labelled.badges[i] || /available homes/.test(t)));
      const notable = found.items.find(l => l.standout && cardIds.includes(l.id));
      record('Default seed: a card names what stands out in the building', (await page.locator('.card[data-listing="' + notable.id + '"] .amenity-line').innerText()) === notable.standout);
      record('Default seed: no card shows a missing value', !/null|undefined|NaN/.test(await page.locator('.results').innerText()));
      await shot('default-search');
      await page.getByRole('button', { name: /Beds & baths/ }).click();
      await page.getByRole('group', { name: 'Bathrooms' }).getByRole('button', { name: '2+', exact: true }).click();
      const baths = await call('lintel.listings.search', { min_bathrooms: 2, limit: 100 });
      await see(baths.total); await page.waitForURL(/min_bathrooms=2/);
      await page.locator('.count', { hasText: baths.total + ' rental' }).waitFor();
      record('Default seed: the bathroom filter matches listings.search', baths.total > 0 && baths.items.every(l => l.bathrooms >= 2) && await page.locator('.card').count() === buildings(baths.items));
      const applied = async (criteria, pattern) => { const { total } = await call('lintel.listings.search', { ...criteria, limit: 1 }); await see(total); await page.waitForURL(pattern); await page.locator('.count', { hasText: total + ' rental' }).waitFor(); return total; };
      await page.goto(real.url + '/rentals'); await page.getByRole('button', { name: 'Beds & baths' }).click();
      await page.getByRole('group', { name: 'Bedrooms' }).getByRole('button', { name: '2+', exact: true }).click(); await page.getByLabel('Use exact match').check();
      record('Default seed: an exact bedroom match leaves out larger homes', await applied({ bedrooms: 2 }, /[?&]bedrooms=2/) < (await call('lintel.listings.search', { min_bedrooms: 2, limit: 1 })).total);
      await page.goto(real.url + '/rentals'); await page.getByRole('button', { name: 'Price' }).click();
      const highest = page.getByLabel('Highest rent'); await highest.focus(); for (let i = 0; i < 25; i++) await highest.press('ArrowLeft');
      const cap = Number(await page.getByLabel('Maximum rent').inputValue());
      record('Default seed: the price slider fills the amount and its bars, and filters by it', cap > 0 && cap === Number(await highest.inputValue()) && await page.locator('.bars .out').count() > 0 && await page.locator('.bars span').evaluateAll(b => b.some(x => x.offsetHeight > 60)) && await applied({ max_rent: cap }, new RegExp('max_rent=' + cap)) < found.total);
      await page.goto(real.url + '/rentals'); await page.getByRole('button', { name: 'Filters' }).click();
      await page.getByRole('button', { name: 'In-unit laundry' }).click(); await page.getByRole('button', { name: 'Elevator' }).click();
      const equipped = found.items.filter(l => l.amenities?.includes('in_unit_laundry') && l.amenities.includes('elevator'));
      record('Default seed: amenities filter to the homes that publish all of them', equipped.length > 0 && await applied({ amenities: ['in_unit_laundry', 'elevator'] }, /amenities=/) === equipped.length);
      await page.getByRole('button', { name: 'Save search' }).click(); await toast(/Search saved/);
      await page.goto(real.url + '/updates'); const kept = page.locator('.saved', { hasText: 'In-unit laundry, Elevator' }); await kept.locator('h3 a').click(); await page.locator('.count', { hasText: equipped.length + ' rental' }).waitFor();
      record('Default seed: a saved amenity search opens the same results');
      for (const [text, home_type, tile] of [['Houses', 'house', /^House/], ['Townhomes', 'townhouse', /^Townhome/]]) {
        await page.goto(real.url + '/rentals'); await page.getByRole('button', { name: 'Property type' }).click(); await page.getByRole('group', { name: 'Home type' }).getByRole('button', { name: text, exact: true }).click();
        const of = found.items.filter(l => l.home_type === home_type), n = await applied({ home_type }, new RegExp('home_type=' + home_type));
        await page.locator('.card').first().waitFor(); const chosen = await page.locator('.card').evaluateAll(x => x.map(c => c.dataset.listing));
        await page.locator('.card a.card-address').first().click(); const kind = page.locator('.fact-tile').first(); await kind.waitFor();
        record('Default seed: ' + text + ' filters to that home type, and its listing says so', n > 30 && n === of.length && chosen.every(id => of.some(l => l.id === id)) && tile.test((await kind.innerText()).trim()));
      }
      await page.goto(real.url + '/rentals?min_bathrooms=2'); await page.locator('.card').first().waitFor(); const before = await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing).join());
      await page.locator('select.sort').selectOption('sqft'); await page.waitForFunction(old => { const now = [...document.querySelectorAll('.card')].map(x => x.dataset.listing).join(); return now && now !== old; }, before);
      const area = id => Math.max(...baths.items.filter(l => building(l) === building(found.items.find(x => x.id === id))).map(l => l.sqft ?? -1)), areas = (await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing))).map(area);
      record('Default seed: sorting by square feet puts the largest home first and keeps the filters', areas.length > 2 && areas.every((n, i) => i === 0 || areas[i - 1] >= n) && page.url().includes('min_bathrooms=2'));
      await page.goto(real.url + '/rentals'); await page.locator('.map .cluster').first().waitFor();
      const edgeInk = () => page.locator('.map-canvas').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 125 && d[i + 2] > 185) n++; return n; });
      const withEdge = await edgeInk(); await page.getByRole('button', { name: 'Remove boundary' }).click(); await page.getByRole('button', { name: 'Show boundary' }).waitFor(); await page.waitForTimeout(100); const withoutEdge = await edgeInk();
      await page.getByRole('button', { name: 'Show boundary' }).click(); await page.waitForTimeout(100);
      record('Default seed: the city boundary can be removed and shown again', withEdge > 200 && withoutEdge === 0 && await edgeInk() > 200);
      const placed = (await page.locator('.card').evaluateAll(n => n.map(x => x.dataset.listing))).find(id => located.some(l => l.id === id)); await page.locator('.card[data-listing="' + placed + '"]').hover();
      record('Default seed: pointing at a card marks its tag on the map', await page.locator('.map .hot').count() === 1);
      const routes = ['/', '/rentals', '/favorites', '/messages', '/updates', '/inbox', '/help', '/plan/tours', '/plan/applications', '/plan/lease', '/plan/renewal', '/plan/offers', '/plan/notice', '/plan/payments'];
      const bare = found.items.find(l => l.application_fee === null && l.description === ''), full = (await call('lintel.listings.search', { lease_months: 12, limit: 100 })).items.find(l => l.application_fee > 0 && l.phone);
      const draft = (await call('lintel.applications.list')).applications.find(a => a.status === 'draft');
      routes.push('/listing/' + bare.id, '/listing/' + full.id, '/plan/applications/' + draft.id);
      const shown = {};
      for (const route of routes) {
        await page.goto(real.url + route);
        await page.locator('main h1, main h2, main .plan-body > *').first().waitFor();
        await page.locator('.loading').waitFor({ state: 'detached' });
        await page.locator('details').evaluateAll(nodes => nodes.forEach(n => { n.open = true; }));
        for (const toggle of await page.locator('.saved-toggle').all()) await toggle.click();
        await page.waitForTimeout(50);
        shown[route] = await page.locator('body').innerText();
        await shot('default' + route.replace(/\W+/g, '-'));
      }
      const ids = /\b(lst|slot|tour|app|led|lease|rnw|trq|ofr|opt|ntc|ss|ntf|ll)-[0-9a-z-]*\d/;
      const leaks = Object.entries(shown).filter(([, text]) => ids.test(text) || /undefined|NaN|\bnull\b/.test(text)).map(([route, text]) => route + ' ' + (ids.exec(text) || ['missing value'])[0]);
      record('Default seed: no page shows a record ID or a missing value', leaks.length === 0, leaks.join(', '));
      record('Default seed: a listing says what it does not publish', shown['/listing/' + bare.id].includes('Not published') && shown['/listing/' + bare.id].includes('charges none') && !shown['/listing/' + bare.id].includes("What's special"));
      record('Default seed: a listing shows its published contact, fee and description', [full.phone, '$' + full.application_fee, full.description].every(t => shown['/listing/' + full.id].includes(t)));
      const groups = Object.values(Object.groupBy(found.items, building)).filter(g => new Set(g.map(l => l.bedrooms)).size > 1).sort((x, y) => y.length - x.length), homes = groups[0], opened = homes[homes.length - 1];
      await page.goto(real.url + '/listing/' + opened.id); await page.locator('.unit-table').waitFor();
      const row = page.locator('.unit-table tbody tr');
      record('Default seed: a listing\'s table holds every home in its building', homes.length > 1 && await row.count() === homes.length && await page.locator('.unit-table tr.current').getAttribute('data-home') === opened.id);
      const column = async n => (await page.locator('.unit-table tbody td:nth-child(' + n + ')').allInnerTexts()).filter(x => x !== '—').map(x => Number(x.replace(/[^0-9]/g, '')));
      await page.getByRole('button', { name: 'Rent', exact: true }).click(); const rising = await column(4); await page.getByRole('button', { name: 'Rent', exact: true }).click(); const falling = await column(4);
      record('Default seed: the table sorts by rent both ways', rising.length === homes.length && rising.every((n, i) => i === 0 || rising[i - 1] <= n) && falling.every((n, i) => i === 0 || falling[i - 1] >= n) && await page.locator('[aria-sort="descending"]').count() === 1);
      await page.locator('.units .size-tab').last().click(); const largest = Math.max(...homes.map(l => l.bedrooms));
      record('Default seed: the size tabs filter the table', await row.count() === homes.filter(l => l.bedrooms === largest).length);
      await page.locator('.units .size-tab').first().click();
      const otherHome = homes.find(l => l.id !== opened.id); await page.locator('[data-home="' + otherHome.id + '"] a').click(); await page.waitForURL('**/listing/' + otherHome.id);
      await page.locator('.unit-table').waitFor();
      record('Default seed: View opens another home of the building', await page.locator('.unit-table tr.current').getAttribute('data-home') === otherHome.id);
      const rich = found.items.find(l => l.amenities && l.admin_fee && l.latitude !== null); await page.goto(real.url + '/listing/' + rich.id); await page.locator('.unit-table').waitFor();
      record('Default seed: a listing lists its published amenities', await page.locator('.fact-group .ticks li').count() === rich.amenities.length);
      record('Default seed: the calculator shows the administration fee it publishes', (await page.locator('.cost-totals').innerText()).includes('$' + (rich.admin_fee + (rich.deposit || 0)).toLocaleString('en-US')));
      await page.getByLabel('Home for the estimate').selectOption(''); const span = homes => { const r = homes.map(l => l.rent); return '$' + Math.min(...r).toLocaleString('en-US') + ' – $' + Math.max(...r).toLocaleString('en-US'); };
      record('Default seed: the calculator gives a building its range of rents', (await page.locator('.cost-totals').innerText()).includes(span(found.items.filter(l => building(l) === building(rich)))));
      record('Default seed: the neighborhood map marks the building', await page.locator('.area-map .pin.here').count() === 1 && !(await page.locator('.detail-tabs').isVisible()));
      const facts = (await call('lintel.listings.get', { id: rich.id })).building_facts;
      record('Default seed: a listing shows its building\'s nearby places, schools and office hours', await page.locator('.place-table tbody tr').count() === facts.nearby.length && await page.locator('.schools li').count() === facts.schools.length && await page.locator('.hours dt').count() === facts.office_hours.length && facts.nearby.length > 0);
      record('Default seed: pet terms and parking read as published', await page.locator('.fact-pets li').count() === facts.pet_terms.length && await page.locator('.fact-parking').innerText().then(t => facts.parking.every(p => t.includes(p))));
      await page.locator('.question summary').first().click(); record('Default seed: the questions open to answers from the listing', (await page.locator('.question[open] p').first().innerText()).includes(rich.address));
      await page.locator('.main').evaluate(m => { m.scrollTop = 900; }); await page.locator('.detail-tabs').waitFor(); const marked = [];
      for (const name of ['Facts, features & policies', 'Neighborhood', 'Cost calculator']) { await page.locator('.detail-tabs').getByRole('link', { name }).click(); await page.waitForTimeout(80); marked.push(await page.locator('.detail-tabs [aria-current]').innerText() === name); }
      record('Default seed: once the picture is gone the section tabs show and mark the section', marked.every(Boolean));
      await page.setViewportSize({ width: 390, height: 800 }); await page.goto(real.url + '/listing/' + rich.id); await page.locator('.unit-table').waitFor();
      record('Default seed: a listing fits a phone', await page.locator('.main').evaluate(m => m.scrollWidth <= m.clientWidth)); await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(real.url + '/listing/' + [...found.items].sort((x, y) => (photos[building(y)] || []).length - (photos[building(x)] || []).length)[0].id); await page.locator('.gallery-note').waitFor(); const pictures = await page.locator('.dot').count();
      const current = () => page.locator('.dot').evaluateAll(d => d.findIndex(x => x.getAttribute('aria-current') === 'true')), seenAt = [await current()];
      await page.getByRole('button', { name: 'Next picture' }).click(); seenAt.push(await current()); await page.getByRole('button', { name: 'Previous picture' }).click(); await page.getByRole('button', { name: 'Previous picture' }).click(); seenAt.push(await current());
      await page.getByRole('button', { name: /See all pictures/ }).click(); await page.getByRole('dialog', { name: 'All pictures' }).waitFor();
      record('Default seed: the gallery steps, wraps around and opens all pictures', seenAt.join() === '0,1,' + (pictures - 1) && await page.locator('.picture-grid > div').count() === pictures);
      await page.getByRole('button', { name: 'Close' }).click(); await page.locator('dialog').waitFor({ state: 'detached' });
      const loaded = async () => { const img = page.locator('.gallery-stage img'); await img.waitFor(); return img.evaluate(async i => { await i.decode(); return i.naturalWidth > 0; }); };
      const gallery = async item => { await page.goto(real.url + '/listing/' + item.id); await page.locator('.gallery-note').waitFor(); return page.locator('.gallery-note').innerText(); };
      const pictured = found.items.find(l => photos[building(l)]), photo = photos[building(pictured)][0], note = await gallery(pictured);
      const links = await page.locator('.gallery-note a').evaluateAll(a => a.map(x => x.getAttribute('href')));
      record('Default seed: a photo of the building loads with its author, licence and source',
        await loaded() && (!photo.author || note.includes(photo.author)) && note.includes(photo.license) && links.includes(photo.source) && await page.locator('.gallery-arrow').count() === (photos[building(pictured)].length > 1 ? 2 : 0));
const plain = found.items.find(l => !photos[building(l)]); await page.goto(real.url + '/listing/' + plain.id); await page.locator('.gallery .no-photo').waitFor();
      record('Default seed: a building without a photo says so and shows no picture', await page.locator('.gallery img').count() === 0);

      const footer = await page.locator('.site-footer a').evaluateAll(nodes => nodes.map(n => new URL(n.href).pathname));
      record('Default seed: every page has the footer and each footer link is one of the pages checked', footer.length > 8 && footer.every(p => routes.includes(p)) && Object.values(shown).every(t => t.includes('Lintel Rentals')));
      const digests = (await call('lintel.alerts.list')).alerts.flatMap(a => a.digests);
      const notes = (await call('lintel.notifications.list')).notifications.filter(n => n.kind === 'saved_search.digest');
      record('Default seed: each past digest on Updates counts the listings its notification names', digests.length > 0 && digests.length === notes.length && digests.every(d => {
        const count = Number(/^Daily digest: (\d+) /.exec(notes.find(n => n.id === d.id).title)[1]);
        return count === d.listing_ids.length && count > 0;
      }));
      await page.goto(real.url + '/updates'); await page.locator('.saved-toggle').first().click();
      for (const d of digests) assert.match(await page.locator('[data-digest="' + d.id + '"] > b').innerText(), new RegExp(': ' + d.listing_ids.length + ' listings?$'));
      record('Default seed: those counts are on the page');
      const offers = (await call('lintel.offers.list')).offers;
      record('Default seed: the landlord\'s earlier offer is on the offers page', offers.length > 0 && offers.every(o => shown['/plan/offers'].includes('Extend to ' + o.term_months + ' months')));
    }
    // The ordered workflow on real listings: the default seed's renter searches, tours, applies, renews and answers
    // an offer. Each step is confirmed through MCP, and its screenshot is the one in evidence/screenshots.
    async function workflow() {
      const registry = path.join(root, 'apps/lintel.registry.json');
      ordered = await start({ app: 'lintel', registry, stateDir, run: 'gui-workflow', profile: 'sandbox' });
      inspector = new Client('lintel', 'infra', ordered.run, stateDir, 'lintel-gui-workflow', { registry }); await inspector.initialize();
      const call = (name, args = {}) => ordered.client.call(name, args), go = route => page.goto(ordered.url + route);
      const dialog = async name => { const d = page.getByRole('dialog', { name }); await d.waitFor(); return d; };
      await page.goto(ordered.accessUrl); await page.locator('.home-page').waitFor(); await go('/rentals'); await page.locator('.card').first().waitFor(); await page.locator('.map .cluster').first().waitFor();
      await shot('search');
      await go('/rentals?min_bedrooms=1&pets=cats'); await page.locator('.card').first().waitFor();
      const before = (await call('lintel.saved_searches.list')).saved_searches.filter(x => x.status === 'active').length;     // the tool lists deleted ones too, the page does not
      await page.getByRole('button', { name: 'Save search' }).click(); await toast(/Search saved/);
      const searches = (await call('lintel.saved_searches.list')).saved_searches.filter(x => x.status === 'active');
      record('Workflow on real listings: a search is saved', searches.length === before + 1 && searches.some(x => x.criteria.min_bedrooms === 1 && x.criteria.pets === 'cats'));
      await go('/updates'); await page.locator('.saved').nth(before).waitFor(); await shot('updates');
      record('Workflow on real listings: the updates page lists the active searches and no deleted one', await page.locator('.saved').count() === before + 1);

      const home = (await call('lintel.listings.get', { id: 'lst-chi-0053' })).listing;
      await go('/listing/' + home.id); await heading(home.building); await shot('listing');
      await page.locator('#tour').getByRole('button', { name: '1:00 pm' }).click();
      await page.getByRole('button', { name: 'Request this time' }).click();
      const tour = await dialog('Confirm your tour'), known = (await call('lintel.tours.list', {})).tours.map(t => t.id);
      await shot('tour-confirm');
      await tour.getByRole('button', { name: 'Confirm tour' }).click(); await page.waitForURL(/\/plan\/tours$/);
      const booked = (await call('lintel.tours.list', {})).tours.find(t => !known.includes(t.id));
      record('Workflow on real listings: the tour is booked', booked?.status === 'confirmed' && booked.listing_id === home.id);
      await page.locator('[data-tour="' + booked.id + '"]').waitFor(); await shot('tours');
      const listed = await page.locator('[data-tour]').evaluateAll(nodes => nodes.map(n => n.dataset.tour)), starts = Object.fromEntries((await call('lintel.tours.list', {})).tours.map(t => [t.id, t]));
      const times = status => listed.filter(id => (starts[id].status === 'confirmed') === status).map(id => Date.parse(starts[id].start));
      record('Workflow on real listings: the next tour comes first, then past ones newest first', times(true).length === 2 && times(true)[0] < times(true)[1] && times(false).every((t, i, all) => i === 0 || all[i - 1] >= t));

      await go('/plan/applications/app-000005');
      await page.getByLabel('Document type').selectOption('pay_stub'); await page.getByLabel('Document name').fill('November pay stub');
      await page.getByRole('button', { name: 'Add document' }).click(); await toast(/Document added/);
      await page.getByRole('button', { name: 'Review and submit' }).click();
      const submit = await dialog('Submit application'); await shot('application-submit');
      await submit.getByRole('button', { name: /^Submit/ }).click(); await toast(/submitted/);
      record('Workflow on real listings: the application is received', (await call('lintel.applications.get', { id: 'app-000005' })).application.status === 'received');

      await go('/plan/lease'); await page.locator('.lease-text pre').waitFor(); await shot('lease');
      await go('/plan/renewal'); await page.locator('[data-renewal="rnw-0001"] [data-option]').first().getByRole('button', { name: 'Choose' }).click();
      const accept = await dialog(/^Accept .* renewal$/); await shot('renewal-accept');
      await accept.getByRole('button', { name: 'Accept renewal' }).click(); await toast(/accepted/);
      const lease = (await call('lintel.lease.get')).lease;
      record('Workflow on real listings: the renewal sets the next term', (await call('lintel.renewal.get', { id: 'rnw-0001' })).renewal.status === 'accepted' && Boolean(lease.next_term));

      // The seed's own offer is already declined, so the landlord makes a new one.
      await inspector.call('env.apply_event', { expected_version: (await call('lintel.policies.get')).version, event: { event_id: 'evt-gui-workflow-offer', at: '2026-12-17T09:00:00-06:00', operation: 'lintel.offer.issue',
        payload: { offer_id: 'ofr-0002', lease_id: lease.id, kind: 'convert_term', term_months: 24, incentive: 500, respond_by: '2027-01-07T17:00:00-06:00' } } });
      await go('/plan/offers'); await page.locator('[data-offer="ofr-0002"]').waitFor(); await shot('offers');
      await page.locator('[data-offer="ofr-0002"]').getByRole('button', { name: 'Decline' }).click();
      await (await dialog('Decline this offer?')).getByRole('button', { name: 'Decline' }).click(); await toast(/Response sent/);
      record('Workflow on real listings: the offer is declined', (await call('lintel.offers.list')).offers.find(o => o.id === 'ofr-0002').status === 'declined');
      await go('/inbox'); await page.locator('.message').first().waitFor(); await shot('inbox');
      record('Workflow on real listings: the inbox lists every notification', await page.locator('.message').count() === (await call('lintel.notifications.list')).notifications.length);
    }
    page.on('pageerror', e => problems.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.type() + ': ' + m.text()); });
    const base = host.url;
    const heading = async text => page.getByRole('heading', { level: 1, name: text }).waitFor();
    const toast = async pattern => { const t = page.locator('#toast:not(.hide)', { hasText: pattern }); await t.waitFor(); return t.innerText(); };
    const shot = name => page.screenshot({ path: path.join(out, name + '.png') });

    // The button of a filter panel says how many homes the choice leaves, then applies it.
    const see = total => page.getByRole('button', { name: 'See ' + total + (total === 1 ? ' rental' : ' rentals') + ' available', exact: true }).click();

    // LINTEL_GUI_PART runs one part alone (smoke, seed, pages, workflow or cities), so the five can run side by side.
    const part = process.env.LINTEL_GUI_PART, wanted = name => !part || part === name;
    // Search results: list beside the map, filters in the URL, history.
    if (wanted('smoke')) {
    await page.goto(host.accessUrl); await page.locator('.home-page').waitFor(); await page.goto(host.url + '/rentals');
    await page.locator('.card').first().waitFor();
    const all = await mcp('lintel.listings.search', { limit: 100 });
    record('Search page counts every open listing the agent sees, one card per building', await page.locator('.card').count() === buildings(all.items) && (await page.locator('.count').innerText()).startsWith(all.items.length + ' '));
    record('Map shows one price pin per building', await page.locator('.map .pin').count() === buildings(all.items));
    record('Access token is removed from the address bar', !page.url().includes('access='));
    const allowed = (await host.client.request('tools/list')).result.tools.map(t => t.name);
    const controller = fs.readFileSync(path.join(root, 'apps/lintel/gui/web/app.js'), 'utf8');
    record('Pages cover every Lintel business tool', allowed.every(name => controller.includes("'" + name + "'")), allowed.filter(n => !controller.includes("'" + n + "'")).join(', '));
    record('Business discovery has no management tools', allowed.every(x => !x.startsWith('env.')));
    await shot('smoke-search');

    await page.getByRole('button', { name: 'Price' }).click();
    await page.getByLabel('Maximum rent').fill('1500');
    await see((await mcp('lintel.listings.search', { max_rent: 1500, limit: 1 })).total);
    await page.waitForURL(/max_rent=1500/);
    const cheap = await mcp('lintel.listings.search', { max_rent: 1500, limit: 100 });
    await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    record('Price filter matches listings.search with max_rent', await page.locator('.card').count() === buildings(cheap.items) && cheap.items.length < all.items.length);
    await page.getByRole('button', { name: /Beds & baths/ }).click();
    await page.getByRole('group', { name: 'Bedrooms' }).getByRole('button', { name: '2+' }).click();
    await see((await mcp('lintel.listings.search', { max_rent: 1500, min_bedrooms: 2, limit: 1 })).total);
    await page.waitForURL(/min_bedrooms=2/);
    const two = await mcp('lintel.listings.search', { max_rent: 1500, min_bedrooms: 2, limit: 100 });
    await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Bedroom filter combines with price', await page.locator('.card').count() === buildings(two.items));
    await page.reload(); await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Reload keeps the filters from the URL', await page.locator('.pill.active', { hasText: '2+' }).count() === 1);
    await page.goBack(); await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    record('Back returns to the previous filters', !page.url().includes('min_bedrooms'));
    await page.goForward(); await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Forward restores the later filters', page.url().includes('min_bedrooms=2'));
    await page.goBack(); await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    await page.locator('select.sort').selectOption('price_low');
    await page.waitForURL(/sort=price_low/);
    const prices = await page.locator('.card .price').allInnerTexts();
    const numbers = prices.map(p => Number(p.replace(/[^0-9]/g, '')));
    record('Sort orders cards by price', numbers.every((n, i) => i === 0 || numbers[i - 1] <= n));

    // Saved search, then Updates.
    await page.getByRole('button', { name: 'Save search' }).click();
    record('Saving a search shows no record ID', !/ss-\d/.test(await toast(/Search saved/)));
    let saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('Save search stores the current filters through MCP', saved.length === 1 && saved[0].criteria.max_rent === 1500 && saved[0].status === 'active');
    await page.getByRole('link', { name: 'Updates' }).click();
    await heading('Updates');
    record('Updates page shows the saved search', await page.locator('.saved').count() === 1 && (await page.locator('.saved h3').innerText()).includes('$1,500'));
    await shot('smoke-updates');

    // A concurrent MCP write makes the page's version stale: the write is refused and nothing is lost.
    await mcp('lintel.saved_searches.create', { criteria: { min_bedrooms: 2 }, expected_version: await version(), request_id: 'mcp-concurrent' });
    await page.locator('.saved').first().getByRole('button', { name: 'Delete' }).click();
    await toast(/Stale version/);
    saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('A stale page write is refused and keeps the concurrent MCP change', saved.length === 2 && saved.every(s => s.status === 'active'));
    await page.locator('.saved').nth(1).waitFor();
    await page.locator('.saved[data-search="ss-000001"]').getByRole('button', { name: 'Delete' }).click();
    await toast(/deleted/);
    saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('After the refresh the delete goes through', saved.find(s => s.id === 'ss-000001')?.status !== 'active' && saved.find(s => s.id === 'ss-000002').status === 'active');

    // Listing detail by direct route, then a tour request.
    await page.goto(base + '/listing/lst-0108');
    await heading('61 Mill Row, Apt B');
    record('Direct listing route renders the listing', (await page.locator('.detail-head .price').innerText()) === '$1,150/mo');
    record('Detail has section tabs and a sticky tour panel', await page.locator('.detail-tabs .tab').count() === 5 && await page.locator('#tour .side-card').count() === 1);
    await shot('smoke-listing');
    await page.getByRole('button', { name: '10:00 am' }).click();
    await page.getByRole('button', { name: 'Request this time' }).click();
    const tourDialog = page.getByRole('dialog', { name: 'Confirm your tour' });
    await tourDialog.waitFor();
    record('Tour request shows the quote before booking', (await tourDialog.innerText()).includes('Sat, Jun 12, 2027') && (await tourDialog.innerText()).includes('Theo Brandt'));
    await shot('smoke-tour-confirm');
    await tourDialog.getByRole('button', { name: 'Confirm tour' }).click();
    await page.waitForURL(/\/plan\/tours$/);
    let tours = (await mcp('lintel.tours.list', {})).tours;
    const booked = tours.find(t => t.slot_id === 'slot-0108-0612-1000');
    record('Confirmed tour is booked through MCP', booked && booked.status === 'confirmed');
    await page.locator('[data-tour="' + booked.id + '"]').waitFor();
    await shot('smoke-tours');
    const download = page.waitForEvent('download');
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Add to calendar' }).click();
    record('The calendar file is named after the tour, not its ID', /^tour-2027-06-12-61-mill-row\.ics$/.test((await download).suggestedFilename()));
    const ics = fs.readFileSync(await (await download).path(), 'utf8');
    record('Add to calendar downloads the tour export', ics.includes('BEGIN:VEVENT') && ics.includes('SEQUENCE:0'));

    // Reschedule, then a cancel whose first response is lost: the retry has one effect.
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Reschedule' }).click();
    const move = page.getByRole('dialog', { name: 'Reschedule tour' });
    await move.getByLabel('New time').selectOption('slot-0108-0612-1400');
    await move.getByRole('button', { name: 'Move tour' }).click();
    await toast(/moved/);
    tours = (await mcp('lintel.tours.list', {})).tours;
    record('Reschedule moves the tour through MCP', tours.find(t => t.id === booked.id).slot_id === 'slot-0108-0612-1400');
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'lintel.tours.cancel') { dropped = true; await route.fetch(); return route.abort(); }
      return route.continue();
    });
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('dialog', { name: 'Cancel this tour?' }).getByRole('button', { name: 'Cancel tour' }).click();
    await toast(/cancelled/);
    await page.unroute('**/api/call');
    tours = (await mcp('lintel.tours.list', {})).tours;
    record('A cancel retried after a lost response has one effect', dropped && tours.find(t => t.id === booked.id).status === 'cancelled' && tours.find(t => t.id === booked.id).sequence === 2);

    // Applications: add a document, then submit with the fee quote.
    await page.getByRole('link', { name: 'Applications' }).first().click();
    await page.locator('[data-application="app-000004"]').waitFor();
    await page.locator('[data-application="app-000004"]').getByRole('link', { name: 'Continue' }).click();
    await page.waitForURL(/\/plan\/applications\/app-000004$/);
    await page.getByLabel('Document type').selectOption('pay_stub');
    await page.getByLabel('Document name').fill('May pay stub');
    await page.getByRole('button', { name: 'Add document' }).click();
    await toast(/Document added/);
    let application = (await mcp('lintel.applications.get', { id: 'app-000004' })).application;
    record('Adding a document updates the application through MCP', application.missing_documents.length === 0 && application.documents.some(d => d.name === 'May pay stub'));
    await page.getByRole('button', { name: 'Review and submit' }).click();
    const submit = page.getByRole('dialog', { name: 'Submit application' });
    await submit.waitFor();
    const quote = (await mcp('lintel.applications.submit.preview', { id: 'app-000004' })).quote;
    record('Submit shows the same fee the quote gives', (await submit.innerText()).includes('$' + quote.fee));
    await shot('smoke-application-submit');
    await submit.getByRole('button', { name: /^Submit/ }).click();
    await toast(/submitted/);
    application = (await mcp('lintel.applications.get', { id: 'app-000004' })).application;
    record('Submitted application is received through MCP', application.status === 'received' && application.fee_charged === quote.fee);
    await page.reload(); await page.locator('.status.received').first().waitFor();
    record('Reload shows the submitted state', await page.getByRole('button', { name: 'Review and submit' }).isDisabled());

    // Lease, notice to vacate and its withdrawal.
    await page.goto(base + '/plan/lease');
    await page.getByRole('heading', { level: 2, name: '12 Tannery Row, Apt 4' }).waitFor();
    record('Lease page shows the lease text', (await page.locator('.lease-text pre').innerText()).length > 100);
    await shot('smoke-lease');
    await page.getByRole('link', { name: 'Notice to vacate', exact: true }).click();
    await page.getByLabel('Move-out date').fill('2027-08-31');
    await page.getByRole('button', { name: 'Check this date' }).click();
    const notice = page.getByRole('dialog', { name: 'Give notice to vacate' });
    await notice.waitFor();
    record('Notice shows the earliest dates from the quote', (await notice.innerText()).includes('Sat, Aug 7, 2027'));
    await notice.getByRole('button', { name: 'Give notice' }).click();
    await toast(/Notice given/);
    let lease = (await mcp('lintel.lease.get')).lease;
    record('Notice is given through MCP', lease.status === 'notice_given' && lease.notice.status === 'given' && lease.notice.end_date === '2027-08-31');
    await page.locator('[data-notice]').getByRole('button', { name: 'Withdraw' }).click();
    await page.getByRole('dialog', { name: 'Withdraw your notice?' }).getByRole('button', { name: 'Withdraw notice' }).click();
    await toast(/withdrawn/);
    lease = (await mcp('lintel.lease.get')).lease;
    record('Notice is withdrawn through MCP', lease.status === 'active' && lease.notice.status === 'withdrawn');

    // Renewal: ask for terms, then accept an option.
    await page.locator('.plan-tabs').getByRole('link', { name: 'Renewal' }).click();
    await page.locator('[data-renewal="rnw-0001"]').waitFor();
    await page.getByLabel('Term (months)').fill('6');
    await page.getByLabel('Note').fill('Six months please');
    await page.getByRole('button', { name: 'Ask for these terms' }).click();
    await toast(/Request sent/);
    let renewal = (await mcp('lintel.renewal.get', { id: 'rnw-0001' })).renewal;
    record('Terms request reaches the landlord through MCP', renewal.terms_requests.length === 1 && renewal.terms_requests[0].term_months === 6);
    await page.locator('[data-option="opt-12"]').getByRole('button', { name: 'Choose' }).click();
    const accept = page.getByRole('dialog', { name: 'Accept 12-month renewal' });
    await accept.waitFor();
    await shot('smoke-renewal-accept');
    await accept.getByRole('button', { name: 'Accept renewal' }).click();
    await toast(/accepted/);
    renewal = (await mcp('lintel.renewal.get', { id: 'rnw-0001' })).renewal;
    lease = (await mcp('lintel.lease.get')).lease;
    record('Renewal acceptance sets the next term through MCP', renewal.status === 'accepted' && lease.next_term && lease.next_term.rent === 1150);

    // Landlord offer issued by an event, declined from the page.
    await infra.call('env.apply_event', { expected_version: await version(), event: { event_id: 'evt-gui-offer', at: '2027-06-08T10:00:00-04:00', operation: 'lintel.offer.issue',
      payload: { offer_id: 'ofr-0001', lease_id: 'lease-0002', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: '2027-06-27T17:00:00-04:00' } } });
    await page.locator('.plan-tabs').getByRole('link', { name: 'Landlord offers' }).click();
    await page.locator('[data-offer="ofr-0001"]').waitFor();
    record('Offer from an event appears on the offers page', (await page.locator('[data-offer="ofr-0001"]').innerText()).includes('$500 credit'));
    await shot('smoke-offers');
    await page.locator('[data-offer="ofr-0001"]').getByRole('button', { name: 'Decline' }).click();
    await page.getByRole('dialog', { name: 'Decline this offer?' }).getByRole('button', { name: 'Decline' }).click();
    await toast(/Response sent/);
    const offer = (await mcp('lintel.offers.list')).offers.find(o => o.id === 'ofr-0001');
    record('Offer decline is recorded through MCP', offer.status === 'declined');

    // Payments, notifications, help, not found, withdrawn listing.
    await page.locator('.plan-tabs').getByRole('link', { name: 'Payments' }).click();
    const ledger = (await mcp('lintel.payments.schedule')).ledger;
    await page.locator('.ledger tbody tr').first().waitFor();
    record('Payments page lists the ledger', await page.locator('.ledger tbody tr').count() === ledger.length);
    await page.getByLabel('Sections').getByRole('link', { name: 'Inbox' }).click();
    await heading('Inbox');
    const notes = (await mcp('lintel.notifications.list')).notifications;
    record('Inbox lists every notification', await page.locator('.message').count() === notes.length);
    await shot('smoke-inbox');
    const withdrawn = all.items.length ? (await infra.call('env.snapshot', {})).snapshot.data.listings.find(l => l.status === 'withdrawn') : null;
    await page.goto(base + '/listing/' + withdrawn.id);
    await page.getByRole('heading', { level: 3, name: 'This listing is closed' }).waitFor();
    record('A withdrawn listing offers no tour or application');
    await page.goto(base + '/nowhere');
    await heading('Page not found');
    record('Unknown route shows a not-found page with a way back', await page.getByRole('link', { name: 'Back to search' }).count() === 1);
    await page.goto(base + '/listing/lst-9999');
    await heading('Something went wrong');
    record('Missing listing shows the App refusal', /does not exist/.test(await page.locator('main p').first().innerText()));
    }
    if (wanted('seed')) await defaultSeed();
    if (wanted('pages')) await newPages();
    if (wanted('workflow')) await workflow();
    if (wanted('cities')) await cities();
    // The one request the test aborted on purpose logs a failed load; anything else is a problem.
    const aborted = problems.findIndex(p => p.includes('net::ERR_FAILED'));
    if (aborted >= 0) problems.splice(aborted, 1);
    // The boundary check reads the map's pixels several times, which Chrome warns about; the pages never do.
    const readback = problems.findIndex(p => p.startsWith('warning: Canvas2D: Multiple readback'));
    if (readback >= 0) problems.splice(readback, 1);
    // Without local photographs their index is absent, and Chrome logs that one missing file.
    if (!Object.keys(local).length) for (let i = problems.length - 1; i >= 0; i--) if (/404/.test(problems[i])) problems.splice(i, 1);
    record('Console is clean', problems.length === 0, problems.join(' | '));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ schema: 'lintel.gui-acceptance.v1', checked_at: new Date().toISOString(), browser: browser.version(), node: process.version, checks, passed: true }, null, 2) + '\n');
    console.log(checks.length + ' checks passed; screenshots in ' + out);
  } finally {
    await context?.close(); await infra?.close(); await host?.close(); await real?.close(); await inspector?.close(); await loader?.close(); await traveller?.close(); await ordered?.close(); smoke.cleanup();
    // Chrome's own close can wait forever when several run at once. The checks and the report are done by now.
    await Promise.race([browser.close(), new Promise(done => setTimeout(done, 10000))]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
})().then(() => process.exit(), e => { console.error(e); process.exit(1); });
