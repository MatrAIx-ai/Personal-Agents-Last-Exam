#!/usr/bin/env node
'use strict';
// Usage: node apps/benchline/tests/browser.cjs [--report FILE] [--evidence DIR]. Without Playwright or a browser it prints SKIP and exits 77.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const SKIPPED = 77;
const DIR = path.resolve(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  if (!['--report', '--evidence'].includes(process.argv[i]) || !process.argv[i + 1]) { console.error('Usage: node tests/browser.cjs [--report FILE] [--evidence DIR]'); process.exit(2); }
  args[process.argv[i].slice(2)] = path.resolve(process.argv[i + 1]);
}
let chromium, startBenchline, Client;
try { ({chromium} = require('playwright')); }
catch { console.log('SKIP: the pinned Playwright package is not installed. Run npm ci at the repository root.'); process.exit(SKIPPED); }
try {
  ({startBenchline} = require('../examples/web.cjs'));
  const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.resolve(DIR, '../../runtime');
  ({Client} = require(path.join(runtime, 'client.cjs')));
} catch (e) { console.log('SKIP: the public runtime is not available (' + e.message + '). Run inside the PALE checkout or set PALE_RUNTIME_ROOT.'); process.exit(SKIPPED); }

const read = file => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const checks = [], consoleNotes = [];
let current = '';
function check(name, condition, got) {
  checks.push({name: current + name, status: condition ? 'passed' : 'failed'});
  if (!condition) throw new Error(current + name + (got === undefined ? '' : '\n  got: ' + JSON.stringify(got).slice(0, 600)));
}

async function launch() {
  const options = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) options.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  else if (process.env.BENCHLINE_BROWSER_CHANNEL) options.channel = process.env.BENCHLINE_BROWSER_CHANNEL;
  return chromium.launch(options);
}

