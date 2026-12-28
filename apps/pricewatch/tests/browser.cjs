'use strict';

// Run from a checkout with Playwright installed. Two temporary App instances isolate the
// writable sandbox and the restricted scenario. No real account or checkout is involved.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const app = 'pricewatch';
const product = '3017620422003';
const directory = path.resolve(__dirname, '..');
const runtime = fs.realpathSync(process.env.PALE_RUNTIME_ROOT || path.resolve('runtime'));
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const out = path.resolve(process.argv[2] || '.artifacts/pricewatch-browser');
const desktop = {width: 1280, height: 900};
const mobile = {width: 390, height: 844};
const report = {
  passed: false, checks: [], steps: [], receipts: [], unexpected: [], runs: [], icons: [],
  tested_at_utc: new Date().toISOString(),
  app_version: require('../app.json').version,
  runtime_version: require(path.join(runtime, 'package.json')).version,
  node: process.version, playwright: require('playwright/package.json').version,
  timezone: 'Europe/Paris', product
};

function check(label, pass) {
  assert.ok(pass, label);
  report.checks.push(label);
}

function urlPath(url) {
  try { return new URL(url).pathname; } catch { return 'unavailable'; }
}

// Navigate and use controls through the real page. All assertions on App persistence use
// an independent stdio client or the separately initialized Infra process.
async function exercise(browser, prepared, profile) {
  const stateDir = path.join(prepared.root, 'state');
  const {registry} = prepared;
  const run = 'browser-' + profile;
  const host = await start({app, registry, stateDir, run, profile});
  const agent = new Client(app, 'agent', run, stateDir, 'pricewatch-readback', {registry});
  const infra = new Client(app, 'infra', run, stateDir, 'pricewatch-events', {registry});
  let context;
  try {
    await Promise.all([agent.initialize(), infra.initialize()]);
    const snapshot = () => infra.call('env.snapshot', {});
    const before = await snapshot();
    check(profile + ' profile selected on an isolated instance', before.snapshot.profile === profile);
    report.runs.push({run, profile, account:before.snapshot.data.account_id,
      virtual_now:before.snapshot.virtual_now,version:before.version});
    context = await browser.newContext({viewport: desktop, timezoneId: report.timezone, locale: 'en-US'});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => report.unexpected.push('Page error: ' + e.name));
    let expectedDisconnect=false,disconnects=0;
    page.on('console', msg => {
      if(expectedDisconnect&&urlPath(msg.location().url)==='/api/call'&&
        msg.text().includes('net::ERR_INTERNET_DISCONNECTED'))return;
      if (msg.type() === 'error') report.unexpected.push('Console error in ' + urlPath(msg.location().url));
    });
    page.on('requestfailed', request => {
      if(expectedDisconnect&&urlPath(request.url())==='/api/call'&&request.method()==='POST'&&
        request.failure()?.errorText==='net::ERR_INTERNET_DISCONNECTED'&&
        request.postDataJSON()?.name==='pricewatch.watch.upsert'){disconnects++;return;}
      report.unexpected.push('Request failed: ' + request.method() + ' ' + urlPath(request.url()));
    });
    page.on('response', r => {
      if (r.status() >= 400) report.unexpected.push('Unexpected HTTP ' + r.status() + ' at ' + urlPath(r.url()));
    });
    // Block any third-party request and record it. App assets must be local.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === host.url) return route.continue();
      report.unexpected.push('External request attempted');
      return route.abort();
    });
    const by = id => page.getByTestId(id).first();
    const ready = async (route, control) => {
      if (route) await page.waitForFunction(hash => location.hash === '#/' + hash &&
        document.querySelector('main')?.dataset.route === hash, route);
      await page.locator('main[data-ready="true"]').waitFor();
      if (control) await by(control).waitFor();
      await page.evaluate(async () => {
        await Promise.all([...document.images].filter(img => img.loading!=='lazy').map(img=>img.decode()));
      });
    };
    async function click(id, route, control) {
      await by(id).click();
      await ready(route, control);
    }
    // Check a cold visit after leaving the app, not just a hash change on an open page.
    async function reopen(route, control) {
      await page.goto('about:blank');
      await page.goto(host.url + '/#/' + route);
      await ready(route,control);
      await page.reload();
      await ready(route,control);
      check('Direct link and reload open ' + route, true);
    }
    async function expectTitle(label) {
      const title=await page.title();
      check('Browser title identifies '+label,title==='PriceWatch · '+label || title.startsWith('PriceWatch · '+label+' · '));
    }
    async function localListings(label) {
      const links=await page.locator('main a[href]').evaluateAll(anchors=>anchors.map(a=>a.getAttribute('href')));
      check(label+' keeps listings and shop terms local',
        links.every(href=>href.startsWith('#/')||href==='https://creativecommons.org/licenses/by-sa/3.0/') &&
        !/Price tag source|Current conditions|location[_ ]id|https?:\/\//i.test(await page.locator('main').textContent()));
    }
    // Read the rendered name independently of the image path. Check every
    // observation after pagination, including the comparison-only prices.
    const market = require('../data/market.json');
    const sellerNames = new Map(market.sellers.map(s=>[s.name,s.id]));
    async function checkShopMarks() {
      const rows = await page.locator('#offers .offer summary').evaluateAll(async summaries => {
        await Promise.all([...document.images].map(img=>img.decode()));
        return summaries.map(summary=>{
          const cell = summary.firstElementChild;
          const image = cell.querySelector('img');
          const bounds = image?.getBoundingClientRect();
          const box = cell.getBoundingClientRect();
          return {
            shop:cell.querySelector('b').textContent,
            src:image?.getAttribute('src'),
            visible:cell.firstElementChild===image && image.alt==='' && image.naturalWidth>0 &&
              bounds.width>=60 && bounds.height>=14 && bounds.left>=box.left-1 &&
              bounds.right<=box.right+1 && bounds.right<=summary.querySelector('.when').getBoundingClientRect().left &&
              summary.scrollWidth<=summary.clientWidth+1 && getComputedStyle(image).visibility==='visible'
          };
        });
      });
      assert.ok(rows.length);
      for(const {shop,src,visible} of rows){
        assert.ok(sellerNames.has(shop) && visible,'Missing or clipped shop logo for '+shop);
        assert.equal(src,'/shops/'+sellerNames.get(shop)+'.png');
      }
      return rows.map(row=>sellerNames.get(row.shop));
    }
    // The summary follows the last day in the filtered series, even while inspecting an older point.
    async function checkLastReported(rows) {
      const latest = [...rows].sort((a,b)=>b.date.localeCompare(a.date)||a.price_minor-b.price_minor)[0];
      const seller = market.sellers.find(s=>s.id===latest.seller_id);
      const card = page.locator('#stats > div').first();
      assert.ok((await card.innerText()).includes(seller.name+' · '+latest.city));
      const logo = card.locator('img');
      assert.equal(await logo.count(),1,'Last reported needs one shop logo');
      assert.equal(await logo.getAttribute('src'),'/shops/'+seller.id+'.png');
      assert.equal(await logo.getAttribute('alt'),'');
      assert.ok(await logo.isVisible());
      assert.ok(await logo.evaluate(async img=>{
        await img.decode();
        const box=img.getBoundingClientRect(),card=img.closest('#stats > div');
        const bounds=card.getBoundingClientRect();
        return img.naturalWidth>0 && box.width>=60 && box.height>=14 &&
          box.top>=card.querySelector('h2').getBoundingClientRect().bottom && box.bottom<=bounds.bottom &&
          box.left>=bounds.left && box.right<=bounds.right && card.scrollWidth<=card.clientWidth+1;
      }),'The local shop logo fits under the last price');
      return seller.id;
    }
    // Compare both the selected controls and the actual rows on every visit.
    async function restoreList(route, selector, next, nextRoute, backControl) {
      const list=()=>page.evaluate(sel=>({
        choices:[...document.querySelectorAll('main select')].map(box=>[box.id,box.value]),
        rows:[...document.querySelectorAll(sel)].map(row=>row.textContent)
      }),selector);
      await ready(route);
      const expected=await list();
      assert.ok(expected.rows.length);
      await click(next,nextRoute,backControl);
      await page.goBack();
      await ready(route);
      assert.deepEqual(await list(),expected);
      check('Back restores choices and rows for '+route,true);
      await page.reload();
      await ready(route);
      assert.deepEqual(await list(),expected);
      await page.goto('about:blank');
      await page.goto(host.url+'/#/'+route);
      await ready(route);
      assert.deepEqual(await list(),expected);
      check('Reload and a cold link restore choices and rows for '+route,true);
    }
    async function shot(name, action, expected) {
      // Avoid highlighting the control under the pointer on the previous page.
      await page.mouse.move(0,0);
      const route = new URL(page.url()).hash;
      assert.ok(!route || /^#\/[a-zA-Z0-9%_.:/-]+(?:\?(?:(?:(?:shop|scope|sort|order|filter)=[a-z]+|range=(?:0|6|12|24))&?)+)?$/.test(route),
        'Capture business routes only');
      await page.evaluate(async () => {
        // Pin the sticky masthead to the top of a full-document capture.
        window.scrollTo({top:0, left:0, behavior:'instant'});
        await new Promise(resolve => requestAnimationFrame(resolve));
        await document.fonts.ready;
        await Promise.all([...document.images].map(async img => {
          if (img.loading === 'lazy' && !img.complete) return;
          await img.decode();
        }));
      });
      const dst = name + '.png';
      const bytes = await page.screenshot({path: path.join(out, dst), fullPage: true, animations: 'disabled'});
      report.steps.push({profile, route, action, expected, file: dst, viewport: page.viewportSize(),
                         sha256: crypto.createHash('sha256').update(bytes).digest('hex')});
    }
    // Playwright filters /favicon.ico from intercepted page requests. Read the link in
    // each tab, request it directly from the Host and decode those bytes in Chromium.
    async function checkIcon(tab, label) {
      const url = await tab.evaluate(() => document.querySelector('head link[rel~="icon"]')?.href);
      assert.equal(url, host.url + '/favicon.ico');
      const response = await context.request.get(url, {maxRedirects: 0});
      assert.equal(response.status(), 200);
      assert.equal(response.headers()['content-type'], 'image/x-icon');
      const bytes = await response.body();
      const icon = await tab.evaluate(async bytes => {
        const image = new Image();
        image.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], {type:'image/x-icon'}));
        try {
          await image.decode();
          const {naturalWidth: width, naturalHeight: height} = image;
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 32;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0);
          const pixels = ctx.getImageData(0, 0, 32, 32).data;
          let outside = 0, spill = 0, white = 0;
          for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
            const i = 4 * (32 * y + x);
            // Test the point of the pixel square nearest the centre. Pixels that
            // intersect the circle may contain antialiasing along its edge.
            const dx = Math.max(0, Math.abs(x - 15.5) - 0.5);
            const dy = Math.max(0, Math.abs(y - 15.5) - 0.5);
            if (dx * dx + dy * dy >= 16 * 16) {
              outside++;
              if (pixels[i + 3] !== 0) spill++;
            }
            if (pixels[i] > 245 && pixels[i + 1] > 245 && pixels[i + 2] > 245 && pixels[i + 3] === 255) white++;
          }
          return {width, height, outside, spill, white};
        } finally { URL.revokeObjectURL(image.src); }
      }, [...bytes]);
      report.icons.push({label, ...icon, sha256: crypto.createHash('sha256').update(bytes).digest('hex')});
      check(label + ' loads a local, decodable 32 × 32 favicon (HTTP 200)', icon.width === 32 && icon.height === 32);
      check(label + ' keeps the white arrow and transparent pixels outside the circle',
        icon.white > 0 && icon.outside > 0 && icon.spill === 0);
    }
    // The token is ephemeral and is used only to open a loopback session.
    await page.goto(host.accessUrl);
    await ready(null, 'product-' + product);
    await checkIcon(page, profile);
    check('Access fragment cleared before ' + profile + ' evidence', !page.url().includes('#access='));

    // APIRequestContext shares only this disposable browser context's cookies. No headers,
    // session bodies or access URLs are recorded in the report.
    const http = context.request;
    const ops = (await (await http.get(host.url + '/api/tools')).json()).tools.map(t => t.name).sort();
    const reads = ['pricewatch.offers.list', 'pricewatch.watch.get', 'pricewatch.watch.list'];
    assert.deepEqual(ops, profile === 'sandbox' ? [...reads, 'pricewatch.watch.upsert'].sort() : reads.sort());
    check(profile + ' discovers the expected business tools only', !ops.some(n => n.startsWith('env.')));
    async function denied(name, args) {
      const session = await http.get(host.url + '/session');
      const reply = await http.post(host.url + '/api/call', {
        headers: {'Origin': host.url, 'X-Pale-CSRF': (await session.json()).csrf},
        data: {name, arguments: args}
      });
      check(profile + ' session forbids ' + name, reply.status() === 403 &&
            (await reply.json()).error === 'Business operation not permitted');
      report.receipts.push({profile, action: name, http: reply.status(), denied: true});
    }
    await denied('env.snapshot', {});
    await denied('env.apply_event', {});

    if (profile === 'scenario') {
      await click('product-' + product, 'product/' + product, 'history');
      const action = by('new-alert');
      check('Read-only page hides or disables creation', !await action.isVisible() ||
        await action.isDisabled() || await action.getAttribute('aria-disabled') === 'true');
      await shot('19-read-only', 'Open the item in a read-only session', 'No enabled create action');
      await reopen('alert/' + product);
      check('Direct entry cannot bypass a read-only profile',
        !await by('save').isVisible() && !await by('ceiling').isVisible());
      await denied('pricewatch.watch.upsert', {watch_key:'denied-write',state:'active',
        criteria:{product_family_id:product,variant_revision:'standard',pack_amount:400,pack_unit:'g',
          quantity:1,allowed_seller_ids:['carrefour'],currency:'EUR',ceiling_minor:500},
        expected_version:before.version,request_id:'denied-browser-test'});
      const after = await snapshot();
      assert.deepEqual(after.snapshot.data, before.snapshot.data);
      assert.deepEqual(after.version, before.version);
      check('Restricted profile did not write', true);
      return;
    }

    const count = async () => (await snapshot()).snapshot.data.watches.length;
    const originalCount = before.snapshot.data.watches.length;
    const card = 'product-' + product;
    const productRoute = 'product/' + product;
    await shot('01-browse','Open the catalogue', 'Products show local, distinct photographs');
    const displayed = await page.locator('main img.pack').evaluateAll(images => images.filter(
      img => img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)
      .map(img => new URL(img.currentSrc).pathname));
    const catalog = require('../contribution/assets.catalog.json');
    const photos = catalog.assets.filter(a=>a.roles.includes('catalog.product_image'));
    assert.deepEqual(displayed.sort(),photos.map(a=>'/'+path.basename(a.storage.path)).sort());
    check('Five distinct local product photos are displayed', new Set(displayed).size===5);
    await reopen('browse',card);
    await page.locator('#order').selectOption({index:1});
    const prices = await page.locator('.grid .from').allTextContents();
    const amounts = prices.map(price=>price.includes('From')?Number(price.replace(/[^0-9.]/g,'')):Infinity);
    check('Price sort uses current eligible amounts first', amounts.length===5 &&
      amounts[0]===3.90 && amounts.every((value,index)=>index===0 || amounts[index-1]<=value));
    await page.locator('#order').selectOption({index:2});
    const names = await page.locator('.grid h2').allTextContents();
    check('Name sort lists Bonne Maman through Nutella',names[0].includes('Bonne Maman')&&names.at(-1).includes('Nutella'));
    await page.goBack();
    await ready('browse?order=price',card);
    assert.deepEqual(await page.locator('.grid .from').allTextContents(),prices);
    await page.goForward();
    await ready('browse?order=name',card);
    assert.deepEqual(await page.locator('.grid h2').allTextContents(),names);
    check('Back and Forward between sort changes restore the corresponding order',true);
    await restoreList('browse?order=name','.grid h2',card,productRoute,'history');
    await page.locator('.chip[href="#/browse/Creamy"]').click();
    await ready('browse/Creamy','product-3327272107259');
    await page.waitForFunction(()=>document.querySelectorAll('.grid .tile').length===1);
    check('Creamy filter selects one jar',!await by(card).isVisible());
    await page.locator('.chip[href="#/browse"]').click();
    await ready('browse',card);
    await by('search').fill('unmatched');
    await page.getByRole('button',{name:'Search',exact:true}).click();
    await ready('browse/unmatched');
    await page.getByText('Browse all spreads',{exact:true}).click();
    await ready('browse',card);
    check('An empty search has a working route back to the catalogue',true);
    await by('search').fill('Nutella');
    await by('search').press('Enter');
    await ready('browse/Nutella',card);
    await page.waitForFunction(()=>document.querySelectorAll('.grid .tile').length===1);
    await reopen('browse/Nutella',card);
    await ready(null, card);
    check('Search excludes unrelated products', !await by('product-3327272107259').isVisible());
    check('One search result uses singular wording',(await page.locator('.shelf p').innerText()).startsWith('1 product ·'));
    await shot('02-search','Search for Nutella', 'The 400 g jar is present');
    await click(card, productRoute, 'history');
    await page.locator('#offers').waitFor();
    await reopen(productRoute,'history');
    for(const size of [desktop,mobile]){
      await page.setViewportSize(size);
      const totals = {};
      for(const {gtin} of market.products){
        const route='product/'+gtin;
        await page.goto(host.url+'/#/'+route);
        await ready(route,'history');
        const more=page.locator('#more');
        while(await more.count()){
          await more.click();
          await ready(route);
        }
        const ids=await checkShopMarks();
        const expected=market.quotes.filter(q=>q.gtin===gtin).map(q=>q.seller_id);
        assert.deepEqual(ids.sort(),expected.sort());
        for(const id of ids)totals[id]=(totals[id]||0)+1;
        const history='history/'+gtin;
        await click('history',history,'prices');
        const rows=market.quotes.filter(q=>q.gtin===gtin);
        const latest=await checkLastReported(rows);
        await page.locator('[data-range="0"]').click();
        await ready(history+'?range=0','prices');
        const filtered=[];
        for(const {id} of market.sellers){
          await page.locator('#shop').selectOption(id);
          await ready(history+'?shop='+id+'&range=0','prices');
          filtered.push(await checkLastReported(rows.filter(q=>q.seller_id===id)));
          if(size===mobile && gtin===product && id==='auchan'){
            await shot('03c-history-mobile','Filter the full price history to Auchan on a phone',
              'Last reported shows the Auchan logo, name and town below the price');
          }
        }
        report.receipts.push({action:'last reported logo',width:size.width,gtin,latest,filtered});
      }
      report.receipts.push({action:'shop logos',width:size.width,totals});
      check('Last reported matches the latest shop and each shop filter for all products at '+size.width+' px',true);
      check('Local shop logos match all '+market.quotes.length+' observations at '+size.width+' px',
        Object.keys(totals).length===market.sellers.length);
    }
    await page.goto(host.url+'/#/'+productRoute);
    await ready(productRoute,'history');
    const initialShops=await checkShopMarks();
    check('The mobile comparison fits all three shop logos',
      new Set(initialShops).size===3 && await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('03-mobile-shops','Open Nutella prices on a phone','All three local shop logos precede their store details');
    await page.setViewportSize(desktop);
    await ready(productRoute,'history');
    const offers = page.locator('#offers details.offer');
    const first = offers.first();
    await first.locator('summary').click();
    await first.locator('.breakdown').waitFor();
    const breakdown = await first.innerText();
    check('First offer keeps the chain, branch, city, tax, discount and shop conditions',
      ['Carrefour City','Nancy','Item','Shipping','Tax','Discount','Shop terms',
        require('../data/market.json').sellers.find(s=>s.id==='carrefour').terms_summary].every(s=>breakdown.includes(s)));
    await localListings('Offer breakdown');
    await shot('03-prices','Open the offer breakdown', 'Shop prices, terms and valid dates');
    await first.locator('summary').click();
    const n = await offers.count();
    const seventh=offers.nth(6),more=page.locator('#more');
    await seventh.locator('summary').click();
    await more.focus();
    const row=await seventh.elementHandle(),position=await row.evaluate(el=>el.getBoundingClientRect().top);
    await page.keyboard.press('Enter');
    check('Load more adds historical observations', await offers.count()>n);
    check('More appends rows without replacing the open seventh offer or losing keyboard focus',
      await row.evaluate((el,y)=>el.isConnected&&el.open&&document.activeElement.id==='more'&&
        Math.abs(el.getBoundingClientRect().top-y)<1,position));
    await shot('03d-more','Expand row seven and press Enter on Show more prices',
      'The same row remains open while new observations appear after row eight');
    while(await more.count()){
      await more.focus();
      await page.keyboard.press('Enter');
    }
    check('The last batch moves focus to its first summary and preserves earlier details',
      await row.evaluate(el=>el.open&&el.isConnected&&document.activeElement.matches('details.offer > summary')));
    await page.locator('#shop').selectOption('carrefour');
    check('Merchant filter restricts rows to Carrefour', (await offers.count())>0 &&
      (await page.locator('#offers .merchant b').allTextContents()).every(name=>name==='Carrefour'));
    await page.locator('#shop').selectOption('');
    await page.locator('#scope').selectOption({index:1});
    check('Current-price filter returns eligible Nutella', await offers.count()===1 &&
          (await first.innerText()).includes('€4.05'));
    await page.locator('#scope').selectOption({index:0});
    await page.locator('#sort').selectOption({index:1});
    const sorted = await page.locator('#offers .quote b').allTextContents();
    const nums = sorted.map(price=>Number(price.replace(/[^0-9.]/g,'')));
    check('Merchant quotes sort by price', nums.length>1 && nums.every((v,j)=>j===0||nums[j-1]<=v));
    await page.locator('#shop').selectOption('carrefour');
    await page.locator('#scope').selectOption('eligible');
    const filteredRoute=productRoute+'?shop=carrefour&scope=eligible&sort=lowest';
    await restoreList(filteredRoute,'#offers details','about','about/'+product,'prices');
    check('All three product selectors restore the eligible Carrefour price',
      await offers.count()===1 && (await first.innerText()).includes('€4.05'));
    assert.deepEqual(await checkShopMarks(),['carrefour']);
    check('The restored eligible offer retains the Carrefour logo',true);
    await shot('03b-filtered','Reopen a filtered product link','Carrefour, eligible only and lowest first still show the €4.05 jar');
    await reopen(productRoute+'?shop=unknown&scope=bad&sort=bad','history');
    check('Invalid selector values fall back to the unfiltered product list',
      await offers.count()===n && await page.locator('#shop').inputValue()==='' &&
      await page.locator('#scope').inputValue()==='all' && await page.locator('#sort').inputValue()==='recent');
    await click('about','about/'+product,'prices');
    await page.locator('#body a[href="#/sources"]').waitFor();
    await reopen('about/'+product,'prices');
    await localListings('Product details');
    await page.locator('#body a[href="#/sources"]').click();
    await ready('sources');
    await page.locator('main a[href*="creativecommons.org"]').first().waitFor();
    await reopen('sources');
    check('Five product images retain named credits and a license',
      await page.locator('main a[href*="creativecommons.org/licenses/by-sa/"]').count()===1 &&
      await page.locator('main .mini').filter({hasText:'© Open Food Facts contributors'}).count()===photos.length);
    await localListings('Photo credits');
    await reopen('watch/missing');
    await expectTitle('Page unavailable');
    check('An unknown alert still shows a genuine unavailable page',
      (await page.locator('main h1').innerText())==='This page is unavailable');
    await page.locator('header .explore').click();
    await ready('browse',card);
    await click('product-3327272107259','product/3327272107259','history');
    await page.locator('#offers').waitFor();
    await page.locator('#scope').selectOption({index:2});
    const gated = offers.filter({hasText:'Members only'}).first();
    await gated.locator('summary').click();
    const gatedText = await gated.innerText();
    check('Loyalty tag excludes the price and reports unknown savings',
      gatedText.includes('amount unavailable') && gatedText.includes('Excluded from matches') &&
      !gatedText.includes('Discount €0.00'));
    const multi = offers.filter({hasText:'Multi-buy'}).first();
    await multi.locator('summary').click();
    const multiText = await multi.innerText();
    check('Multi-buy price is conditional per jar, excluded for a single jar',
      multiText.includes('Per jar with multi-buy') && multiText.includes('Excluded from matches'));
    await shot('03a-conditional','Inspect loyalty and multi-buy labels','Both require conditions and cannot trigger the single-jar watch');
    await page.locator('header .explore').click();
    await ready('browse',card);
    await click(card,productRoute,'history');
    await click('about','about/'+product,'prices');
    await page.locator('#body a[href="#/sources"]').waitFor();
    await click('prices',productRoute,'history');
    await page.locator('#offers').waitFor();
    await click('history','history/' + product,'prices');
    await page.locator('#offers').waitFor({state:'detached'});
    const historyRoute='history/'+product;
    await page.goBack();
    await ready(productRoute,'history');
    await page.locator('#offers').waitFor();
    await page.goForward();
    await ready(historyRoute,'prices');
    await page.locator('#offers').waitFor({state:'detached'});
    // Derive expected chart day counts from the published observations independently of the GUI.
    const quotes = require('../data/market.json').quotes.filter(q=>q.gtin===product);
    const days = rows => new Set(rows.map(q=>q.date)).size;
    const dayLabel = rows => days(rows)+' observed days';
    const stats = page.locator('#stats');
    const chart = page.locator('#graph canvas');
    const selected = page.locator('#selected p strong').first();
    await chart.waitFor();
    for (const months of [6,12,24,0]) {
      const range = page.locator('[data-range="'+months+'"]');
      await range.click();
      await ready(historyRoute+'?range='+months,'prices');
      const cutoff = new Date(before.snapshot.virtual_now);
      cutoff.setUTCMonth(cutoff.getUTCMonth()-months);
      const rows = quotes.filter(q=>!months || Date.parse(q.date+'T12:00:00Z')>=cutoff.getTime());
      check('History range agrees with observation dates for '+(months||'all')+' months',
        (await range.getAttribute('aria-pressed'))==='true' && (await stats.innerText()).includes(dayLabel(rows)));
    }
    const last = await selected.textContent();
    await chart.press('ArrowLeft');
    check('ArrowLeft selects the previous observed day',await selected.textContent()!==last);
    await chart.press('ArrowRight');
    check('ArrowRight selects the most recent day again',await selected.textContent()===last);
    await chart.click({position:{x:6,y:40}});
    check('Clicking the first chart point shows an earlier observation',await selected.textContent()!==last);
    await page.locator('#selected summary').click();
    await page.locator('#selected .breakdown').waitFor();
    check('Selected history tab displays its own heading and chart',
      await page.getByRole('heading',{name:'Price history',exact:true}).isVisible() && await chart.isVisible());
    await page.setViewportSize({width:1200,height:900});
    await page.setViewportSize(desktop);
    check('Price details stay expanded after a chart resize',
      await page.locator('#selected .breakdown').isVisible());
    await checkLastReported(quotes);
    check('Selecting an earlier day preserves the latest shop logo',true);
    await localListings('Price history');
    await shot('04-history','Inspect the earliest observation on the chart', 'The branch and shop conditions are visible');
    await page.locator('#shop').selectOption('carrefour');
    check('History filtered by shop agrees with the published prices', (await stats.innerText())
      .includes(dayLabel(quotes.filter(q=>q.seller_id==='carrefour'))));
    // Compare the graph itself as well as the controls, summary and latest point.
    const chartState=async tab=>tab.evaluate(()=>({
      shop:document.querySelector('#shop').value,
      range:document.querySelector('[data-range][aria-pressed="true"]').dataset.range,
      stats:document.querySelector('#stats').innerText,
      shopLogo:document.querySelector('#stats img')?.getAttribute('src'),
      latest:document.querySelector('#selected strong').textContent,
      plot:document.querySelector('#graph canvas').toDataURL()
    }));
    const allShopRoute=historyRoute+'?shop=carrefour&range=0';
    await ready(allShopRoute,'prices');
    const allDates=await chartState(page);
    await page.locator('[data-range="12"]').click();
    const yearlyRoute=historyRoute+'?shop=carrefour&range=12';
    await ready(yearlyRoute,'prices');
    const yearly=await chartState(page);
    const yearStart=new Date(before.snapshot.virtual_now);
    yearStart.setUTCMonth(yearStart.getUTCMonth()-12);
    const yearRows=quotes.filter(q=>q.seller_id==='carrefour' && Date.parse(q.date+'T12:00:00Z')>=yearStart.getTime());
    check('The one-year Carrefour chart matches the dated market rows',
      yearly.shop==='carrefour' && yearly.range==='12' && yearly.stats.includes(dayLabel(yearRows)) &&
      allDates.range==='0' && allDates.plot!==yearly.plot);
    await page.locator('[data-range="12"]').click();
    await page.goBack();
    await ready(allShopRoute,'prices');
    assert.deepEqual(await chartState(page),allDates);
    await page.goBack();
    await ready(historyRoute+'?range=0','prices');
    check('Back restores all shops without losing the All range',
      await page.locator('#shop').inputValue()==='' && (await stats.innerText()).includes(dayLabel(quotes)));
    await page.goForward();
    await ready(allShopRoute,'prices');
    assert.deepEqual(await chartState(page),allDates);
    await page.goForward();
    await ready(yearlyRoute,'prices');
    assert.deepEqual(await chartState(page),yearly);
    check('Back and Forward restore both chart choices and plotted prices without duplicate range entries',true);
    await click('about','about/'+product,'prices');
    await page.goBack();
    await ready(yearlyRoute,'prices');
    assert.deepEqual(await chartState(page),yearly);
    await page.reload();
    await ready(yearlyRoute,'prices');
    assert.deepEqual(await chartState(page),yearly);
    check('Returning from details and reloading restore the same filtered chart',true);
    const other=await context.newPage();
    try {
      await other.goto(host.url+'/#/'+yearlyRoute);
      await other.locator('main[data-ready="true"] #graph canvas').waitFor();
      await checkIcon(other, 'Direct history tab');
      assert.deepEqual(await chartState(other),yearly);
      check('A direct link in a second tab restores the same shop, range, summary and canvas',true);
    } finally { await other.close(); }
    await checkLastReported(yearRows);
    check('The filtered Last reported logo survives reload',true);
    await shot('04a-history-filter','Reload the one-year Carrefour chart','The selected shop, year, summary and plotted prices persist');
    await page.locator('#shop').selectOption('');
    await ready(historyRoute+'?range=12','prices');
    await page.locator('[data-range="3"]').click();
    await ready(historyRoute,'prices');
    const defaultChart=await chartState(page);
    check('Default history choices clear the query',defaultChart.shop==='' && defaultChart.range==='3');
    await page.locator('#shop').selectOption('auchan');
    await ready(historyRoute+'?shop=auchan','prices');
    check('A period without observations clears the previous shop logo and summary',
      (await page.locator('#graph').innerText()).includes('No prices recorded') && await stats.locator('*').count()===0);
    await reopen(historyRoute+'?shop=unknown&range=99','prices');
    assert.deepEqual(await chartState(page),defaultChart);
    check('Unknown history choices fall back to all shops and three months',true);
    await reopen(historyRoute,'prices');
    await click('prices',productRoute,'new-alert');
    await page.locator('#offers').waitFor();
    check('Back, Forward and the Prices control preserve the product', true);
    await click('new-alert','alert/' + product,'ceiling');
    await reopen('alert/'+product,'ceiling');
    await by('ceiling').fill('-1');
    if (await by('save').isEnabled()) await by('save').click();
    await page.waitForFunction(() => {
      const f=document.querySelector('[data-testid="ceiling"]');
      const e=document.querySelector('[data-testid="error"]');
      const b=document.querySelector('[data-testid="save"]');
      return f && (!f.validity.valid || b?.disabled || (e?.getClientRects().length && e.textContent.trim()));
    });
    check('Negative amount has no business effect', await count() === originalCount);
    await shot('05-invalid','Enter a negative target', 'The form cannot create a watch');
    await by('ceiling').fill('5.00');
    for(const input of await page.locator('input[name="merchant"]').all()) await input.uncheck();
    await by('save').click();
    check('No shops selected shows a validation error without writing',
      (await by('error').innerText()).includes('Select at least one shop') && await count()===originalCount);
    await page.getByText('Cancel',{exact:true}).click();
    await ready(productRoute,'new-alert');
    await click('new-alert','alert/'+product,'ceiling');
    await by('ceiling').fill('5.00');
    await shot('06-create','Set a five-euro ceiling', 'One 400 g jar and all shops selected');
    // Wait for the application response and retain only the non-secret business result.
    async function submit(button, expectedStatus) {
      const response = page.waitForResponse(r => {
        const req=r.request();
        return req.method()==='POST' && urlPath(r.url())==='/api/call' &&
               req.postDataJSON()?.name==='pricewatch.watch.upsert';
      });
      const [r] = await Promise.all([response,by(button).click()]);
      const result=await r.json();
      check(button + ' returns ' + expectedStatus, result.status===expectedStatus);
      report.receipts.push({profile, action:'pricewatch.watch.upsert', status:result.status,
        version:result.version,watch_id:result.watch_id,watch_revision:result.watch_revision});
      return result;
    }
    const created=await submit('save','committed');
    const id=created.watch_id, detail='watch/'+id;
    const readWatch=async () => {
      const result=await agent.call('pricewatch.watch.get',{watch_id:id,limit:100});
      assert.equal(result.status,'ok');
      const w=result.watch;
      report.receipts.push({profile,action:'pricewatch.watch.get',version:result.version,
        watch_id:w.id,watch_revision:w.watch_revision,state:w.state,criteria:w.criteria,
        active_candidates:w.available_candidate_count,history_entries:result.transitions.length});
      return result;
    };
    const current = record => record.candidates.filter(c=>c.effective_status==='available_in_app');
    const target = async value => {
      await ready(detail,'target');
      await page.waitForFunction(v=>document.querySelector('[data-testid="target"]')?.textContent
        .replace(/\s/g,'').includes(v), value);
    };
    await target('€5.00');
    const initial=await readWatch();
    const criteria=initial.watch.criteria;
    check('GUI creation persisted exactly once', created.created && await count()===originalCount+1);
    assert.deepEqual(criteria,{product_family_id:product,variant_revision:'standard',pack_amount:400,pack_unit:'g',
      quantity:1,allowed_seller_ids:['auchan','carrefour','leclerc'],currency:'EUR',ceiling_minor:500});
    check('MCP confirms EUR 5 and the exact pack, sellers and amount', true);
    check('The observed EUR 4.05 price qualifies', current(initial).some(c=>c.total_minor===405));
    await by('candidate').waitFor();
    await shot('07-created','Save the alert', 'The persisted watch shows its qualifying offer');
    await page.goBack();
    await ready(productRoute,'new-alert');
    check('Back after saving an alert returns to the product without a resubmittable form',
      !await by('save').count() && !await by('ceiling').count() && await count()===originalCount+1);
    await shot('07a-back','Go Back immediately after saving','The product page has no filled form or Save button');
    await page.goForward();
    await ready(detail,'target');
    await target('€5.00');
    assert.deepEqual(await readWatch(),initial);
    check('Forward reopens the exact saved alert without adding a watch or changing its history',
      await count()===originalCount+1);
    await click('watches','watches','watch-'+id);
    await reopen('watches','watch-'+id);
    await page.locator('#filter').selectOption('paused');
    check('Paused-only filter hides the active alert',!await by('watch-'+id).isVisible());
    await page.locator('#filter').selectOption('active');
    check('Active-only filter finds the new alert',await by('watch-'+id).isVisible());
    check('A single available offer uses the singular match label',
      (await by('watch-'+id).locator('small').innerText())==='Active · 1 current match');
    await restoreList('watches?filter=active','#list .watchrow','watch-'+id,detail,'target');
    await page.locator('#filter').selectOption('');
    await shot('08-watches','Open the watch list', 'The saved watch is linked');
    await click('watch-'+id,detail,'target');
    await reopen(detail,'target');
    await expectTitle('Alert details');
    await target('€5.00');
    check('Saved watch opens after reload and direct navigation', true);

    await click('edit','edit/'+id,'ceiling');
    await reopen('edit/'+id,'ceiling');
    await expectTitle('Edit price alert');
    await page.locator('#variant').selectOption('3327272107259');
    check('Changing the package updates the preview to 454 g',
      (await page.locator('#itemHeading').innerText()).includes('454 g'));
    await shot('09a-before-cancel','Select the 454 g alternative', 'Only the preview changes');
    await page.getByText('Cancel',{exact:true}).click();
    await target('€5.00');
    await shot('09b-after-cancel','Cancel without saving','The original jar and target remain');
    assert.deepEqual((await readWatch()).watch.criteria,criteria);
    check('Cancelling the product change preserves the original alert',true);
    await click('edit','edit/'+id,'ceiling');
    await by('ceiling').fill('4.50');
    await shot('09-edit','Lower the target to €4.50','The form still belongs to the saved watch');
    await submit('save','committed');
    await target('€4.50');
    const edited=await readWatch();
    check('Editing keeps the ID, increments the revision and changes the ceiling',
      edited.watch.id===id && edited.watch.watch_revision===initial.watch.watch_revision+1 &&
      edited.watch.criteria.ceiling_minor===450 && await count()===originalCount+1);
    check('Previous candidates withdraw on a material edit',current(initial).every(old=>
      edited.candidates.some(c=>c.id===old.id && c.effective_status==='withdrawn')));
    await shot('10-edited','Save the new target','The same watch now has the new price and prior history');

    async function openConfirmation(mode){
      await reopen(mode+'/'+id,'confirm');
      await expectTitle(mode==='pause'?'Pause alert':'Resume alert');
      await page.getByText('Cancel',{exact:true}).click();
      await ready(detail,mode);
      await click(mode,mode+'/'+id,'confirm');
    }
    async function afterConfirmation(mode,control,committed){
      await page.goBack();
      await ready(detail,control);
      await expectTitle('Alert details');
      check('Back after '+mode+' returns to the saved alert',
        !await by('confirm').isVisible() && await by('target').isVisible() &&
        (await page.locator('main .pill').innerText()).toLowerCase()===committed.watch.state);
      // Old bookmarked confirmations and an alert changed in another tab use the same guard.
      await page.goto('about:blank');
      await page.goto(host.url+'/#/'+mode+'/'+id);
      await ready(detail,control);
      assert.deepEqual(await readWatch(),committed);
      check('Obsolete '+mode+' link opens current details without another mutation',!await by('confirm').isVisible());
    }
    await openConfirmation('pause');
    await shot('11-pause','Open pause confirmation','Review the watch before pausing');
    await submit('confirm','committed');
    await ready(detail,'resume');
    const paused=await readWatch();
    check('Pause withdraws offers while retaining history', paused.watch.state==='paused' && !current(paused).length &&
      current(edited).length>0 && current(edited).every(old=>paused.candidates.some(c=>c.id===old.id && c.effective_status==='withdrawn')));
    check('Paused page has no active offer rows', !await by('candidate').isVisible());
    await shot('12-paused','Confirm pause','The watch can resume and its old offers are inactive');
    await afterConfirmation('pause','resume',paused);
    await openConfirmation('resume');
    await shot('13-resume','Open resume confirmation','The updated ceiling remains visible');
    await submit('confirm','committed');
    await ready(detail,'pause');
    const resumed=await readWatch();
    check('Resume opens a fresh activation and preserves past candidates',
      resumed.watch.activation_id!==edited.watch.activation_id && resumed.watch.watch_revision===edited.watch.watch_revision &&
      current(resumed).length>0 && current(resumed).every(c=>!paused.candidates.some(old=>old.id===c.id)));
    await shot('14-resumed','Confirm resume','Current offers appear under a new activation');
    await afterConfirmation('resume','pause',resumed);

    await click('edit','edit/'+id,'ceiling');
    await by('ceiling').fill('4.75');
    const outside=await agent.call('pricewatch.watch.upsert',{watch_key:resumed.watch.watch_key,
      state:'active',criteria:{...criteria,ceiling_minor:490},expected_version:resumed.version,request_id:'qa-other-tab'});
    check('Independent MCP client updates the same watch',outside.status==='committed' && outside.watch_id===id);
    report.receipts.push({profile,action:'external MCP change',version:outside.version,watch_id:id,ceiling_minor:490});
    await submit('save','stale_version');
    await by('error').waitFor();
    check('Stale form cannot overwrite the MCP update',(await readWatch()).watch.criteria.ceiling_minor===490);
    check('A genuine conflict shows saved and typed amounts together',
      (await by('error').innerText()).includes('€4.90')&&await by('ceiling').inputValue()==='4.75'&&await by('save').isDisabled());
    await shot('15-stale','Save the old form after an independent update','The €4.90 saved target and €4.75 draft are both visible');
    const oldWarning=await by('error').elementHandle();
    await by('refresh').click();
    await oldWarning.waitForElementState('hidden');
    check('Refresh preserves the conflict and draft until a choice is made',
      await by('ceiling').inputValue()==='4.75'&&await by('keep-draft').isVisible()&&await by('save').isDisabled());
    await by('load-saved').click();
    await page.waitForFunction(()=>document.querySelector('#amount')?.value==='4.90');
    check('Explicitly choosing the saved version replaces the draft without a write',
      (await readWatch()).version.revision===outside.version.revision);
    await page.goto(host.url+'/#/'+detail);
    await target('€4.90');
    await page.reload();
    await target('€4.90');
    await shot('16-external-edit','Load the saved version and reload the watch','The independently saved €4.90 target is visible');

    // This deliberately new quotation is test input, separate from the observed price dataset.
    const prior=await snapshot();
    const at=prior.snapshot.virtual_now;
    const event={event_id:'test-browser-price',at,operation:'offer.quote_upsert',payload:{
      account_id:prior.snapshot.data.account_id,offer_episode_id:'browser-offer',product_family_id:product,
      variant_revision:'standard',pack_amount:400,pack_unit:'g',quantity:1,seller_id:'carrefour',currency:'EUR',
      item_total_minor:313,shipping_minor:0,tax_minor:0,eligible_discount_minor:0,
      eligibility:'eligible',eligibility_source_id:'terms-carrefour',valid_from:at,
      valid_until:new Date(Date.parse(at)+86400000).toISOString(),source_id:'browser-check',
      product_url:'https://seller.example.invalid/demo',supersedes:[]}};
    const released=await infra.call('env.apply_event',{event, expected_version:prior.version});
    check('The independent Infra connection publishes the test quote',released.status==='committed');
    report.receipts.push({profile,action:'env.apply_event',id:event.event_id,version:released.version,at,
      offer:event.payload.offer_episode_id,total_minor:event.payload.item_total_minor});
    await by('refresh').click();
    await page.getByTestId('candidate').filter({hasText:/3[.,]13/}).first().waitFor();
    check('A refreshed offer matches the independently committed candidate',current(await readWatch())
      .some(c=>c.offer_episode_id===event.payload.offer_episode_id && c.total_minor===313));
    await shot('17-market-refresh','Refresh after an independent €3.13 fixture update','The new offer is available in this watch');
    await page.setViewportSize(mobile);
    await ready(detail,'target');
    check('The mobile detail view fits the viewport',await page.evaluate(()=>
      document.documentElement.scrollWidth<=window.innerWidth+1));
    await shot('18-mobile','Inspect the same watch on a phone-sized screen','Content fits the viewport');
    // Compare archive badges against published episode IDs, independent of age.
    // An expired offer could have matched, a comparison-only observation never did.
    const seed=before.snapshot.data;
    const published=new Set(seed.offers.map(o=>o.offer_episode_id));
    for (const [gtin,day,amount] of [['3327272107259','24 Feb 2026','€3.50'],['3608580065340','14 Feb 2026','€3.67']]) {
      const priceRoute='product/'+gtin;
      await page.goto(host.url+'/#/'+priceRoute);
      await ready(priceRoute,'history');
      while(await page.locator('#more').count()) await page.locator('#more').click();
      const tags=seed.observations.filter(o=>o.gtin===gtin);
      const dates=tags.map(o=>new Date(o.date+'T12:00:00Z').toLocaleDateString('en-GB',{
        day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Paris'}));
      const expected=tags.map((o,i)=>[dates[i],o.price_minor,!published.has('op-'+o.id)]).sort();
      const actual=await page.locator('#offers summary').evaluateAll(rows=>rows.map(r=>[
        r.querySelector('.when').firstChild.textContent,
        Number(r.querySelector('.quote b').textContent.replace(/\D/g,'')),
        r.innerText.includes('History only')]));
      assert.deepEqual(actual.sort(),expected);
      check('Only unpublished prices carry archive labels for '+gtin, true);
      const row=page.locator('#offers details').filter({hasText:day}).first();
      await row.locator('summary').click();
      check('The '+day+' offer explains why it did not match',
        (await row.innerText()).includes(amount) && (await row.innerText()).includes('Never checked for alerts'));
      await click('history','history/'+gtin,'prices');
      await page.locator('[data-range="0"]').click();
      await ready('history/'+gtin+'?range=0','prices');
      // Use the chart's keyboard controls to inspect the same price in the history view.
      await page.locator('#graph canvas').evaluate((canvas,date)=>{
        const label=()=>document.querySelector('#selected strong').textContent;
        while(!label().includes(date)){
          const prior=label();
          canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));
          if(prior===label())throw Error('Observation missing from chart');
        }
      },day);
      const point=await page.locator('#selected').innerText();
      check('The chart identifies the '+day+' price as comparison only',point.includes(amount) &&
        point.includes('History only') && point.includes('Never checked for alerts'));
      if(gtin==='3327272107259'){
        await page.locator('#selected summary').click();
        await shot('18a-archive','Inspect the €3.50 shelf price on 24 February',
          'The chart and row both say that alerts never checked this price');
      }
    }
    // An MCP watch can specify a different quantity or currency from the store
    // catalogue. A form round trip must leave the entire business record unchanged.
    const watchCases=[
      [2,'EUR',900,'9.00','€9.00'],
      [1,'USD',500,'5.00','USD5.00'],
      [2,'JPY',750,'750','JPY750'],
      [3,'KWD',1250,'1.250','KWD1.250']
    ];
    const compact=text=>text.replace(/\s/g,'');
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
    const external=[];
    for(const [quantity,currency,ceiling_minor] of watchCases){
      const rule={...criteria,quantity,currency,ceiling_minor,allowed_seller_ids:['carrefour']};
      const created=await agent.call('pricewatch.watch.upsert',{watch_key:'external-'+currency,
        state:'active',criteria:rule,expected_version:(await snapshot()).version,request_id:'create-'+currency});
      assert.equal(created.status,'committed');
      external.push(created.watch_id);
    }
    await page.goto(host.url+'/#/watches');
    await ready('watches','watch-'+external[0]);
    check('The mobile watch list fits mixed currencies and quantities',await fits());
    check('Every mobile target and currency fits on one line',
      await page.locator('.watchrow strong').evaluateAll(labels=>labels.every(label=>{
        const amount=document.createRange();
        amount.selectNodeContents(label.firstChild);
        return amount.getClientRects().length===1;
      })));
    await shot('18b-watch-list','Compare saved alerts from the other client',
      'Two 400 g jars stay distinct from a one-jar USD alert');
    for(const [i,[quantity,currency,ceiling_minor,value,formatted]] of watchCases.entries()){
      const watch_id=external[i],path='watch/'+watch_id;
      const read=()=>agent.call('pricewatch.watch.get',{watch_id,limit:100});
      const original=await read();
      const row=await by('watch-'+watch_id).innerText();
      const pack=quantity===1?'One 400 g jar':quantity+' × 400 g jars';
      check(currency+' list uses the correct pack count and currency',compact(row).includes(formatted) &&
        (quantity===1||row.includes(quantity+' × 400 g')));
      await click('watch-'+watch_id,path,'edit');
      check(currency+' alert and activity show the original terms',
        (await page.locator('.mini p').innerText()).includes(pack) &&
        compact(await by('target').innerText())===formatted &&
        compact(await page.locator('.activity').innerText()).includes(formatted) && await fits());
      await click('edit','edit/'+watch_id,'ceiling');
      check(currency+' form preserves quantity and currency precision',
        await by('ceiling').inputValue()===value &&
        (await page.locator('#itemHeading p').innerText()).includes(pack) &&
        (await page.locator('#editor').innerText()).includes(currency) && await fits());
      if(currency==='USD')await shot('18c-dollar-edit','Open the dollar alert for editing',
        'The form identifies USD and displays the original amount');
      const result=await submit('save','committed');
      await ready(path,'target');
      const saved=await read();
      assert.deepEqual(saved.watch,original.watch);
      assert.deepEqual(saved.transitions,original.transitions);
      assert.deepEqual(saved.candidates,original.candidates);
      check(currency+' no-edit save keeps revision, activity and candidates',result.changed===false &&
        saved.watch.watch_revision===1 && saved.watch.criteria.ceiling_minor===ceiling_minor &&
        saved.watch.available_candidate_count===0 && saved.candidates.length===0);
      report.receipts.push({profile,action:'unchanged alert read-back',watch_id,quantity:saved.watch.criteria.quantity,
        currency:saved.watch.criteria.currency,ceiling_minor:saved.watch.criteria.ceiling_minor,
        watch_revision:saved.watch.watch_revision,history_entries:saved.transitions.length,matches:saved.candidates.length});
      if(currency==='EUR')await shot('18d-two-jars','Save the two-jar alert without changing it',
        'The €9.00 total remains for two jars with no single-jar match');
      await click('pause','pause/'+watch_id,'confirm');
      check(currency+' confirmation also preserves the saved terms',
        compact(await page.locator('#editor h2').innerText()).includes(formatted) &&
        (await page.locator('#itemHeading p').innerText()).includes(pack));
      await page.getByText('Cancel',{exact:true}).click();
      await ready(path,'edit');
      if(currency==='KWD'){
        await click('edit','edit/'+watch_id,'ceiling');
        await by('ceiling').fill('1.257');
        await submit('save','committed');
        await ready(path,'target');
        const edited=await read();
        assert.deepEqual(edited.watch.criteria,{...original.watch.criteria,ceiling_minor:1257});
        check('A three-decimal edit changes only the intended price',edited.watch.watch_revision===2);
      }
      await click('watches','watches','watch-'+watch_id);
    }
    // A genuine two-jar quote must still be able to match.
    const pair={...event,event_id:'pair-offer',payload:{...event.payload,quantity:2,
      offer_episode_id:'pair-quote',item_total_minor:850}};
    const releasePair=await infra.call('env.apply_event',{event:pair,expected_version:(await snapshot()).version});
    assert.equal(releasePair.status,'committed');
    await click('watch-'+external[0],'watch/'+external[0],'candidate');
    check('Only the two-jar quote matches the two-jar EUR alert',
      await page.getByTestId('candidate').count()===1 && (await by('candidate').innerText()).includes('€8.50'));
    // Reconstruct Activity independently from the matching window, including
    // the gap between a clock advance and the next business write.
    {
      await page.setViewportSize(desktop);
      const read=id=>agent.call('pricewatch.watch.get',{watch_id:id,limit:100});
      // Complete the cold navigation before reload so no reads are cancelled.
      const open=id=>reopen('watch/'+id,'target');
      const times=()=>page.locator('.activity li').filter({hasText:'Match expired'}).locator('time').allTextContents();
      const local=iso=>new Date(iso).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',
        hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
      let checked=0;
      for(const id of ['pw-watch-1','pw-watch-6']){
        const history=await read(id);
        const closed=history.candidates.filter(k=>k.status==='expired');
        const dates=closed.map(k=>k.valid_until).sort((a,b)=>Date.parse(b)-Date.parse(a));
        for(const k of closed){
          assert.equal(k.status_at,k.valid_until);
          assert.deepEqual(history.transitions.filter(t=>t.kind==='candidate_expired'&&t.candidate_id===k.id)
            .map(t=>t.at),[k.valid_until]);
        }
        await open(id);
        assert.deepEqual(await times(),dates.map(local));
        assert.deepEqual(await page.locator('.activity li time').allTextContents(),
          history.transitions.map(t=>local(t.at)).reverse());
        checked+=closed.length;
        if(id==='pw-watch-1')await shot('18e-seeded-expiry','Inspect the Creamy Peanut Butter alert',
          'The €3.89 match ends on 17 May 2025 and all activity follows the Paris calendar in reverse order');
      }
      check('All seven seeded expiry dates agree across match windows, MCP and Activity',checked===7);
      const rule={product_family_id:'3608580065340',variant_revision:'standard',pack_amount:360,pack_unit:'g',
        allowed_seller_ids:['carrefour'],currency:'EUR',quantity:1,ceiling_minor:490};
      const create=async key=>agent.call('pricewatch.watch.upsert',{watch_key:key,state:'active',criteria:rule,
        expected_version:(await snapshot()).version,request_id:'create-'+key});
      const {watch_id:id}=await create('expiry-window');
      await page.setViewportSize(mobile);
      await open(id);
      const initial=await read(id),until='2027-01-12T12:00:00.000Z',later='2027-01-20T12:00:00.000Z';
      check('The live €4.87 match displays its January 12 window end before expiry',
        initial.candidates.length===1 && initial.candidates[0].total_minor===487 &&
        initial.candidates[0].valid_until===until && (await times()).length===0 &&
        (await by('candidate').innerText()).includes('12 Jan 2027, 13:00'));
      const tick=async time=>{
        const moved=await infra.call('env.advance_time',{expected_version:(await snapshot()).version,
          request_id:'time-'+time.slice(0,10),virtual_now:time});
        assert.equal(moved.status,'committed');
        await open(id);
      };
      const original=await snapshot();
      await tick(until);
      assert.deepEqual(await times(),['12 Jan 2027, 13:00']);
      check('The exact deadline removes the match and shows its end without a business write',
        await page.getByTestId('candidate').count()===0);
      await tick(later);
      const preview=await read(id);
      const activity=()=>page.locator('.activity li').allInnerTexts();
      const projected=await activity();
      assert.deepEqual(await times(),['12 Jan 2027, 13:00']);
      assert.deepEqual((await snapshot()).snapshot.data,original.snapshot.data);
      assert.deepEqual(preview.transitions,initial.transitions);
      check('January 20 still displays one January 12 expiry while the ledger is unchanged',
        preview.candidates[0].status==='available_in_app' && preview.candidates[0].effective_status==='expired' &&
        projected[0].includes('Match expired €4.87') && await fits());
      await shot('18f-clock-expiry','Advance the clock to 20 January without a market or watch write',
        'The alert already shows the January 12 expiry and has no active match');
      const other=await create('unrelated-alert');
      assert.equal(other.status,'committed');
      await open(id);
      const settled=await read(id),ends=settled.transitions.filter(t=>t.kind==='candidate_expired');
      assert.deepEqual(await activity(),projected);
      assert.deepEqual(ends.map(t=>t.at),[until]);
      check('An unrelated January 20 write records one January 12 expiry without moving the clock',
        settled.candidates[0].status==='expired' && settled.candidates[0].status_at===until &&
        (await read(other.watch_id)).watch.created_at===later && settled.as_of===later);
      report.receipts.push({profile,action:'late expiry read-back',watch_id:id,
        seeded_expiries:checked,valid_until:until,as_of:settled.as_of,status_at:settled.candidates[0].status_at,
        preview_status:preview.candidates[0].effective_status,expiry_transitions:ends.map(t=>t.at)});
      await page.setViewportSize(desktop);
      await shot('18g-stored-expiry','Create another alert on 20 January and reopen the first alert',
        'The €4.87 match still has one expiry at 13:00 Paris time on 12 January');
    }
    // Replay the default household from scratch. A Core revision is not an alert revision.
    {
      const restore=async()=>assert.equal((await infra.call('env.reset',{
        expected_version:(await snapshot()).version,profile})).status,'ready');
      await restore();
      const move=async day=>assert.equal((await infra.call('env.advance_time',{
        expected_version:(await snapshot()).version,request_id:'advance-'+day,virtual_now:day+'T13:00:00.000Z'})).status,'committed');
      const get=async watch_id=>(await agent.call('pricewatch.watch.get',{watch_id,limit:100})).watch;
      const write=async (w,price,state,request_id)=>{
        const change=await agent.call('pricewatch.watch.upsert',{watch_key:w.watch_key,
          criteria:{...w.criteria,ceiling_minor:price},state,request_id,expected_version:(await snapshot()).version});
        assert.equal(change.status,'committed');
      };
      const makeDraft=async()=>{
        await page.goto(host.url+'/#/alert/'+product);
        await ready('alert/'+product,'ceiling');
        await by('ceiling').fill('3.33');
        await page.locator('input[value=auchan]').uncheck();
      };
      await makeDraft();
      const baseline=await snapshot(),when=baseline.snapshot.virtual_now;
      const otherQuote={...event,event_id:'unrelated-quote',at:when,payload:{...event.payload,
        offer_episode_id:'other-product',product_family_id:'3608580065340',pack_amount:360,
        valid_from:when,valid_until:new Date(Date.parse(when)+86400000).toISOString()}};
      const delivery=await infra.call('env.apply_event',{event:otherQuote,expected_version:baseline.version});
      assert.equal(delivery.status,'committed');
      await shot('19-draft','Enter €3.33 for Nutella and uncheck Auchan',
        'An unrelated Bonne Maman quote has arrived while this form is open');
      await by('save').click();
      await by('target').waitFor();
      const createdId=decodeURIComponent(new URL(page.url()).hash.split('/').pop());
      const saved=await get(createdId),watchPath='watch/'+createdId;
      const twoShops=['carrefour','leclerc'];
      assert.deepEqual(saved.criteria.allowed_seller_ids,twoShops);
      check('A separate product quote cannot discard the target or shops or create a duplicate',
        saved.criteria.ceiling_minor===333&&saved.criteria.product_family_id===product&&
        (await snapshot()).snapshot.data.watches.length===baseline.snapshot.data.watches.length+1);
      await shot('20-saved','Save the draft once','One €3.33 Nutella alert with the two selected shops');
      await click('edit','edit/'+createdId,'ceiling');
      await by('ceiling').fill('3.42');
      await write(await get('pw-watch-1'),433,'active','other-alert');
      await by('save').click();
      await ready(watchPath,'pause');
      check('Editing a different alert preserves both writes',
        (await get(createdId)).criteria.ceiling_minor===342&&(await get('pw-watch-1')).criteria.ceiling_minor===433);
      await click('pause','pause/'+createdId,'confirm');
      await move('2026-12-13');
      await by('confirm').click();
      await ready(watchPath,'resume');
      check('A clock advance permits the intended pause',(await get(createdId)).state==='paused');
      await click('resume','resume/'+createdId,'confirm');
      await move('2026-12-14');
      await by('confirm').click();
      await ready(watchPath,'pause');
      check('Resume after another clock tick creates exactly one new activation',
        (await get(createdId)).activation_count===3);
      await click('edit','edit/'+createdId,'ceiling');
      await by('ceiling').fill('3.57');
      await page.locator('input[value=auchan]').check();
      await page.locator('#variant').selectOption('3608580065340');
      const currentAlert=await get(createdId);
      await write(currentAlert,342,'paused','pause-elsewhere');
      await write(currentAlert,342,'active','resume-elsewhere');
      await submit('save','stale_version');
      await by('keep-draft').waitFor();
      check('Pause then resume on the same watch is detected even at the same criteria revision',
        (await get(createdId)).activation_count===4&&await by('save').isDisabled());
      await by('keep-draft').click();
      check('Keep my draft preserves selected product, target and shops without writing',
        await by('ceiling').inputValue()==='3.57'&&await page.locator('#variant').inputValue()==='3608580065340'&&
        await page.locator('input[value=auchan]').isChecked()&&(await get(createdId)).criteria.ceiling_minor===342);
      await submit('save','committed');
      await ready(watchPath,'pause');
      const kept=await get(createdId);
      check('Only an explicit save after review applies the full draft',
        kept.criteria.ceiling_minor===357&&kept.criteria.product_family_id==='3608580065340'&&kept.criteria.allowed_seller_ids.length===3);
      await restore();
      await makeDraft();
      await restore();
      await submit('save','stale_version');
      await by('error').waitFor();
      check('A reset blocks replay across epochs even on an unsaved alert',
        await by('save').isDisabled()&&await by('ceiling').inputValue()==='3.33'&&
        (await snapshot()).snapshot.data.watches.length===baseline.snapshot.data.watches.length);
      for(const [day,expected,photo] of [
        ['2026-12-20',['From €4.87','Last seen €3.89','Last seen €3.89','Last seen €4.05','Last seen €4.07'],'21-mixed'],
        ['2027-01-16',['Last seen €3.89','Last seen €3.89','Last seen €4.05','Last seen €4.07','Last seen €4.87'],'22-expired']
      ]){
        await move(day);
        await page.goto(host.url+'/#/browse');
        await ready('browse',card);
        await page.locator('#order').selectOption('price');
        await ready('browse?order=price',card);
        const values=await page.locator('.grid .from').allTextContents();
        assert.deepEqual(values,expected);
        report.receipts.push({profile,action:'sort visible prices',day,values});
        check('Lowest price sorts current and last seen groups on '+day,true);
        await shot(photo,'Sort by lowest price on '+day,'Each group follows the displayed amounts');
      }
      // Replay the overlap on an actual seeded alert. An unnecessary write here
      // withdraws its current match even if the user never intended to confirm.
      await restore();
      const verifyReadOnly=async baseline=>{
        // Core appends an audit entry even for a successful read.
        const now=await snapshot(),audit=now.snapshot.audit,previous=baseline.snapshot.audit;
        assert.deepEqual(audit.slice(0,previous.length),previous);
        assert.ok(audit.slice(previous.length).every(a=>!a.state_changed&&
          ['pricewatch.offers.list','pricewatch.watch.list','pricewatch.watch.get'].includes(a.tool)));
        assert.deepEqual({...now,snapshot:{...now.snapshot,audit:previous}},baseline);
      };
      const seeded='pw-watch-6',route='watch/'+seeded;
      const readSeed=()=>agent.call('pricewatch.watch.get',{watch_id:seeded,limit:100});
      let writes=0;
      const track=request=>{
        if(urlPath(request.url())==='/api/call'&&request.postDataJSON()?.name==='pricewatch.watch.upsert')writes++;
      };
      page.on('request',track);
      for(const viewport of [desktop,mobile]){
        const width=viewport.width;
        await page.setViewportSize(viewport);
        await page.goto(host.url+'/#/'+route);
        await ready(route,'pause');
        for(const mode of ['pause','resume']){
          const initial=await readSeed(),start=writes;
          const confirmation=mode+'/'+seeded;
          for(const delay of [60,180,350,600]){
            await page.evaluate(y=>scrollTo(0,y),width===1280?44:14);
            const box=await by(mode).boundingBox();
            const x=box.x+3,y=box.y+box.height/2+5;
            await page.mouse.click(x,y);
            await ready(confirmation,'confirm');
            const hit=await by('confirm').evaluate((el,[x,y])=>document.elementFromPoint(x,y)===el,[x,y]);
            assert.ok(!hit,'Confirmation must be clear of the old action at this width');
            await page.waitForTimeout(delay);
            await page.mouse.click(x,y);
            await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
            check(width+'px '+mode+' ignores a second press after '+delay+' ms',
              writes===start&&await by('confirm').isVisible()&&new URL(page.url()).hash==='#/'+confirmation);
            assert.deepEqual(await readSeed(),initial);
            if(delay<600){
              await page.goBack();
              await ready(route,mode);
            }
          }
          if(width===390&&mode==='pause')await shot('23-repeat','Press the same spot twice on Pause alert',
            'Confirmation is still open and the original match is intact');
          if(width===390)await by('confirm').press('Enter');
          else await by('confirm').click();
          await ready(route,mode==='pause'?'resume':'pause');
          const changed=await readSeed();
          check(width+'px explicit '+mode+' changes state once and reconciles matches',
            writes===start+1&&changed.watch.state===(mode==='pause'?'paused':'active')&&
            (mode==='pause'?current(changed).length===0:current(changed).length>0));
          report.receipts.push({profile,action:'repeat press',width,mode,watch_id:seeded,
            delays_ms:[60,180,350,600],repeated_writes:0,explicit_writes:writes-start,
            matches_before:current(initial).length,matches_after:current(changed).length});
        }
        const noWrite=await snapshot();
        for(const form of ['alert/'+product,'edit/'+seeded]){
          const editing=form.startsWith('edit');
          await page.goto(host.url+'/#/'+form);
          await ready(form,'ceiling');
          await by('ceiling').fill('3.21');
          await page.locator('input[value=auchan]').uncheck();
          if(editing){
            assert.notEqual(await page.locator('#variant').inputValue(),product);
            await page.locator('#variant').selectOption(product);
          }
          await click('watches','watches');
          await page.goBack();
          await ready(form,'ceiling');
          for(const action of ['Back','Reload']){
            if(action==='Reload'){await page.reload();await ready(form,'ceiling');}
            check(width+'px '+action+' keeps the unsaved fields on '+form,
              await by('ceiling').inputValue()==='3.21'&&!await page.locator('input[value=auchan]').isChecked()&&
              (!editing||await page.locator('#variant').inputValue()===product&&
                (await page.locator('#itemHeading').innerText()).includes('400 g'))&&
              !page.url().includes('3.21'));
          }
          if(width===1280&&editing)await shot('24-draft-back','Visit My alerts and return to the edited form',
            'The unsaved target, product and two shops are still selected');
          await page.getByText('Cancel',{exact:true}).click();
          await ready(editing?route:productRoute);
          await page.goBack();
          await ready(form,'ceiling');
          check('Explicit Cancel clears the '+width+'px draft on '+form,await by('ceiling').inputValue()!=='3.21');
        }
        const query='a'.repeat(width===390?29:70);
        await by('search').fill(query);
        await by('search').press('Enter');
        await ready('browse/'+query);
        check(width+'px long search wraps without clipping the query',await fits()&&
          (await page.locator('main h1').innerText()).includes(query));
        if(width===390)await shot('25-wrap','Search with one 29-letter word','The full search term fits the mobile page');
        await page.goto(host.url+'/#/browse');
        await ready('browse',card);
        const scroll=()=>page.evaluate(()=>scrollY);
        await page.evaluate(()=>scrollTo(0,724));
        const y=await scroll();
        assert.ok(y>0);
        await click('watches','watches');
        await page.goBack();
        await ready('browse',card);
        check(width+'px Back retains the actual catalogue position',await scroll()===y);
        await page.goto(host.url+'/#/'+productRoute);
        await ready(productRoute,'history');
        await more.click();
        await more.click();
        await offers.nth(17).locator('summary').click();
        await offers.nth(17).locator('.breakdown').waitFor();
        const position=await scroll(),text=await offers.nth(17).innerText();
        assert.ok(position>0);
        await click('watches','watches');
        await page.goBack();
        for(const action of ['Back','Reload','Refresh']){
          if(action==='Reload')await page.reload();
          if(action==='Refresh'){
            const prior=await more.elementHandle();
            await by('refresh').click();
            await page.waitForFunction(el=>!el.isConnected,prior);
          }
          await ready(productRoute,'history');
          check(width+'px '+action+' restores 24 rows, the open offer and scroll position',
            await offers.count()===24&&await offers.nth(17).locator('.breakdown').isVisible()&&
            await offers.nth(17).innerText()===text&&await scroll()===position);
        }
        report.receipts.push({profile,action:'restored position',width,browse:y,product:position,rows:await offers.count()});
        if(width===1280)await shot('26-restored','Return to the product and refresh after two batches',
          'All 24 rows are present and offer 18 stays expanded');
        await page.locator('#shop').selectOption('carrefour');
        check('A new '+width+'px filter starts with a fresh page',await offers.count()===8&&!await page.locator('#offers [open]').count());
        await page.goBack();
        await ready(productRoute,'history');
        check('Back from the '+width+'px filter restores the unfiltered page',await offers.count()===24&&
          await offers.nth(17).locator('.breakdown').isVisible());
        await verifyReadOnly(noWrite);
      }
      page.off('request',track);
      await page.goto(host.url+'/#/edit/'+seeded);
      await ready('edit/'+seeded,'ceiling');
      await by('ceiling').fill('4.15');
      await click('watches','watches');
      await write(await get(seeded),417,'active','while-away');
      await page.goBack();
      await ready('edit/'+seeded,'ceiling');
      check('Returning to an outdated edit requires review before saving',
        await by('ceiling').inputValue()==='4.15'&&await by('save').isDisabled()&&
        (await by('error').innerText()).includes('4.17')&&(await get(seeded)).criteria.ceiling_minor===417);
      await restore();
      await page.reload();
      await ready('edit/'+seeded,'ceiling');
      check('Reload after reset discards history from the previous epoch',
        await by('ceiling').inputValue()==='4.90'&&await by('save').isEnabled());
      await page.setViewportSize(desktop);
      await page.goto(host.url+'/#/alert/'+product);
      await ready('alert/'+product,'ceiling');
      const unchanged=await snapshot();
      for(const invalid of ['.005','0','1000000','5e-1']){
        await by('ceiling').fill(invalid);
        await by('save').click();
        check('Reject '+invalid+' without a write',await by('error').isVisible());
      }
      await by('ceiling').fill('.5');
      // Abort exactly one write after the button loses focus. Keep the
      // expected network failure separate from every other request.
      const failed=page.waitForEvent('requestfailed',r=>urlPath(r.url())==='/api/call');
      await page.route('**/api/call',async route=>{
        assert.equal(route.request().postDataJSON().name,'pricewatch.watch.upsert');
        await page.waitForTimeout(150);
        await route.abort('internetdisconnected');
      },{times:1});
      expectedDisconnect=true;
      await by('save').press('Enter');
      const failure=await failed;
      await by('error').waitFor();
      assert.equal(failure.failure().errorText,'net::ERR_INTERNET_DISCONNECTED');
      check('Connection failure returns keyboard focus and keeps the amount',
        await by('save').evaluate(el=>el===document.activeElement&&!el.disabled)&&
        (await by('error').innerText()).includes('Could not confirm')&&await by('ceiling').inputValue()==='.5');
      await verifyReadOnly(unchanged);
      expectedDisconnect=false;
      assert.equal(disconnects,1);
      await shot('27-offline','Interrupt the keyboard save of .5 before delivery',
        'The error is visible and the Save button has focus for another attempt');
      await page.keyboard.press('Enter');
      await ready(null,'target');
      const decimalId=decodeURIComponent(new URL(page.url()).hash.split('/').pop());
      check('Retrying .5 by keyboard creates just one 50-cent alert',
        (await get(decimalId)).criteria.ceiling_minor===50&&await count()===unchanged.snapshot.data.watches.length+1);
      await shot('28-retry','Retry with Enter after reconnecting','The saved target is €0.50');
      report.receipts.push({profile,action:'offline retry',error:failure.failure().errorText,
        watch_id:decimalId,ceiling_minor:(await get(decimalId)).criteria.ceiling_minor});
    }
    const reset=await infra.call('env.reset',{expected_version:(await snapshot()).version,profile});
    assert.equal(reset.status,'ready');
    const restored=await snapshot();
    assert.deepEqual(restored.snapshot.data,before.snapshot.data);
    check('Reset restores the initial business data and clock',restored.snapshot.virtual_now===before.snapshot.virtual_now);
  } finally {
    if (context) await context.close();
    await Promise.allSettled([agent.close(),infra.close(),host.close()]);
  }
}

async function run() {
  fs.mkdirSync(out,{recursive:true});
  const prepared=prepare(directory);
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PALE_CHROME_CHANNEL || 'chrome',headless:true});
    report.browser=browser.version();
    for (const profile of ['sandbox','scenario']) await exercise(browser,prepared,profile);
    check('No unexpected request, HTTP or JavaScript errors',report.unexpected.length===0);
    report.passed=true;
  } finally {
    if(browser) await browser.close();
    prepared.cleanup();
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({passed:report.passed,checks:report.checks.length,screenshots:report.steps.length,
      unexpected:report.unexpected}));
  }
}

run().catch(e => {
  // Never print Host access links or session values in a failure log.
  const msg=String(e.message).split('\n')[0].replace(/https?:\/\/\S+/g,'[local URL]');
  const frame=e.stack?.match(/browser\.cjs:\d+:\d+/)?.[0] || 'browser.cjs';
  console.error(frame+' '+msg);
  process.exitCode=1;
});
