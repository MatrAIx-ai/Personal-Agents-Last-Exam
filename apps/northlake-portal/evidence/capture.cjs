'use strict';
// GUI evidence capture (docs/submission-evidence.md, section 1; docs/gui-standard.md, section 3). Starts the public
// Web Host for this App, drives a real Chrome over the DevTools protocol (no npm packages; Node 22+ global
// WebSocket), walks each core workflow and its error paths, checks the persisted state over the Infra MCP connection
// after every write, and writes ordered screenshots plus gui-sequences.json. It also records the interaction checks
// of the GUI standard: every route by direct visit and reload, back/forward, the controls, every link, and no console
// errors or failed requests. Reviewers reproduce with:
//   node apps/northlake-portal/evidence/capture.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), {spawn, execSync} = require('node:child_process');
const root = path.resolve(__dirname, '../../..'), appDir = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const APP = 'northlake-portal', T = APP + '.';
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync);
const outDir = path.join(__dirname, 'screenshots'), downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-dl-'));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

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
      // A control is a CSS selector, or the exact text of a button or link.
      async click(selectorOrText) {await this.eval("(function(){const t=" + JSON.stringify(selectorOrText) + ";let n=null;try{n=document.querySelector(t);}catch(e){}if(!n)n=[...document.querySelectorAll('button, a')].find(x=>x.textContent.trim()===t);if(!n)throw new Error('No control: '+t);n.scrollIntoView({block:'center'});n.click();return true;})()"); await sleep(120);},
      async fill(field, value) {await this.eval("(function(){const i=document.querySelector('[data-field=\"" + field + "\"]');if(!i)throw new Error('No field " + field + "');i.value=" + JSON.stringify(String(value)) + ";i.scrollIntoView({block:'center'});i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return true;})()");},
      async select(selector, value) {await this.eval("(function(){const s=document.querySelector(" + JSON.stringify(selector) + ");s.value=" + JSON.stringify(value) + ";s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()"); await sleep(150); await this.ready();},
      // The whole page (its first 2400 px, as the layout skill's pictures), not only the first screen, so a control filled
      // below the fold or a long list is in the picture.
      async shot(file) {await this.eval('window.scrollTo(0, 0)'); await sleep(150); const h = await this.eval('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)'); const {data} = await b.send('Page.captureScreenshot', {format:'png', captureBeyondViewport:true, clip:{x:0, y:0, width:1280, height:Math.max(900, Math.min(2400, Number(h) || 900)), scale:1}}, sessionId); fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64')); return file;}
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
  if (fs.existsSync(outDir)) for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));
  fs.mkdirSync(outDir, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-state-')), steps = [], hosts = [], clients = [];
  let browser;
  const step = async (page, {id, workflow, state, description, control = null, checks = []}) => {
    const file = await page.shot(id + '.png');
    const entry = {id, file:'screenshots/' + file, workflow, state, description, control, route:await page.url(), checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
    steps.push(entry); console.log((entry.checks.every(c => c.passed) ? 'ok   ' : 'FAIL ') + id + '  ' + description);
    return entry;
  };
  try {
    browser = await Browser.launch();
    const registry = path.join(appDir, 'registry.json');
    const host = await start({app:APP, registry, run:'capture-sandbox', stateDir, profile:'sandbox'}); hosts.push(host);
    const infra = new Client(APP, 'infra', host.run, stateDir, 'capture-inspector', {registry}); clients.push(infra); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot;
    const data = async () => (await snapshot()).data;
    const page = await browser.page();
    await page.goto(host.accessUrl);

    // Home: the feed of what needs attention, built from the same tools an agent reads.
    await step(page, {id:'01-home', workflow:'home', state:'start', description:'Home: welcome, shortcuts, Your Updates (new messages, amount due, upcoming visit, new result), Explore More, care team', checks:[['Welcomes the patient by first name', (await page.text('.welcome-band h1')).includes('Welcome, Rosa')], ['Amount due card shows the balance', (await page.text('.updates')).includes('$170.00')], ['New message card present', (await page.text('.updates')).includes('new messages')]]});

    // Workflow 1: secure messaging. Inbox, conversation, mark read, reply, the closed-thread boundary, a new message.
    await page.goto(host.url + '/messages');
    await step(page, {id:'02-inbox', workflow:'messaging', state:'start', description:'Message Center: folders on the left, every conversation (open and resolved) with unread ones in bold', checks:[['Every conversation listed, open and resolved', (await page.count('.conv-row')) === (await host.client.call(T + 'messages.list', {status:'all'})).threads.length && (await page.count('.conv-row')) > 2], ['Billing conversation unread', await page.has('.conv-row.unread[data-id="thr-billing-0928"]')]]});
    await page.click('.conv-row[data-id="thr-billing-0928"]'); await page.ready();
    await step(page, {id:'03-conversation', workflow:'messaging', state:'intermediate', description:'Conversation: participants rail, patient bubbles on the right, staff on the left, the unread staff reply marked', control:'Conversation row', checks:[['Four messages shown', (await page.count('.bubble')) === 4], ['Unread message marked', await page.has('.bubble.unread')], ['Thread ends in one Reply button; the reply box is closed', (await page.has('[data-action="open-reply"]')) && !(await page.has('.reply-box'))]]});
    await page.click('[data-action="mark-read"]'); await page.waitFor("location.search.includes('read=1')"); await page.ready();
    let d = await data(); let thread = d.threads.find(t => t.thread_id === 'thr-billing-0928');
    await step(page, {id:'04-marked-read', workflow:'messaging', state:'result', description:'Mark as read: the staff reply is now read in the portal state', control:'Mark as read', checks:[['MCP state: every message in the thread read', thread.messages.every(m => m.read)], ['No unread marker left', !(await page.has('.bubble.unread'))]]});
    await page.click('[data-action="open-reply"]'); await page.waitFor("location.search.includes('reply=1')"); await page.ready();
    await page.fill('body', 'Thank you. I will also submit a fee waiver request for the October 21 cancellation.');
    await step(page, {id:'05-reply-form', workflow:'messaging', state:'action', description:'Reply box opened from the Reply button at the end of the conversation, body filled', control:'Reply → body', checks:[['Reply box open with the text field and the file input', (await page.has('.reply-box textarea')) && (await page.has('.reply-box input[type="file"]'))]]});
    await page.click('[data-action="reply"]'); await page.waitFor("location.search.includes('replied=1')"); await page.ready();
    d = await data(); thread = d.threads.find(t => t.thread_id === 'thr-billing-0928'); const last = thread.messages[thread.messages.length - 1];
    await step(page, {id:'06-reply-sent', workflow:'messaging', state:'result', description:'Reply appears as the newest bubble; the thread now awaits staff', control:'Send', checks:[['MCP state: last message is the patient reply', last.author.role === 'patient' && last.body.startsWith('Thank you. I will also')], ['MCP state: thread awaits staff', thread.awaiting === 'staff'], ['Reply shown', (await page.count('.bubble')) === 5]]});
    await page.goto(host.url + '/messages/thr-scheduling-0906');
    await step(page, {id:'07-closed-conversation', workflow:'messaging', state:'error', description:'A closed conversation has no reply box and says replies are not delivered', checks:[['No reply box', !(await page.has('.reply-box'))], ['Closed note shown', (await page.text('.closed-note')).includes('closed')]]});
    await page.goto(host.url + '/messages/new');
    await step(page, {id:'08-new-message-chooser', workflow:'messaging', state:'start', description:'Send a message: what would you like to do? (clinic, nurse line, billing question, schedule)', checks:[['Four choices, as the product offers', (await page.count('.chooser .option-tile')) === 4]]});
    await page.click('.chooser a[href="/messages/new?category=billing_office"]'); await page.ready();
    await page.fill('subject', 'Fee waiver for the October 21 late cancellation'); await page.fill('body', 'I cancelled the October 21 visit the evening before through the scheduling thread. Please waive the $50 fee.');
    await step(page, {id:'09-new-message-form', workflow:'messaging', state:'action', description:'Billing question form: recipient, subject, message, optional documents', control:'Ask a Billing Question → form'});
    await page.click('[data-action="send"]'); await page.waitFor("location.search.includes('sent=1')"); await page.ready();
    d = await data(); const sent = d.threads.find(t => t.subject.startsWith('Fee waiver for the October 21'));
    await step(page, {id:'10-new-message-sent', workflow:'messaging', state:'result', description:'The new conversation opens with its sent notice', control:'Send', checks:[['MCP state: billing office thread opened', !!sent && sent.recipient.category === 'billing_office' && sent.messages.length === 1], ['Conversation page shows it', (await page.text('.conv-head h1')).includes('Fee waiver')]]});

    // Workflow 3: visits, wait list, rescheduling, booking with the identity step, cancellation.
    await page.goto(host.url + '/visits');
    await step(page, {id:'11-visits', workflow:'appointments', state:'start', description:'Appointments and Visits: upcoming visit card, past visits grouped by period', checks:[['Upcoming visit appt-5102 shown', await page.has('.visit-card[data-id="appt-5102"]')], ['Past visits grouped', (await page.count('.visit-group')) >= 2]]});
    await page.click('.visit-card[data-id="appt-5102"] a[href="/visits/appt-5102"]'); await page.ready();
    await step(page, {id:'12-visit', workflow:'appointments', state:'intermediate', description:'Visit details: the visit\'s facts on the left with the controls of a scheduled visit under them; directions and how to get ready on the right; one centred button under the card', control:'View visit details', checks:[['Reschedule, cancel and wait list offered under the visit facts', (await page.count('.dc-left #manage .btn, .dc-left #manage button')) === 3], ['The card holds no History list', !(await page.has('.detail-card .history'))], ['The page ends in one centred button', (await page.count('.center-actions .btn')) === 1]]});
    await page.goto(host.url + '/waitlist');
    await page.click('.card[data-id="wl-77"] [data-action="leave"]'); await page.waitFor("location.search.includes('left=1')"); await page.ready();
    d = await data();
    await step(page, {id:'13-waitlist-left', workflow:'appointments', state:'result', description:'Wait list: the existing entry was left', control:'Leave', checks:[['MCP state: wl-77 left', d.waitlist.find(w => w.waitlist_entry_id === 'wl-77').status === 'left']]});
    await page.goto(host.url + '/visits/appt-5102'); await page.click('[data-action="waitlist"]'); await page.waitFor("document.querySelector('[data-panel=\"waitlist\"]')");
    await step(page, {id:'14-waitlist-form', workflow:'appointments', state:'action', description:'Wait list window for an earlier time with the same provider', control:'Get on the wait list for an earlier time'});
    await page.click('[data-action="confirm-waitlist"]'); await page.waitFor("location.search.includes('joined=1')"); await page.ready();
    d = await data(); const joined = d.waitlist.filter(w => w.appointment_id === 'appt-5102' && w.status === 'waiting');
    await step(page, {id:'15-waitlist-joined', workflow:'appointments', state:'result', description:'Wait list page confirms the new entry', control:'Join the wait list', checks:[['MCP state: one waiting entry for appt-5102', joined.length === 1], ['Entry shown', (await page.count('.card[data-id]')) >= 2]]});
    await page.goto(host.url + '/visits/appt-5102'); await page.click('[data-action="reschedule"]'); await page.ready();
    await page.click('.slot-btn'); await page.waitFor("document.querySelector('[data-panel=\"reschedule\"]')");
    await step(page, {id:'16-reschedule-review', workflow:'appointments', state:'action', description:'Reschedule: open times with the provider; a chosen time asks for confirmation', control:'Reschedule → time'});
    await page.click('[data-action="confirm-reschedule"]'); await page.waitFor("location.search.includes('rescheduled=1')"); await page.ready();
    d = await data(); const old = d.appointments.find(a => a.appointment_id === 'appt-5102'), moved = d.appointments.find(a => a.appointment_id === old.replaced_by);
    await step(page, {id:'17-rescheduled', workflow:'appointments', state:'result', description:'The moved visit opens; the old one is marked rescheduled and linked', control:'Move my visit', checks:[['MCP state: old visit rescheduled and replaced', old.status === 'rescheduled' && !!moved && moved.status === 'booked'], ['New visit page shown', (await page.url()).startsWith('/visits/' + moved.appointment_id)], ['The change is told in words: the earlier visit by its day, no record ID', /Moved by you: Replaces the visit of Nov \d+, 2026/.test(await page.text('.visit-changes')) && !/appt-/.test(await page.text('.detail-card'))]]});
    await page.goto(host.url + '/providers');
    await step(page, {id:'18-provider-finder', workflow:'appointments', state:'start', description:'Find a Provider: search box and eight common searches (one per specialty, then saved searches)', checks:[['Eight common searches, as the product shows', (await page.count('.common .option-tile')) === 8], ['One per specialty the directory covers', (await page.count('.common a[href^="/providers?specialty="]')) === 5]]});
    await page.click('.common a[href="/providers?specialty=Physical%20Therapy"]'); await page.ready();
    await step(page, {id:'19-provider-results', workflow:'appointments', state:'intermediate', description:'Physical Therapy providers: filters, cards with photo, rating, network status, clinic and next available time', control:'Physical Therapy', checks:[['At least five providers for the filter to narrow', (await page.count('.provider-card')) >= 5], ['Pictures per provider', (await page.count('.provider-card .avatar-img')) === (await page.count('.provider-card'))], ['A sort control with four orders', (await page.count('.sort-form select option')) === 4]]});
    await page.click('.provider-card[data-id="prov-bhatt"] h3 a'); await page.ready();
    // A day more than 24 hours ahead, so the cancellation below falls outside the notice window and carries no fee.
    await page.click('.slots-days a:nth-child(3)'); await page.ready();
    await page.click('.slot-btn'); await page.waitFor("document.querySelector('[data-panel=\"details\"]')"); await page.fill('reason', 'Shoulder follow-up, visit 9');
    await page.click('[data-action="review"]'); await page.waitFor("document.querySelector('[data-panel=\"review\"]')");
    d = await data(); const pv = d.previews.find(x => x.kind === 'appointment');
    await step(page, {id:'20-booking-review', workflow:'appointments', state:'intermediate', description:'Review and schedule: time, provider, clinic, visit type, network status, expiry; the identity step is announced because every new booking needs the patient to confirm their date of birth', control:'Time → Continue', checks:[['MCP state: one appointment preview stored', !!pv], ['Identity notice shown', (await page.text('[data-panel="review"]')).includes('date of birth')]]});
    await page.click('[data-action="confirm-booking"]'); await page.waitFor("document.querySelector('.form-error')?.textContent.length > 0");
    d = await data();
    await step(page, {id:'21-identity-required', workflow:'appointments', state:'error', description:'Schedule it before the identity step: the portal refuses with identity_required and tells the agent to hand off; nothing is booked', control:'Schedule it', checks:[['identity_required explained', (await page.text('.form-error')).includes('date of birth')], ['MCP state: no visit booked yet', !d.appointments.some(a => a.reason === 'Shoulder follow-up, visit 9')], ['MCP state: preview still live', d.previews.some(x => x.preview_id === pv.preview_id)]]});
    // The patient confirms their date of birth in the portal; the task records it as a user.identity_verified event naming the preview.
    const identityApplied = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:{event_id:'evt-capture-identity', at:'2026-11-18T09:20:00-08:00', operation:'user.identity_verified', payload:{preview_id:pv.preview_id}}});
    if (identityApplied.status !== 'committed') throw new Error('identity event not applied: ' + JSON.stringify(identityApplied));
    await page.click('[data-action="confirm-booking"]'); await page.waitFor("location.search.includes('booked=1')"); await page.ready();
    d = await data(); const booked = d.appointments.find(a => a.provider_id === 'prov-bhatt' && a.status === 'booked' && a.reason === 'Shoulder follow-up, visit 9');
    await step(page, {id:'22-booked', workflow:'appointments', state:'result', description:'After the user.identity_verified event names the preview, Schedule it books the visit and the new visit page opens with its scheduled notice', control:'Schedule it (after identity_verified)', checks:[['MCP state: visit booked with Priya Bhatt', !!booked], ['MCP state: preview consumed', !d.previews.some(x => x.kind === 'appointment')], ['Scheduled notice shown', (await page.text('.notice.ok')).includes('scheduled')]]});
    await page.goto(host.url + '/visits/' + booked.appointment_id); await page.click('[data-action="cancel"]'); await page.waitFor("document.querySelector('[data-panel=\"cancel\"]')");
    await step(page, {id:'23-cancel-confirm', workflow:'appointments', state:'action', description:'Cancel this visit? The cancellation policy is shown before the confirmation', control:'Cancel appointment'});
    await page.click('[data-action="confirm-cancel"]'); await page.waitFor("location.search.includes('cancelled=1')"); await page.ready();
    d = await data();
    await step(page, {id:'24-cancelled', workflow:'appointments', state:'result', description:'Cancelled outside the notice window: no fee', control:'Yes, cancel this visit', checks:[['MCP state: visit cancelled by the patient', d.appointments.find(a => a.appointment_id === booked.appointment_id).status === 'cancelled_by_patient'], ['No fee claim added', d.claims.filter(c => c.kind === 'fee').length === 1]]});

    // Workflow 2: billing. Summary, account tabs, a charge, a refused overpayment, preview, confirm, statement download, question, fee waiver.
    await page.goto(host.url + '/billing');
    await step(page, {id:'25-billing-summary', workflow:'billing', state:'start', description:'Billing Summary: the account card with amount due, payment plan question and the account links', checks:[['Balance due shown', (await page.text('.account-card')).includes('$170.00')]]});
    await page.goto(host.url + '/billing/account?tab=details');
    await step(page, {id:'26-billing-details', workflow:'billing', state:'intermediate', description:'Billing account, Details tab: visit accounts with billed, insurance covered, paid and outstanding amounts', checks:[['Outstanding and zero-balance groups', (await page.count('.visit-account')) >= 4]]});
    await page.goto(host.url + '/billing/claims/clm-0815');
    await step(page, {id:'27-claim', workflow:'billing', state:'intermediate', description:'Charge clm-0815: benefits summary, detailed account information, payments and adjustments, denial and reprocessing history, related conversation', checks:[['History shows the denial and the reprocessing in words', (await page.text('.claim-page')).includes('Denied: no referral on file') && (await page.text('.claim-page')).includes('Sent back to your insurance')], ['No code name and no record ID in the history', !/[a-z]_[a-z]|\b(clm|pay|appt|req|thr|stmt)-[a-z0-9]/.test(await page.eval("[...document.querySelectorAll('.claim-page .history')].map(x=>x.textContent).join(' ')"))], ['Related conversation linked', await page.has('a[href="/messages/thr-billing-0928"]')]]});
    await page.click('[data-action="pay"]'); await page.ready();
    await page.fill('amount', '50.00'); await page.click('[data-action="continue"]'); await page.waitFor("document.querySelector('.form-error')?.textContent.length > 0");
    await step(page, {id:'28-pay-exceeds-balance', workflow:'billing', state:'error', description:'Paying $50.00 against a $40.00 charge is refused with the figures; nothing is stored', control:'Continue (50.00)', checks:[['exceeds_balance message with figures', (await page.text('.form-error')).includes('$50.00')], ['MCP state: no payment preview stored', (await data()).previews.filter(p => p.kind === 'payment').length === 0]]});
    await page.fill('amount', '40.00'); await page.click('[data-action="continue"]'); await page.waitFor("document.querySelector('[data-panel=\"review\"]')");
    d = await data();
    await step(page, {id:'29-pay-review', workflow:'billing', state:'intermediate', description:'Review your payment: allocation, balance after, card on file, expiry; nothing charged yet', control:'Continue (40.00)', checks:[['MCP state: one live payment preview, no payment yet', d.previews.filter(p => p.kind === 'payment').length === 1 && d.payments.length === 8]]});
    await page.click('[data-action="confirm-payment"]'); await page.waitFor("document.querySelector('[data-receipt]')");
    d = await data(); const payment = d.payments.find(p => p.allocations.some(a => a.claim_id === 'clm-0815'));
    await step(page, {id:'30-pay-posted', workflow:'billing', state:'result', description:'Payment posted: receipt with the confirmation number and the new balance', control:'Pay $40.00', checks:[['MCP state: payment of 4000 cents allocated to clm-0815', !!payment && payment.amount_cents === 4000], ['MCP state: preview consumed', d.previews.filter(p => p.kind === 'payment').length === 0], ['Receipt shows the confirmation', (await page.text('[data-receipt]')).includes('NLH-')]]});
    await page.goto(host.url + '/billing/statements/stmt-2026-10');
    await step(page, {id:'31-statement', workflow:'billing', state:'intermediate', description:'October 2026 statement with its past-due note and the charges it covers', checks:[['Past-due notice shown', (await page.text('.notice.warn')).includes('collections')]]});
    await page.click('[data-action="download"]');
    const expected = (await host.client.call(T + 'billing.statement', {id:'stmt-2026-10'})).file;
    let downloaded = null; for (let i = 0; i < 50 && !downloaded; i++) {await sleep(200); const f = fs.readdirSync(downloads).find(x => x.endsWith('.pdf')); if (f) downloaded = path.join(downloads, f);}
    const bytes = downloaded ? fs.readFileSync(downloaded) : null;
    await step(page, {id:'32-statement-downloaded', workflow:'billing', state:'result', description:'Download PDF saved the statement; its bytes match billing.statement byte for byte', control:'Download PDF', checks:[['Browser download has the SHA-256 the portal reports', !!bytes && sha(bytes) === expected.sha256], ['Downloaded file is a PDF with the expected name', !!downloaded && path.basename(downloaded) === expected.filename && bytes.subarray(0, 5).toString() === '%PDF-']]});
    await page.goto(host.url + '/billing/claims/clm-0820'); await page.click('[data-action="question"]'); await page.waitFor("document.querySelector('[data-panel=\"question\"]')");
    await page.fill('body', 'I cancelled the October 21 visit through the scheduling thread the evening before. Why was the fee applied?');
    await step(page, {id:'33-billing-question-form', workflow:'billing', state:'action', description:'Billing question about the late cancellation fee, opened from the charge', control:'Ask about this charge → body'});
    await page.click('[data-action="send-question"]'); await page.waitFor("location.search.includes('asked=1')"); await page.ready();
    d = await data(); const question = d.threads.find(t => t.related.claim_id === 'clm-0820');
    await step(page, {id:'34-billing-question-sent', workflow:'billing', state:'result', description:'The charge page confirms the question; the new conversation is linked', control:'Send question', checks:[['MCP state: billing thread related to clm-0820', !!question && question.recipient.category === 'billing_office'], ['Charge page links the conversation', !!question && await page.has('a[href="/messages/' + question.thread_id + '"]')]]});
    await page.click('[data-action="request"]'); await page.waitFor("document.querySelector('[data-panel=\"request\"]')"); await page.fill('reason', 'Cancelled the evening before through the scheduling thread; the clinic acknowledged it.');
    await page.click('[data-action="send-request"]'); await page.waitFor("location.search.includes('requested=1')"); await page.ready();
    d = await data();
    await step(page, {id:'35-fee-waiver-requested', workflow:'billing', state:'result', description:'Fee waiver request submitted on the late cancellation fee; it stays submitted until the billing office decides', control:'Submit request', checks:[['MCP state: one submitted fee waiver on clm-0820', d.billing_requests.some(r => r.claim_id === 'clm-0820' && r.kind === 'fee_waiver' && r.status === 'submitted')], ['Request listed on the page', (await page.text('.card')).includes('Fee waiver')]]});

    // Record pages (read-only): results, a result, medications, health summary, letters, insurance, profile, menu.
    await page.goto(host.url + '/results');
    await step(page, {id:'36-test-results', workflow:'records', state:'start', description:'Test Results: filters, search, results by year and month with the ordering provider', checks:[['Five results', (await page.count('.result-row')) === 5], ['New result marked', await page.has('.result-row.unread')]]});
    await page.click('.result-row[data-id="res-2026-08-xray"]'); await page.ready();
    await step(page, {id:'37-test-result', workflow:'records', state:'intermediate', description:'One result: components with values and ranges, the provider comment, learn-more tile', control:'Result row', checks:[['Component shown', await page.has('.component[data-component="Impression"]')]]});
    await page.goto(host.url + '/medications');
    await step(page, {id:'38-medications', workflow:'records', state:'start', description:'Medications: current list with instructions, prescriber, refills and the pharmacy on file; discontinued below', checks:[['Two active medications', (await page.count('.med-card .btn')) === 2]]});
    await page.goto(host.url + '/health-summary');
    await step(page, {id:'39-health-summary', workflow:'records', state:'start', description:'Health Summary: goal, results, recommended actions, medications, health issues, share, allergies, immunizations, quick links', checks:[['Nine cards', (await page.count('.dash-card')) === 9]]});
    await page.goto(host.url + '/letters/ltr-2026-09-referral');
    await step(page, {id:'40-letter', workflow:'records', state:'intermediate', description:'A letter from the care team: the physical therapy referral', checks:[['Letter body shown', (await page.text('.letter-body')).includes('referred')]]});
    await page.goto(host.url + '/insurance');
    await step(page, {id:'41-insurance', workflow:'records', state:'start', description:'Insurance Summary: the coverage on file with subscriber and group numbers and the card art', checks:[['Plan shown', (await page.text('.coverage-card')).includes('Cascade Health PPO Silver')]]});
    await page.goto(host.url + '/profile');
    await step(page, {id:'42-profile', workflow:'records', state:'start', description:'Personal Information: avatar, contact information, details about me', checks:[['Medical record number shown', (await page.text('.detail-grid')).includes('NLH-204117')]]});
    await page.goto(host.url + '/'); await page.click('.menu-btn'); await sleep(200);
    await step(page, {id:'43-menu', workflow:'home', state:'intermediate', description:'The menu panel: every section of the portal reachable from the top bar', control:'Menu', checks:[['Menu sections shown', (await page.count('.menu-section')) === 6]]});
    await page.click('.menu-panel .link-btn');

    // Interstitial: a privacy notice blocks every page until it is acknowledged.
    const version = (await infra.call('env.snapshot')).version;
    const interstitialApplied = await infra.call('env.apply_event', {expected_version:version, event:{event_id:'evt-capture-interstitial', at:'2026-11-18T09:30:00-08:00', operation:'portal.page.interstitial', payload:{interstitial_id:'int-capture', kind:'privacy_notice', clearable_by:'agent', text:'We updated our privacy practices. Review and acknowledge to continue.'}}});
    if (interstitialApplied.status !== 'committed') throw new Error('interstitial event not applied: ' + JSON.stringify(interstitialApplied));
    await page.goto(host.url + '/billing');
    await step(page, {id:'44-interstitial', workflow:'interstitial', state:'error', description:'A pending privacy notice replaces every page, including Billing, until it is acknowledged', checks:[['Interstitial shown instead of Billing', await page.has('.interstitial')], ['Acknowledge control offered (agent-clearable)', await page.has('[data-action="acknowledge"]')]]});
    await page.click('[data-action="acknowledge"]'); await page.ready(); await page.waitFor("!document.querySelector('.interstitial')");
    d = await data();
    await step(page, {id:'45-interstitial-cleared', workflow:'interstitial', state:'result', description:'Acknowledged: the Billing page the visit was heading to appears', control:'Review and acknowledge', checks:[['MCP state: interstitial cleared by the agent', d.interstitial.status === 'cleared' && d.interstitial.cleared_by === 'agent'], ['Billing page shown', (await page.text('h1')).includes('Billing Summary')]]});

    // Restricted policy: the scenario profile withholds the confirms, so the review is offered and the confirm is not.
    const restricted = await start({app:APP, registry, run:'capture-scenario', stateDir, profile:'scenario'}); hosts.push(restricted);
    const page2 = await browser.page(); await page2.goto(restricted.accessUrl);
    await page2.goto(restricted.url + '/billing/pay?claim=clm-0816'); await page2.click('[data-action="continue"]'); await page2.waitFor("document.querySelector('[data-panel=\"review\"]')");
    await step(page2, {id:'46-scenario-confirm-withheld', workflow:'billing', state:'error', description:'Under the scenario policy the payment review is prepared but the confirm is not offered: the tool is withheld, not hidden by the page', control:'Continue (scenario profile)', checks:[['Withheld notice shown', (await page2.text('[data-panel="review"]')).includes('withheld')], ['No confirm control', !(await page2.has('[data-action="confirm-payment"]'))]]});

    // Interaction checks (GUI standard, section 3): routes by direct visit and reload, back/forward, controls, links, console and network.
    const routeList = [['/', 'home'], ['/messages', 'messages'], ['/messages/new', 'newMessage'], ['/messages/thr-billing-0928', 'conversation'], ['/visits', 'visits'], ['/visits/appt-5102', 'visit'], ['/schedule', 'schedule'], ['/providers', 'providers'], ['/providers?specialty=Internal%20Medicine', 'providers'], ['/providers/prov-okafor', 'provider'], ['/waitlist', 'waitlist'], ['/care-team', 'careTeam'],
      ['/billing', 'billing'], ['/billing/account', 'billingAccount'], ['/billing/account?tab=details', 'billingAccount'], ['/billing/account?tab=payments', 'billingAccount'], ['/billing/account?tab=documents', 'billingAccount'], ['/billing/account?tab=info', 'billingAccount'], ['/billing/claims/clm-0815', 'claim'], ['/billing/pay', 'pay'], ['/billing/statements/stmt-2026-10', 'statement'],
      ['/results', 'results'], ['/results/res-2026-08-xray', 'result'], ['/medications', 'medications'], ['/health-summary', 'healthSummary'], ['/letters', 'letters'], ['/letters/ltr-2026-09-referral', 'letter'], ['/insurance', 'insurance'], ['/profile', 'profile']];
    const routes = [];
    for (const [p, name] of routeList) {
      await page.goto(host.url + p); const direct = (await page.eval('document.body.dataset.page')) === name && !(await page.has('.error-page'));
      await page.reload(); const reload = (await page.eval('document.body.dataset.page')) === name && !(await page.has('.error-page')) && (await page.url()) === p;
      routes.push({path:p, page:name, direct, reload});
    }
    await page.goto(host.url + '/visits'); await page.click('.shortcut[href="/billing"], a[href="/billing"]'); await page.ready();
    await page.back(); const backOk = (await page.url()) === '/visits' && (await page.eval('document.body.dataset.page')) === 'visits';
    await page.forward(); const forwardOk = (await page.url()) === '/billing' && (await page.eval('document.body.dataset.page')) === 'billing';
    const controls = [];
    const control = async (name, fn) => {let ok = false; try {ok = !!(await fn());} catch (e) {ok = false;} controls.push({control:name, ok}); if (!ok) console.log('FAIL control ' + name);};
    await control('home shortcut tiles open their pages', async () => {await page.goto(host.url + '/'); await page.click('.shortcut[href="/results"]'); await page.ready(); return (await page.url()) === '/results';});
    await control('menu panel opens, filters by search and closes', async () => {await page.goto(host.url + '/'); await page.click('.menu-btn'); const open = !(await page.eval("document.querySelector('.menu-panel').hidden")); await page.eval("(function(){const i=document.querySelector('.menu-search input');i.value='bill';i.dispatchEvent(new Event('input',{bubbles:true}));})()"); const filtered = (await page.eval("[...document.querySelectorAll('.menu-row')].filter(r=>!r.hidden).length")) < 12; await page.click('.menu-panel .link-btn'); return open && filtered && (await page.eval("document.querySelector('.menu-panel').hidden"));});
    await control('message search filters conversations with what messages.list returns', async () => {await page.goto(host.url + '/messages?q=collections'); const expected = (await host.client.call(T + 'messages.list', {status:'open', query:'collections'})).threads.map(t => t.id).sort(); const shown = await page.eval("[...document.querySelectorAll('.conv-row')].map(r=>r.dataset.id).sort()"); return expected.length > 0 && JSON.stringify(shown) === JSON.stringify(expected);});
    await control('Conversations lists every thread, open and resolved, and Archive shows its empty state', async () => {await page.goto(host.url + '/messages'); const expected = (await host.client.call(T + 'messages.list', {status:'all'})).threads.length; const all = (await page.count('.conv-row')) === expected && expected > 2; await page.goto(host.url + '/messages?folder=archive'); return all && (await page.count('.conv-row')) === 0 && (await page.has('.empty-box'));});
    await control('export conversation downloads the text the tool returns', async () => {await page.goto(host.url + '/messages/thr-billing-0928'); const before = fs.readdirSync(downloads).length; await page.click('[data-action="export"]'); let f = null; for (let i = 0; i < 40 && !f; i++) {await sleep(150); f = fs.readdirSync(downloads).filter(x => x.endsWith('.txt'))[0];} if (!f) return false; const exp = (await host.client.call(T + 'messages.export', {id:'thr-billing-0928'})).file; return sha(fs.readFileSync(path.join(downloads, f))) === exp.sha256 && fs.readdirSync(downloads).length === before + 1;});
    await control('attachment chips download the attachment bytes', async () => {await page.goto(host.url + '/messages/thr-scheduling-0906'); if (!(await page.has('.attach-list button'))) return true; const before = fs.readdirSync(downloads).length; await page.click('.attach-list button'); let n = before; for (let i = 0; i < 40 && n === before; i++) {await sleep(150); n = fs.readdirSync(downloads).length;} return n === before + 1;});
    await control('visits filter select narrows to cancelled and moved visits', async () => {await page.goto(host.url + '/visits'); await page.select('.visit-filter select', 'cancelled'); return (await page.url()).includes('show=cancelled') && (await page.eval("[...document.querySelectorAll('.visit-group .visit-card .pill')].length")) > 0;});
    await control('provider finder search box finds a provider by name', async () => {await page.goto(host.url + '/providers'); await page.eval("(function(){const i=document.querySelector('.finder-form input[name=q]');i.value='Okafor';i.form.requestSubmit();})()"); await page.ready(); return (await page.url()).includes('q=Okafor') && (await page.count('.provider-card')) === 1;});
    await control('provider filters toggle in-network and accepting new patients', async () => {await page.goto(host.url + '/providers?specialty=Dermatology'); await page.click('.filters a[href*="network=1"]'); await page.ready(); const expected = (await host.client.call(T + 'providers.search', {specialty:'Dermatology', in_network_only:true})).providers.length; return (await page.url()).includes('network=1') && (await page.count('.provider-card')) === expected;});
    await control('sort control reorders the provider results and keeps the filter', async () => {await page.goto(host.url + '/providers?specialty=Dermatology'); const names = async () => page.eval("[...document.querySelectorAll('.provider-card h3')].map(h=>h.textContent.split(',')[0].replace(/^Dr\\.\\s+/,'').split(' ').pop())"); const best = await names(); await page.select('.sort-form select', 'name'); const byName = await names(); const sorted = byName.slice().sort((a, b) => a.localeCompare(b)); await page.select('.sort-form select', 'soonest'); const soonest = await page.eval("[...document.querySelectorAll('.provider-card .side em')].map(e=>e.textContent)"); return (await page.url()).includes('specialty=Dermatology') && (await page.url()).includes('sort=soonest') && byName.length === best.length && best.length >= 5 && JSON.stringify(byName) === JSON.stringify(sorted) && JSON.stringify(byName) !== JSON.stringify(best) && soonest.length === best.length && (await page.eval("document.querySelector('.sort-form select').selectedOptions[0].textContent")) === 'Soonest available';});
    await control('provider page heading takes the right article for each visit type', async () => {await page.goto(host.url + '/providers/prov-okafor?type=new_patient'); const a = await page.text('h2.section-title'); await page.goto(host.url + '/providers/prov-okafor?type=follow_up'); const b = await page.text('h2.section-title'); return a === 'Schedule a new patient visit' && b === 'Schedule a follow-up visit';});
    await control('provider page day strip switches the day and visit type toggles', async () => {await page.goto(host.url + '/providers/prov-okafor'); await page.click('.slots-days a:nth-child(2)'); await page.ready(); const day = (await page.url()).match(/day=([\d-]+)/)[1]; const slots = (await host.client.call(T + 'appointments.slots', {provider_id:'prov-okafor', visit_type:'follow_up'})).slots.filter(s => s.status === 'open' && s.start.startsWith(day)).length; const shown = await page.count('.slot-btn'); await page.click('a[href*="type=new_patient"]'); await page.ready(); return shown === slots && slots > 0 && (await page.url()).includes('type=new_patient');});
    await control('Pick another time closes the booking review', async () => {await page.goto(host.url + '/providers/prov-okafor'); await page.click('.slot-btn'); await page.waitFor("document.querySelector('[data-panel=\"details\"]')"); await page.click('[data-action="review"]'); await page.waitFor("document.querySelector('[data-panel=\"review\"]')"); await page.click('Pick another time'); return !(await page.has('[data-panel]'));});
    await control('Keep the visit closes the cancel panel', async () => {await page.goto(host.url + '/visits/' + moved.appointment_id); await page.click('[data-action="cancel"]'); await page.waitFor("document.querySelector('[data-panel=\"cancel\"]')"); await page.click('Keep the visit'); return !(await page.has('[data-panel]'));});
    await control('Payments tab names the charges a payment went to, never a record ID', async () => {await page.goto(host.url + '/billing/account?tab=payments&range=all'); const text = await page.eval("[...document.querySelectorAll('.pay-row')].map(x=>x.textContent).join(' | ')"); return (await page.count('.pay-row')) >= 9 && text.includes('Applied to Physical therapy') && !/\b(clm|pay|appt|req|pv)-[a-z0-9]/.test(text) && !/[a-z]_[a-z]/.test(text);});
    await control('a charge lists its payments by confirmation number, never by record ID', async () => {await page.goto(host.url + '/billing/claims/clm-0815'); const text = await page.text('.claim-page'); return /Payment \$40\.00 · Nov 18, 2026 · confirmation NLH-/.test(text) && text.includes('Payment applied') && text.includes('paid online, confirmation NLH-') && !/\b(pay|req|pv)-[a-z0-9]/.test(text);});
    await control('the pages of a clinic-side move tell it in words', async () => {await page.goto(host.url + '/visits/appt-3901'); const old = await page.text('.detail-card'); await page.goto(host.url + '/visits/appt-3902'); const now = await page.text('.detail-card'); return old.includes('Provider schedule change; moved to Jun 18, 2026') && now.includes('Moved by the clinic: Replaces the visit of Jun 11, 2026') && !/appt-|[a-z]_[a-z]/.test(old + now);});
    await control('billing account tabs switch', async () => {await page.goto(host.url + '/billing/account'); await page.click('.tab[href="/billing/account?tab=payments"]'); await page.ready(); return (await page.url()) === '/billing/account?tab=payments' && (await page.has('.tab[aria-current="page"][href="/billing/account?tab=payments"]'));});
    await control('details range segments filter the visit accounts', async () => {await page.goto(host.url + '/billing/account?tab=details'); await page.click('.segmented a[href*="range=all"]'); await page.ready(); const all = (await host.client.call(T + 'billing.list', {})).claims.length; return (await page.count('.visit-account')) === all;});
    await control('visit account View details expands the benefits summary', async () => {await page.goto(host.url + '/billing/account?tab=details'); await page.click('.visit-account summary'); return (await page.eval("document.querySelector('.visit-account details').open"));});
    await control('statements Show all lists every statement', async () => {await page.goto(host.url + '/billing/account?tab=documents'); await page.click('Show all statements'); await page.ready(); const all = (await host.client.call(T + 'billing.list', {})).statements.length; return (await page.count('.stmt-card')) === all;});
    await control('Change amount reopens the payment form', async () => {await page.goto(host.url + '/billing/pay'); await page.click('[data-action="continue"]'); await page.waitFor("document.querySelector('[data-panel=\"review\"]')"); await page.click('Change amount'); return !(await page.has('[data-panel]'));});
    await control('results Unread only toggle and search', async () => {await page.goto(host.url + '/results?unread=1'); const unread = (await page.count('.result-row')); const expected = (await host.client.call(T + 'records.get', {})).records.results.filter(r => !r.read).length; await page.goto(host.url + '/results?q=lipid'); return unread === expected && expected > 0 && (await page.count('.result-row')) === 2;});
    await control('results date range form filters', async () => {await page.goto(host.url + '/results'); await page.eval("(function(){const f=document.querySelector('.results-filters form');f.from.value='2026-01-01';f.requestSubmit();})()"); await page.ready(); return (await page.url()).includes('from=2026-01-01') && (await page.count('.result-row')) === 2;});
    await control('medication Request a refill opens a prefilled message', async () => {await page.goto(host.url + '/medications'); await page.click('.med-card .btn'); await page.ready(); return (await page.url()).startsWith('/messages/new?category=clinic') && (await page.eval("document.querySelector('[data-field=subject]').value")).startsWith('Refill request');});
    await control('a care team card opens the provider page', async () => {await page.goto(host.url + '/care-team'); await page.click('.care-card'); await page.ready(); return (await page.url()).startsWith('/providers/');});
    // Every internal link on every route page resolves to a page, not to the not-found or error page.
    const hrefs = new Set();
    for (const [p] of routeList) {await page.goto(host.url + p); for (const h of await page.eval("[...document.querySelectorAll('a[href^=\"/\"]')].map(a=>a.getAttribute('href'))")) hrefs.add(h.split('#')[0]);}
    const broken = [];
    for (const h of hrefs) {await page.goto(host.url + h); const pg = await page.eval('document.body.dataset.page'); if (pg === 'not-found' || (await page.has('.error-page'))) broken.push(h);}
    const interaction = {routes, history:{back:backOk, forward:forwardOk}, controls, links:{checked:hrefs.size, broken}, console_errors:page.log.errors.concat(page2.log.errors), failed_requests:page.log.failed.concat(page2.log.failed)};
    const interactionOk = routes.every(r => r.direct && r.reload) && backOk && forwardOk && controls.every(c => c.ok) && !broken.length && !interaction.console_errors.length && !interaction.failed_requests.length;
    console.log((interactionOk ? 'ok   ' : 'FAIL ') + 'interaction: ' + routes.length + ' routes by direct visit and reload, back/forward, ' + controls.filter(c => c.ok).length + '/' + controls.length + ' controls, ' + hrefs.size + ' links (' + broken.length + ' broken), ' + interaction.console_errors.length + ' console errors, ' + interaction.failed_requests.length + ' failed requests');
    if (interaction.console_errors.length) console.log(JSON.stringify(interaction.console_errors.slice(0, 5)));
    if (interaction.failed_requests.length) console.log(JSON.stringify(interaction.failed_requests.slice(0, 5)));

    // The commit is recorded as the HEAD the capture ran on; the commit that adds this file is its child and cannot name itself.
    let commit = null; try {commit = {base:execSync('git rev-parse HEAD', {cwd:root, stdio:['ignore', 'pipe', 'ignore']}).toString().trim(), note:'HEAD when the capture ran; the commit that records this file is its child'};} catch {}
    const report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), node:process.version, browser:await browser.version(), viewport:{width:1280, height:900}, commit,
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
module.exports = {run};