async function open(browser, {profile = 'sandbox', viewport, label, data = 'fixture'}) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchline-browser-'));
  const host = await startBenchline({run: 'browser-' + label, stateDir, profile, data});
  const infra = new Client('benchline', 'infra', host.run, stateDir, 'benchline-browser-infra', {registry: host.registry});
  const agent = new Client('benchline', 'agent', host.run, stateDir, 'benchline-browser-readback', {registry: host.registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport, timezoneId: 'Asia/Tokyo', acceptDownloads: true});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy="false"] main').waitFor();
  const t = {host, infra, agent, page, context, errors, stateDir, viewport, mobile: viewport.width < 600};
  t.get = async (name, a = {}) => { const r = await agent.call('benchline.' + name, a); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r)); return r; };
  t.snapshot = async () => (await infra.call('env.snapshot')).snapshot;
  t.version = async () => (await infra.call('env.snapshot')).version;
  t.event = async (event) => { const r = await infra.call('env.apply_event', {expected_version: await t.version(), event}); assert.equal(r.status, 'committed', JSON.stringify(r)); return r; };
  t.advance = async (iso) => { const r = await infra.call('env.advance_time', {expected_version: await t.version(), virtual_now: iso, request_id: 'adv-' + iso.replace(/\W/g, '')}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
  t.clean = async (where) => { const text = await page.locator('main').innerText(); check('no null, undefined, NaN or developer text in the page text of ' + where, !/\b(null|undefined|NaN)\b|\[object Object\]|inputSchema|observed version/.test(text), text.match(/.{0,40}(\b(null|undefined|NaN)\b|\[object Object\]|inputSchema|observed version).{0,20}/)?.[0]); };
  t.labels = async (where) => {
    const empty = await page.evaluate(() => [...document.querySelectorAll('main td')].filter(td => td.offsetParent && !['none', 'normal', '""'].includes(getComputedStyle(td, '::before').content) && !td.innerText.trim()).map(td => td.getAttribute('data-label')));
    check('every visible label on ' + where + ' has a value', empty.length === 0, empty);
  };
  t.go = async (route) => {
    await page.goto(host.url + route); await t.settled(); await t.clean(route);
    const text = await page.locator('main').innerText();
    check('no record ID or enum name in the page text of ' + route, !/\b(job|cfg|proto|tbl)-[a-z0-9]|\b[a-z]+_[a-z_]+\b/.test(text), text.match(/.{0,30}(\b(job|cfg|proto|tbl)-[a-z0-9]+|\b[a-z]+_[a-z_]+\b).{0,10}/)?.[0]);
    const attrs = await page.evaluate(() => [...document.querySelectorAll('*')].flatMap(n => [...n.attributes].filter(a => ['null', 'undefined', 'NaN'].includes(a.value)).map(a => n.tagName + ' ' + a.name)));
    check('no attribute is "null", "undefined" or "NaN" on ' + route, attrs.length === 0, attrs);
    if (t.mobile) await t.labels(route);
  };
  t.settled = async () => { await page.locator('#app[aria-busy="false"] main').waitFor(); await page.waitForTimeout(80); };
  t.text = async (locator = page.locator('main')) => (await locator.innerText()).replace(/\s+/g, ' ');
  t.close = async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  const shotNo = {};
  const seen = new Map();
  t.shot = async (folder, name, focus, sameAs = []) => {
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    if (focus) await focus.scrollIntoViewIfNeeded().catch(() => {});
    shotNo[folder] = (shotNo[folder] || 0) + 1;
    const file = String(shotNo[folder]).padStart(2, '0') + '-' + name;
    const bytes = await page.screenshot({path: path.join(dir, file + '.jpg'), type: 'jpeg', quality: 72});
    const hash = require('node:crypto').createHash('sha256').update(bytes).digest('hex'), earlier = seen.get(hash);
    check('picture ' + folder + '/' + file + ' differs from every earlier picture, unless it is declared the same', !earlier || sameAs.includes(earlier), earlier);
    if (!earlier) seen.set(hash, folder + '/' + file);
  };
  t.saveJson = (folder, name, value) => {
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  };
  return t;
}

const row = (t, id) => t.page.locator(`tr[data-job="${id}"]`);
const button = (t, name) => t.page.getByRole('button', {name, exact: true});
async function queueWorkflow(t) {
  current = 'W1 queue: ';
  await t.go('/jobs');
  const usage = (await t.get('usage.summary')).usage;
  const active = j => ['queued', 'held', 'running'].includes(j.state);
  const mine = (await t.get('jobs.list', {start: '2026-12-01', end: '2026-12-31', owner_person_id: 'person-nadia'})).items.filter(active);
  await t.shot('1-queue', 'start-your-jobs');
  check('the queue opens on your active jobs of this period, as jobs.list reads them', await t.page.locator('tbody tr').count() === mine.length, mine.length);
  check('the allocation strip shows usage.summary', (await t.text(t.page.locator('.alloc-strip'))).includes('Used ' + usage.used.toLocaleString('en-US')) && (await t.text(t.page.locator('.alloc-strip'))).includes('Over by ' + usage.shares[0].overdrawn_hours));
  await t.page.getByLabel('Owner').selectOption('all'); await t.settled();
  const all = (await t.get('jobs.list', {start: '2026-12-01', end: '2026-12-31'})).items.filter(active);
  check('the owner filter All jobs lists every active job of the period', await t.page.locator('tbody tr').count() === all.length && t.page.url().includes('owner=all'));
  await t.page.getByLabel('State').selectOption('queued'); await t.settled();
  const queued = all.filter(j => j.state === 'queued');
  await t.shot('1-queue', 'filtered-all-queued', t.page.locator('tbody tr').first());
  check('the state filter keeps only queued jobs', await t.page.locator('tbody tr').count() === queued.length && (await t.page.locator('tbody .badge').allInnerTexts()).every(x => x === 'Queued'));
  await t.page.goBack(); await t.settled();
  check('Back returns to the previous filter', t.page.url().includes('owner=all') && !t.page.url().includes('state='));
  await t.page.goForward(); await t.settled();
  check('Forward returns to the state filter', t.page.url().includes('state=queued'));
  await row(t, 'job-0150').getByRole('link').first().click(); await t.settled();
  await t.shot('1-queue', 'labmate-job-read-only');
  check("a labmate's job opens read only: no Hold or Cancel", (await t.text()).includes('only the owner can change it') && await t.page.getByRole('button', {name: /^(Hold|Cancel|Release)$/}).count() === 0);
  await t.go('/jobs/job-a0022');
  const job = (await t.get('jobs.get', {id: 'job-a0022'}));
  await t.shot('1-queue', 'my-job-history-and-result', t.page.locator('.split-side .panel').first());
  check('a completed job shows its history and its result metric', (await t.text()).includes('Completed') && (await t.text()).includes(job.result.metrics.accuracy.toFixed(3)) && await t.page.locator('.timeline li').count() === job.job.history.length + (job.job.starts_at ? 1 : 0) + (job.job.ends_at ? 1 : 0));
  await t.page.reload(); await t.settled();
  await t.shot('1-queue', 'after-reload', t.page.locator('.timeline'), ['1-queue/04-my-job-history-and-result']);
  check('reload returns the same job page', (await t.text()).includes(job.result.metrics.accuracy.toFixed(3)));
  t.saveJson('1-queue', 'mcp-readback-job-a0022', {tool: 'benchline.jobs.get', arguments: {id: 'job-a0022'}, state: job.job.state, charged_hours: job.job.charged_hours, result: job.result.metrics, version: job.version});
  current = 'W1 queue: ';
  await t.go('/jobs?owner=person-ines&state=interrupted');
  await t.shot('1-queue', 'empty-filter', t.page.locator('.empty'));
  check('a filter with no match shows the empty state', (await t.text()).includes('No jobs match these filters.'));
}

async function holdWorkflow(t) {
  current = 'W3 hold, release, cancel: ';
  await t.go('/jobs');
  await t.shot('3-hold-release-cancel', 'start-queued', row(t, 'job-a0024'), ['1-queue/01-start-your-jobs']);
  let dropped = false, ids = [];
  await t.page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'benchline.jobs.hold') ids.push(body.arguments.request_id);
    if (!dropped && body.name === 'benchline.jobs.hold') { dropped = true; await route.fetch(); await route.abort('failed'); }
    else await route.continue();
  });
  await row(t, 'job-a0024').getByRole('button', {name: 'Hold job a0024'}).click(); await t.settled();
  await t.page.unroute('**/api/call');
  await t.shot('3-hold-release-cancel', 'held', row(t, 'job-a0024'));
  let j = (await t.get('jobs.get', {id: 'job-a0024'})).job;
  check('Hold commits once although the first reply was lost: the retry reused its request ID', dropped && ids.length === 2 && ids[0] === ids[1] && j.history.filter(h => h.action === 'jobs.hold').length === 1);
  check('the held job reads Held by you and reserves nothing, on the page and through MCP', j.state === 'held' && j.hold_reason === 'agent' && j.reserved_hours === 0 && (await t.text(row(t, 'job-a0024'))).includes('Held by you'));
  await row(t, 'job-a0024').getByRole('button', {name: 'Release job a0024'}).click(); await t.settled();
  j = (await t.get('jobs.get', {id: 'job-a0024'})).job;
  await t.shot('3-hold-release-cancel', 'released', row(t, 'job-a0024'));
  check('Release puts the job back in the queue', j.state === 'queued' && (await t.text(row(t, 'job-a0024'))).includes('Queued'));
  await row(t, 'job-a0024').getByRole('button', {name: 'Cancel job a0024'}).click();
  const dialog = t.page.getByRole('dialog');
  await dialog.waitFor();
  await t.shot('3-hold-release-cancel', 'cancel-confirmation');
  const v0 = await t.version();
  await dialog.getByRole('button', {name: 'Back'}).click();
  const v1 = await t.version(), still = await t.get('jobs.get', {id: 'job-a0024'});
  check('Back in the confirmation writes nothing: the run version and the job are unchanged', JSON.stringify(v0) === JSON.stringify(v1) && still.job.state === 'queued');
  t.saveJson('3-hold-release-cancel', 'mcp-readback-cancel-back', {action: 'Cancel job a0024, then Back', version_before: v0, version_after: v1, tool: 'benchline.jobs.get', state: still.job.state, history: still.job.history});
  await row(t, 'job-a0024').getByRole('button', {name: 'Cancel job a0024'}).click();
  await t.page.getByRole('dialog').getByRole('button', {name: 'Cancel job'}).click(); await t.settled();
  await t.shot('3-hold-release-cancel', 'cancelled');
  check('a cancelled job leaves the Active view', await row(t, 'job-a0024').count() === 0);
  await t.go('/jobs?state=all'); await t.page.reload(); await t.settled();
  await t.shot('3-hold-release-cancel', 'after-reload', row(t, 'job-a0024'));
  j = (await t.get('jobs.get', {id: 'job-a0024'})).job;
  check('Cancel after the confirmation: Cancelled on the page after reload and through MCP', j.state === 'cancelled' && (await t.text(row(t, 'job-a0024'))).includes('Cancelled'));
  t.saveJson('3-hold-release-cancel', 'mcp-readback-job-a0024', {tool: 'benchline.jobs.get', arguments: {id: 'job-a0024'}, state: j.state, history: j.history});
}

