'use strict';
// Dead-control sweep (PR #348 GUI standard, section 3: "No dead controls"). evidence/capture.cjs runs it last, on its own throwaway
// Host instances of the evaluation dataset (four in parallel by default, each a fresh registry copy of data/default-seed.json), never
// the instances the other evidence comes from. For every route of contribution/gui.json (detail routes with an item, and their tab states) it lists every
// visible, enabled control (a[href], button, [role=tab], [role=menuitem], input, select, summary, [tabindex="0"]) and acts on each
// one from a freshly loaded route: a click; for a select, another option; for a text, search, date or time field, a click and a
// typed value, then Enter where the page applies that field on Enter. Controls inside a popup (a dialog, the account menu, the search
// results) are swept once per popup and route state, the popup reopened from a fresh load each time.
// A control responds when it causes a URL change, a DOM change (a mutation that changes the document: an attribute set again to its
// own value does not count), a tool call, a download or a dialog. Two declared outcomes are counted apart: 'state', a form field that
// only holds its new value or checked state until Save, and 'already_selected', a selected tab or checked radio clicked again, or a
// select with a single option. Anything else is a no-op, and a no-op fails the run. Destructive controls are clicked too (their
// confirmation dialog is the response); after any committed write the instance is reset (env.reset) before the next control.
// Standalone, for a look at a few routes:  node apps/quorumble/evidence/sweep.cjs <out.json> [route-state substring ...]
const fs = require('node:fs'), path = require('node:path');
const {root, pkgDir, APP, T, readJson, session, registryCopy} = require('../examples/lib.cjs');
const SELECTOR = 'a[href], button, [role=tab], [role=menuitem], input, select, summary, [tabindex="0"]';
const POPUP = 'dialog[open], .qb-menu:not([hidden]), .qb-search-results:not([hidden])';
const WRITES = new Set(['meetings.create', 'meetings.update', 'meetings.cancel', 'recordings.share.update', 'recordings.auto_delete.set', 'recordings.trash',
  'recordings.restore', 'recordings.purge', 'account.settings.update'].map(x => T + x));
const TEXTLIKE = new Set(['text', 'search', 'email', 'date', 'time', 'datetime-local', 'number', 'tel', 'url', 'password']);

// Installed in every document of the sweep's browser context: lists the controls under a scope and finds one again by its key and
// rank, and counts the mutations that change the document.
function installHelpers(selector) {
  const vis = n => {const r = n.getBoundingClientRect(), s = getComputedStyle(n); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !n.closest('[hidden]');};
  const each = scope => {
    const box = scope ? document.querySelector(scope) : document, out = [], count = {};
    if (!box) return out;
    for (const n of box.querySelectorAll(selector)) {
      if (!vis(n) || n.disabled || n.type === 'hidden') continue;
      if (!scope && n.closest('dialog, .qb-menu, .qb-search-results, .qb-toasts')) continue;
      const d = n.dataset, tag = n.tagName.toLowerCase(), type = ['input', 'button'].includes(tag) ? (n.type || '').toLowerCase() : '';
      const label = (n.getAttribute('aria-label') || n.textContent || n.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const key = [tag, type, d.action || '', d.nav || '', d.field || '', d.filter || '', d.tabButton || d.recTab || '', d.crumb || '', d.result || '', n.getAttribute('role') || '', label].join('|');
      count[key] = (count[key] || 0) + 1;
      out.push({node:n, key, n:count[key], tag, type, label});
    }
    return out;
  };
  window.__qbSweep = {
    list: scope => each(scope).map(({node, key, n, tag, type, label}) => ({key, n, tag, type, label, role:node.getAttribute('role') || '',
      action:node.dataset.action || node.dataset.nav || node.dataset.field || node.dataset.tabButton || node.dataset.recTab || node.dataset.crumb || node.dataset.result || '',
      enter:!!node.dataset.filter || ['from', 'to'].includes(node.dataset.field), min:node.getAttribute('min') || ''})),
    find: (scope, key, n) => {const x = each(scope).find(c => c.key === key && c.n === n); return x ? x.node : null;},
    watch() {
      window.__qbChanges = 0;
      const changed = r => r.type === 'childList' ? r.addedNodes.length + r.removedNodes.length > 0 : r.type === 'characterData' ? r.oldValue !== r.target.data
        : r.oldValue !== r.target.getAttribute(r.attributeName);
      window.__qbObserver = new MutationObserver(list => {for (const r of list) if (changed(r)) window.__qbChanges++;});
      window.__qbObserver.observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeOldValue:true, characterData:true, characterDataOldValue:true});
    },
    stop() {if (window.__qbObserver) window.__qbObserver.disconnect(); return window.__qbChanges || 0;},
    popup() {
      const d = document.querySelector('dialog[open]');
      if (d) return {kind:'dialog:' + (d.dataset.dialog || 'dialog'), scope:'dialog[open]'};
      if (document.querySelector('.qb-menu:not([hidden])')) return {kind:'account-menu', scope:'.qb-menu:not([hidden])'};
      if (document.querySelector('.qb-search-results:not([hidden]) [role=option]')) return {kind:'search-results', scope:'.qb-search-results:not([hidden])'};
      return null;
    },
    state: n => n ? {checked:!!n.checked, value:'value' in n ? String(n.value) : null, selected:n.getAttribute('aria-selected'), focused:document.activeElement === n} : null
  };
}

