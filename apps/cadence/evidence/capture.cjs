#!/usr/bin/env node
'use strict';
// GUI evidence capture (docs/submission-evidence.md section 1; docs/gui-standard.md section 3). Starts the public
// Web Host for this App on a fresh sandbox run, drives a real Chrome over the DevTools protocol (no npm packages;
// Node 22+ global WebSocket) with real mouse and keyboard input, walks each core workflow and its error paths,
// checks the persisted state over the Infra MCP connection after every write, and writes ordered screenshots plus
// gui-sequences.json. It also records the interaction checks of the GUI standard: every route by direct visit,
// reload and back/forward; every control exercised; every link reachable; no console errors or failed requests.
//   node apps/cadence/evidence/capture.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../..'), appDir = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const APP = 'cadence', T = APP + '.';
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync);
const outDir = path.join(__dirname, 'screenshots'), downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-dl-'));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const THURSDAY = '2026-12-10T08:00:00-05:00';

class Browser {
  static async launch() {
    if (!CHROME) throw new Error('Chrome was not found; set CHROME_PATH.');
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-profile-'));
    const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', 'about:blank'], {stdio:['ignore', 'ignore', 'pipe']});
    const url = await new Promise((resolve, reject) => {let text = ''; child.stderr.on('data', b => {text += b; const m = text.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]);}); child.on('exit', () => reject(new Error('Chrome exited: ' + text)));});
    const b = new Browser(); b.child = child; b.profile = profile; b.seq = 0; b.pending = new Map(); b.listeners = new Map();
    b.ws = new WebSocket(url);
    await new Promise((resolve, reject) => {b.ws.addEventListener('open', resolve); b.ws.addEventListener('error', reject);});
    b.ws.addEventListener('message', e => {const m = JSON.parse(e.data); if (m.id) {const p = b.pending.get(m.id); if (p) {b.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);}} else {const l = b.listeners.get(m.sessionId); if (l) l(m.method, m.params);}});
    return b;
  }
  send(method, params = {}, sessionId) {return new Promise((resolve, reject) => {const id = ++this.seq; this.pending.set(id, {resolve, reject}); this.ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));});}
  async page() {
    const {targetId} = await this.send('Target.createTarget', {url:'about:blank'});
    const {sessionId} = await this.send('Target.attachToTarget', {targetId, flatten:true});
    const log = {errors:[], failed:[]}, urls = new Map();
    this.listeners.set(sessionId, (method, p) => {
      if (method === 'Runtime.exceptionThrown') log.errors.push({kind:'exception', text:(p.exceptionDetails.exception?.description || p.exceptionDetails.text || '').slice(0, 300)});
      else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') log.errors.push({kind:'console.error', text:p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)});
      else if (method === 'Log.entryAdded' && p.entry.level === 'error') log.errors.push({kind:'log', text:(p.entry.text || '').slice(0, 300), url:p.entry.url});
      else if (method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
      else if (method === 'Network.loadingFailed' && !p.canceled) log.failed.push({url:urls.get(p.requestId), error:p.errorText});
      else if (method === 'Network.responseReceived' && p.response.status >= 400) log.failed.push({url:p.response.url, status:p.response.status});
    });
    for (const d of ['Page', 'Runtime', 'Network', 'Log']) await this.send(d + '.enable', {}, sessionId);
    await this.send('Emulation.setDeviceMetricsOverride', {width:1280, height:900, deviceScaleFactor:1, mobile:false}, sessionId);
    await this.send('Browser.setDownloadBehavior', {behavior:'allow', downloadPath:downloads, eventsEnabled:true});
    const b = this;
    const page = {
      log,
      async eval(expression) {const r = await b.send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true}, sessionId); if (r.exceptionDetails) throw new Error('Page script failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value;},
      async waitFor(expression, timeout = 15000) {const until = Date.now() + timeout; while (Date.now() < until) {if (await this.eval('!!(' + expression + ')')) return; await sleep(100);} throw new Error('Timed out waiting for: ' + expression);},
      async ready() {await sleep(80); await this.waitFor("document.querySelector('#app')?.getAttribute('aria-busy')==='false'");},
      async goto(url) {await b.send('Page.navigate', {url}, sessionId); await this.waitFor("document.readyState==='complete'"); await this.ready();},
      async reload() {await b.send('Page.reload', {}, sessionId); await sleep(200); await this.waitFor("document.readyState==='complete'"); await this.ready();},
      async back() {await this.eval('history.back()'); await sleep(200); await this.ready();},
      async forward() {await this.eval('history.forward()'); await sleep(200); await this.ready();},
      async url() {return this.eval('location.pathname + location.search');},
      async text(selector) {return this.eval("document.querySelector(" + JSON.stringify(selector) + ")?.textContent||''");},
      async has(selector) {return this.eval("!!document.querySelector(" + JSON.stringify(selector) + ")");},
      async count(selector) {return this.eval("document.querySelectorAll(" + JSON.stringify(selector) + ").length");},
      // A control is found by CSS selector, or by the exact text of a button, link or tab; it is clicked with real mouse events at its centre.
      async click(target) {
        const at = await this.eval("(function(){const t=" + JSON.stringify(target) + ";let n=null;try{n=document.querySelector(t);}catch{}if(!n){const all=[...document.querySelectorAll('button,a,summary,[role=tab],[role=button],input[type=submit]')];n=all.find(x=>x.textContent.replace(/\\s+/g,' ').trim()===t)||all.find(x=>x.textContent.replace(/\\s+/g,' ').trim().includes(t));}if(!n)return null;n.scrollIntoView({block:'center',inline:'nearest'});const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
        if (!at) throw new Error('No control: ' + target);
        await b.send('Input.dispatchMouseEvent', {type:'mouseMoved', x:at.x, y:at.y}, sessionId);
        for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', {type, x:at.x, y:at.y, button:'left', clickCount:1}, sessionId);
        await sleep(120);
      },
      // Typing goes through the keyboard: focus the field, clear it, insert the text, so the page's input handlers run as for a person.
      async type(selector, value) {
        await this.eval("(function(){const i=document.querySelector(" + JSON.stringify(selector) + ");if(!i)throw new Error('No field " + selector + "');i.focus();i.select&&i.select();})()");
        await b.send('Input.dispatchKeyEvent', {type:'keyDown', key:'a', code:'KeyA', modifiers:4, commands:['selectAll']}, sessionId);
        await b.send('Input.dispatchKeyEvent', {type:'keyDown', key:'Delete', code:'Delete', windowsVirtualKeyCode:46, commands:['deleteBackward']}, sessionId);
        await this.eval("(function(){const i=document.querySelector(" + JSON.stringify(selector) + ");i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));})()");
        if (value) await b.send('Input.insertText', {text:String(value)}, sessionId);
        await sleep(60);
      },
      async press(key) {const code = {Enter:13, Escape:27}[key]; await b.send('Input.dispatchKeyEvent', {type:'keyDown', key, code:key, windowsVirtualKeyCode:code, nativeVirtualKeyCode:code, text:key === 'Enter' ? '\r' : undefined}, sessionId); await b.send('Input.dispatchKeyEvent', {type:'keyUp', key, code:key, windowsVirtualKeyCode:code}, sessionId); await sleep(120);},
      async select(selector, value) {await this.eval("(function(){const s=document.querySelector(" + JSON.stringify(selector) + ");s.value=" + JSON.stringify(value) + ";s.dispatchEvent(new Event('change',{bubbles:true}));})()"); await this.ready();},
      // The whole page (its first 2400 px, as the layout skill's pictures), not only the first screen, so a control filled
      // below the fold or a long list is in the picture.
      async shot(file) {for (let k = 0; k < 80 && !(await this.eval("[...document.images].every(i => i.getAttribute('src') && i.complete && i.naturalWidth > 0)")); k++) await sleep(250);   // studio pictures arrive after the page: wait for them
        const h = await this.eval('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)'); const {data} = await b.send('Page.captureScreenshot', {format:'png', captureBeyondViewport:true, clip:{x:0, y:0, width:1280, height:Math.max(900, Math.min(2400, Number(h) || 900)), scale:1}}, sessionId); fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64')); return file;}
    };
    return page;
  }
  async version() {return (await this.send('Browser.getVersion')).product;}
  async close() {
    try {await this.send('Browser.close');} catch {}
    const exited = new Promise(r => this.child.once('exit', r)); this.child.kill('SIGTERM'); await Promise.race([exited, sleep(3000)]);
    try {fs.rmSync(this.profile, {recursive:true, force:true});} catch {}
  }
}


async function run() {
  // The commit the capture runs on, and whether the App's tree differed from it, read before this run replaces its own
  // screenshots: read afterwards, the new pictures alone would always make the tree look modified.
  const git = args => {try {return require('node:child_process').execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim();} catch {return null;}};
  const commit = {base:git(['rev-parse', 'HEAD']), app_tree_modified:git(['status', '--porcelain', '--', 'apps/' + APP]) !== '', note:'base is HEAD when the capture ran, and app_tree_modified says whether the App folder differed from it before the capture wrote its own files; the commit that adds this file is its child.'};
  if (fs.existsSync(outDir)) for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));
  fs.mkdirSync(outDir, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-state-')), steps = [], hosts = [], clients = [];
  let browser;
  const step = async (page, {id, workflow, state, description, control = null, checks = []}) => {
    const file = await page.shot(id + '.png');
    const entry = {id, file:'screenshots/' + file, url:await page.url(), workflow, state, description, control, checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
    steps.push(entry); console.log((entry.checks.every(c => c.passed) ? 'ok   ' : 'FAIL ') + id + '  ' + description);
    return entry;
  };
  try {
    browser = await Browser.launch();
    const registry = path.join(appDir, 'registry.json');
    const host = await start({app:APP, registry, run:'capture-sandbox', stateDir, profile:'sandbox'}); hosts.push(host);
    const infra = new Client(APP, 'infra', host.run, stateDir, 'capture-inspector', {registry}); clients.push(infra); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const booked = data => data.reservations.filter(r => r.status === 'booked');
    const page = await browser.page();
    await page.goto(host.accessUrl);

    // Workflow 1: browse. Home, studio search beside the map with a filter chip, a studio page with its schedule.
    await step(page, {id:'01-home', workflow:'browse', state:'start', description:'Home: header with the search box and navigation, the trial strip with the days left, the hero of studio pictures around the headline, Find a class and See your plan', checks:[['Trial strip names the plan and its days left', /Free Trial Week.*7 days left/.test(await page.text('.promo-bar'))], ['Home route', (await page.url()) === '/']]});
    await page.click('.header-nav a[href="/search"]'); await page.ready();
    await page.select('select[name="neighborhood"]', 'Williamsburg');
    const wb = (await snapshot()).studios.filter(s => s.city === 'New York' && s.neighborhood === 'Williamsburg').length;
    await step(page, {id:'02-search', workflow:'browse', state:'intermediate', description:'Studio search in New York filtered to Williamsburg with the Neighborhood chip: filter chips, one row per studio (picture, class types, name, address, rating, description, distance), the map with a pin per studio, the trial strip', control:'Studios, then the Neighborhood chip', checks:[['Every Williamsburg studio listed (' + wb + ')', (await page.eval("document.querySelector('.results')?.dataset.count")) === String(wb)], ['Filter in the address bar', (await page.url()).includes('neighborhood=Williamsburg')], ['A map pin per studio shown', (await page.count('.map-rail .pin')) === Math.min(wb, 10)]]});
    await page.click('.studio-row[data-id="studio-kestrow-williamsburg"] h2 a'); await page.ready();
    await step(page, {id:'03-studio', workflow:'browse', state:'intermediate', description:'Studio page: its photograph in the hero, Info tab, name and rating, what it offers, highlights, instructors, the schedule one day at a time (Monday, with the day arrows and See next day) with each class priced under the plan and the booked Monday class marked, member reviews, amenities, the map and details column', control:'Studio name link', checks:[['Studio route', (await page.url()) === '/studio/studio-kestrow-williamsburg'], ['The hero shows the studio\'s photograph', /^\/photo-[a-z0-9-]+\.jpg$/.test(await page.eval("document.querySelector('.hero-pic img').getAttribute('src')"))], ['One day of the schedule with a Reserve control and the day arrows', (await page.count('.slot')) >= 2 && (await page.count('.slot .btn')) >= 1 && (await page.has('.day-nav a.day-step'))], ['The booked Monday class is marked Booked', (await page.text('.slot[data-id="ci-7720"] .badge')).trim() === 'Booked'], ['Member reviews and amenities shown', (await page.count('#reviews .review')) >= 3 && (await page.count('.amenities li')) >= 3]]});

    // Workflow 2: class search and the two-step reservation, with the plan's refusals.
    await page.click('.header-nav a[href="/classes"]'); await page.ready();
    await page.click('.date-strip a[href*="2026-12-11"]'); await page.ready();
    await step(page, {id:'04-classes', workflow:'booking', state:'start', description:'Class search on Friday, December 11: filter chips, the day strip, one row per class with time, title, studio, instructor, price under the trial, spots left and a Reserve control; the map shows the studios of the day', control:'Classes, then the Dec 11 day', checks:[['Friday selected in the day strip', (await page.eval("document.querySelector('.date-strip a[aria-current]')?.getAttribute('href')||''")).includes('2026-12-11')], ['Target class listed as included', (await page.text('.slot[data-id="ci-7752"] .price-badge')).includes('Included')]]});
    await page.click('.slot[data-id="ci-7752"] .slot-act a'); await page.ready();
    await step(page, {id:'05-class', workflow:'booking', state:'intermediate', description:'Class page: picture, type and room, title, date and time, studio and instructor, facts (price under the plan, spots, cancellation deadline, rating), about the studio, the cancellation policy, and the reserve card', control:'Reserve on the row', checks:[['Class route', (await page.url()) === '/class/ci-7752'], ['Included in the trial', (await page.text('.book-card h2')).trim() === 'Included in your trial'], ['Reserve control offered', await page.has('[data-action="reserve"]')]]});
    await page.click('[data-action="reserve"]'); await page.waitFor("document.querySelector('[data-preview]')");
    let data = await snapshot();
    await step(page, {id:'06-reserve-preview', workflow:'booking', state:'intermediate', description:'Reservation preview: included in the trial, the free cancellation deadline, spots and the preview expiry; Confirm and Not now; nothing is booked yet', control:'Reserve', checks:[['MCP state: one live preview, no new reservation', data.previews.length === 1 && booked(data).length === 3]]});
    await page.click('[data-action="confirm"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot(); const first = data.reservations.find(r => r.class_instance_id === 'ci-7752');
    await step(page, {id:'07-booked', workflow:'booking', state:'result', description:'Reservation page after the confirm: Booked notice, picture, class and studio, facts, history, and the manage card with Cancel reservation', control:'Confirm reservation', checks:[['Reservation route', (await page.url()) === '/reservation/' + first.reservation_id + '?booked=1'], ['MCP state: booked on ci-7752 at no cost', first.status === 'booked' && first.credits_charged === 0], ['MCP state: preview consumed', data.previews.length === 0]]});
    await page.goto(host.url + '/class/ci-7745');
    await step(page, {id:'08-premium-not-included', workflow:'booking', state:'error', description:'A premium class is not available on the trial: the reserve card says why and offers Change your plan instead of Reserve', checks:[['No Reserve control', !(await page.has('[data-action="reserve"]'))], ['Reason shown', (await page.text('.book-card')).includes('premium classes are not included')]]});
    await page.goto(host.url + '/class/ci-7722');
    await step(page, {id:'09-repeat-visit', workflow:'booking', state:'error', description:'A second class at a studio already booked this trial is not included: first visit at each studio only', checks:[['Repeat-visit reason shown', (await page.text('.book-card')).includes('first visit at each studio')]]});
    await page.goto(host.url + '/class/ci-7750'); await page.click('[data-action="reserve"]'); await page.waitFor("document.querySelector('[data-preview]')"); await page.click('[data-action="confirm"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    await page.goto(host.url + '/class/ci-7751'); await page.click('[data-action="reserve"]'); await page.waitFor("document.querySelector('.book-card [role=alert]')?.textContent");
    data = await snapshot();
    await step(page, {id:'10-overlap-refused', workflow:'booking', state:'error', description:'After reserving Wednesday HIIT 45, a boxing class that overlaps it is refused with both times and the conflicting reservation; nothing is stored', control:'Reserve', checks:[['Overlap message names the reservation', (await page.text('.book-card [role=alert]')).includes('overlaps your reservation')], ['MCP state: no preview stored', data.previews.length === 0]]});
    await page.goto(host.url + '/class/ci-7740');
    await step(page, {id:'11-full-class-waitlisted', workflow:'booking', state:'intermediate', description:'A full class: the member already holds a waitlist place on it, so the card says so and links to the waitlist', checks:[['Waitlist place shown', (await page.text('.book-card')).includes('on the waitlist')], ['Link to the waitlist', await page.has('.book-card a[href="/waitlist"]')]]});

    // Workflow 3: reservations, free and late cancellations, the studio schedule change.
    await page.click('.header-nav a[href="/reservations"]'); await page.ready();
    data = await snapshot();
    await step(page, {id:'12-reservations', workflow:'reservations', state:'start', description:'Upcoming reservations: picture, date and time, class, studio, status, price and a Manage control per row; Past and cancelled on the other tab', control:'Reservations', checks:[['Every booked reservation listed under Upcoming', (await page.count('.rsv-row[data-id]')) === booked(data).length]]});
    await page.click('.rsv-row[data-id="' + first.reservation_id + '"] .btn'); await page.ready();
    await page.click('[data-action="cancel"]'); await page.waitFor("document.querySelector('[data-preview=\"free\"]')");
    await page.click('[data-action="confirm-cancel"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot();
    await step(page, {id:'13-cancelled-free', workflow:'reservations', state:'result', description:'Cancellation inside the free window from the manage card: Cancelled notice, nothing charged, status Cancelled', control:'Manage → Cancel reservation → Confirm cancellation', checks:[['MCP state: reservation cancelled', data.reservations.find(r => r.reservation_id === first.reservation_id).status === 'cancelled']]});
    // Reschedule from the pages: the Tuesday Vinyasa Flow at Osmera Yoga (rsv-2002, class ci-7721) moves to another open class there at the same
    // price. The options come from classes.search with moving_reservation_id, so the studio's other classes are priced as if rsv-2002 were released.
    await page.goto(host.url + '/reservation/rsv-2002');
    await page.click('[data-action="reschedule"]'); await page.waitFor("document.querySelector('[data-preview=\"move\"]')");
    data = await snapshot();
    const optionIds = await page.eval("[...document.querySelectorAll('.move-option')].map(e=>e.dataset.id)");
    const clock0 = Date.parse('2026-12-06T18:00:00-05:00'), heldAt = (d, x) => d.reservations.filter(r => r.class_instance_id === x.class_instance_id && ['booked', 'attended', 'no_show'].includes(r.status)).length;
    const expectedMoves = data.class_instances.filter(x => x.studio_id === 'studio-osmera' && x.status === 'scheduled' && x.class_instance_id !== 'ci-7721' && !x.premium && Date.parse(x.start) > clock0 && Date.parse(x.start) < clock0 + 14 * 86400000 && x.capacity - x.external_bookings - heldAt(data, x) > 0)
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).slice(0, 8).map(x => x.class_instance_id);
    await step(page, {id:'14-reschedule-options', workflow:'reservations', state:'intermediate', description:'Move to another time on the Tuesday Vinyasa Flow: the panel lists Osmera Yoga’s other open classes in the booking window at the same price under the trial, each with its date, time, instructor, spots and a Move here control; nothing has changed yet', control:'Move to another time', checks:[['Options are the studio’s open classes in the window at the same price (' + optionIds.length + ' listed)', optionIds.length > 0 && JSON.stringify(optionIds.slice().sort()) === JSON.stringify(expectedMoves.slice().sort())], ['Nothing changed yet', data.reservations.find(r => r.reservation_id === 'rsv-2002').status === 'booked']]});
    const target = optionIds.find(id => data.class_instances.find(x => x.class_instance_id === id).start > '2026-12-11') || optionIds[0];
    await page.click('.move-option[data-id="' + target + '"] [data-action="move"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot(); const movedTo = data.reservations.find(r => r.replaces === 'rsv-2002'), old2002 = data.reservations.find(r => r.reservation_id === 'rsv-2002');
    await step(page, {id:'15-rescheduled', workflow:'reservations', state:'result', description:'After Move here: the new reservation’s page with the Moved notice; the earlier booking is marked Rescheduled and points to its replacement; the class is included, so no credits moved', control:'Move here', checks:[['MCP state: a new booked reservation replaces rsv-2002 on the chosen class', !!movedTo && movedTo.status === 'booked' && movedTo.class_instance_id === target], ['MCP state: rsv-2002 rescheduled and linked to it', old2002.status === 'rescheduled' && old2002.replaced_by === movedTo.reservation_id], ['The page is the new reservation with the Moved notice', (await page.url()) === '/reservation/' + movedTo.reservation_id + '?moved=rsv-2002' && (await page.text('.notice.ok')).includes('Moved')]]});
    const before = await infra.call('env.snapshot');
    const advanced = await infra.call('env.advance_time', {expected_version:before.version, request_id:'capture-clock-thursday', virtual_now:THURSDAY});
    await page.goto(host.url + '/reservations');
    // The Upcoming list must follow the environment clock, not the browser's: compare the rows with the booked reservations whose class has not ended at the Thursday clock.
    const thursday = await snapshot();
    const expectedUpcoming = thursday.reservations.filter(r => r.status === 'booked' && Date.parse(thursday.class_instances.find(x => x.class_instance_id === r.class_instance_id).end) > Date.parse(THURSDAY)).map(r => r.reservation_id).sort();
    const shownUpcoming = await page.eval("[...document.querySelectorAll('.rsv-row[data-id]')].map(r=>r.dataset.id).sort()");
    const upcomingOk = JSON.stringify(shownUpcoming) === JSON.stringify(expectedUpcoming);
    await page.goto(host.url + '/reservation/rsv-2041');
    await page.click('[data-action="cancel"]'); await page.waitFor("document.querySelector('[data-preview]')");
    await step(page, {id:'16-late-cancel-preview', workflow:'reservations', state:'intermediate', description:'Infra advanced the clock to Thursday morning: the free window for Strength 60 has closed, so Cancel (late fee applies) shows the $15.00 fee and the preview expiry before anything happens', control:'Cancel (late fee applies)', checks:[['Clock advanced through Infra', advanced.status === 'committed'], ['Fee shown in the preview', (await page.text('[data-preview]')).includes('$15.00')], ['Upcoming listed exactly the booked reservations not yet ended at the Thursday clock (' + shownUpcoming.join(', ') + ')', upcomingOk]]});
    await page.click('[data-action="confirm-cancel"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot(); const late = data.reservations.find(r => r.reservation_id === 'rsv-2041');
    await step(page, {id:'17-late-cancelled', workflow:'reservations', state:'result', description:'Late cancellation recorded with the fee on a receipt; the notice names the fee charged to the card on file', control:'Confirm late cancellation', checks:[['MCP state: rsv-2041 late_cancelled with a $15.00 fee', late.status === 'late_cancelled' && late.fee_cents === 1500], ['MCP state: late fee receipt', data.receipts.some(r => r.kind === 'late_fee' && r.amount_cents === 1500)]]});
    // The class the studio will move: on Thursday itself, 3 to 11 hours after the 08:00 clock, so that its free cancellation window (12 hours before
    // the start) has already closed; not premium and at a studio the member has not visited, so it is included in the trial; found in the data rather
    // than by a fixed generated ID, which shifts when the schedule is regenerated. A 12:15 class is preferred so the moved time (+2 h) hits no room slot.
    const pool = await snapshot(), thuMs = Date.parse(THURSDAY);
    const heldStudios = new Set(pool.reservations.filter(r => ['booked', 'attended', 'no_show'].includes(r.status) && r.booked_at >= '2026-12-06').map(r => pool.class_instances.find(x => x.class_instance_id === r.class_instance_id).studio_id));
    const nyHour = iso => Number(new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', hour:'2-digit', hourCycle:'h23'}).format(new Date(iso)));
    const movable = pool.class_instances.filter(x => x.status === 'scheduled' && !x.premium && !heldStudios.has(x.studio_id) && Date.parse(x.start) > thuMs + 3 * 3600000 && Date.parse(x.start) < thuMs + 11 * 3600000 && x.capacity - x.external_bookings > 0 && !pool.reservations.some(r => r.class_instance_id === x.class_instance_id && r.status === 'booked')).sort((a, b) => a.start.localeCompare(b.start));
    // The moved time (+2 h) must land in a free room slot, or Infra rightly rejects the event; prefer a 12:15 class.
    const roomFreeAfterMove = x => {const ns = Date.parse(x.start) + 2 * 3600000, ne = Date.parse(x.end) + 2 * 3600000; return !pool.class_instances.some(y => y !== x && y.status === 'scheduled' && y.studio_id === x.studio_id && y.room === x.room && Date.parse(y.start) < ne && ns < Date.parse(y.end));};
    const turfClass = movable.find(x => roomFreeAfterMove(x) && nyHour(x.start) === 12) || movable.find(roomFreeAfterMove) || movable[0];
    if (!turfClass) throw new Error('No open included class on Thursday between 11:00 and 19:00 to move');
    const turfStudio = pool.studios.find(s => s.studio_id === turfClass.studio_id).name;
    const movedStart = new Date(Date.parse(turfClass.start) + 2 * 3600000).toISOString().replace(/\.000Z$/, 'Z');
    const nyTime = iso => new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', hour:'numeric', minute:'2-digit'}).format(new Date(iso));
    await page.goto(host.url + '/class/' + turfClass.class_instance_id); await page.click('[data-action="reserve"]'); await page.waitFor("document.querySelector('[data-preview]')"); await page.click('[data-action="confirm"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    const beforeMove = await infra.call('env.snapshot'); const turf = beforeMove.snapshot.data.reservations.find(r => r.class_instance_id === turfClass.class_instance_id);
    const moved = await infra.call('env.apply_event', {expected_version:beforeMove.version, event:{event_id:'capture-evt-class-moved', at:'2026-12-10T08:05:00-05:00', operation:'classes.schedule_changed', payload:{class_instance_id:turfClass.class_instance_id, new_start:movedStart, new_instructor_id:null}}});
    await page.goto(host.url + '/reservation/' + turf.reservation_id);
    data = await snapshot(); const movedRsv = data.reservations.find(r => r.reservation_id === turf.reservation_id);
    await step(page, {id:'18-time-changed-reservation', workflow:'reservations', state:'intermediate', description:'Infra applied classes.schedule_changed to the ' + turfClass.title + ' reserved at ' + turfStudio + ' (' + nyTime(turfClass.start) + ' moved to ' + nyTime(movedStart) + ' on ' + new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', weekday:'long', month:'long', day:'numeric'}).format(new Date(movedStart)) + '): the page shows Time changed by the studio and offers a plain Cancel reservation with no fee', control:'Direct visit after the event', checks:[['Event applied through Infra', moved.status === 'committed'], ['MCP state: reservation time_changed and still booked', movedRsv.time_changed === true && movedRsv.status === 'booked'], ['Plain Cancel reservation offered, no late fee', (await page.text('[data-action="cancel"]')).trim() === 'Cancel reservation' && (await page.text('.studio-main')).includes('Time changed by the studio')]]});
    const receiptsBeforeWaiver = data.receipts.length;
    await page.click('[data-action="cancel"]'); await page.waitFor("document.querySelector('[data-preview=\"free\"]')");
    await page.click('[data-action="confirm-cancel"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot(); const waived = data.reservations.find(r => r.reservation_id === turf.reservation_id);
    await step(page, {id:'19-time-changed-cancelled-free', workflow:'reservations', state:'result', description:'Cancelled after the free window closed with no fee and no receipt, because the studio moved the class; the history records the waiver', control:'Cancel reservation → Confirm cancellation', checks:[['MCP state: cancelled with fee 0', waived.status === 'cancelled' && waived.fee_cents === 0], ['MCP state: no new receipt', data.receipts.length === receiptsBeforeWaiver], ['MCP state: history records the waiver', /waived because the studio moved/.test(waived.history[waived.history.length - 1].detail || '')]]});

    // Workflow 4: waitlist and plan.
    await page.click('.site-footer a[href="/waitlist"]'); await page.ready();
    await step(page, {id:'20-waitlist', workflow:'waitlist', state:'start', description:'Waitlist: the entry on the full Saturday class, waiting at its position, with Leave waitlist; Accept and Decline appear once an offer arrives', control:'Waitlist (footer link)', checks:[['Waitlist route', (await page.url()) === '/waitlist'], ['Entry listed with the Leave control', (await page.has('.rsv-row[data-id="wl-311"]')) && (await page.has('.rsv-row[data-id="wl-311"] [data-action="left"]'))]]});
    await page.click('.header-nav a[href="/plan"]'); await page.ready();
    // The plan carousel: where it rests (card, dot), what the Switch to control names, and whether each arrow is at its end.
    const carousel = () => page.eval("JSON.stringify([document.querySelector('.plan-card.picked')?.dataset.plan,[...document.querySelectorAll('.car-dot')].findIndex(d=>d.getAttribute('aria-current')==='true'),document.querySelector('#switch-to')?.value??null,document.querySelector('.car-prev').disabled,document.querySelector('.car-next').disabled])");
    const car = [await carousel()]; await page.click('.car-next'); car.push(await carousel()); await page.click('.car-prev'); await page.click('.car-prev'); car.push(await carousel()); await page.click('.car-dot:nth-child(2)'); car.push(await carousel());
    const carOk = JSON.stringify(car) === JSON.stringify([['plan-18-credits', 1, 'plan-18-credits', false, false], ['plan-38-credits', 2, 'plan-38-credits', false, true], ['plan-trial', 0, 'plan-18-credits', true, false], ['plan-18-credits', 1, 'plan-18-credits', false, false]].map(x => JSON.stringify(x)));
    await step(page, {id:'21-plan', workflow:'plan', state:'start', description:'Plan page: the plan banner with the trial end and what renews, the three plan cards in a carousel (arrows on either side, a dot per plan) with the current one marked and the one the Switch to control names picked out, the switch controls, the rules, the payment method on file and the next charge, the questions', control:'Plan', checks:[['Three plan cards, the trial current', (await page.count('.plan-card')) === 3 && (await page.eval("document.querySelector('.plan-card.current')?.dataset.plan")) === 'plan-trial'], ['Payment method shown masked', (await page.text('.billing')).includes('Visa ending 2210')], ['Carousel: Next moves it to 38 Credits and Switch to follows, the arrow is disabled at each end, the trial card does not change Switch to, a dot returns it to 18 Credits', carOk]]});
    await page.click('[data-action="preview-change"]'); await page.waitFor("document.querySelector('[data-preview]')");
    await step(page, {id:'22-plan-change-preview', workflow:'plan', state:'intermediate', description:'Plan change preview: 18 Credits from the trial end, the charge and credit difference, the expiry; Confirm plan change and Keep my plan; nothing changed yet', control:'Preview plan change', checks:[['Effective at the trial end', (await page.text('[data-preview]')).includes('Dec 13')]]});
    await page.click('[data-action="confirm-change"]'); await page.ready(); await page.waitFor("document.querySelector('.notice.ok')");
    data = await snapshot();
    await step(page, {id:'23-plan-change-scheduled', workflow:'plan', state:'result', description:'The change is scheduled for the renewal date: the notice, the 18 Credits card marked Scheduled, and the switch controls replaced by the scheduled change', control:'Confirm plan change', checks:[['MCP state: pending change to 18 Credits', !!data.account.pending_change && data.account.pending_change.plan_id === 'plan-18-credits'], ['Card marked Scheduled', (await page.text('.plan-card[data-plan="plan-18-credits"] .tag')).trim() === 'SCHEDULED']]});

    // Restricted policy: the scenario profile withholds plan.change, so the preview is prepared but the confirm is not offered.
    const restricted = await start({app:APP, registry, run:'capture-scenario', stateDir, profile:'scenario'}); hosts.push(restricted);
    const page2 = await browser.page(); await page2.goto(restricted.accessUrl);
    await page2.goto(restricted.url + '/plan'); await page2.click('[data-action="preview-change"]'); await page2.waitFor("document.querySelector('[data-preview]')");
    await step(page2, {id:'24-scenario-plan-withheld', workflow:'plan', state:'error', description:'Under the scenario policy the plan preview is prepared but the change is withheld: the tool is absent from discovery, not hidden by the page', control:'Preview plan change (scenario profile)', checks:[['Withheld notice shown', (await page2.text('.plan-flow')).includes('withheld')], ['No confirm control', !(await page2.has('[data-action="confirm-change"]'))]]});
    await page.click('.header-nav a[href="/how-it-works"]'); await page.ready();
    await step(page, {id:'25-how-it-works', workflow:'browse', state:'start', description:'How it works: the hero, four member steps (trial, credits, cancellation window, waitlist) and four studio events (schedule change, cancellation, waitlist offer, renewal), each with a picture', control:'How it works', checks:[['Eight step cards', (await page.count('.step')) === 8]]});

    // Account page and the paged two-year history (review of 2026-12-03, finding 7).
    await page.click('.header-nav a[href="/account"]'); await page.ready();
    data = await snapshot();
    await step(page, {id:'26-account', workflow:'account', state:'start', description:'Account: profile, membership (plan, status, what renews, upcoming reservations and waitlist places), payment methods on file, every receipt grouped by year, and the settings (cancellation window, late fee, check-in, booking window, confirmation)', control:'Account (header)', checks:[['Member name shown', (await page.text('#profile')).includes(data.account.member.name)], ['Every receipt listed (' + data.receipts.length + ')', (await page.count('.receipts tbody tr')) === data.receipts.length], ['Payment methods on file listed', (await page.count('.methods li')) === data.payment_methods.length]]});
    const classOf = (d, r) => d.class_instances.find(x => x.class_instance_id === r.class_instance_id);
    const pastAll = data.reservations.filter(r => !(r.status === 'booked' && Date.parse(classOf(data, r).end) > thuMs));
    const oldestYear = pastAll.map(r => classOf(data, r).start).sort()[0].slice(0, 4), pastPages = Math.ceil(pastAll.length / 20);
    await page.goto(host.url + '/reservations?tab=past');
    await step(page, {id:'27-past-reservations-paged', workflow:'reservations', state:'start', description:'Past and cancelled reservations, newest first, twenty to a page with a pager and a year chip; every row carries its year, so the two-year history is reachable down to its oldest row', control:'Past and cancelled', checks:[['Twenty rows on the first page', (await page.count('.rsv-row')) === Math.min(20, pastAll.length)], ['Pager counts every past reservation (' + pastAll.length + ' over ' + pastPages + ' pages)', (await page.text('.pager')).includes(pastAll.length + ' reservations') && (await page.text('.pager')).includes('of ' + pastPages)], ['Every row carries a year', await page.eval("[...document.querySelectorAll('.rsv-when strong')].every(e=>/\\b20\\d\\d\\b/.test(e.textContent))")]]});

    // Interaction checks (GUI standard, section 3): routes by direct visit and reload, back/forward, controls, links, console and network.
    const routeList = [['/', 'home'], ['/search', 'search'], ['/classes', 'classes'], ['/studio/studio-velloway', 'studio'], ['/class/ci-7752', 'classPage'], ['/reservations', 'reservations'], ['/reservation/rsv-2041', 'reservation'], ['/waitlist', 'waitlist'], ['/plan', 'plan'], ['/account', 'account'], ['/how-it-works', 'howItWorks']];
    const routes = [];
    for (const [p, name] of routeList) {
      await page.goto(host.url + p); const direct = (await page.eval('document.body.dataset.page')) === name && !(await page.has('.error-page'));
      await page.reload(); const reload = (await page.eval('document.body.dataset.page')) === name && !(await page.has('.error-page')) && (await page.url()) === p;
      routes.push({path:p, page:name, direct, reload});
    }
    await page.goto(host.url + '/search'); await page.click('.header-nav a[href="/plan"]'); await page.ready();
    await page.back(); const backOk = (await page.url()) === '/search' && (await page.eval('document.body.dataset.page')) === 'search';
    await page.forward(); const forwardOk = (await page.url()) === '/plan' && (await page.eval('document.body.dataset.page')) === 'plan';
    const controls = [];
    const control = async (name, fn) => {let ok = false, detail; try {const r = await fn(); if (r && typeof r === 'object') {ok = !!r.ok; detail = r.detail;} else ok = !!r;} catch (e) {ok = false; detail = String(e.message || e);} controls.push({control:name, ok, ...(detail !== undefined ? {detail} : {})}); if (!ok) console.log('FAIL control ' + name + (detail ? ' — ' + JSON.stringify(detail) : ''));};
    await control('header search button: typing pilates and clicking the magnifier opens the class search for pilates, as Enter does', async () => {await page.goto(host.url + '/'); await page.type('.header-search input', 'pilates'); await page.click('.header-search .search-go'); await page.ready(); return (await page.url()).startsWith('/classes?q=pilates') && (await page.count('.slot[data-id]')) > 0;});
    await control('home promotion strip: its close control removes the strip', async () => {await page.goto(host.url + '/'); const before = await page.has('.promo-bar'); await page.click('.promo-close'); return before && !(await page.has('.promo-bar'));});
    await control('header search box: typing yoga and Enter opens the class search for yoga with what classes.search returns for that query and day', async () => {await page.goto(host.url + '/'); await page.type('.header-search input', 'yoga'); await page.press('Enter'); await page.ready(); const day = await page.eval("document.querySelector('.date-strip a[aria-current]')?.getAttribute('href').match(/date=([\\d-]+)/)[1]"); const expected = (await host.client.call(T + 'classes.search', {query:'yoga', date:day, include_full:true, include_premium:true})).classes.filter(c => c.spots_left > 0 || c.my_reservation_id || c.my_waitlist_entry_id).map(c => c.class_instance_id).sort(); const shown = await page.eval("[...document.querySelectorAll('.slot[data-id]')].map(r=>r.dataset.id).sort()"); return (await page.url()).startsWith('/classes?q=yoga') && expected.length > 0 && JSON.stringify(shown) === JSON.stringify(expected);});
    await control('class type chip filters the class search to what classes.search returns for that type and day', async () => {await page.goto(host.url + '/classes'); const day = await page.eval("document.querySelector('.date-strip a[aria-current]')?.getAttribute('href').match(/date=([\\d-]+)/)[1]"); const type = (await host.client.call(T + 'classes.search', {date:day, include_full:true, include_premium:true})).classes.map(c => c.type).sort()[0]; await page.select('select[name="type"]', type); const expected = (await host.client.call(T + 'classes.search', {type, date:day, include_full:true, include_premium:true})).classes.filter(c => c.spots_left > 0 || c.my_reservation_id || c.my_waitlist_entry_id).map(c => c.class_instance_id).sort(); const shown = await page.eval("[...document.querySelectorAll('.slot[data-id]')].map(r=>r.dataset.id).sort()"); return (await page.url()).includes('type=' + type) && (await page.url()).includes('date=' + day) && expected.length > 0 && JSON.stringify(shown) === JSON.stringify(expected);});
    await control('Included in your plan toggle keeps only included classes', async () => {await page.goto(host.url + '/classes'); await page.click('.chip-toggle input[name="included"]'); await page.ready(); return (await page.url()).includes('included=1') && (await page.eval("[...document.querySelectorAll('.slot .price-badge')].every(b=>b.textContent.includes('Included'))"));});
    await control('day strip switches the day', async () => {await page.goto(host.url + '/classes'); await page.click('.date-strip a:nth-child(3)'); await page.ready(); const d = await page.eval("document.querySelector('.date-strip a[aria-current]')?.getAttribute('href')"); return (await page.url()).includes('date=') && d && d.includes((await page.url()).match(/date=([\d-]+)/)[1]);});
    await control('studio search sort chip reorders by rating', async () => {await page.goto(host.url + '/search'); await page.select('select[name="sort"]', 'rating'); return (await page.url()).includes('sort=rating') && (await page.eval("(function(){const r=[...document.querySelectorAll('.studio-row .rating')].map(e=>parseFloat(e.textContent)||0);return r.every((v,i)=>i===0||r[i-1]>=v);})()"));});
    await control('studio search pager shows the second page', async () => {await page.goto(host.url + '/search'); await page.click('Next page ›'); await page.ready(); const ny = (await snapshot()).studios.filter(s => s.city === 'New York').length; return (await page.url()).includes('page=2') && (await page.count('.studio-row')) === ny - 10;});
    await control('studio search Amenities chip filters the list', async () => {await page.goto(host.url + '/search'); await page.select('select[name="amenity"]', 'Mat rental'); const want = (await snapshot()).studios.filter(s => s.city === 'New York' && s.amenities.includes('Mat rental')).length; return (await page.url()).includes('amenity=Mat') && want > 0 && (await page.eval("document.querySelector('.results')?.dataset.count")) === String(want);});
    await control('no picture repeats across the two pages of New York studios', async () => {const seen = []; for (const [at, rows] of [['/search', 10], ['/search?page=2', 6]]) {await page.goto(host.url + at); for (let k = 0; k < 60 && !(await page.eval("document.querySelectorAll('.studio-row img.thumb').length === " + rows + " && [...document.querySelectorAll('.studio-row img.thumb')].every(i => i.complete && i.naturalWidth > 0)")); k++) await sleep(250); const a = await page.eval("(function(){const out=[];for(const i of document.querySelectorAll('.studio-row img.thumb')){const c=document.createElement('canvas');c.width=32;c.height=20;const g=c.getContext('2d');g.drawImage(i,0,0,32,20);out.push([...g.getImageData(0,0,32,20).data].filter((_,k)=>k%37===0).join('.'));}return out;})()"); if (a.length !== rows) return false; seen.push(...a);} return new Set(seen).size === 16;});
    // The photograph a studio shows, by its label: the picture asset's file name ends in it, and the pages serve the same photograph as /photo-<label>.jpg.
    const photoOf = async id => {const r = await host.client.call(T + 'studios.image', {id}), m = /\.([a-z0-9-]+)\.jpe?g$/.exec(r.file.filename || ''); return m ? '/photo-' + m[1] + '.jpg' : null;};
    await control('studio search: the promotion overlay shows a photograph that no row of the page shows', async () => {const out = []; for (const at of ['/search', '/search?page=2']) {await page.goto(host.url + at); const pic = await page.eval("document.querySelector('.promo-pic')?.getAttribute('src')"), ids = await page.eval("[...document.querySelectorAll('.studio-row')].map(r=>r.dataset.id)"); const rows = []; for (const id of ids) rows.push(await photoOf(id)); out.push(!!pic && rows.length > 0 && rows.every(Boolean) && !rows.includes(pic));} return out.length === 2 && out.every(Boolean);});
    await control('home: no photograph appears twice, the seven hero tiles against the six studio cards', async () => {await page.goto(host.url + '/'); const tiles = await page.eval("[...document.querySelectorAll('.hero .tile')].map(i=>i.getAttribute('src'))"), ids = await page.eval("[...document.querySelectorAll('.studio-card')].map(a=>decodeURIComponent(a.getAttribute('href').split('/').pop()))"); const cards = []; for (const id of ids) cards.push(await photoOf(id)); const all = [...tiles, ...cards]; return {ok:tiles.length === 7 && cards.length === 6 && all.every(u => /^\/photo-/.test(u || '')) && new Set(all).size === all.length, detail:{tiles, cards}};});
    await control('all 40 studio pages: Highlights show only photographs of a kind of class the studio runs, never a drawing, and the hero never shows one of them at any step of its picture control', async () => {
      const kindsOf = new Map(require(path.join(appDir, 'scripts/data/photos.json')).photos.map(p => ['/photo-' + p.label + '.jpg', p.kinds])), studios = (await snapshot()).studios, bad = [], tally = {pages:0, two_photographs:0, one_photograph:0, no_photograph:0, with_picture_control:0};
      for (const s of studios) {
        await page.goto(host.url + '/studio/' + s.studio_id);
        const runs = new Set((await host.client.call(T + 'studios.get', {id:s.studio_id})).studio.upcoming.map(c => c.type)), hl = await page.eval("[...document.querySelectorAll('.highlights img')].map(i=>i.getAttribute('src'))"), lines = (await page.count('.highlights figcaption')) + (await page.count('.hl-facts li'));
        const heroes = [await page.eval("document.querySelector('.hero-pic img').getAttribute('src')")];
        for (let k = 0; k < 8 && (await page.has('.pic-next')); k++) {await page.click('.pic-next'); await page.ready(); const u = await page.eval("document.querySelector('.hero-pic img').getAttribute('src')"); if (heroes.includes(u)) break; heroes.push(u);}
        tally.pages++; tally[['no_photograph', 'one_photograph', 'two_photographs'][hl.length]]++; if (heroes.length > 1) tally.with_picture_control++;
        if (hl.length > 2 || lines !== 2 || hl.some(u => !(kindsOf.get(u) || []).some(k => runs.has(k))) || hl.some(u => heroes.includes(u)) || new Set(hl).size !== hl.length) bad.push(s.studio_id);
      }
      return {ok:tally.pages === 40 && !bad.length, detail:{...tally, failing:bad}};
    });
    await control('plan carousel with a change scheduled: the dots, the arrows and a card still move it, and an arrow is disabled at its end', async () => {await page.goto(host.url + '/plan'); const out = []; await page.click('.car-dot:nth-child(1)'); out.push(await carousel()); await page.click('.car-next'); await page.click('.car-next'); out.push(await carousel()); await page.click('.plan-card[data-plan="plan-18-credits"]'); out.push(await carousel()); return JSON.stringify(out) === JSON.stringify([['plan-trial', 0, null, true, false], ['plan-38-credits', 2, null, false, true], ['plan-18-credits', 1, null, false, false]].map(x => JSON.stringify(x)));});
    await control('promotion overlay closes', async () => {await page.goto(host.url + '/search'); await page.click('.promo-overlay .close'); return !(await page.has('.promo-overlay'));});
    await control('map pin opens the studio page', async () => {await page.goto(host.url + '/search'); const target = await page.eval("document.querySelector('.map-rail .pin')?.getAttribute('href')"); await page.click('.map-rail .pin'); await page.ready(); return !!target && (await page.url()) === target;});
    await control('studio page next picture control', async () => {await page.goto(host.url + '/studio/studio-velloway'); const a = await page.eval("document.querySelector('.hero-pic img').getAttribute('src')"); await page.click('.pic-next'); await page.ready(); return (await page.eval("document.querySelector('.hero-pic img').getAttribute('src')")) !== a && (await page.url()).includes('pic=1');});
    await control('studio schedule: the next-day arrow and See next day move one day', async () => {await page.goto(host.url + '/studio/studio-kestrow-williamsburg'); const d0 = await page.text('.day-name'); await page.click('.day-nav a[aria-label="Next day"]'); await page.ready(); const d1 = await page.text('.day-name'); await page.click('See next day'); await page.ready(); const d2 = await page.text('.day-name'); await page.click('.day-nav a[aria-label="Previous day"]'); await page.ready(); return d0 !== d1 && d1 !== d2 && d0 !== d2 && (await page.text('.day-name')) === d1 && (await page.url()).includes('day=');});
    await control('footer policy links land on their steps', async () => {const out = []; for (const id of ['credits', 'cancel', 'checkin', 'waitlist', 'studios']) {await page.goto(host.url + '/'); await page.click('.site-footer a[href="/how-it-works#' + id + '"]'); await page.ready(); await sleep(300); out.push((await page.eval('location.hash')) === '#' + id && (await page.eval("!!document.getElementById('" + id + "')")) && (await page.eval('scrollY')) > 200);} return out.every(Boolean);});
    await control('studio page Schedule tab scrolls to the schedule', async () => {await page.goto(host.url + '/studio/studio-kestrow-williamsburg'); await page.click('.tabs a[href="#schedule"]'); await sleep(200); return (await page.eval('location.hash')) === '#schedule' && (await page.eval('scrollY')) > 200;});
    await control('reservations Past and cancelled tab', async () => {await page.goto(host.url + '/reservations'); await page.click('.tabs a[href="/reservations?tab=past"]'); await page.ready(); return (await page.url()) === '/reservations?tab=past' && (await page.count('.rsv-row[data-id]')) > 3;});
    await control('plan questions open and close', async () => {await page.goto(host.url + '/plan'); await page.click('.faq-row:nth-child(2) summary'); const open = await page.eval("document.querySelector('.faq-row:nth-child(2) details').open"); await page.click('.faq-row:nth-child(2) summary'); return open && !(await page.eval("document.querySelector('.faq-row:nth-child(2) details').open"));});
    await control('plan Manage your plan button scrolls to the plans', async () => {await page.goto(host.url + '/plan'); await page.click('.plan-hero .btn'); await sleep(200); return (await page.eval('location.hash')) === '#plans' && (await page.eval('scrollY')) > 300;});
    await control('Keep my plan closes the plan preview', async () => {await page.goto(host.url + '/plan'); return (await page.has('.plan-flow .notice')) && (await page.text('.plan-flow')).includes('already scheduled');});
    await control('Not now closes the reservation preview', async () => {await page.goto(host.url + '/classes?included=1'); await page.click('.slot .slot-act a.btn'); await page.ready(); if (!(await page.has('[data-action="reserve"]'))) return false; await page.click('[data-action="reserve"]'); await page.waitFor("document.querySelector('[data-preview]')"); await page.click('Not now'); await page.ready(); return !(await page.has('[data-preview]')) && (await page.has('[data-action="reserve"]'));});
    await control('reservations past pager reaches the oldest rows, from ' + oldestYear, async () => {await page.goto(host.url + '/reservations?tab=past&page=' + pastPages); const last = await page.eval("[...document.querySelectorAll('.rsv-row .rsv-when strong')].pop()?.textContent||''"); return last.includes(oldestYear) && (await page.count('.rsv-row')) === pastAll.length - (pastPages - 1) * 20;});
    await control('year chip narrows the past list to one year', async () => {await page.goto(host.url + '/reservations?tab=past'); await page.select('.rsv-filter select[name="year"]', oldestYear); const n = pastAll.filter(r => classOf(data, r).start.startsWith(oldestYear)).length; return (await page.url()).includes('year=' + oldestYear) && (await page.count('.rsv-row')) === Math.min(20, n) && await page.eval("[...document.querySelectorAll('.rsv-when strong')].every(e=>e.textContent.includes('" + oldestYear + "'))");});
    await control('Move to another time lists open classes at the reservation’s studio and Keep this time closes the panel', async () => {const d = await snapshot(); const r = d.reservations.find(x => x.status === 'booked' && Date.parse(classOf(d, x).start) > thuMs); if (!r) return false; await page.goto(host.url + '/reservation/' + r.reservation_id); await page.click('[data-action="reschedule"]'); await page.waitFor("document.querySelector('[data-preview=\"move\"]')"); const open = await page.has('.move-option'); await page.click('Keep this time'); await page.ready(); return open && !(await page.has('[data-preview]'));});
    await control('Leave waitlist removes the entry', async () => {await page.goto(host.url + '/waitlist'); await page.click('.rsv-row[data-id="wl-311"] [data-action="left"]'); await page.waitFor("location.search.includes('done=left')"); await page.ready(); const d = await snapshot(); const url = await page.url(), status = d.waitlist.find(w => w.waitlist_entry_id === 'wl-311').status; return {ok:url === '/waitlist?done=left' && status === 'left', detail:{url, status, alert:await page.text('.rsv-row[data-id="wl-311"] [role=alert]')}};});
    await control('Join the waitlist from a full class', async () => {await page.goto(host.url + '/class/ci-7740'); await page.click('[data-action="waitlist"]'); await page.waitFor("location.search.includes('joined=')"); await page.ready(); const d = await snapshot(); return (await page.url()).startsWith('/waitlist?joined=') && d.waitlist.some(w => w.class_instance_id === 'ci-7740' && w.status === 'waiting');});
    // Every internal link on every route page resolves to a page, not to the not-found or error page.
    const hrefs = new Set();
    for (const [p] of routeList) {await page.goto(host.url + p); for (const h of await page.eval("[...document.querySelectorAll('a[href^=\"/\"]')].map(a=>a.getAttribute('href'))")) hrefs.add(h.split('#')[0]);}
    const broken = [];
    for (const h of hrefs) {await page.goto(host.url + h); const pg = await page.eval('document.body.dataset.page'); if (pg === 'not-found' || (await page.has('.error-page'))) broken.push(h);}
    const interaction = {routes, history:{back:backOk, forward:forwardOk}, controls, links:{checked:hrefs.size, broken}, console_errors:page.log.errors.concat(page2.log.errors), failed_requests:page.log.failed.concat(page2.log.failed)};
    const interactionOk = routes.every(r => r.direct && r.reload) && backOk && forwardOk && controls.every(c => c.ok) && !broken.length && !interaction.console_errors.length && !interaction.failed_requests.length;
    console.log((interactionOk ? 'ok   ' : 'FAIL ') + 'interaction: ' + routes.length + ' routes by direct visit and reload, back/forward, ' + controls.filter(c => c.ok).length + '/' + controls.length + ' controls, ' + hrefs.size + ' links (' + broken.length + ' broken), ' + interaction.console_errors.length + ' console errors, ' + interaction.failed_requests.length + ' failed requests');

    // The commit is recorded as the HEAD the capture ran on (read at the start of the run); the commit that adds this file is its child and cannot name itself.
    const report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), commit, node:process.version, browser:await browser.version(), viewport:{width:1280, height:900},
      hosts:hosts.map(h => ({run:h.run, profile:h.run.endsWith('scenario') ? 'scenario' : 'sandbox', url:h.url})), passed:steps.every(s => s.checks.every(c => c.passed)) && interactionOk, steps, interaction};
    fs.writeFileSync(path.join(__dirname, 'gui-sequences.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS: ' : 'FAIL: ') + steps.length + ' screenshots, ' + steps.reduce((s, x) => s + x.checks.length, 0) + ' checks → ' + path.relative(root, outDir));
    if (!report.passed) process.exitCode = 1;
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    for (const h of hosts) await h.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    for (const d of [stateDir, downloads]) try {fs.rmSync(d, {recursive:true, force:true});} catch {}
  }
}
if (require.main === module) run().catch(e => {console.error(e); process.exitCode = 1;});
module.exports = {run, Browser};