// A Check for 1 GPU x 12 h answers late, after the form changed to 2 GPUs: its answer or error must never show.
async function lateCheck(t, fill, kind) {
  const saved = current; current = 'W2 submit, late Check (' + kind + '): ';
  await fill();
  let release, held = false;
  const gate = new Promise(r => { release = r; });
  await t.page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (!held && body.name === 'benchline.jobs.estimate' && body.arguments.gpus === 1) {
      held = true; const response = await route.fetch(); await gate;
      if (kind === 'error') await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'error', message: 'late failure'})});
      else await route.fulfill({response});
    } else await route.continue();
  });
  await t.page.locator('.check-result').evaluate(n => { window.__checkTexts = []; new MutationObserver(() => window.__checkTexts.push(n.innerText)).observe(n, {childList: true, subtree: true, characterData: true}); });
  await button(t, 'Check').click();
  await t.page.getByLabel('GPUs').fill('2');
  const late = t.page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.name === 'benchline.jobs.estimate');
  release(); await late; await t.page.waitForTimeout(300);
  await t.page.unroute('**/api/call');
  const shown = await t.page.evaluate(() => window.__checkTexts.join(' | '));
  check('the late answer for 1 GPU never shows: no 12 GPU-h, no error, the panel still asks for a fresh Check', !/12 GPU-h|late failure|Check failed/.test(shown) && (await t.text(t.page.locator('.check-result'))).includes('Press Check') && !(await button(t, 'Check').isDisabled()), shown);
  check('no field is marked from the late answer', await t.page.locator('form [aria-invalid="true"]').count() === 0);
  await button(t, 'Check').click(); await t.page.locator('.check-result .estimate').waitFor();
  const fresh = (await t.get('jobs.estimate', {id: 'cfg-vit-s16-v3', seed: 3, partition_id: 'gpu-a', gpus: 2, time_limit_hours: 12, protocol_id: 'proto-subj-v4', hold: false})).estimate;
  const text = await t.text(t.page.locator('.check-result'));
  check('a fresh Check for 2 GPUs shows 24 GPU-h, as jobs.estimate says', fresh.reserve_hours === 24 && text.includes('Reserves 24 GPU-h'), text);
  current = saved;
}