const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// The value typed into a text-like field.
const probe = c => c.type === 'date' ? (c.min ? addDays(c.min, 7) : '2026-11-02') : c.type === 'time' ? '10:30' : c.type === 'datetime-local' ? '2026-12-10T10:30'
  : c.type === 'number' ? '5' : c.type === 'email' ? 'sam@calderfinch.example' : 'Studio';

// The route states swept: every route of contribution/gui.json, detail routes with an item read from the instance, plus tab states and
// the shared route with a summary share as item (the shared_with_you notice link, which opens that summary).
async function routeStates(read) {
  const gui = readJson(pkgDir, 'contribution/gui.json'), acct = (await read('account.get')).account, now = (await read('account.get')).as_of;
  const ids = {};
  const series = (await read('meetings.get', {id:'mtg-studio-weekly'})).meeting;
  ids.single = 'mtg-halvorsen-review';
  ids.series = series.meeting_id; ids.occurrence = series.occurrences.find(o => o.status === 'scheduled' && Date.parse(o.start) > Date.parse(now)).occurrence_id;
  // The recording page: her available recording with a summary and a readable transcript whose transcript is shortest (every control
  // kind of the page, the fewest repeated cue buttons). The summary detail uses that recording's summary.
  const mine = (await read('recordings.list', {scope:'mine'})).recordings.filter(r => r.state === 'available' && r.summary_id && r.transcript_status === 'ready');
  let best = null;
  for (const r of mine) {const cues = (await read('recordings.get', {id:r.recording_id})).recording.transcript.cue_count; if (!best || cues < best.cues) best = {id:r.recording_id, summary:r.summary_id, cues};}
  ids.recording = best.id; ids.summary = best.summary;
  const hist = (await read('history.list', {role:'all', from:'2025-01-01T00:00:00Z', to:now})).instances;
  for (const i of hist.filter(x => x.role === 'host')) {const g = (await read('history.get', {id:i.instance_id})).instance; if (g.chat_saved && g.chat.length) {ids.hosted = i.instance_id; break;}}
  ids.attended = hist.find(x => x.role === 'attendee').instance_id;
  // The shared route also carries the shared_with_you notice link: with a summary share as item it opens that summary's view-only page.
  ids.summary_share = (await read('summaries.list', {scope:'shared_with_me'})).received_shares.find(x => x.availability === 'available').share_id;
  const STATES = {
    meetings:['page=meetings', 'page=meetings&tab=previous'],
    meeting:['page=meeting&item=' + ids.single, 'page=meeting&item=' + ids.series + '&occurrence=' + ids.occurrence],
    schedule:['page=schedule', 'page=schedule&item=' + ids.single],
    recording:['page=recording&item=' + ids.recording],
    history:['page=history&item=' + ids.hosted, 'page=history&item=' + ids.attended],
    recordings:['page=recordings', 'page=recordings&tab=trash'],
    shared:['page=recordings&tab=shared', 'page=recordings&tab=shared&item=' + ids.summary_share],
    summary:['page=summary', 'page=summary&item=' + ids.summary],
    settings:['page=settings', 'page=settings&tab=recording']};
  const missing = gui.routes.filter(r => !STATES[r.route_id]).map(r => r.route_id);
  if (missing.length) throw new Error('sweep: no route state for gui.json route(s) ' + missing.join(', '));
  return {states:gui.routes.flatMap(r => STATES[r.route_id].map(hash => ({route:r.route_id, path:r.path, hash}))), ids, account:acct.account_id};
}

