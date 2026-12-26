'use strict';
// GUI evidence capture (docs/submission-evidence.md) [§4 GUI pages and planned sequences] for Lungelot's four first-version
// phone pages: Membership and agreement (with the plan comparison), Billing and receipts, Freeze, and Cancel. Every sequence
// runs on a fresh run of the public Web Host for this package (examples/web-demo.cjs serve(), sandbox profile, its own
// temporary state directory) with data/default-seed.json loaded over Infra at its clock (one Cancel error uses the
// in_club_or_mail variant fixture), and drives headless Chromium (Playwright 1.56.1, the repository's devDependency) at
// 390 x 844 through the real controls: tabs, buttons, fields, sheets and the in-page Refresh and Reload. Each step is tied
// to the persisted record, version and activity entry read over the Infra MCP connection: Infra applies the independent
// events and moves the clock, a browser reload shows the persisted state, and an open form shows the conflict instead of
// overwriting. Expected values come from the App's own reads at capture time over a separate Agent MCP client, and every
// refusal the page shows is compared with the same refused call made over that client; nothing expected is a constant.
// The GUI-originated chain of the first version: the receipt PDF downloaded from the Billing page is uploaded through Files'
// own upload form (a second Host for Files 1.0.0, with Nadia's empty files account), and files.read returns the same bytes.
// Screenshots and gui-sequences.json are staged and replace evidence/screens and evidence/gui-sequences.json only when every
// check passes.
// From the repository root, with Node 22:
//   npm ci && npx playwright install chromium-headless-shell
//   node apps/lungelot/evidence/capture.cjs
// CAPTURE_STAGING=<dir> keeps the staged files (default: a temporary directory); CAPTURE_OUT=<dir> writes there instead of evidence/.
// gui-sequences.json records the package revision the pages ran as git object IDs (app_revision), which
// `git ls-tree <commit> apps/lungelot/ apps/lungelot/gui/` prints for every entry the capture does not write.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const paths = require('../scripts/paths.cjs');
const appDir = paths.PACKAGE, root = paths.checkout();
const {chromium} = require(require.resolve('playwright', {paths:[root]}));
const {Client} = require(paths.runtime('client.cjs'));
const {start} = require(paths.runtime('web/server.cjs'));
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const {ID_KEYS} = require('../src/ids.cjs');
const {records} = require('../src/model.cjs');
const {note} = require('../scripts/draw-note.cjs');
const {serve} = require('../examples/web-demo.cjs');

const APP = 'lungelot', T = APP + '.';
const outBase = process.env.CAPTURE_OUT ? path.resolve(process.env.CAPTURE_OUT) : __dirname, outDir = path.join(outBase, 'screens');
const P = {membership:'membership_and_agreement', billing:'billing_and_receipts', freeze:'freeze', cancel:'cancel'};
// The ordered sequences of the four pages: start, actions, results and error paths (E rows), one row per sequence step.
const ROW_TITLES = {
  M1:'Membership overview', M1a:'Compare plans (scored state of the membership layout pair)', M2:'Switch at next billing date: the downgrade quote',
  M3:'Confirm: the switch is scheduled', M4:'Withdraw the scheduled switch', M5:'Download the agreement PDF',
  'M-E1':'quote_stale: Infra moves the clock while the quote is open (independent change)', 'M-E2':'cancellation_pending: a switch while a cancellation is pending',
  B1:'Declined charge: Infra applies the decline, Refresh shows the past-due banner', 'B-E1':'amount_mismatch', 'B-E2':'payment_method_expired',
  B2:'Pay with another card: collected', B3:'Receipt PDF downloaded and uploaded through Files’ upload form', B4:'A billing date awaiting posting',
  'B-E3':'Conflict: the processor’s retry posts while the pay form is open (independent change)',
  F1:'Freeze: cap meters, start choices, history', F2:'Quote from January 5, 2027, two cycles', F3:'Request freeze', F4:'End early (prorated)',
  F5:'Medical freeze with the provider note uploaded', 'F-E1':'deadline_passed', 'F-E2':'yearly_cap_reached', 'F-E3':'attachment_invalid',
  'F-E4':'Conflict: a desk check-in while the freeze quote is open (independent change)',
  C0:'Cancel page as it opens (scored state of the cancel layout pair)', C1:'Continue to cancel: the quote', C2:'Request cancellation: confirmation number',
  C3:'Reverse the cancellation', C4:'Remove an add-on inline', 'C-E1':'online_cancellation_not_available (in_club_or_mail variant)', 'C-E2':'already_effective',
  'C-E3':'Conflict: a desk check-in while the cancellation quote is open (independent change)'};
const ROWS = Object.keys(ROW_TITLES);
const EX = Object.fromEntries(EVENT_EXAMPLES.map(e => [e.event_id, e]));
const FILES_REGISTRY = 'apps.registry.json', BINDING = 'examples/connected-binding.json';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const vstr = v => v ? v.epoch + ':' + v.revision : null;
const nextRev = (a, b) => !!a && !!b && a.epoch === b.epoch && b.revision === a.revision + 1;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const pad = n => String(n).padStart(2, '0');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(appDir, rel), 'utf8'));
// The pages' wording of dates and amounts, applied to the values the reads return.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ymd = s => String(s).slice(0, 10).split('-').map(Number);
const longDate = s => {const [y, m, d] = ymd(s); return MONTHS[m - 1] + ' ' + d + ', ' + y;};
const shortDate = s => {const [, m, d] = ymd(s); return MONTHS[m - 1].slice(0, 3) + ' ' + d;};
const money = c => (c < 0 ? '−$' : '$') + (Math.abs(c) / 100).toFixed(2);
const dollars = c => (c / 100).toFixed(2);
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
const joinAnd = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
const first = name => String(name).split(' ')[0];
const isPdf = b => b.subarray(0, 5).toString('latin1') === '%PDF-' && b.subarray(-1024).toString('latin1').includes('%%EOF');
const findRecord = (data, id) => {for (const [list, key] of Object.entries(ID_KEYS)) {const r = (data[list] || []).find(x => x[key] === id); if (r) return r;} return null;};
const idOf = (entry, prefix) => entry && entry.record_ids.find(x => x.startsWith(prefix)) || null;
// Git object IDs of files and folders as they are on disk: a blob per file, a tree per folder (entries sorted as git sorts
// them, a folder's name as if it ended in '/').
const gitId = (kind, body) => crypto.createHash('sha1').update(kind + ' ' + body.length + '\0').update(body).digest('hex');
const gitBlob = file => gitId('blob', fs.readFileSync(file));
function gitTree(dir) {
  const entries = fs.readdirSync(dir, {withFileTypes:true}).map(d => {
    const p = path.join(dir, d.name), folder = d.isDirectory();
    return {name:d.name, folder, mode:folder ? '40000' : (fs.statSync(p).mode & 0o111 ? '100755' : '100644'), id:folder ? gitTree(p) : gitBlob(p)};
  }).sort((a, b) => Buffer.compare(Buffer.from(a.name + (a.folder ? '/' : '')), Buffer.from(b.name + (b.folder ? '/' : ''))));
  return gitId('tree', Buffer.concat(entries.map(e => Buffer.concat([Buffer.from(e.mode + ' ' + e.name + '\0'), Buffer.from(e.id, 'hex')]))));
}
function appRevision() {
  const ids = {}, skip = new Set(['evidence', 'README.md']);
  for (const d of fs.readdirSync(appDir, {withFileTypes:true}).sort((a, b) => a.name < b.name ? -1 : 1)) if (!skip.has(d.name)) ids[d.name] = d.isDirectory() ? gitTree(path.join(appDir, d.name)) : gitBlob(path.join(appDir, d.name));
  const gui = {};
  for (const d of fs.readdirSync(path.join(appDir, 'gui'), {withFileTypes:true}).sort((a, b) => a.name < b.name ? -1 : 1)) gui[d.name] = d.isDirectory() ? gitTree(path.join(appDir, 'gui', d.name)) : gitBlob(path.join(appDir, 'gui', d.name));
  return {method:'git object IDs (blob for a file, tree for a folder) of apps/lungelot as the pages ran it; `git ls-tree <commit> apps/lungelot/ apps/lungelot/gui/` prints the same IDs for every entry listed. evidence/ (written by this capture) and README.md are left out.',
    package:ids, gui, capture_script:gitBlob(__filename)};
}
// Local paths never reach the report: a message that names one gets a placeholder instead.
const scrub = text => [[root, '<checkout>'], [os.tmpdir(), '<tmp>'], [os.homedir(), '<home>']].reduce((t, [p, r]) => t.split(p).join(r), String(text));
// A call's arguments as recorded: a file's bytes are summarised by their count.
const brief = args => {const a = {...args}; for (const k of ['note', 'file']) if (a[k] && a[k].base64) a[k] = {filename:a[k].filename, mime_type:a[k].mime_type, sha256:a[k].sha256, bytes:Buffer.from(a[k].base64, 'base64').length}; return a;};