async function submitWorkflow(t) {
  current = 'W2 submit: ';
  await t.go('/submit');
  await t.shot('2-submit-and-result', 'start-form');
  const fill = async ({config = 'cfg-vit-s16-v3', seed = 3, partition = 'gpu-a', gpus = 1, limit = 12, protocol = 'proto-subj-v4', hold = false} = {}) => {
    await t.page.getByLabel('Config').selectOption(config); await t.page.getByLabel('Seed').fill(String(seed));
    await t.page.getByLabel('Partition').selectOption(partition); await t.page.getByLabel('GPUs').fill(String(gpus));
    await t.page.getByLabel('Time limit (hours)').fill(String(limit)); await t.page.getByLabel('Protocol version').selectOption(protocol);
    if (hold) await t.page.getByLabel('Submit on hold').check(); else await t.page.getByLabel('Submit on hold').uncheck();
  };
  const jobsBefore = (await t.snapshot()).data.jobs.length;
  const refused = async (values, code, name) => {
    await fill(values);
    await button(t, 'Check').click();
    await t.page.locator(`.problems li[data-code="${code}"]`).waitFor();
    await t.clean('the Check of ' + code);
    await button(t, 'Submit').click();
    await t.page.locator('.form-message .notice-error').waitFor();
    await t.shot('2-submit-and-result', name, t.page.locator('.form-message'));
    const message = await t.text(t.page.locator('.form-message'));
    const title = {time_limit_too_long: 'Time limit too long', protocol_mismatch: 'Protocol does not match', over_allocation: 'Not enough lab hours'}[code];
    check(code + ': Check lists the problem, Submit shows "' + title + '", the field is marked, and no job is added', (await t.snapshot()).data.jobs.length === jobsBefore && message.includes(title) && await t.page.locator('form [aria-invalid="true"]').count() >= 1, message);
    await t.page.locator('.form-message').evaluate(n => n.replaceChildren());
  };
  await fill(); await t.page.getByLabel('Seed').fill('');
  await button(t, 'Check').click();
  await t.page.locator('.field-error').first().waitFor();
  await t.shot('2-submit-and-result', 'error-blank-seed', t.mobile ? t.page.getByLabel('Seed') : t.page.locator('.check-result'));
  check('a blank seed is caught in the page: a plain message at the field and in Check, no App call', (await t.text(t.page.locator('.check-result'))).includes('Some values are not valid') && (await t.text(t.page.locator('form'))).includes('Enter a seed') && !(await t.text(t.page.locator('body'))).includes('inputSchema'));
  await t.page.getByLabel('Seed').fill('3'); await t.page.getByLabel('GPUs').fill('2.5');
  check('typing clears the old field message and the old Check result', await t.page.locator('.field-error').count() === 0 && (await t.text(t.page.locator('.check-result'))).includes('Press Check'));
  await button(t, 'Submit').click(); await t.page.locator('.form-message .notice-error').waitFor();
  check('2.5 GPUs: Submit shows a plain message at the field and adds no job', (await t.text(t.page.locator('form'))).includes('Enter a whole number of GPUs from 1 to 64') && (await t.snapshot()).data.jobs.length === jobsBefore);
  await t.page.getByLabel('GPUs').fill('1');
  check('typing clears the old submit message', await t.page.locator('.form-message .notice-error').count() === 0);
  await fill({partition: 'gpu-h', gpus: 2, limit: 30}); await button(t, 'Check').click(); await t.page.locator('.problems li').first().waitFor();
  await t.page.getByLabel('Time limit (hours)').fill('6');
  check('changing a field after Check removes the old Check result', await t.page.locator('.problems li').count() === 0 && (await t.text(t.page.locator('.check-result'))).includes('Press Check'));
  await refused({partition: 'gpu-h', gpus: 2, limit: 30}, 'time_limit_too_long', 'error-time-limit');
  await refused({protocol: 'proto-subj-v1'}, 'protocol_mismatch', 'error-protocol-mismatch');
  await refused({partition: 'gpu-h', gpus: 8, limit: 24}, 'over_allocation', 'error-over-allocation');
  await lateCheck(t, fill, 'answer'); await lateCheck(t, fill, 'error');
  await fill();
  await button(t, 'Check').click(); await t.page.locator('.check-result .notice-success').waitFor(); await t.clean('the passing Check');
  const estimate = (await t.get('jobs.estimate', {id: 'cfg-vit-s16-v3', seed: 3, partition_id: 'gpu-a', gpus: 1, time_limit_hours: 12, protocol_id: 'proto-subj-v4', hold: false})).estimate;
  await t.shot('2-submit-and-result', 'check-passes', t.page.locator('.check-result'));
  check('Check shows the hours jobs.estimate reserves and saves nothing', (await t.text(t.page.locator('.check-result'))).includes(estimate.reserve_hours + ' GPU-h') && (await t.snapshot()).data.jobs.length === jobsBefore);
  await button(t, 'Submit').click(); await t.page.waitForURL(/\/jobs\/job-a\d+$/); await t.settled();
  const id = t.page.url().split('/').pop();
  await t.shot('2-submit-and-result', 'submitted-queued');
  let out = await t.get('jobs.get', {id});
  check('Submit adds one queued job with 12 GPU-hours reserved; the page and MCP agree', out.job.state === 'queued' && out.job.reserved_hours === 12 && (await t.text()).includes('Queued') && (await t.text()).includes('was submitted'));
  await t.page.reload(); await t.settled();
  check('reload keeps the queued job', (await t.text()).includes('Queued'));
  await t.go('/submit'); await fill({seed: 4});
  await button(t, 'Submit').click(); await t.page.locator('.form-message .notice-error').waitFor();
  await t.shot('2-submit-and-result', 'error-too-many-active', t.page.locator('.form-message'));
  check('too_many_active: the fourth active job is refused', (await t.text(t.page.locator('.form-message'))).includes('Too many active jobs'));
  await t.go('/submit'); await fill({seed: 4});
  await t.event({event_id: 'ev-gui-cfg', operation: 'benchline.config.registered', at: '2026-12-09T10:05:00-05:00', payload: {config_id: 'cfg-mae-b16-v9', family: 'mae-b16', version: 9, params: {lr: 0.0003, epochs: 80}, dataset_version: 'eeg-subjects-2026.2', eval_split: 'test-subjects', code_ref: 'b7e19c2', registered_by: 'person-nadia'}});
  const count = (await t.snapshot()).data.jobs.length;
  await button(t, 'Submit').click(); await t.page.locator('.form-message .notice-error').waitFor();
  await t.shot('2-submit-and-result', 'error-stale-form', t.page.locator('.form-message'));
  check('stale_version: a form opened before a change shows the conflict and adds no job', (await t.text(t.page.locator('.form-message'))).includes('Someone changed this first') && !(await t.text(t.page.locator('.form-message'))).includes('observed version') && (await t.snapshot()).data.jobs.length === count);
  await t.advance('2026-12-09T10:40:00-05:00');
  await t.go('/jobs/' + id); await t.shot('2-submit-and-result', 'refresh-running');
  out = await t.get('jobs.get', {id});
  check('after the clock moves, Refresh shows the job running, as MCP reads it', out.job.state === 'running' && (await t.text()).includes('Running'));
  await t.advance('2026-12-09T18:45:00-05:00');
  await button(t, 'Refresh').click(); await t.settled();
  out = await t.get('jobs.get', {id});
  const score = out.result ? out.result.metrics.accuracy.toFixed(3) : 'none';
  await t.shot('2-submit-and-result', 'refresh-completed-with-result', t.page.locator('.split-side .panel').first());
  check('later, Refresh shows the job completed with the result that MCP reads', out.job.state === 'completed' && (await t.text()).includes('Completed') && (await t.text()).includes(score));
  await t.page.getByRole('link', {name: 'Open result'}).click(); await t.settled();
  await t.shot('2-submit-and-result', 'result-page');
  check('the result page shows the metric, the seed and the protocol', (await t.text()).includes(score) && (await t.text()).includes('Subject evaluation v4'));
  await t.page.reload(); await t.settled();
  await t.shot('2-submit-and-result', 'result-after-reload', t.page.locator('.split-main .panel').last(), ['2-submit-and-result/11-result-page']);
  const listed = (await t.get('results.list', {start: '2026-12-09', end: '2026-12-09', owner_person_id: 'person-nadia'})).items.find(r => r.id === id);
  check('reload keeps the result, and results.list returns the same metric', !!listed && listed.metrics.accuracy.toFixed(3) === score && (await t.text()).includes(score));
  t.saveJson('2-submit-and-result', 'mcp-readback-' + id, {tool: 'benchline.results.list', arguments: {start: '2026-12-09', end: '2026-12-09', owner_person_id: 'person-nadia'}, result: listed, job_state: out.job.state, charged_hours: out.job.charged_hours});
  await t.go('/submit'); await fill({seed: 4, protocol: '', limit: 6});
  await button(t, 'Submit').click(); await t.page.waitForURL(/\/jobs\/job-a\d+$/); await t.settled();
  const second = t.page.url().split('/').pop();
  const holdSecond = t.page.getByRole('button', {name: 'Hold job ' + second.replace('job-', '')});
  check('a second job is queued and its page offers Hold', (await t.get('jobs.get', {id: second})).job.state === 'queued' && await holdSecond.count() === 1);
  await t.advance('2026-12-09T19:30:00-05:00');
  await holdSecond.click(); await t.page.locator('.notice-error').waitFor();
  await t.shot('2-submit-and-result', 'error-invalid-state');
  check('invalid_state: Hold on a job that started meanwhile is refused, and the page then shows it running', (await t.text()).includes('The job changed meanwhile') && (await t.get('jobs.get', {id: second})).job.state === 'running' && await holdSecond.count() === 0 && (await t.text()).includes('Running'));
  return {id, score};
}