// One throwaway instance: a registry copy of the evaluation dataset, its own Host, an Infra client for resets and a browser context.
async function instance(i, {browser, host, client, watch}) {
  const copy = registryCopy('quorumble-capture-sweep-');
  const h = await host({app:APP, registry:copy.registry, run:'capture-sweep-' + (i + 1)});
  const infra = await client(APP, 'infra', h.run, 'capture-sweep-infra-' + (i + 1), copy.registry), reader = await client(APP, 'agent', h.run, 'capture-sweep-reader-' + (i + 1), copy.registry);
  const read = async (name, args = {}) => {const r = await reader.call(T + name, args); if (r.status !== 'ok') throw new Error('sweep read ' + name + ': ' + r.status); return r;};
  const context = await browser.newContext({viewport:{width:1280, height:900}, timezoneId:'America/Los_Angeles', locale:'en-US', acceptDownloads:true});
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin:h.url});
  await context.addInitScript(installHelpers, SELECTOR);
  const page = await context.newPage(); page.setDefaultTimeout(15000); watch(page, 'quorumble-sweep-' + (i + 1));
  return {i, copy, h, infra, read, context, page, version:(await infra.call('env.snapshot')).version};
}

// Sweeps the route states with `workers` throwaway instances in parallel, each taking the next route state from one queue (the
// heaviest first). host and client are the capture's factories (a Host on a registry, an MCP client on its run); watch(page, label)
// attaches the capture's console, request and CSP listeners; verdict(page) returns the page-authored verdict phrases.
async function sweep({browser, host, client, watch = () => {}, verdict = async () => [], only = [], log = console.log, workers = 4}) {
  const units = [];
  try {
    for (let i = 0; i < workers; i++) units.push(await instance(i, {browser, host, client, watch}));
    const {states, ids, account} = await routeStates(units[0].read);
    const todo = states.filter(s => !only.length || only.some(x => s.hash.includes(x)));
    const HEAVY = ['page=meetings', 'page=summary&item=', 'page=recording&item=', 'page=meetings&tab=previous', 'page=recordings'];
    const weight = s => {const k = HEAVY.findIndex(x => s.hash === x || (x.endsWith('=') && s.hash.startsWith(x))); return k < 0 ? HEAVY.length : k;};
    const queue = todo.slice().sort((a, b) => weight(a) - weight(b)), done = new Map(), poppedGlobal = new Set(), t0 = Date.now();
    let resets = 0;
    const runUnit = async u => {
      const page = u.page;
      let calls = [], downloads = 0, natives = 0;
      page.on('request', r => {if (r.url().endsWith('/api/call')) {let b = {}; try {b = JSON.parse(r.postData() || '{}');} catch {} calls.push({name:b.name, status:null, req:r});}});
      page.on('response', async r => {if (r.url().endsWith('/api/call')) {const c = calls.find(x => x.req === r.request()); if (c) {try {c.status = (await r.json()).status;} catch {c.status = 'unread';}}}});
      page.on('download', d => {downloads++; d.delete().catch(() => {});});
      page.on('dialog', d => {natives++; d.dismiss().catch(() => {});});
      const settle = async () => {
        for (let k = 0; k < 2; k++) {
          await page.waitForTimeout(100);
          await page.locator('#app[aria-busy=false]').waitFor();
          await page.waitForFunction(() => {const f = document.querySelector('.qb-frame'); return f && f.dataset.state === 'ready';});
        }
      };
      const wait = async () => {await page.waitForTimeout(300); await page.locator('#app[aria-busy=false]').waitFor(); await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor();};
      await page.goto(u.h.accessUrl); await settle();
      const fresh = async hash => {await page.goto('about:blank'); await page.goto(u.h.url + '/#' + hash); await settle();};
      const resetIfWritten = async seen => {
        for (let k = 0; k < 20 && seen.some(c => c.status === null); k++) await page.waitForTimeout(100);
        if (!seen.some(c => WRITES.has(c.name) && ['committed', 'ready'].includes(c.status))) return false;
        const r = await u.infra.call('env.reset', {expected_version:(await u.infra.call('env.snapshot')).version});
        if (r.status !== 'ready' && r.status !== 'committed') throw new Error('sweep: env.reset ' + r.status);
        resets++; return true;
      };
      const act = async (handle, c) => {
        if (c.tag === 'select') {
          const {values, current} = await handle.evaluate(sel => ({values:[...sel.options].map(o => o.value), current:sel.value})), other = values.find(v => v !== current);
          if (other === undefined) {c.single = true; return 'select (one option)';}
          await handle.selectOption(other); return 'select ' + JSON.stringify(other);
        }
        if (TEXTLIKE.has(c.type)) {const value = probe(c); await handle.click(); await handle.fill(value); c.typed = value; return 'type ' + JSON.stringify(value);}
        await handle.click({timeout:5000}); return 'click';
      };
      // Acts on one control (found again by key and rank under its scope) and records what the action caused.
      const exercise = async (hash, c, {scope = null, opener = null} = {}) => {
        const entry = {route:hash, scope:scope ? opener.kind : 'page', key:c.key, n:c.n, control:[c.tag, c.type, c.role, c.action].filter(Boolean).join(':'), label:c.label};
        try {
          await fresh(hash);
          if (opener) {
            const o = (await page.evaluateHandle(([k, n]) => window.__qbSweep.find(null, k, n), [opener.key, opener.n])).asElement();
            if (!o) {entry.result = 'error'; entry.error = 'opener not found on a fresh load'; return entry;}
            await act(o, {...opener.c}); await wait();
            await page.waitForFunction(sel => !!document.querySelector(sel), opener.scope, {timeout:10000});
          }
          const handle = (await page.evaluateHandle(([sc, k, n]) => window.__qbSweep.find(sc, k, n), [scope, c.key, c.n])).asElement();
          if (!handle) {entry.result = 'error'; entry.error = 'control not found on a fresh load'; return entry;}
          const before = await handle.evaluate(n => window.__qbSweep.state(n)), url0 = page.url(), dl0 = downloads, nd0 = natives, open0 = await page.locator('dialog[open]').count();
          calls = [];
          await page.evaluate(() => window.__qbSweep.watch());
          entry.action = await act(handle, c); await wait();
          let changes = await page.evaluate(() => window.__qbSweep.stop()), seen = calls.slice();
          // A field the page applies on Enter: if typing alone caused nothing, press Enter and look again.
          if (TEXTLIKE.has(c.type) && c.enter && !changes && !seen.length && page.url() === url0) {
            await page.evaluate(() => window.__qbSweep.watch()); await handle.press('Enter'); await wait();
            changes += await page.evaluate(() => window.__qbSweep.stop()); seen = calls.slice(); entry.action += ', Enter';
          }
          const after = await handle.evaluate(n => window.__qbSweep.state(n)).catch(() => null), popup = await page.evaluate(() => window.__qbSweep.popup());
          const causes = [];
          if (page.url() !== url0) causes.push('url');
          if (changes) causes.push('dom');
          if (seen.length) causes.push('call');
          if (downloads > dl0) causes.push('download');
          if (natives > nd0 || (await page.locator('dialog[open]').count()) > open0) causes.push('dialog');
          entry.causes = causes; entry.calls = seen.map(x => String(x.name).replace(T, '') + ':' + x.status);
          if (popup && !scope) entry.popup = popup.kind;
          const field = ['input', 'select', 'textarea'].includes(c.tag);
          const held = field && after && before && (after.checked !== before.checked || after.value !== before.value) && (!TEXTLIKE.has(c.type) || after.value === c.typed);
          entry.result = causes.length ? 'response' : held ? 'state'
            : (c.role === 'tab' && before && before.selected === 'true') || (c.type === 'radio' && before && before.checked) || c.single ? 'already_selected' : 'noop';
          entry.verdict = await verdict(page);
          if (await resetIfWritten(seen)) entry.reset = true;
        } catch (e) {entry.result = 'error'; entry.error = String(e.message || e).split('\n')[0].slice(0, 300);}
        return entry;
      };
      for (let s = queue.shift(); s; s = queue.shift()) {
        const ts = Date.now(), rows = [], popups = new Map();
        await fresh(s.hash);
        const controls = await page.evaluate(() => window.__qbSweep.list(null));
        for (const c of controls) {
          const e = await exercise(s.hash, c);
          rows.push(e);
          if (e.popup && !popups.has(e.popup) && !(['account-menu', 'search-results'].includes(e.popup) && poppedGlobal.has(e.popup))) {popups.set(e.popup, c); if (['account-menu', 'search-results'].includes(e.popup)) poppedGlobal.add(e.popup);}
          if (['noop', 'error'].includes(e.result)) log('  ' + e.result.toUpperCase() + ' ' + s.hash + ' ' + e.control + ' «' + e.label + '» ' + (e.error || JSON.stringify(e.action)));
        }
        // The popups this route state opened: their controls, each from a fresh load with the popup reopened.
        for (const [kind, opener] of popups) {
          await fresh(s.hash);
          const o = (await page.evaluateHandle(([k, n]) => window.__qbSweep.find(null, k, n), [opener.key, opener.n])).asElement();
          if (!o) continue;
          await act(o, {...opener}); await wait();
          const info = await page.evaluate(() => window.__qbSweep.popup());
          if (!info) continue;
          for (const c of await page.evaluate(sc => window.__qbSweep.list(sc), info.scope)) {
            const e = await exercise(s.hash, c, {scope:info.scope, opener:{key:opener.key, n:opener.n, c:{...opener}, scope:info.scope, kind}});
            rows.push(e);
            if (['noop', 'error'].includes(e.result)) log('  ' + e.result.toUpperCase() + ' ' + s.hash + ' [' + kind + '] ' + e.control + ' «' + e.label + '» ' + (e.error || JSON.stringify(e.action)));
          }
        }
        const count = k => rows.filter(x => x.result === k).length;
        done.set(s.hash, {summary:{route:s.route, state:s.hash, instance:u.i + 1, controls:rows.length, page_controls:rows.filter(x => x.scope === 'page').length,
          popup_controls:rows.filter(x => x.scope !== 'page').length, popups:[...popups.keys()], responded:count('response'), state_only:count('state'),
          already_selected:count('already_selected'), noops:count('noop'), errors:count('error'), verdict_hits:rows.reduce((n, x) => n + (x.verdict ? x.verdict.length : 0), 0),
          seconds:Math.round((Date.now() - ts) / 1000)}, rows});
        log('sweep ' + s.hash + ' (instance ' + (u.i + 1) + '): ' + rows.length + ' controls (' + count('noop') + ' no-ops, ' + count('error') + ' errors), ' + Math.round((Date.now() - ts) / 1000) + ' s');
      }
    };
    await Promise.all(units.map(runUnit));
    const ordered = todo.map(s => done.get(s.hash)).filter(Boolean), results = ordered.flatMap(x => x.rows), total = k => results.filter(x => x.result === k).length;
    return {seed:'data/default-seed.json', instances:units.map(u => ({run:u.h.run, initial_version:u.version})), account, items:ids, routes:ordered.map(x => x.summary),
      controls:results.length, responded:total('response'), state_only:total('state'), already_selected:total('already_selected'), noops:total('noop'), errors:total('error'),
      verdict_hits:results.reduce((n, x) => n + (x.verdict ? x.verdict.length : 0), 0), resets, seconds:Math.round((Date.now() - t0) / 1000),
      rule:'A response is a URL change, a DOM change (an attribute set again to its own value does not count), a tool call, a download or a dialog. "state": a form field ' +
        'that only holds its new value or checked state until Save. "already_selected": a selected tab or a checked radio clicked again, or a select with one option. ' +
        'Anything else is a no-op.',
      results:results.map(({route, scope, control, label, action, result, causes, calls, popup, reset, error, verdict:v}) => ({route, scope, control, label, action, result,
        ...(causes && causes.length ? {causes} : {}), ...(calls && calls.length ? {calls} : {}), ...(popup ? {popup} : {}), ...(reset ? {reset} : {}), ...(error ? {error} : {}),
        ...(v && v.length ? {verdict:v} : {})}))};
  } finally {
    for (const u of units) {await u.context.close().catch(() => {}); u.copy.cleanup();}
  }
}