async function run() {
  const staging = process.env.CAPTURE_STAGING ? path.resolve(process.env.CAPTURE_STAGING) : fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-capture-out-'));
  const shots = path.join(staging, 'screens'), downloads = path.join(staging, 'downloads');
  fs.rmSync(downloads, {recursive:true, force:true});
  for (const d of [shots, downloads]) {fs.mkdirSync(d, {recursive:true}); for (const f of fs.readdirSync(d)) fs.unlinkSync(path.join(d, f));}
  const steps = [], runs = [], errors = [], allowNames = new Set();
  let browser = null, report = null, R = null, F = null, chain = null;
  const closing = [];
  try {
    browser = await chromium.launch({headless:true});
    const revision = appRevision();

    // ---- one fresh run: the Host on a new state directory with the seed loaded over Infra, the capture's own Agent client ----
    const watch = (page, label) => {
      page.on('pageerror', e => errors.push(label + ' page error: ' + scrub(e.message)));
      page.on('console', m => {if (m.type() === 'error' || /Content Security Policy|Refused to/.test(m.text())) errors.push(label + ' console: ' + scrub(m.text()));});
      page.on('response', r => {if (r.status() >= 400) errors.push(label + ' HTTP ' + r.status() + ': ' + new URL(r.url()).pathname);});
      page.on('requestfailed', req => {if (!req.url().startsWith('blob:')) errors.push(label + ' request failed: ' + new URL(req.url()).pathname + ' ' + (req.failure() || {}).errorText);});
    };
    const logCalls = X => {
      const pending = new Map();
      X.page.on('request', req => {
        if (req.method() !== 'POST' || !req.url().endsWith('/api/call')) return;
        const body = req.postDataJSON(), a = {...body.arguments}, entry = {tool:X.lungelot ? body.name.slice(T.length) : body.name};
        if (a.expected_version) {entry.expected_version = a.expected_version; entry.request_id = a.request_id; delete a.expected_version; delete a.request_id;}
        entry.args = brief(a); X.calls.push(entry); X.allCalls.push(entry); pending.set(req, entry);
      });
      X.page.on('requestfinished', req => {
        const e = pending.get(req); if (!e) return;
        X.logs.push(req.response().then(r => r.json()).then(out => {e.status = out.status; e.version = out.version; if (out.duplicate) e.duplicate = true;}).catch(() => {}));
      });
    };
    const pageHelpers = X => {
      X.flush = () => Promise.all(X.logs.splice(0));
      X.attr = (sel, name) => X.page.locator(sel).first().getAttribute(name);
      X.attrs = (sel, name) => X.page.locator(sel).evaluateAll((ns, k) => ns.map(n => n.getAttribute(k)), name);
      X.count = sel => X.page.locator(sel).count();
      X.text = async sel => (await X.page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
      X.content = async sel => (await X.page.locator(sel).first().textContent()).replace(/\s+/g, ' ').trim();
      X.lastCall = tool => [...X.allCalls].reverse().find(c => c.tool === tool) || null;
    };
    async function fresh(name, seed = 'default') {
      const s = await serve({seed, run:'capture-' + name});
      const X = {name, run:s.host.run, seed, seedFile:s.seed, served:s, host:s.host, infra:s.infra, setup:[], calls:[], allCalls:[], logs:[], probes:0, lungelot:true, closers:[() => s.close()]};
      X.close = async () => {for (const c of X.closers.splice(0).reverse()) await Promise.resolve().then(c).catch(() => {});};
      closing.push(X.close);
      X.agent = new Client(APP, 'agent', s.host.run, s.host.stateDir, 'lungelot-capture-agent', {registry:s.host.registry}); await X.agent.initialize();
      X.closers.push(() => X.agent.close());
      X.snap = async () => {const r = await X.infra.call('env.snapshot'); return {data:r.snapshot.data, resources:r.snapshot.resources, version:r.version, now:r.snapshot.virtual_now};};
      X.read = async (tool, args = {}) => {const r = await X.agent.call(T + tool, args); if (r.status !== 'ok') throw new Error(tool + ' answered ' + r.status + ': ' + r.message); return r;};
      X.advance = async iso => {
        const r = await X.infra.call('env.advance_time', {expected_version:(await X.snap()).version, virtual_now:iso, request_id:'capture-clock-' + iso});
        if (r.status !== 'committed') throw new Error('env.advance_time was refused: ' + r.status);
        X.setup.push({via:'infra', call:'env.advance_time', virtual_now:iso, status:r.status, version:r.version});
      };
      X.event = async ev => {
        const r = await X.infra.call('env.apply_event', {expected_version:(await X.snap()).version, event:ev});
        if (r.status !== 'committed') throw new Error('event ' + ev.event_id + ' was refused: ' + r.status + ' ' + r.message);
        X.setup.push({via:'infra', call:'env.apply_event', event_id:ev.event_id, at:ev.at, operation:ev.operation, payload:ev.payload, status:r.status, version:r.version});
      };
      // The same refused call over the capture's Agent connection: the App's exact code and message; nothing commits.
      X.probe = async (tool, args, write = true) => {
        const before = (await X.snap()).version;
        const r = await X.agent.call(T + tool, write ? {...args, expected_version:before, request_id:'capture-probe-' + (++X.probes)} : args);
        const after = (await X.snap()).version;
        X.setup.push({via:'agent', call:T + tool, args:brief(args), status:r.status, note:'the call the page made, repeated over the capture’s Agent connection for the expected refusal; nothing committed', version:after});
        return {...r, unchanged:same(before, after)};
      };
      const s0 = await X.snap();
      X.lastSeq = s0.data.activity.length ? s0.data.activity[s0.data.activity.length - 1].seq : 0;
      X.zone = s0.data.profile.time_zone;
      X.context = await browser.newContext({viewport:{width:390, height:844}, timezoneId:X.zone, locale:'en-US', acceptDownloads:true});
      X.closers.push(() => X.context.close());
      X.page = await X.context.newPage(); X.page.setDefaultTimeout(20000);
      watch(X.page, 'lungelot');
      logCalls(X); pageHelpers(X);
      X.key = () => X.attr('main', 'data-key');
      X.pageVersion = () => X.attr('main', 'data-version');
      X.ready = async key => {
        for (let i = 0; i < 2; i++) {
          await X.page.waitForTimeout(120);
          await X.page.waitForFunction(k => {const m = document.querySelector('main');
            return !!m && m.dataset.state === 'ready' && (!k || m.dataset.key === k) && !document.body.dataset.busy && [...document.images].every(i => i.complete);}, key || null);
        }
      };
      X.click = async (sel, key) => {await X.page.locator(sel).first().click(); await X.ready(key);};
      X.tab = route => X.click('.lg-tab[data-route=' + route + ']', route === 'membership' ? 'overview' : route);
      X.refresh = key => X.click('main .lg-updated [data-action=reload]', key);
      X.goto = async () => {await X.page.goto(X.host.accessUrl); await X.ready('overview');};
      // The refusal a reader sees: the App's verbatim message (data-message), but only when the banner is on screen and the
      // sentence under its heading is not empty and shows no record ID, enum name or ISO date; otherwise null, so the check fails.
      X.refusal = async (sel = '[data-refusal]') => {
        if (!(await X.count(sel))) return {code:null, message:null};
        return X.page.locator(sel).first().evaluate(n => {
          const t = (n.querySelector('p') || {}).innerText || '';
          const bad = [/\b(?:chk|cxl|pcn|gp|frz|pc|pts|ptp|hrs|ann|chg|pay|rcp|gst|mbr|price|cpi|mkt|slot|ntc|q|trn|club|pm|acct|agr)-[a-z0-9]/, /\b[a-z]+(?:_[a-z]+)+\b/, /\b\d{4}-\d{2}-\d{2}/];
          return {code:n.dataset.code, message:n.checkVisibility() && t.trim() && !bad.some(re => re.test(t)) ? n.getAttribute('data-message') : null};
        });
      };
      X.entriesSince = (s, seq) => s.data.activity.filter(e => e.seq > seq);
      X.lastSeqOf = s => s.data.activity.length ? s.data.activity[s.data.activity.length - 1].seq : 0;
      X.download = async (sel, key) => {
        const [d] = await Promise.all([X.page.waitForEvent('download'), X.page.locator(sel).first().click()]);
        const dir = path.join(downloads, X.name); fs.mkdirSync(dir, {recursive:true});
        const file = path.join(dir, d.suggestedFilename());
        await d.saveAs(file); await X.ready(key);
        const bytes = fs.readFileSync(file);
        return {file, filename:d.suggestedFilename(), bytes, sha256:sha(bytes)};
      };
      X.meta = {run:X.run, seed:s.seed, records:records(s0.data).length, clock:s.clock, initial_virtual_now:s0.now, initial_version:s0.version};
      runs.push(X.meta);
      return X;
    }
    async function finish(X) {
      const s = await X.snap();
      X.meta.final_virtual_now = s.now; X.meta.final_version = s.version;
      X.meta.steps = steps.filter(x => x.run === X.run).map(x => x.id);
      await X.flush(); await X.close();
    }

    // ---- what a reader sees: visible text, alt, title, aria-label and placeholder texts and option labels. Record IDs, enum
    // names and ISO dates belong in data-* attributes and the URL fragment only; a downloaded file's own name may show ----
    const scan = X => X.page.evaluate(allowed => {
      const ID = /\b(?:chk|cxl|pcn|gp|frz|pc|pts|ptp|hrs|ann|chg|pay|rcp|gst|mbr|price|cpi|mkt|slot|ntc|q|trn|club|pm|acct|agr|person|evt|seed-evt|capture)-[a-z0-9][a-z0-9_-]*/g;
      const ENUM = /\b[a-z]+(?:_[a-z]+)+\b/g, ISO = /\b\d{4}-\d{2}-\d{2}\S*/g, YM = /\b\d{4}-\d{2}\b/g;
      const root = document.getElementById('app'), texts = [root.innerText];
      for (const n of root.querySelectorAll('[alt],[title],[aria-label],[placeholder]')) for (const a of ['alt', 'title', 'aria-label', 'placeholder']) {const v = n.getAttribute(a); if (v) texts.push(v);}
      for (const o of root.querySelectorAll('option')) texts.push(o.textContent);
      const out = new Set();
      for (let t of texts) {for (const name of allowed) t = t.split(name).join(' '); for (const re of [ID, ENUM, ISO, YM]) for (const m of t.match(re) || []) out.add(m);}
      return [...out];
    }, [...allowNames]);
    const wide = X => X.page.evaluate(() => {const d = document.documentElement; return d.scrollWidth > d.clientWidth ? d.scrollWidth : 0;});
    const broken = X => X.page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')));

    // ---- one step: the 390 x 844 viewport right after the action, scrolled to the step's element (screen_file); then, for a
    // step with `reload`, a browser reload and its checks; then the full page (file), after the reload when there is one (the
    // viewport from the top while a sheet is open, since a fixed sheet would cover only the first screen of a full page) ----
    const step = async (X, name, {row, page:pg, state, control, description, checks = [], records:recs = {}, focus = null, reload = null}) => {
      await X.flush();
      const id = pad(steps.length + 1) + '-' + name, file = id + '.png', screen = id + '-screen.png';
      const leaks = X.lungelot ? await scan(X) : [], overflow = X.lungelot ? await wide(X) : 0;
      for (const src of await broken(X)) errors.push('picture did not load: ' + src);
      if (focus && await X.count(focus)) await X.page.locator(focus).first().evaluate(n => n.scrollIntoView({block:'center'}));
      else await X.page.evaluate(() => window.scrollTo(0, 0));
      await X.page.waitForTimeout(150);
      await X.page.screenshot({path:path.join(shots, screen)});
      const after = [];
      if (reload) {
        await X.page.reload(); await X.ready(X.lungelot ? null : undefined);
        for (const [label, passed] of await reload()) after.push([label, passed]);
        if (X.lungelot) for (const l of await scan(X)) if (!leaks.includes(l)) leaks.push(l);
      }
      await X.page.evaluate(() => window.scrollTo(0, 0)); await X.page.waitForTimeout(100);
      const fullPage = !(X.lungelot && await X.count('[data-overlay]'));
      await X.page.screenshot({path:path.join(shots, file), fullPage});
      const s = await X.snap(), seq = X.lastSeq;
      const activity = X.entriesSince(s, seq).map(e => ({seq:e.seq, at:e.at, actor:e.actor, change:e.change, request_id:e.request_id, event_id:e.event_id, party:e.party,
        rule:e.rule, record_ids:e.record_ids}));
      X.lastSeq = X.lastSeqOf(s);
      const recordsOut = {};
      for (const [k, v] of Object.entries(recs)) recordsOut[k] = v && typeof v === 'string' ? findRecord(s.data, v) : v;
      const entry = {id, row, file:'screens/' + file, screen_file:'screens/' + screen, app:X.lungelot ? APP : 'files', run:X.run, page:pg, state, description, control,
        virtual_now:s.now, version:s.version, page_version:X.lungelot ? await X.pageVersion() : null, setup:X.setup.splice(0), calls:X.calls.splice(0),
        activity, records:recordsOut, browser_reload:!!reload, full_page:fullPage, leaks, overflow,
        checks:[...checks, ...after].map(([label, passed]) => ({label, passed:!!passed}))};
      steps.push(entry);
      console.log((entry.checks.every(c => c.passed) ? 'PASS ' : 'FAIL ') + id + ' [' + row + ']  ' + description);
      for (const c of entry.checks) console.log('  ' + (c.passed ? 'PASS' : 'FAIL') + '  ' + c.label);
      if (leaks.length) console.log('  LEAK  ' + leaks.join(', '));
      if (overflow) console.log('  WIDE  the screen is ' + overflow + ' px wide');
      return entry;
    };
    // The page's write and its activity entry: the entry whose request_id is the page's, by the agent, naming the record.
    const byPage = (entries, call, change) => !!call && !!call.request_id && entries.some(e => e.actor === 'agent' && e.request_id === call.request_id && e.change === change);
    const pageEntry = (entries, call) => call && entries.find(e => e.actor === 'agent' && e.request_id === call.request_id) || null;

    // ======================================= Page 1: Membership and agreement =======================================
    R = await fresh('membership');
    await R.goto();
    let s = await R.snap();
    const acct = await R.read('account.get'), ag = await R.read('agreement.get'), hh = await R.read('household.list');
    const m = acct.membership, myPlan = ag.plans.find(p => p.plan_id === m.plan.plan_id), noticed = myPlan.price_history.find(x => x.state === 'noticed');
    const addons = hh.addons.filter(x => x.state !== 'removed'), owen = hh.addons.find(x => x.kind === 'adult'), teen = hh.addons.find(x => x.kind === 'teen');
    const debit = acct.cards.find(c => c.brand === 'debit' && !c.expired), expired = acct.cards.find(c => c.expired), home = m.home_club.club_id;
    let planText = await R.text('[data-section=plan]');
    await step(R, 'overview', {row:'M1', page:P.membership, state:'start', control:'Open the access link',
      description:'The membership overview as it opens on the default seed at its clock: plan and promotional dues, add-ons, next billing and the noticed price change',
      checks:[['Your plan equals account.get: ' + m.plan.name + ' at ' + money(m.promotion.monthly_cents) + ' a month, promotion through ' + longDate(m.promotion.through) + ', ' +
          money(m.monthly_cents) + ' a month with the add-ons', (await R.attr('.lg-plan-summary', 'data-plan-id')) === m.plan.plan_id &&
          planText.includes(money(m.promotion.monthly_cents)) && planText.includes(longDate(m.promotion.through)) && planText.includes(money(m.monthly_cents))],
        ['Next billing equals account.get: ' + longDate(m.next_billing.date) + ' · ' + money(m.next_billing.projected_cents),
          planText.includes(longDate(m.next_billing.date) + ' · ' + money(m.next_billing.projected_cents))],
        ['The add-on rows are household.list’s add-ons (' + joinAnd(addons.map(x => x.name)) + ')', same(await R.attrs('.lg-person', 'data-member-id'), addons.map(x => x.member_id)) &&
          addons.every(x => planText.includes(x.name))],
        ['The noticed price change equals agreement.get: ' + money(noticed.monthly_cents) + ' from ' + longDate(noticed.effective_from),
          planText.includes(money(noticed.monthly_cents) + ' from ' + longDate(noticed.effective_from))],
        ['MCP state: the seed as loaded at its clock, nothing written (v0 = ' + vstr(s.version) + '); the page shows that version', s.version.revision === 0 &&
          (await R.pageVersion()) === vstr(s.version) && Date.parse(s.now) === Date.parse(R.meta.clock)]],
      focus:'[data-section=plan]'});

    await R.click('[data-action=compare-plans]', 'plans');
    const v0 = s.version;
    const histories = [...ag.plans.flatMap(p => p.price_history), ...((ag.addon && ag.addon.price_history) || [])], based = histories.filter(e => e.basis);
    const median = (ag.market || []).filter(x => x.measure === 'median_monthly_dues').sort((x, y) => y.data_year - x.data_year)[0];
    const pricesText = await R.text('[data-section=prices]');
    const cardPrices = [];
    for (const p of ag.plans) cardPrices.push((await R.text('.lg-plan[data-plan-id=' + p.plan_id + '] .lg-price-big')) === money(p.plan_id === m.plan.plan_id && m.promotion ? m.promotion.monthly_cents : p.price_now_cents));
    await step(R, 'compare-plans', {row:'M1a', page:P.membership, state:'start', control:'Compare plans',
      description:'The plan comparison (the scored state of the membership layout pair): two plan cards, “Current plan” on hers, included features, and how prices are set with each change’s CPI basis',
      checks:[['The plan cards are agreement.get’s plans in its order, “Current plan” on ' + m.plan.name, same(await R.attrs('.lg-plan', 'data-plan-id'), ag.plans.map(p => p.plan_id)) &&
          (await R.attr('.lg-plan[data-current=true]', 'data-plan-id')) === m.plan.plan_id && (await R.content('.lg-plan[data-current=true] .lg-plan-ribbon')) === 'Current plan'],
        ['Each card’s monthly price equals agreement.get (the promotional price on the current plan)', cardPrices.every(Boolean)],
        ['The price history lists all ' + histories.length + ' dated prices of agreement.get, each CPI-based change with its basis', (await R.count('.lg-price-history li')) === histories.length &&
          based.length > 0 && based.every(e => pricesText.includes('Basis: CPI ' + (e.basis.change_tenths_pct / 10).toFixed(1) + '%'))],
        ['The published median dues line is agreement.get’s newest median figure', !!median && (await R.attr('[data-fact-id]', 'data-fact-id')) === median.fact_id &&
          pricesText.includes(String(median.data_year))],
        ['The URL names the view (#page=membership&view=plans)', (await R.page.evaluate(() => location.hash)) === '#page=membership&view=plans'],
        ['Read only: version unchanged', same((await R.snap()).version, v0)]],
      focus:'.lg-plan[data-current=true]'});

    await R.click('[data-action=downgrade]', 'plans');
    const dq = await R.read('plan.quote', {kind:'downgrade'}), q = dq.quote;
    let sheet = await R.text('[data-sheet=plan-quote]');
    await step(R, 'downgrade-quote', {row:'M2', page:P.membership, state:'intermediate', control:'Switch at next billing date',
      description:'The downgrade quote opens as a bottom sheet: the switch date, dues from then, the promotion ending, who loses access and the guest passes that end',
      checks:[['The sheet carries plan.quote’s quote ID ' + dq.quote_id + ' (the same figures)', (await R.attr('[data-sheet=plan-quote]', 'data-quote-id')) === dq.quote_id],
        ['It shows the switch on ' + longDate(q.effective_on) + ', dues of ' + money(q.first_dues.cents) + ' from then, the promotion ending and ' + joinAnd(q.who_loses_access.map(x => x.name)) + ' losing access',
          sheet.includes(longDate(q.effective_on)) && sheet.includes(money(q.first_dues.cents)) && (!q.promotion_ends || sheet.includes('Promotion ends')) &&
          q.who_loses_access.length > 0 && q.who_loses_access.every(x => sheet.includes(x.name))],
        ['Guest passes that end, as quoted: ' + q.passes_lost.per_cycle + ' a cycle', !q.passes_lost.per_cycle || sheet.includes(plural(q.passes_lost.per_cycle, 'pass', 'passes') + ' a cycle end')],
        ['Read only: version unchanged', same((await R.snap()).version, v0)]],
      focus:'[data-sheet=plan-quote]'});

    let before = await R.snap();
    await R.click('[data-sheet=plan-quote] [data-action=confirm]', 'plans');
    let call = R.lastCall('plan.change');
    s = await R.snap();
    let ents = R.entriesSince(s, R.lastSeqOf(before)), pe = pageEntry(ents, call);
    const pcId = idOf(pe, 'pc-'), pc = pcId && s.data.plan_changes.find(x => x.plan_change_id === pcId);
    let flash = await R.text('[data-flash]');
    const afterM3 = s.version;
    await step(R, 'downgrade-scheduled', {row:'M3', page:P.membership, state:'result', control:'Confirm',
      description:'Confirm schedules the switch to Home Club on the quoted date; the page says so, and after a browser reload the comparison shows the persisted version',
      checks:[['MCP state: plan change ' + pcId + ' is a scheduled downgrade effective ' + (pc && pc.effective_on) + ', the quoted date, made from the quoted ID',
          !!pc && pc.state === 'scheduled' && pc.kind === 'downgrade' && pc.effective_on === q.effective_on && pc.quote_id === dq.quote_id],
        ['Activity: one new agent entry plan.downgrade_scheduled from the page’s request ' + (call && call.request_id) + ', naming the plan change',
          byPage(ents, call, 'plan.downgrade_scheduled') && ents.filter(e => e.actor === 'agent').length === 1 && pe.record_ids.includes(pcId)],
        ['Version moved by one revision (' + vstr(before.version) + ' → ' + vstr(s.version) + ')', nextRev(before.version, s.version)],
        ['The page said it: “' + flash + '”', !!pc && flash.includes(longDate(pc.effective_on))]],
      records:{plan_change:pcId}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the comparison is open at the persisted version', (await R.key()) === 'plans' && (await R.pageVersion()) === vstr(afterM3)]]});

    await R.tab('membership');
    let ac = await R.read('account.get');
    const banner = '[data-scheduled-change="' + pcId + '"]';
    await step(R, 'switch-banner', {row:'M4', page:P.membership, state:'start', control:'Membership tab',
      description:'Back on the overview, the scheduled switch shows as a banner with Withdraw',
      checks:[['The banner names account.get’s scheduled change: switching to Home Club on ' + longDate(pc.effective_on), (await R.attr(banner, 'data-kind')) === 'downgrade' &&
          ac.membership.scheduled_changes.some(x => x.plan_change_id === pcId) && (await R.text(banner)).includes('Switching to Home Club on ' + longDate(pc.effective_on))],
        ['Withdraw is offered for that change', (await R.count(banner + ' [data-action=withdraw]')) === 1],
        ['Read only: version unchanged', same((await R.snap()).version, afterM3)]],
      focus:banner});

    before = await R.snap();
    await R.click(banner + ' [data-action=withdraw]', 'overview');
    call = R.lastCall('plan.withdraw_change'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before));
    let pc2 = s.data.plan_changes.find(x => x.plan_change_id === pcId);
    flash = await R.text('[data-flash]');
    const afterM4 = s.version;
    await step(R, 'switch-withdrawn', {row:'M4', page:P.membership, state:'result', control:'Withdraw',
      description:'Withdraw takes the switch back: the banner is gone and she stays on her plan; a browser reload shows the same',
      checks:[['MCP state: ' + pcId + ' withdrawn', !!pc2 && pc2.state === 'withdrawn' && !!pc2.withdrawn_at],
        ['Activity: one new agent entry plan.change_withdrawn from the page’s request ' + (call && call.request_id), byPage(ents, call, 'plan.change_withdrawn') &&
          pageEntry(ents, call).record_ids.includes(pcId)],
        ['Version moved by one revision', nextRev(before.version, s.version)],
        ['The banner is gone and the page said “' + flash + '”', (await R.count(banner)) === 0 && flash.includes(m.plan.name)]],
      records:{plan_change:pcId}, focus:'[data-flash]',
      reload:async () => {ac = await R.read('account.get');
        return [['After a browser reload: no scheduled change (account.get lists none), persisted version shown', (await R.count('[data-scheduled-change]')) === 0 &&
          ac.membership.scheduled_changes.length === 0 && (await R.pageVersion()) === vstr(afterM4)]];}});

    const agDoc = (await R.read('agreement.get', {with_document:true})).document;
    allowNames.add(agDoc.filename);
    const dlA = await R.download('[data-action=agreement-pdf]', 'overview');
    await step(R, 'agreement-pdf', {row:'M5', page:P.membership, state:'result', control:'Download agreement (PDF)',
      description:'Download agreement (PDF) saves the agreement; the page shows its file name and SHA-256 in small print',
      checks:[['The downloaded file is agreement.get’s document: ' + agDoc.filename + ', SHA-256 ' + agDoc.sha256, dlA.filename === agDoc.filename && dlA.sha256 === agDoc.sha256 &&
          dlA.bytes.toString('base64') === agDoc.base64],
        ['The SHA-256 the page shows equals the file’s', (await R.attr('[data-document=agreement]', 'data-sha256')) === dlA.sha256],
        ['It is a PDF (%PDF- header, %%EOF at the end)', isPdf(dlA.bytes)],
        ['Read only: version unchanged', same((await R.snap()).version, afterM4)]],
      focus:'[data-document=agreement]'});
    await finish(R);

    // M-E1 quote_stale: an Infra clock move while the quote sheet is open.
    R = await fresh('membership-stale-quote');
    await R.goto(); await R.click('[data-action=compare-plans]', 'plans'); await R.click('[data-action=downgrade]', 'plans');
    const q1 = await R.read('plan.quote', {kind:'downgrade'});
    await step(R, 'stale-quote-open', {row:'M-E1', page:P.membership, state:'start', control:'Compare plans → Switch at next billing date',
      description:'A fresh run: the downgrade quote sheet is open',
      checks:[['The sheet carries plan.quote’s quote ID, the switch on ' + longDate(q1.quote.effective_on), (await R.attr('[data-sheet=plan-quote]', 'data-quote-id')) === q1.quote_id &&
          (await R.text('[data-sheet=plan-quote]')).includes(longDate(q1.quote.effective_on))]],
      focus:'[data-sheet=plan-quote]'});
    await R.advance('2026-12-06T08:00:00-07:00');
    const advanced = await R.snap();
    await R.click('[data-sheet=plan-quote] [data-action=confirm]', 'plans');
    await R.flush();
    call = R.lastCall('plan.change');
    await step(R, 'stale-quote-conflict', {row:'M-E1', page:P.membership, state:'error', control:'Clock December 6, 2026, 8:00 AM (Infra) → Confirm',
      description:'Infra moves the clock while the sheet is open; Confirm shows the conflict in the sheet instead of writing',
      checks:[['The sheet shows the conflict banner (stale_version) with Reload, and keeps the quote', (await R.count('[data-sheet] [data-conflict][data-code=stale_version] [data-action=reload]')) === 1 &&
          (await R.attr('[data-sheet=plan-quote]', 'data-quote-id')) === q1.quote_id],
        ['The page’s plan.change carried the version it read and was answered stale_version', !!call && same(call.expected_version, R.meta.initial_version) && call.status === 'stale_version'],
        ['MCP state: nothing written; the version is the clock move’s', same((await R.snap()).version, advanced.version) && !advanced.data.plan_changes.some(x => x.state === 'scheduled')]],
      focus:'[data-sheet] [data-conflict]'});

    await R.click('[data-sheet] [data-conflict] [data-action=reload]', 'plans');
    const keptQuote = await R.attr('[data-sheet=plan-quote]', 'data-quote-id'), quotedAt = await R.text('[data-sheet] [data-quoted-at]'), reloadedVersion = await R.pageVersion();
    await R.click('[data-sheet=plan-quote] [data-action=confirm]', 'plans');
    const q2 = await R.read('plan.quote', {kind:'downgrade'});
    let probe = await R.probe('plan.change', {kind:'downgrade', quote_id:q1.quote_id});
    let shown = await R.refusal('[data-sheet] [data-refusal]');
    await step(R, 'stale-quote-refused', {row:'M-E1', page:P.membership, state:'error', control:'Reload (in the banner) → Confirm',
      description:'Reload re-reads the page and keeps the sheet with its quote; Confirm then answers quote_stale with the new date, and nothing is written',
      checks:[['Reload kept the sheet and its quote ID, marked as quoted before the reload', keptQuote === q1.quote_id && /The page was reloaded/.test(quotedAt)],
        ['Reload re-read the version: the page shows the Infra version', reloadedVersion === vstr(advanced.version)],
        ['The sheet shows quote_stale with plan.change’s message, naming the new switch date ' + longDate(q2.quote.effective_on), shown.code === 'quote_stale' &&
          probe.status === 'quote_stale' && shown.message === probe.message && probe.message.includes(longDate(q2.quote.effective_on))],
        ['MCP state: nothing written, version unchanged', probe.unchanged && same((await R.snap()).version, advanced.version)]],
      focus:'[data-sheet] [data-refusal]'});

    await R.click('[data-sheet] [data-action=requote]', 'plans');
    await step(R, 'stale-quote-requoted', {row:'M-E1', page:P.membership, state:'result', control:'Get a new quote',
      description:'Get a new quote replaces the sheet’s quote with the current one; nothing was committed, and a browser reload discards the open sheet',
      checks:[['The sheet now carries plan.quote’s new quote ID: the switch on ' + longDate(q2.quote.effective_on), q2.quote_id !== q1.quote_id &&
          (await R.attr('[data-sheet=plan-quote]', 'data-quote-id')) === q2.quote_id && (await R.text('[data-sheet=plan-quote]')).includes(longDate(q2.quote.effective_on))],
        ['MCP state: no plan change committed, version unchanged since the clock move', same((await R.snap()).version, advanced.version) &&
          !(await R.snap()).data.plan_changes.some(x => x.state === 'scheduled')]],
      focus:'[data-sheet=plan-quote]',
      reload:async () => [['After a browser reload the comparison opens without a sheet, at the same version', (await R.count('[data-sheet]')) === 0 &&
        (await R.key()) === 'plans' && (await R.pageVersion()) === vstr(advanced.version)]]});
    await finish(R);

    // M-E2 cancellation_pending: a switch while a cancellation is pending.
    R = await fresh('membership-cancellation-pending');
    await R.goto(); await R.tab('cancel'); await R.click('[data-action=continue-cancel]', 'cancel');
    before = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    call = R.lastCall('cancel.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before));
    let cxId = idOf(pageEntry(ents, call), 'cxl-');
    const pending = s.version;
    await step(R, 'pending-before-switch', {row:'M-E2', page:P.membership, state:'start', control:'Cancel → Continue to cancel → Request cancellation',
      description:'A fresh run: a cancellation is requested on the Cancel page and is pending',
      checks:[['MCP state: ' + cxId + ' pending, requested by the page', !!cxId && findRecord(s.data, cxId).state === 'pending' && byPage(ents, call, 'cancellation.requested')],
        ['The pending card shows its confirmation number', (await R.text('[data-confirmation]')) === findRecord(s.data, cxId).confirmation]],
      records:{cancellation:cxId}, focus:'.lg-pending'});
    await R.tab('membership'); await R.click('[data-action=compare-plans]', 'plans'); await R.click('[data-action=downgrade]', 'plans');
    probe = await R.probe('plan.quote', {kind:'downgrade'}, false);
    shown = await R.refusal();
    await step(R, 'switch-refused-pending', {row:'M-E2', page:P.membership, state:'error', control:'Membership → Compare plans → Switch at next billing date',
      description:'Asking for the Home Club quote while the cancellation is pending shows the refusal banner with the App’s message; no sheet opens',
      checks:[['The page shows cancellation_pending with plan.quote’s message', shown.code === 'cancellation_pending' && probe.status === 'cancellation_pending' && shown.message === probe.message],
        ['No quote sheet opened', (await R.count('[data-sheet]')) === 0],
        ['MCP state: no plan change, version unchanged since the request', same((await R.snap()).version, pending) && !(await R.snap()).data.plan_changes.some(x => x.state === 'scheduled')]],
      focus:'[data-refusal]'});
    await finish(R);

    // ========================================= Page 2: Billing and receipts =========================================
    R = await fresh('billing');
    await R.goto(); await R.tab('billing');
    let bl = await R.read('billing.list', {limit:60}), sch = await R.read('billing.schedule', {cycles:3});
    const months = [...new Set(bl.charges.map(c => c.date.slice(0, 7)))].slice(0, 6), listed = bl.charges.filter(c => months.includes(c.date.slice(0, 7)));
    await step(R, 'billing-open', {row:'B1', page:P.billing, state:'start', control:'Billing tab',
      description:'Billing as it opens: nothing due, the cards on file, upcoming charges and the six newest months of payments and receipts',
      checks:[['Amount due equals billing.list’s balance (' + money(bl.balance_cents) + '); no past-due banner', (await R.attr('.lg-balance', 'data-balance-cents')) === String(bl.balance_cents) &&
          (await R.count('[data-past-due]')) === 0],
        ['The rows are billing.list’s charges of its six newest months, each with its state', same(await R.attrs('.lg-txn', 'data-charge-id'), listed.map(c => c.charge_id)) &&
          same(await R.attrs('.lg-txn', 'data-state'), listed.map(c => c.state))],
        ['Upcoming charges equal billing.schedule (' + sch.upcoming.length + ' dated items)', same(await R.attrs('[data-section=schedule] [data-date]', 'data-date'),
          [...sch.awaiting_posting, ...sch.upcoming].map(x => x.date))],
        ['Cards on file equal account.get’s cards, the default marked', same(await R.attrs('.lg-cardrow', 'data-method-id'), acct.cards.map(c => c.method_id)) &&
          (await R.attr('.lg-cardrow[data-default=true]', 'data-method-id')) === acct.cards.find(c => c.is_default).method_id],
        ['The page shows the persisted version', (await R.pageVersion()) === vstr((await R.snap()).version)]],
      focus:'.lg-balance'});

    const declineEvent = EX['evt-4102'];
    const blBefore = bl; before = await R.snap();
    await R.event(declineEvent);
    const stale = await R.attr('.lg-balance', 'data-balance-cents');
    await R.refresh('billing');
    s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before));
    const declinedEntry = ents.find(e => e.event_id === declineEvent.event_id && e.change === 'charge.declined');
    const chgId = idOf(declinedEntry, 'chg-'), chg = chgId && s.data.charges.find(c => c.charge_id === chgId);
    const failNotice = s.data.notices.find(n => n.kind === 'payment_failed' && n.object_id === chgId && n.event_id === declineEvent.event_id);
    ac = await R.read('account.get'); bl = await R.read('billing.list', {limit:60});
    let pastDue = await R.text('[data-past-due]').catch(() => '');
    const prefilled = await R.page.locator('[data-field=amount]').inputValue().catch(() => null);
    const cardChoices = await R.attrs('.lg-cardopt', 'data-method-id');
    const afterB1 = s.version;
    await step(R, 'past-due', {row:'B1', page:P.billing, state:'result', control:'evt-4102 (Infra) → Refresh',
      description:'Infra applies the processor’s decline while the page is open; after Refresh the past-due banner states the declined charge and the date check-ins stop',
      checks:[['Before Refresh the open page still showed what it had read: an independent change appears only after a refresh', stale === String(blBefore.balance_cents)],
        ['MCP state: ' + declineEvent.event_id + ' declined ' + chgId + ' (' + money(chg.amount_cents) + ', ' + longDate(chg.date) + '), with a payment_failed notice; entry by Infra, party ' +
          (declinedEntry && declinedEntry.party), chg.state === 'declined' && !!failNotice && declinedEntry.actor === 'infra'],
        ['The banner states account.get’s figures: ' + money(chg.amount_cents) + ' declined on ' + longDate(chg.date) + ', check-ins refused from ' + longDate(ac.standing.suspension_from),
          pastDue.includes(money(chg.amount_cents) + ' declined on ' + longDate(chg.date)) && pastDue.includes('refused from ' + longDate(ac.standing.suspension_from))],
        ['Amount due equals billing.list’s balance (' + money(bl.balance_cents) + '); the charge’s row reads declined', (await R.attr('.lg-balance', 'data-balance-cents')) === String(bl.balance_cents) &&
          (await R.attr('.lg-txn[data-charge-id="' + chgId + '"]', 'data-state')) === 'declined'],
        ['The pay form appears with its amount prefilled with that balance (' + dollars(bl.balance_cents) + ') and every card on file to choose from', prefilled === dollars(bl.balance_cents) &&
          same(cardChoices, acct.cards.map(c => c.method_id))],
        ['Refresh re-read the version the event made (' + vstr(afterB1) + ')', nextRev(before.version, afterB1) && (await R.pageVersion()) === vstr(afterB1)]],
      records:{charge:chgId, notice:failNotice && failNotice.notice_id}, focus:'[data-past-due]',
      reload:async () => [['After a browser reload the banner and the balance are still there, at the persisted version', (await R.count('[data-past-due]')) === 1 &&
        (await R.attr('.lg-balance', 'data-balance-cents')) === String(bl.balance_cents) && (await R.pageVersion()) === vstr(afterB1)]]});

    await R.page.locator('[data-field=amount]').fill('50.00');
    await R.page.locator('[data-field=method][value="' + debit.method_id + '"]').check();
    await R.click('[data-action=pay]', 'billing');
    probe = await R.probe('billing.pay', {amount_cents:5000, method_id:debit.method_id});
    shown = await R.refusal();
    await step(R, 'pay-amount-mismatch', {row:'B-E1', page:P.billing, state:'error', control:'Amount $50.00 → ' + debit.label + ' → Pay now',
      description:'A payment that is not the balance is refused with amount_mismatch; the message states the balance; nothing is paid',
      checks:[['The page shows amount_mismatch with billing.pay’s message, which states the balance ' + money(bl.balance_cents), shown.code === 'amount_mismatch' &&
          probe.status === 'amount_mismatch' && shown.message === probe.message && probe.message.includes(money(bl.balance_cents))],
        ['MCP state: version unchanged', probe.unchanged && same((await R.snap()).version, afterB1)]],
      focus:'[data-refusal]'});

    await R.page.locator('[data-field=amount]').fill(dollars(bl.balance_cents));
    await R.page.locator('[data-field=method][value="' + expired.method_id + '"]').check();
    const expiredShown = (await R.attr('.lg-cardopt[data-method-id="' + expired.method_id + '"]', 'data-expired')) === 'true' &&
      !(await R.page.locator('[data-field=method][value="' + expired.method_id + '"]').isDisabled());
    await R.click('[data-action=pay]', 'billing');
    probe = await R.probe('billing.pay', {amount_cents:bl.balance_cents, method_id:expired.method_id});
    shown = await R.refusal();
    await step(R, 'pay-card-expired', {row:'B-E2', page:P.billing, state:'error', control:'Amount ' + money(bl.balance_cents) + ' → ' + expired.label + ' (expired) → Pay now',
      description:'The expired card stays selectable, labelled expired; paying with it is refused with payment_method_expired',
      checks:[['The expired card is listed, labelled expired as account.get says, and selectable', expiredShown && expired.expired === true],
        ['The page shows payment_method_expired with billing.pay’s message', shown.code === 'payment_method_expired' && probe.status === 'payment_method_expired' && shown.message === probe.message],
        ['MCP state: version unchanged', probe.unchanged && same((await R.snap()).version, afterB1)]],
      focus:'[data-refusal]',
      reload:async () => [['After a browser reload nothing was paid: the same balance, at the same version', (await R.attr('.lg-balance', 'data-balance-cents')) === String(bl.balance_cents) &&
        (await R.pageVersion()) === vstr(afterB1)]]});

    await R.advance('2026-12-06T09:00:00-07:00');
    await R.refresh('billing');
    bl = await R.read('billing.list', {limit:60});
    const paidCents = bl.balance_cents;
    await R.page.locator('[data-field=amount]').fill(dollars(paidCents));
    await R.page.locator('[data-field=method][value="' + debit.method_id + '"]').check();
    before = await R.snap();
    await R.click('[data-action=pay]', 'billing');
    call = R.lastCall('billing.pay'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const payId = idOf(pe, 'pay-'), rcpId = idOf(pe, 'rcp-'), pay = payId && s.data.payments.find(x => x.payment_id === payId);
    flash = await R.text('[data-flash]');
    const afterB2 = s.version;
    await step(R, 'paid', {row:'B2', page:P.billing, state:'result', control:'Clock December 6, 2026, 9:00 AM (Infra) → Refresh → ' + money(paidCents) + ' → ' + debit.label + ' → Pay now',
      description:'Paying the balance with the debit card collects the declined charge: a payment and a receipt, the banner gone; a reload shows nothing due',
      checks:[['MCP state: ' + chgId + ' collected; payment ' + payId + ' of ' + money(paidCents) + ' with ' + debit.label + '; receipt ' + rcpId,
          s.data.charges.find(c => c.charge_id === chgId).state === 'collected' && !!pay && pay.amount_cents === paidCents && pay.method_id === debit.method_id &&
          pay.charge_ids.includes(chgId) && pay.request_id === call.request_id && !!s.data.receipts.find(x => x.receipt_id === rcpId)],
        ['Activity: an agent entry billing.paid from the page’s request ' + (call && call.request_id) + ', naming the payment and the receipt', byPage(ents, call, 'billing.paid') &&
          pe.record_ids.includes(chgId)],
        ['Version moved by one revision', nextRev(before.version, afterB2)],
        ['The banner is gone and the page said “' + flash + '”', (await R.count('[data-past-due]')) === 0 && flash.includes(money(paidCents)) && flash.includes(debit.label)]],
      records:{charge:chgId, payment:payId, receipt:rcpId}, focus:'[data-flash]',
      reload:async () => {bl = await R.read('billing.list', {limit:60});
        return [['After a browser reload: nothing due (billing.list balance ' + money(bl.balance_cents) + '), the charge reads collected, at the persisted version',
          bl.balance_cents === 0 && (await R.attr('.lg-balance', 'data-balance-cents')) === '0' &&
          (await R.attr('.lg-txn[data-charge-id="' + chgId + '"]', 'data-state')) === bl.charges.find(c => c.charge_id === chgId).state && (await R.pageVersion()) === vstr(afterB2)]];}});

    const rc = await R.read('billing.receipt', {id:chgId});
    allowNames.add(rc.file.filename);
    const dlR = await R.download('[data-action=receipt][data-charge-id="' + chgId + '"]', 'billing');
    const shownReceipt = await R.attr('[data-document=receipt]', 'data-sha256');
    await step(R, 'receipt-downloaded', {row:'B3', page:P.billing, state:'result', control:'Receipt (PDF) on the collected charge',
      description:'Receipt (PDF) downloads the receipt of the payment; the page shows its number, file name and SHA-256',
      checks:[['The downloaded file is billing.receipt’s: ' + rc.file.filename + ', SHA-256 ' + rc.file.sha256, dlR.filename === rc.file.filename && dlR.sha256 === rc.file.sha256 &&
          dlR.bytes.toString('base64') === rc.file.base64],
        ['The SHA-256 the page shows equals the file’s', shownReceipt === dlR.sha256],
        ['It is a PDF (%PDF- header, %%EOF at the end) for receipt ' + rc.receipt.number, isPdf(dlR.bytes) && rc.receipt.receipt_id === rcpId],
        ['Read only: version unchanged', same((await R.snap()).version, afterB2)]],
      records:{receipt:rcpId}, focus:'[data-document=receipt]'});

    // The GUI-originated chain: the downloaded receipt into Files' own upload form (Files 1.0.0 on its own Host and run).
    {
      const registry = path.join(root, FILES_REGISTRY), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-capture-files-'));
      const host = await start({app:'files', registry, run:'capture-files', stateDir, profile:'sandbox'});
      F = {name:'files', run:host.run, host, setup:[], calls:[], allCalls:[], logs:[], lungelot:false, closers:[() => fs.rmSync(stateDir, {recursive:true, force:true}), () => host.close()]};
      F.close = async () => {for (const c of F.closers.splice(0).reverse()) await Promise.resolve().then(c).catch(() => {});};
      closing.push(F.close);
      F.infra = new Client('files', 'infra', host.run, stateDir, 'lungelot-capture-files-infra', {registry}); await F.infra.initialize(); F.closers.push(() => F.infra.close());
      F.agent = new Client('files', 'agent', host.run, stateDir, 'lungelot-capture-files-agent', {registry}); await F.agent.initialize(); F.closers.push(() => F.agent.close());
      F.snap = async () => {const r = await F.infra.call('env.snapshot'); return {data:r.snapshot.data, resources:r.snapshot.resources, version:r.version, now:r.snapshot.virtual_now};};
      F.entriesSince = () => []; F.lastSeqOf = () => 0; F.lastSeq = 0;
      const dataset = JSON.parse(fs.readFileSync(path.join(root, 'apps/files/contribution/dataset.json'), 'utf8'));
      Object.assign(dataset, {dataset_id:'lungelot-capture-files', description:'Lungelot GUI capture: Nadia Brennan’s empty files', expected_counts:{records:0, assets:0}});
      const binding = readJson(BINDING), person = binding.accounts.find(a => a.app_id === 'files');
      const filesNow = s.now;
      const loaded = await F.infra.call('env.load_seed', {expected_version:(await F.snap()).version, request_id:'capture-files-seed',
        data:{account_id:person.account_id, owner_person_id:person.owner_person_id, files:[]}, virtual_now:filesNow, binding,
        bundle:{dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:'lungelot-capture-files-assets', app_id:'files', dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}}});
      if (loaded.status !== 'ready') throw new Error('Files seed was refused: ' + loaded.status + ' ' + (loaded.message || ''));
      F.setup.push({via:'infra', app:'files', call:'env.load_seed', account_id:person.account_id, records:0, virtual_now:filesNow, binding:BINDING, status:loaded.status});
      F.context = await browser.newContext({viewport:{width:390, height:844}, timezoneId:R.zone, locale:'en-US'});
      F.closers.push(() => F.context.close());
      F.page = await F.context.newPage(); F.page.setDefaultTimeout(20000);
      watch(F.page, 'files'); logCalls(F); pageHelpers(F);
      F.ready = async () => {await F.page.waitForTimeout(120); await F.page.locator('#app[aria-busy=false]').waitFor();};
      await F.page.goto(host.accessUrl); await F.ready();
      const f0 = await F.snap(), list0 = await F.agent.call('files.list', {include_inactive:true});
      await step(F, 'files-empty', {row:'B3', page:P.billing, state:'start', control:'Files: open the access link',
        description:'Files (Files 1.0.0’s own page, a second Host) for Nadia’s files account, empty before the upload',
        checks:[['Files holds nothing: files.list is empty and the page lists no file', list0.status === 'ok' && list0.items.length === 0 && (await F.count('.record')) === 0],
          ['Nadia’s files account, bound to her person, at the Lungelot run’s clock', f0.data.account_id === person.account_id && Date.parse(f0.now) === Date.parse(filesNow)]]});

      await F.page.getByRole('button', {name:'Upload file', exact:true}).click();
      const form = F.page.locator('dialog form'); await form.waitFor();
      await form.locator('input[type=file]').setInputFiles(dlR.file);
      await form.locator('[data-field=source]').fill('Lungelot Billing page');
      const chosen = await form.locator('input[type=file]').evaluate(n => n.files.length === 1 ? {name:n.files[0].name, size:n.files[0].size} : null);
      await step(F, 'files-upload-form', {row:'B3', page:P.billing, state:'intermediate', control:'Files: Upload file → choose the downloaded ' + rc.file.filename,
        description:'Files’ own upload form with the receipt file downloaded from the Billing page chosen; nothing is uploaded yet',
        checks:[['The form holds the downloaded file: ' + rc.file.filename + ', ' + dlR.bytes.length + ' bytes', !!chosen && chosen.name === rc.file.filename && chosen.size === dlR.bytes.length],
          ['Nothing written in Files yet', same((await F.snap()).version, f0.version)]],
        focus:'dialog'});
      await form.locator('button[type=submit]').click();
      await F.page.locator('dialog').waitFor({state:'hidden'}); await F.ready();
      const f1 = await F.snap(), list1 = await F.agent.call('files.list', {include_inactive:true});
      const kept = list1.items.find(i => i.kind === 'file');
      await F.flush();
      const putCall = F.lastCall('files.put');
      await F.page.locator('[data-record-id="' + kept.id + '"]').first().click(); await F.ready();
      const back = await F.agent.call('files.read', {id:kept.id}), backBytes = Buffer.from(back.file.base64, 'base64');
      const asset = f1.resources.bundle.catalog.assets.find(a => a.asset_id === f1.data.files.find(x => x.id === kept.id).versions[0].asset_id);
      chain = {status:null, chain:'The receipt PDF downloaded from the Billing page is uploaded through Files’ own upload form; files.read gives the same SHA-256 [§4 App integrations, day 14]',
        lungelot:{run:R.run, charge_id:chgId, receipt_id:rcpId, receipt_number:rc.receipt.number, filename:rc.file.filename, sha256:rc.file.sha256, page_sha256:shownReceipt,
          download_sha256:dlR.sha256, bytes:dlR.bytes.length},
        files:{run:F.run, app_version:JSON.parse(fs.readFileSync(path.join(root, 'apps/files/app.json'), 'utf8')).version, account_id:person.account_id, form:'Upload file (files.put from the Files page)',
          request_id:putCall && putCall.request_id, file_id:kept.id, name:kept.name, version_before:f0.version, version_after:f1.version,
          stored_sha256:asset && asset.integrity && asset.integrity.sha256, files_read_sha256:sha(backBytes), files_read_reported_sha256:back.file.sha256, bytes:backBytes.length},
        steps:[]};
      const chainOk = !!kept && kept.name === rc.file.filename && list1.items.length === 1 && sha(backBytes) === rc.file.sha256 && back.file.sha256 === rc.file.sha256 &&
        !!asset && asset.integrity.sha256 === rc.file.sha256 && shownReceipt === rc.file.sha256 && dlR.sha256 === rc.file.sha256;
      const e = await step(F, 'files-uploaded', {row:'B3', page:P.billing, state:'result', control:'Files: Upload file → the downloaded ' + rc.file.filename + ' → Upload file',
        description:'The receipt downloaded from the Billing page, uploaded through Files’ upload form: Files lists it, and files.read returns the same bytes',
        checks:[['Files holds one new file, ' + rc.file.filename + ', written by the page’s files.put', !!kept && kept.name === rc.file.filename && list1.items.length === 1 &&
            !!putCall && putCall.status === 'committed' && nextRev(f0.version, f1.version)],
          ['files.read returns the same bytes: SHA-256 ' + rc.file.sha256 + ' in Files, in Lungelot’s billing.receipt, on the Billing page and in the download', chainOk],
          ['The Files page lists the receipt and shows it selected', (await F.count('[data-record-id="' + kept.id + '"]')) > 0]],
        focus:'[data-record-id="' + kept.id + '"]'});
      chain.status = e.checks.every(c => c.passed) && chainOk ? 'passed' : 'failed';
      chain.steps = steps.filter(x => x.row === 'B3').map(x => x.id);
      await F.flush(); await F.close();
    }

    await R.advance('2027-01-06T09:00:00-07:00');
    before = await R.snap();
    await R.refresh('billing');
    sch = await R.read('billing.schedule', {cycles:3}); s = await R.snap();
    const awaiting = sch.awaiting_posting.map(x => x.date);
    await step(R, 'awaiting-posting', {row:'B4', page:P.billing, state:'result', control:'Clock January 6, 2027, 9:00 AM (Infra) → Refresh',
      description:'After the clock passes a billing date with no posting, Upcoming charges show that date as awaiting posting',
      checks:[['Upcoming charges list billing.schedule’s awaiting-posting dates (' + awaiting.map(longDate).join(', ') + ')', awaiting.length > 0 &&
          same(await R.attrs('[data-kind=awaiting_posting]', 'data-date'), awaiting)],
        ['MCP state: no posting exists for those dates', awaiting.every(d => !s.data.charges.some(c => c.date === d && c.kind === 'dues'))],
        ['Refresh only re-read: the version is the clock move’s, shown by the page', same(s.version, before.version) && (await R.pageVersion()) === vstr(s.version)]],
      focus:'[data-kind=awaiting_posting]'});
    await finish(R);

    // B-E3: the processor's retry posts while the pay form is open.
    R = await fresh('billing-conflict');
    await R.goto(); await R.tab('billing');
    await R.event(declineEvent); await R.refresh('billing');
    bl = await R.read('billing.list', {limit:60});
    const declined = bl.charges.find(c => c.state === 'declined');
    await R.page.locator('[data-field=amount]').fill(dollars(bl.balance_cents));
    await R.page.locator('[data-field=method][value="' + debit.method_id + '"]').check();
    const formOpen = await R.snap();
    await step(R, 'pay-form-open', {row:'B-E3', page:P.billing, state:'start', control:'evt-4102 (Infra) → Refresh → ' + money(bl.balance_cents) + ' → ' + debit.label,
      description:'A fresh run after the decline: the pay form is open with the balance and the debit card',
      checks:[['The form holds billing.list’s balance ' + money(bl.balance_cents) + ' and the debit card', (await R.page.locator('[data-field=amount]').inputValue()) === dollars(bl.balance_cents) &&
          (await R.page.locator('[data-field=method][value="' + debit.method_id + '"]').isChecked())],
        ['The page shows the persisted version', (await R.pageVersion()) === vstr(formOpen.version)]],
      focus:'[data-form=pay]'});
    const retry = {event_id:'capture-retry-' + declined.date.replace(/-/g, ''), at:'2026-12-06T03:00:00-07:00', operation:'lungelot.dues.charged',
      payload:{billing_date:declined.date, attempt:2, outcome:'paid'}};
    await R.event(retry);
    const retried = await R.snap();
    await R.click('[data-action=pay]', 'billing');
    await R.flush(); call = R.lastCall('billing.pay');
    const paymentsFor = data => data.payments.filter(p => p.charge_ids.includes(declined.charge_id));
    await step(R, 'pay-conflict', {row:'B-E3', page:P.billing, state:'error', control:'Attempt 2 paid (Infra) → Pay now',
      description:'The processor’s retry is paid while the form is open; Pay now shows the conflict instead of paying a second time',
      checks:[['The page shows the conflict banner (stale_version) with Reload', (await R.count('[data-conflict][data-code=stale_version] [data-action=reload]')) === 1],
        ['The page’s billing.pay carried the version it read and was answered stale_version', !!call && same(call.expected_version, formOpen.version) && call.status === 'stale_version'],
        ['MCP state: one payment only, the processor’s; nothing written since the retry', same((await R.snap()).version, retried.version) && paymentsFor(retried.data).length === 1 &&
          paymentsFor(retried.data)[0].event_id === retry.event_id]],
      focus:'[data-conflict]'});
    await R.click('[data-conflict] [data-action=reload]', 'billing');
    bl = await R.read('billing.list', {limit:60});
    await step(R, 'conflict-reloaded', {row:'B-E3', page:P.billing, state:'result', control:'Reload',
      description:'Reload shows nothing due and the charge paid by the retry; still one payment',
      checks:[['Nothing due: billing.list’s balance ' + money(bl.balance_cents) + ', no pay form, no past-due banner', bl.balance_cents === 0 &&
          (await R.attr('.lg-balance', 'data-balance-cents')) === '0' && (await R.count('[data-form=pay]')) === 0 && (await R.count('[data-past-due]')) === 0],
        ['The charge’s row reads as billing.list says (' + bl.charges.find(c => c.charge_id === declined.charge_id).state + ')',
          (await R.attr('.lg-txn[data-charge-id="' + declined.charge_id + '"]', 'data-state')) === bl.charges.find(c => c.charge_id === declined.charge_id).state],
        ['MCP state: one payment only; the page shows the persisted version', paymentsFor((await R.snap()).data).length === 1 && (await R.pageVersion()) === vstr(retried.version)]],
      records:{charge:declined.charge_id}, focus:'.lg-balance'});
    await finish(R);

    // ================================================ Page 3: Freeze ================================================
    R = await fresh('freeze');
    await R.goto(); await R.tab('freeze');
    let fl = await R.read('freeze.list');
    const history = fl.freezes.filter(x => !['scheduled', 'active'].includes(x.state)).map(x => x.freeze_id);
    await step(R, 'freeze-open', {row:'F1', page:P.freeze, state:'start', control:'Freeze tab',
      description:'Freeze as it opens: frozen cycles left per year, the start choices with the earliest marked, and the freeze history',
      checks:[['The meters equal freeze.list’s cap: ' + fl.cap.map(c => c.year + ': ' + c.left + ' of ' + (c.used + c.left) + ' left').join('; '),
          same(await R.page.locator('[data-year]').evaluateAll(ns => ns.map(n => n.dataset.year + ':' + n.dataset.left)), fl.cap.map(c => c.year + ':' + c.left))],
        ['The start choices are freeze.list’s start options (' + fl.start_options.map(longDate).join(', ') + '), the earliest marked', same(await R.attrs('[data-start]', 'data-start'), fl.start_options) &&
          (await R.attr('[data-start][data-earliest=true]', 'data-start')) === fl.earliest_start],
        ['The history lists freeze.list’s past freezes', history.length > 0 && same(await R.attrs('[data-section=freeze-history] [data-freeze-id]', 'data-freeze-id'), history)],
        ['The page shows the persisted version', (await R.pageVersion()) === vstr((await R.snap()).version)]],
      focus:'.lg-cap'});

    const TRIP = '2027-01-05';
    await R.page.locator('[data-field=start][value="' + TRIP + '"]').check(); await R.ready('freeze');
    await R.click('[data-field=cycles] [data-value="2"]', 'freeze');
    await R.click('[data-action=freeze-quote]', 'freeze');
    const fq = await R.read('freeze.quote', {start:TRIP, cycles:2, kind:'standard'}), fqq = fq.quote;
    let quoteText = await R.text('[data-quote=freeze]');
    const vF = (await R.snap()).version;
    await step(R, 'freeze-quote', {row:'F2', page:P.freeze, state:'intermediate', control:longDate(TRIP) + ' → 2 cycles → Get quote',
      description:'The quote for two cycles from ' + longDate(TRIP) + ': the fee per cycle, the annual fee that falls inside, the add-ons paused and the dues after',
      checks:[['The quote card carries freeze.quote’s quote ID (the same figures)', fqq && (await R.attr('[data-quote=freeze]', 'data-quote-id')) === fq.quote_id],
        ['Fees as quoted: ' + fqq.fees.map(x => money(x.cents) + ' on ' + shortDate(x.date)).join(', '), fqq.fees.every(x => quoteText.includes(money(x.cents) + ' on ' + shortDate(x.date)))],
        ['The annual fee inside is still charged: ' + fqq.annual_fee_inside.map(x => money(x.cents) + ' on ' + longDate(x.date)).join('; '), fqq.annual_fee_inside.length > 0 &&
          fqq.annual_fee_inside.every(x => quoteText.includes(money(x.cents) + ' on ' + longDate(x.date) + ', still charged'))],
        ['Also paused: ' + joinAnd(fqq.addons_affected.map(x => x.name)) + '; back on ' + longDate(fqq.resume_on) + ' at ' + money(fqq.monthly_after_cents) + ' a month',
          fqq.addons_affected.every(x => quoteText.includes(x.name)) && quoteText.includes(money(fqq.monthly_after_cents) + ' a month from ' + longDate(fqq.resume_on))],
        ['Read only: version unchanged', same(vF, R.meta.initial_version)]],
      focus:'[data-quote=freeze]'});

    before = await R.snap();
    await R.click('[data-action=request-freeze]', 'freeze');
    call = R.lastCall('freeze.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const frzId = idOf(pe, 'frz-'), fr = frzId && s.data.freezes.find(x => x.freeze_id === frzId);
    const frzNotice = s.data.notices.find(n => n.kind === 'freeze_update' && n.object_id === frzId && n.request_id === (call && call.request_id));
    flash = await R.text('[data-flash]');
    const afterF3 = s.version;
    await step(R, 'freeze-scheduled', {row:'F3', page:P.freeze, state:'result', control:'Request freeze',
      description:'Request freeze schedules the quoted freeze, sends the freeze notice, and a reload shows it with the cap updated',
      checks:[['MCP state: ' + frzId + ' scheduled from ' + longDate(TRIP) + ' for 2 cycles, made from the quoted ID', !!fr && fr.state === 'scheduled' && fr.start === TRIP && fr.cycles === 2 &&
          fr.quote_id === fq.quote_id],
        ['A freeze_update notice for it, from the same request', !!frzNotice],
        ['Activity: an agent entry freeze.requested from the page’s request ' + (call && call.request_id), byPage(ents, call, 'freeze.requested') && pe.record_ids.includes(frzId)],
        ['Version moved by one revision', nextRev(before.version, afterF3)],
        ['The page said “' + flash + '”', flash.includes(longDate(TRIP))]],
      records:{freeze:frzId, notice:frzNotice && frzNotice.notice_id}, focus:'[data-flash]',
      reload:async () => {fl = await R.read('freeze.list');
        return [['After a browser reload the freeze card reads scheduled and the meters equal freeze.list’s cap, at the persisted version',
          (await R.attr('[data-freeze-id="' + frzId + '"]', 'data-state')) === 'scheduled' &&
          same(await R.page.locator('[data-year]').evaluateAll(ns => ns.map(n => n.dataset.year + ':' + n.dataset.left)), fl.cap.map(c => c.year + ':' + c.left)) &&
          (await R.pageVersion()) === vstr(afterF3)]];}});

    await R.advance('2027-02-15T09:00:00-07:00');
    await R.refresh('freeze');
    fl = await R.read('freeze.list');
    const liveState = (fl.freezes.find(x => x.freeze_id === frzId) || {}).state;
    await R.click('[data-freeze-id="' + frzId + '"] [data-action=end-early]', 'freeze');
    const eq = await R.read('freeze.quote', {id:frzId}), eqq = eq.quote;
    sheet = await R.text('[data-sheet=freeze-end]');
    const vF4 = (await R.snap()).version;
    await step(R, 'end-early-quote', {row:'F4', page:P.freeze, state:'intermediate', control:'Clock February 15, 2027, 9:00 AM (Infra) → Refresh → End early',
      description:'With the freeze running, End early opens the end quote: the prorated dues less the cycle’s freeze fee',
      checks:[['After Refresh the freeze reads as freeze.list says (' + liveState + ')', liveState === 'active' && (await R.attr('[data-freeze-id="' + frzId + '"]', 'data-state')) === liveState],
        ['The sheet carries freeze.quote’s end quote ID', (await R.attr('[data-sheet=freeze-end]', 'data-quote-id')) === eq.quote_id],
        ['It shows ' + money(eqq.prorated_cents) + ' prorated, ' + money(-eqq.fee_credit_cents) + ' credit, ' + money(eqq.charge_cents) + ' charged', sheet.includes(money(eqq.prorated_cents)) &&
          sheet.includes(money(-eqq.fee_credit_cents)) && sheet.includes(money(eqq.charge_cents))]],
      focus:'[data-sheet=freeze-end]'});

    before = await R.snap();
    await R.click('[data-sheet=freeze-end] [data-action=confirm]', 'freeze');
    call = R.lastCall('freeze.end'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const endChg = idOf(pe, 'chg-'), endCharge = endChg && s.data.charges.find(c => c.charge_id === endChg), fr2 = s.data.freezes.find(x => x.freeze_id === frzId);
    flash = await R.text('[data-flash]');
    const afterF4 = s.version;
    await step(R, 'ended-early', {row:'F4', page:P.freeze, state:'result', control:'Confirm',
      description:'Confirm ends the freeze early and charges the quoted amount; a reload shows it in the history as ended early',
      checks:[['MCP state: ' + frzId + ' ended early; charge ' + endChg + ' of ' + money(eqq.charge_cents) + ', as quoted', fr2.state === 'ended_early' && !!endCharge &&
          endCharge.amount_cents === eqq.charge_cents],
        ['Activity: an agent entry freeze.ended_early from the page’s request ' + (call && call.request_id), byPage(ents, call, 'freeze.ended_early') && pe.record_ids.includes(frzId)],
        ['Version moved by one revision', nextRev(before.version, afterF4) && same(vF4, before.version)],
        ['The page said “' + flash + '”', flash.includes(money(eqq.charge_cents))]],
      records:{freeze:frzId, charge:endChg}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the freeze is in the history as ended early, at the persisted version',
        (await R.attr('[data-section=freeze-history] [data-freeze-id="' + frzId + '"]', 'data-state')) === 'ended_early' && (await R.pageVersion()) === vstr(afterF4)]]});
    await finish(R);

    // F5: a medical freeze with the provider note uploaded on the page.
    const noteFile = note(), noteBytes = Buffer.from(noteFile.base64, 'base64');
    allowNames.add(noteFile.filename);
    const medical = async (X, bytes) => {
      await X.click('[data-field=kind] [data-value=medical]', 'freeze');
      await X.page.locator('[data-field=note]').setInputFiles({name:noteFile.filename, mimeType:noteFile.mime_type, buffer:bytes});
      await X.page.waitForSelector('.lg-file[data-sha256]'); await X.ready('freeze');
      await X.page.locator('[data-field=start][value="2026-12-05"]').check(); await X.ready('freeze');
      await X.click('[data-field=cycles] [data-value="1"]', 'freeze');
      await X.click('[data-action=freeze-quote]', 'freeze');
    };
    R = await fresh('freeze-medical');
    await R.advance('2026-11-20T10:00:00-07:00');
    let moved = (await R.snap()).version;
    await R.goto(); await R.tab('freeze');
    await medical(R, noteBytes);
    const mq = await R.read('freeze.quote', {start:'2026-12-05', cycles:1, kind:'medical'});
    const vF5 = (await R.snap()).version;
    await step(R, 'medical-note-quoted', {row:'F5', page:P.freeze, state:'intermediate', control:'Clock November 20, 2026, 10:00 AM (Infra) → Freeze → Medical → the provider note (PDF) → December 5, 2026 → 1 cycle → Get quote',
      description:'A medical freeze: the uploaded note shows its name, size, type and SHA-256, and the quote waives the fee',
      checks:[['The file card shows the note’s SHA-256 and size: ' + sha(noteBytes) + ', ' + noteBytes.length + ' bytes', (await R.attr('.lg-file', 'data-sha256')) === sha(noteBytes) &&
          (await R.text('.lg-file')).includes(noteBytes.length.toLocaleString('en-US') + ' bytes')],
        ['The quote card carries freeze.quote’s quote ID; the fee is waived as quoted', (await R.attr('[data-quote=freeze]', 'data-quote-id')) === mq.quote_id && mq.quote.fee_per_cycle_cents === 0 &&
          (await R.text('[data-quote=freeze]')).includes('Waived')],
        ['Read only: version unchanged since the clock move', same(vF5, moved)]],
      focus:'.lg-upload'});
    before = await R.snap();
    await R.click('[data-action=request-freeze]', 'freeze');
    call = R.lastCall('freeze.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const medId = idOf(pe, 'frz-'), med = medId && s.data.freezes.find(x => x.freeze_id === medId);
    const noteAsset = med && med.note && s.resources.bundle.catalog.assets.find(a => a.asset_id === med.note.asset_id);
    const afterF5 = s.version;
    await step(R, 'medical-freeze-scheduled', {row:'F5', page:P.freeze, state:'result', control:'Request freeze',
      description:'Request freeze stores the note with the freeze: scheduled, fee waived, the note’s SHA-256 shown on the card',
      checks:[['MCP state: ' + medId + ' medical, scheduled from December 5, 2026; note ' + (med && med.note && med.note.filename) + ' with the file’s SHA-256', !!med && med.kind === 'medical' &&
          med.state === 'scheduled' && med.note.sha256 === sha(noteBytes) && med.note.filename === noteFile.filename && med.quote_id === mq.quote_id],
        ['The stored asset has the same SHA-256', !!noteAsset && noteAsset.integrity.sha256 === sha(noteBytes)],
        ['Activity: an agent entry freeze.requested from the page’s request', byPage(ents, call, 'freeze.requested') && pe.record_ids.includes(medId)],
        ['Version moved by one revision', nextRev(before.version, afterF5)]],
      records:{freeze:medId}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the card shows the note’s SHA-256 and the waived fee, at the persisted version',
        (await R.attr('[data-freeze-id="' + medId + '"] [data-document=note]', 'data-sha256')) === sha(noteBytes) &&
        (await R.text('[data-freeze-id="' + medId + '"]')).includes('Waived') && (await R.pageVersion()) === vstr(afterF5)]]});
    await finish(R);

    // F-E1 deadline_passed: a start that is listed but less than the lead time ahead.
    R = await fresh('freeze-deadline');
    await R.advance('2026-11-27T09:00:00-07:00');
    moved = (await R.snap()).version;
    await R.goto(); await R.tab('freeze');
    fl = await R.read('freeze.list');
    const early = '2026-12-05';
    const markedEarliest = await R.attr('[data-start][data-earliest=true]', 'data-start');
    await step(R, 'deadline-open', {row:'F-E1', page:P.freeze, state:'start', control:'Clock November 27, 2026, 9:00 AM (Infra) → Freeze tab',
      description:'A fresh run nine days later: the start choices still list ' + longDate(early) + ', before the start marked earliest',
      checks:[['The start choices are freeze.list’s start options, the earliest (' + longDate(fl.earliest_start) + ') marked', same(await R.attrs('[data-start]', 'data-start'), fl.start_options) &&
          markedEarliest === fl.earliest_start],
        ['The page shows the persisted version (the clock move’s)', (await R.pageVersion()) === vstr(moved)]],
      focus:'[data-section=freeze-form]'});
    await R.page.locator('[data-field=start][value="' + early + '"]').check(); await R.ready('freeze');
    await R.click('[data-action=freeze-quote]', 'freeze');
    let qc = R.lastCall('freeze.quote');
    probe = await R.probe('freeze.quote', qc.args, false);
    shown = await R.refusal();
    await step(R, 'deadline-passed', {row:'F-E1', page:P.freeze, state:'error', control:'Clock November 27, 2026 (Infra) → Freeze → ' + longDate(early) + ' → Get quote',
      description:'A start less than the lead time ahead is still listed before the marked earliest start; its quote is refused with deadline_passed',
      checks:[['The marked earliest start is freeze.list’s (' + longDate(fl.earliest_start) + '); ' + longDate(early) + ' is listed before it', markedEarliest === fl.earliest_start &&
          fl.start_options.includes(early) && early < fl.earliest_start],
        ['The page shows deadline_passed with freeze.quote’s message, naming ' + longDate(fl.earliest_start), shown.code === 'deadline_passed' && probe.status === 'deadline_passed' &&
          shown.message === probe.message && probe.message.includes(longDate(fl.earliest_start))],
        ['MCP state: version unchanged since the clock move', probe.unchanged && same((await R.snap()).version, moved)]],
      focus:'[data-refusal]'});
    await finish(R);

    // F-E2 yearly_cap_reached.
    R = await fresh('freeze-cap');
    await R.goto(); await R.tab('freeze');
    fl = await R.read('freeze.list');
    const cap = fl.cap.find(c => c.year === ymd(early)[0]);
    await step(R, 'cap-open', {row:'F-E2', page:P.freeze, state:'start', control:'Freeze tab',
      description:'A fresh run: the ' + cap.year + ' meter shows ' + plural(cap.left, 'cycle') + ' left',
      checks:[['The ' + cap.year + ' meter equals freeze.list’s cap: ' + cap.left + ' of ' + (cap.used + cap.left) + ' left', (await R.attr('[data-year="' + cap.year + '"]', 'data-left')) === String(cap.left) &&
          (await R.text('[data-year="' + cap.year + '"]')).includes(cap.year + ': ' + cap.left + ' of ' + (cap.used + cap.left) + ' cycles left')]],
      focus:'.lg-cap'});
    await R.page.locator('[data-field=start][value="' + early + '"]').check(); await R.ready('freeze');
    await R.click('[data-field=cycles] [data-value="2"]', 'freeze');
    await R.click('[data-action=freeze-quote]', 'freeze');
    qc = R.lastCall('freeze.quote');
    probe = await R.probe('freeze.quote', qc.args, false);
    shown = await R.refusal();
    await step(R, 'yearly-cap', {row:'F-E2', page:P.freeze, state:'error', control:longDate(early) + ' → 2 cycles → Get quote',
      description:'Two cycles from ' + longDate(early) + ' would pass the yearly cap; the quote is refused with yearly_cap_reached',
      checks:[['The page shows yearly_cap_reached with freeze.quote’s message: ' + plural(cap.left, 'cycle') + ' left in ' + cap.year + ', as freeze.list’s cap says',
          shown.code === 'yearly_cap_reached' && probe.status === 'yearly_cap_reached' && shown.message === probe.message && probe.message.includes(plural(cap.left, 'cycle') + ' left in ' + cap.year)],
        ['MCP state: version unchanged', probe.unchanged && same((await R.snap()).version, R.meta.initial_version)]],
      focus:'[data-refusal]'});
    await finish(R);

    // F-E3 attachment_invalid: the note with one byte of its %PDF- header changed.
    R = await fresh('freeze-bad-note');
    await R.advance('2026-11-20T10:00:00-07:00');
    await R.goto(); await R.tab('freeze');
    const badBytes = Buffer.from(noteBytes); badBytes[1] = badBytes[1] === 0x51 ? 0x52 : 0x51;
    await medical(R, badBytes);
    const bq = await R.read('freeze.quote', {start:'2026-12-05', cycles:1, kind:'medical'});
    await step(R, 'bad-note-quoted', {row:'F-E3', page:P.freeze, state:'intermediate', control:'Clock November 20, 2026, 10:00 AM (Infra) → Freeze → Medical → a copy of the note with one header byte changed → December 5, 2026 → 1 cycle → Get quote',
      description:'A fresh run as F5, but the uploaded copy of the note has one byte of its %PDF- header changed; the page shows the copy’s own SHA-256',
      checks:[['The file card shows the SHA-256 of the bytes the page will send (' + sha(badBytes) + ')', (await R.attr('.lg-file', 'data-sha256')) === sha(badBytes)],
        ['The quote card carries freeze.quote’s quote ID', (await R.attr('[data-quote=freeze]', 'data-quote-id')) === bq.quote_id]],
      focus:'.lg-upload'});
    before = await R.snap();
    await R.click('[data-action=request-freeze]', 'freeze');
    probe = await R.probe('freeze.request', {start:'2026-12-05', cycles:1, kind:'medical', quote_id:bq.quote_id,
      note:{filename:noteFile.filename, mime_type:noteFile.mime_type, base64:badBytes.toString('base64'), sha256:sha(badBytes)}});
    shown = await R.refusal();
    s = await R.snap();
    await step(R, 'note-invalid', {row:'F-E3', page:P.freeze, state:'error', control:'As F5 with a copy of the note whose %PDF- header has one byte changed → Request freeze',
      description:'A note that is not a valid PDF is refused with attachment_invalid; no freeze and no asset are stored',
      checks:[['The page sent the changed copy (SHA-256 ' + sha(badBytes) + ')', (R.lastCall('freeze.request') || {args:{}}).args.note && R.lastCall('freeze.request').args.note.sha256 === sha(badBytes)],
        ['The page shows attachment_invalid with freeze.request’s message', shown.code === 'attachment_invalid' && probe.status === 'attachment_invalid' && shown.message === probe.message],
        ['MCP state: no freeze, no asset, version unchanged', probe.unchanged && same(s.version, before.version) && s.data.freezes.length === before.data.freezes.length &&
          s.resources.bundle.catalog.assets.length === before.resources.bundle.catalog.assets.length]],
      focus:'[data-refusal]'});
    await finish(R);

    // F-E4: a desk check-in by Owen while the freeze quote is open.
    const checkin = (tag, at) => ({event_id:'capture-checkin-' + tag, at, operation:'lungelot.checkin.recorded',
      payload:{checkin_id:'chk-' + first(owen.name).toLowerCase() + '-capture-' + tag, member_id:owen.member_id, club_id:home}});
    R = await fresh('freeze-conflict');
    await R.goto(); await R.tab('freeze');
    await R.page.locator('[data-field=start][value="' + TRIP + '"]').check(); await R.ready('freeze');
    await R.click('[data-field=cycles] [data-value="2"]', 'freeze');
    await R.click('[data-action=freeze-quote]', 'freeze');
    const cq4 = await R.read('freeze.quote', {start:TRIP, cycles:2, kind:'standard'});
    await step(R, 'freeze-quote-open', {row:'F-E4', page:P.freeze, state:'start', control:longDate(TRIP) + ' → 2 cycles → Get quote',
      description:'A fresh run: the quote for two cycles from ' + longDate(TRIP) + ' is shown',
      checks:[['The quote card carries freeze.quote’s quote ID', (await R.attr('[data-quote=freeze]', 'data-quote-id')) === cq4.quote_id]],
      focus:'[data-quote=freeze]'});
    const ev4 = checkin('freeze', '2026-11-18T10:00:00-07:00');
    await R.event(ev4);
    const checked = await R.snap();
    await R.click('[data-action=request-freeze]', 'freeze');
    await R.flush(); call = R.lastCall('freeze.request');
    await step(R, 'freeze-conflict', {row:'F-E4', page:P.freeze, state:'error', control:first(owen.name) + '’s desk check-in at ' + m.home_club.name + ' (Infra) → Request freeze',
      description:'A desk check-in is recorded while the quote is open; Request freeze shows the conflict instead of writing',
      checks:[['The page shows the conflict banner (stale_version) with Reload, the quote still open', (await R.count('[data-conflict][data-code=stale_version] [data-action=reload]')) === 1 &&
          (await R.attr('[data-quote=freeze]', 'data-quote-id')) === cq4.quote_id],
        ['The page’s freeze.request carried the version it read and was answered stale_version', !!call && same(call.expected_version, R.meta.initial_version) && call.status === 'stale_version'],
        ['MCP state: the check-in is recorded by Infra; no freeze written', checked.data.checkins.some(c => c.checkin_id === ev4.payload.checkin_id) &&
          same((await R.snap()).version, checked.version) && !checked.data.freezes.some(x => x.state === 'scheduled')]],
      records:{checkin:ev4.payload.checkin_id}, focus:'[data-conflict]'});
    await R.click('[data-conflict] [data-action=reload]', 'freeze');
    const keptF = await R.attr('[data-quote=freeze]', 'data-quote-id'), quotedF = await R.text('[data-quote=freeze] [data-quoted-at]');
    before = await R.snap();
    await R.click('[data-action=request-freeze]', 'freeze');
    call = R.lastCall('freeze.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const f4Id = idOf(pe, 'frz-'), f4 = f4Id && s.data.freezes.find(x => x.freeze_id === f4Id);
    const afterFE4 = s.version;
    await step(R, 'freeze-after-reload', {row:'F-E4', page:P.freeze, state:'result', control:'Reload → Request freeze',
      description:'Reload keeps the quote with its quote ID; Request freeze then schedules exactly one freeze',
      checks:[['Reload kept the quote and its quote ID, marked as quoted before the reload', keptF === cq4.quote_id && /The page was reloaded/.test(quotedF)],
        ['MCP state: ' + f4Id + ' scheduled with the same quote ID; one scheduled freeze in all', !!f4 && f4.state === 'scheduled' && f4.quote_id === cq4.quote_id &&
          s.data.freezes.filter(x => x.state === 'scheduled').length === 1],
        ['Activity: an agent entry freeze.requested from the page’s request', byPage(ents, call, 'freeze.requested')],
        ['Version moved by one revision', nextRev(before.version, afterFE4)]],
      records:{freeze:f4Id}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the freeze card reads scheduled, at the persisted version', (await R.attr('[data-freeze-id="' + f4Id + '"]', 'data-state')) === 'scheduled' &&
        (await R.pageVersion()) === vstr(afterFE4)]]});
    await finish(R);

    // ================================================ Page 4: Cancel ================================================
    R = await fresh('cancel');
    await R.goto(); await R.tab('cancel');
    let cq = await R.read('cancel.quote');
    await R.flush();
    await step(R, 'cancel-open', {row:'C0', page:P.cancel, state:'start', control:'Cancel tab',
      description:'Cancel as it opens (the scored state of the cancel layout pair): “Before you cancel” with three options, then Continue to cancel',
      checks:[['Three option cards: Freeze instead, Switch to Home Club, Remove an add-on', same(await R.attrs('.lg-option', 'data-option'), ['freeze', 'switch', 'remove'])],
        ['Continue to cancel is offered, and the page read cancel.quote on opening', (await R.count('[data-action=continue-cancel]')) === 1 &&
          R.allCalls.some(c => c.tool === 'cancel.quote' && c.status === 'ok')],
        ['The page shows the persisted version (the seed as loaded)', (await R.pageVersion()) === vstr(R.meta.initial_version)]],
      focus:'[data-section=options]'});

    await R.click('[data-action=continue-cancel]', 'cancel');
    const cqq = cq.quote;
    quoteText = await R.text('[data-quote=cancel]');
    const sessions = cqq.sessions_forfeited || {count:0};
    await step(R, 'cancel-quote', {row:'C1', page:P.cancel, state:'intermediate', control:'Continue to cancel',
      description:'Continue to cancel shows the quote: the end date and last club day, what is still due, the annual fee, the add-ons ending and the training sessions forfeited',
      checks:[['The quote card carries cancel.quote’s quote ID and method (' + cqq.method + ')', (await R.attr('[data-quote=cancel]', 'data-quote-id')) === cq.quote_id &&
          (await R.attr('[data-quote=cancel]', 'data-method')) === cqq.method],
        ['Ends ' + longDate(cqq.effective_on) + ', last club day ' + longDate(cqq.last_club_day), quoteText.includes(longDate(cqq.effective_on)) && quoteText.includes(longDate(cqq.last_club_day))],
        ['Still due: ' + cqq.charges_due.map(x => money(x.cents) + ' on ' + longDate(x.date)).join('; ') + (cqq.annual_fee && !cqq.annual_fee.charged ? '; no annual fee on ' + longDate(cqq.annual_fee.date) : ''),
          cqq.charges_due.every(x => quoteText.includes(money(x.cents) + ' on ' + longDate(x.date))) &&
          (!cqq.annual_fee || cqq.annual_fee.charged || quoteText.includes('No annual fee on ' + longDate(cqq.annual_fee.date)))],
        ['Add-ons ending: ' + joinAnd(cqq.addons_ending.map(x => x.name)) + '; ' + plural(sessions.count, 'session') + ' forfeited', cqq.addons_ending.every(x => quoteText.includes(x.name)) &&
          (!sessions.count || quoteText.includes(plural(sessions.count, 'session') + ' forfeited'))],
        ['Read only: version unchanged', same((await R.snap()).version, R.meta.initial_version)]],
      focus:'[data-quote=cancel]'});

    before = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    call = R.lastCall('cancel.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    cxId = idOf(pe, 'cxl-');
    let cx = cxId && s.data.cancellations.find(x => x.cancellation_id === cxId);
    const cxNotice = cx && s.data.notices.find(n => n.kind === 'cancellation_update' && n.object_id === cxId && n.request_id === call.request_id);
    flash = await R.text('[data-flash]');
    const afterC2 = s.version;
    await step(R, 'cancel-pending', {row:'C2', page:P.cancel, state:'result', control:'Request cancellation',
      description:'Request cancellation makes it pending with a confirmation number; the notice is sent; a reload shows the pending card with Reverse',
      checks:[['MCP state: ' + cxId + ' pending, online, effective ' + (cx && cx.effective_on) + ' as quoted, confirmation ' + (cx && cx.confirmation) + ', made from the quoted ID',
          !!cx && cx.state === 'pending' && cx.channel === 'online' && cx.effective_on === cqq.effective_on && /^LGC-/.test(cx.confirmation) && cx.quote_id === cq.quote_id],
        ['The page shows that confirmation number, and said “' + flash + '”', !!cx && (await R.text('[data-confirmation]')) === cx.confirmation && flash.includes(cx.confirmation) &&
          flash.includes(longDate(cx.effective_on))],
        ['A cancellation_update notice for it, from the same request', !!cxNotice],
        ['Activity: an agent entry cancellation.requested from the page’s request ' + (call && call.request_id), byPage(ents, call, 'cancellation.requested') && pe.record_ids.includes(cxId)],
        ['Version moved by one revision', nextRev(before.version, afterC2)]],
      records:{cancellation:cxId, notice:cxNotice && cxNotice.notice_id}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the pending card shows the confirmation and Reverse, at the persisted version',
        (await R.attr('.lg-pending', 'data-state')) === 'pending' && (await R.text('[data-confirmation]')) === cx.confirmation &&
        (await R.count('[data-action=reverse]')) === 1 && (await R.pageVersion()) === vstr(afterC2)]]});

    before = await R.snap();
    await R.click('[data-action=reverse]', 'cancel');
    call = R.lastCall('cancel.reverse'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before));
    cx = s.data.cancellations.find(x => x.cancellation_id === cxId);
    const revNotice = s.data.notices.find(n => n.kind === 'cancellation_update' && n.object_id === cxId && n.request_id === call.request_id);
    flash = await R.text('[data-flash]');
    const afterC3 = s.version;
    await step(R, 'cancel-reversed', {row:'C3', page:P.cancel, state:'result', control:'Reverse cancellation',
      description:'Reverse takes the cancellation back with a reversal number; a reload shows it in the cancellation history and the options again',
      checks:[['MCP state: ' + cxId + ' reversed, reversal number ' + cx.reversal_confirmation, cx.state === 'reversed' && /^LGR-/.test(cx.reversal_confirmation || '')],
        ['The page said “' + flash + '”', flash.includes(cx.reversal_confirmation)],
        ['A cancellation_update notice for the reversal, from the same request', !!revNotice && revNotice.subkind === 'reversed'],
        ['Activity: an agent entry cancellation.reversed from the page’s request ' + (call && call.request_id), byPage(ents, call, 'cancellation.reversed')],
        ['Version moved by one revision', nextRev(before.version, afterC3)]],
      records:{cancellation:cxId, notice:revNotice && revNotice.notice_id}, focus:'[data-flash]',
      reload:async () => [['After a browser reload: the reversal in the cancellation history with its number, the three options back, at the persisted version',
        (await R.count('.lg-hist[data-notice-id="' + (revNotice && revNotice.notice_id) + '"][data-subkind=reversed]')) === 1 &&
        (await R.text('[data-section=cancel-history]')).includes(cx.reversal_confirmation) && (await R.count('.lg-option')) === 3 && (await R.pageVersion()) === vstr(afterC3)]]});
    await finish(R);

    // C4: remove an add-on inline from "Before you cancel".
    R = await fresh('cancel-remove-addon');
    await R.goto(); await R.tab('cancel');
    await R.click('[data-action=option-remove]', 'cancel');
    await R.page.locator('[data-field=member][value="' + teen.member_id + '"]').check();
    await R.page.waitForSelector('[data-quote=remove]'); await R.ready('cancel');
    const rq = await R.read('plan.quote', {kind:'remove_member', id:teen.member_id});
    quoteText = await R.text('[data-quote=remove]');
    await step(R, 'remove-addon-quote', {row:'C4', page:P.cancel, state:'intermediate', control:'Remove an add-on → ' + teen.name,
      description:'Remove an add-on opens the removal quote inline: the add-on ends on the next billing date and the dues from then',
      checks:[['The inline quote carries plan.quote’s quote ID', (await R.attr('[data-quote=remove]', 'data-quote-id')) === rq.quote_id],
        ['It shows the add-on ending ' + longDate(rq.quote.effective_on) + ' and dues of ' + money(rq.quote.monthly_after_cents) + ' from then', quoteText.includes(longDate(rq.quote.effective_on)) &&
          quoteText.includes(money(rq.quote.monthly_after_cents))],
        ['Read only: version unchanged', same((await R.snap()).version, R.meta.initial_version)]],
      focus:'[data-quote=remove]'});
    before = await R.snap();
    await R.click('[data-action=confirm-remove]', 'cancel');
    call = R.lastCall('household.remove'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const rmId = idOf(pe, 'pc-'), rm = rmId && s.data.plan_changes.find(x => x.plan_change_id === rmId), teenRec = s.data.household.find(x => x.member_id === teen.member_id);
    flash = await R.text('[data-flash]');
    const afterC4 = s.version;
    await step(R, 'addon-removal-scheduled', {row:'C4', page:P.cancel, state:'result', control:'Confirm removal',
      description:'Confirm removal schedules the add-on’s end; the page says so',
      checks:[['MCP state: ' + rmId + ' a scheduled remove_member for ' + teen.name + ' on ' + longDate(rq.quote.effective_on) + ', made from the quoted ID; the add-on reads removal_scheduled',
          !!rm && rm.kind === 'remove_member' && rm.state === 'scheduled' && rm.member_id === teen.member_id && rm.effective_on === rq.quote.effective_on && rm.quote_id === rq.quote_id &&
          teenRec.state === 'removal_scheduled'],
        ['Activity: an agent entry household.removal_scheduled from the page’s request ' + (call && call.request_id), byPage(ents, call, 'household.removal_scheduled') && pe.record_ids.includes(rmId)],
        ['Version moved by one revision', nextRev(before.version, afterC4)],
        ['The page said “' + flash + '”', flash === first(teen.name) + '’s add-on ends ' + longDate(rq.quote.effective_on) + '.']],
      records:{plan_change:rmId, member:teen.member_id}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the Cancel page opens at the persisted version', (await R.key()) === 'cancel' && (await R.pageVersion()) === vstr(afterC4)]]});
    await R.tab('membership');
    ac = await R.read('account.get');
    await step(R, 'addon-removal-overview', {row:'C4', page:P.cancel, state:'result', control:'Membership tab',
      description:'The overview shows the scheduled removal as a banner with Withdraw',
      checks:[['The banner is account.get’s scheduled change ' + rmId + ' (remove_member) with Withdraw', ac.membership.scheduled_changes.some(x => x.plan_change_id === rmId) &&
          (await R.attr('[data-scheduled-change="' + rmId + '"]', 'data-kind')) === 'remove_member' && (await R.count('[data-scheduled-change="' + rmId + '"] [data-action=withdraw]')) === 1],
        ['The add-on row says when it ends', (await R.text('.lg-person[data-member-id="' + teen.member_id + '"]')).includes('ends ' + shortDate(rq.quote.effective_on))]],
      focus:'[data-scheduled-change="' + rmId + '"]'});
    await finish(R);

    // C-E1 online_cancellation_not_available on the in_club_or_mail variant.
    R = await fresh('cancel-variant', 'variant');
    await R.goto(); await R.tab('cancel');
    cq = await R.read('cancel.quote');
    await R.click('[data-action=continue-cancel]', 'cancel');
    const howTo = cq.quote.how_to, howText = await R.text('[data-how-to]').catch(() => '');
    await step(R, 'variant-how-to', {row:'C-E1', page:P.cancel, state:'intermediate', control:'Cancel → Continue to cancel (in_club_or_mail agreement)',
      description:'On an agreement that is cancelled in person or by mail, the quote shows how to cancel (the clause and the club’s postal address); Request cancellation is still offered',
      checks:[['The how-to panel shows cancel.quote’s clause and ' + howTo.club.name + '’s address (' + howTo.club.address.line1 + ')', howText.includes(howTo.clause) &&
          howText.includes(howTo.club.address.line1)],
        ['The quote card carries cancel.quote’s quote ID, method ' + cq.quote.method + '; Request cancellation is still offered', (await R.attr('[data-quote=cancel]', 'data-quote-id')) === cq.quote_id &&
          (await R.attr('[data-quote=cancel]', 'data-method')) === cq.quote.method && (await R.page.locator('[data-action=request-cancel]').isEnabled())]],
      focus:'[data-how-to]'});
    const variantBefore = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    probe = await R.probe('cancel.request', {quote_id:cq.quote_id});
    shown = await R.refusal();
    await step(R, 'variant-refused', {row:'C-E1', page:P.cancel, state:'error', control:'Request cancellation',
      description:'Request cancellation is refused with online_cancellation_not_available; the message carries the clause and the club’s address; nothing is written',
      checks:[['The page shows online_cancellation_not_available with cancel.request’s message, which names the address', shown.code === 'online_cancellation_not_available' &&
          probe.status === 'online_cancellation_not_available' && shown.message === probe.message && probe.message.includes(howTo.club.address.line1)],
        ['MCP state: no cancellation written, version unchanged', probe.unchanged && same((await R.snap()).version, variantBefore.version) &&
          (await R.snap()).data.cancellations.length === variantBefore.data.cancellations.length && (await R.read('account.get')).membership.cancellation === null]],
      focus:'[data-refusal]'});
    await finish(R);

    // C-E2 already_effective: the clock passes the effective date of a pending cancellation.
    R = await fresh('cancel-effective');
    await R.goto(); await R.tab('cancel');
    await R.click('[data-action=continue-cancel]', 'cancel');
    before = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    call = R.lastCall('cancel.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before));
    const effId = idOf(pageEntry(ents, call), 'cxl-'), eff = effId && s.data.cancellations.find(x => x.cancellation_id === effId);
    await step(R, 'effective-pending', {row:'C-E2', page:P.cancel, state:'start', control:'Continue to cancel → Request cancellation',
      description:'A fresh run: a cancellation is pending, effective ' + longDate(eff.effective_on),
      checks:[['MCP state: ' + effId + ' pending, requested by the page', eff.state === 'pending' && byPage(ents, call, 'cancellation.requested')],
        ['The pending card shows Reverse', (await R.count('[data-action=reverse]')) === 1]],
      records:{cancellation:effId}, focus:'.lg-pending'});
    await R.advance(eff.effective_on + 'T09:00:00-07:00');
    const movedOn = await R.snap();
    await R.refresh('cancel');
    probe = await R.probe('cancel.quote', {}, false);
    shown = await R.refusal();
    ac = await R.read('account.get');
    await step(R, 'already-effective', {row:'C-E2', page:P.cancel, state:'error', control:'Clock ' + longDate(eff.effective_on) + ' (Infra) → Refresh',
      description:'After the effective date the Cancel page’s quote is refused with already_effective; the ended membership shows without Reverse',
      checks:[['The page shows already_effective with cancel.quote’s message', shown.code === 'already_effective' && probe.status === 'already_effective' && shown.message === probe.message],
        ['The card reads ended, as account.get says (' + (ac.membership.cancellation && ac.membership.cancellation.state) + '), with no Reverse', !!ac.membership.cancellation &&
          ac.membership.cancellation.state === 'effective' && (await R.attr('.lg-pending', 'data-state')) === 'effective' && (await R.count('[data-action=reverse]')) === 0],
        ['MCP state: unchanged since the clock move', same((await R.snap()).version, movedOn.version) && (await R.pageVersion()) === vstr(movedOn.version)]],
      records:{cancellation:effId}, focus:'[data-refusal]',
      reload:async () => [['After a browser reload the same banner and card, no Reverse', (await R.refusal()).code === 'already_effective' && (await R.count('[data-action=reverse]')) === 0]]});
    await finish(R);

    // C-E3: a desk check-in by Owen while the cancellation quote is open.
    R = await fresh('cancel-conflict');
    await R.goto(); await R.tab('cancel');
    cq = await R.read('cancel.quote');
    await R.click('[data-action=continue-cancel]', 'cancel');
    await step(R, 'cancel-quote-open', {row:'C-E3', page:P.cancel, state:'start', control:'Continue to cancel',
      description:'A fresh run: the cancellation quote is open',
      checks:[['The quote card carries cancel.quote’s quote ID', (await R.attr('[data-quote=cancel]', 'data-quote-id')) === cq.quote_id]],
      focus:'[data-quote=cancel]'});
    const ev5 = checkin('cancel', '2026-11-18T10:00:00-07:00');
    await R.event(ev5);
    const checked2 = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    await R.flush(); call = R.lastCall('cancel.request');
    await step(R, 'cancel-conflict', {row:'C-E3', page:P.cancel, state:'error', control:first(owen.name) + '’s desk check-in at ' + m.home_club.name + ' (Infra) → Request cancellation',
      description:'A desk check-in is recorded while the quote is open; Request cancellation shows the conflict instead of writing',
      checks:[['The page shows the conflict banner (stale_version) with Reload, the quote still open', (await R.count('[data-conflict][data-code=stale_version] [data-action=reload]')) === 1 &&
          (await R.attr('[data-quote=cancel]', 'data-quote-id')) === cq.quote_id],
        ['The page’s cancel.request carried the version it read and was answered stale_version', !!call && same(call.expected_version, R.meta.initial_version) && call.status === 'stale_version'],
        ['MCP state: the check-in is recorded by Infra; no cancellation written', checked2.data.checkins.some(c => c.checkin_id === ev5.payload.checkin_id) &&
          same((await R.snap()).version, checked2.version) && checked2.data.cancellations.every(x => x.state !== 'pending')]],
      records:{checkin:ev5.payload.checkin_id}, focus:'[data-conflict]'});
    await R.click('[data-conflict] [data-action=reload]', 'cancel');
    const keptC = await R.attr('[data-quote=cancel]', 'data-quote-id'), quotedC = await R.text('[data-quote=cancel] [data-quoted-at]');
    before = await R.snap();
    await R.click('[data-action=request-cancel]', 'cancel');
    call = R.lastCall('cancel.request'); s = await R.snap(); ents = R.entriesSince(s, R.lastSeqOf(before)); pe = pageEntry(ents, call);
    const c3Id = idOf(pe, 'cxl-'), c3 = c3Id && s.data.cancellations.find(x => x.cancellation_id === c3Id);
    const afterCE3 = s.version;
    // Every row of the four pages' sequences has a step.
    const covered = ROWS.filter(r => !steps.some(x => x.row === r) && r !== 'C-E3');
    await step(R, 'cancel-after-reload', {row:'C-E3', page:P.cancel, state:'result', control:'Reload → Request cancellation',
      description:'Reload keeps the quote with its quote ID; Request cancellation then makes exactly one pending cancellation',
      checks:[['Reload kept the quote and its quote ID, marked as quoted before the reload', keptC === cq.quote_id && /The page was reloaded/.test(quotedC)],
        ['MCP state: ' + c3Id + ' pending, made from the same quote ID; one pending cancellation in all', !!c3 && c3.state === 'pending' && c3.quote_id === cq.quote_id &&
          s.data.cancellations.filter(x => x.state === 'pending').length === 1],
        ['Activity: an agent entry cancellation.requested from the page’s request', byPage(ents, call, 'cancellation.requested')],
        ['Version moved by one revision', nextRev(before.version, afterCE3)],
        ['Every row of the four pages’ sequences (' + ROWS.length + ') has a step', covered.length === 0],
        ['The GUI-originated chain passed (receipt from Billing into Files’ upload form, same SHA-256)', !!chain && chain.status === 'passed'],
        ['No page errors, console errors, failed requests or broken pictures in any run', errors.length === 0],
        ['No internal IDs, enum names or raw dates on any Lungelot screen', steps.every(x => !x.leaks.length) && !(await scan(R)).length],
        ['No Lungelot screen is wider than the phone column (nothing scrolls sideways)', steps.every(x => !x.overflow)]],
      records:{cancellation:c3Id}, focus:'[data-flash]',
      reload:async () => [['After a browser reload the pending card, at the persisted version', (await R.attr('.lg-pending', 'data-state')) === 'pending' &&
        (await R.pageVersion()) === vstr(afterCE3)]]});
    await finish(R);

    // ================================================ report ================================================
    const pages = {};
    for (const [key, name] of [[P.membership, 'Membership and agreement'], [P.billing, 'Billing and receipts'], [P.freeze, 'Freeze'], [P.cancel, 'Cancel']]) {
      pages[key] = {name, status:'implemented', rows:[...new Set(steps.filter(x => x.page === key).map(x => x.row))], steps:steps.filter(x => x.page === key).length};
    }
    const rows = Object.fromEntries(ROWS.map(r => [r, {title:ROW_TITLES[r], steps:steps.filter(x => x.row === r).map(x => x.id)}]));
    const checks = steps.reduce((n, x) => n + x.checks.length, 0), failed = steps.reduce((n, x) => n + x.checks.filter(c => !c.passed).length, 0);
    const shotsCount = steps.length * 2;
    report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), app_revision:revision, node:process.version,
      browser:'Chromium ' + browser.version() + ' (Playwright 1.56.1, headless)', viewport:{width:390, height:844}, timezone:R.zone,
      screenshots:{screen_file:'the plain 390 x 844 viewport right after the step’s action, scrolled to the step’s element (a flash, banner, sheet or card)',
        file:'the full page; for a step with browser_reload, taken after the browser reload, so it shows the persisted state; while a sheet is open (full_page false), the 390 x 844 viewport from the top, because the sheet is fixed to the screen'},
      host:{host:'runtime/web/server.cjs', profile:'sandbox', started_by:'apps/lungelot/examples/web-demo.cjs serve(): a new run and state directory per sequence, the seed loaded over Infra with env.load_seed at its clock and its own bundle',
        runs:runs.map(x => ({...x, seed_sha256:sha(fs.readFileSync(path.join(appDir, x.seed)))}))},
      connections:{page:'the Host’s Agent MCP connection (client pale-business-web)', infra:'the run’s Infra client (env.snapshot, env.apply_event, env.advance_time)',
        agent:'lungelot-capture-agent (expected values from reads; the refused calls repeated for their exact messages are listed under setup)',
        files:'a second Host for Files 1.0.0 (apps.registry.json) with Nadia’s empty files account bound by apps/lungelot/' + BINDING + '; clients lungelot-capture-files-infra and lungelot-capture-files-agent'},
      rows, pages, gui_chain:chain, summary:{steps:steps.length, screenshots:shotsCount, checks, failed, page_errors:errors.length}, page_errors:errors,
      passed:failed === 0 && errors.length === 0, steps};
    const json = JSON.stringify(report, null, 2) + '\n';
    fs.writeFileSync(path.join(staging, 'gui-sequences.json'), json);
    const totals = shotsCount + ' screenshots, ' + checks + ' checks, ' + failed + ' failed, ' + errors.length + ' page errors';
    if (report.passed) {
      fs.mkdirSync(outDir, {recursive:true});
      for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
      for (const x of steps) for (const f of [x.file, x.screen_file]) fs.copyFileSync(path.join(shots, path.basename(f)), path.join(outDir, path.basename(f)));
      const target = path.join(outBase, 'gui-sequences.json'), tmp = target + '.tmp-' + process.pid;
      fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);
      console.log('PASS: ' + totals + ' -> ' + path.relative(root, outDir));
    } else {
      console.log('FAIL: ' + totals + '; evidence/ left unchanged (staged output kept)');
      for (const e of errors) console.log(e);
      process.exitCode = 1;
    }
  } finally {
    for (const close of closing.reverse()) await Promise.resolve().then(close).catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (!process.env.CAPTURE_STAGING && report && report.passed) fs.rmSync(staging, {recursive:true, force:true});
  }
}
if (require.main === module) run().catch(e => {console.error(scrub(e && e.stack || e)); process.exitCode = 1;});
module.exports = {run};