async function compareWorkflow(t, own) {
  current = 'W4 compare: ';
  await t.go('/results');
  await t.shot('4-compare', 'start-results');
  const listed = (await t.get('results.list', {start: '2026-12-01', end: '2026-12-31'})).items;
  check('the results list shows every result of the period', await t.page.locator('tbody tr').count() === listed.length);
  for (const id of ['job-a0010', 'job-a0011', 'job-a0012']) await t.page.locator(`tr[data-result="${id}"] input[type=checkbox]`).check();
  await t.shot('4-compare', 'three-picked');
  await t.page.getByRole('button', {name: 'Compare (3)'}).click(); await t.settled();
  const same = await t.get('results.compare', {ids: ['job-a0010', 'job-a0011', 'job-a0012']});
  await t.shot('4-compare', 'comparable');
  check('three seeds under one protocol read Comparable, as results.compare says', same.comparable && (await t.text()).includes('Comparable.'));
  await t.go('/compare?ids=job-a0001,job-a0010');
  const diff = await t.get('results.compare', {ids: ['job-a0001', 'job-a0010']});
  await t.shot('4-compare', 'not-comparable');
  check('results under different protocol versions read Not comparable and list each differing field', !diff.comparable && (await t.text()).includes('Not comparable.') && await t.page.locator('.differences li').count() === diff.differences.length);
  await t.page.reload(); await t.settled();
  check('reload keeps the comparison', (await t.text()).includes('Not comparable.'));
  await t.go('/compare?ids=job-a0010,job-a0011,job-a0012');
  const col = t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(1);
  const before = await t.get('jobs.get', {id: 'job-a0011'});
  check('job a0011 starts with no tags, no note and no results.update', before.result.tags.length === 0 && before.result.note === null && !before.job.history.some(h => h.action === 'results.update') && !(await t.text()).includes('Seed 1 checked twice.'));
  const tooLong = async (button, selector, value, saveName, text) => {
    await col.getByRole('button', {name: button}).click();
    await t.page.locator(selector).evaluate((n, v) => { n.value = v; }, value);
    await t.page.getByRole('dialog').getByRole('button', {name: saveName}).click();
    await t.page.getByRole('dialog').locator('.field-error').waitFor();
    const shown = await t.text(t.page.getByRole('dialog'));
    const v0 = await t.version();
    await t.page.getByRole('dialog').getByRole('button', {name: 'Back', exact: true}).click();
    check(button + ': "' + text + '" shows at the field, and Back writes nothing', shown.includes(text) && JSON.stringify(v0) === JSON.stringify(await t.version()) && (await t.get('jobs.get', {id: 'job-a0011'})).job.history.length === before.job.history.length);
  };
  await tooLong('Tags', '#d-tags', 'x'.repeat(61), 'Save tags', 'Each tag can have up to 60 characters.');
  await tooLong('Tags', '#d-tags', Array.from({length: 51}, (_, i) => 'tag' + i).join(', '), 'Save tags', 'You can add up to 50 tags.');
  await tooLong('Note', '#d-note', 'n'.repeat(2001), 'Save note', 'A note can have up to 2,000 characters.');
  await tooLong('Exclude', '#d-reason', 'r'.repeat(1001), 'Exclude result', 'A reason can have up to 1,000 characters.');
  await col.getByRole('button', {name: 'Tags'}).click();
  await t.page.getByLabel('Tags, separated by commas').fill('seed check, rerun');
  await t.shot('4-compare', 'tags-dialog', t.page.getByRole('dialog'));
  await t.page.getByRole('dialog').getByRole('button', {name: 'Save tags'}).click(); await t.settled();
  await col.getByRole('button', {name: 'Note'}).click();
  await t.page.locator('#d-note').fill('Seed 1 checked twice.');
  await t.page.getByRole('dialog').getByRole('button', {name: 'Save note'}).click(); await t.settled();
  const after = await t.get('jobs.get', {id: 'job-a0011'});
  let r = after.result;
  await t.shot('4-compare', 'tag-and-note-saved', t.page.locator('tr', {has: t.page.locator('th', {hasText: /^Note$/})}));
  check('Tags and Note save through results.update: two new history rows, and the page and MCP show the new values', r.tags.join(',') === 'seed check,rerun' && r.note === 'Seed 1 checked twice.' && after.job.history.filter(h => h.action === 'results.update').length === 2 && (await t.text()).includes('Seed 1 checked twice.') && (await t.text()).includes('seed check'));
  t.saveJson('4-compare', 'mcp-readback-job-a0011', {tool: 'benchline.jobs.get', arguments: {id: 'job-a0011'}, before: {tags: before.result.tags, note: before.result.note}, after: {tags: r.tags, note: r.note}, history: after.job.history});
  await t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(0).getByRole('button', {name: 'Exclude'}).click();
  await t.page.getByRole('dialog').getByRole('button', {name: 'Exclude result'}).click();
  await t.page.getByRole('dialog').locator('.notice-error').waitFor();
  await t.shot('4-compare', 'error-reason-required', t.page.getByRole('dialog'));
  check('reason_required: Exclude with no reason is refused inside the dialog, nothing changes', (await t.text(t.page.getByRole('dialog'))).includes('A reason is needed') && (await t.get('jobs.get', {id: 'job-a0010'})).result.state === 'candidate');
  await t.page.locator('#d-reason').fill('Seed 0 used the old cache.');
  check('typing a reason clears the old dialog error', await t.page.getByRole('dialog').locator('.notice-error').count() === 0);
  await t.page.getByRole('dialog').getByRole('button', {name: 'Exclude result'}).click(); await t.settled();
  await t.page.reload(); await t.settled();
  r = (await t.get('jobs.get', {id: 'job-a0010'})).result;
  await t.shot('4-compare', 'excluded-after-reload', t.page.locator('tr', {has: t.page.locator('th', {hasText: /^Status$/})}));
  check('Exclude with a reason: Excluded on the page after reload and through MCP', r.state === 'excluded' && r.exclusion_reason === 'Seed 0 used the old cache.' && (await t.text()).includes('Excluded'));
  await t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(0).getByRole('button', {name: 'Bring back'}).click();
  await t.advance('2026-12-09T20:00:00-05:00');
  await t.page.getByRole('dialog').getByRole('button', {name: 'Bring back'}).click();
  await t.page.getByRole('dialog').locator('.notice-error').waitFor();
  await t.shot('4-compare', 'error-stale-dialog', t.page.getByRole('dialog'));
  check('stale_version: a dialog opened before a change shows the conflict and keeps the result excluded', (await t.text(t.page.getByRole('dialog'))).includes('Someone changed this first') && !(await t.text(t.page.getByRole('dialog'))).includes('observed version') && (await t.get('jobs.get', {id: 'job-a0010'})).result.state === 'excluded');
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back', exact: true}).click();
  await button(t, 'Refresh').click(); await t.settled();
  await t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(0).getByRole('button', {name: 'Bring back'}).click();
  await t.page.getByRole('dialog').getByRole('button', {name: 'Bring back'}).click(); await t.settled();
  check('after Refresh, Bring back makes the result a candidate again', (await t.get('jobs.get', {id: 'job-a0010'})).result.state === 'candidate');
  t.saveJson('4-compare', 'mcp-readback-job-a0010', {tool: 'benchline.jobs.get', arguments: {id: 'job-a0010'}, result: (await t.get('jobs.get', {id: 'job-a0010'})).result});
  await t.go('/compare?ids=job-0081,job-a0010');
  const labmateCell = t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(0);
  const labmate = await labmateCell.getByRole('button').count();
  check("a labmate's result has no edit buttons", labmate === 0 && (await t.text(labmateCell)).includes('Only the owner can edit') && await t.page.locator('tr', {hasText: 'Edit'}).locator('td').nth(1).getByRole('button').count() === 3);
  await t.go('/results?q=zzzz');
  await t.shot('4-compare', 'empty-results');
  check('a search with no match shows the empty results state', (await t.text()).includes('No results match these filters.'));
  await t.go('/results/' + own.id); check('the result of the job submitted in the GUI opens under Results', (await t.text()).includes(own.score));
}