module.exports = {sweep, routeStates};

if (require.main === module) {
  // Standalone: one throwaway sweep, its report written to the file named first (outside the package), optional route filters after it.
  const out = process.argv[2], only = process.argv.slice(3);
  if (!out) {console.error('usage: node evidence/sweep.cjs <out.json> [route-state substring ...]'); process.exit(64);}
  (async () => {
    const {chromium} = require(require.resolve('playwright', {paths:[root]})), {start} = require(path.join(root, 'runtime/web/server.cjs'));
    const S = session('quorumble-sweep-'), hosts = [], browser = await chromium.launch({headless:true}), problems = [];
    try {
      const report = await sweep({browser, only,
        host:async opts => {const x = await start({stateDir:S.dir, profile:'sandbox', ...opts}); hosts.push(x); return x;},
        client:(app, role, run, name, registry) => S.start(app, role, run, name, {registry}),
        watch:(p, label) => {p.on('pageerror', e => problems.push(label + ' pageerror ' + e.message)); p.on('console', m => {if (m.type() === 'error') problems.push(label + ' console ' + m.text());});}});
      report.problems = problems;
      fs.writeFileSync(out, JSON.stringify(report, null, 1) + '\n');
      console.log('sweep: ' + report.controls + ' controls, ' + report.noops + ' no-ops, ' + report.errors + ' errors, ' + problems.length + ' console problems, ' + report.seconds + ' s');
    } finally {await S.closeClients(); for (const x of hosts) await x.close().catch(() => {}); await browser.close(); S.cleanup();}
  })().catch(e => {console.error(e); process.exitCode = 1;});
}
