'use strict';
// Headless-Chrome click-through of LoopVault against the full 2025-2026 evaluation seed.
// Covers unknown and malformed addresses, in-app navigation after an MCP change, saving from a
// stale page, reports, alerts, rollbacks and policy changes, load times, and sideways scrolling at 390 px. Writes evidence/gui-clickthrough.json.
// Run from the repository root: node apps/loopvault/scripts/gui-clickthrough.cjs [screenshot folder]
// Needs Google Chrome on PATH (google-chrome) and Node 22 or newer (built-in WebSocket).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const APP = path.resolve(__dirname, '..'), REPO = path.resolve(APP, '../..'), RT = path.join(REPO, 'runtime');
const SHOTS = process.argv[2] || null;
const { prepare } = require(path.join(RT, 'prepare.cjs'));
const { Client } = require(path.join(RT, 'client.cjs'));
const { start } = require(path.join(RT, 'web/server.cjs'));
const assets = require(path.join(RT, 'core/assets.cjs'));
const { inside } = require(path.join(RT, 'core/registry.cjs'));
const json = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : '')); };

async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result?.result?.value;
  };
  return { send, ev, errors, close: () => ws.close() };
}

(async () => {
  const prep = prepare(APP), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loopvault-click-')), run = 'loopvault-click';
  const seed = json('fixtures/eval-2025-2026.json'), catalog = json('contribution/assets.catalog.json');
  // The evaluation data lists no failed test cases, so one report is given two to check that the page names them.
  seed.eval_reports.filter(x => x.skill_id === 'skill-inbox-triage' && x.version_id === 'v4').pop().failed_case_ids = ['hc-02', 'hc-07'];
  const bundle = assets.fromPackage({
    dir: APP,
    dataset: { ...json('contribution/dataset.json'), expected_counts: { records: seed.skills.length, assets: catalog.assets.length } },
    resources: { catalog, directory: path.join(APP, 'assets') },
  }, inside);
  let host, agent, infra, chrome, page, prof;
  try {
    infra = new Client('loopvault', 'infra', run, stateDir, 'click-infra', { registry: prep.registry });
    await infra.initialize();
    let snap = await infra.call('env.snapshot');
    await infra.call('env.reset', { expected_version: snap.version, profile: 'sandbox' });
    snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', { expected_version: snap.version, request_id: 'click-load', virtual_now: '2026-12-31T23:59:00-08:00', data: seed, binding: json('fixtures/binding.json'), policies: json('fixtures/policies.json'), bundle });
    check('evaluation seed loads', loaded.status === 'ready', loaded.status + ' ' + (loaded.message || ''));
    host = await start({ app: 'loopvault', registry: prep.registry, stateDir, run, profile: 'sandbox' });
    agent = new Client('loopvault', 'agent', run, stateDir, 'click-agent', { registry: prep.registry });
    await agent.initialize();

    prof = fs.mkdtempSync(path.join(os.tmpdir(), 'loopvault-chrome-'));
    chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
    const portFile = path.join(prof, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
    page = await cdp(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__n=0;const f=window.fetch;window.fetch=async(...a)=>{window.__n++;try{return await f(...a)}finally{window.__n--;window.__t=performance.now()}}` });
    const size = (width, height) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
    const ready = async () => { for (let i = 0, quiet = 0; i < 400 && quiet < 6; i++) { await sleep(25); quiet = await page.ev(`window.__n===0&&!!document.querySelector('main h1')`).catch(() => false) ? quiet + 1 : 0; } };
    const until = async (expr, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.ev(expr).catch(() => false)) return Date.now() - t0; await sleep(15); } return Infinity; };
    // A full page load, as when someone opens or reloads a link.
    const open = async p => { await page.send('Page.navigate', { url: host.url + p }); await sleep(100); await ready(); };
    const h1 = () => page.ev(`document.querySelector('main h1')?.innerText||''`);
    const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const r = await page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    const view = () => page.ev(`document.querySelector('[data-message-view]')?.dataset.messageView||''`);

    await size(1280, 900);
    await page.send('Page.navigate', { url: host.accessUrl }); await sleep(100); await ready();

    // Unknown addresses: a clear page, the address kept, and a working way back.
    for (const [p, want] of [
      ['/no-such-page', 'Page not found'], ['/skills', 'Page not found'], ['/skills/a/b', 'Page not found'],
      ['/skills/no-such-skill', 'Skill not found'], ['/skills/Bad%20Id!', 'Skill not found'],
    ]) {
      await open(p);
      const got = await h1(), at = await page.ev('location.pathname+location.search'), title = await page.ev('document.title');
      check('unknown address ' + p, got === want && await view() === 'not-found' && at === p && title.startsWith(want), got + ' | ' + title + ' | ' + at);
    }
    await shot('not-found-desktop');
    await page.ev(`document.querySelector('[data-message-view] a').click()`);
    check('the link on the not-found page opens the list', await until(`location.pathname==='/'&&document.querySelectorAll('[data-skill-id]').length===${seed.skills.length}`) < 5000);
    // The server refuses a broken percent-escape itself, so reach it by an in-app address change.
    await page.ev(`history.pushState(null,'','/skills/%E0%A4%A');dispatchEvent(new PopStateEvent('popstate'))`); await sleep(100); await ready();
    check('broken percent-escape shows the not-found page', await h1() === 'Page not found', await h1());
    for (const p of ['/', '/?filter=attention', '/alerts', '/policy', '/skills/' + seed.skills[0].id]) {
      await open(p);
      check('real address ' + p, await view() === '' && (await h1()).length > 0 && !await page.ev(`document.querySelector('#status').dataset.error||''`), await h1());
    }

    // In-app navigation time on the full seed.
    await open('/policy');
    await page.ev(`document.querySelector('.brand-link').click()`);
    const listMs = await until(`document.querySelectorAll('[data-skill-id]').length===${seed.skills.length}`);
    check('the full list shows within 1 s of in-app navigation', listMs < 1000, listMs + ' ms');

    // Stale page: a dialog keeps the typed text, says what happened, and saves on the second press.
    const detail = async id => (await agent.call('loopvault.skills.get', { skill_id: id }));
    const [target, other] = ['skill-inbox-triage', 'skill-morning-brief'];
    const agentWrite = async n => {
      const d = await detail(other), base = d.skill.versions[d.skill.versions.length - 1];
      return agent.call('loopvault.skills.create_candidate', { skill_id: other, parent_id: base.version_id, rule_summary: 'Written by another session ' + n, tool_scopes: base.tool_scopes, projected_monthly_cost_usd: base.projected_monthly_cost_usd, expected_version: d.version, request_id: 'click-write-' + n });
    };
    const first = await agentWrite(1);
    check('MCP write commits', first.status === 'committed', first.status + ' ' + (first.message || ''));
    await page.ev(`document.querySelector('[data-skill-id="${other}"]').click()`);
    const seenMs = await until(`document.querySelector('main').innerText.includes('Written by another session 1')`);
    check('in-app navigation shows the version created over MCP', seenMs < 5000, seenMs + ' ms, includes reloading the changed workspace');
    await open('/skills/' + target);
    // The dialogs each send a different write, so each is tried from a page that is out of date.
    const err = () => page.ev(`document.querySelector('.form-error').dataset.code||''`);
    const submit = async () => { await page.ev(`document.querySelector('dialog[open] form').requestSubmit()`); await sleep(100); await ready(); };
    const field = (f, v) => page.ev(`document.querySelector('dialog[open] [data-field="${f}"]').value=${JSON.stringify(v)}`);
    const read = f => page.ev(`document.querySelector('dialog[open] [data-field="${f}"]').value`);
    const press = async t => { await page.ev(`[...document.querySelectorAll('main button')].find(b=>b.innerText===${JSON.stringify(t)}).click()`); await until(`!!document.querySelector('dialog[open]')`); };
    let n = 1;
    const stale = async (label, button, f) => {
      await press(button);
      if (f) await field(f, 'Typed for ' + label);
      await agentWrite(++n);
      await submit();
      const msg = await page.ev(`document.querySelector('.form-error').innerText`);
      check('stale ' + label + ': nothing saved, text kept', await err() === 'stale_version' && /nothing was saved/.test(msg) && (!f || await read(f) === 'Typed for ' + label), msg);
      if (label === 'candidate') await shot('stale-dialog');
      await submit();
      const open2 = await page.ev(`!!document.querySelector('dialog[open]')`), code = await err();
      // Promotion and rollback may still be refused by the policy, which must then be said in words.
      check('stale ' + label + ': second press ' + (/promotion|rollback/.test(label) ? 'saves or states the policy reason' : 'saves'), /promotion|rollback/.test(label) ? (!open2 || code === 'policy_violation') : !open2, (code + ' ' + await page.ev(`document.querySelector('.form-error').innerText`)).trim());
      if (open2) await page.ev(`document.querySelector('dialog[open]').close()`);
    };
    await stale('candidate', 'New candidate', 'rule_summary');
    check('the candidate typed in the page is stored', (await detail(target)).skill.versions.some(v => v.rule_summary === 'Typed for candidate'));
    await stale('evaluation', 'Run eval', null);
    await stale('approval request', 'Request approval', 'note');
    await stale('promotion', 'Promote', 'reason');
    await stale('rejection', 'Mark rejected', 'evidence');
    await stale('rollback', 'Rollback production', 'reason');

    // Search from a fresh page, before the skill details have loaded.
    const type = async s => { for (const text of s) { await page.send('Input.insertText', { text }); await sleep(30); } };
    const box = `document.querySelector('.hero-search')`;
    const count = `document.querySelectorAll('[data-skill-id]').length`;
    const freshSearch = async () => { await open('/policy'); await page.ev(`document.querySelector('.brand-link').click()`); await until(`!!${box}&&${count}===${seed.skills.length}`); await page.ev(`${box}.focus()`); };
    await freshSearch();
    await type('inbox');
    const nameMs = await until(`location.search==='?q=inbox'&&${count}>0&&${count}<${seed.skills.length}`);
    check('a name search shows matches within 1 s', nameMs < 1000, nameMs + ' ms');
    await sleep(400); await type(' triage');
    await until(`/triage/.test(location.search)`); await sleep(300);
    check('typing on after the results appear keeps text and focus', await page.ev(`document.activeElement===${box}&&${box}.value==='inbox triage'`), await page.ev(`${box}.value`));
    // A word found in one description and in no skill name or ID.
    const names = seed.skills.map(s => (s.id + ' ' + s.name).toLowerCase()).join(' ');
    const word = seed.skills.flatMap(s => s.description.toLowerCase().match(/[a-z]{6,}/g) || []).find(w => !names.includes(w));
    const want = seed.skills.filter(s => s.description.toLowerCase().includes(word)).length;
    await freshSearch();
    await type(word);
    await until(`location.search==='?q=${word}'`); await sleep(50);
    check('a description search never claims there are no matches while loading', !await page.ev(`document.querySelector('main').innerText.includes('No matching automation skills')`));
    const wordMs = await until(`${count}===${want}`);
    check('a description search finds every match', await page.ev(count) === want, word + ', ' + want + ' skills, ' + wordMs + ' ms');
    await freshSearch();
    await type('zzzz');
    await until(`document.querySelector('main').innerText.includes('No matching automation skills')`);
    check('a search without matches says so', await page.ev(`document.querySelector('main').innerText.includes('No matching automation skills')`));

    // What the page says after reports, refusals, events and rollbacks.
    const main = (sel = 'main') => page.ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].map(e=>e.innerText).join('\\n')`);
    const rowPress = async (v, t) => { await page.ev(`[...document.querySelectorAll('[data-version-id="${v}"] button')].find(b=>b.innerText===${JSON.stringify(t)}).click()`); await sleep(100); await ready(); };
    const event = async (operation, payload) => {
      const s = await infra.call('env.snapshot');
      return infra.call('env.apply_event', { expected_version: s.version, event: { event_id: 'click-ev-' + (++n), operation, at: '2026-12-31T23:59:00-08:00', payload } });
    };
    await open('/skills/' + target);
    await rowPress('v4', 'Eval report');
    const report = seed.eval_reports.filter(x => x.skill_id === target && x.version_id === 'v4').pop(), box4 = await main('#version-inspector');
    check('the evaluation report names every failed case, the recall and its date', report.failed_case_ids.length > 0 && report.failed_case_ids.every(c => box4.includes(c)) && /Critical alert recall: \d/.test(box4) && /Evaluated \w+ \d+, 20\d\d/.test(box4) && !/No date|rep-/.test(box4), box4.replace(/\n+/g, ' / '));
    check('the report opens in view', await page.ev(`(()=>{const r=document.querySelector('#version-inspector').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1})()`));
    await press('New candidate'); await field('rule_summary', '   '); await submit();
    check('spaces alone are refused in plain words', await page.ev(`document.querySelector('.form-error').innerText`) === 'Rule summary cannot be blank.');
    await page.ev(`document.querySelector('dialog[open]').close()`);
    await open('/skills/skill-expense-categorizer');
    await press('Rollback production');
    const none = await main('dialog[open]');
    check('rollback with nothing to go back to says so', /no earlier version/.test(none) && await page.ev(`![...document.querySelectorAll('dialog[open] [type=submit]')].some(b=>b.getClientRects().length)`), none.replace(/\n+/g, ' / '));
    await page.ev(`document.querySelector('dialog[open]').close()`);
    await open('/skills/skill-oss-langgraph');
    await rowPress(seed.skills.find(s => s.id === 'skill-oss-langgraph').production_version_id, 'Eval report');
    check('a version without a report says so', /has no evaluation report yet/.test(await main('#version-inspector')));
    check('a skill without charts says so', /No charts have been added/.test(await main()));
    check('a shortened list of other skills says so', (await main()).includes('Showing 3 of ' + (seed.skills.length - 1) + ' other skills'));

    const alert = await event('loopvault.run.regression_alert', { alert_id: 'alrt-click', skill_id: other, version_id: 'v5', severity: 'critical', metric: 'critical_alert_recall', observed_value: 0.61, threshold: 0.95, summary: 'Muted an on-call page' });
    check('regression alert event commits', alert.status === 'committed', alert.status + ' ' + (alert.message || ''));
    await open('/alerts');
    const alertText = await main();
    check('the alert page gives severity, measured value, threshold and time', /Critical severity · Critical Alert Recall measured 0.61, threshold 0.95 · Raised Dec 31, 2026/.test(alertText) && !alertText.includes('alrt-'), alertText.replace(/\n+/g, ' / '));
    await open('/skills/' + other);
    await press('Rollback for alert'); await field('target_version_id', 'v3'); await field('reason', 'Restore the bypass'); await submit();
    const history = await main('[aria-label="Release history"]');
    check('a rollback appears in the release history with its reason and alert', /Rolled back from v5 to v3/.test(history) && /Restore the bypass/.test(history) && /Muted an on-call page/.test(history), history.replace(/\n+/g, ' / '));
    check('the version rolled back is marked so', /Rolled back/.test(await main('[data-version-id="v5"]')));
    await press('Acknowledge alert'); await field('resolution_note', 'Typed on the page');
    const s0 = await infra.call('env.snapshot');
    await agent.call('loopvault.alerts.ack', { alert_id: 'alrt-click', resolution_note: 'Written over MCP', expected_version: s0.version, request_id: 'click-ack' });
    await submit(); const firstCode = await err(); await submit();
    check('acknowledging from an out-of-date page never replaces the other note', firstCode === 'stale_version' && await err() === 'invalid_state' && (await agent.call('loopvault.alerts.list', {})).alerts.find(a => a.alert_id === 'alrt-click').resolution_note === 'Written over MCP', firstCode + ', then ' + await err());
    await page.ev(`document.querySelector('dialog[open]')?.close()`);

    await event('loopvault.policy.update', { max_monthly_budget_usd: 10.5, allowed_write_scopes: ['bank.transfer'], auto_run_requires_read_only: false });
    await open('/policy');
    const rules = await main();
    check('the policy page shows the exact cap, the allowed write scopes and when it changed', rules.includes('$10.50/mo') && /Write scopes allowed: bank.transfer/.test(rules) && /Policy last changed Dec 31, 2026/.test(rules), rules.replace(/\n+/g, ' / '));
    await open('/skills/' + other);
    const why = await main('[data-compliance-reasons]');
    check('a production version outside the policy says why', /Cost of \$11\/mo is over the \$10.50\/mo cap/.test(why), why.replace(/\n+/g, ' / '));
    await event('loopvault.policy.update', { max_monthly_budget_usd: 25 });
    await open('/skills/' + other);
    check('the reason goes away once the policy allows it again', await main('[data-compliance-reasons]') === '');
    await open('/?q=calendar.read');
    const scoped = seed.skills.filter(s => s.versions.some(v => v.tool_scopes.includes('calendar.read'))).length;
    check('a search by tool scope finds the skills', scoped > 0 && await until(`${count}===${scoped}`) < 5000, scoped + ' skills');

    // Hardening regressions: double-tap guard, Back scroll + dialog close,
    // scrolled toast visibility, field-specific limits, keyboard focus retention, and offline UX.
    const mouseClick = async (x, y) => {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    await open('/skills/' + target);
    const cBox = await page.ev(`(()=>{const r=document.querySelector('[data-focus-key="skill-new-candidate"]').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
    await mouseClick(cBox.x, cBox.y);
    await sleep(40);
    await mouseClick(cBox.x, cBox.y);
    await sleep(60);
    check('modal double-tap at opener coordinates does not dismiss or click through', await page.ev(`!!document.querySelector('dialog[open]')`));
    const cancelBox = await page.ev(`(()=>{const b=[...document.querySelectorAll('dialog[open] button')].find(x=>x.innerText==='Cancel');const r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
    await mouseClick(cancelBox.x, cancelBox.y);
    await sleep(40);
    await mouseClick(cancelBox.x, cancelBox.y);
    await sleep(60);
    check('modal close restores focus to opener without reopening or click-through', !await page.ev(`!!document.querySelector('dialog[open]')`) && await page.ev(`document.activeElement?.dataset?.focusKey==='skill-new-candidate'`));

    // Field-specific validation limits
    await press('New candidate');
    await field('rule_summary', 'x'.repeat(605));
    await submit();
    check('rule summary over 600 chars reports exact limit', /600/.test(await page.ev(`document.querySelector('.form-error').innerText`)), await page.ev(`document.querySelector('.form-error').innerText`));
    await field('rule_summary', 'Valid candidate summary');
    await field('projected_monthly_cost_usd', '-5');
    await submit();
    check('negative projected cost reports field-specific error', /cost.*0 or greater/i.test(await page.ev(`document.querySelector('.form-error').innerText`)), await page.ev(`document.querySelector('.form-error').innerText`));
    await page.ev(`{const i=document.querySelector('dialog[open] [data-field="projected_monthly_cost_usd"]');i.value='';i.focus()}`);
    await page.send('Input.insertText', { text: '10--2' });
    await submit();
    check('badInput on projected monthly cost reports valid-number error', /cost.*valid number/i.test(await page.ev(`document.querySelector('.form-error').innerText`)), await page.ev(`document.querySelector('.form-error').innerText`));
    await page.ev(`document.querySelector('dialog[open] button').click()`);

    // Async opener re-entrancy (Rollback production double-click) and per-version Submit focus restoration
    await page.ev(`{const b=document.querySelector('[data-focus-key="skill-rollback"]');b.click();b.click()}`);
    await until(`!!document.querySelector('dialog[open]')`);
    await sleep(150);
    check('double-clicking async Rollback opener opens single dialog cleanly', await page.ev(`document.querySelectorAll('dialog[open]').length===1`));
    await page.ev(`document.querySelector('dialog[open] button').click()`);
    await page.ev(`{const b=document.querySelector('[data-focus-key="lv-ver-v4-eval"]');b.focus();b.click()}`);
    await until(`!!document.querySelector('dialog[open]')`);
    await submit();
    check('submitting per-version Run eval restores focus to recreated button', await page.ev(`document.activeElement?.dataset?.focusKey==='lv-ver-v4-eval'`));

    // Viewport-visible toast when scrolled down
    await page.ev(`window.scrollTo(0, 700)`);
    await sleep(120);
    await press('New candidate');
    await field('rule_summary', 'Scrolled toast check');
    await field('projected_monthly_cost_usd', '5');
    await submit();
    const toastInfo = await page.ev(`(()=>{const el=document.querySelector('.lv-toast');if(!el||el.hidden)return null;const r=el.getBoundingClientRect();return {text:el.innerText,inView:r.top>=0&&r.bottom<=innerHeight+1&&r.width>0}})()`);
    check('scrolled action shows viewport-visible confirmation toast', Boolean(toastInfo && toastInfo.inView && /Created immutable candidate/.test(toastInfo.text)), JSON.stringify(toastInfo));

    // Back scroll restoration & dialog close on Back
    await open('/');
    await page.ev(`window.__s0=document.querySelector('.hero-search');window.__s0.focus()`);
    await type('inbox ');
    await sleep(320);
    await page.ev(`window.__s1=document.querySelector('.hero-search')`);
    await sleep(500);
    check('trailing space in gallery search does not trigger an infinite re-render loop', await page.ev(`document.querySelector('.hero-search')===window.__s1&&document.querySelector('.hero-search').value==='inbox '`), await page.ev(`document.querySelector('.hero-search')?.value`));
    await open('/');
    await page.ev(`window.scrollTo(0, 460)`);
    await sleep(200);
    await page.ev(`document.querySelector('[data-skill-id="${target}"]').click()`);
    await until(`location.pathname==='/skills/${target}'`);
    await ready();
    await press('New candidate');
    check('dialog opens before Back navigation test', await page.ev(`!!document.querySelector('dialog[open]')`));
    await page.ev(`history.back()`);
    await until(`location.pathname==='/'&&document.querySelectorAll('[data-skill-id]').length>0`);
    await sleep(200);
    const afterBack = await page.ev(`({dialogOpen:!!document.querySelector('dialog[open]'),scrollY:Math.round(window.scrollY)})`);
    check('Back closes open dialog and restores prior gallery scroll position', !afterBack.dialogOpen && afterBack.scrollY >= 340, JSON.stringify(afterBack));

    // Keyboard focus retention on Refresh and gallery filter pills
    await page.ev(`document.querySelector('[data-focus-key="header-refresh"]').focus()`);
    await page.ev(`document.querySelector('[data-focus-key="header-refresh"]').click()`);
    await sleep(150); await ready();
    check('activating Refresh retains keyboard focus on Refresh', await page.ev(`document.activeElement?.dataset?.focusKey==='header-refresh'`));
    await page.ev(`document.querySelector('[data-focus-key="lv-filter-attention"]').focus()`);
    await page.ev(`document.querySelector('[data-focus-key="lv-filter-attention"]').click()`);
    await until(`location.search.includes('filter=attention')`);
    await ready();
    check('activating gallery filter pill retains keyboard focus', await page.ev(`document.activeElement?.dataset?.focusKey==='lv-filter-attention'`));

    // Offline UX: non-matching gallery search must not loop infinitely or stick on "Searching skill descriptions…",
    // and offline navigation shows plain connection error (never raw "Failed to fetch" or false "Skill not found") with Try again recovery.
    await open('/policy');
    await page.ev(`document.querySelector('.brand-link').click()`);
    await until(`!!document.querySelector('.hero-search')&&document.querySelectorAll('[data-skill-id]').length===${seed.skills.length}`);
    await page.send('Network.enable');
    await page.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await page.ev(`{const s=document.querySelector('.hero-search');s.focus();s.value='zzzz';s.dispatchEvent(new Event('input'))}`);
    await sleep(600);
    const offSearch1 = await page.ev(`({text:document.querySelector('main').innerText,status:document.querySelector('#status')?.innerText||'',n:window.__n})`);
    await sleep(450);
    const offSearch2 = await page.ev(`({text:document.querySelector('main').innerText,n:window.__n})`);
    check('offline non-matching gallery search settles cleanly without infinite loop or false Connected', !/Searching skill descriptions/.test(offSearch2.text) && offSearch2.n === 0 && !/^Connected/.test(offSearch1.status), offSearch1.status + ' | ' + offSearch2.text.replace(/\s+/g, ' ').slice(0, 120));
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await open('/');
    await page.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await page.ev(`document.querySelector('[data-skill-id]').click()`);
    await until(`document.querySelector('[data-message-view]')?.dataset.messageView==='load-error'`);
    const offBody = await main();
    check('offline navigation shows plain connection error without Failed to fetch or Skill not found', /Cannot connect to LoopVault/i.test(offBody) && !/Failed to fetch/i.test(offBody) && !/Skill not found/i.test(offBody), offBody.replace(/\s+/g, ' ').slice(0, 180));
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await page.ev(`[...document.querySelectorAll('main button')].find(b=>b.innerText==='Try again').click()`);
    await until(`document.querySelector('[data-message-view]')===null&&document.querySelector('.detail-title')!==null`);
    check('Try again recovers cleanly once back online', !await view() && (await h1()).length > 0, await h1());

    // Phone width.
    await size(390, 844);
    for (const p of ['/', '/no-such-page', '/alerts', '/policy', '/skills/' + seed.skills[0].id]) {
      await open(p);
      const w = await page.ev('document.documentElement.scrollWidth');
      check('no sideways scroll at 390 px on ' + p, w <= 390, w + ' px');
      if (p === '/') await shot('gallery-phone');
      if (p === '/no-such-page') await shot('not-found-phone');
    }
    await size(1280, 900);
    await open('/');
    await shot('gallery-desktop');
    check('no uncaught page errors', page.errors.length === 0, page.errors.slice(0, 2).join(' / '));
  } finally {
    page?.close();
    if (chrome) { const gone = new Promise(r => chrome.once('exit', r)); chrome.kill(); await Promise.race([gone, sleep(3000)]); }
    await agent?.close(); await infra?.close(); await host?.close(); prep.cleanup();
    for (const d of [stateDir, prof]) if (d) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  const failed = results.filter(r => !r.ok).length;
  fs.writeFileSync(path.join(APP, 'evidence/gui-clickthrough.json'), JSON.stringify({ tested_at: new Date().toISOString(), seed: 'fixtures/eval-2025-2026.json', passed: results.length - failed, failed, checks: results }, null, 2) + '\n');
  console.log(`${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