async function otherPages(t) {
  current = 'other pages: ';
  const pages = [['/project', 'Okafor Lab: EEG decoding'], ['/protocols', 'Protocols'], ['/protocols/proto-subj-v4', 'Subject evaluation v4'], ['/tables', 'Results tables'],
    ['/tables/tbl-0001/2', 'Main results'], ['/notifications', 'Notifications']];
  for (const [route, heading] of pages) {
    await t.go(route);
    await t.shot('5-other-pages', route.slice(1).replace(/\W+/g, '-'));
    check(route + ' shows its heading', (await t.page.locator('main h1').first().innerText()).includes(heading));
    if (route === '/notifications') check('notifications show labels, not record IDs or enum names', !/\b(job|cfg|proto|tbl)-[a-z0-9]|\b[a-z]+_[a-z_]+\b/.test(await t.text()), (await t.text()).match(/.{0,30}(\b(job|cfg|proto|tbl)-[a-z0-9]+|\b[a-z]+_[a-z_]+\b).{0,10}/)?.[0]);
  }
  const [download] = await Promise.all([t.page.waitForEvent('download'), t.go('/tables/tbl-0001/2').then(() => button(t, 'Download CSV').click())]);
  const csv = fs.readFileSync(await download.path(), 'utf8');
  check('Download CSV gives the frozen table CSV of tables.get', csv === (await t.get('tables.get', {id: 'tbl-0001.v2'})).table.csv);
  await t.go('/jobs/job-zzzz');
  check('not_found: an unknown job shows Job not found', (await t.text()).includes('Job not found.'));
  await t.go('/results/job-zzzz');
  check('not_found: an unknown result shows Result not found', (await t.text()).includes('Result not found.'));
  await t.go('/nowhere');
  check('an unknown address shows Page not found', (await t.text()).includes('Page not found.'));
}

