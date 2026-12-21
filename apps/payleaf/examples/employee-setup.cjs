#!/usr/bin/env node
'use strict';
// Infra-only setup of one fictional employee at a chosen start time, checked in the GUI. It copies examples/task-data, edits
// profile fields, loads it with env.load_seed at --virtual-now, opens the page, then applies one later dated event (ev-pl-401).
// Usage: node apps/payleaf/examples/employee-setup.cjs [--virtual-now TIME] [--evidence DIR]. Without Playwright or a browser it prints SKIP and exits 77.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const SKIPPED = 77, DIR = path.resolve(__dirname, '..');
const args = {virtualNow: '2026-11-20T05:00:00-05:00'};
for (let i = 2; i < process.argv.length; i += 2) {
  const k = {'--virtual-now': 'virtualNow', '--evidence': 'evidence'}[process.argv[i]];
  if (!k || !process.argv[i + 1]) { console.error('Usage: node examples/employee-setup.cjs [--virtual-now TIME] [--evidence DIR]'); process.exit(2); }
  args[k] = process.argv[i + 1];
}
let chromium, startPayleaf, Client;
try { ({chromium} = require('playwright')); } catch { console.log('SKIP: the pinned Playwright package is not installed. Run npm ci at the repository root.'); process.exit(SKIPPED); }
try {
  ({startPayleaf} = require('./web.cjs'));
  const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.resolve(DIR, '../../runtime');
  ({Client} = require(path.join(runtime, 'client.cjs')));
} catch (e) { console.log('SKIP: the public runtime is not available (' + e.message + ').'); process.exit(SKIPPED); }

const checks = [];
function check(name, condition, got) {
  checks.push(name);
  if (!condition) throw new Error(name + (got === undefined ? '' : '\n  got: ' + JSON.stringify(got).slice(0, 400)));
}
const day = iso => new Intl.DateTimeFormat('en-US', {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}).format(new Date(iso.slice(0, 10) + 'T12:00:00Z'));

// The edits a task author makes: profile fields in seed.json, and the same name in binding.json.
function writeTask() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'payleaf-employee-'));
  for (const name of ['seed.json', 'binding.json', 'policies.json']) fs.copyFileSync(path.join(DIR, 'examples/task-data', name), path.join(dir, name));
  const edit = (name, change) => { const file = path.join(dir, name), data = JSON.parse(fs.readFileSync(file, 'utf8')); change(data); fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); };
  edit('seed.json', seed => Object.assign(seed.employment, {name: 'Lena Ortiz', job_title: 'Inventory Planner', department: 'Warehouse'}));
  // Pay statements keep a copy of the deposit accounts they paid into, so a renamed account is renamed in that history too.
  const seedFile = path.join(dir, 'seed.json');
  fs.writeFileSync(seedFile, fs.readFileSync(seedFile, 'utf8').replaceAll('"Joint savings"', '"Rainy day savings"'));
  edit('binding.json', binding => { binding.people.find(p => p.person_id === 'person-kai').name = 'Lena Ortiz'; });
  return dir;
}

async function main() {
  const task = writeTask(), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'payleaf-employee-state-'));
  const host = await startPayleaf({run: 'employee-setup', stateDir, data: 'task', task, virtualNow: args.virtualNow});
  const infra = new Client('payleaf', 'infra', host.run, stateDir, 'payleaf-employee-setup', {registry: host.registry});
  const options = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) options.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  else if (process.env.PAYLEAF_BROWSER_CHANNEL) options.channel = process.env.PAYLEAF_BROWSER_CHANNEL;
  let browser;
  try {
    await infra.initialize();
    try { browser = await chromium.launch(options); } catch (e) { console.log('SKIP: no browser could start (' + e.message.split('\n')[0] + '). Set PAYLEAF_BROWSER_CHANNEL=chrome.'); process.exitCode = SKIPPED; return; }
    const page = await (await browser.newContext({viewport: {width: 1048, height: 1739}})).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(host.accessUrl);
    await page.locator('#app[aria-busy="false"] main').waitFor();
    const go = async (route, shot) => {
      await page.goto(host.url + route);
      await page.locator('#app[aria-busy="false"] main').waitFor();
      if (args.evidence) { fs.mkdirSync(args.evidence, {recursive: true}); await page.screenshot({path: path.join(args.evidence, shot + '.png'), fullPage: true}); }
      return page.locator('main').innerText();
    };
    const snap = (await infra.call('env.snapshot')).snapshot;
    check('env.load_seed started the run at the chosen time ' + args.virtualNow, Date.parse(snap.virtual_now) === Date.parse(args.virtualNow), snap.virtual_now);

    let home = await go('/home', '01-home-at-start');
    const who = await page.locator('.who-name').innerText();
    check('The page shows the edited employee: name, job title and department', who === 'Lena Ortiz' && home.includes('Hi, Lena') && home.includes('Inventory Planner, Warehouse'), {who, home: home.slice(0, 300)});
    check('Home shows the chosen day ' + day(args.virtualNow), home.includes(day(args.virtualNow)), home.slice(0, 300));
    check('Before the 20 November pay run, the latest pay stub is the one of 6 November from the seed', home.includes('Paid ' + day('2026-11-06')), home);
    const deposit = await go('/pay/deposit', '02-deposit-at-start');
    check('The deposit page shows the edited account label', deposit.includes('Rainy day savings'), deposit.slice(0, 400));

    // A later change is not in the seed: it arrives as a supported dated event, after the clock reaches its time.
    const event = require('../tests/proposal-events.json').find(e => e.event_id === 'ev-pl-401');
    let version = (await infra.call('env.snapshot')).version;
    if (Date.parse(event.at) > Date.parse(args.virtualNow)) {
      const moved = await infra.call('env.advance_time', {expected_version: version, virtual_now: event.at, request_id: 'employee-setup-advance'});
      check('env.advance_time moves the clock to the time of ev-pl-401', moved.status === 'committed', moved);
      version = moved.version;
    }
    const applied = await infra.call('env.apply_event', {expected_version: version, event});
    check('env.apply_event applies the pay run of 20 November (ev-pl-401)', applied.status === 'committed', applied);
    home = await go('/home', '03-home-after-pay-run');
    check('After a reload, the latest pay stub is the new one of 20 November', home.includes('Paid ' + day('2026-11-20')), home);
    check('No page error', errors.length === 0, errors);
    console.log('PASS: ' + checks.length + ' of ' + checks.length + ' employee setup checks passed.');
  } catch (error) {
    console.error('FAIL: ' + error.message);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    await infra.close();
    await host.close();
    fs.rmSync(task, {recursive: true, force: true});
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(error => { console.error('FAIL: ' + error.message); process.exitCode = 1; });
