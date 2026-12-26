'use strict';
// Browser acceptance for Milepost's business page on the public PALE Web Host (contribution/gui.json, pale.web v1).
// It drives the page with real clicks in Chromium and checks each result through separate connections to the same run:
// an Agent client for business reads and writes, plus Infra to load a disposable fixture.
// The ordered screenshots and report.json are indexed by evidence/README.md.
//
//   npm ci && npx playwright install chromium            (once, at the PALE checkout root)
//   node apps/milepost/tests/web.browser.cjs [--out DIR]
//
// Default output: .artifacts/web/milepost/ at the checkout root. Exit 0 only when every check passes.
// The browser runs in Asia/Tokyo on purpose: the page must show the student's New York times, not the browser's.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const APP = path.resolve(__dirname, '..');
function checkoutRoot() {
  for (let dir = APP; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return dir;
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout.');
  }
}
const ROOT = process.env.PALE_RUNTIME ? path.resolve(process.env.PALE_RUNTIME) : checkoutRoot();
const {prepare} = require(path.join(ROOT, 'runtime/prepare.cjs'));
const {start} = require(path.join(ROOT, 'runtime/web/server.cjs'));
const {Client} = require(path.join(ROOT, 'runtime/client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [ROOT]}));

const T = 'milepost.', NOW = '2027-03-01T09:00:00-05:00', BROWSER_ZONE = 'Asia/Tokyo';
const DESKTOP = {width: 1280, height: 900}, MOBILE = {width: 390, height: 844};
const outAt = process.argv.indexOf('--out');
const OUT = path.resolve(outAt > 0 ? process.argv[outAt + 1] : path.join(ROOT, '.artifacts/web/milepost'));

// ---- Report.
function digestWithoutEvidence(dir) {
  const hash = crypto.createHash('sha256');
  (function walk(d, rel) {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!rel && e.name === 'evidence') continue;
      const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(p, r);
      else hash.update(r + '\0' + crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') + '\n');
    }
  })(dir, '');
  return hash.digest('hex');
}
function git(...args) { try { return execFileSync('git', ['-C', APP, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; } }
const pending = git('status', '--porcelain', '--', '.', ':!evidence');
const report = {schema: 'milepost.web-acceptance.v2', checked_at: new Date().toISOString(), node: process.version, browser: null,
  browser_time_zone: BROWSER_ZONE, viewports: {desktop: DESKTOP, mobile: MOBILE},
  app: {path: path.relative(ROOT, APP), digest_without_evidence: digestWithoutEvidence(APP), git_head: git('rev-parse', 'HEAD'),
    uncommitted_app_files: pending === null ? null : pending.split('\n').filter(Boolean).length},
  host: {path: 'runtime/web', last_commit: git('log', '-1', '--format=%H', '--', path.join(ROOT, 'runtime/web'))},
  checks: [], steps: [], console_resource_errors: [], passed: false};
function check(run, name, ok, detail) {
  report.checks.push({run, name, passed: !!ok, ...(detail === undefined ? {} : {detail})});
  assert.ok(ok, `${run}: ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`);
  console.log(`  ok  ${run}: ${name}`);
}
function shooter(page, run) {
  let n = 0;
  return async (name, workflow, action, observed, {full = false} = {}) => {
    const vp = page.viewportSize(), file = `${run}-${vp.width < 600 ? 'mobile' : 'desktop'}-${String(++n).padStart(2, '0')}-${name}.png`;
    await page.screenshot({path: path.join(OUT, file), fullPage: full});
    report.steps.push({file, run, viewport: vp, address: new URL(page.url()).hash, workflow, action, observed});
  };
}

// ---- Run setup: a disposable registry and state, the fixture loaded by Infra, then the Host on the same run.
async function session(fixture, run) {
  const p = prepare(APP), stateDir = path.join(p.root, 'state');
  const open = async (role, label, profile) => { const c = new Client(p.app, role, run, stateDir, label, {registry: p.registry, ...(profile ? {initialProfile: profile} : {})}); await c.initialize(); return c; };
  const infra = await open('infra', 'milepost-web-acceptance', 'sandbox');
  if (fixture !== 'minimal') {
    const dir = path.join(APP, 'fixtures/students', fixture), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'acceptance-' + fixture,
      data: read('seed.json'), binding: read('binding.json'), bundle: {dataset: read('dataset.json'), catalog: read('catalog.json'), blobs: {}}, virtual_now: NOW});
    assert.equal(loaded.status, 'ready', fixture + ': ' + (loaded.message || ''));
  }
  const host = await start({app: p.app, registry: p.registry, stateDir, run});
  const agent = await open('agent', 'milepost-web-acceptance-agent');
  return {infra, agent, host, async close() { await agent.close(); await host.close(); await infra.close(); p.cleanup(); }};
}
async function read(agent, name, args = {}) {
  const r = await agent.call(T + name, args);
  assert.equal(r.status, 'ok', name + ': ' + (r.message || r.status));
  return r;
}
async function write(agent, name, args, id) {
  const version = (await read(agent, 'preferences.get')).version;
  const r = await agent.call(T + name, {...args, expected_version: version, request_id: id});
  assert.equal(r.status, 'committed', name + ': ' + (r.message || r.status));
  return r;
}

const ready=page=>page.waitForFunction(()=>document.querySelector('#app')?.getAttribute('aria-busy')==='false'
  && document.querySelector('#app').dataset.route===location.hash && document.querySelector('main[data-page]'));
async function exercise(browser,person,work) {
  const s=await session(person,person);
  const ctx=await browser.newContext({viewport:DESKTOP,timezoneId:BROWSER_ZONE});
  const page=await ctx.newPage(),shot=shooter(page,person),problems=[];
  page.setDefaultTimeout(10000);
  page.on('dialog',d=>d.accept());
  page.on('pageerror',e=>problems.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))problems.push(m.text());});
  const ok=(label,good)=>check(person,label,good);
  const field=name=>page.locator('[name="'+name+'"]').first();
  const click=label=>page.getByRole('button',{name:label,exact:true}).first().click();
  const nav=async label=>{await page.locator('nav').getByRole('link',{name:label,exact:true}).click();await ready(page);};
  const snap=async (slug,action,observed)=>shot(slug,await page.locator('main').getAttribute('data-page'),action,observed);
  const saved=async (what)=>{await page.getByRole('status').filter({hasText:what}).first().waitFor();await ready(page);};
  const alert=what=>page.locator('[role=alert]:visible').filter({hasText:what}).first().waitFor();
  async function interrupt(operation) {
    const handler=async r=>{
      if(r.request().postDataJSON().name!==T+operation) return r.continue();
      const applied=await r.fetch();
      assert.equal((await applied.json()).status,'committed');await r.abort('failed');await page.unroute('**/api/call',handler);
    };
    await page.route('**/api/call',handler);
  }
  try {
    await page.goto(s.host.accessUrl);await ready(page);
    const tools=await page.evaluate(async()=> (await (await fetch('/api/tools')).json()).tools.map(t=>t.name));
    ok('Only declared business tools are available',tools.every(n=>n.startsWith(T))&&tools.length===require('../tools.json').length);
    ok('The access token is removed',!page.url().includes('access='));
    ok('The clock uses the student zone in a Tokyo browser',(await page.locator('header').textContent()).includes('New York'));
    await work({page,s,ok,field,click,nav,snap,saved,alert,interrupt});
    const denied=await page.evaluate(async name=>{
      const {csrf}=await (await fetch('/session')).json();
      const post=async(op,key)=> (await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':key},body:JSON.stringify({name:op,arguments:{}})})).status;
      return Promise.all([post('env.snapshot',csrf),post('calendar.list',csrf),post(name,'')]);
    },T+'preferences.get');
    ok('Management, cross-app and tokenless calls refused',denied.every(n=>n===403));
    await page.setViewportSize(MOBILE);
    for(const label of await page.locator('nav a').allTextContents()) {
      await nav(label);
      const address=page.url(), view=await page.locator('main').getAttribute('data-page');
      await page.reload();await ready(page);
      ok(label+' reopens from its address',page.url()===address&&await page.locator('main').getAttribute('data-page')===view);
      ok(label+' fits at 390 px',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await snap(label.toLowerCase().replaceAll(' ','-'),'Open '+label,'Mobile view');
    }
    ok('No unhandled errors',!problems.length);
  } catch(e) {
    console.error(problems,await page.locator('body').innerText().then(t=>t.slice(0,700)));
    await page.screenshot({path:path.join(OUT,'failure.png')});throw e;
  } finally {await ctx.close();await s.close();}
}

async function flows({page,s,ok,field,click,nav,snap,saved,alert,interrupt}) {
  await snap('overview','Open overview','Upcoming assessments, skill levels and rules');
  await nav('Skills'); await snap('skills','Browse units','Skills and their last practice dates');
  await page.locator('main a').filter({hasText:'Log practice'}).first().click();await ready(page);
  const url=page.url();await page.goBack();await ready(page);await page.goForward();await ready(page);
  ok('Skill selection survives history navigation',page.url()===url);
  const before=(await read(s.agent,'practice.list')).sessions.length;
  await field('end').fill('2027-03-02T08:00');await click('Log practice');await alert('End practice');
  await snap('future','Report future practice','Refused');
  await field('end').fill('2027-03-01T09:00');
  await interrupt('practice.record');await click('Log practice');await alert('interrupted');
  await click('Log practice');await saved('Practice recorded');
  await page.reload();await ready(page);
  const sessions=(await read(s.agent,'practice.list')).sessions;
  ok('Lost response and retry produced one session at the student time',sessions.length===before+1&&Date.parse(sessions.at(-1).ended_at)===Date.parse(NOW));
  await snap('logged','Submit and reload','Recorded practice is removable');
  await click('Log practice');await alert('overlap');
  await snap('overlap-session','Submit an overlapping session','The practice log is unchanged');
  await click('Remove');await saved('removed');
  ok('Practice removal persists',(await read(s.agent,'practice.list')).sessions.length===before);
  await nav('Study plan');await snap('plan','Open study plan','History is read only and planned blocks are editable');
  await field('start').fill('2027-02-28T07:00');await click('Add block');await alert('future');
  await snap('past-start','Try a past start','Only future study time is accepted');
  await field('start').fill('2027-03-03T07:00');await click('Add block');await saved('block added');
  await snap('planned','Add block','Targets projected for the chosen assessment');
  const newBlock=(await read(s.agent,'plan.list')).blocks.find(b=>b.status==='planned');
  ok('Block can be read through MCP',!!newBlock);
  await field('start').fill('2027-03-03T07:00');await click('Add block');await alert('overlap');
  await snap('overlap-block','Try an overlapping block','The shared plan still has a single new block');
  await page.getByRole('link',{name:'Edit',exact:true}).first().click();await ready(page);
  await field('minutes').fill('48');await click('Save changes');await saved('updated');
  ok('Edit updates duration',(await read(s.agent,'plan.list')).blocks.find(b=>b.id===newBlock.id).minutes===48);
  await field('exam').selectOption({index:0});await page.getByText(/Past assessments have/).waitFor();
  await snap('past','Choose a past test','Past tests cannot be projected');
  await write(s.agent,'plan.update_block',{id:newBlock.id,patch:{minutes:39}},'other-client');
  await click('Remove');await alert('Refresh');await snap('stale','Remove a changed block','The stale write is rejected');
  await click('Refresh');await page.getByText(/39 min/).first().waitFor();
  await click('Remove');await saved('Block removed');
  ok('Removed block no longer exists',!(await read(s.agent,'plan.list')).blocks.some(b=>b.id===newBlock.id));
  await snap('empty','Remove last planned block','No upcoming blocks');
}

async function secondStudent({page,s,ok,nav,field,click,snap,alert,saved}) {
  await snap('overview','Open Maya’s overview','Evening hours and her own mastery levels');
  await nav('Study plan');
  const before=(await read(s.agent,'plan.list')).blocks.length;
  for(const start of ['2027-03-14T02:30','2027-11-07T01:30']) {
    await field('start').fill(start);await click('Add block');await alert('skipped or repeated');
  }
  ok('Neither missing nor ambiguous local times are saved',(await read(s.agent,'plan.list')).blocks.length===before);
  await field('start').fill('2027-03-15T19:00');await click('Add block');await saved('block added');
  ok('After the DST change a 7 PM block starts at 23:00 UTC',(await read(s.agent,'plan.list')).blocks.some(
    b=>Date.parse(b.start)===Date.parse('2027-03-15T23:00:00Z')));
  await snap('evening','Add an evening block after DST begins','Student-local time retained after save');
}

(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const browser=await chromium.launch({headless:true});
  report.browser=browser.version();
  try {
    await exercise(browser,'daniel',flows);
    await exercise(browser,'maya',secondStudent);
    await exercise(browser,'minimal',async ({page,ok})=>{
      ok('Minimal fixture opens without a full student account',await page.locator('main h1').count()===1);
    });
    report.passed=true;
  } catch(e) {
    console.error(e);report.error=e.message;process.exitCode=1;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report.checks.length+' checks, '+report.steps.length+' captures.');
  }
})();