async function independentUpdates(t) {
  current = 'shared state: ';
  await t.go('/jobs?owner=all&state=queued');
  const before = await t.page.locator('tbody tr').count();
  const v = await t.version();
  const held = await t.agent.call('benchline.jobs.hold', {id: 'job-a0024', expected_version: v, request_id: 'mcp-hold-a0024'});
  check('a separate Agent MCP write commits', held.status === 'committed');
  await button(t, 'Refresh').click(); await t.settled();
  check('Refresh shows the job held over MCP: one queued job fewer', await t.page.locator('tbody tr').count() === before - 1);
  const event = read('examples/scenario.json');
  await t.event(event);
  await t.go('/jobs');
  await t.shot('6-shared-state', 'after-scenario-event');
  const usage = (await t.get('usage.summary')).usage;
  check('after the scenario event, the queue shows the new allocation of usage.summary', usage.allocation_hours === event.payload.allocation_hours && (await t.text(t.page.locator('.alloc-strip'))).includes(usage.allocation_hours.toLocaleString('en-US') + ' GPU-h'));
}

async function overShare(t) {
  current = 'over_share: ';
  const seed = read('fixtures/minimal.json');
  seed.project.policy.hard_shares = true; seed.project.policy.max_active_jobs = 5;
  const snap = await t.infra.call('env.snapshot');
  const loaded = await t.infra.call('env.load_seed', {expected_version: snap.version, request_id: 'hard-shares', data: seed, binding: read('fixtures/binding.json'),
    policies: read('fixtures/policies.json'), bundle: snap.snapshot.resources.bundle, virtual_now: read('fixtures/clock.json').initial_time});
  check('a task seed with hard shares loads', loaded.status === 'ready', loaded);
  await t.go('/submit');
  await t.page.getByLabel('Config').selectOption('cfg-vit-s16-v3'); await t.page.getByLabel('Seed').fill('3');
  await t.page.getByLabel('Partition').selectOption('gpu-a'); await t.page.getByLabel('Protocol version').selectOption('proto-subj-v4');
  await button(t, 'Check').click(); await t.page.locator('.problems li[data-code="over_share"]').waitFor();
  await button(t, 'Submit').click(); await t.page.locator('.form-message .notice-error').waitFor();
  await t.shot('2-submit-hard-shares', 'error-over-share', t.page.locator('.form-message'));
  check('over_share: with hard shares, a job past my share is refused and no job is added', (await t.text(t.page.locator('.form-message'))).includes('Over your share') && (await t.snapshot()).data.jobs.length === seed.jobs.length);
}

async function mobileMenu(t) {
  current = 'mobile: ';
  await t.go('/jobs');
  check('the navigation is folded behind Menu', !(await t.page.getByRole('navigation', {name: 'Benchline'}).isVisible()));
  await t.page.getByRole('button', {name: 'Menu'}).click();
  await t.shot('0-navigation', 'menu-open');
  check('Menu opens the navigation', await t.page.getByRole('navigation', {name: 'Benchline'}).isVisible());
  await t.page.getByRole('navigation', {name: 'Benchline'}).getByRole('link', {name: 'Results', exact: true}).click(); await t.settled();
  check('a menu link opens its page', t.page.url().endsWith('/results'));
  for (const route of ['/jobs', '/jobs?owner=all', '/jobs/job-a0023', '/submit', '/results', '/results/job-a0012', '/compare?ids=job-a0010,job-a0011', '/compare', '/project', '/protocols', '/protocols/proto-subj-v4', '/tables', '/tables/tbl-0001/2', '/notifications']) {
    await t.go(route);
    const width = await t.page.evaluate(() => document.documentElement.scrollWidth);
    check(route + ' does not scroll sideways at 390 px', width <= 392, width);
  }
}

async function scenarioRun(browser) {
  current = 'scenario run: ';
  const t = await open(browser, {profile: 'scenario', viewport: {width: 1440, height: 900}, label: 'scenario'});
  try {
    await t.go('/jobs');
    await t.shot('7-read-only', 'queue');
    check('a read-only banner is shown and Submit job, Hold, Release and Cancel are hidden', (await t.text(t.page.locator('body'))).includes('Read-only run') && await t.page.getByRole('link', {name: 'Submit job', exact: true}).count() === 1
      && await t.page.locator('.page-tools a.button', {hasText: 'Submit job'}).count() === 0 && await t.page.getByRole('button', {name: /^(Hold|Release|Cancel) job/}).count() === 0);
    await t.go('/submit');
    await t.shot('7-read-only', 'submit-check-only');
    check('the submit page keeps Check and hides Submit', await button(t, 'Check').count() === 1 && await button(t, 'Submit').count() === 0);
    await t.go('/results/job-a0012');
    check('the result page hides Tags, Note and Exclude', await t.page.locator('[data-edit]').count() === 0);
    const status = await t.page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'benchline.jobs.cancel', arguments: {id: 'job-a0024', expected_version: {epoch: 1, revision: 0}, request_id: 'forced'}})});
      return [r.status, (await r.json()).error];
    });
    check('a direct write request is refused by the Host, not only hidden', status[0] === 403 && /not permitted/.test(status[1]), status);
    check('the job is unchanged', (await t.get('jobs.get', {id: 'job-a0024'})).job.state === 'queued');
    consoleNotes.push('scenario run: the forced write logged an expected 403 in the console');
    const unexpected = t.errors.filter(e => !/403/.test(e));
    check('no unexpected browser errors', unexpected.length === 0, unexpected);
  } finally { await t.close(); }
}

