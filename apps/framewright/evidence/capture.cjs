#!/usr/bin/env node
'use strict';
// GUI evidence capture (docs/submission-evidence.md, section 1). Starts the public Web Host for this App on a fresh
// sandbox run, drives a real Chrome over the DevTools protocol (no npm packages; Node 22+ has a global WebSocket) with
// real mouse and keyboard input, walks each of the five workflows with an edit, a cancel and the error paths the plan
// names (promo_not_combinable, in_store_only, preview_stale, out_of_stock), reads the persisted state over the Infra
// MCP connection after every write, and writes ordered screenshots plus gui-sequences.json. It also visits every
// route directly, reloads it, and checks that it fits a 390 px phone width without sideways scroll.
//   node apps/framewright/evidence/capture.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), appDir = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {Browser, sleep} = require('./browser.cjs');
const APP = 'framewright', T = APP + '.', outDir = path.join(__dirname, 'screenshots'), downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-fw-dl-'));
const S = require('../fixtures/minimal.json');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const A = S.frames.find(f => f.colors.length >= 3), B = S.frames.find(f => f.frame_id !== A.frame_id && f.colors.length >= 2), OTHER = A.colors[1];
const pct = (cents, percent) => Math.round(cents * (100 - percent) / 100), usd = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

async function run() {
  if (fs.existsSync(outDir)) for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));
  fs.mkdirSync(outDir, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-fw-capture-')), steps = [], clients = [], registry = path.join(appDir, 'registry.json');
  let browser, host;
  try {
    browser = await Browser.launch({downloads, shots:outDir});
    host = await start({app:APP, registry, run:'capture-sandbox', stateDir, profile:'sandbox'});
    const infra = new Client(APP, 'infra', host.run, stateDir, 'capture-infra', {registry}), agent = new Client(APP, 'agent', host.run, stateDir, 'capture-agent', {registry});
    clients.push(infra, agent); await infra.initialize(); await agent.initialize();
    const snap = async () => (await infra.call('env.snapshot')), data = async () => (await snap()).snapshot.data;
    let n = 0;
    const event = async (at, operation, payload) => {const r = await infra.call('env.apply_event', {expected_version:(await snap()).version, event:{event_id:'capture-evt-' + (++n), at, operation, payload}}); if (r.status !== 'committed') throw new Error(operation + ': ' + JSON.stringify(r).slice(0, 300)); return r;};
    const mcp = async (name, args) => {const r = await agent.call(T + name, {...args, expected_version:(await snap()).version, request_id:'capture-mcp-' + (++n)}); if (r.status !== 'committed') throw new Error(name + ': ' + JSON.stringify(r).slice(0, 300)); return r;};
    const page = await browser.page(), origin = host.accessUrl.split('/#')[0];
    const step = async ({id, workflow, state, description, control = null, checks = []}) => {
      await page.ready();
      const file = await page.shot(id + '.jpg'), entry = {id, file:'screenshots/' + file, url:await page.url(), workflow, state, description, control, checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
      steps.push(entry); console.log((entry.checks.every(c => c.passed) ? 'ok   ' : 'FAIL ') + id + '  ' + description); return entry;
    };
    const go = async p => page.goto(origin + p);
    const click = async (target, until) => {await page.click(target); if (until) await page.waitFor(until); await page.ready();};
    // A click that changes what a part of the page says (a lens step moving on).
    const clickOn = async (target, selector = '.rx-panel') => {const before = await page.text(selector), end = Date.now() + 15000; await page.click(target); while (Date.now() < end && (await page.text(selector)) === before) await sleep(100); await page.ready();};
    const text = async sel => (await page.text(sel)).replace(/\s+/g, ' ').trim(), body = () => text('main');
    const set = async (sel, value) => page.eval('(function(){const i=document.querySelector(' + JSON.stringify(sel) + ');i.value=' + JSON.stringify(value) + ";i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));})()");
    // Whether an element starts inside the window, and whether all of it is inside: what a press produced has to be seen.
    const inView = sel => page.eval('(function(){const n=document.querySelector(' + JSON.stringify(sel) + ');if(!n)return false;const b=n.getBoundingClientRect();return b.top>=0&&b.top<innerHeight-40;})()');
    const allInView = sel => page.eval('(function(){const n=document.querySelector(' + JSON.stringify(sel) + ');if(!n)return false;const b=n.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;})()');
    const bagCount = async () => (await agent.call(T + 'cart.get', {})).cart.count;
    const PICS = require('../data/pictures.open.json').pictures;
    await page.goto(host.accessUrl);

    // ---- Workflow 1: frames and favorites ----
    await step({id:'101-home', workflow:'1 frames and favorites', state:'start', description:'Home page of the practice store', checks:[['The header carries the store name and the sections', (await text('header.top')).includes('Framewright')]]});
    await click('header.top nav a[href="/eyeglasses"]', "location.pathname==='/eyeglasses'");
    await step({id:'102-list', workflow:'1 frames and favorites', state:'action', description:'The frame list: photographs, colors, price and filters', control:'click Eyeglasses', checks:[['Every frame of the seed is listed', (await page.count('.tile')) === S.frames.length], ['Every tile shows a photograph, none a drawn outline', (await page.count('.tile img.shot-main')) === S.frames.length && !(await page.has('.specs')) && !(await page.has('.photo-none'))],
        ['The first photograph has loaded', await page.eval("(function(){const i=document.querySelector('.tile img.shot-main');return i.complete&&i.naturalWidth===960;})()")]]});
    await go('/eyeglasses?shape=' + A.shape);
    await step({id:'103-filter', workflow:'1 frames and favorites', state:'action', description:'The list filtered by shape (' + A.shape + ')', control:'filter Frame shape', checks:[['Only frames of that shape are listed', (await page.count('.tile')) === S.frames.filter(f => f.shape === A.shape).length]]});
    await go('/frame/' + A.frame_id + '?color=' + A.colors[0].color_id);
    await step({id:'104-frame', workflow:'1 frames and favorites', state:'action', description:'The frame page: the colors with their photographs, the size, the stock and the price', checks:[['The page shows the frame\'s lens width and bridge', (await body()).includes(A.colors[0].lens_width_mm + ' - ' + A.colors[0].bridge_mm)]]});
    const favBefore = (await data()).favorites.length, wasSaved = (await data()).favorites.some(v => v.frame_id === A.frame_id && v.color_id === A.colors[0].color_id);
    await go('/frame/' + B.frame_id + '?color=' + B.colors[0].color_id);
    await click('.pdp-panel .save', "document.querySelector('.pdp-panel .save.saved')");
    await step({id:'105-saved', workflow:'1 frames and favorites', state:'confirmation', description:'A color saved to favorites from the frame page', control:'click the bookmark', checks:[['The App holds one more favorite', (await data()).favorites.length === favBefore + 1], ['It is this frame and color', (await data()).favorites.some(v => v.frame_id === B.frame_id && v.color_id === B.colors[0].color_id)]]});
    await go('/favorites');
    await step({id:'106-favorites', workflow:'1 frames and favorites', state:'result', description:'Saved items, each with its current price and stock', checks:[['The saved color is listed', (await body()).includes(B.name + ' · ' + B.colors[0].name)]]});
    await mcp('favorites.remove', {id:(await data()).favorites.find(v => v.frame_id === B.frame_id && v.color_id === B.colors[0].color_id).favorite_id});
    await page.reload();
    await step({id:'107-removed-over-mcp', workflow:'1 frames and favorites', state:'result', description:'After favorites.remove over MCP and a reload, the page shows the same state as the App', control:'framewright.favorites.remove (Agent MCP), then reload', checks:[['The removed color is gone from the page', !(await body()).includes(B.name + ' · ' + B.colors[0].name)], ['The App is back to its favorites of the seed', (await data()).favorites.length === favBefore]]});

    // The searches of the review: shape, color and material are searched, and spaces, hyphens and capitals do not matter.
    const sq = S.frames.filter(f => f.shape === 'square' && f.colors.some(x => x.family === 'black' || /black/i.test(x.name))), rb = S.frames.filter(f => f.brand === 'Ray-Ban');
    await go('/eyeglasses?query=' + encodeURIComponent('black square'));
    await step({id:'108-search-words', workflow:'1 frames and favorites', state:'action', description:'Search "black square": the square frames that come in black', control:'search black square',
      checks:[['The square frames with a black color are listed: ' + sq.length, sq.length > 0 && (await page.count('.tile')) === sq.length], ['The page does not say that no frame matches', !/No frames match/.test(await body())]]});
    await go('/eyeglasses?query=rayban'); const rayban = await page.count('.tile');
    await go('/eyeglasses?query=' + encodeURIComponent('VE-1287')); const ve = await page.count('.tile');
    await go('/eyeglasses?query=tortoise'); const tortoise = await page.count('.tile');
    await go('/eyeglasses?query=' + encodeURIComponent('Miu Miu black'));
    await step({id:'109-search-brand', workflow:'1 frames and favorites', state:'action', description:'Search "Miu Miu black"; "rayban", "VE-1287" and "tortoise" were searched before it', control:'search rayban, VE-1287, tortoise, Miu Miu black',
      checks:[['"rayban" finds every Ray-Ban frame: ' + rb.length, rayban === rb.length], ['"VE-1287" finds the one frame VE1287', ve === 1], ['"tortoise" finds the frames with a tortoise color', tortoise === S.frames.filter(f => f.colors.some(x => x.family === 'tortoise')).length && tortoise > 0],
        ['"Miu Miu black" finds the Miu Miu frame in black', (await page.count('.tile')) === S.frames.filter(f => f.brand === 'Miu Miu' && f.colors.some(x => x.family === 'black')).length]]});
    await go('/credits');
    await step({id:'110-credits', workflow:'1 frames and favorites', state:'result', description:'Photo credits: every photograph with its author, licence and source', control:'click Photo credits in the footer',
      checks:[['One credit for each of the ' + PICS.length + ' pictures', (await page.count('.credit-item')) === PICS.length], ['Each credit links to its source page and names its licence', (await page.count('.credit-item a[href^="https://commons.wikimedia.org/wiki/File:"]')) === PICS.length],
        ['The package holds no photograph of the reference store', !fs.existsSync(path.join(appDir, 'gui/public/frames/store'))]]});

    // ---- Workflow 2: insurance ----
    await go('/insurance');
    await step({id:'201-insurance', workflow:'2 insurance', state:'start', description:'The insurance page: the plans the store accepts, in three groups', checks:[['The three groups are shown', (await page.count('.ins-col')) === 3], ['No benefit is held yet', !(await page.has('.ins-held'))]]});
    await click('.ins-card a.pill', "document.querySelector('.drawer')");
    await step({id:'202-panel-step1', workflow:'2 insurance', state:'action', description:'The eligibility panel, step 1 of 2: select the carrier', control:'click Apply your benefits', checks:[['The panel asks for the carrier first', (await text('.drawer')).includes('Step 1/2')]]});
    await page.select('.drawer select[name=plan]', 'plan-northfield');
    await step({id:'203-out-of-network', workflow:'2 insurance', state:'action', description:'A plan that is out of network: the order goes ahead at the store\'s prices and the receipt supports a claim', control:'select Northfield Vision Plan', checks:[['The panel says out-of-network', (await text('.drawer')).includes('Your plan is out-of-network')]]});
    await page.select('.drawer select[name=plan]', 'plan-brightwell');
    const fill = async (first, last, born, zip) => {await page.type('.drawer input[name=first_name]', first); await page.type('.drawer input[name=last_name]', last); await set('.drawer input[name=date_of_birth]', born); await page.type('.drawer input[name=zip_code]', zip);};
    await fill('Tamsin', 'Okoye', '1988-04-19', '98101');
    await step({id:'204-form', workflow:'2 insurance', state:'action', description:'Step 2 of 2 for an in-network plan: first name, last name, date of birth and zip code', control:'select Brightwell Vision, type the member\'s details', checks:[['The panel says in-network', (await text('.drawer')).includes('in-network')]]});
    await click('Apply insurance', "document.querySelector('.ins-held')");
    await step({id:'205-not-found', workflow:'2 insurance', state:'error', description:'A zip code the plan does not have: member not found, and no benefit is applied', control:'click Apply insurance', checks:[['The page says the member was not found', (await text('.ins-held')).includes('found no member')], ['The App holds the result not_found with no benefit', (await data()).insurance.result === 'not_found' && (await data()).insurance.benefit === null]]});
    await go('/insurance?check=1&plan=plan-brightwell');
    await fill('Tamsin', 'Okoye', '1988-04-19', '98107');
    await click('Apply insurance', "document.querySelector('.ins-held .notice.ok')");
    const held = (await data()).insurance;
    await step({id:'206-in-network', workflow:'2 insurance', state:'result', description:'In-network: the frame allowance, the discount on the balance, the lens and option copays, and from when each benefit is available', control:'correct the zip code, click Apply insurance',
      checks:[['The page shows the frame allowance of the plan\'s 2027 schedule', (await text('.ins-held')).includes(usd(held.benefit.frame_allowance_cents))], ['The App holds an in-network result for this session', held.result === 'in_network' && held.member_name === 'Tamsin Okoye']]});
    await page.reload();
    await step({id:'207-reload', workflow:'2 insurance', state:'result', description:'After a reload the same benefit is shown: it is the App\'s state, not the page\'s', control:'reload', checks:[['The benefit is still shown', await page.has('.ins-held .notice.ok')]]});

    // ---- Workflow 3: prescriptions ----
    await go('/prescriptions');
    await step({id:'301-prescriptions', workflow:'3 prescriptions', state:'start', description:'Saved prescriptions per wearer, with their status and the document on file', checks:[['Four prescriptions of the seed are listed', (await page.count('.rx-list li')) === 4], ['The document Tamsin sent is on file', (await body()).includes('tamsin-okoye-prescription-2026-03-14.pdf')]]});
    await go('/prescriptions?add=1');
    await page.select('select[name=right_sphere]', '-1.5'); await page.select('select[name=left_sphere]', '-1.25'); await page.select('select[name=right_cylinder]', '-0.5');
    await click('.rx-form button[type=submit]');
    await step({id:'302-missing-axis', workflow:'3 prescriptions', state:'error', description:'The form refuses to go on while the prescriber and the dates are missing', control:'click Save prescription', checks:[['The form says what is missing', (await text('.form-error')).length > 10], ['Nothing was saved', (await data()).prescriptions.length === 4]]});
    await page.type('input[name=prescriber]', 'Dr. Amara Lindqvist'); await set('input[name=issued_on]', '2027-01-08'); await set('input[name=expires_on]', '2029-01-08'); await page.click('input[name=confirm]');
    await click('.rx-form button[type=submit]');
    await sleep(400);
    await step({id:'303-cylinder-without-axis', workflow:'3 prescriptions', state:'error', description:'A cylinder without an axis is refused by the App, and the form keeps what was typed', control:'click Save prescription', checks:[['The App\'s reason is shown', /axis/i.test(await text('.form-error'))], ['Nothing was saved', (await data()).prescriptions.length === 4]]});
    await page.type('input[name=right_axis]', '90'); await page.click('input[name=prism]');
    await click('.rx-form button[type=submit]', "location.pathname==='/prescriptions'&&!location.search");
    const prism = (await data()).prescriptions.at(-1);
    await step({id:'304-saved', workflow:'3 prescriptions', state:'result', description:'The prescription is saved, unverified until the prescriber confirms it', control:'type the axis, tick prism, click Save prescription', checks:[['The App holds the new prescription with prism', prism.prism === true], ['Its right eye has the cylinder with its axis', prism.right.cylinder === -0.5 && prism.right.axis === 90], ['It is unverified', prism.status === 'unverified'], ['Five prescriptions are listed', (await page.count('.rx-list li')) === 5]]});

    // A saved prescription is corrected on the page (Edit), and a message about it is brought into view.
    await go('/prescriptions?edit=rx-1');
    await step({id:'305-edit-form', workflow:'3 prescriptions', state:'action', description:'Edit opens the form with the saved values and the document on file', control:'click Edit on a saved prescription',
      checks:[['The form holds the saved right eye', await page.eval("(function(){const f=document.querySelector('form.rx-form').elements;return f.right_sphere.value==='-2.25'&&f.right_cylinder.value==='-0.75'&&f.right_axis.value==='90';})()")],
        ['The saved values are in the markup, not only typed in', await page.has('select[name=right_sphere] option[value="-2.25"][selected]')], ['The document on file is listed with a way to remove it', (await page.count('.rx-doc-list li')) === 1]]});
    await set('input[name=right_axis]', '95'); await page.click('input[name=confirm]');
    await click('.rx-form button[type=submit]', "location.pathname==='/prescriptions'&&!location.search");
    const fixed = (await data()).prescriptions.find(r => r.prescription_id === 'rx-1');
    await step({id:'306-edited', workflow:'3 prescriptions', state:'result', description:'The corrected value is saved; the prescription is checked with the prescriber again', control:'change the axis, tick the confirmation, click Save changes',
      checks:[['The App holds the corrected axis', fixed.right.axis === 95], ['The prescription is unverified again', fixed.status === 'unverified'], ['The document is still on file', fixed.documents.length === 1], ['The message is in view', await allInView('[data-flash]')]]});
    await mcp('prescriptions.update', {id:'rx-1', right:{sphere:-2.25, cylinder:-0.75, axis:90, add:null}});
    await event('2027-01-12T09:02:00-05:00', 'prescription.verification_result', {prescription:'rx-1', result:'verified', method:'prescriber'});

    // ---- Workflow 4: lenses, bag and price ----
    await go('/frame/' + A.frame_id + '?color=' + A.colors[0].color_id);
    // "Select lenses" pressed twice in a row, as a double click does.
    await page.eval("(function(){const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Select lenses');b.click();b.click();})()");
    await page.waitFor("location.pathname.startsWith('/lenses/')"); await page.ready();
    const again = await mcp('cart.set_frame', {frame_id:A.frame_id, color_id:A.colors[0].color_id});
    await step({id:'401-vision-need', workflow:'4 lenses, bag and price', state:'start', description:'The lens steps open on the vision need, the frame beside them. The pair is a draft: nothing is in the bag', control:'press Select lenses twice',
      checks:[['Two presses started one draft, with no lenses yet', (await data()).cart.lines.length === 1 && (await data()).cart.lines[0].lenses === null], ['Asking again over MCP returns the same draft', again.outcome === 'resumed' && again.id === (await data()).cart.lines[0].line_id],
        ['The draft is not in the bag', (await data()).cart.lines[0].in_bag === false && (await bagCount()) === 0]]});
    await clickOn('Single vision lenses');
    await clickOn('Use a saved prescription');
    await step({id:'402-in-store-only', workflow:'4 lenses, bag and price', state:'error', description:'The saved prescriptions: the one with prism cannot be used online (in_store_only), the expired one neither', control:'click Single vision lenses, then Use a saved prescription',
      checks:[['The prism prescription is shown with its reason', /prism/i.test(await text('.rx-panel'))], ['The expired prescription is shown with its reason', /expired/i.test(await text('.rx-panel'))]]});
    await clickOn('Tamsin Okoye, issued Mar 14, 2026');
    await step({id:'403-lens-type', workflow:'4 lenses, bag and price', state:'action', description:'The lens type, priced under the plan: the lens copay and the copay of each covered option', control:'choose the prescription of March 2026', checks:[['The clear lens costs the plan\'s single vision copay', (await text('.rx-panel')).includes(usd(held.benefit.lens_copay_cents.single_vision))]]});
    await clickOn('Classic clear lenses'); await clickOn('Standard lenses'); await clickOn('Proceed as is'); await clickOn('I do not want it');
    const line1 = (await data()).cart.lines[0];
    await step({id:'404-review', workflow:'4 lenses, bag and price', state:'confirmation', description:'The review of the pair before it goes to the bag: every step is chosen and the bag is still empty', control:'choose clear lenses, standard thickness, no coating, no protection plan', checks:[['Nothing is in the bag before "Add to bag"', (await bagCount()) === 0 && /not in your bag yet/.test(await text('.rx-panel'))], ['The App holds every lens choice', line1.lenses.lens_type === 'clear' && line1.lenses.thickness === '1.50' && line1.lenses.addon === 'none' && line1.lenses.protection_plan === false]]});
    await click('Add to bag', "location.pathname==='/bag'");
    const list = A.colors[0].list_price_cents, allowance = Math.min(list, held.benefit.frame_allowance_cents), mine = pct(list - allowance, held.benefit.balance_discount_percent) + held.benefit.lens_copay_cents.single_vision;
    await step({id:'405-bag', workflow:'4 lenses, bag and price', state:'result', description:'The bag: full price, what the plan pays and what the customer pays', control:'click Add to bag', checks:[['The pair is in the bag now', (await bagCount()) === 1 && (await data()).cart.lines[0].in_bag === true], ['The total is the balance after the allowance plus the lens copay: ' + usd(mine), (await text('.bag-sum')).includes(usd(mine))], ['The plan-paid amount is shown', (await text('.bag-sum')).includes('Your plan pays')]]});
    // A second pair by MCP, to show the same bag in the page, then an edit, a color that stops being sold, and a removal.
    const second = (await mcp('cart.set_frame', {frame_id:B.frame_id, color_id:B.colors[0].color_id})).id;
    await mcp('cart.set_lenses', {line_id:second, vision_need:'non_prescription', lens_type:'blue_light', protection_plan:false, add_to_bag:true});
    await page.reload();
    await step({id:'406-second-pair', workflow:'4 lenses, bag and price', state:'action', description:'A second pair added over MCP shows in the page after a reload, as a further pair under the plan', control:'framewright.cart.set_frame and cart.set_lenses (Agent MCP), then reload', checks:[['Two pairs are in the bag', (await page.count('.bag-line')) === 2]]});
    await event('2027-01-12T09:20:00-05:00', 'catalog.stock_changed', {frame_id:B.frame_id, color_id:B.colors[0].color_id, state:'discontinued'});
    await page.reload();
    await step({id:'407-out-of-stock', workflow:'4 lenses, bag and price', state:'error', description:'The second pair\'s color stopped being sold (out_of_stock): the bag says so, names the colors in stock, and checkout is closed', control:'catalog.stock_changed discontinued (Infra event), then reload',
      checks:[['The pair says it is no longer sold', /no longer sold/i.test(await body())], ['Checkout is not offered', await page.has('.bag-sum button[disabled]')]]});
    await page.click('.bag-line:nth-child(2) button.link'); await page.waitFor("document.querySelectorAll('.bag-line').length===1"); await page.ready();
    await step({id:'408-removed', workflow:'4 lenses, bag and price', state:'result', description:'The pair is removed (the cancel path of the bag) and checkout opens again', control:'click Remove on the second pair', checks:[['One pair is left in the App\'s bag', (await data()).cart.lines.length === 1], ['Checkout is offered', await page.has('.bag-sum a[href="/checkout"]')]]});
    // A pair whose lens steps are left before "Add to bag" stays out of the bag, and does not stand in the way of checkout.
    await go('/frame/' + B.frame_id + '?color=' + B.colors[1].color_id);
    await click('Select lenses', "location.pathname.startsWith('/lenses/')");
    await clickOn('Single vision lenses');
    const draftId = (await data()).cart.lines.at(-1).line_id;
    await go('/bag');
    await step({id:'408a-unfinished-pair', workflow:'4 lenses, bag and price', state:'action', description:'A pair left in the lens steps is shown apart as unfinished: it is not in the bag and checkout stays open', control:'Select lenses on another frame, choose a vision need, then open the bag',
      checks:[['The bag still holds one pair', (await page.count('.bag-line')) === 1 && (await bagCount()) === 1], ['The unfinished pair is listed apart', (await page.count('.drafts .draft')) === 1 && /Not in your bag/.test(await text('.drafts'))],
        ['Checkout is offered', await page.has('.bag-sum a[href="/checkout"]')], ['The pair in the bag keeps the plan benefit', (await agent.call(T + 'cart.get', {})).cart.lines[0].price.coverage === 'benefit']]});
    await go('/lenses/' + draftId);
    await click('button.rx-exit', "location.pathname.startsWith('/frame/')");
    await step({id:'408b-closed', workflow:'4 lenses, bag and price', state:'result', description:'Closing the lens steps discards the unfinished pair', control:'click the close button of the lens steps',
      checks:[['The draft is gone', (await data()).cart.lines.length === 1 && (await data()).cart.lines[0].line_id === line1.line_id], ['The bag is unchanged', (await bagCount()) === 1]]});
    // Remove on the prescriptions page for a prescription a pair in the bag uses: the refusal is brought into view.
    await go('/prescriptions'); await page.eval('window.scrollTo(0, document.body.scrollHeight)'); await sleep(200);
    await page.eval("(function(){const li=[...document.querySelectorAll('.rx-list li')].find(x=>/issued|Valid until Mar 14, 2028/.test(x.textContent)&&/Tamsin Okoye/.test(x.textContent)&&/Chosen for a pair/.test(x.textContent));[...li.querySelectorAll('button')].find(b=>b.textContent==='Remove').click();})()");
    await page.waitFor("document.querySelector('[data-flash].warn')"); await page.ready();
    await step({id:'408c-remove-refused', workflow:'4 lenses, bag and price', state:'error', description:'Removing a prescription that a pair in the bag uses is refused, and the reason is brought into view', control:'scroll down, click Remove on the prescription in use',
      checks:[['The reason is shown and says how to correct a value', /in the bag\. To correct a value, edit the prescription/.test(await text('[data-flash]'))], ['The message is in view', await allInView('[data-flash]')], ['Nothing was removed', (await data()).prescriptions.some(r => r.prescription_id === 'rx-1')]]});
    await go('/bag');
    await click('.bag-line a.under', "location.pathname.startsWith('/lenses/')");
    await page.goto(origin + '/lenses/' + line1.line_id + '?step=addon');
    await clickOn('Standard anti-reflective coating');
    await go('/bag');
    const withCoating = mine + held.benefit.option_copays.find(o => o.option === 'ar_standard').copay_cents;
    await step({id:'409-edited', workflow:'4 lenses, bag and price', state:'result', description:'The pair edited: a coating added, at its copay under the plan', control:'Edit lenses, choose Standard anti-reflective coating', checks:[['The App holds the coating', (await data()).cart.lines[0].lenses.addon === 'ar_standard'], ['The total rose by the coating\'s copay: ' + usd(withCoating), (await text('.bag-sum')).includes(usd(withCoating))]]});
    // A promotion code and insurance do not combine: with the benefit held, the code is refused.
    const promo = await agent.call(T + 'cart.apply_promo', {code:'LENSES50', expected_version:(await snap()).version, request_id:'capture-promo'});
    await mcp('insurance.clear', {}); await mcp('cart.apply_promo', {code:'LENSES50'});
    await go('/insurance?check=1&plan=plan-brightwell');
    await fill('Tamsin', 'Okoye', '1988-04-19', '98107');
    await page.click('Apply insurance'); await page.waitFor("document.querySelector('.drawer .form-error').textContent.length>5");
    await step({id:'410-promo-not-combinable', workflow:'4 lenses, bag and price', state:'error', description:'With a promotion code on the bag the insurance check is refused (promo_not_combinable), and the other way round', control:'cart.apply_promo over MCP, then Apply insurance in the page',
      checks:[['The panel gives the reason', /cannot be combined/i.test(await text('.drawer .form-error'))], ['Over MCP the code was refused while the benefit was held', promo.status === 'promo_not_combinable'], ['No benefit is held', (await data()).insurance === null]]});
    await mcp('cart.apply_promo', {code:null});
    await click('Apply insurance', "document.querySelector('.ins-held .notice.ok')");

    // ---- Workflow 5: checkout, orders and returns ----
    await go('/bag'); await click('.bag-sum a[href="/checkout"]', "location.pathname==='/checkout'");
    await step({id:'501-checkout', workflow:'5 checkout, orders and returns', state:'start', description:'Checkout: the pair, the insurance held, the payment methods on file', control:'click Checkout', checks:[['Both payment methods are offered, masked', (await page.count('.co-pay .card')) === 2], ['Nothing is previewed yet', (await data()).previews.length === 0]]});
    await click('.bag-sum button.pill', "document.querySelector('.co-review')");
    const p1 = (await data()).previews.at(-1);
    await step({id:'502-preview', workflow:'5 checkout, orders and returns', state:'confirmation', description:'The preview: retail, discounts, what the plan pays and what the customer pays, the masked payment method, the delivery estimate and when the price runs out', control:'click Review order',
      checks:[['The App stored a checkout preview for ' + usd(withCoating), p1.kind === 'checkout' && p1.amount_cents === withCoating], ['Nothing was charged', (await data()).orders.length === 4],
        ['The review was brought into view', await inView('#review')], ['A Place order button is in view', await allInView('.bag-sum button.pill.dark') || await allInView('.co-review button.pill.dark')]]});
    await event('2027-01-12T09:25:00-05:00', 'catalog.price_changed', {price_id:'addon:ar_standard', price_cents:9500});
    await event('2027-01-12T09:26:00-05:00', 'catalog.stock_changed', {frame_id:A.frame_id, color_id:A.colors[0].color_id, state:'backordered', available_on:'2027-02-22'});
    await page.click('.co-review button.pill.dark'); await page.waitFor("document.querySelector('main > .notice.warn')"); await page.ready();
    await step({id:'503-preview-stale', workflow:'5 checkout, orders and returns', state:'error', description:'The frame color went on backorder after the preview: the confirm is refused (preview_stale) with the current total, and nothing is charged', control:'catalog.stock_changed (Infra event), then click Place order',
      checks:[['The page says the preview is out of date and gives the total', /changed after preview/i.test(await text('main > .notice.warn')) && (await text('main > .notice.warn')).includes('$')], ['No order was placed', (await data()).orders.length === 4], ['The bag is untouched', (await data()).cart.lines.length === 1],
        ['The message is in view', await allInView('main > .notice.warn')], ['The review with the old amount is gone, and so is its button', !(await page.has('.co-review')) && (await page.count('.bag-sum button.pill')) === 1]]});
    // A declined card: the refusal is brought into view too.
    await go('/checkout?pay=pm-mc-0932');
    await click('.bag-sum button.pill', "document.querySelector('.co-review')");
    await page.click('.co-review button.pill.dark'); await page.waitFor("document.querySelector('main > .notice.warn')"); await page.ready();
    await step({id:'503a-declined', workflow:'5 checkout, orders and returns', state:'error', description:'A declined card: the order is not placed and the reason is in view', control:'choose the second card, click Review order, then Place order',
      checks:[['The page says the card was declined', /was declined/.test(await text('main > .notice.warn'))], ['The message is in view', await allInView('main > .notice.warn')], ['No order was placed and nothing was charged', (await data()).orders.length === 4]]});
    await go('/checkout?pay=pm-visa-4417');
    await click('.bag-sum button.pill', "document.querySelectorAll('.co-review').length===1");
    await sleep(300);
    await page.click('.co-review button.pill.dark'); await page.waitFor("location.pathname.startsWith('/orders/')"); await page.ready();
    const order = (await data()).orders.at(-1), id = order.order_id;
    await step({id:'504-order', workflow:'5 checkout, orders and returns', state:'result', description:'The order is placed: its number, its steps, its amounts, and the notice sent', control:'click Review again, then Place order',
      checks:[['The App holds a placed order with one charge of what the page shows', order.status === 'placed' && order.payments.length === 1 && order.payments[0].amount_cents === order.customer_paid_cents && (await body()).includes(usd(order.customer_paid_cents))],
        ['The store filed a claim for what the plan pays', order.claim.status === 'open' && order.claim.plan_paid_cents === order.plan_paid_cents], ['The bag is empty', (await data()).cart.lines.length === 0], ['One order confirmation is outbound', (await data()).notices.filter(x => x.kind === 'order_confirmation').length === 1]]});
    await page.reload();
    await step({id:'505-order-direct', workflow:'5 checkout, orders and returns', state:'result', description:'A reload of the order\'s address shows the same order', control:'reload', checks:[['The same order is shown', (await text('h1.page-title')).includes(id.slice(4))], ['The order says which benefit it uses', /uses the frame and lens benefit of plan year 2027/.test(await body())]]});
    // The benefit of the plan year is used by this order: the insurance page says so, and the plan's record with it.
    await go('/insurance');
    const memberNow = async () => (await data()).members.find(m => m.member_id === 'mem-bw-204417');
    await step({id:'505a-benefit-used', workflow:'5 checkout, orders and returns', state:'result', description:'The order used the frame and lens benefit of the plan year: the insurance page names the order and the day the benefit is available again', control:'open Insurance after the order',
      checks:[['The page says the frame benefit was used on this order', (await body()).includes('Frame benefit of 2027 used on order ' + id.slice(4))], ['The plan\'s record has the benefit from the next plan year', (await memberNow()).frame_available_on === '2028-01-01' && (await memberNow()).lenses_available_on === '2028-01-01'],
        ['A further order would get no allowance: the benefit held says so', (await data()).insurance.benefit.frame_available_on === '2028-01-01']]});
    await go('/orders/' + id);
    // The store's question (the color is on backorder): the order is on hold, the customer switches color.
    await event('2027-01-12T09:40:00-05:00', 'catalog.stock_changed', {frame_id:A.frame_id, color_id:A.colors[0].color_id, state:'backordered', available_on:'2027-03-01', respond_by:'2027-01-15T09:40:00-05:00'});
    await page.reload();
    const hold = (await data()).orders.at(-1).holds[0];
    await step({id:'506-on-hold', workflow:'5 checkout, orders and returns', state:'action', description:'The store asks about the backordered color: wait, another color with its price change, or cancel, with the deadline', control:'catalog.stock_changed with respond_by (Infra event), then reload',
      checks:[['The order is on hold with one open question', (await data()).orders.at(-1).status === 'on_hold' && hold.answers.length >= 3], ['The page shows the question and one button per answer', (await page.count('.hold-answer')) === hold.answers.length], ['The deadline is on the page', (await text('.hold')).includes('Jan 15, 2027')]]});
    await page.click('Switch to ' + OTHER.name); await page.waitFor("!document.querySelector('.hold')"); await page.ready();
    const swapped = (await data()).orders.at(-1);
    await step({id:'507-answered', workflow:'5 checkout, orders and returns', state:'result', description:'The answer is sent once: the pair is now the other color and the order is back at its step', control:'click Switch to ' + OTHER.name,
      checks:[['The App changed the color and returned the order to placed', swapped.lines[0].color_id === OTHER.color_id && swapped.status === 'placed'], ['The hold is answered', swapped.holds[0].answer === 'color:' + OTHER.color_id], ['Payments equal what the pair now costs', swapped.payments.reduce((x, q) => x + (q.kind === 'charge' ? q.amount_cents : -q.amount_cents), 0) === swapped.customer_paid_cents]]});
    // Edit: a change before production, through its own preview.
    await click('Change this order', "document.querySelector('.order-form')");
    await page.select('.order-form select[name=addon]', 'ar_premium');
    await step({id:'508-change-form', workflow:'5 checkout, orders and returns', state:'action', description:'The change form shows the pair as it is; the customer picks the premium coating', control:'click Change this order, choose Premium anti-reflective coating'});
    await click('See the new price', "document.querySelector('.co-review')");
    const cp = (await data()).previews.at(-1);
    await step({id:'509-change-preview', workflow:'5 checkout, orders and returns', state:'confirmation', description:'The change is previewed with its price difference, at the prices of the order\'s own day', control:'click See the new price',
      checks:[['The App stored an order-change preview', cp.kind === 'order_change' && cp.order_id === id], ['The difference is the two copays apart, not the price that changed since', cp.amount_cents === 8500 - 4500], ['The order is not changed yet', (await data()).orders.at(-1).lines[0].lenses.addon === 'ar_standard']]});
    await click('Confirm this change', "!document.querySelector('.co-review')");
    await step({id:'510-changed', workflow:'5 checkout, orders and returns', state:'result', description:'The change is made and the difference charged', control:'click Confirm this change', checks:[['The App holds the premium coating', (await data()).orders.at(-1).lines[0].lenses.addon === 'ar_premium'], ['A second charge of the difference is on the order', (await data()).orders.at(-1).payments.at(-1).amount_cents === 4000]]});
    // The receipt: the bytes the page downloads are the bytes the tool returns.
    await page.click('Download receipt (PDF)'); const want = 'framewright-receipt-' + id + '.pdf', end = Date.now() + 10000;
    while (Date.now() < end && !fs.existsSync(path.join(downloads, want))) await sleep(150);
    const got = fs.existsSync(path.join(downloads, want)) ? fs.readFileSync(path.join(downloads, want)) : Buffer.alloc(0), tool = (await agent.call(T + 'orders.receipt', {id})).receipt;
    await step({id:'511-receipt', workflow:'5 checkout, orders and returns', state:'result', description:'The itemized receipt is downloaded as a PDF', control:'click Download receipt (PDF)', checks:[['The downloaded file is a PDF', got.subarray(0, 5).toString('latin1') === '%PDF-'], ['Its SHA-256 is the one orders.receipt returns over MCP', sha(got) === tool.sha256]]});
    // Cancel path: a second order, cancelled before production for a full refund.
    const l2 = (await mcp('cart.set_frame', {frame_id:B.frame_id, color_id:B.colors[1].color_id})).id;
    await mcp('cart.set_lenses', {line_id:l2, vision_need:'frame_only', add_to_bag:true});
    const o2 = (await mcp('checkout.confirm', {id:(await mcp('checkout.preview', {payment_method_id:'pm-visa-4417'})).id})).id;
    await go('/orders/' + o2); await click('Cancel this order', "location.search.includes('do=cancel')");
    await step({id:'512-cancel-ask', workflow:'5 checkout, orders and returns', state:'action', description:'Cancelling asks first: the order is not cancelled by one click', control:'click Cancel this order', checks:[['The order is still placed', (await data()).orders.at(-1).status === 'placed']]});
    await page.click('Yes, cancel the order'); await page.waitFor("document.querySelector('main > .notice.ok')"); await page.ready();
    const gone = (await data()).orders.at(-1);
    await step({id:'513-cancelled', workflow:'5 checkout, orders and returns', state:'result', description:'The order is cancelled and refunded in full', control:'click Yes, cancel the order', checks:[['The App holds the cancellation with the full refund', gone.status === 'cancelled' && gone.cancelled.refund_cents === gone.customer_paid_cents], ['The page offers no further change', !(await page.has('.order-actions a'))]]});
    // The store's steps, then a return inside the window.
    for (const [at, to, extra] of [['2027-01-12T11:00:00-05:00', 'rx_verification'], ['2027-01-13T09:00:00-05:00', 'in_production'], ['2027-01-15T15:00:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2027-01-19'}], ['2027-01-19T13:10:00-05:00', 'delivered']])
      await event(at, 'orders.advance', {order:id, to, ...(extra || {})});
    await go('/orders/' + id);
    await step({id:'514-delivered', workflow:'5 checkout, orders and returns', state:'action', description:'After the store\'s four steps the order is delivered; a return or one remake is possible for 30 days', control:'orders.advance four times (Infra events), then open the order',
      checks:[['The App holds the delivery and the shipping notices', (await data()).orders.find(o => o.order_id === id).status === 'delivered' && (await data()).orders.find(o => o.order_id === id).notices.some(x => x.kind === 'delivered')], ['Change and cancel are no longer offered, a return is', !(await page.has('.order-actions a[href*="do=change"]')) && await page.has('.order-actions a[href*="do=return"]')]]});
    await click('Return or remake', "document.querySelector('.order-form')");
    await page.type('.order-form textarea[name=reason]', 'The frame presses behind the ears.');
    await click('See what happens', "document.querySelector('.co-review')");
    const rp = (await data()).previews.at(-1), paid = (await data()).orders.find(o => o.order_id === id).customer_paid_cents;
    await step({id:'515-return-preview', workflow:'5 checkout, orders and returns', state:'confirmation', description:'The return is previewed: the refund amount and the return window', control:'click Return or remake, type the reason, click See what happens', checks:[['The App stored a return preview for the amount paid', rp.kind === 'return' && rp.amount_cents === -paid], ['No return exists yet', (await data()).returns.length === 1]]});
    await page.click('Request this return'); await page.waitFor("location.pathname.startsWith('/returns/')"); await page.ready();
    const ret = (await data()).returns.at(-1);
    await step({id:'516-return', workflow:'5 checkout, orders and returns', state:'result', description:'The return is requested; the page shows its four steps', control:'click Request this return', checks:[['The App holds the return as requested', ret.status === 'requested' && ret.kind === 'refund' && ret.refund_cents === paid]]});
    await event('2027-01-21T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'label_issued', carrier:'Parcelway', send_by:'2027-02-04'});
    await event('2027-01-27T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'received'});
    await event('2027-01-28T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'refunded'});
    await page.reload();
    const after = (await data()), ord = after.orders.find(o => o.order_id === id);
    await step({id:'517-refunded', workflow:'5 checkout, orders and returns', state:'result', description:'After the store\'s three steps the return is refunded; the label and the history are on the page', control:'returns.advance three times (Infra events), then reload',
      checks:[['The App refunded the amount on the order', after.returns.at(-1).status === 'refunded' && ord.payments.at(-1).kind === 'refund' && ord.payments.at(-1).amount_cents === paid], ['The label number is on the page', (await body()).includes(after.returns.at(-1).label.number)]]});
    // The refund gave the benefit back.
    await go('/insurance');
    await step({id:'517a-benefit-back', workflow:'5 checkout, orders and returns', state:'result', description:'The refund gave the benefit of the plan year back', control:'open Insurance after the refund',
      checks:[['The plan\'s record has the benefit again', (await memberNow()).frame_available_on === '2027-01-01' && (await memberNow()).lenses_available_on === '2027-01-01'], ['The order no longer holds it', after.orders.find(o => o.order_id === id).benefit_use.released_at !== null]]});
    await go('/orders');
    await step({id:'518-orders', workflow:'5 checkout, orders and returns', state:'result', description:'The orders, newest first: the two of this run and the four of the seed', checks:[['Six orders are listed', (await page.count('.order-card')) === 6]]});
    await go('/account');
    await step({id:'519-account', workflow:'5 checkout, orders and returns', state:'result', description:'The account page: details, masked payment methods, orders, insurance, prescriptions', checks:[['The declined card is marked', /Declined/.test(await body())], ['The order count matches the App', (await body()).includes(after.orders.length + ' orders')]]});

    // ---- every route: direct visit, reload, and a phone width ----
    const ROUTES = ['/', '/eyeglasses', '/frame/' + A.frame_id, '/favorites', '/insurance', '/insurance?check=1&plan=plan-brightwell', '/prescriptions', '/prescriptions?add=1', '/prescriptions?edit=rx-1', '/credits', '/bag', '/checkout', '/orders', '/orders/' + id, '/orders/ord-88204?do=return', '/returns/' + ret.return_id, '/account', '/no-such-page'];
    const routes = [];
    for (const r of ROUTES) {
      await page.viewport(1280, 900); await go(r);
      const direct = await text('main'); await page.reload(); const reloaded = await text('main');
      await page.viewport(390, 844); await sleep(150);
      const fits = !(await page.eval('document.documentElement.scrollWidth > innerWidth + 1'));
      routes.push({route:r, direct_visit:direct.length > 20, same_after_reload:direct === reloaded, fits_390_px:fits});
    }
    await go('/orders/' + id); await step({id:'601-phone-order', workflow:'every route', state:'result', description:'The order page at a 390 px phone width', checks:[['No sideways scroll', !(await page.eval('document.documentElement.scrollWidth > innerWidth + 1'))]]});
    await go('/insurance'); await step({id:'602-phone-insurance', workflow:'every route', state:'result', description:'The insurance page at a 390 px phone width', checks:[['No sideways scroll', !(await page.eval('document.documentElement.scrollWidth > innerWidth + 1'))]]});

    const ok = steps.every(s => s.checks.every(c => c.passed)) && routes.every(r => r.direct_visit && r.same_after_reload && r.fits_390_px) && page.log.errors.length === 0;
    const report = {schema:'pale.framewright.gui-sequences.v1', captured_at:new Date().toISOString(), passed:ok,
      versions:{app:require('../app.json').version, runtime:JSON.parse(fs.readFileSync(path.join(root, 'runtime/package.json'), 'utf8')).version, node:process.version, browser:await browser.version()},
      viewport:'1280x900 (phone checks at 390x844)', run:{run_id:host.run, profile:'sandbox', account:'acct-tamsin (Tamsin Okoye, invented)', fixture:'fixtures/minimal.json', clock:require('../fixtures/clock.json').initial_time},
      steps, routes, console_errors:page.log.errors, failed_requests:page.log.failed.filter(f => !/favicon/.test(f.url || '')),
      totals:{steps:steps.length, checks:steps.reduce((x, s) => x + s.checks.length, 0), failed_checks:steps.reduce((x, s) => x + s.checks.filter(c => !c.passed).length, 0), routes:routes.length}};
    fs.writeFileSync(path.join(__dirname, 'gui-sequences.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((ok ? 'PASS' : 'FAIL') + ': ' + report.totals.steps + ' steps, ' + report.totals.checks + ' checks (' + report.totals.failed_checks + ' failed), ' + routes.length + ' routes (' + routes.filter(r => !(r.direct_visit && r.same_after_reload && r.fits_390_px)).map(r => r.route).join(', ') + '), console errors ' + page.log.errors.length);
    if (!ok) process.exitCode = 1;
  } finally {
    await Promise.allSettled(clients.map(c => c.close())); if (browser) await browser.close(); if (host && host.close) await host.close();
    fs.rmSync(stateDir, {recursive:true, force:true}); fs.rmSync(downloads, {recursive:true, force:true});
  }
}
run().then(() => process.exit(process.exitCode || 0)).catch(e => {console.error(e); process.exit(1);});
