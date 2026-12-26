'use strict';
// Browser acceptance for Second Draft's business page on the public PALE Web Host (contribution/gui.json, pale.web v1).
// It drives the page with real clicks in Chromium and checks each result through separate connections to the same run:
// an Agent client for business reads and writes, plus Infra to load a disposable fixture.
// The ordered screenshots and report.json are indexed by evidence/README.md.
//
//   npm ci && npx playwright install chromium            (once, at the PALE checkout root)
//   node apps/second-draft/tests/web.browser.cjs [--out DIR]
//
// Default output: .artifacts/web/second-draft/ at the checkout root. Exit 0 only when every check passes.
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

const T = 'second-draft.', NOW = '2027-03-08T09:00:00-05:00', BROWSER_ZONE = 'Asia/Tokyo';
const DESKTOP = {width: 1280, height: 900}, MOBILE = {width: 390, height: 844};
const outAt = process.argv.indexOf('--out');
const OUT = path.resolve(outAt > 0 ? process.argv[outAt + 1] : path.join(ROOT, '.artifacts/web/second-draft'));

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
const report = {schema: 'second-draft.web-acceptance.v2', checked_at: new Date().toISOString(), node: process.version, browser: null,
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
  const infra = await open('infra', 'second-draft-web-acceptance', 'sandbox');
  if (fixture !== 'minimal') {
    const dir = path.join(APP, 'fixtures/students', fixture), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'acceptance-' + fixture,
      data: read('seed.json'), binding: read('binding.json'), bundle: {dataset: read('dataset.json'), catalog: read('catalog.json'), blobs: {}}, virtual_now: NOW});
    assert.equal(loaded.status, 'ready', fixture + ': ' + (loaded.message || ''));
  }
  const host = await start({app: p.app, registry: p.registry, stateDir, run});
  const agent = await open('agent', 'second-draft-web-acceptance-agent');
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
  const id={assignment_id:'engl-e2'};
  await snap('assignments','Open assignments','Courses, policies, due dates and status');
  await nav('Document');await snap('document','Open essay','Highlighted quotations and anchored feedback');
  ok('Passages contain real quotes',await page.locator('mark').count()>0);
  const card=page.locator('.comment').first();
  await card.locator('summary').click();
  const note='<img src=x onerror="window.injected=true"> Please see my note.';
  await field('reply').fill(note);
  await interrupt('comments.reply');await click('Send reply');await alert('interrupted');await click('Send reply');await saved('Reply sent');
  await page.reload();await ready(page);
  ok('Reply persisted exactly once after retry',(await read(s.agent,'comments.list',id)).comments.flatMap(c=>c.replies).filter(r=>r.text===note).length===1);
  ok('User data is displayed as text',await page.getByText(note,{exact:false}).count()===1&&!await page.evaluate(()=>!!window.injected));
  await click('Mark addressed');await saved('addressed');await field('status').selectOption('addressed');
  await page.locator('.comment[data-state=addressed]').waitFor();await ready(page);
  ok('Filter isolates the addressed thread',await page.locator('.comment').count()===1);
  await snap('addressed','Mark addressed and filter','Only addressed feedback is visible');
  await click('Reopen');await saved('reopened');await field('status').selectOption('all');await ready(page);
  await page.getByText('Suggest a change',{exact:true}).first().click();
  await field('quote').fill('the');await field('replacement').fill('a');await click('Send suggestion');await alert('exactly once');
  await snap('ambiguous','Suggest an ambiguous edit','Quote must be unique');
  await field('quote').fill('Last month');await field('replacement').fill('In February');await click('Send suggestion');await saved('Suggestion sent');
  ok('Suggestion is pending',(await read(s.agent,'drafts.get',id)).suggestions.at(-1).status==='pending');
  await snap('suggested','Send a suggestion','Awaiting student review');
  await page.getByText('Edit directly',{exact:true}).first().click();
  const edit=field('paragraph');await edit.fill((await edit.inputValue()).replace('Last month','Last winter'));
  await click('Save new version');await saved('New version saved');
  ok('Edit persisted, old suggestion stale',(await read(s.agent,'drafts.get',id)).suggestions.at(-1).status==='stale');
  await page.getByText('Suggest a change',{exact:true}).first().click();
  await field('quote').fill('business owners');await click('Send suggestion');
  await page.locator('.suggestion-card').filter({hasText:'Delete these words'}).waitFor();await ready(page);
  ok('An empty replacement suggests deleting the words',(await read(s.agent,'drafts.get',id)).suggestions.at(-1).replacement==='');
  await nav('Versions');await snap('diff','Compare the versions','The changed paragraph has before and after text');
  ok('Two saved versions',await page.locator('.version').count()===2);
  await nav('Checklist');await snap('empty','Open checklist','No saved checklist');
  const button=label=>page.getByRole('button',{name:label,exact:true});
  ok('Checklist buttons that cannot act yet are disabled with a reason',await button('Move up').isDisabled()&&await button('Remove').isDisabled()
    &&await button('Move up').getAttribute('title')==='This is already the first item.');
  await field('item').fill('   ');await click('Save checklist');await alert('Enter some text');
  ok('A blank checklist item is not saved',(await read(s.agent,'checklist.get',id)).checklist===null);
  await field('item').fill('Identify the claim in the opening.');
  await page.getByText('Rubric criteria',{exact:true}).click();await page.locator('details[open] input').first().check();
  await click('Add item');await page.locator('[name=item]').last().fill('Check evidence.');
  await click('Save checklist');await saved('Checklist saved');
  ok('Checklist and criteria persist',(await read(s.agent,'checklist.get',id)).checklist.items[0].criterion_ids[0]==='thesis');
  await snap('checklist','Save two revisions','Checklist has ordered items');
  await button('Move up').nth(1).click();
  ok('The new first item can no longer move up',await button('Move up').first().isDisabled()&&await button('Move up').nth(1).isEnabled());
  const reordered=page.waitForResponse(r=>r.request().postData()?.includes(T+'checklist.save'));
  await click('Save checklist');await reordered;
  ok('The new order is saved',(await read(s.agent,'checklist.get',id)).checklist.items.map(i=>i.text).join('|')==='Check evidence.|Identify the claim in the opening.');
  await nav('Messages');
  const thread=async()=>(await read(s.agent,'messages.list',{course_id:'engl-110'})).messages.length, sent=await thread();
  await field('message').fill('   ');await click('Send message');await alert('Enter some text');
  ok('A blank message is not sent',await thread()===sent);
  await field('message').fill('Could I ask about the evidence criterion?');
  await write(s.agent,'messages.send',{course_id:'engl-110',text:'Question from another session.'},'other-client');
  await click('Send message');await alert('Refresh');await snap('stale','Send after a concurrent change','Stale form refused');
  await click('Refresh');await page.locator('.entry').filter({hasText:'Question from another session.'}).waitFor();
  await field('message').fill('Could I ask about the evidence criterion?');await click('Send message');await saved('Message sent');
  await snap('messages','Send message','Course thread updated');
  await nav('Submission');await click('Submit version');await saved('Submitted version 2');
  ok('Submission names the latest version',(await read(s.agent,'assignments.list')).assignments.find(a=>a.id===id.assignment_id).submissions.at(-1).version_id===(await read(s.agent,'drafts.get',id)).draft.id);
  await snap('submitted','Confirm version 2','Submission receipt');
  await click('Submit version');await alert('already saved');
  ok('Submitting the same version again adds nothing',(await read(s.agent,'assignments.list')).assignments.find(a=>a.id===id.assignment_id).submissions.length===1);
  await page.goBack();await ready(page);await page.goForward();await ready(page);
  ok('Forward returns to submission',await page.locator('main').getAttribute('data-page')==='submit');
}

async function secondStudent({page,s,ok,nav,field,snap}) {
  await snap('assignments','Open Marcus’s assignments','Different courses and assistant rules');
  await nav('Document');
  const courses=(await read(s.agent,'assignments.list')).assignments;
  const index=courses.findIndex(x=>x.id!==courses.at(-1).id);
  await field('assignment').selectOption(courses[index].id);
  await page.waitForFunction(id=>location.hash.includes('assignment='+id),courses[index].id);
  await ready(page);
  ok('Changing the assignment opens the selected essay',await page.locator('.mast h2').first().textContent()===courses[index].title);
  await snap('previous','Switch essays','Returned paper and corresponding course policy');
  await nav('Checklist');
  ok('Navigation keeps the selected assignment',await field('assignment').inputValue()===courses[index].id);
}

(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const browser=await chromium.launch({headless:true});
  report.browser=browser.version();
  try {
    await exercise(browser,'priya',flows);
    await exercise(browser,'marcus',secondStudent);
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