async function interactionSweep(t) {
  current = 'interaction: ';
  const routes = ['/jobs', '/jobs?owner=all', '/jobs/job-a0023', '/jobs/job-0150', '/submit', '/results', '/results?view=chart', '/results/job-a0012', '/compare', '/compare?ids=job-a0011,job-a0012',
    '/project', '/protocols', '/protocols/proto-subj-v4', '/tables', '/tables/tbl-0001/2', '/notifications'];
  const visited = new Set(), report = [];
  for (const route of routes) {
    await t.go(route);
    const heading = await t.page.locator('main h1').first().innerText();
    const hrefs = await t.page.locator('a[data-link]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')))]);
    const buttons = await t.page.locator('main button').evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean));
    for (const href of hrefs) {
      if (visited.has(href)) continue;
      if (href === route) { report.push({from: route, link: href, page: heading, note: 'link to the page itself'}); continue; }
      visited.add(href);
      await t.go(route);
      await t.page.locator(`a[data-link][href=${JSON.stringify(href)}]`).first().evaluate(a => a.click());
      await t.settled();
      const target = await t.page.locator('main h1').first().innerText();
      const url = t.page.url();
      check('link ' + href + ' from ' + route + ' opens a page', !!target && new URL(url).pathname + new URL(url).search === href, url);
      await t.page.goBack(); await t.settled();
      check('Back from ' + href + ' returns to ' + route, (await t.page.locator('main h1').first().innerText()) === heading);
      await t.page.goForward(); await t.settled();
      check('Forward returns to ' + href, (await t.page.locator('main h1').first().innerText()) === target);
      await t.go(href);
      check('a direct visit of ' + href + ' gives the same page', (await t.page.locator('main h1').first().innerText()) === target);
      report.push({from: route, link: href, page: target});
    }
    report.push({page: route, buttons});
  }
  await t.go('/results'); await button(t, 'Chart').click(); await t.settled();
  check('the Chart view draws one chart per metric', await t.page.locator('svg.chart').count() >= 1 && t.page.url().includes('view=chart'));
  await button(t, 'Table').click(); await t.settled();
  check('the Table view returns', await t.page.locator('table.runs-table').count() === 1);
  await t.go('/compare');
  const boxes = t.page.locator('.pick-list input[type=checkbox]');
  await boxes.nth(0).check(); check('Compare stays off with one result picked', await t.page.getByRole('button', {name: 'Compare (1)'}).isDisabled());
  await boxes.nth(1).check(); await t.page.getByRole('button', {name: 'Compare (2)'}).click(); await t.settled();
  check('the compare picker opens a comparison of the two picked results', t.page.url().includes('/compare?ids='));
  await t.page.getByLabel('Metric').selectOption({index: 0});
  check('the metric picker redraws the chart', await t.page.locator('.viz-plot svg').count() === 1);
  await t.go('/jobs?owner=all&period=all&state=all');
  check('page 1 of 2: Previous is off and Next is on', /Page 1 of 2/.test(await t.text(t.page.locator('.pager'))) && await button(t, 'Previous').isDisabled() && !(await button(t, 'Next').isDisabled()));
  await button(t, 'Next').click(); await t.settled();
  check('Next opens page 2: Previous is on and Next is off', /Page 2 of 2/.test(await t.text(t.page.locator('.pager'))) && !(await button(t, 'Previous').isDisabled()) && await button(t, 'Next').isDisabled());
  await button(t, 'Previous').click(); await t.settled();
  check('Previous returns to page 1', /Page 1 of 2/.test(await t.text(t.page.locator('.pager'))));
  await t.go('/jobs?owner=all&period=all');
  await t.page.getByLabel('Filter jobs').fill('Atlas'); await button(t, 'Apply').click(); await t.settled();
  check('the text filter keeps matching rows only', (await t.page.locator('tbody .cell-name').allInnerTexts()).every(x => x.includes('Atlas')) && t.page.url().includes('q=Atlas'));
  await t.page.getByLabel('Submitted').selectOption('current'); await t.settled();
  check('the period filter returns to this period', !t.page.url().includes('period='));
  return report;
}

(async () => {
  const report = {schema: 'benchline.gui-browser.v1', checked_at: new Date().toISOString(), node: process.version, checks, passed: false};
  let browser;
  try { browser = await launch(); }
  catch (e) { console.log('SKIP: no browser could start (' + e.message.split('\n')[0] + '). Run npx playwright install chromium, or set BENCHLINE_BROWSER_CHANNEL=chrome.'); process.exit(SKIPPED); }
  report.browser = browser.version();
  try {
    for (const [label, viewport] of [['desktop', {width: 1440, height: 900}], ['mobile', {width: 390, height: 844}]]) {
      const t = await open(browser, {viewport, label});
      try {
        const prefix = label + ' ';
        current = prefix;
        if (t.mobile) await mobileMenu(t);
        await queueWorkflow(t);
        await holdWorkflow(t);
        const own = await submitWorkflow(t);
        await compareWorkflow(t, own);
        await otherPages(t);
        report[t.mobile ? 'interaction_mobile' : 'interaction'] = await interactionSweep(t);
        current = label + ' ';
        const unexpected = t.errors.filter(e => !/ERR_FAILED/.test(e));
        if (t.errors.length > unexpected.length) consoleNotes.push(label + ': the dropped Hold reply logged an expected net::ERR_FAILED in the console');
        check('no unexpected browser errors', unexpected.length === 0, unexpected);
      } finally { await t.close(); }
    }
    {
      const t = await open(browser, {viewport: {width: 1440, height: 900}, label: 'shared'});
      try { await independentUpdates(t); await overShare(t); } finally { await t.close(); }
    }
    {
      current = 'evaluation dataset at 390 px: ';
      const t = await open(browser, {viewport: {width: 390, height: 844}, label: 'evaluation', data: 'evaluation'});
      try {
        for (const route of ['/jobs?owner=all&state=all', '/jobs?owner=all&period=all&state=all', '/results', '/results?period=all', '/results?view=chart', '/compare', '/project', '/protocols', '/tables', '/notifications', '/submit']) await t.go(route);
        check('no unexpected browser errors', t.errors.length === 0, t.errors);
      } finally { await t.close(); }
    }
    await scenarioRun(browser);
    report.passed = true;
  } catch (error) {
    report.error = error.stack;
    process.exitCode = 1;
  } finally {
    report.console_notes = consoleNotes;
    if (browser) await browser.close();
    const passed = checks.filter(c => c.status === 'passed').length;
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + passed + ' of ' + checks.length + ' browser checks passed' + (report.error ? '\n' + report.error : ''));
    if (args.report) { fs.mkdirSync(path.dirname(args.report), {recursive: true}); fs.writeFileSync(args.report, JSON.stringify(report, null, 2) + '\n'); }
  }
})();
